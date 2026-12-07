import { AI_DEMO_CATALOG_PRODUCTS } from '../data/aiCatalogManifest';
import { requireSupabase } from '../lib/supabase';
import {
  createVariant,
  fetchCatalogueLookups,
  saveCategory,
  saveProduct,
  uploadProductImage,
} from './catalogueService';

const EXTENDED_CATEGORY_SEEDS = [
  { slug: 'boys-wear', name: 'Boys Wear', parentSlug: null, displayOrder: 5 },
  { slug: 'mens-wear', name: "Men's Wear", parentSlug: null, displayOrder: 6 },
  { slug: 'boys-hoodies', name: 'Boys Hoodies', parentSlug: 'boys-wear', displayOrder: 1 },
  { slug: 'mens-t-shirts', name: "Men's T-Shirts", parentSlug: 'mens-wear', displayOrder: 1 },
  { slug: 'mens-hoodies', name: "Men's Hoodies & Sweatshirts", parentSlug: 'mens-wear', displayOrder: 2 },
  { slug: 'mens-shirts', name: "Men's Shirts", parentSlug: 'mens-wear', displayOrder: 3 },
  { slug: 'mens-kurtas', name: "Men's Ethnic Kurtas", parentSlug: 'mens-wear', displayOrder: 4 },
  { slug: 'mens-trousers', name: "Men's Trousers & Chinos", parentSlug: 'mens-wear', displayOrder: 5 },
];

async function ensureRequiredCategories(categoriesBySlug, saveCatFn) {
  for (const seed of EXTENDED_CATEGORY_SEEDS) {
    if (categoriesBySlug.has(seed.slug)) continue;
    const parentId = seed.parentSlug ? categoriesBySlug.get(seed.parentSlug)?.id || null : null;
    try {
      const created = await saveCatFn({
        name: seed.name,
        slug: seed.slug,
        parent_id: parentId,
        display_order: seed.displayOrder,
        is_active: true,
      });
      if (created?.slug) {
        categoriesBySlug.set(created.slug.toLowerCase(), created);
      }
    } catch {
      // Skip if category creation fails (will surface cleanly when building product payload)
    }
  }
}

function indexByKey(items, keyField, normalizer = (v) => String(v || '').trim().toLowerCase()) {
  const map = new Map();
  for (const item of items || []) {
    const k = normalizer(item[keyField]);
    if (k) map.set(k, item);
  }
  return map;
}

/**
 * Fetches a curated catalog image (`url` or `/ai-catalog/...`) and wraps it as a File for Storage upload.
 */
async function fetchCatalogImageFile(slug, imgSpec, fetchImpl = fetch) {
  const fileName = imgSpec.file;
  const url = imgSpec.url || `/ai-catalog/${slug}/${fileName}`;
  const response = await fetchImpl(url);
  if (!response.ok) {
    throw new Error(`Could not load local studio image "${url}" (HTTP ${response.status}).`);
  }

  const contentType = response.headers?.get?.('content-type') || '';
  if (contentType.includes('text/html')) {
    throw new Error(`Image file missing at "${url}" (received HTML fallback instead of an image).`);
  }

  const blob = await response.blob();
  const mime =
    blob.type && blob.type.startsWith('image/')
      ? blob.type
      : fileName.endsWith('.png')
        ? 'image/png'
        : 'image/jpeg';

  return new File([blob], fileName, { type: mime });
}

function buildProductPayload(item, lookupsMap, adminProfileId) {
  const category = lookupsMap.categoriesBySlug.get(item.categorySlug.toLowerCase());
  if (!category) {
    throw new Error(`Category slug "${item.categorySlug}" was not found in Supabase categories.`);
  }

  const fabric = item.fabricName
    ? lookupsMap.fabricsByName.get(item.fabricName.toLowerCase())
    : null;
  const occasion = item.occasionSlug
    ? lookupsMap.occasionsBySlug.get(item.occasionSlug.toLowerCase())
    : null;

  const collectionIds = (item.collectionSlugs || [])
    .map((slug) => lookupsMap.collectionsBySlug.get(slug.toLowerCase())?.id)
    .filter(Boolean);

  return {
    payload: {
      title: item.title,
      slug: item.slug,
      sku: item.sku,
      category_id: category.id,
      fabric_id: fabric?.id || null,
      occasion_id: occasion?.id || null,
      description: item.description,
      fabric_details: item.fabricDetails || null,
      occasion_notes: item.occasionNotes || null,
      care_instructions: item.careInstructions || null,
      hsn_code: item.hsnCode || null,
      mrp: item.mrp,
      selling_price: item.sellingPrice,
      discount_price: item.discountPrice ?? null,
      status: item.status || 'draft',
      is_new_arrival: Boolean(item.isNewArrival),
      is_bestseller: Boolean(item.isBestseller),
      created_by: adminProfileId || null,
      updated_by: adminProfileId || null,
    },
    collectionIds,
  };
}

