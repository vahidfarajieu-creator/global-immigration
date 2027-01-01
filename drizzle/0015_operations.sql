CREATE TABLE "error_events" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"path" varchar(300) NOT NULL,
	"method" varchar(10) NOT NULL,
	"message" varchar(500) NOT NULL,
	"digest" varchar(64),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "page_views" (
	"day" date NOT NULL,
	"path" varchar(200) NOT NULL,
	"locale" varchar(10) NOT NULL,
	"views" integer DEFAULT 0 NOT NULL,
	CONSTRAINT "page_views_day_path_locale_pk" PRIMARY KEY("day","path","locale")
);
--> statement-breakpoint
ALTER TABLE "assessments" ADD COLUMN "subject_label" varchar(120);--> statement-breakpoint
ALTER TABLE "conversations" ADD COLUMN "kind" varchar(20) DEFAULT 'case' NOT NULL;--> statement-breakpoint
ALTER TABLE "conversations" ADD COLUMN "professional_id" uuid;--> statement-breakpoint
ALTER TABLE "conversations" ADD COLUMN "last_message_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "conversations" ADD COLUMN "closed_at" timestamp with time zone;--> statement-breakpoint
CREATE INDEX "error_events_created_idx" ON "error_events" USING btree ("created_at");--> statement-breakpoint
ALTER TABLE "conversations" ADD CONSTRAINT "conversations_professional_id_professionals_id_fk" FOREIGN KEY ("professional_id") REFERENCES "public"."professionals"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "commissions_payment_uq" ON "commissions" USING btree ("payment_id");--> statement-breakpoint

-- ====================== messaging ======================
-- Access follows the kind of conversation; conversation_participants only stores read markers and never grants access.
ALTER TABLE conversations ADD CONSTRAINT conversations_kind_subject CHECK (
  (kind = 'case' AND case_id IS NOT NULL) OR kind = 'support' OR (kind = 'enquiry' AND professional_id IS NOT NULL) OR (kind = 'employer' AND organisation_id IS NOT NULL)
);
--> statement-breakpoint
CREATE OR REPLACE FUNCTION app_is_front_office() RETURNS boolean LANGUAGE sql STABLE AS $$
  SELECT app_is_platform_staff() OR app_has_role('caseworker')
$$;
--> statement-breakpoint
CREATE OR REPLACE FUNCTION app_conversation_member(p_kind text, p_case uuid, p_org uuid, p_prof uuid, p_creator uuid) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT app_user_id() IS NOT NULL AND (
    app_is_platform_staff()
    OR (p_kind = 'case' AND EXISTS (SELECT 1 FROM cases c WHERE c.id = p_case AND c.deleted_at IS NULL AND (c.client_id = app_client_id() OR app_is_assigned_to_case(c.id))))
    OR (p_kind = 'support' AND (p_creator = app_user_id() OR app_has_role('caseworker')))
    OR (p_kind = 'enquiry' AND (p_creator = app_user_id() OR p_prof = app_professional_id()))
    OR (p_kind = 'employer' AND app_is_org_admin(p_org))
  )
$$;
--> statement-breakpoint
CREATE OR REPLACE FUNCTION app_can_read_conversation(p_conv uuid) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM conversations c WHERE c.id = p_conv AND app_conversation_member(c.kind, c.case_id, c.organisation_id, c.professional_id, c.created_by))
$$;
--> statement-breakpoint
GRANT EXECUTE ON FUNCTION app_is_front_office(), app_conversation_member(text, uuid, uuid, uuid, uuid), app_can_read_conversation(uuid) TO gi_app;
--> statement-breakpoint
DROP POLICY IF EXISTS conversations_access ON conversations;
--> statement-breakpoint
CREATE POLICY conversations_read ON conversations FOR SELECT USING (app_conversation_member(kind, case_id, organisation_id, professional_id, created_by));
--> statement-breakpoint
CREATE POLICY conversations_start ON conversations FOR INSERT WITH CHECK (
  created_by = app_user_id() AND closed_at IS NULL AND (
    app_is_platform_staff()
    OR (kind = 'case' AND app_conversation_member(kind, case_id, organisation_id, professional_id, created_by))
    OR (kind = 'support' AND case_id IS NULL AND organisation_id IS NULL AND professional_id IS NULL)
    OR (kind = 'enquiry' AND case_id IS NULL AND organisation_id IS NULL AND app_professional_public(professional_id))
    OR (kind = 'employer' AND case_id IS NULL AND professional_id IS NULL AND app_is_org_admin(organisation_id))
  )
);
--> statement-breakpoint
CREATE POLICY conversations_update ON conversations FOR UPDATE
  USING (app_conversation_member(kind, case_id, organisation_id, professional_id, created_by))
  WITH CHECK (app_conversation_member(kind, case_id, organisation_id, professional_id, created_by));
