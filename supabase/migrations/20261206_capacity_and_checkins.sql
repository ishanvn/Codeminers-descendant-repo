-- ==============================================================================
-- Migration: 210-Seat Capacity Guard + Live Seat Counter + Two-Phone Door Check-Ins
-- Purely additive on working Supabase (eojgaytffidifjzvblkx).
-- Zero columns or historical rows modified on core tables.
-- ==============================================================================

-- 1. Event Capacity Settings (separate from core events table)
CREATE TABLE IF NOT EXISTS public.event_settings (
    event_id UUID PRIMARY KEY REFERENCES public.events(id) ON DELETE CASCADE,
    max_capacity INT NOT NULL CHECK (max_capacity > 0),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

INSERT INTO public.event_settings (event_id, max_capacity)
VALUES ('f6666666-6666-6666-6666-666666666666', 210)
ON CONFLICT (event_id) DO UPDATE
SET max_capacity = EXCLUDED.max_capacity,
    updated_at = now();

REVOKE ALL ON public.event_settings FROM anon, authenticated;
GRANT SELECT ON public.event_settings TO anon, authenticated;
GRANT ALL ON public.event_settings TO service_role;

ALTER TABLE public.event_settings ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_policies
        WHERE schemaname = 'public' AND tablename = 'event_settings' AND policyname = 'Public can view event capacity settings'
    ) THEN
        CREATE POLICY "Public can view event capacity settings"
            ON public.event_settings FOR SELECT TO anon, authenticated USING (true);
    END IF;
END $$;

-- 2. Atomic BEFORE INSERT Capacity Guard on registrations
CREATE OR REPLACE FUNCTION public.enforce_event_capacity()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = ''
AS $$
DECLARE
    v_max INT;
    v_count INT;
BEGIN
    IF NEW.event_id IS NULL THEN
        RETURN NEW;
    END IF;

    SELECT max_capacity INTO v_max
    FROM public.event_settings
    WHERE event_id = NEW.event_id;

    IF v_max IS NULL THEN
        RETURN NEW;
    END IF;

    PERFORM pg_advisory_xact_lock(hashtext(NEW.event_id::text));

    SELECT COUNT(*) INTO v_count
    FROM public.registrations
    WHERE event_id = NEW.event_id;

    IF v_count >= v_max THEN
        RAISE EXCEPTION 'CAPACITY_FULL: Registrations are full (%/% seats taken).', v_count, v_max
            USING ERRCODE = 'P0001';
    END IF;

    RETURN NEW;
END;
$$;

CREATE OR REPLACE TRIGGER trg_enforce_event_capacity
BEFORE INSERT ON public.registrations
FOR EACH ROW EXECUTE FUNCTION public.enforce_event_capacity();

-- 3. Additive Door Check-Ins Table (supports synchronized 2-phone scanning)
CREATE TABLE IF NOT EXISTS public.check_ins (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    registration_id UUID NOT NULL REFERENCES public.registrations(id) ON DELETE CASCADE,
    event_id UUID NOT NULL REFERENCES public.events(id) ON DELETE CASCADE,
    user_id TEXT NOT NULL,
    checked_in_by TEXT NOT NULL,
    checked_in_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT uq_check_ins_registration UNIQUE (registration_id)
);

CREATE INDEX IF NOT EXISTS idx_check_ins_event_id ON public.check_ins(event_id);
CREATE INDEX IF NOT EXISTS idx_check_ins_user_id ON public.check_ins(user_id);

REVOKE ALL ON public.check_ins FROM anon, authenticated;
GRANT SELECT, INSERT ON public.check_ins TO anon, authenticated;
GRANT ALL ON public.check_ins TO service_role;

ALTER TABLE public.check_ins ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_policies
        WHERE schemaname = 'public' AND tablename = 'check_ins' AND policyname = 'Public can view check_ins'
    ) THEN
        CREATE POLICY "Public can view check_ins"
            ON public.check_ins FOR SELECT TO anon, authenticated USING (true);
    END IF;
    IF NOT EXISTS (
        SELECT 1 FROM pg_policies
        WHERE schemaname = 'public' AND tablename = 'check_ins' AND policyname = 'Organizers can insert check_ins'
    ) THEN
        CREATE POLICY "Organizers can insert check_ins"
            ON public.check_ins FOR INSERT TO anon, authenticated
            WITH CHECK (lower(checked_in_by) IN ('ishanvn09@gmail.com', 'bavikadic@gmail.com'));
    END IF;
END $$;

-- 4. Lightweight Seat & Check-In Aggregate RPC (SECURITY INVOKER)
CREATE OR REPLACE FUNCTION public.get_event_seat_status(p_event_id UUID)
RETURNS TABLE (
    event_id UUID,
    registered_count INT,
    max_capacity INT,
    remaining_seats INT,
    checked_in_count INT
)
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = ''
AS $$
    SELECT
        p_event_id AS event_id,
        (SELECT COUNT(*)::INT FROM public.registrations r WHERE r.event_id = p_event_id) AS registered_count,
        es.max_capacity,
        CASE
            WHEN es.max_capacity IS NULL THEN NULL
            ELSE GREATEST(0, es.max_capacity - (SELECT COUNT(*)::INT FROM public.registrations r WHERE r.event_id = p_event_id))
        END AS remaining_seats,
        (SELECT COUNT(*)::INT FROM public.check_ins c WHERE c.event_id = p_event_id) AS checked_in_count
    FROM (SELECT p_event_id AS eid) q
    LEFT JOIN public.event_settings es ON es.event_id = q.eid;
$$;

REVOKE ALL ON FUNCTION public.get_event_seat_status(UUID) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_event_seat_status(UUID) TO anon, authenticated, service_role;
