-- =====================================================================
-- Database-level security: request context, RLS, append-only audit log,
-- updated_at triggers. The web app connects as role `gi_app`, which does
-- NOT own the tables and does NOT have BYPASSRLS. Migrations run as owner.
-- =====================================================================

-- Role `gi_app` must already exist: see scripts/bootstrap-db.sql (run once by the DBA).

-- ---------- request context helpers ----------
-- The app sets these with set_config(..., true) at the start of every transaction
-- (see src/db/context.ts). They are transaction-local, so pooled connections never leak them.
CREATE OR REPLACE FUNCTION app_user_id() RETURNS uuid LANGUAGE sql STABLE AS $$
  SELECT NULLIF(current_setting('app.user_id', true), '')::uuid
$$;
--> statement-breakpoint
CREATE OR REPLACE FUNCTION app_has_role(r text) RETURNS boolean LANGUAGE sql STABLE AS $$
  SELECT r = ANY (string_to_array(COALESCE(current_setting('app.roles', true), ''), ','))
$$;
--> statement-breakpoint
CREATE OR REPLACE FUNCTION app_is_platform_staff() RETURNS boolean LANGUAGE sql STABLE AS $$
  SELECT app_has_role('super_admin') OR app_has_role('platform_admin') OR app_has_role('compliance_admin')
$$;
--> statement-breakpoint

