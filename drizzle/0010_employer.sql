CREATE TABLE "employee_permits" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"organisation_id" uuid NOT NULL,
	"member_id" uuid NOT NULL,
	"permit_type" varchar(40) NOT NULL,
	"country_code" varchar(2) NOT NULL,
	"expires_on" date NOT NULL,
	"note" text,
	"created_by" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "expiry_reminders" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"permit_id" uuid NOT NULL,
	"days_before" integer NOT NULL,
	"expires_on" date NOT NULL,
	"sent_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "org_invitations" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"organisation_id" uuid NOT NULL,
	"email" varchar(320) NOT NULL,
	"member_role" "org_member_role" NOT NULL,
	"invited_by" uuid NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"accepted_at" timestamp with time zone,
	"revoked_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "employee_permits" ADD CONSTRAINT "employee_permits_organisation_id_organisations_id_fk" FOREIGN KEY ("organisation_id") REFERENCES "public"."organisations"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "employee_permits" ADD CONSTRAINT "employee_permits_member_id_organisation_members_id_fk" FOREIGN KEY ("member_id") REFERENCES "public"."organisation_members"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "employee_permits" ADD CONSTRAINT "employee_permits_created_by_users_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "expiry_reminders" ADD CONSTRAINT "expiry_reminders_permit_id_employee_permits_id_fk" FOREIGN KEY ("permit_id") REFERENCES "public"."employee_permits"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "org_invitations" ADD CONSTRAINT "org_invitations_organisation_id_organisations_id_fk" FOREIGN KEY ("organisation_id") REFERENCES "public"."organisations"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "org_invitations" ADD CONSTRAINT "org_invitations_invited_by_users_id_fk" FOREIGN KEY ("invited_by") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "employee_permits_org_expiry_idx" ON "employee_permits" USING btree ("organisation_id","expires_on");--> statement-breakpoint
CREATE INDEX "employee_permits_member_idx" ON "employee_permits" USING btree ("member_id");--> statement-breakpoint
CREATE UNIQUE INDEX "expiry_reminders_uq" ON "expiry_reminders" USING btree ("permit_id","days_before","expires_on");--> statement-breakpoint
CREATE INDEX "org_invitations_org_idx" ON "org_invitations" USING btree ("organisation_id");--> statement-breakpoint
CREATE INDEX "org_invitations_email_idx" ON "org_invitations" USING btree ("email");--> statement-breakpoint
-- ---------- Phase 8: employer portal ----------
CREATE TRIGGER trg_org_invitations_updated_at BEFORE UPDATE ON org_invitations FOR EACH ROW EXECUTE FUNCTION set_updated_at();
--> statement-breakpoint
CREATE TRIGGER trg_employee_permits_updated_at BEFORE UPDATE ON employee_permits FOR EACH ROW EXECUTE FUNCTION set_updated_at();
--> statement-breakpoint
CREATE OR REPLACE FUNCTION app_user_email() RETURNS text LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT lower(email) FROM users WHERE id = app_user_id()
$$;
--> statement-breakpoint
CREATE OR REPLACE FUNCTION app_is_org_member(p_org uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM organisation_members WHERE organisation_id = p_org AND user_id = app_user_id())
$$;
--> statement-breakpoint
-- Owners and HR admins manage people and permits; HR viewers only read.
CREATE OR REPLACE FUNCTION app_is_org_manager(p_org uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM organisation_members WHERE organisation_id = p_org AND user_id = app_user_id() AND member_role IN ('owner','hr_admin'))
$$;
--> statement-breakpoint
CREATE OR REPLACE FUNCTION app_org_is_verified(p_org uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM organisations WHERE id = p_org AND status = 'verified' AND deleted_at IS NULL)
$$;
--> statement-breakpoint
CREATE OR REPLACE FUNCTION app_org_has_members(p_org uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM organisation_members WHERE organisation_id = p_org)
$$;
--> statement-breakpoint
CREATE OR REPLACE FUNCTION app_has_open_invitation(p_org uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM org_invitations WHERE organisation_id = p_org AND lower(email) = app_user_email()
    AND accepted_at IS NULL AND revoked_at IS NULL AND expires_at > now())
