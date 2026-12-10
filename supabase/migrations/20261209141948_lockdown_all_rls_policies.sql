-- 1. PROFILES
DROP POLICY IF EXISTS "Clients can insert profiles" ON public.profiles;
DROP POLICY IF EXISTS "Clients can update profiles" ON public.profiles;
DROP POLICY IF EXISTS "Public can view profiles" ON public.profiles;

CREATE POLICY "Authenticated users view own profile or organizer"
  ON public.profiles FOR SELECT TO authenticated
  USING (id = public.current_firebase_uid() OR public.is_organizer());

CREATE POLICY "Authenticated users insert own profile"
  ON public.profiles FOR INSERT TO authenticated
  WITH CHECK (
    id = public.current_firebase_uid()
    AND (email IS NULL OR email = '' OR LOWER(email) = public.current_verified_email())
  );

CREATE POLICY "Authenticated users update own profile"
  ON public.profiles FOR UPDATE TO authenticated
  USING (id = public.current_firebase_uid() OR public.is_organizer())
  WITH CHECK (id = public.current_firebase_uid() OR public.is_organizer());

-- 2. REGISTRATIONS
DROP POLICY IF EXISTS "Clients can insert registrations" ON public.registrations;
DROP POLICY IF EXISTS "Clients can update registrations" ON public.registrations;
DROP POLICY IF EXISTS "Public can view registrations" ON public.registrations;

CREATE POLICY "Authenticated users view own registrations or organizer"
  ON public.registrations FOR SELECT TO authenticated
  USING (
    user_id = public.current_firebase_uid()
    OR LOWER(email) = public.current_verified_email()
    OR public.is_organizer()
    OR (team_id IS NOT NULL AND EXISTS (
      SELECT 1 FROM public.team_members tm
      WHERE tm.team_id = registrations.team_id AND tm.user_id = public.current_firebase_uid()
    ))
  );

CREATE POLICY "Authenticated users insert own active event registration"
  ON public.registrations FOR INSERT TO authenticated
  WITH CHECK (
    (
      user_id = public.current_firebase_uid()
      AND LOWER(email) = public.current_verified_email()
      AND EXISTS (SELECT 1 FROM public.events e WHERE e.id = registrations.event_id AND e.is_active = true)
    )
    OR public.is_organizer()
  );

CREATE POLICY "Authenticated users update own registrations or organizer"
  ON public.registrations FOR UPDATE TO authenticated
  USING (user_id = public.current_firebase_uid() OR public.is_organizer())
  WITH CHECK (user_id = public.current_firebase_uid() OR public.is_organizer());

CREATE POLICY "Organizers delete registrations"
  ON public.registrations FOR DELETE TO authenticated
  USING (public.is_organizer());

-- 3. CERTIFICATES
DROP POLICY IF EXISTS "Public can view issued certificates" ON public.certificates;

CREATE POLICY "Authenticated users view own certificates or organizer"
  ON public.certificates FOR SELECT TO authenticated
  USING (user_id = public.current_firebase_uid() OR public.is_organizer());

CREATE POLICY "Organizers manage certificates"
  ON public.certificates FOR ALL TO authenticated
  USING (public.is_organizer())
  WITH CHECK (public.is_organizer());

-- 4. CHECK_INS
DROP POLICY IF EXISTS "Organizers can insert check_ins" ON public.check_ins;
DROP POLICY IF EXISTS "Public can view check_ins" ON public.check_ins;

CREATE POLICY "Organizers view check_ins"
  ON public.check_ins FOR SELECT TO authenticated
  USING (public.is_organizer());

CREATE POLICY "Organizers manage check_ins"
  ON public.check_ins FOR ALL TO authenticated
  USING (public.is_organizer())
  WITH CHECK (public.is_organizer());

-- 5. TEAMS
DROP POLICY IF EXISTS "Clients can create teams" ON public.teams;
DROP POLICY IF EXISTS "Clients can delete teams" ON public.teams;
DROP POLICY IF EXISTS "Clients can update teams" ON public.teams;
DROP POLICY IF EXISTS "Public can view teams" ON public.teams;

CREATE POLICY "Authenticated users view relevant teams"
  ON public.teams FOR SELECT TO authenticated
  USING (
    leader_id = public.current_firebase_uid()
    OR public.is_organizer()
    OR EXISTS (SELECT 1 FROM public.team_members tm WHERE tm.team_id = teams.id AND tm.user_id = public.current_firebase_uid())
    OR EXISTS (
      SELECT 1 FROM public.invitations inv
      WHERE inv.team_id = teams.id
        AND (inv.receiver_uid = public.current_firebase_uid() OR LOWER(inv.receiver_email) = public.current_verified_email())
    )
  );

