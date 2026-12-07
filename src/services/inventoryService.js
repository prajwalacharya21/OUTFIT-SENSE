import { requireSupabase } from '../lib/supabase';

export async function fetchInventoryOverview() {
  const supabase = requireSupabase();
  const [variantsRes, movementsRes, settingsRes] = await Promise.all([
    supabase
      .from('product_variants')
      .select(
        `*, product:products(id, title, status), size:sizes(code, label), colour:colours(name, hex_code)`,
      )
      .order('stock_quantity', { ascending: true }),
    supabase
      .from('inventory_movements')
      .select(`*, variant:product_variants(sku, product:products(title)), actor:admin_profiles(email)`)
      .order('created_at', { ascending: false })
      .limit(40),
    supabase.from('inventory_settings').select('*').eq('singleton_key', 'default').maybeSingle(),
  ]);

  if (variantsRes.error) throw variantsRes.error;
  if (movementsRes.error) throw movementsRes.error;
  if (settingsRes.error) throw settingsRes.error;

  return {
    variants: variantsRes.data || [],
    movements: movementsRes.data || [],
    settings: settingsRes.data,
  };
}

export async function adjustVariantStock({ variantId, delta, reason, notes }) {
  const supabase = requireSupabase();
  const { data, error } = await supabase.rpc('adjust_variant_stock', {
    p_variant_id: variantId,
    p_delta: Number(delta),
    p_reason: reason,
    p_notes: notes,
  });
  if (error) throw error;
  return data?.[0] || null;
}