--> statement-breakpoint
CREATE OR REPLACE FUNCTION guard_conversation() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.kind <> OLD.kind OR NEW.created_by <> OLD.created_by OR NEW.case_id IS DISTINCT FROM OLD.case_id
     OR NEW.organisation_id IS DISTINCT FROM OLD.organisation_id OR NEW.professional_id IS DISTINCT FROM OLD.professional_id
     OR NEW.subject IS DISTINCT FROM OLD.subject THEN
    RAISE EXCEPTION 'conversation_immutable' USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END $$;
--> statement-breakpoint
CREATE TRIGGER conversations_guard BEFORE UPDATE ON conversations FOR EACH ROW EXECUTE FUNCTION guard_conversation();
--> statement-breakpoint
ALTER TABLE conversation_participants ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY conversation_participants_own ON conversation_participants
  USING (user_id = app_user_id())
  WITH CHECK (user_id = app_user_id() AND app_can_read_conversation(conversation_id));
--> statement-breakpoint
DROP POLICY IF EXISTS messages_access ON messages;
--> statement-breakpoint
CREATE POLICY messages_read ON messages FOR SELECT USING (app_can_read_conversation(conversation_id));
--> statement-breakpoint
-- No UPDATE or DELETE policy: a sent message is part of the record.
CREATE POLICY messages_send ON messages FOR INSERT WITH CHECK (
  sender_id = app_user_id() AND app_can_read_conversation(conversation_id)
  AND EXISTS (SELECT 1 FROM conversations c WHERE c.id = messages.conversation_id AND c.closed_at IS NULL)
);
--> statement-breakpoint
ALTER TABLE attachments ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
-- A file can be attached only from the same case, and only by someone who can already open it.
CREATE POLICY attachments_read ON attachments FOR SELECT USING (
  EXISTS (SELECT 1 FROM messages m WHERE m.id = attachments.message_id)
  AND EXISTS (SELECT 1 FROM document_versions v WHERE v.id = attachments.document_version_id)
);
--> statement-breakpoint
CREATE POLICY attachments_add ON attachments FOR INSERT WITH CHECK (
  EXISTS (
    SELECT 1 FROM messages m JOIN conversations c ON c.id = m.conversation_id
      JOIN documents d ON d.case_id = c.case_id JOIN document_versions v ON v.document_id = d.id
    WHERE m.id = attachments.message_id AND m.sender_id = app_user_id() AND v.id = attachments.document_version_id
  )
);
--> statement-breakpoint
-- Tells the other side about a new message (one unread notice per conversation), without showing its text.
CREATE OR REPLACE FUNCTION notify_new_message() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE c conversations%ROWTYPE;
BEGIN
  SELECT * INTO c FROM conversations WHERE id = NEW.conversation_id;
  UPDATE conversations SET last_message_at = NEW.created_at WHERE id = c.id;
  INSERT INTO notifications (user_id, channel, template_key, payload, link_path, status)
  SELECT r.uid, 'in_app', 'message', jsonb_build_object('subject', coalesce(c.subject, ''), 'kind', c.kind),
         CASE WHEN r.staff THEN '/admin/messages/' ELSE '/account/messages/' END || c.id::text, 'sent'
  FROM (
    SELECT uid, bool_or(staff) AS staff FROM (
      SELECT cl.user_id AS uid, false AS staff FROM cases ca JOIN clients cl ON cl.id = ca.client_id WHERE c.kind = 'case' AND ca.id = c.case_id
      UNION ALL SELECT a.user_id, false FROM case_assignments a WHERE c.kind = 'case' AND a.case_id = c.case_id AND a.ended_at IS NULL
      UNION ALL SELECT c.created_by, app_user_is_staff(c.created_by) WHERE c.kind IN ('support','enquiry','employer')
      UNION ALL SELECT p.user_id, false FROM professionals p WHERE c.kind = 'enquiry' AND p.id = c.professional_id
      UNION ALL SELECT m.user_id, false FROM organisation_members m WHERE c.kind = 'employer' AND m.organisation_id = c.organisation_id AND m.member_role IN ('owner','hr_admin')
      UNION ALL SELECT ur.user_id, true FROM user_roles ur JOIN roles r ON r.id = ur.role_id WHERE c.kind IN ('support','employer') AND r.key = 'platform_admin'
    ) x WHERE uid IS NOT NULL AND uid <> NEW.sender_id GROUP BY uid
  ) r
  WHERE NOT EXISTS (
    SELECT 1 FROM notifications n WHERE n.user_id = r.uid AND n.template_key = 'message' AND n.read_at IS NULL AND n.link_path LIKE '%/messages/' || c.id::text
  );
  RETURN NEW;
