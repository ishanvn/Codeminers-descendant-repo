CREATE OR REPLACE FUNCTION public.current_firebase_uid()
RETURNS text
LANGUAGE sql
STABLE
SET search_path = ''
AS $$
  SELECT CASE
    WHEN auth.role() = 'authenticated'
    THEN NULLIF(auth.jwt() -> 'app_metadata' ->> 'firebase_uid', '')
    ELSE NULL
  END;
$$;

CREATE OR REPLACE FUNCTION public.current_verified_email()
RETURNS text
LANGUAGE sql
STABLE
SET search_path = ''
AS $$
  SELECT CASE
    WHEN auth.role() = 'authenticated'
    THEN NULLIF(LOWER(COALESCE(auth.jwt() -> 'app_metadata' ->> 'firebase_email', auth.jwt() ->> 'email')), '')
    ELSE NULL
  END;
$$;

CREATE OR REPLACE FUNCTION public.is_organizer()
RETURNS boolean
LANGUAGE sql
STABLE
SET search_path = ''
AS $$
  SELECT COALESCE(public.current_verified_email() IN ('ishanvn09@gmail.com', 'bavikadic@gmail.com'), false);
$$;

CREATE OR REPLACE FUNCTION public.is_username_available(p_username text, p_exclude_uid text DEFAULT NULL)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT NOT EXISTS (
    SELECT 1
    FROM public.profiles p
    WHERE LOWER(p.username) = LOWER(TRIM(COALESCE(p_username, '')))
      AND (p_exclude_uid IS NULL OR p.id <> p_exclude_uid)
  );
$$;

REVOKE ALL ON FUNCTION public.is_username_available(text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.is_username_available(text, text) TO authenticated;

CREATE OR REPLACE FUNCTION public.list_directory_profiles()
RETURNS TABLE (
  id text,
  username text,
  full_name text,
  branch text,
  year text,
  about text,
  projects jsonb
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT p.id, p.username, p.full_name, p.branch, p.year, p.about, p.projects
  FROM public.profiles p
  WHERE auth.role() = 'authenticated';
$$;

REVOKE ALL ON FUNCTION public.list_directory_profiles() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.list_directory_profiles() TO authenticated;

CREATE OR REPLACE FUNCTION public.lookup_profile_for_invite(p_username text)
RETURNS TABLE (
  id text,
  username text,
  full_name text
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT p.id, p.username, p.full_name
  FROM public.profiles p
  WHERE auth.role() = 'authenticated'
    AND LOWER(p.username) = LOWER(TRIM(COALESCE(p_username, '')))
  LIMIT 1;
$$;

REVOKE ALL ON FUNCTION public.lookup_profile_for_invite(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.lookup_profile_for_invite(text) TO authenticated;