/**
 * Imports AI-generated demo products, variants, and Storage images using the
 * authenticated admin's Supabase session (respecting RLS + Storage policies).
 */
export async function importAiDemoProducts({
  products = AI_DEMO_CATALOG_PRODUCTS,
  adminProfileId = null,
  onProgress = null,
  deps = {},
} = {}) {
  const fetchLookups = deps.fetchCatalogueLookups || fetchCatalogueLookups;
  const saveCat = deps.saveCategory || saveCategory;
  const saveProd = deps.saveProduct || saveProduct;
  const addVariant = deps.createVariant || createVariant;
  const uploadImg = deps.uploadProductImage || uploadProductImage;
  const fetchImpl = deps.fetch || fetch;
  const getExistingProducts =
    deps.fetchExistingProductKeys ||
    (async () => {
      const supabase = requireSupabase();
      const { data, error } = await supabase.from('products').select('id, sku, slug');
      if (error) throw error;
      return data || [];
    });

  const [lookups, existingRows] = await Promise.all([fetchLookups(), getExistingProducts()]);

  const lookupsMap = {
    categoriesBySlug: indexByKey(lookups.categories, 'slug'),
    collectionsBySlug: indexByKey(lookups.collections, 'slug'),
    sizesByCode: indexByKey(lookups.sizes, 'code', (v) => String(v || '').trim().toUpperCase()),
    coloursByName: indexByKey(lookups.colours, 'name'),
    fabricsByName: indexByKey(lookups.fabrics, 'name'),
    occasionsBySlug: indexByKey(lookups.occasions, 'slug'),
  };

  if (deps.saveCategory || !deps.fetchCatalogueLookups) {
    await ensureRequiredCategories(lookupsMap.categoriesBySlug, saveCat);
  }

  const existingSkus = new Set(existingRows.map((r) => String(r.sku || '').toUpperCase()));
  const existingSlugs = new Set(existingRows.map((r) => String(r.slug || '').toLowerCase()));

  let createdProducts = 0;
  let skippedProducts = 0;
  let uploadedImages = 0;
  let createdVariants = 0;
  const errors = [];

  for (let i = 0; i < products.length; i += 1) {
    const item = products[i];
    if (existingSkus.has(item.sku.toUpperCase()) || existingSlugs.has(item.slug.toLowerCase())) {
      skippedProducts += 1;
      continue;
    }

    onProgress?.({
      currentProduct: i + 1,
      totalProducts: products.length,
      title: item.title,
      step: 'Creating product & variants...',
    });

    try {
      const { payload, collectionIds } = buildProductPayload(item, lookupsMap, adminProfileId);
      const saved = await saveProd(payload, collectionIds, null);
      createdProducts += 1;
      existingSkus.add(item.sku.toUpperCase());
      existingSlugs.add(item.slug.toLowerCase());

      const colour = lookupsMap.coloursByName.get((item.colourName || '').toLowerCase());
      if (colour && Array.isArray(item.sizes)) {
        for (const sizeCode of item.sizes) {
          const sizeRow = lookupsMap.sizesByCode.get(String(sizeCode).toUpperCase());
          if (!sizeRow) continue;
          await addVariant({
            product_id: saved.id,
            size_id: sizeRow.id,
            colour_id: colour.id,
            sku: `${item.sku}-${sizeRow.code}`,
            stock_quantity: item.stockPerSize ?? 10,
            low_stock_threshold: 3,
            status: 'active',
          });
          createdVariants += 1;
        }
      }

      const images = item.images || [];
      for (let imgIdx = 0; imgIdx < images.length; imgIdx += 1) {
        const imgSpec = images[imgIdx];
        onProgress?.({
          currentProduct: i + 1,
          totalProducts: products.length,
          title: item.title,
          step: `Uploading image ${imgIdx + 1}/${images.length} (${imgSpec.file})...`,
        });

        const file = await fetchCatalogImageFile(item.slug, imgSpec, fetchImpl);
        await uploadImg({
          productId: saved.id,
          file,
          altText: imgSpec.alt,
          colourId: colour?.id || null,
          displayOrder: imgIdx,
          isPrimary: Boolean(imgSpec.isPrimary),
        });
        uploadedImages += 1;
      }
    } catch (err) {
      errors.push(`${item.sku}: ${err.message || 'Import failed'}`);
    }
  }

  return {
    createdProducts,
    skippedProducts,
    uploadedImages,
    createdVariants,
    errors,
  };
}