END $$;
--> statement-breakpoint
CREATE OR REPLACE FUNCTION app_user_is_staff(p_user uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM user_roles ur JOIN roles r ON r.id = ur.role_id WHERE ur.user_id = p_user AND r.key IN ('super_admin','platform_admin','compliance_admin','caseworker'))
$$;
--> statement-breakpoint
GRANT EXECUTE ON FUNCTION app_user_is_staff(uuid) TO gi_app;
--> statement-breakpoint
CREATE TRIGGER messages_notify AFTER INSERT ON messages FOR EACH ROW EXECUTE FUNCTION notify_new_message();
--> statement-breakpoint

-- ====================== finance ======================
CREATE OR REPLACE FUNCTION app_is_finance() RETURNS boolean LANGUAGE sql STABLE AS $$
  SELECT app_is_platform_staff() OR app_has_role('finance_manager')
$$;
--> statement-breakpoint
GRANT EXECUTE ON FUNCTION app_is_finance() TO gi_app;
--> statement-breakpoint
ALTER TABLE commissions ADD CONSTRAINT commissions_status CHECK (status IN ('accrued','paid_out','void'));
--> statement-breakpoint
ALTER TABLE commissions ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY commissions_read ON commissions FOR SELECT USING (app_is_finance() OR professional_id = app_professional_id());
--> statement-breakpoint
CREATE POLICY commissions_insert ON commissions FOR INSERT WITH CHECK (app_is_finance());
--> statement-breakpoint
CREATE POLICY commissions_update ON commissions FOR UPDATE USING (app_is_finance()) WITH CHECK (app_is_finance());
--> statement-breakpoint
ALTER TABLE subscriptions ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY subscriptions_read ON subscriptions FOR SELECT USING (app_is_finance() OR professional_id = app_professional_id() OR app_is_org_admin(organisation_id));
--> statement-breakpoint
CREATE POLICY subscriptions_insert ON subscriptions FOR INSERT WITH CHECK (app_is_finance());
--> statement-breakpoint
CREATE POLICY subscriptions_update ON subscriptions FOR UPDATE USING (app_is_finance()) WITH CHECK (app_is_finance());
--> statement-breakpoint
ALTER TABLE tax_records ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY tax_records_read ON tax_records FOR SELECT USING (app_is_finance());
--> statement-breakpoint
CREATE POLICY tax_records_insert ON tax_records FOR INSERT WITH CHECK (app_is_finance());
--> statement-breakpoint
DO $$
DECLARE t text;
BEGIN
  -- Public price information: everyone reads, finance and platform staff write.
  FOREACH t IN ARRAY ARRAY['service_catalogue','pricing_plans','exchange_rates','currencies'] LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('CREATE POLICY %1$s_read ON %1$I FOR SELECT USING (true)', t);
    EXECUTE format('CREATE POLICY %1$s_insert ON %1$I FOR INSERT WITH CHECK (app_is_finance())', t);
    EXECUTE format('CREATE POLICY %1$s_update ON %1$I FOR UPDATE USING (app_is_finance()) WITH CHECK (app_is_finance())', t);
  END LOOP;
