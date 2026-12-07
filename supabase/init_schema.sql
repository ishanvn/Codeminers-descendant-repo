-- ==============================================================================
-- CodeMiners Complete Fresh Supabase Setup Script
-- Matches the live schema created on Supabase.
-- ==============================================================================

-- ==============================================================================
-- 1. EVENTS TABLE
-- ==============================================================================
CREATE TABLE IF NOT EXISTS public.events (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    title TEXT NOT NULL,
    event_type TEXT NOT NULL CHECK (event_type IN ('solo', 'team')),
    fee NUMERIC NOT NULL DEFAULT 0,
    is_active BOOLEAN NOT NULL DEFAULT true,
    display_date TEXT,
    completion_date DATE,
    created_at TIMESTAMPTZ DEFAULT now(),
    updated_at TIMESTAMPTZ DEFAULT now()
);

INSERT INTO public.events (id, title, event_type, fee, is_active, display_date, completion_date)
VALUES
    ('f6666666-6666-6666-6666-666666666666', 'Cyber Security Basics', 'solo', 0, false, 'Coming Soon', '2027-01-31'),
    ('a1111111-1111-1111-1111-111111111111', 'CodeMiners Hackathon 2026', 'team', 300, true, 'July 6, 2026', '2026-07-06'),
    ('b2222222-2222-2222-2222-222222222222', 'Pre-Hackathon', 'solo', 150, true, 'July 1, 2026', '2026-07-01'),
    ('c3333333-3333-3333-3333-333333333333', 'CodeMiners Orientation', 'solo', 0, true, 'June 28, 2026', '2026-06-28')
ON CONFLICT (id) DO UPDATE
SET title = EXCLUDED.title,
    event_type = EXCLUDED.event_type,
    fee = EXCLUDED.fee,
    is_active = EXCLUDED.is_active,
    display_date = EXCLUDED.display_date,
    completion_date = EXCLUDED.completion_date;

-- ==============================================================================
-- 2. PROFILES TABLE (id stores Firebase Auth UID)
-- ==============================================================================
CREATE TABLE IF NOT EXISTS public.profiles (
    id TEXT PRIMARY KEY,
    username TEXT UNIQUE,
    full_name TEXT,
    email TEXT,
    pin TEXT,
    about TEXT,
    projects JSONB DEFAULT '[]'::jsonb,
    team_id UUID,
    phone TEXT,
    college TEXT,
    year TEXT,
    branch TEXT,
    created_at TIMESTAMPTZ DEFAULT now(),
    updated_at TIMESTAMPTZ DEFAULT now()
);

