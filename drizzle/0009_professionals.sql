ALTER TABLE "documents" ADD COLUMN "owner_professional_id" uuid;--> statement-breakpoint
ALTER TABLE "documents" ADD CONSTRAINT "documents_owner_professional_id_professionals_id_fk" FOREIGN KEY ("owner_professional_id") REFERENCES "public"."professionals"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "documents_professional_idx" ON "documents" USING btree ("owner_professional_id");--> statement-breakpoint
-- ---------- Professionals: self-service profile, human verification by compliance, public only when verified ----------
CREATE OR REPLACE FUNCTION app_professional_id() RETURNS uuid LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT id FROM professionals WHERE user_id = app_user_id() AND deleted_at IS NULL
$$;
--> statement-breakpoint
CREATE OR REPLACE FUNCTION app_is_verifier() RETURNS boolean LANGUAGE sql STABLE AS $$
  SELECT app_has_role('compliance_admin') OR app_has_role('super_admin')
$$;
--> statement-breakpoint
CREATE OR REPLACE FUNCTION app_professional_public(p uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM professionals WHERE id = p AND is_published AND status = 'verified' AND deleted_at IS NULL)
$$;
--> statement-breakpoint
ALTER TABLE professionals ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY professionals_access ON professionals
  USING ((is_published AND status = 'verified' AND deleted_at IS NULL) OR user_id = app_user_id() OR app_is_platform_staff())
  WITH CHECK (user_id = app_user_id() OR app_is_platform_staff());
--> statement-breakpoint
CREATE OR REPLACE FUNCTION guard_professionals() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF app_is_db_owner('professionals') THEN RETURN COALESCE(NEW, OLD); END IF;
  IF TG_OP = 'DELETE' THEN RAISE EXCEPTION 'professional_protected' USING ERRCODE = '42501'; END IF;
  -- Compliance decides status and publication, but never for their own profile.
  IF app_is_verifier() AND NEW.user_id <> app_user_id() THEN
    IF TG_OP = 'UPDATE' AND (NEW.user_id IS DISTINCT FROM OLD.user_id) THEN
      RAISE EXCEPTION 'professional_protected' USING ERRCODE = '42501';
    END IF;
    IF NEW.status = 'verified' AND (TG_OP = 'INSERT' OR OLD.status <> 'verified') THEN
      -- Mandatory checks: identity and a regulatory registration, both passed by a person and not expired.
      IF NOT EXISTS (SELECT 1 FROM verification_checks c WHERE c.professional_id = NEW.id AND c.type = 'identity' AND c.result = 'passed' AND c.reviewer_id IS NOT NULL AND (c.expires_at IS NULL OR c.expires_at > now()))
         OR NOT EXISTS (SELECT 1 FROM verification_checks c WHERE c.professional_id = NEW.id AND c.type = 'regulatory_registration' AND c.result = 'passed' AND c.reviewer_id IS NOT NULL AND (c.expires_at IS NULL OR c.expires_at > now())) THEN
        RAISE EXCEPTION 'verification_incomplete' USING ERRCODE = '23514';
      END IF;
      NEW.verified_by := app_user_id();
      NEW.verified_at := now();
    END IF;
    IF NEW.status <> 'verified' THEN NEW.is_published := false; END IF;
    RETURN NEW;
  END IF;
  -- Platform staff (not compliance) may correct profile text, never verification fields.
  IF app_is_platform_staff() AND NEW.user_id <> app_user_id() AND TG_OP = 'UPDATE'
     AND (NEW.status, NEW.is_published, NEW.verified_at, NEW.verified_by, NEW.user_id)
         IS NOT DISTINCT FROM (OLD.status, OLD.is_published, OLD.verified_at, OLD.verified_by, OLD.user_id) THEN
    RETURN NEW;
  END IF;
  -- The professional themselves.
  IF NEW.user_id = app_user_id() THEN
    IF TG_OP = 'INSERT' THEN
      IF NEW.status <> 'registered' OR NEW.is_published OR NEW.verified_at IS NOT NULL OR NEW.verified_by IS NOT NULL THEN
        RAISE EXCEPTION 'professional_protected' USING ERRCODE = '42501';
      END IF;
      RETURN NEW;
    END IF;
    IF (NEW.is_published, NEW.verified_at, NEW.verified_by, NEW.user_id) IS DISTINCT FROM (OLD.is_published, OLD.verified_at, OLD.verified_by, OLD.user_id)
       OR (NEW.slug IS DISTINCT FROM OLD.slug AND OLD.is_published)
       OR (NEW.status IS DISTINCT FROM OLD.status AND NOT (OLD.status IN ('registered', 'rejected') AND NEW.status = 'under_verification')) THEN
      RAISE EXCEPTION 'professional_protected' USING ERRCODE = '42501';
    END IF;
    RETURN NEW;
  END IF;
  RAISE EXCEPTION 'professional_protected' USING ERRCODE = '42501';
