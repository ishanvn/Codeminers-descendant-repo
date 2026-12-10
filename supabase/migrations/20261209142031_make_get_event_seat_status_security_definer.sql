ALTER FUNCTION public.get_event_seat_status(uuid) SECURITY DEFINER;
REVOKE ALL ON FUNCTION public.get_event_seat_status(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_event_seat_status(uuid) TO anon, authenticated;