$$;
--> statement-breakpoint
CREATE OR REPLACE FUNCTION app_is_my_membership(p_member uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM organisation_members WHERE id = p_member AND user_id = app_user_id())
$$;
--> statement-breakpoint

-- organisations: members, invitees and platform staff can read; anyone signed in may register one (pending only).
ALTER TABLE organisations ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY organisations_read ON organisations FOR SELECT USING (app_is_platform_staff() OR app_is_org_member(id) OR app_has_open_invitation(id));
--> statement-breakpoint
CREATE POLICY organisations_register ON organisations FOR INSERT WITH CHECK (
  app_is_platform_staff()
  OR (app_user_id() IS NOT NULL AND status = 'pending_verification' AND verified_by IS NULL AND verified_at IS NULL AND type <> 'platform')
);
--> statement-breakpoint
CREATE POLICY organisations_staff_update ON organisations FOR UPDATE USING (app_is_platform_staff()) WITH CHECK (app_is_platform_staff());
--> statement-breakpoint

-- organisation_members
ALTER TABLE organisation_members ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY org_members_read ON organisation_members FOR SELECT USING (app_is_platform_staff() OR user_id = app_user_id() OR app_is_org_admin(organisation_id));
--> statement-breakpoint
-- The registrant becomes the first owner; everyone else joins by accepting an invitation (app_accept_org_invitation).
CREATE POLICY org_members_insert ON organisation_members FOR INSERT WITH CHECK (
  app_is_platform_staff()
  OR (user_id = app_user_id() AND member_role = 'owner' AND NOT app_org_has_members(organisation_id))
);
--> statement-breakpoint
CREATE POLICY org_members_update ON organisation_members FOR UPDATE
  USING (app_is_platform_staff() OR user_id = app_user_id() OR app_is_org_manager(organisation_id))
  WITH CHECK (app_is_platform_staff() OR user_id = app_user_id() OR app_is_org_manager(organisation_id));
--> statement-breakpoint
CREATE POLICY org_members_delete ON organisation_members FOR DELETE USING (app_is_platform_staff() OR user_id = app_user_id() OR app_is_org_manager(organisation_id));
--> statement-breakpoint
CREATE OR REPLACE FUNCTION guard_org_members() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF app_is_platform_staff() OR app_is_db_owner('organisation_members') THEN RETURN COALESCE(NEW, OLD); END IF;
  IF TG_OP = 'INSERT' THEN RETURN NEW; END IF;
  IF TG_OP = 'DELETE' THEN
    -- Owners are removed only by platform staff. People may leave; managers may remove others.
    IF OLD.member_role = 'owner' THEN RAISE EXCEPTION 'org_owner_protected' USING ERRCODE = '42501'; END IF;
    RETURN OLD;
  END IF;
  IF (NEW.organisation_id, NEW.user_id, NEW.invited_by) IS DISTINCT FROM (OLD.organisation_id, OLD.user_id, OLD.invited_by) THEN
    RAISE EXCEPTION 'org_member_protected' USING ERRCODE = '42501';
  END IF;
  -- Only the employee can give or withdraw consent to share their case with the employer.
  IF NEW.employee_sharing_consent_at IS DISTINCT FROM OLD.employee_sharing_consent_at AND OLD.user_id <> app_user_id() THEN
    RAISE EXCEPTION 'consent_is_personal' USING ERRCODE = '42501';
  END IF;
  IF NEW.member_role IS DISTINCT FROM OLD.member_role THEN
    IF NOT app_is_org_manager(OLD.organisation_id) OR OLD.member_role = 'owner' OR NEW.member_role = 'owner' OR OLD.user_id = app_user_id() THEN
      RAISE EXCEPTION 'org_member_protected' USING ERRCODE = '42501';
    END IF;
  END IF;
  RETURN NEW;