END $$;
--> statement-breakpoint
CREATE TRIGGER professionals_guard BEFORE INSERT OR UPDATE OR DELETE ON professionals FOR EACH ROW EXECUTE FUNCTION guard_professionals();
--> statement-breakpoint
-- Profile details: public for published professionals, editable by the professional and platform staff.
DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['qualifications','registrations','professional_languages','professional_services','availability']
  LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('CREATE POLICY %1$s_access ON %1$I USING (app_professional_public(professional_id) OR professional_id = app_professional_id() OR app_is_platform_staff()) WITH CHECK (professional_id = app_professional_id() OR app_is_platform_staff())', t);
  END LOOP;
END $$;
--> statement-breakpoint
-- A registration that compliance has verified for a jurisdiction can't be edited or removed by the professional.
CREATE OR REPLACE FUNCTION guard_registrations() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF app_is_db_owner('registrations') OR app_is_platform_staff() OR TG_OP = 'INSERT' THEN RETURN COALESCE(NEW, OLD); END IF;
  IF EXISTS (SELECT 1 FROM professional_jurisdictions j WHERE j.registration_id = OLD.id AND j.verified_at IS NOT NULL) THEN
    RAISE EXCEPTION 'verified_locked' USING ERRCODE = '42501';
  END IF;
  RETURN COALESCE(NEW, OLD);
END $$;
--> statement-breakpoint
CREATE TRIGGER registrations_guard BEFORE UPDATE OR DELETE ON registrations FOR EACH ROW EXECUTE FUNCTION guard_registrations();
--> statement-breakpoint
ALTER TABLE professional_jurisdictions ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY professional_jurisdictions_access ON professional_jurisdictions
  USING ((verified_at IS NOT NULL AND (valid_to IS NULL OR valid_to >= current_date) AND app_professional_public(professional_id))
         OR professional_id = app_professional_id() OR app_is_platform_staff())
  WITH CHECK (professional_id = app_professional_id() OR app_is_platform_staff());
--> statement-breakpoint
-- Professionals ask for a country; only compliance (not for themselves) marks it verified.
CREATE OR REPLACE FUNCTION guard_professional_jurisdictions() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE subject uuid := (SELECT user_id FROM professionals WHERE id = COALESCE(NEW.professional_id, OLD.professional_id));
BEGIN
  IF app_is_db_owner('professional_jurisdictions') THEN RETURN COALESCE(NEW, OLD); END IF;
  IF app_is_verifier() AND subject <> app_user_id() THEN
    IF TG_OP <> 'DELETE' AND NEW.verified_at IS NOT NULL AND (TG_OP = 'INSERT' OR OLD.verified_at IS NULL) THEN
      NEW.verified_by := app_user_id();
    END IF;
    RETURN COALESCE(NEW, OLD);
  END IF;
  IF subject = app_user_id() THEN
    IF TG_OP = 'DELETE' THEN RETURN OLD; END IF;
    IF TG_OP = 'INSERT' AND NEW.verified_at IS NULL AND NEW.verified_by IS NULL THEN RETURN NEW; END IF;
    IF TG_OP = 'UPDATE' AND OLD.verified_at IS NULL AND NEW.verified_at IS NULL AND NEW.verified_by IS NULL AND NEW.professional_id = OLD.professional_id THEN RETURN NEW; END IF;
  END IF;
  RAISE EXCEPTION 'professional_protected' USING ERRCODE = '42501';
