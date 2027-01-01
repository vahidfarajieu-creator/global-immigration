-- Hardening after the phase 13 review.
CREATE OR REPLACE FUNCTION guard_appointment() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE is_client boolean; is_prof boolean;
BEGIN
  PERFORM pg_advisory_xact_lock(hashtext('appt:' || NEW.professional_id::text));
  IF TG_OP = 'UPDATE' THEN
    IF NEW.professional_id <> OLD.professional_id OR NEW.client_id <> OLD.client_id OR NEW.starts_at <> OLD.starts_at OR NEW.ends_at <> OLD.ends_at THEN
      RAISE EXCEPTION 'appointment_immutable' USING ERRCODE = '42501';
    END IF;
    -- Only the professional (or staff) sets the meeting link.
    IF NEW.meeting_url IS DISTINCT FROM OLD.meeting_url AND NOT app_is_platform_staff()
       AND NOT coalesce(OLD.professional_id = app_professional_id(), false) THEN
      RAISE EXCEPTION 'appointment_transition' USING ERRCODE = '42501';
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
-- Busy times only for listed professionals (or the professional themselves, or staff).
CREATE OR REPLACE FUNCTION app_professional_busy(p_prof uuid, p_from timestamptz, p_to timestamptz)
RETURNS TABLE (starts_at timestamptz, ends_at timestamptz) LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT a.starts_at, a.ends_at FROM appointments a
  WHERE a.professional_id = p_prof AND a.status IN ('requested','confirmed') AND a.starts_at < p_to AND a.ends_at > p_from
    AND (app_professional_public(p_prof) OR p_prof = app_professional_id() OR app_is_platform_staff())
$$;
