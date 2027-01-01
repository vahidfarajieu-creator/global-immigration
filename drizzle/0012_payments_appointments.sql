-- ---------- payments: clients may start a payment for their own invoice; only finance/staff change its state ----------
DROP POLICY IF EXISTS payments_access ON payments;
--> statement-breakpoint
CREATE POLICY payments_read ON payments FOR SELECT USING (EXISTS (SELECT 1 FROM invoices i WHERE i.id = payments.invoice_id));
--> statement-breakpoint
CREATE POLICY payments_start ON payments FOR INSERT WITH CHECK (
  status = 'initiated' AND verified_at IS NULL AND EXISTS (
    SELECT 1 FROM invoices i WHERE i.id = payments.invoice_id AND i.status IN ('issued','partially_paid')
      AND (i.client_id = app_client_id() OR app_is_org_admin(i.organisation_id) OR app_is_platform_staff() OR app_has_role('finance_manager'))
  )
);
--> statement-breakpoint
CREATE POLICY payments_finance_insert ON payments FOR INSERT WITH CHECK (app_is_platform_staff() OR app_has_role('finance_manager'));
--> statement-breakpoint
CREATE POLICY payments_settle ON payments FOR UPDATE USING (app_is_platform_staff() OR app_has_role('finance_manager')) WITH CHECK (app_is_platform_staff() OR app_has_role('finance_manager'));
--> statement-breakpoint

-- ---------- refunds: finance and platform staff only; approval by a second person (check constraint) ----------
ALTER TABLE refunds ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY refunds_finance ON refunds USING (app_is_platform_staff() OR app_has_role('finance_manager')) WITH CHECK (app_is_platform_staff() OR app_has_role('finance_manager'));
--> statement-breakpoint

-- ---------- appointments ----------
ALTER TABLE appointments ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY appointments_read ON appointments FOR SELECT USING (app_is_platform_staff() OR client_id = app_client_id() OR professional_id = app_professional_id());
--> statement-breakpoint
CREATE POLICY appointments_request ON appointments FOR INSERT WITH CHECK (
  app_is_platform_staff() OR (client_id = app_client_id() AND status = 'requested' AND app_professional_public(professional_id))
);
--> statement-breakpoint
CREATE POLICY appointments_update ON appointments FOR UPDATE
  USING (app_is_platform_staff() OR client_id = app_client_id() OR professional_id = app_professional_id())
  WITH CHECK (app_is_platform_staff() OR client_id = app_client_id() OR professional_id = app_professional_id());
--> statement-breakpoint

-- Busy times of a professional (no client details), for showing free slots to anyone.
CREATE OR REPLACE FUNCTION app_professional_busy(p_prof uuid, p_from timestamptz, p_to timestamptz)
RETURNS TABLE (starts_at timestamptz, ends_at timestamptz) LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT a.starts_at, a.ends_at FROM appointments a
  WHERE a.professional_id = p_prof AND a.status IN ('requested','confirmed') AND a.starts_at < p_to AND a.ends_at > p_from
$$;
--> statement-breakpoint
GRANT EXECUTE ON FUNCTION app_professional_busy(uuid, timestamptz, timestamptz) TO gi_app;
--> statement-breakpoint

-- No double booking, and only allowed status changes: clients may only cancel; professionals confirm, complete,
-- cancel or mark no-show. A per-professional advisory lock serialises concurrent bookings.
CREATE OR REPLACE FUNCTION guard_appointment() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE is_client boolean; is_prof boolean;
BEGIN
  PERFORM pg_advisory_xact_lock(hashtext('appt:' || NEW.professional_id::text));
  IF TG_OP = 'UPDATE' THEN
    IF NEW.professional_id <> OLD.professional_id OR NEW.client_id <> OLD.client_id OR NEW.starts_at <> OLD.starts_at OR NEW.ends_at <> OLD.ends_at THEN
      RAISE EXCEPTION 'appointment_immutable' USING ERRCODE = '42501';
    END IF;
    IF NEW.status IS DISTINCT FROM OLD.status AND NOT app_is_platform_staff() THEN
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
CREATE TRIGGER appointments_guard BEFORE INSERT OR UPDATE ON appointments FOR EACH ROW EXECUTE FUNCTION guard_appointment();
--> statement-breakpoint
CREATE TRIGGER appointments_updated_at BEFORE UPDATE ON appointments FOR EACH ROW EXECUTE FUNCTION set_updated_at();
--> statement-breakpoint
-- The professional of an appointment may see the client's email (to send the meeting link); nothing else.
CREATE OR REPLACE FUNCTION app_appointment_client_email(p_appt uuid) RETURNS text LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT u.email FROM appointments a JOIN clients c ON c.id = a.client_id JOIN users u ON u.id = c.user_id
  WHERE a.id = p_appt AND (a.professional_id = app_professional_id() OR app_is_platform_staff())
$$;
--> statement-breakpoint
GRANT EXECUTE ON FUNCTION app_appointment_client_email(uuid) TO gi_app;
--> statement-breakpoint
-- Finance may find a client by email to bill them, and see who an invoice is billed to; nothing else of the client record.
CREATE OR REPLACE FUNCTION app_finance_client_by_email(p_email text) RETURNS uuid LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT c.id FROM clients c JOIN users u ON u.id = c.user_id
  WHERE lower(u.email) = lower(p_email) AND c.deleted_at IS NULL AND (app_is_platform_staff() OR app_has_role('finance_manager'))
$$;
--> statement-breakpoint
CREATE OR REPLACE FUNCTION app_invoice_client_email(p_invoice uuid) RETURNS text LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT u.email FROM invoices i JOIN clients c ON c.id = i.client_id JOIN users u ON u.id = c.user_id
  WHERE i.id = p_invoice AND (app_is_platform_staff() OR app_has_role('finance_manager'))
$$;
--> statement-breakpoint
GRANT EXECUTE ON FUNCTION app_finance_client_by_email(text) TO gi_app;
--> statement-breakpoint
GRANT EXECUTE ON FUNCTION app_invoice_client_email(uuid) TO gi_app;
