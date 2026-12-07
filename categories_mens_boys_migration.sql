-- ============================================================================
-- OUTFIT SENSE — Add Boys Wear & Men's Section Categories
-- Safe, idempotent category extension. Execute in Supabase SQL Editor to add
-- Boys Hoodies and the full Men's Section categories to your existing database.
-- ============================================================================

INSERT INTO public.categories (parent_id, name, slug, display_order) VALUES
  (NULL, 'Boys Wear',   'boys-wear', 5),
  (NULL, 'Men''s Wear', 'mens-wear', 6)
ON CONFLICT (slug) DO NOTHING;

WITH new_subcats (parent_slug, name, slug, disp_order) AS (
  VALUES
    ('boys-wear', 'Boys Hoodies',                 'boys-hoodies',  1),
    ('mens-wear', 'Men''s T-Shirts',              'mens-t-shirts', 1),
    ('mens-wear', 'Men''s Hoodies & Sweatshirts', 'mens-hoodies',  2),
    ('mens-wear', 'Men''s Shirts',                'mens-shirts',   3),
    ('mens-wear', 'Men''s Ethnic Kurtas',         'mens-kurtas',   4),
    ('mens-wear', 'Men''s Trousers & Chinos',     'mens-trousers', 5)
)
INSERT INTO public.categories (parent_id, name, slug, display_order)
SELECT p.id, s.name, s.slug, s.disp_order
FROM new_subcats s
JOIN public.categories p ON p.slug = s.parent_slug
ON CONFLICT (slug) DO NOTHING;