END $$;
--> statement-breakpoint
-- Refunds: asked for by one person, decided by another, never more than was paid, and never rewritten afterwards.
CREATE OR REPLACE FUNCTION guard_refund() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE paid numeric; taken numeric; st payment_status;
BEGIN
  IF TG_OP = 'INSERT' THEN
    IF NEW.status <> 'requested' OR NEW.approved_by IS NOT NULL OR NEW.requested_by IS DISTINCT FROM app_user_id() THEN
      RAISE EXCEPTION 'refund_transition' USING ERRCODE = '42501';
    END IF;
    SELECT amount, status INTO paid, st FROM payments WHERE id = NEW.payment_id FOR UPDATE;
    IF st IS NULL OR st NOT IN ('succeeded','partially_refunded') THEN RAISE EXCEPTION 'refund_not_possible' USING ERRCODE = '42501'; END IF;
    SELECT coalesce(sum(amount), 0) INTO taken FROM refunds WHERE payment_id = NEW.payment_id AND status NOT IN ('rejected','failed');
    IF taken + NEW.amount > paid THEN RAISE EXCEPTION 'refund_too_large' USING ERRCODE = '42501'; END IF;
    RETURN NEW;
  END IF;
  IF NEW.payment_id <> OLD.payment_id OR NEW.amount <> OLD.amount OR NEW.requested_by <> OLD.requested_by OR NEW.reason <> OLD.reason THEN
    RAISE EXCEPTION 'refund_immutable' USING ERRCODE = '42501';
  END IF;
  IF NEW.status IS DISTINCT FROM OLD.status THEN
    IF NOT ((OLD.status = 'requested' AND NEW.status IN ('approved','rejected')) OR (OLD.status = 'approved' AND NEW.status IN ('processing','succeeded','failed')) OR (OLD.status = 'processing' AND NEW.status IN ('succeeded','failed'))) THEN
      RAISE EXCEPTION 'refund_transition' USING ERRCODE = '42501';
    END IF;
    IF OLD.status = 'requested' AND (NEW.approved_by IS DISTINCT FROM app_user_id() OR NEW.approved_by = OLD.requested_by) THEN
      RAISE EXCEPTION 'refund_second_person' USING ERRCODE = '42501';
    END IF;
  END IF;
  IF OLD.approved_by IS NOT NULL AND NEW.approved_by IS DISTINCT FROM OLD.approved_by THEN
    RAISE EXCEPTION 'refund_immutable' USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END $$;
--> statement-breakpoint
CREATE TRIGGER refunds_guard BEFORE INSERT OR UPDATE ON refunds FOR EACH ROW EXECUTE FUNCTION guard_refund();
--> statement-breakpoint
-- Who an invoice is billed to, for the printed receipt: the client themselves, the professional on it, or finance.
CREATE OR REPLACE FUNCTION app_invoice_bill_to(p_invoice uuid) RETURNS text LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT coalesce(o.legal_name, nullif(trim(coalesce(pr.given_name,'') || ' ' || coalesce(pr.family_name,'')), ''), pr.display_name, u.email)
  FROM invoices i LEFT JOIN organisations o ON o.id = i.organisation_id LEFT JOIN clients c ON c.id = i.client_id
    LEFT JOIN users u ON u.id = c.user_id LEFT JOIN profiles pr ON pr.user_id = c.user_id
  WHERE i.id = p_invoice AND (app_is_finance() OR i.client_id = app_client_id() OR app_is_org_admin(i.organisation_id) OR i.professional_id = app_professional_id())
$$;
--> statement-breakpoint
GRANT EXECUTE ON FUNCTION app_invoice_bill_to(uuid) TO gi_app;
--> statement-breakpoint

-- ====================== appointments: caseworkers help run the calendar ======================
DROP POLICY appointments_read ON appointments;
--> statement-breakpoint
CREATE POLICY appointments_read ON appointments FOR SELECT USING (app_is_front_office() OR client_id = app_client_id() OR professional_id = app_professional_id());
--> statement-breakpoint
DROP POLICY appointments_update ON appointments;
--> statement-breakpoint
CREATE POLICY appointments_update ON appointments FOR UPDATE
  USING (app_is_front_office() OR client_id = app_client_id() OR professional_id = app_professional_id())
  WITH CHECK (app_is_front_office() OR client_id = app_client_id() OR professional_id = app_professional_id());
