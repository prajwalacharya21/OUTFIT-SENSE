import { requireSupabase } from '../lib/supabase';
import { logAdminActivity } from './activityService';
import { removeStorageImage, uploadStorageImage } from './storageService';

export async function fetchCatalogueLookups() {
  const supabase = requireSupabase();
  const [cats, cols, sizes, colours, fabrics, occasions, charts] = await Promise.all([
    supabase.from('categories').select('*').order('display_order').order('name'),
    supabase.from('collections').select('*').order('display_order').order('name'),
    supabase.from('sizes').select('*').order('display_order'),
    supabase.from('colours').select('*').order('display_order'),
    supabase.from('fabrics').select('*').order('name'),
    supabase.from('occasions').select('*').order('name'),
    supabase.from('size_charts').select('*').order('name'),
  ]);

  for (const res of [cats, cols, sizes, colours, fabrics, occasions, charts]) {
    if (res.error) throw res.error;
  }

  return {
    categories: cats.data || [],
    collections: cols.data || [],
    sizes: sizes.data || [],
    colours: colours.data || [],
    fabrics: fabrics.data || [],
    occasions: occasions.data || [],
    sizeCharts: charts.data || [],
  };
}

export async function saveCategory(payload, editingId = null) {
  const supabase = requireSupabase();
  if (editingId) {
    const { data, error } = await supabase
      .from('categories')
      .update(payload)
      .eq('id', editingId)
      .select()
      .single();
    if (error) throw error;
    await logAdminActivity('category.updated', 'category', data.id, { name: data.name });
    return data;
  }

  const { data, error } = await supabase.from('categories').insert(payload).select().single();
  if (error) throw error;
  await logAdminActivity('category.created', 'category', data.id, { name: data.name });
  return data;
}

export async function fetchProducts({ page = 1, pageSize = 20, search = '', status = '', categoryId = '' } = {}) {
  const supabase = requireSupabase();
  const from = (page - 1) * pageSize;
  const to = from + pageSize - 1;

  let query = supabase
    .from('products')
    .select(
      `*, category:categories(id, name, slug), product_variants(id, sku, stock_quantity, low_stock_threshold, status), product_images(id, public_url, is_primary, display_order)`,
      { count: 'exact' },
    )
    .order('updated_at', { ascending: false })
    .range(from, to);

  if (status) query = query.eq('status', status);
  if (categoryId) query = query.eq('category_id', categoryId);
  if (search.trim()) {
    const q = search.trim();
    query = query.or(`title.ilike.%${q}%,sku.ilike.%${q}%,slug.ilike.%${q}%`);
  }

  const { data, count, error } = await query;
  if (error) throw error;
  return { rows: data || [], total: count || 0 };
}

export async function fetchProductById(productId) {
  const supabase = requireSupabase();
  const { data, error } = await supabase
    .from('products')
    .select(
      `*,
       category:categories(id, name),
       product_collections(collection_id),
       product_images(*, colour:colours(id, name)),
       product_variants(*, size:sizes(id, code, label), colour:colours(id, name, hex_code))`,
    )
    .eq('id', productId)
    .single();
  if (error) throw error;
  return data;
}

export async function reorderProductImages(orderedImages, productId) {
  const supabase = requireSupabase();
  for (let idx = 0; idx < orderedImages.length; idx += 1) {
    const img = orderedImages[idx];
    const { error } = await supabase
      .from('product_images')
      .update({ display_order: idx, is_primary: Boolean(img.is_primary) })
      .eq('id', img.id)
      .eq('product_id', productId);
    if (error) throw error;
  }
  await logAdminActivity('product_image.reordered', 'product', productId, {
    count: orderedImages.length,
  });
}

export async function saveProduct(payload, collectionIds = [], editingId = null) {
  const supabase = requireSupabase();
  let saved;
  if (editingId) {
    const { data, error } = await supabase
      .from('products')
      .update(payload)
      .eq('id', editingId)
      .select()
      .single();
    if (error) throw error;
    saved = data;

    await supabase.from('product_collections').delete().eq('product_id', saved.id);
  } else {
    const { data, error } = await supabase.from('products').insert(payload).select().single();
    if (error) throw error;
    saved = data;
  }

  if (collectionIds.length > 0) {
    const rows = collectionIds.map((collectionId, idx) => ({
      product_id: saved.id,
      collection_id: collectionId,
      display_order: idx,
    }));
    const { error: colErr } = await supabase.from('product_collections').insert(rows);
    if (colErr) throw colErr;
  }

  await logAdminActivity(
    editingId ? 'product.updated' : 'product.created',
    'product',
    saved.id,
    { title: saved.title, sku: saved.sku, status: saved.status },
  );

  return saved;
}

export async function archiveProduct(productId, status = 'archived') {
  const supabase = requireSupabase();
  const { data, error } = await supabase
    .from('products')
    .update({ status })
    .eq('id', productId)
    .select()
    .single();
  if (error) throw error;
  await logAdminActivity(`product.status_${status}`, 'product', productId, { title: data.title });
  return data;
}