-- ==============================================================================
-- 3. TEAMS & TEAM_MEMBERS TABLES
-- ==============================================================================
CREATE TABLE IF NOT EXISTS public.teams (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    event_id UUID REFERENCES public.events(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    leader_id TEXT REFERENCES public.profiles(id) ON DELETE CASCADE,
    leader_name TEXT,
    tech_stack TEXT,
    description TEXT,
    members JSONB,
    created_at TIMESTAMPTZ DEFAULT now(),
    updated_at TIMESTAMPTZ DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_teams_event_id ON public.teams(event_id);
CREATE INDEX IF NOT EXISTS idx_teams_leader_id ON public.teams(leader_id);

CREATE TABLE IF NOT EXISTS public.team_members (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    team_id UUID NOT NULL REFERENCES public.teams(id) ON DELETE CASCADE,
    user_id TEXT NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    role TEXT NOT NULL DEFAULT 'member' CHECK (role IN ('leader', 'member')),
    created_at TIMESTAMPTZ DEFAULT now(),
    CONSTRAINT uq_team_member UNIQUE (team_id, user_id)
);

CREATE INDEX IF NOT EXISTS idx_team_members_user_id ON public.team_members(user_id);

CREATE OR REPLACE FUNCTION public.check_user_single_team_per_event()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = ''
AS $$
DECLARE
    v_event_id UUID;
    v_existing_team_id UUID;
    v_team_count INT;
BEGIN
    SELECT event_id INTO v_event_id FROM public.teams WHERE id = NEW.team_id;
    IF v_event_id IS NULL THEN
        RAISE EXCEPTION 'Target team does not belong to a valid event.';
    END IF;

    SELECT COUNT(*) INTO v_team_count FROM public.team_members WHERE team_id = NEW.team_id;
    IF v_team_count >= 5 THEN
        RAISE EXCEPTION 'This team has reached the maximum allowed limit of 5 members.';
    END IF;

    SELECT tm.team_id INTO v_existing_team_id
    FROM public.team_members tm
    JOIN public.teams t ON t.id = tm.team_id
    WHERE t.event_id = v_event_id
      AND tm.user_id = NEW.user_id
      AND tm.team_id != NEW.team_id
    LIMIT 1;

    IF v_existing_team_id IS NOT NULL THEN
        RAISE EXCEPTION 'User % is already a member of another team in this event.', NEW.user_id;
    END IF;

    RETURN NEW;
END;
$$;

CREATE OR REPLACE TRIGGER trg_check_user_single_team_per_event
BEFORE INSERT OR UPDATE ON public.team_members
FOR EACH ROW EXECUTE FUNCTION public.check_user_single_team_per_event();

-- ==============================================================================
-- 4. REGISTRATIONS TABLE
-- ==============================================================================
CREATE TABLE IF NOT EXISTS public.registrations (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    event_id UUID REFERENCES public.events(id) ON DELETE CASCADE,
    user_id TEXT REFERENCES public.profiles(id) ON DELETE CASCADE,
    team_id UUID REFERENCES public.teams(id) ON DELETE SET NULL,
    team_name TEXT,
    team_size INT DEFAULT 1,
    full_name TEXT,
    email TEXT,
    phone TEXT,
    college TEXT,
    year TEXT,
    branch TEXT,
    id_type TEXT,
    id_value TEXT,
    event_name TEXT,
    payment_id TEXT,
    payment_status TEXT DEFAULT 'free',
    amount_paid NUMERIC DEFAULT 0,
    registered_at TIMESTAMPTZ DEFAULT now(),
    created_at TIMESTAMPTZ DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_registrations_event_user ON public.registrations(event_id, user_id);
CREATE INDEX IF NOT EXISTS idx_registrations_user_id ON public.registrations(user_id);
CREATE INDEX IF NOT EXISTS idx_registrations_team_id ON public.registrations(team_id);

-- ==============================================================================
-- 5. INVITATIONS TABLE
-- ==============================================================================
CREATE TABLE IF NOT EXISTS public.invitations (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    team_id UUID NOT NULL REFERENCES public.teams(id) ON DELETE CASCADE,
    team_name TEXT,
    sender_id TEXT REFERENCES public.profiles(id) ON DELETE CASCADE,
    sender_name TEXT,
    sender_email TEXT,
    receiver_email TEXT NOT NULL,
    receiver_uid TEXT,
    receiver_username TEXT,
    status TEXT NOT NULL DEFAULT 'pending',
    created_at TIMESTAMPTZ DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_invitations_receiver_email ON public.invitations(receiver_email);
CREATE INDEX IF NOT EXISTS idx_invitations_team_id ON public.invitations(team_id);
CREATE INDEX IF NOT EXISTS idx_invitations_sender_id ON public.invitations(sender_id);

-- ==============================================================================
-- 6. API GRANTS & ROW LEVEL SECURITY (RLS) POLICIES
-- Note: Because the frontend uses Firebase Auth with Supabase's publishable key
-- (without passing Firebase JWTs to Supabase), browser requests run as 'anon'.
-- For stricter per-user enforcement later, enable Supabase Third-Party Auth
-- for Firebase and tighten these policies to check auth.uid().
-- ==============================================================================
GRANT USAGE ON SCHEMA public TO anon, authenticated, service_role;
GRANT SELECT ON public.events TO anon, authenticated;
GRANT ALL ON public.events TO service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.profiles, public.teams, public.team_members, public.registrations, public.invitations TO anon, authenticated, service_role;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO anon, authenticated, service_role;

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.teams ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.team_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.registrations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.invitations ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'events' AND policyname = 'Public can view active events') THEN
        CREATE POLICY "Public can view active events" ON public.events FOR SELECT TO anon, authenticated USING (true);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'profiles' AND policyname = 'Public can view profiles') THEN
        CREATE POLICY "Public can view profiles" ON public.profiles FOR SELECT TO anon, authenticated USING (true);
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'profiles' AND policyname = 'Clients can insert profiles') THEN
        CREATE POLICY "Clients can insert profiles" ON public.profiles FOR INSERT TO anon, authenticated WITH CHECK (true);
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'profiles' AND policyname = 'Clients can update profiles') THEN
        CREATE POLICY "Clients can update profiles" ON public.profiles FOR UPDATE TO anon, authenticated USING (true) WITH CHECK (true);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'teams' AND policyname = 'Public can view teams') THEN
        CREATE POLICY "Public can view teams" ON public.teams FOR SELECT TO anon, authenticated USING (true);
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'teams' AND policyname = 'Clients can create teams') THEN
        CREATE POLICY "Clients can create teams" ON public.teams FOR INSERT TO anon, authenticated WITH CHECK (true);
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'teams' AND policyname = 'Clients can update teams') THEN
        CREATE POLICY "Clients can update teams" ON public.teams FOR UPDATE TO anon, authenticated USING (true) WITH CHECK (true);
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'teams' AND policyname = 'Clients can delete teams') THEN
        CREATE POLICY "Clients can delete teams" ON public.teams FOR DELETE TO anon, authenticated USING (true);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'team_members' AND policyname = 'Public can view team members') THEN
        CREATE POLICY "Public can view team members" ON public.team_members FOR SELECT TO anon, authenticated USING (true);
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'team_members' AND policyname = 'Clients can add team members') THEN
        CREATE POLICY "Clients can add team members" ON public.team_members FOR INSERT TO anon, authenticated WITH CHECK (true);
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'team_members' AND policyname = 'Clients can remove team members') THEN
        CREATE POLICY "Clients can remove team members" ON public.team_members FOR DELETE TO anon, authenticated USING (true);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'registrations' AND policyname = 'Public can view registrations') THEN
        CREATE POLICY "Public can view registrations" ON public.registrations FOR SELECT TO anon, authenticated USING (true);
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'registrations' AND policyname = 'Clients can insert registrations') THEN
        CREATE POLICY "Clients can insert registrations" ON public.registrations FOR INSERT TO anon, authenticated WITH CHECK (true);
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'registrations' AND policyname = 'Clients can update registrations') THEN
        CREATE POLICY "Clients can update registrations" ON public.registrations FOR UPDATE TO anon, authenticated USING (true) WITH CHECK (true);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'invitations' AND policyname = 'Users can view invitations') THEN
        CREATE POLICY "Users can view invitations" ON public.invitations FOR SELECT TO anon, authenticated USING (true);
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'invitations' AND policyname = 'Users can send invitations') THEN
        CREATE POLICY "Users can send invitations" ON public.invitations FOR INSERT TO anon, authenticated WITH CHECK (true);
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'invitations' AND policyname = 'Users can update invitations') THEN
        CREATE POLICY "Users can update invitations" ON public.invitations FOR UPDATE TO anon, authenticated USING (true) WITH CHECK (true);
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'invitations' AND policyname = 'Users can delete invitations') THEN
        CREATE POLICY "Users can delete invitations" ON public.invitations FOR DELETE TO anon, authenticated USING (true);
    END IF;
END
$$;