--> statement-breakpoint
CREATE OR REPLACE FUNCTION guard_appointment() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE is_client boolean; is_prof boolean;
BEGIN
  PERFORM pg_advisory_xact_lock(hashtext('appt:' || NEW.professional_id::text));
  IF TG_OP = 'UPDATE' THEN
    IF NEW.professional_id <> OLD.professional_id OR NEW.client_id <> OLD.client_id OR NEW.starts_at <> OLD.starts_at OR NEW.ends_at <> OLD.ends_at
       OR NEW.professional_service_id IS DISTINCT FROM OLD.professional_service_id THEN
      RAISE EXCEPTION 'appointment_immutable' USING ERRCODE = '42501';
    END IF;
    -- Only finance and platform staff connect an invoice; only the professional or the office sets the meeting link.
    IF NEW.invoice_id IS DISTINCT FROM OLD.invoice_id AND NOT app_is_platform_staff() THEN
      RAISE EXCEPTION 'appointment_transition' USING ERRCODE = '42501';
    END IF;
    IF NEW.meeting_url IS DISTINCT FROM OLD.meeting_url AND NOT app_is_front_office()
       AND NOT coalesce(OLD.professional_id = app_professional_id(), false) THEN
      RAISE EXCEPTION 'appointment_transition' USING ERRCODE = '42501';
    END IF;
    IF NEW.status IS DISTINCT FROM OLD.status AND NOT app_is_front_office() THEN
      is_client := coalesce(OLD.client_id = app_client_id(), false);
      is_prof := coalesce(OLD.professional_id = app_professional_id(), false);
      IF NOT (
        (is_client AND OLD.status IN ('requested','confirmed') AND NEW.status = 'cancelled')
        OR (is_prof AND OLD.status = 'requested' AND NEW.status IN ('confirmed','cancelled'))
        OR (is_prof AND OLD.status = 'confirmed' AND NEW.status IN ('completed','cancelled','no_show'))
      ) THEN
        RAISE EXCEPTION 'appointment_transition' USING ERRCODE = '42501';
      END IF;
    END IF;
  END IF;
  IF NEW.status IN ('requested','confirmed') AND EXISTS (
    SELECT 1 FROM appointments a WHERE a.professional_id = NEW.professional_id AND a.id <> NEW.id
      AND a.status IN ('requested','confirmed') AND a.starts_at < NEW.ends_at AND a.ends_at > NEW.starts_at
  ) THEN
    RAISE EXCEPTION 'slot_taken' USING ERRCODE = '23P01';
  END IF;
  RETURN NEW;
END $$;
--> statement-breakpoint
CREATE OR REPLACE FUNCTION app_appointment_client_email(p_appt uuid) RETURNS text LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT u.email FROM appointments a JOIN clients c ON c.id = a.client_id JOIN users u ON u.id = c.user_id
  WHERE a.id = p_appt AND (a.professional_id = app_professional_id() OR app_is_front_office())
$$;
--> statement-breakpoint

-- ====================== compliance, settings, logs ======================
CREATE OR REPLACE FUNCTION app_is_compliance() RETURNS boolean LANGUAGE sql STABLE AS $$
  SELECT app_has_role('super_admin') OR app_has_role('compliance_admin')
$$;
--> statement-breakpoint
GRANT EXECUTE ON FUNCTION app_is_compliance() TO gi_app;
--> statement-breakpoint
DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['incident_records','retention_policies','compliance_reviews'] LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('CREATE POLICY %1$s_read ON %1$I FOR SELECT USING (app_is_platform_staff())', t);
    EXECUTE format('CREATE POLICY %1$s_insert ON %1$I FOR INSERT WITH CHECK (app_is_compliance())', t);
    EXECUTE format('CREATE POLICY %1$s_update ON %1$I FOR UPDATE USING (app_is_compliance()) WITH CHECK (app_is_compliance())', t);
  END LOOP;