-- SECURITY DEFINER helpers read membership tables without recursive RLS evaluation.
CREATE OR REPLACE FUNCTION app_client_id() RETURNS uuid LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT id FROM clients WHERE user_id = app_user_id() AND deleted_at IS NULL
$$;
--> statement-breakpoint
CREATE OR REPLACE FUNCTION app_is_assigned_to_case(p_case uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (
    SELECT 1 FROM case_assignments
    WHERE case_id = p_case AND user_id = app_user_id() AND ended_at IS NULL
  )
$$;
--> statement-breakpoint
CREATE OR REPLACE FUNCTION app_is_org_admin(p_org uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT p_org IS NOT NULL AND EXISTS (
    SELECT 1 FROM organisation_members
    WHERE organisation_id = p_org AND user_id = app_user_id() AND member_role IN ('owner','hr_admin','hr_viewer')
  )
$$;
--> statement-breakpoint
-- Employer staff may see an employee's case only if the employee consented to sharing.
CREATE OR REPLACE FUNCTION app_employer_can_see_client(p_org uuid, p_client uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT app_is_org_admin(p_org) AND EXISTS (
    SELECT 1 FROM clients c
    JOIN organisation_members m ON m.user_id = c.user_id AND m.organisation_id = p_org
    WHERE c.id = p_client AND m.employee_sharing_consent_at IS NOT NULL
  )
$$;
--> statement-breakpoint
CREATE OR REPLACE FUNCTION app_can_access_case(p_case uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (
    SELECT 1 FROM cases c WHERE c.id = p_case AND c.deleted_at IS NULL AND (
      app_is_platform_staff()
      OR c.client_id = app_client_id()
      OR app_is_assigned_to_case(c.id)
      OR app_employer_can_see_client(c.organisation_id, c.client_id)
    )
  )
$$;
--> statement-breakpoint

-- ---------- updated_at trigger ----------
CREATE OR REPLACE FUNCTION set_updated_at() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN NEW.updated_at = now(); RETURN NEW; END $$;
--> statement-breakpoint
DO $$
DECLARE t text;
BEGIN
  FOR t IN SELECT table_name FROM information_schema.columns
           WHERE table_schema = 'public' AND column_name = 'updated_at'
  LOOP
    EXECUTE format('DROP TRIGGER IF EXISTS trg_%1$s_updated_at ON %1$I', t);
    EXECUTE format('CREATE TRIGGER trg_%1$s_updated_at BEFORE UPDATE ON %1$I FOR EACH ROW EXECUTE FUNCTION set_updated_at()', t);
  END LOOP;
END $$;
--> statement-breakpoint

-- ---------- immutable published route versions ----------
CREATE OR REPLACE FUNCTION protect_published_route_version() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF OLD.status = 'published' AND (
       NEW.content IS DISTINCT FROM OLD.content
    OR NEW.effective_from IS DISTINCT FROM OLD.effective_from
    OR NEW.version_number IS DISTINCT FROM OLD.version_number
    OR NEW.route_id IS DISTINCT FROM OLD.route_id) THEN
    RAISE EXCEPTION 'Published route versions are immutable; create a new version instead';
  END IF;
  IF TG_OP = 'DELETE' THEN
    RAISE EXCEPTION 'Route versions cannot be deleted';
  END IF;
  RETURN NEW;
END $$;
--> statement-breakpoint
CREATE TRIGGER trg_route_versions_immutable BEFORE UPDATE OR DELETE ON route_versions
  FOR EACH ROW EXECUTE FUNCTION protect_published_route_version();
--> statement-breakpoint

-- ---------- append-only, hash-chained audit log ----------
-- SECURITY DEFINER: the inserting role usually cannot SELECT audit_logs (RLS), but the chain needs the previous hash.
CREATE OR REPLACE FUNCTION audit_logs_chain() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE prev text;
BEGIN
  PERFORM pg_advisory_xact_lock(7243001);
  SELECT row_hash INTO prev FROM audit_logs ORDER BY seq DESC LIMIT 1;
  NEW.prev_hash := prev;
  NEW.row_hash := encode(sha256(convert_to(
    COALESCE(prev,'') || NEW.id::text || COALESCE(NEW.actor_id::text,'') || NEW.action || NEW.entity_type ||
    COALESCE(NEW.entity_id::text,'') || COALESCE(NEW.before::text,'') || COALESCE(NEW.after::text,'') || NEW.created_at::text,
  'UTF8')), 'hex');
  RETURN NEW;
END $$;
--> statement-breakpoint
CREATE TRIGGER trg_audit_logs_chain BEFORE INSERT ON audit_logs FOR EACH ROW EXECUTE FUNCTION audit_logs_chain();
--> statement-breakpoint
CREATE OR REPLACE FUNCTION audit_logs_block_mutation() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN RAISE EXCEPTION 'audit_logs is append-only'; END $$;
--> statement-breakpoint
CREATE TRIGGER trg_audit_logs_no_update BEFORE UPDATE OR DELETE ON audit_logs FOR EACH ROW EXECUTE FUNCTION audit_logs_block_mutation();
--> statement-breakpoint

-- ---------- grants ----------
GRANT USAGE ON SCHEMA public TO gi_app;
--> statement-breakpoint
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO gi_app;
--> statement-breakpoint
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO gi_app;
--> statement-breakpoint
REVOKE UPDATE, DELETE ON audit_logs, access_logs FROM gi_app;
--> statement-breakpoint
REVOKE DELETE ON route_versions, payments, refunds, invoices, case_status_history FROM gi_app;
--> statement-breakpoint

-- ---------- row-level security ----------
-- Tenant-scoped tables. FORCE so that even the table owner is subject to policies when acting as gi_app.
ALTER TABLE clients ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY clients_access ON clients USING (
  app_is_platform_staff()
  OR user_id = app_user_id()
  OR app_employer_can_see_client(sponsoring_organisation_id, id)
  OR EXISTS (SELECT 1 FROM cases c WHERE c.client_id = clients.id AND app_is_assigned_to_case(c.id))
) WITH CHECK (app_is_platform_staff() OR user_id = app_user_id());
--> statement-breakpoint

ALTER TABLE client_addresses ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY client_addresses_access ON client_addresses USING (
  app_is_platform_staff() OR client_id = app_client_id()
  OR EXISTS (SELECT 1 FROM cases c WHERE c.client_id = client_addresses.client_id AND app_is_assigned_to_case(c.id))
);
--> statement-breakpoint
ALTER TABLE client_nationalities ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY client_nationalities_access ON client_nationalities USING (
  app_is_platform_staff() OR client_id = app_client_id()
  OR EXISTS (SELECT 1 FROM cases c WHERE c.client_id = client_nationalities.client_id AND app_is_assigned_to_case(c.id))
);
--> statement-breakpoint
ALTER TABLE dependants ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY dependants_access ON dependants USING (
  app_is_platform_staff() OR client_id = app_client_id()
  OR EXISTS (SELECT 1 FROM cases c WHERE c.client_id = dependants.client_id AND app_is_assigned_to_case(c.id))
);
--> statement-breakpoint

ALTER TABLE assessments ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY assessments_access ON assessments USING (
  app_is_platform_staff()
  OR (client_id IS NOT NULL AND client_id = app_client_id())
  OR (client_id IS NULL AND anonymous_token_hash IS NOT NULL
      AND anonymous_token_hash = current_setting('app.anon_token_hash', true))
  OR app_is_org_admin(organisation_id)
);
--> statement-breakpoint
ALTER TABLE assessment_answers ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY assessment_answers_access ON assessment_answers USING (
  EXISTS (SELECT 1 FROM assessments a WHERE a.id = assessment_answers.assessment_id)
);
--> statement-breakpoint
ALTER TABLE assessment_results ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY assessment_results_access ON assessment_results USING (
  EXISTS (SELECT 1 FROM assessments a WHERE a.id = assessment_results.assessment_id)
);
--> statement-breakpoint

ALTER TABLE cases ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY cases_access ON cases USING (app_can_access_case(id))
  WITH CHECK (app_is_platform_staff() OR app_has_role('caseworker') OR client_id = app_client_id());
--> statement-breakpoint

-- Child tables of cases share the case policy.
DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['case_participants','case_assignments','case_status_history','case_deadlines','document_requests','conversations']
  LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('CREATE POLICY %1$s_access ON %1$I USING (app_can_access_case(case_id))', t);
  END LOOP;
END $$;
--> statement-breakpoint

-- Internal notes and internal tasks are hidden from clients and employers.
ALTER TABLE case_notes ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY case_notes_access ON case_notes USING (
  app_is_platform_staff() OR app_is_assigned_to_case(case_id)
  OR (is_internal = false AND app_can_access_case(case_id))
);
--> statement-breakpoint
ALTER TABLE case_tasks ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY case_tasks_access ON case_tasks USING (
  app_is_platform_staff() OR app_is_assigned_to_case(case_id)
  OR (visible_to_client = true AND app_can_access_case(case_id))
);
--> statement-breakpoint

ALTER TABLE documents ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY documents_access ON documents USING (
  deleted_at IS NULL AND (
    app_is_platform_staff()
    OR owner_client_id = app_client_id()
    OR (case_id IS NOT NULL AND app_is_assigned_to_case(case_id))
    OR (case_id IS NOT NULL AND organisation_id IS NOT NULL AND app_can_access_case(case_id))
  )
);
--> statement-breakpoint
ALTER TABLE document_versions ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY document_versions_access ON document_versions USING (
  EXISTS (SELECT 1 FROM documents d WHERE d.id = document_versions.document_id)
);
--> statement-breakpoint
ALTER TABLE document_reviews ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY document_reviews_access ON document_reviews USING (
  EXISTS (SELECT 1 FROM document_versions v WHERE v.id = document_reviews.document_version_id)
);
--> statement-breakpoint

ALTER TABLE messages ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY messages_access ON messages USING (
  app_is_platform_staff() OR EXISTS (
    SELECT 1 FROM conversation_participants p
    WHERE p.conversation_id = messages.conversation_id AND p.user_id = app_user_id()
  )
) WITH CHECK (sender_id = app_user_id());
--> statement-breakpoint
ALTER TABLE notifications ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY notifications_owner ON notifications USING (user_id = app_user_id() OR app_is_platform_staff());
--> statement-breakpoint

ALTER TABLE invoices ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY invoices_access ON invoices USING (
  app_is_platform_staff() OR app_has_role('finance_manager')
  OR client_id = app_client_id()
  OR app_is_org_admin(organisation_id)
  OR professional_id IN (SELECT id FROM professionals WHERE user_id = app_user_id())
);
--> statement-breakpoint
ALTER TABLE payments ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY payments_access ON payments USING (
  EXISTS (SELECT 1 FROM invoices i WHERE i.id = payments.invoice_id)
);
--> statement-breakpoint

ALTER TABLE ai_conversations ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY ai_conversations_access ON ai_conversations USING (
  app_is_platform_staff() OR user_id = app_user_id()
);
--> statement-breakpoint
ALTER TABLE ai_messages ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY ai_messages_access ON ai_messages USING (
  EXISTS (SELECT 1 FROM ai_conversations c WHERE c.id = ai_messages.conversation_id)
);
--> statement-breakpoint

ALTER TABLE user_consents ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY user_consents_owner ON user_consents USING (user_id = app_user_id() OR app_is_platform_staff());
--> statement-breakpoint
ALTER TABLE data_requests ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY data_requests_owner ON data_requests USING (user_id = app_user_id() OR app_is_platform_staff());
--> statement-breakpoint

ALTER TABLE audit_logs ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY audit_logs_insert ON audit_logs FOR INSERT WITH CHECK (true);
--> statement-breakpoint
CREATE POLICY audit_logs_read ON audit_logs FOR SELECT USING (app_has_role('super_admin') OR app_has_role('compliance_admin'));