END $$;
--> statement-breakpoint
CREATE TRIGGER professional_jurisdictions_guard BEFORE INSERT OR UPDATE OR DELETE ON professional_jurisdictions FOR EACH ROW EXECUTE FUNCTION guard_professional_jurisdictions();
--> statement-breakpoint
ALTER TABLE verification_checks ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY verification_checks_access ON verification_checks
  USING (app_is_platform_staff() OR (professional_id IS NOT NULL AND professional_id = app_professional_id()))
  WITH CHECK (app_is_platform_staff() OR (professional_id IS NOT NULL AND professional_id = app_professional_id()));
--> statement-breakpoint
-- The professional submits a pending check with evidence; a compliance reviewer (not themselves) records the result.
CREATE OR REPLACE FUNCTION guard_verification_checks() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE subject uuid := (SELECT user_id FROM professionals WHERE id = COALESCE(NEW.professional_id, OLD.professional_id));
BEGIN
  IF app_is_db_owner('verification_checks') THEN RETURN COALESCE(NEW, OLD); END IF;
  IF TG_OP = 'DELETE' THEN RAISE EXCEPTION 'record_immutable' USING ERRCODE = '42501'; END IF;
  IF app_is_verifier() AND subject IS DISTINCT FROM app_user_id() THEN
    IF NEW.result <> 'pending' AND (TG_OP = 'INSERT' OR NEW.result IS DISTINCT FROM OLD.result) THEN
      NEW.reviewer_id := app_user_id();
      NEW.checked_at := now();
    END IF;
    RETURN NEW;
  END IF;
  IF subject = app_user_id() AND NEW.result = 'pending' AND NEW.reviewer_id IS NULL AND NEW.checked_at IS NULL
     AND (TG_OP = 'INSERT' OR (OLD.result = 'pending' AND NEW.type = OLD.type AND NEW.professional_id = OLD.professional_id)) THEN
    RETURN NEW;
  END IF;
  RAISE EXCEPTION 'verification_reviewer_only' USING ERRCODE = '42501';
END $$;
--> statement-breakpoint
CREATE TRIGGER verification_checks_guard BEFORE INSERT OR UPDATE OR DELETE ON verification_checks FOR EACH ROW EXECUTE FUNCTION guard_verification_checks();
--> statement-breakpoint
-- ---------- Evidence documents owned by a professional ----------
DROP POLICY documents_access ON documents;
--> statement-breakpoint
CREATE POLICY documents_access ON documents USING (
  deleted_at IS NULL AND (
    app_is_platform_staff()
    OR owner_client_id = app_client_id()
    OR (owner_professional_id IS NOT NULL AND owner_professional_id = app_professional_id())
    OR (case_id IS NOT NULL AND app_is_assigned_to_case(case_id))
    OR (case_id IS NOT NULL AND organisation_id IS NOT NULL AND app_can_access_case(case_id))
  )
) WITH CHECK (
  app_is_platform_staff()
  OR owner_client_id = app_client_id()
  OR (owner_professional_id IS NOT NULL AND owner_professional_id = app_professional_id())
  OR (case_id IS NOT NULL AND app_is_assigned_to_case(case_id))
);
--> statement-breakpoint
CREATE OR REPLACE FUNCTION guard_documents() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE staff boolean;
BEGIN
  IF app_is_db_owner('documents') OR app_is_platform_staff() THEN
    RETURN COALESCE(NEW, OLD);
  END IF;
  IF TG_OP = 'DELETE' THEN
    RAISE EXCEPTION 'document_protected' USING ERRCODE = '42501';
  END IF;
  -- Verification evidence: owned by the professional, never on a case or a client, never self-reviewed.
  IF NEW.owner_professional_id IS NOT NULL OR (TG_OP = 'UPDATE' AND OLD.owner_professional_id IS NOT NULL) THEN
    IF NEW.owner_professional_id IS DISTINCT FROM app_professional_id() OR NEW.owner_client_id IS NOT NULL OR NEW.case_id IS NOT NULL
       OR NEW.status IN ('under_review', 'accepted', 'rejected')
       OR (TG_OP = 'UPDATE' AND (OLD.owner_professional_id IS DISTINCT FROM NEW.owner_professional_id OR OLD.status IN ('under_review', 'accepted'))) THEN
      RAISE EXCEPTION 'document_protected' USING ERRCODE = '42501';
    END IF;
    RETURN NEW;
  END IF;
  staff := NEW.case_id IS NOT NULL AND app_is_assigned_to_case(NEW.case_id)
           AND (TG_OP = 'INSERT' OR (OLD.case_id IS NOT NULL AND app_is_assigned_to_case(OLD.case_id)));
  -- A document can only be attached to a case of the same client.
  IF NEW.case_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM cases c WHERE c.id = NEW.case_id AND c.client_id = NEW.owner_client_id) THEN
    RAISE EXCEPTION 'document_case_mismatch' USING ERRCODE = '42501';
  END IF;
  IF staff THEN
    IF TG_OP = 'UPDATE' AND NEW.owner_client_id IS DISTINCT FROM OLD.owner_client_id THEN
      RAISE EXCEPTION 'document_protected' USING ERRCODE = '42501';
    END IF;
    RETURN NEW;
  END IF;
  -- The client: only their own documents, never review decisions.
  IF NEW.owner_client_id IS DISTINCT FROM app_client_id() OR NEW.status IN ('under_review', 'accepted', 'rejected') THEN
    RAISE EXCEPTION 'document_protected' USING ERRCODE = '42501';
  END IF;
  IF TG_OP = 'UPDATE' THEN
    IF OLD.status IN ('under_review', 'accepted')
       OR NEW.owner_client_id IS DISTINCT FROM OLD.owner_client_id
       OR (OLD.case_id IS NOT NULL AND NEW.case_id IS DISTINCT FROM OLD.case_id) THEN
      RAISE EXCEPTION 'document_protected' USING ERRCODE = '42501';
    END IF;
  END IF;
  RETURN NEW;
