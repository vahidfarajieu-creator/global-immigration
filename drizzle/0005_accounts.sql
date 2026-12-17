CREATE TYPE "public"."auth_token_purpose" AS ENUM('email_verify', 'password_reset');--> statement-breakpoint
CREATE TABLE "auth_tokens" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"purpose" "auth_token_purpose" NOT NULL,
	"token_hash" varchar(64) NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"used_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "mfa_recovery_codes" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"code_hash" varchar(64) NOT NULL,
	"used_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "mfa_last_step" integer;--> statement-breakpoint
ALTER TABLE "auth_tokens" ADD CONSTRAINT "auth_tokens_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "mfa_recovery_codes" ADD CONSTRAINT "mfa_recovery_codes_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "auth_tokens_hash_uq" ON "auth_tokens" USING btree ("token_hash");--> statement-breakpoint
CREATE INDEX "auth_tokens_user_purpose_idx" ON "auth_tokens" USING btree ("user_id","purpose");--> statement-breakpoint
CREATE INDEX "mfa_recovery_user_idx" ON "mfa_recovery_codes" USING btree ("user_id");--> statement-breakpoint
-- Role changes made by the application must come from an authorised staff member acting on someone else.
-- The owner role (migrations, seed and create-user scripts) is exempt. Self-registration may only add 'client'.
CREATE OR REPLACE FUNCTION guard_user_roles() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE
  target_user uuid := COALESCE(NEW.user_id, OLD.user_id);
  rkey text;
BEGIN
  IF current_user = (SELECT tableowner FROM pg_tables WHERE tablename = 'user_roles' AND schemaname = 'public') THEN
    RETURN COALESCE(NEW, OLD);
  END IF;
  SELECT key::text INTO rkey FROM roles WHERE id = COALESCE(NEW.role_id, OLD.role_id);
  IF TG_OP = 'INSERT' AND rkey = 'client' AND (app_user_id() IS NULL OR app_user_id() = target_user) THEN
    RETURN NEW;
  END IF;
  IF app_user_id() IS NULL THEN
    RAISE EXCEPTION 'role_change_requires_actor' USING ERRCODE = '42501';
  END IF;
  IF app_user_id() = target_user THEN
    RAISE EXCEPTION 'role_change_self' USING ERRCODE = '42501';
  END IF;
  -- Employer roles scoped to an organisation follow organisation verification, which compliance staff may also do.
  IF rkey = 'employer_admin' AND COALESCE(NEW.organisation_id, OLD.organisation_id) IS NOT NULL AND app_is_platform_staff() THEN
    RETURN COALESCE(NEW, OLD);
  END IF;
  IF rkey IN ('super_admin', 'platform_admin') AND NOT app_has_role('super_admin') THEN
    RAISE EXCEPTION 'role_change_not_allowed' USING ERRCODE = '42501';
  END IF;
  IF NOT (app_has_role('super_admin') OR app_has_role('platform_admin')) THEN
    RAISE EXCEPTION 'role_change_not_allowed' USING ERRCODE = '42501';
  END IF;
  IF TG_OP = 'DELETE' AND rkey = 'super_admin'
     AND (SELECT count(*) FROM user_roles ur JOIN roles r ON r.id = ur.role_id WHERE r.key = 'super_admin') <= 1 THEN
    RAISE EXCEPTION 'last_super_admin' USING ERRCODE = '42501';
  END IF;
  RETURN COALESCE(NEW, OLD);
END $$;
--> statement-breakpoint
CREATE TRIGGER user_roles_guard BEFORE INSERT OR UPDATE OR DELETE ON user_roles FOR EACH ROW EXECUTE FUNCTION guard_user_roles();
--> statement-breakpoint
-- Only a verified organisation can be used for employer-scoped roles.
CREATE OR REPLACE FUNCTION guard_org_scoped_role() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.organisation_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM organisations WHERE id = NEW.organisation_id AND status = 'verified') THEN
    RAISE EXCEPTION 'organisation_not_verified' USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END $$;
--> statement-breakpoint
CREATE TRIGGER user_roles_org_verified BEFORE INSERT OR UPDATE ON user_roles FOR EACH ROW EXECUTE FUNCTION guard_org_scoped_role();
