-- ---------- Cases: only staff open cases; assigned staff progress them; nobody rewrites who the case belongs to ----------
CREATE OR REPLACE FUNCTION app_is_db_owner(tbl text) RETURNS boolean LANGUAGE sql STABLE AS $$
  SELECT current_user = (SELECT tableowner FROM pg_tables WHERE tablename = tbl AND schemaname = 'public')
$$;
--> statement-breakpoint
CREATE OR REPLACE FUNCTION guard_case_write() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF app_is_db_owner('cases') OR app_is_platform_staff() THEN
    RETURN COALESCE(NEW, OLD);
  END IF;
  IF TG_OP = 'UPDATE' AND app_is_assigned_to_case(OLD.id)
     AND (NEW.client_id, NEW.organisation_id, NEW.reference, NEW.destination_country_id, NEW.deleted_at)
         IS NOT DISTINCT FROM (OLD.client_id, OLD.organisation_id, OLD.reference, OLD.destination_country_id, OLD.deleted_at) THEN
    RETURN NEW;
  END IF;
  RAISE EXCEPTION 'case_staff_only' USING ERRCODE = '42501';
END $$;
--> statement-breakpoint
CREATE TRIGGER cases_write_guard BEFORE INSERT OR UPDATE OR DELETE ON cases FOR EACH ROW EXECUTE FUNCTION guard_case_write();
--> statement-breakpoint
-- Child records are written by platform staff or by staff assigned to the case. Assignments: platform staff only.
CREATE OR REPLACE FUNCTION guard_case_child_write() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE c uuid := COALESCE(NEW.case_id, OLD.case_id);
BEGIN
  IF app_is_db_owner(TG_TABLE_NAME) OR app_is_platform_staff() THEN
    RETURN COALESCE(NEW, OLD);
  END IF;
  IF TG_TABLE_NAME <> 'case_assignments' AND app_is_assigned_to_case(c) THEN
    RETURN COALESCE(NEW, OLD);
  END IF;
  RAISE EXCEPTION 'case_staff_only' USING ERRCODE = '42501';
END $$;
--> statement-breakpoint
DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['case_assignments','case_status_history','case_deadlines','case_tasks','case_notes','case_participants']
  LOOP
    EXECUTE format('CREATE TRIGGER %1$s_write_guard BEFORE INSERT OR UPDATE OR DELETE ON %1$I FOR EACH ROW EXECUTE FUNCTION guard_case_child_write()', t);
  END LOOP;
END $$;
--> statement-breakpoint
-- Status history is a record: never edited or removed by the application.
CREATE OR REPLACE FUNCTION forbid_change() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF app_is_db_owner(TG_TABLE_NAME) THEN RETURN COALESCE(NEW, OLD); END IF;
  RAISE EXCEPTION 'record_immutable' USING ERRCODE = '42501';
END $$;
--> statement-breakpoint
CREATE TRIGGER case_status_history_immutable BEFORE UPDATE OR DELETE ON case_status_history FOR EACH ROW EXECUTE FUNCTION forbid_change();
--> statement-breakpoint
CREATE TRIGGER document_reviews_immutable BEFORE UPDATE OR DELETE ON document_reviews FOR EACH ROW EXECUTE FUNCTION forbid_change();
--> statement-breakpoint
-- Document requests: staff create and manage them; the client may only mark one fulfilled with their own document.
CREATE OR REPLACE FUNCTION guard_document_requests() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF app_is_db_owner('document_requests') OR app_is_platform_staff() OR app_is_assigned_to_case(COALESCE(NEW.case_id, OLD.case_id)) THEN
    RETURN COALESCE(NEW, OLD);
  END IF;
  IF TG_OP = 'UPDATE' AND OLD.requested_from_client_id = app_client_id()
     AND OLD.status IN ('requested', 'overdue') AND NEW.status = 'fulfilled'
     AND EXISTS (SELECT 1 FROM documents d WHERE d.id = NEW.fulfilled_by_document_id AND d.owner_client_id = app_client_id() AND d.case_id = OLD.case_id)
     AND (NEW.case_id, NEW.requested_from_client_id, NEW.document_type, NEW.instructions, NEW.due_at, NEW.requested_by)
         IS NOT DISTINCT FROM (OLD.case_id, OLD.requested_from_client_id, OLD.document_type, OLD.instructions, OLD.due_at, OLD.requested_by) THEN
    RETURN NEW;
  END IF;
  RAISE EXCEPTION 'case_staff_only' USING ERRCODE = '42501';