END $$;
--> statement-breakpoint
DROP POLICY IF EXISTS legal_holds_staff ON legal_holds;
--> statement-breakpoint
CREATE POLICY legal_holds_read ON legal_holds FOR SELECT USING (app_is_platform_staff());
--> statement-breakpoint
CREATE POLICY legal_holds_place ON legal_holds FOR INSERT WITH CHECK (app_is_compliance() AND placed_by = app_user_id() AND released_at IS NULL);
--> statement-breakpoint
CREATE POLICY legal_holds_release ON legal_holds FOR UPDATE USING (app_is_compliance() AND released_at IS NULL) WITH CHECK (app_is_compliance() AND released_by = app_user_id());
--> statement-breakpoint
ALTER TABLE platform_settings ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY platform_settings_read ON platform_settings FOR SELECT USING (key LIKE 'public.%' OR app_is_finance());
--> statement-breakpoint
CREATE POLICY platform_settings_insert ON platform_settings FOR INSERT WITH CHECK (app_has_role('super_admin') OR app_has_role('platform_admin'));
--> statement-breakpoint
CREATE POLICY platform_settings_update ON platform_settings FOR UPDATE USING (app_has_role('super_admin') OR app_has_role('platform_admin')) WITH CHECK (app_has_role('super_admin') OR app_has_role('platform_admin'));
--> statement-breakpoint
ALTER TABLE translation_records ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY translation_records_read ON translation_records FOR SELECT USING (true);
--> statement-breakpoint
CREATE POLICY translation_records_insert ON translation_records FOR INSERT WITH CHECK (app_has_role('super_admin') OR app_has_role('platform_admin') OR app_has_role('content_editor'));
--> statement-breakpoint
CREATE POLICY translation_records_update ON translation_records FOR UPDATE USING (app_has_role('super_admin') OR app_has_role('platform_admin') OR app_has_role('content_editor')) WITH CHECK (app_has_role('super_admin') OR app_has_role('platform_admin') OR app_has_role('content_editor'));
--> statement-breakpoint
CREATE POLICY translation_records_delete ON translation_records FOR DELETE USING (app_has_role('super_admin') OR app_has_role('platform_admin') OR app_has_role('content_editor'));
--> statement-breakpoint
-- Logs: anyone's request may write one, only staff may read them, nobody may change them.
DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['access_logs','email_logs','error_events'] LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('CREATE POLICY %1$s_read ON %1$I FOR SELECT USING (app_is_platform_staff())', t);
    EXECUTE format('CREATE POLICY %1$s_insert ON %1$I FOR INSERT WITH CHECK (true)', t);
  END LOOP;
END $$;
--> statement-breakpoint
ALTER TABLE activity_logs ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY activity_logs_read ON activity_logs FOR SELECT USING (app_is_platform_staff() OR (case_id IS NOT NULL AND app_can_access_case(case_id)));
--> statement-breakpoint
CREATE POLICY activity_logs_insert ON activity_logs FOR INSERT WITH CHECK (actor_id = app_user_id() AND (app_is_platform_staff() OR (case_id IS NOT NULL AND app_can_access_case(case_id))));
--> statement-breakpoint
ALTER TABLE page_views ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY page_views_read ON page_views FOR SELECT USING (app_is_platform_staff());
--> statement-breakpoint
GRANT SELECT, INSERT ON error_events, page_views TO gi_app;
--> statement-breakpoint
CREATE OR REPLACE FUNCTION app_count_view(p_path text, p_locale text) RETURNS void LANGUAGE sql SECURITY DEFINER SET search_path = public AS $$
  INSERT INTO page_views (day, path, locale, views) VALUES ((now() AT TIME ZONE 'Asia/Tehran')::date, left(p_path, 200), left(p_locale, 10), 1)
  ON CONFLICT (day, path, locale) DO UPDATE SET views = page_views.views + 1