END $$;
--> statement-breakpoint
CREATE OR REPLACE FUNCTION app_soft_delete_document(p_doc uuid) RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE n int;
BEGIN
  UPDATE documents SET deleted_at = now()
   WHERE id = p_doc AND deleted_at IS NULL AND status NOT IN ('under_review', 'accepted')
     AND (owner_client_id = app_client_id() OR (owner_professional_id IS NOT NULL AND owner_professional_id = app_professional_id()) OR app_is_platform_staff());
  GET DIAGNOSTICS n = ROW_COUNT;
  RETURN n > 0;
END $$;
--> statement-breakpoint
-- ---------- Case assignment of professionals follows verification ----------
CREATE OR REPLACE FUNCTION guard_professional_assignment() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NEW.assignment_role = 'immigration_professional' AND NOT EXISTS (
    SELECT 1 FROM professionals p
      JOIN professional_jurisdictions j ON j.professional_id = p.id
      JOIN cases c ON c.id = NEW.case_id
     WHERE p.user_id = NEW.user_id AND p.status = 'verified' AND p.deleted_at IS NULL
       AND j.country_id = c.destination_country_id AND j.verified_at IS NOT NULL
       AND (j.valid_to IS NULL OR j.valid_to >= current_date)
  ) THEN
    RAISE EXCEPTION 'professional_not_verified_for_country' USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END $$;
--> statement-breakpoint
CREATE TRIGGER case_assignments_professional_guard BEFORE INSERT ON case_assignments FOR EACH ROW EXECUTE FUNCTION guard_professional_assignment();
--> statement-breakpoint
-- ---------- Roles: the professional role follows verification ----------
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
  -- The professional role is only for verified professionals, and compliance may grant or remove it.
  IF rkey = 'immigration_professional' THEN
    IF TG_OP <> 'DELETE' AND NOT EXISTS (SELECT 1 FROM professionals WHERE user_id = target_user AND status = 'verified' AND deleted_at IS NULL) THEN
      RAISE EXCEPTION 'professional_not_verified' USING ERRCODE = '42501';
    END IF;
    IF app_is_verifier() OR app_has_role('platform_admin') THEN RETURN COALESCE(NEW, OLD); END IF;
    RAISE EXCEPTION 'role_change_not_allowed' USING ERRCODE = '42501';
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
