-- Immigration intelligence: anyone may read (public site), only content/compliance/platform staff may write.
CREATE OR REPLACE FUNCTION app_is_content_staff() RETURNS boolean LANGUAGE sql STABLE AS $$
  SELECT app_has_role('super_admin') OR app_has_role('platform_admin') OR app_has_role('compliance_admin') OR app_has_role('content_editor')
$$;
--> statement-breakpoint
DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['countries','jurisdictions','authorities','immigration_routes','route_versions','route_requirements','eligibility_rules','government_fees','route_sources','route_reviews']
  LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('CREATE POLICY %1$s_read ON %1$I FOR SELECT USING (true)', t);
    EXECUTE format('CREATE POLICY %1$s_write ON %1$I FOR INSERT WITH CHECK (app_is_content_staff())', t);
    EXECUTE format('CREATE POLICY %1$s_update ON %1$I FOR UPDATE USING (app_is_content_staff())', t);
    EXECUTE format('CREATE POLICY %1$s_delete ON %1$I FOR DELETE USING (app_is_content_staff())', t);
  END LOOP;
END $$;
--> statement-breakpoint
-- A route version may only be published if it cites at least one VERIFIED official source,
-- and every government fee on it points at a verified source.
CREATE OR REPLACE FUNCTION enforce_route_publication_sources() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NEW.status = 'published' AND (OLD.status IS DISTINCT FROM 'published') THEN
    IF NOT EXISTS (SELECT 1 FROM route_sources s WHERE s.route_version_id = NEW.id AND s.verification_status = 'verified') THEN
      RAISE EXCEPTION 'route_publication_sources: a published route version needs at least one verified official source';
    END IF;
    IF EXISTS (
      SELECT 1 FROM government_fees f LEFT JOIN route_sources s ON s.id = f.source_id
      WHERE f.route_version_id = NEW.id AND (s.id IS NULL OR s.verification_status <> 'verified')
    ) THEN
      RAISE EXCEPTION 'route_publication_sources: every government fee must cite a verified source';
    END IF;
  END IF;
  RETURN NEW;
END $$;
--> statement-breakpoint
CREATE TRIGGER trg_route_versions_sources BEFORE INSERT OR UPDATE ON route_versions
  FOR EACH ROW EXECUTE FUNCTION enforce_route_publication_sources();
--> statement-breakpoint
-- Requirements, fees and rules of a published (or superseded) version are frozen with it.
CREATE OR REPLACE FUNCTION protect_route_children() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_status text;
BEGIN
  SELECT status INTO v_status FROM route_versions WHERE id = COALESCE(NEW.route_version_id, OLD.route_version_id);
  IF v_status IN ('published','superseded','withdrawn') THEN
    RAISE EXCEPTION 'route_version_frozen: % of a % version cannot change', TG_TABLE_NAME, v_status;
  END IF;
  IF TG_OP = 'DELETE' THEN RETURN OLD; END IF;
  RETURN NEW;
END $$;
--> statement-breakpoint
CREATE TRIGGER trg_route_requirements_frozen BEFORE INSERT OR UPDATE OR DELETE ON route_requirements FOR EACH ROW EXECUTE FUNCTION protect_route_children();
--> statement-breakpoint
CREATE TRIGGER trg_government_fees_frozen BEFORE INSERT OR UPDATE OR DELETE ON government_fees FOR EACH ROW EXECUTE FUNCTION protect_route_children();
--> statement-breakpoint
CREATE TRIGGER trg_eligibility_rules_frozen BEFORE INSERT OR UPDATE OR DELETE ON eligibility_rules FOR EACH ROW EXECUTE FUNCTION protect_route_children();
--> statement-breakpoint
-- Regulated advice may only be switched on for a verified country.
ALTER TABLE countries ADD CONSTRAINT countries_advice_requires_verified CHECK (advice_enabled = false OR verification_status = 'verified');
--> statement-breakpoint
ALTER TABLE route_sources ADD CONSTRAINT route_sources_https CHECK (url ~ '^https://');
--> statement-breakpoint
ALTER TABLE authorities ADD CONSTRAINT authorities_https CHECK (official_url ~ '^https://');
--> statement-breakpoint
ALTER TABLE government_fees ADD CONSTRAINT government_fees_source_fk FOREIGN KEY (source_id) REFERENCES route_sources(id);
--> statement-breakpoint
ALTER TABLE route_requirements ADD CONSTRAINT route_requirements_source_fk FOREIGN KEY (source_id) REFERENCES route_sources(id) ON DELETE SET NULL;
--> statement-breakpoint
ALTER TABLE immigration_routes ADD CONSTRAINT immigration_routes_current_version_fk FOREIGN KEY (current_version_id) REFERENCES route_versions(id);