CREATE POLICY "Authenticated leaders create teams"
  ON public.teams FOR INSERT TO authenticated
  WITH CHECK (leader_id = public.current_firebase_uid());

CREATE POLICY "Authenticated leaders update teams"
  ON public.teams FOR UPDATE TO authenticated
  USING (leader_id = public.current_firebase_uid() OR public.is_organizer())
  WITH CHECK (leader_id = public.current_firebase_uid() OR public.is_organizer());

CREATE POLICY "Authenticated leaders delete teams"
  ON public.teams FOR DELETE TO authenticated
  USING (leader_id = public.current_firebase_uid() OR public.is_organizer());

-- 6. TEAM_MEMBERS
DROP POLICY IF EXISTS "Clients can add team members" ON public.team_members;
DROP POLICY IF EXISTS "Clients can remove team members" ON public.team_members;
DROP POLICY IF EXISTS "Public can view team members" ON public.team_members;

CREATE POLICY "Authenticated users view own team members"
  ON public.team_members FOR SELECT TO authenticated
  USING (
    user_id = public.current_firebase_uid()
    OR public.is_organizer()
    OR EXISTS (SELECT 1 FROM public.teams t WHERE t.id = team_members.team_id AND t.leader_id = public.current_firebase_uid())
    OR EXISTS (SELECT 1 FROM public.team_members tm2 WHERE tm2.team_id = team_members.team_id AND tm2.user_id = public.current_firebase_uid())
  );

CREATE POLICY "Authenticated leaders or self add team members"
  ON public.team_members FOR INSERT TO authenticated
  WITH CHECK (
    user_id = public.current_firebase_uid()
    OR EXISTS (SELECT 1 FROM public.teams t WHERE t.id = team_members.team_id AND t.leader_id = public.current_firebase_uid())
    OR public.is_organizer()
  );

CREATE POLICY "Authenticated leaders or self remove team members"
  ON public.team_members FOR DELETE TO authenticated
  USING (
    user_id = public.current_firebase_uid()
    OR EXISTS (SELECT 1 FROM public.teams t WHERE t.id = team_members.team_id AND t.leader_id = public.current_firebase_uid())
    OR public.is_organizer()
  );

-- 7. INVITATIONS
DROP POLICY IF EXISTS "Users can delete invitations" ON public.invitations;
DROP POLICY IF EXISTS "Users can send invitations" ON public.invitations;
DROP POLICY IF EXISTS "Users can update invitations" ON public.invitations;
DROP POLICY IF EXISTS "Users can view invitations" ON public.invitations;

CREATE POLICY "Authenticated users view own invitations"
  ON public.invitations FOR SELECT TO authenticated
  USING (
    sender_id = public.current_firebase_uid()
    OR receiver_uid = public.current_firebase_uid()
    OR LOWER(receiver_email) = public.current_verified_email()
    OR public.is_organizer()
  );

CREATE POLICY "Authenticated users send own invitations"
  ON public.invitations FOR INSERT TO authenticated
  WITH CHECK (sender_id = public.current_firebase_uid());

CREATE POLICY "Authenticated users update own invitations"
  ON public.invitations FOR UPDATE TO authenticated
  USING (
    sender_id = public.current_firebase_uid()
    OR receiver_uid = public.current_firebase_uid()
    OR LOWER(receiver_email) = public.current_verified_email()
    OR public.is_organizer()
  )
  WITH CHECK (
    sender_id = public.current_firebase_uid()
    OR receiver_uid = public.current_firebase_uid()
    OR LOWER(receiver_email) = public.current_verified_email()
    OR public.is_organizer()
  );

CREATE POLICY "Authenticated users delete own invitations"
  ON public.invitations FOR DELETE TO authenticated
  USING (
    sender_id = public.current_firebase_uid()
    OR receiver_uid = public.current_firebase_uid()
    OR LOWER(receiver_email) = public.current_verified_email()
    OR public.is_organizer()
  );

-- 8. EVENTS & EVENT_SETTINGS (public read-only catalog, organizer writes only)
DROP POLICY IF EXISTS "Public can view active events" ON public.events;
CREATE POLICY "Public can view events"
  ON public.events FOR SELECT TO anon, authenticated
  USING (true);
CREATE POLICY "Organizers manage events"
  ON public.events FOR ALL TO authenticated
  USING (public.is_organizer())
  WITH CHECK (public.is_organizer());

DROP POLICY IF EXISTS "Public can view event capacity settings" ON public.event_settings;
CREATE POLICY "Public can view event capacity settings"
  ON public.event_settings FOR SELECT TO anon, authenticated
  USING (true);
CREATE POLICY "Organizers manage event capacity settings"
  ON public.event_settings FOR ALL TO authenticated
  USING (public.is_organizer())
  WITH CHECK (public.is_organizer());