$$;
--> statement-breakpoint
GRANT EXECUTE ON FUNCTION app_count_view(text, text) TO gi_app;
--> statement-breakpoint
-- Re-computes the audit chain. Returns how many rows were checked and the first row that does not match, if any.
CREATE OR REPLACE FUNCTION app_verify_audit_chain() RETURNS TABLE (checked bigint, broken_seq bigint) LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NOT app_is_compliance() THEN RAISE EXCEPTION 'forbidden' USING ERRCODE = '42501'; END IF;
  RETURN QUERY
  WITH r AS (SELECT a.*, lag(a.row_hash) OVER (ORDER BY a.seq) AS expected_prev FROM audit_logs a),
  h AS (
    SELECT r.seq, r.row_hash, r.prev_hash, r.expected_prev,
      COALESCE(r.prev_hash,'') || r.id::text || COALESCE(r.actor_id::text,'') || r.action || r.entity_type || COALESCE(r.entity_id::text,'') || COALESCE(r.before::text,'') || COALESCE(r.after::text,'') AS body,
      r.created_at
    FROM r
  )
  SELECT count(*), min(h.seq) FILTER (WHERE h.prev_hash IS DISTINCT FROM h.expected_prev OR h.row_hash NOT IN (
    encode(sha256(convert_to(h.body || h.created_at::text, 'UTF8')), 'hex'),
    encode(sha256(convert_to(h.body || (h.created_at AT TIME ZONE 'UTC')::text || '+00', 'UTF8')), 'hex'),
    encode(sha256(convert_to(h.body || (h.created_at AT TIME ZONE 'Asia/Tehran')::text || '+03:30', 'UTF8')), 'hex')
  )) FROM h;
END $$;
--> statement-breakpoint
GRANT EXECUTE ON FUNCTION app_verify_audit_chain() TO gi_app;
--> statement-breakpoint
-- Deletes expired records of the kinds a retention policy may name. Records under an open legal hold are kept.
CREATE OR REPLACE FUNCTION app_apply_retention(p_entity text, p_before timestamptz) RETURNS bigint LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE n bigint := 0;
BEGIN
  IF NOT app_is_platform_staff() THEN RAISE EXCEPTION 'forbidden' USING ERRCODE = '42501'; END IF;
  IF p_before > now() - interval '29 days' THEN RAISE EXCEPTION 'retention_too_short' USING ERRCODE = '22023'; END IF;
  CASE p_entity
    WHEN 'contact_enquiry' THEN DELETE FROM contact_enquiries t WHERE t.created_at < p_before AND NOT EXISTS (SELECT 1 FROM legal_holds h WHERE h.entity_id = t.id AND h.released_at IS NULL);
    WHEN 'anonymous_assessment' THEN DELETE FROM assessments t WHERE t.client_id IS NULL AND t.organisation_id IS NULL AND t.created_at < p_before AND NOT EXISTS (SELECT 1 FROM legal_holds h WHERE h.entity_id = t.id AND h.released_at IS NULL);
    WHEN 'ai_conversation' THEN DELETE FROM ai_conversations t WHERE t.case_id IS NULL AND t.created_at < p_before AND NOT EXISTS (SELECT 1 FROM legal_holds h WHERE h.released_at IS NULL AND h.entity_id IN (t.id, t.user_id));
    WHEN 'notification' THEN DELETE FROM notifications t WHERE t.created_at < p_before AND t.read_at IS NOT NULL;
    WHEN 'email_log' THEN DELETE FROM email_logs t WHERE t.created_at < p_before;
    WHEN 'access_log' THEN DELETE FROM access_logs t WHERE t.created_at < p_before AND NOT EXISTS (SELECT 1 FROM legal_holds h WHERE h.released_at IS NULL AND h.entity_id IN (t.resource_id, t.user_id));
    WHEN 'error_event' THEN DELETE FROM error_events t WHERE t.created_at < p_before;
    ELSE RAISE EXCEPTION 'retention_unknown_entity' USING ERRCODE = '22023';
  END CASE;
  GET DIAGNOSTICS n = ROW_COUNT;
  RETURN n;
END $$;
--> statement-breakpoint
GRANT EXECUTE ON FUNCTION app_apply_retention(text, timestamptz) TO gi_app;
--> statement-breakpoint
-- Whether the client of a case allowed AI processing. The team on the case may ask; nothing else of the consent record is shown.
CREATE OR REPLACE FUNCTION app_case_ai_consent(p_case uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT (app_is_platform_staff() OR app_is_assigned_to_case(p_case)) AND EXISTS (
    SELECT 1 FROM cases c JOIN clients cl ON cl.id = c.client_id JOIN user_consents uc ON uc.user_id = cl.user_id
    WHERE c.id = p_case AND uc.consent_type = 'ai_processing' AND uc.withdrawn_at IS NULL
  )
$$;
--> statement-breakpoint
GRANT EXECUTE ON FUNCTION app_case_ai_consent(uuid) TO gi_app;
