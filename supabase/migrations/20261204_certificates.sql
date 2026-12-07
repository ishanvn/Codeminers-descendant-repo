-- ==============================================================================
-- Migration: Digital Event Participation Certificates Table
-- Creates public.certificates with strict read-only (SELECT) client access.
-- Inserts/updates must be performed by organizers/service_role after
-- attendance verification (e.g. matching Google Form attendance sheet against registrations).
-- ==============================================================================

CREATE TABLE IF NOT EXISTS public.certificates (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id TEXT NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    event_id UUID NOT NULL REFERENCES public.events(id) ON DELETE CASCADE,
    registration_id UUID REFERENCES public.registrations(id) ON DELETE SET NULL,
    event_title TEXT NOT NULL,
    participant_name TEXT NOT NULL,
    pin TEXT,
    branch TEXT,
    certificate_code TEXT NOT NULL UNIQUE,
    issued_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT uq_certificates_user_event UNIQUE (user_id, event_id)
);

CREATE INDEX IF NOT EXISTS idx_certificates_user_id ON public.certificates(user_id);
CREATE INDEX IF NOT EXISTS idx_certificates_event_id ON public.certificates(event_id);
CREATE INDEX IF NOT EXISTS idx_certificates_registration_id ON public.certificates(registration_id);

-- Clients (anon / authenticated) can only read issued certificates, never forge or alter them
REVOKE ALL ON public.certificates FROM anon, authenticated;
GRANT SELECT ON public.certificates TO anon, authenticated;
GRANT ALL ON public.certificates TO service_role;

ALTER TABLE public.certificates ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_policies
        WHERE schemaname = 'public' AND tablename = 'certificates' AND policyname = 'Public can view issued certificates'
    ) THEN
        CREATE POLICY "Public can view issued certificates"
            ON public.certificates
            FOR SELECT
            TO anon, authenticated
            USING (true);
    END IF;
END $$;
