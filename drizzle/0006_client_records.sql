-- Clients may edit their own record, but never the employer link or staff notes.
CREATE OR REPLACE FUNCTION guard_client_self_edit() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF current_user = (SELECT tableowner FROM pg_tables WHERE tablename = 'clients' AND schemaname = 'public') OR app_is_platform_staff() THEN
    RETURN NEW;
  END IF;
  IF TG_OP = 'INSERT' THEN
    IF NEW.sponsoring_organisation_id IS NOT NULL OR NEW.notes IS NOT NULL THEN
      RAISE EXCEPTION 'client_field_protected' USING ERRCODE = '42501';
    END IF;
  ELSIF NEW.sponsoring_organisation_id IS DISTINCT FROM OLD.sponsoring_organisation_id
     OR NEW.notes IS DISTINCT FROM OLD.notes
     OR NEW.user_id IS DISTINCT FROM OLD.user_id THEN
    RAISE EXCEPTION 'client_field_protected' USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END $$;
--> statement-breakpoint
CREATE TRIGGER clients_self_edit_guard BEFORE INSERT OR UPDATE ON clients FOR EACH ROW EXECUTE FUNCTION guard_client_self_edit();
--> statement-breakpoint
-- Consent records are evidence: never deleted by the application, and only ever changed by recording a withdrawal.
CREATE OR REPLACE FUNCTION guard_consent_records() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF current_user = (SELECT tableowner FROM pg_tables WHERE tablename = 'user_consents' AND schemaname = 'public') THEN
    RETURN COALESCE(NEW, OLD);
  END IF;
  IF TG_OP = 'DELETE' THEN
    RAISE EXCEPTION 'consent_record_immutable' USING ERRCODE = '42501';
  END IF;
  IF OLD.withdrawn_at IS NOT NULL OR NEW.withdrawn_at IS NULL
     OR (NEW.user_id, NEW.consent_type, NEW.document_version, NEW.locale, NEW.granted_at, NEW.ip_address)
        IS DISTINCT FROM (OLD.user_id, OLD.consent_type, OLD.document_version, OLD.locale, OLD.granted_at, OLD.ip_address) THEN
    RAISE EXCEPTION 'consent_record_immutable' USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END $$;
--> statement-breakpoint
CREATE TRIGGER user_consents_guard BEFORE UPDATE OR DELETE ON user_consents FOR EACH ROW EXECUTE FUNCTION guard_consent_records();
--> statement-breakpoint
-- People file their own data requests; only staff progress them. A self-service export is recorded as completed.
CREATE OR REPLACE FUNCTION guard_data_requests() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF current_user = (SELECT tableowner FROM pg_tables WHERE tablename = 'data_requests' AND schemaname = 'public') OR app_is_platform_staff() THEN
    RETURN COALESCE(NEW, OLD);
  END IF;
  IF TG_OP <> 'INSERT' THEN
    RAISE EXCEPTION 'data_request_staff_only' USING ERRCODE = '42501';
  END IF;
  IF NEW.handled_by IS NOT NULL
     OR NOT (NEW.status = 'received' OR (NEW.status = 'completed' AND NEW.type = 'portability')) THEN
    RAISE EXCEPTION 'data_request_staff_only' USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END $$;
--> statement-breakpoint
CREATE TRIGGER data_requests_guard BEFORE INSERT OR UPDATE OR DELETE ON data_requests FOR EACH ROW EXECUTE FUNCTION guard_data_requests();
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS data_requests_status_idx ON data_requests (status, due_at);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS client_addresses_client_idx ON client_addresses (client_id);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS dependants_client_idx ON dependants (client_id);
--> statement-breakpoint
ALTER TABLE client_nationalities ADD CONSTRAINT client_nationalities_country_ck CHECK (country_code ~ '^[A-Z]{2}$');
--> statement-breakpoint
ALTER TABLE client_addresses ADD CONSTRAINT client_addresses_country_ck CHECK (country_code ~ '^[A-Z]{2}$');
--> statement-breakpoint
ALTER TABLE legal_holds ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY legal_holds_staff ON legal_holds USING (app_is_platform_staff());
