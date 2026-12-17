CREATE TABLE "contact_enquiries" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name" varchar(200) NOT NULL,
	"email" varchar(320) NOT NULL,
	"phone" varchar(32),
	"topic" varchar(40) NOT NULL,
	"destination_country" varchar(2),
	"message" text NOT NULL,
	"locale" varchar(10) NOT NULL,
	"consent_privacy" boolean NOT NULL,
	"privacy_policy_version" varchar(32),
	"status" varchar(20) DEFAULT 'new' NOT NULL,
	"handled_by" uuid,
	"ip_hash" varchar(64),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "article_versions" ADD COLUMN "created_by" uuid NOT NULL;--> statement-breakpoint
ALTER TABLE "contact_enquiries" ADD CONSTRAINT "contact_enquiries_handled_by_users_id_fk" FOREIGN KEY ("handled_by") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "contact_enquiries_status_idx" ON "contact_enquiries" USING btree ("status","created_at");--> statement-breakpoint
ALTER TABLE "article_versions" ADD CONSTRAINT "article_versions_created_by_users_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "article_versions_published_idx" ON "article_versions" USING btree ("article_id","locale","status");--> statement-breakpoint
-- Future tables created by the owner are automatically usable by the app role (RLS still applies).
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO gi_app;
--> statement-breakpoint
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT USAGE, SELECT ON SEQUENCES TO gi_app;
--> statement-breakpoint
GRANT SELECT, INSERT, UPDATE ON contact_enquiries TO gi_app;
--> statement-breakpoint
CREATE TRIGGER trg_contact_enquiries_updated_at BEFORE UPDATE ON contact_enquiries FOR EACH ROW EXECUTE FUNCTION set_updated_at();
--> statement-breakpoint
ALTER TABLE contact_enquiries ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY contact_enquiries_insert ON contact_enquiries FOR INSERT WITH CHECK (status = 'new' AND handled_by IS NULL);
--> statement-breakpoint
CREATE POLICY contact_enquiries_staff_read ON contact_enquiries FOR SELECT USING (app_has_role('super_admin') OR app_has_role('platform_admin'));
--> statement-breakpoint
CREATE POLICY contact_enquiries_staff_update ON contact_enquiries FOR UPDATE USING (app_has_role('super_admin') OR app_has_role('platform_admin'));
--> statement-breakpoint
-- Published content versions are immutable (edits create a new version).
CREATE OR REPLACE FUNCTION protect_published_article_version() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF TG_OP = 'DELETE' AND OLD.status IN ('published','archived') THEN
    RAISE EXCEPTION 'Published article versions cannot be deleted';
  END IF;
  IF TG_OP = 'UPDATE' AND OLD.status IN ('published','archived') AND (
       NEW.body IS DISTINCT FROM OLD.body OR NEW.title IS DISTINCT FROM OLD.title
    OR NEW.summary IS DISTINCT FROM OLD.summary OR NEW.locale IS DISTINCT FROM OLD.locale) THEN
    RAISE EXCEPTION 'Published article versions are immutable; create a new version instead';
  END IF;
  IF TG_OP = 'DELETE' THEN RETURN OLD; END IF;
  RETURN NEW;
END $$;
--> statement-breakpoint
CREATE TRIGGER trg_article_versions_immutable BEFORE UPDATE OR DELETE ON article_versions
  FOR EACH ROW EXECUTE FUNCTION protect_published_article_version();
--> statement-breakpoint
-- Legal policies need a reviewer other than the author before publication.
CREATE OR REPLACE FUNCTION enforce_legal_policy_review() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.status = 'published' AND EXISTS (SELECT 1 FROM articles a WHERE a.id = NEW.article_id AND a.type = 'legal_policy')
     AND (NEW.reviewed_by IS NULL OR NEW.reviewed_by = NEW.created_by) THEN
    RAISE EXCEPTION 'legal_policy_four_eyes: a legal policy must be approved by someone other than its author';
  END IF;
  RETURN NEW;
END $$;
--> statement-breakpoint
CREATE TRIGGER trg_article_versions_legal_review BEFORE INSERT OR UPDATE ON article_versions
  FOR EACH ROW EXECUTE FUNCTION enforce_legal_policy_review();