export async function publishAllDraftProducts() {
  const supabase = requireSupabase();
  const { data, error } = await supabase
    .from('products')
    .update({ status: 'active' })
    .eq('status', 'draft')
    .select('id');
  if (error) throw error;
  const count = data?.length || 0;
  if (count > 0) {
    await logAdminActivity('product.bulk_published', 'product', null, { count });
  }
  return count;
}

/**
 * Permanently deletes a product when it has no historical orders or stock movements,
 * cleaning up linked Supabase Storage images afterward.
 */
export async function deleteProduct(product) {
  const supabase = requireSupabase();
  const { data: imgs } = await supabase
    .from('product_images')
    .select('id, storage_bucket, storage_path')
    .eq('product_id', product.id);

  const { error } = await supabase.from('products').delete().eq('id', product.id);
  if (error) {
    if (error.code === '23503') {
      throw new Error(
        'Cannot permanently delete this product because it has existing order or inventory history. Use Archive instead.',
      );
    }
    throw error;
  }

  for (const img of imgs || []) {
    if (img.storage_path) {
      try {
        await removeStorageImage(img.storage_bucket || 'product-media', img.storage_path);
      } catch {
        // DB row is already deleted cleanly; ignore orphaned storage cleanup failure
      }
    }
  }

  await logAdminActivity('product.deleted', 'product', product.id, {
    title: product.title,
    sku: product.sku,
  });
}

export async function createVariant(payload) {
  const supabase = requireSupabase();
  const { data, error } = await supabase.from('product_variants').insert(payload).select().single();
  if (error) throw error;
  await logAdminActivity('variant.created', 'product_variant', data.id, {
    product_id: data.product_id,
    sku: data.sku,
  });
  return data;
}

export async function updateVariant(variantId, payload) {
  const supabase = requireSupabase();
  const { data, error } = await supabase
    .from('product_variants')
    .update(payload)
    .eq('id', variantId)
    .select()
    .single();
  if (error) throw error;
  await logAdminActivity('variant.updated', 'product_variant', data.id, { sku: data.sku });
  return data;
}

export async function uploadProductImage({
  productId,
  file,
  altText,
  colourId = null,
  displayOrder = 0,
  isPrimary = false,
  replaceImage = null,
}) {
  const supabase = requireSupabase();
  const uploaded = await uploadStorageImage({
    bucket: 'product-media',
    folder: `products/${productId}`,
    file,
    replacePath: replaceImage?.storage_path || null,
  });

  if (isPrimary) {
    await supabase.from('product_images').update({ is_primary: false }).eq('product_id', productId);
  }

  if (replaceImage) {
    const { data, error } = await supabase
      .from('product_images')
      .update({
        storage_path: uploaded.storagePath,
        public_url: uploaded.publicUrl,
        alt_text: altText,
        colour_id: colourId || null,
        display_order: displayOrder,
        is_primary: isPrimary,
      })
      .eq('id', replaceImage.id)
      .select()
      .single();
    if (error) throw error;
    await logAdminActivity('product_image.replaced', 'product_image', data.id, { productId });
    return data;
  }

  const { data, error } = await supabase
    .from('product_images')
    .insert({
      product_id: productId,
      colour_id: colourId || null,
      storage_bucket: 'product-media',
      storage_path: uploaded.storagePath,
      public_url: uploaded.publicUrl,
      alt_text: altText,
      display_order: displayOrder,
      is_primary: isPrimary,
    })
    .select()
    .single();
  if (error) throw error;
  await logAdminActivity('product_image.uploaded', 'product_image', data.id, { productId });
  return data;
}

export async function updateProductImageOrder(imageId, displayOrder, isPrimary, productId) {
  const supabase = requireSupabase();
  if (isPrimary) {
    await supabase.from('product_images').update({ is_primary: false }).eq('product_id', productId);
  }
  const { data, error } = await supabase
    .from('product_images')
    .update({ display_order: displayOrder, is_primary: isPrimary })
    .eq('id', imageId)
    .select()
    .single();
  if (error) throw error;
  return data;
}

export async function deleteProductImage(image) {
  const supabase = requireSupabase();
  await removeStorageImage(image.storage_bucket || 'product-media', image.storage_path);
  const { error } = await supabase.from('product_images').delete().eq('id', image.id);
  if (error) throw error;
  await logAdminActivity('product_image.deleted', 'product_image', image.id, {
    productId: image.product_id,
  });
}

export async function createCustomSizeOrColour(type, payload) {
  const supabase = requireSupabase();
  const table = type === 'size' ? 'sizes' : 'colours';
  const { data, error } = await supabase.from(table).insert(payload).select().single();
  if (error) throw error;
  await logAdminActivity(`${type}.created`, table, data.id, payload);
  return data;
}