END $$;
--> statement-breakpoint
CREATE TRIGGER organisation_members_guard BEFORE INSERT OR UPDATE OR DELETE ON organisation_members FOR EACH ROW EXECUTE FUNCTION guard_org_members();
--> statement-breakpoint

-- org_invitations
ALTER TABLE org_invitations ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY org_invitations_read ON org_invitations FOR SELECT USING (
  app_is_platform_staff() OR app_is_org_manager(organisation_id) OR lower(email) = app_user_email()
);
--> statement-breakpoint
CREATE POLICY org_invitations_insert ON org_invitations FOR INSERT WITH CHECK (
  invited_by = app_user_id() AND member_role <> 'owner' AND accepted_at IS NULL AND revoked_at IS NULL
  AND app_org_is_verified(organisation_id) AND (app_is_org_manager(organisation_id) OR app_is_platform_staff())
);
--> statement-breakpoint
CREATE POLICY org_invitations_revoke ON org_invitations FOR UPDATE
  USING (app_is_platform_staff() OR app_is_org_manager(organisation_id))
  WITH CHECK (app_is_platform_staff() OR app_is_org_manager(organisation_id));
--> statement-breakpoint
CREATE OR REPLACE FUNCTION guard_org_invitations() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF app_is_db_owner('org_invitations') THEN RETURN NEW; END IF;
  -- Managers may only revoke; acceptance happens in app_accept_org_invitation.
  IF (NEW.organisation_id, NEW.email, NEW.member_role, NEW.invited_by, NEW.expires_at, NEW.accepted_at)
     IS DISTINCT FROM (OLD.organisation_id, OLD.email, OLD.member_role, OLD.invited_by, OLD.expires_at, OLD.accepted_at)
     OR OLD.revoked_at IS NOT NULL OR OLD.accepted_at IS NOT NULL THEN
    RAISE EXCEPTION 'invitation_protected' USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END $$;
--> statement-breakpoint
CREATE TRIGGER org_invitations_guard BEFORE UPDATE ON org_invitations FOR EACH ROW EXECUTE FUNCTION guard_org_invitations();
--> statement-breakpoint
-- The invited person accepts; their signed-in email must match the invitation.
CREATE OR REPLACE FUNCTION app_accept_org_invitation(p_inv uuid) RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE inv org_invitations; mid uuid;
BEGIN
  SELECT * INTO inv FROM org_invitations WHERE id = p_inv FOR UPDATE;
  IF inv.id IS NULL OR lower(inv.email) <> app_user_email() THEN RAISE EXCEPTION 'invitation_not_found' USING ERRCODE = 'P0002'; END IF;
  IF inv.accepted_at IS NOT NULL OR inv.revoked_at IS NOT NULL OR inv.expires_at <= now() THEN
    RAISE EXCEPTION 'invitation_closed' USING ERRCODE = '22023';
  END IF;
  IF NOT app_org_is_verified(inv.organisation_id) THEN RAISE EXCEPTION 'organisation_not_verified' USING ERRCODE = '23514'; END IF;
  IF EXISTS (SELECT 1 FROM organisation_members WHERE organisation_id = inv.organisation_id AND user_id = app_user_id()) THEN
    RAISE EXCEPTION 'already_member' USING ERRCODE = '23505';
  END IF;
  INSERT INTO organisation_members (organisation_id, user_id, member_role, invited_by)
    VALUES (inv.organisation_id, app_user_id(), inv.member_role, inv.invited_by) RETURNING id INTO mid;
  UPDATE org_invitations SET accepted_at = now() WHERE id = p_inv;
  RETURN mid;
END $$;
--> statement-breakpoint
REVOKE ALL ON FUNCTION app_accept_org_invitation(uuid) FROM PUBLIC;
--> statement-breakpoint
GRANT EXECUTE ON FUNCTION app_accept_org_invitation(uuid) TO gi_app;
--> statement-breakpoint

