import { AI_DEMO_CATALOG_PRODUCTS } from '../data/aiCatalogManifest';
import { supabase } from '../lib/supabase';

const FALLBACK_CATEGORIES = [
  { id: 'cat-casual', name: 'Casual Wear', slug: 'casual-wear', parent_id: null },
  { id: 'cat-ethnic', name: 'Ethnic & Festive Wear', slug: 'ethnic-festive-wear', parent_id: null },
  { id: 'cat-indo', name: 'Indo-Western', slug: 'indo-western', parent_id: null },
  { id: 'cat-party', name: 'Party & Occasion Wear', slug: 'party-occasion-wear', parent_id: null },
  { id: 'cat-maxi', name: 'Maxi', slug: 'maxi', parent_id: 'cat-casual' },
  { id: 'cat-midi', name: 'Midi', slug: 'midi', parent_id: 'cat-casual' },
  { id: 'cat-mini', name: 'Mini', slug: 'mini', parent_id: 'cat-casual' },
  { id: 'cat-sundresses', name: 'Sundresses', slug: 'sundresses', parent_id: 'cat-casual' },
  { id: 'cat-anarkalis', name: 'Anarkalis', slug: 'anarkalis', parent_id: 'cat-ethnic' },
  { id: 'cat-kurtis', name: 'Kurtis', slug: 'kurtis', parent_id: 'cat-ethnic' },
  { id: 'cat-lehengas', name: 'Lehengas', slug: 'lehengas', parent_id: 'cat-ethnic' },
  { id: 'cat-sarees', name: 'Sarees', slug: 'sarees', parent_id: 'cat-ethnic' },
  { id: 'cat-boys', name: 'Boys Wear', slug: 'boys-wear', parent_id: null },
  { id: 'cat-mens', name: "Men's Wear", slug: 'mens-wear', parent_id: null },
  { id: 'cat-boys-hoodies', name: 'Boys Hoodies', slug: 'boys-hoodies', parent_id: 'cat-boys' },
  { id: 'cat-mens-tshirts', name: "Men's T-Shirts", slug: 'mens-t-shirts', parent_id: 'cat-mens' },
  { id: 'cat-mens-hoodies', name: "Men's Hoodies & Sweatshirts", slug: 'mens-hoodies', parent_id: 'cat-mens' },
  { id: 'cat-mens-shirts', name: "Men's Shirts", slug: 'mens-shirts', parent_id: 'cat-mens' },
  { id: 'cat-mens-kurtas', name: "Men's Ethnic Kurtas", slug: 'mens-kurtas', parent_id: 'cat-mens' },
  { id: 'cat-mens-trousers', name: "Men's Trousers & Chinos", slug: 'mens-trousers', parent_id: 'cat-mens' },
];

const COLOUR_HEX_MAP = {
  'Warm Ivory': '#FAF7F2',
  'Soft Beige': '#E8DFD1',
  Charcoal: '#1F1F23',
  'Champagne Gold': '#C5A46D',
  Rosewood: '#8C4A4E',
  Emerald: '#2A5C45',
};

const PRODUCT_DETAIL_SELECT = `
  id, title, slug, sku, hsn_code, mrp, selling_price, discount_price, description,
  fabric_details, occasion_notes, care_instructions, is_new_arrival, is_bestseller,
  category:categories(id, name, slug, parent_id),
  fabric:fabrics(id, name, description, care_guidance),
  occasion:occasions(id, name, slug),
  size_chart:size_charts(id, name, unit, measurements, notes),
  product_collections(collection:collections(id, name, slug)),
  product_images(id, colour_id, public_url, alt_text, is_primary, display_order),
  product_variants(
    id, sku, mrp, selling_price, discount_price, stock_quantity, status, garment_measurements,
    size:sizes(id, code, label, display_order),
    colour:colours(id, name, hex_code)
  )
`;

function sortImages(images) {
  return [...(images || [])].sort((a, b) => {
    if (Boolean(a.is_primary) !== Boolean(b.is_primary)) return a.is_primary ? -1 : 1;
    return (a.display_order ?? 0) - (b.display_order ?? 0);
  });
}

