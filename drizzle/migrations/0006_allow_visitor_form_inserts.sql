GRANT INSERT ON public.form_submissions TO anon, authenticated;

CREATE POLICY "Visitors submit forms"
ON public.form_submissions
FOR INSERT
TO anon, authenticated
WITH CHECK (
  form_type IN ('contact', 'tracking', 'quote', 'checkout', 'newsletter')
  AND char_length(subject) BETWEEN 1 AND 500
  AND jsonb_typeof(fields) = 'object'
);