-- employee_permits: HR reads and manages; the employee reads their own.
ALTER TABLE employee_permits ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY employee_permits_read ON employee_permits FOR SELECT USING (
  app_is_platform_staff() OR app_is_org_admin(organisation_id) OR app_is_my_membership(member_id)
);
--> statement-breakpoint
CREATE POLICY employee_permits_write ON employee_permits FOR ALL
  USING (app_is_org_manager(organisation_id))
  WITH CHECK (app_is_org_manager(organisation_id) AND app_org_is_verified(organisation_id));
--> statement-breakpoint
CREATE OR REPLACE FUNCTION guard_employee_permits() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN RETURN OLD; END IF;
  IF NOT EXISTS (SELECT 1 FROM organisation_members WHERE id = NEW.member_id AND organisation_id = NEW.organisation_id AND member_role = 'employee') THEN
    RAISE EXCEPTION 'member_not_employee' USING ERRCODE = '23514';
  END IF;
  IF TG_OP = 'UPDATE' AND (NEW.organisation_id, NEW.member_id, NEW.created_by) IS DISTINCT FROM (OLD.organisation_id, OLD.member_id, OLD.created_by) THEN
    RAISE EXCEPTION 'permit_protected' USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END $$;
--> statement-breakpoint
CREATE TRIGGER employee_permits_guard BEFORE INSERT OR UPDATE ON employee_permits FOR EACH ROW EXECUTE FUNCTION guard_employee_permits();
--> statement-breakpoint

-- expiry_reminders: written by the scheduled job, which runs as a platform service identity.
ALTER TABLE expiry_reminders ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY expiry_reminders_staff ON expiry_reminders USING (app_is_platform_staff());
--> statement-breakpoint

-- Invoices: everyone with a stake reads; only finance staff write (the old single policy also allowed writes).
DROP POLICY invoices_access ON invoices;
--> statement-breakpoint
CREATE POLICY invoices_read ON invoices FOR SELECT USING (
  app_is_platform_staff() OR app_has_role('finance_manager')
  OR client_id = app_client_id()
  OR app_is_org_admin(organisation_id)
  OR professional_id IN (SELECT id FROM professionals WHERE user_id = app_user_id())
);
--> statement-breakpoint
CREATE POLICY invoices_write ON invoices FOR INSERT WITH CHECK (app_is_platform_staff() OR app_has_role('finance_manager'));
--> statement-breakpoint
CREATE POLICY invoices_update ON invoices FOR UPDATE USING (app_is_platform_staff() OR app_has_role('finance_manager'))
  WITH CHECK (app_is_platform_staff() OR app_has_role('finance_manager'));
--> statement-breakpoint
ALTER TABLE invoice_items ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY invoice_items_read ON invoice_items FOR SELECT USING (EXISTS (SELECT 1 FROM invoices i WHERE i.id = invoice_items.invoice_id));
--> statement-breakpoint
CREATE POLICY invoice_items_write ON invoice_items FOR INSERT WITH CHECK (app_is_platform_staff() OR app_has_role('finance_manager'));
--> statement-breakpoint
-- Items of an issued invoice are frozen.
CREATE OR REPLACE FUNCTION guard_invoice_items() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF EXISTS (SELECT 1 FROM invoices WHERE id = COALESCE(NEW.invoice_id, OLD.invoice_id) AND status <> 'draft') THEN
    RAISE EXCEPTION 'invoice_not_draft' USING ERRCODE = '42501';
  END IF;
  RETURN COALESCE(NEW, OLD);
END $$;
--> statement-breakpoint
CREATE TRIGGER invoice_items_guard BEFORE INSERT OR UPDATE OR DELETE ON invoice_items FOR EACH ROW EXECUTE FUNCTION guard_invoice_items();