END $$;
--> statement-breakpoint
CREATE TRIGGER document_requests_write_guard BEFORE INSERT OR UPDATE OR DELETE ON document_requests FOR EACH ROW EXECUTE FUNCTION guard_document_requests();
--> statement-breakpoint
-- ---------- Documents ----------
-- Soft deletion must be possible for owners, so the write check no longer requires deleted_at IS NULL.
DROP POLICY documents_access ON documents;
--> statement-breakpoint
CREATE POLICY documents_access ON documents USING (
  deleted_at IS NULL AND (
    app_is_platform_staff()
    OR owner_client_id = app_client_id()
    OR (case_id IS NOT NULL AND app_is_assigned_to_case(case_id))
    OR (case_id IS NOT NULL AND organisation_id IS NOT NULL AND app_can_access_case(case_id))
  )
) WITH CHECK (
  app_is_platform_staff()
  OR owner_client_id = app_client_id()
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
CREATE TRIGGER documents_write_guard BEFORE INSERT OR UPDATE OR DELETE ON documents FOR EACH ROW EXECUTE FUNCTION guard_documents();
--> statement-breakpoint
-- File versions are append-only for everyone except platform staff (rescans) and the owner role.
CREATE OR REPLACE FUNCTION guard_document_versions() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF app_is_db_owner('document_versions') OR app_is_platform_staff() OR TG_OP = 'INSERT' THEN
    RETURN COALESCE(NEW, OLD);
  END IF;
  RAISE EXCEPTION 'record_immutable' USING ERRCODE = '42501';
END $$;
--> statement-breakpoint
CREATE TRIGGER document_versions_guard BEFORE INSERT OR UPDATE OR DELETE ON document_versions FOR EACH ROW EXECUTE FUNCTION guard_document_versions();
--> statement-breakpoint
-- Reviews come from platform staff or staff assigned to the document's case.
CREATE OR REPLACE FUNCTION guard_document_reviews() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF app_is_db_owner('document_reviews') OR app_is_platform_staff() OR EXISTS (
    SELECT 1 FROM document_versions v JOIN documents d ON d.id = v.document_id
    WHERE v.id = NEW.document_version_id AND d.case_id IS NOT NULL AND app_is_assigned_to_case(d.case_id)
  ) THEN
    RETURN NEW;
  END IF;
  RAISE EXCEPTION 'case_staff_only' USING ERRCODE = '42501';
END $$;
--> statement-breakpoint
CREATE TRIGGER document_reviews_write_guard BEFORE INSERT ON document_reviews FOR EACH ROW EXECUTE FUNCTION guard_document_reviews();
--> statement-breakpoint
ALTER TABLE documents ADD CONSTRAINT documents_current_version_fk FOREIGN KEY (current_version_id) REFERENCES document_versions(id);
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS case_assignments_active_uq ON case_assignments (case_id, user_id) WHERE ended_at IS NULL;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS document_requests_client_idx ON document_requests (requested_from_client_id, status);
--> statement-breakpoint
-- Soft deletion by the owner. Row-level security would hide the deleted row from the UPDATE itself,
-- so this narrow function does it, with the same ownership and review-lock rules.
CREATE OR REPLACE FUNCTION app_soft_delete_document(p_doc uuid) RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE n int;
BEGIN
  UPDATE documents SET deleted_at = now()
   WHERE id = p_doc AND deleted_at IS NULL AND status NOT IN ('under_review', 'accepted')
     AND (owner_client_id = app_client_id() OR app_is_platform_staff());
  GET DIAGNOSTICS n = ROW_COUNT;
  RETURN n > 0;
END $$;
--> statement-breakpoint
REVOKE ALL ON FUNCTION app_soft_delete_document(uuid) FROM PUBLIC;
--> statement-breakpoint
GRANT EXECUTE ON FUNCTION app_soft_delete_document(uuid) TO gi_app;
