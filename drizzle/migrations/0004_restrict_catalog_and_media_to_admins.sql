CREATE TYPE public.app_role AS ENUM ('admin', 'user');

CREATE TABLE public.user_roles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  role public.app_role NOT NULL,
  UNIQUE (user_id, role)
);

GRANT SELECT ON public.user_roles TO authenticated;
GRANT ALL ON public.user_roles TO service_role;

ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users read own roles"
ON public.user_roles
FOR SELECT
TO authenticated
USING (user_id = (SELECT auth.uid()));

CREATE OR REPLACE FUNCTION public.has_role(_user_id UUID, _role public.app_role)
RETURNS BOOLEAN
LANGUAGE SQL
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.user_roles
    WHERE user_id = _user_id
      AND role = _role
  )
$$;

REVOKE EXECUTE ON FUNCTION public.has_role(UUID, public.app_role) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.has_role(UUID, public.app_role) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.bootstrap_first_admin()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  PERFORM pg_advisory_xact_lock(724519);
  IF NOT EXISTS (SELECT 1 FROM auth.users WHERE id <> NEW.id) THEN
    INSERT INTO public.user_roles (user_id, role)
    VALUES (NEW.id, 'admin')
    ON CONFLICT DO NOTHING;
  END IF;
  RETURN NEW;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.bootstrap_first_admin() FROM PUBLIC, anon, authenticated;

CREATE TRIGGER on_auth_user_created_bootstrap_admin
AFTER INSERT ON auth.users
FOR EACH ROW
EXECUTE FUNCTION public.bootstrap_first_admin();

INSERT INTO public.user_roles (user_id, role)
SELECT id, 'admin' FROM auth.users
ON CONFLICT DO NOTHING;

ALTER TABLE public.products ADD COLUMN is_published BOOLEAN NOT NULL DEFAULT true;
ALTER TABLE public.reviews ADD COLUMN is_approved BOOLEAN NOT NULL DEFAULT true;

COMMENT ON COLUMN public.products.is_published IS 'Controls whether the product and its images are visible in the public catalog.';
COMMENT ON COLUMN public.reviews.is_approved IS 'Controls whether the review is visible to public visitors.';

DROP POLICY "Public read products" ON public.products;
DROP POLICY "Auth insert products" ON public.products;
DROP POLICY "Auth update products" ON public.products;
DROP POLICY "Auth delete products" ON public.products;

CREATE POLICY "Public read published products"
ON public.products
FOR SELECT
TO anon, authenticated
USING (is_published);

CREATE POLICY "Admin read products"
ON public.products
FOR SELECT
TO authenticated
USING (public.has_role((SELECT auth.uid()), 'admin'));

CREATE POLICY "Admin insert products"
ON public.products
FOR INSERT
TO authenticated
WITH CHECK (public.has_role((SELECT auth.uid()), 'admin'));

CREATE POLICY "Admin update products"
ON public.products
FOR UPDATE
TO authenticated
USING (public.has_role((SELECT auth.uid()), 'admin'))
WITH CHECK (public.has_role((SELECT auth.uid()), 'admin'));

CREATE POLICY "Admin delete products"
ON public.products
FOR DELETE
TO authenticated
USING (public.has_role((SELECT auth.uid()), 'admin'));

DROP POLICY "Public read images" ON public.product_images;
DROP POLICY "Auth write images" ON public.product_images;

CREATE POLICY "Public read published product images"
ON public.product_images
FOR SELECT
TO anon, authenticated
USING (
  EXISTS (
    SELECT 1 FROM public.products
    WHERE products.id = product_images.product_id
      AND products.is_published
  )
);

CREATE POLICY "Admin write images"
ON public.product_images
FOR ALL
TO authenticated
USING (public.has_role((SELECT auth.uid()), 'admin'))
WITH CHECK (public.has_role((SELECT auth.uid()), 'admin'));

DROP POLICY "Public read posts" ON public.posts;
DROP POLICY "Auth write posts" ON public.posts;

CREATE POLICY "Public read published posts"
ON public.posts
FOR SELECT
TO anon, authenticated
USING (published_at <= now());

CREATE POLICY "Admin write posts"
ON public.posts
FOR ALL
TO authenticated
USING (public.has_role((SELECT auth.uid()), 'admin'))
WITH CHECK (public.has_role((SELECT auth.uid()), 'admin'));

DROP POLICY "Public read reviews" ON public.reviews;
DROP POLICY "Auth write reviews" ON public.reviews;

CREATE POLICY "Public read approved reviews"
ON public.reviews
FOR SELECT
TO anon, authenticated
USING (is_approved);

CREATE POLICY "Admin write reviews"
ON public.reviews
FOR ALL
TO authenticated
USING (public.has_role((SELECT auth.uid()), 'admin'))
WITH CHECK (public.has_role((SELECT auth.uid()), 'admin'));

DROP POLICY "Public read media" ON storage.objects;
DROP POLICY "Auth upload media" ON storage.objects;
DROP POLICY "Auth update media" ON storage.objects;
DROP POLICY "Auth delete media" ON storage.objects;

CREATE POLICY "Admin read media"
ON storage.objects
FOR SELECT
TO authenticated
USING (
  bucket_id = 'media'
  AND public.has_role((SELECT auth.uid()), 'admin')
);

CREATE POLICY "Admin upload media"
ON storage.objects
FOR INSERT
TO authenticated
WITH CHECK (
  bucket_id = 'media'
  AND public.has_role((SELECT auth.uid()), 'admin')
);

CREATE POLICY "Admin update media"
ON storage.objects
FOR UPDATE
TO authenticated
USING (
  bucket_id = 'media'
  AND public.has_role((SELECT auth.uid()), 'admin')
)
WITH CHECK (
  bucket_id = 'media'
  AND public.has_role((SELECT auth.uid()), 'admin')
);

CREATE POLICY "Admin delete media"
ON storage.objects
FOR DELETE
TO authenticated
USING (
  bucket_id = 'media'
  AND public.has_role((SELECT auth.uid()), 'admin')
);