-- Keep registrations, invitations, and issued certificates automatically synced
-- whenever a participant updates their username, full_name, PIN, or branch.

CREATE OR REPLACE FUNCTION public.sync_profile_identity_changes()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  IF NEW.full_name IS NOT NULL AND btrim(NEW.full_name) <> ''
     AND COALESCE(OLD.full_name, '') IS DISTINCT FROM NEW.full_name THEN
    UPDATE public.registrations
    SET full_name = NEW.full_name
    WHERE user_id = NEW.id
      AND COALESCE(full_name, '') IS DISTINCT FROM NEW.full_name;

    UPDATE public.invitations
    SET sender_name = NEW.full_name
    WHERE sender_id = NEW.id
      AND COALESCE(sender_name, '') IS DISTINCT FROM NEW.full_name;

    UPDATE public.certificates
    SET participant_name = NEW.full_name
    WHERE user_id = NEW.id
      AND COALESCE(participant_name, '') IS DISTINCT FROM NEW.full_name;
  END IF;

  IF NEW.username IS NOT NULL AND btrim(NEW.username) <> ''
     AND COALESCE(OLD.username, '') IS DISTINCT FROM NEW.username THEN
    UPDATE public.invitations
    SET receiver_username = NEW.username
    WHERE receiver_uid = NEW.id
      AND COALESCE(receiver_username, '') IS DISTINCT FROM NEW.username;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_sync_profile_identity ON public.profiles;
CREATE TRIGGER trg_sync_profile_identity
  AFTER UPDATE ON public.profiles
  FOR EACH ROW
  EXECUTE FUNCTION public.sync_profile_identity_changes();

CREATE OR REPLACE FUNCTION public.sync_registration_identity_to_certs()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  IF COALESCE(OLD.full_name, '') IS DISTINCT FROM COALESCE(NEW.full_name, '')
     OR COALESCE(OLD.id_value, '') IS DISTINCT FROM COALESCE(NEW.id_value, '')
     OR COALESCE(OLD.branch, '') IS DISTINCT FROM COALESCE(NEW.branch, '') THEN
    UPDATE public.certificates
    SET
      participant_name = COALESCE(NULLIF(btrim(NEW.full_name), ''), participant_name),
      pin = COALESCE(NULLIF(btrim(NEW.id_value), ''), pin),
      branch = COALESCE(NULLIF(btrim(NEW.branch), ''), branch)
    WHERE registration_id = NEW.id
       OR (user_id = NEW.user_id AND event_id = NEW.event_id);
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_sync_registration_identity_to_certs ON public.registrations;
CREATE TRIGGER trg_sync_registration_identity_to_certs
  AFTER UPDATE ON public.registrations
  FOR EACH ROW
  EXECUTE FUNCTION public.sync_registration_identity_to_certs();
