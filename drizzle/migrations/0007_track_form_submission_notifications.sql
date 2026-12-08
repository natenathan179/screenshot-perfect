ALTER TABLE public.form_submissions ADD COLUMN IF NOT EXISTS notified_at timestamptz;
DELETE FROM public.form_submissions WHERE visitor_email = 'lovable-test@example.com';