function sortVariants(variants) {
  return [...(variants || [])]
    .filter((v) => v.status === 'active')
    .sort((a, b) => (a.size?.display_order ?? 0) - (b.size?.display_order ?? 0));
}

/**
 * Converts local verified AI catalog entries into normalised Storefront Product objects
 * when public Supabase `anon` reads are disabled or no active live products exist yet.
 */
export function buildFallbackStorefrontData() {
  const categoryMap = new Map(FALLBACK_CATEGORIES.map((c) => [c.slug, c]));

  const products = AI_DEMO_CATALOG_PRODUCTS.map((item, idx) => {
    const category = categoryMap.get(item.categorySlug) || {
      id: `cat-${item.categorySlug}`,
      name: item.categorySlug,
      slug: item.categorySlug,
    };

    const colourId = `clr-${(item.colourName || 'warm-ivory').toLowerCase().replace(/\s+/g, '-')}`;
    const images = item.images.map((img, imgIdx) => ({
      id: `demo-img-${item.slug}-${imgIdx}`,
      colour_id: colourId,
      public_url: img.url || `/ai-catalog/${item.slug}/${img.file}`,
      alt_text: img.alt,
      is_primary: Boolean(img.isPrimary),
      display_order: imgIdx,
    }));

    const variants = (item.sizes || ['S', 'M', 'L']).map((sizeCode, sIdx) => ({
      id: `demo-var-${item.sku}-${sizeCode}`,
      sku: `${item.sku}-${sizeCode}`,
      mrp: null,
      selling_price: null,
      discount_price: null,
      stock_quantity: item.stockPerSize ?? 8,
      status: 'active',
      garment_measurements: null,
      size: { id: `sz-${sizeCode}`, code: sizeCode, label: sizeCode, display_order: sIdx },
      colour: {
        id: colourId,
        name: item.colourName || 'Warm Ivory',
        hex_code: COLOUR_HEX_MAP[item.colourName] || '#FAF7F2',
      },
    }));

    return {
      id: `demo-prod-${idx + 1}`,
      title: item.title.replace(' [AI Demo]', ''),
      slug: item.slug,
      sku: item.sku,
      hsn_code: item.hsnCode || null,
      category,
      fabric: { name: item.fabricName },
      occasion: { name: item.occasionSlug, slug: item.occasionSlug },
      size_chart: null,
      mrp: item.mrp,
      selling_price: item.sellingPrice,
      discount_price: item.discountPrice,
      description: item.description,
      fabric_details: item.fabricDetails,
      occasion_notes: item.occasionNotes || null,
      care_instructions: item.careInstructions,
      is_new_arrival: item.isNewArrival,
      is_bestseller: item.isBestseller,
      collectionSlugs: item.collectionSlugs || [],
      images,
      variants,
      isDemoFallback: true,
    };
  });

  return {
    source: 'ai-showcase',
    brand: {
      brand_name: 'OUTFIT SENSE',
      tagline: 'Modern Editorial Women’s Fashion Boutique',
      description: 'Handpicked silhouettes crafted for coastal ease and modern occasions — Udupi, Karnataka.',
    },
    categories: FALLBACK_CATEGORIES,
    banners: [],
    products,
  };
}

/**
 * Normalises a Supabase `products` row into the Storefront UI shape.
 */
function normalizeLiveProduct(row) {
  const images = sortImages(row.product_images || []);
  const variants = sortVariants(row.product_variants || []);
  const collectionSlugs = (row.product_collections || [])
    .map((pc) => pc.collection?.slug)
    .filter(Boolean);

  return {
    id: row.id,
    title: row.title,
    slug: row.slug,
    sku: row.sku,
    hsn_code: row.hsn_code || null,
    category: row.category || null,
    fabric: row.fabric || null,
    occasion: row.occasion || null,
    size_chart: row.size_chart || null,
    mrp: Number(row.mrp),
    selling_price: Number(row.selling_price),
    discount_price: row.discount_price ? Number(row.discount_price) : null,
    description: row.description,
    fabric_details: row.fabric_details,
    occasion_notes: row.occasion_notes || null,
    care_instructions: row.care_instructions,
    is_new_arrival: Boolean(row.is_new_arrival),
    is_bestseller: Boolean(row.is_bestseller),
    collectionSlugs,
    images,
    variants,
    isDemoFallback: false,
  };
}

