-- ============================================================================
-- OUTFIT SENSE — Public Storefront Read-Only Access Migration
-- Grants safe read-only (SELECT) access for anonymous visitors (`anon`) ONLY to
-- active storefront products, active categories/collections/banners, and public
-- brand metadata. Admin tables, draft/archived products, orders, customers,
-- coupons, tax settings, and activity logs remain strictly restricted.
--
-- Execute manually in Supabase Dashboard -> SQL Editor when ready to serve live
-- active products on the public website (`/`).
-- ============================================================================

GRANT USAGE ON SCHEMA public TO anon, authenticated;

-- 1. Read-only table grants strictly limited to public storefront catalogue tables
GRANT SELECT ON public.brand_profile      TO anon, authenticated;
GRANT SELECT ON public.store_settings     TO anon, authenticated;
GRANT SELECT ON public.categories         TO anon, authenticated;
GRANT SELECT ON public.collections        TO anon, authenticated;
GRANT SELECT ON public.sizes              TO anon, authenticated;
GRANT SELECT ON public.colours            TO anon, authenticated;
GRANT SELECT ON public.fabrics            TO anon, authenticated;
GRANT SELECT ON public.occasions          TO anon, authenticated;
GRANT SELECT ON public.size_charts        TO anon, authenticated;
GRANT SELECT ON public.banners            TO anon, authenticated;
GRANT SELECT ON public.products           TO anon, authenticated;
GRANT SELECT ON public.product_collections TO anon, authenticated;
GRANT SELECT ON public.product_images     TO anon, authenticated;
GRANT SELECT ON public.product_variants   TO anon, authenticated;

-- 2. Scoped RLS policies for `anon` and signed-in `authenticated` shoppers (active items only)
DROP POLICY IF EXISTS public_read_brand_profile ON public.brand_profile;
CREATE POLICY public_read_brand_profile ON public.brand_profile
  FOR SELECT TO anon, authenticated USING (true);

DROP POLICY IF EXISTS public_read_store_settings ON public.store_settings;
CREATE POLICY public_read_store_settings ON public.store_settings
  FOR SELECT TO anon, authenticated USING (true);

DROP POLICY IF EXISTS public_read_active_categories ON public.categories;
CREATE POLICY public_read_active_categories ON public.categories
  FOR SELECT TO anon, authenticated USING (is_active = true);

DROP POLICY IF EXISTS public_read_active_collections ON public.collections;
CREATE POLICY public_read_active_collections ON public.collections
  FOR SELECT TO anon, authenticated USING (is_active = true);

DROP POLICY IF EXISTS public_read_sizes ON public.sizes;
CREATE POLICY public_read_sizes ON public.sizes
  FOR SELECT TO anon, authenticated USING (true);

DROP POLICY IF EXISTS public_read_colours ON public.colours;
CREATE POLICY public_read_colours ON public.colours
  FOR SELECT TO anon, authenticated USING (true);

DROP POLICY IF EXISTS public_read_fabrics ON public.fabrics;
CREATE POLICY public_read_fabrics ON public.fabrics
  FOR SELECT TO anon, authenticated USING (true);

DROP POLICY IF EXISTS public_read_occasions ON public.occasions;
CREATE POLICY public_read_occasions ON public.occasions
  FOR SELECT TO anon, authenticated USING (true);

DROP POLICY IF EXISTS public_read_size_charts ON public.size_charts;
CREATE POLICY public_read_size_charts ON public.size_charts
  FOR SELECT TO anon, authenticated USING (true);

DROP POLICY IF EXISTS public_read_active_banners ON public.banners;
CREATE POLICY public_read_active_banners ON public.banners
  FOR SELECT TO anon, authenticated USING (is_active = true);

DROP POLICY IF EXISTS public_read_active_products ON public.products;
CREATE POLICY public_read_active_products ON public.products
  FOR SELECT TO anon, authenticated USING (status = 'active');

DROP POLICY IF EXISTS public_read_product_collections ON public.product_collections;
CREATE POLICY public_read_product_collections ON public.product_collections
  FOR SELECT TO anon, authenticated USING (
    EXISTS (
      SELECT 1 FROM public.products p
      WHERE p.id = product_collections.product_id AND p.status = 'active'
    )
  );

DROP POLICY IF EXISTS public_read_active_product_images ON public.product_images;
CREATE POLICY public_read_active_product_images ON public.product_images
  FOR SELECT TO anon, authenticated USING (
    EXISTS (
      SELECT 1 FROM public.products p
      WHERE p.id = product_images.product_id AND p.status = 'active'
    )
  );

DROP POLICY IF EXISTS public_read_active_product_variants ON public.product_variants;
CREATE POLICY public_read_active_product_variants ON public.product_variants
  FOR SELECT TO anon, authenticated USING (
    status = 'active'
    AND EXISTS (
      SELECT 1 FROM public.products p
      WHERE p.id = product_variants.product_id AND p.status = 'active'
    )
  );
