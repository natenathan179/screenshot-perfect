CREATE TABLE public.form_submissions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  form_type TEXT NOT NULL,
  subject TEXT NOT NULL,
  visitor_email TEXT,
  fields JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX form_submissions_created_at_idx ON public.form_submissions (created_at DESC);

GRANT SELECT, DELETE ON public.form_submissions TO authenticated;
GRANT ALL ON public.form_submissions TO service_role;

ALTER TABLE public.form_submissions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admin read form submissions"
ON public.form_submissions
FOR SELECT
TO authenticated
USING (public.has_role((SELECT auth.uid()), 'admin'));

CREATE POLICY "Admin delete form submissions"
ON public.form_submissions
FOR DELETE
TO authenticated
USING (public.has_role((SELECT auth.uid()), 'admin'));