/**
 * Selects up to `limit` related products prioritising matching subcategory/parent category.
 */
export function selectRelatedProducts(currentProduct, allProducts, limit = 4) {
  const others = (allProducts || []).filter((p) => p.id !== currentProduct?.id);
  if (!currentProduct || others.length === 0) return [];

  const catId = currentProduct.category?.id;
  const parentId = currentProduct.category?.parent_id;

  const sameCat = others.filter((p) => catId && p.category?.id === catId);
  const sameParent = others.filter(
    (p) => !sameCat.some((s) => s.id === p.id) && parentId && p.category?.parent_id === parentId,
  );
  const remaining = others.filter(
    (p) => !sameCat.some((s) => s.id === p.id) && !sameParent.some((s) => s.id === p.id),
  );

  return [...sameCat, ...sameParent, ...remaining].slice(0, limit);
}

/**
 * Loads active storefront products from Supabase if permitted and populated,
 * falling back cleanly to the verified local AI showcase catalogue otherwise.
 */
export async function fetchStorefrontCatalogue() {
  if (!supabase) {
    return buildFallbackStorefrontData();
  }

  try {
    const [prodRes, catRes, brandRes, bannerRes] = await Promise.all([
      supabase
        .from('products')
        .select(PRODUCT_DETAIL_SELECT)
        .eq('status', 'active')
        .order('created_at', { ascending: false }),
      supabase.from('categories').select('id, name, slug, parent_id').eq('is_active', true).order('display_order'),
      supabase.from('brand_profile').select('brand_name, tagline, description').limit(1).maybeSingle(),
      supabase.from('banners').select('id, title, subtitle, cta_label, cta_url, image_url').eq('is_active', true).order('display_order'),
    ]);

    if (prodRes.error || !prodRes.data || prodRes.data.length === 0) {
      return buildFallbackStorefrontData();
    }

    return {
      source: 'supabase-live',
      brand: brandRes.data || buildFallbackStorefrontData().brand,
      categories: catRes.data?.length ? catRes.data : FALLBACK_CATEGORIES,
      banners: bannerRes.data || [],
      products: prodRes.data.map(normalizeLiveProduct),
    };
  } catch {
    return buildFallbackStorefrontData();
  }
}

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Dynamically fetches a single product (by UUID `id` or URL `slug`) plus up to 4 related items
 * from the active Supabase catalogue, falling back gracefully to the curated showcase.
 */
export async function fetchStorefrontProductDetail(idOrSlug) {
  const key = String(idOrSlug || '').trim();
  if (!key) return { product: null, related: [], source: 'empty' };

  if (supabase && !key.startsWith('demo-prod-')) {
    try {
      const col = UUID_REGEX.test(key) ? 'id' : 'slug';
      const { data: prodRow, error } = await supabase
        .from('products')
        .select(PRODUCT_DETAIL_SELECT)
        .eq(col, key)
        .maybeSingle();

      if (!error && prodRow) {
        const product = normalizeLiveProduct(prodRow);
        const { data: allRows } = await supabase
          .from('products')
          .select(PRODUCT_DETAIL_SELECT)
          .eq('status', 'active')
          .neq('id', product.id)
          .order('created_at', { ascending: false })
          .limit(12);

        const related = selectRelatedProducts(
          product,
          (allRows || []).map(normalizeLiveProduct),
          4,
        );
        return { product, related, source: 'supabase-live' };
      }
    } catch {
      // Fall through cleanly to showcase lookup below
    }
  }

  const fallback = buildFallbackStorefrontData();
  const matched =
    fallback.products.find((p) => p.id === key || p.slug === key) || null;
  if (!matched) {
    return { product: null, related: [], source: fallback.source };
  }

  return {
    product: matched,
    related: selectRelatedProducts(matched, fallback.products, 4),
    source: fallback.source,
  };
}
