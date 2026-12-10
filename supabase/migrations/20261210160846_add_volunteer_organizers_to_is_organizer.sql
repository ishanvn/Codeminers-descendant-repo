CREATE OR REPLACE FUNCTION public.is_organizer()
RETURNS boolean
LANGUAGE sql
STABLE
SET search_path = ''
AS $$
  SELECT COALESCE(
    public.current_verified_email() IN (
      'ishanvn09@gmail.com',
      'bavikadic@gmail.com',
      'harshilsai.22@gmail.com',
      'adithrireddy16@gmail.com',
      'bandiralaritesh@gmail.com'
    ),
    false
  );
$$;
