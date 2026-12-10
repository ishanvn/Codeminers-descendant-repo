CREATE OR REPLACE FUNCTION public.is_team_member(p_team_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.team_members tm
    WHERE tm.team_id = p_team_id
      AND tm.user_id = public.current_firebase_uid()
  );
$$;

REVOKE ALL ON FUNCTION public.is_team_member(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.is_team_member(uuid) TO authenticated;

CREATE OR REPLACE FUNCTION public.is_team_leader(p_team_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.teams t
    WHERE t.id = p_team_id
      AND t.leader_id = public.current_firebase_uid()
  );
$$;

REVOKE ALL ON FUNCTION public.is_team_leader(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.is_team_leader(uuid) TO authenticated;

DROP POLICY IF EXISTS "Authenticated users view own team members" ON public.team_members;
CREATE POLICY "Authenticated users view own team members"
  ON public.team_members FOR SELECT TO authenticated
  USING (
    user_id = public.current_firebase_uid()
    OR public.is_organizer()
    OR public.is_team_leader(team_id)
    OR public.is_team_member(team_id)
  );

DROP POLICY IF EXISTS "Authenticated leaders or self add team members" ON public.team_members;
CREATE POLICY "Authenticated leaders or self add team members"
  ON public.team_members FOR INSERT TO authenticated
  WITH CHECK (
    user_id = public.current_firebase_uid()
    OR public.is_team_leader(team_id)
    OR public.is_organizer()
  );

DROP POLICY IF EXISTS "Authenticated leaders or self remove team members" ON public.team_members;
CREATE POLICY "Authenticated leaders or self remove team members"
  ON public.team_members FOR DELETE TO authenticated
  USING (
    user_id = public.current_firebase_uid()
    OR public.is_team_leader(team_id)
    OR public.is_organizer()
  );

DROP POLICY IF EXISTS "Authenticated users view relevant teams" ON public.teams;
CREATE POLICY "Authenticated users view relevant teams"
  ON public.teams FOR SELECT TO authenticated
  USING (
    leader_id = public.current_firebase_uid()
    OR public.is_organizer()
    OR public.is_team_member(id)
    OR EXISTS (
      SELECT 1 FROM public.invitations inv
      WHERE inv.team_id = teams.id
        AND (inv.receiver_uid = public.current_firebase_uid() OR LOWER(inv.receiver_email) = public.current_verified_email())
    )
  );

DROP POLICY IF EXISTS "Authenticated users view own registrations or organizer" ON public.registrations;
CREATE POLICY "Authenticated users view own registrations or organizer"
  ON public.registrations FOR SELECT TO authenticated
  USING (
    user_id = public.current_firebase_uid()
    OR LOWER(email) = public.current_verified_email()
    OR public.is_organizer()
    OR (team_id IS NOT NULL AND public.is_team_member(team_id))
  );

DELETE FROM public.profiles WHERE id = 'i5df2ycye6dAEe8oCrSoP7lM7KU2';
DELETE FROM auth.users WHERE raw_app_meta_data->>'firebase_uid' = 'i5df2ycye6dAEe8oCrSoP7lM7KU2';
