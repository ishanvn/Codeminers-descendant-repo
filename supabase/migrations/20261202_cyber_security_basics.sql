-- ==============================================================================
-- Migration: Add "Cyber security basics" event + branch column for registration
-- Run this in Supabase Dashboard -> SQL Editor on the existing database.
-- ==============================================================================

-- 1. Add branch (and year on profiles if missing) safely
ALTER TABLE public.registrations ADD COLUMN IF NOT EXISTS branch TEXT;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS branch TEXT;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS year TEXT;

-- 2. Register "Cyber security basics" event
INSERT INTO public.events (id, title, event_type, fee, is_active, display_date, completion_date)
VALUES (
    'f6666666-6666-6666-6666-666666666666',
    'Cyber Security Basics',
    'solo',
    0,
    false,
    'Coming Soon',
    '2027-01-31'
)
ON CONFLICT (id) DO UPDATE
SET title = EXCLUDED.title,
    event_type = EXCLUDED.event_type,
    fee = EXCLUDED.fee,
    is_active = EXCLUDED.is_active,
    display_date = EXCLUDED.display_date,
    completion_date = EXCLUDED.completion_date;

-- 3. Remove canceled events if they exist in the events table (optional cleanup)
DELETE FROM public.events
WHERE id IN (
    'd4444444-4444-4444-4444-444444444444',
    'e5555555-5555-5555-5555-555555555555'
);
