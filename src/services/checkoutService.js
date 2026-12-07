import { formatDateTime, formatInr } from '../lib/format';
import {
  createLocalFallbackOrder,
  deleteLocalAddress,
  getLocalAddresses,
  getLocalOrderById,
  getLocalOrdersForOwner,
  isSchemaOrDemoFallbackError,
  recordLocalPaymentFailure,
  requestLocalOrderCancel,
  saveLocalAddress,
  setDefaultLocalAddress,
  submitLocalReturnRequest,
} from '../lib/localCheckoutBridge';
import { isSupabaseConfigured, requireSupabase, supabase } from '../lib/supabase';
import { normalizeIndianMobile, validateDeliveryAddress, validateMobileNumber } from '../lib/validators';

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export function isUuid(value) {
  return UUID_RE.test(String(value || '').trim());
}

export function generateIdempotencyKey() {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `os-ord-${crypto.randomUUID()}`;
  }
  return `os-ord-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

export const PAYMENT_METHOD_OPTIONS = [
  {
    id: 'upi',
    label: 'Razorpay',
    description: 'Pay securely via UPI, Credit/Debit Cards, Netbanking, or Wallets.',
    badge: 'UPI • CARDS • NETBANKING',
    requiresGateway: true,
    disabled: false,
  },
  {
    id: 'cod',
    label: 'Cash on Delivery (COD)',
    description: 'Pay with cash or UPI when your order arrives.',
    badge: 'PAY AT DOORSTEP',
    requiresGateway: false,
    disabled: false,
  },
  {
    id: 'stripe',
    label: 'Stripe',
    description: 'International cards & Apple Pay (not enabled in this region yet).',
    badge: 'COMING SOON',
    requiresGateway: true,
    disabled: true,
  },
];

export const ORDER_TRACKING_STEPS = [
  { key: 'pending', label: 'Order Placed', subtitle: 'Order received by OUTFIT SENSE' },
  { key: 'confirmed', label: 'Confirmed', subtitle: 'Order verified & stock reserved' },
  { key: 'packing', label: 'Packed', subtitle: 'Quality checked & packed in Udupi atelier' },
  { key: 'dispatched', label: 'Shipped', subtitle: 'Handed over to courier partner' },
  { key: 'out_for_delivery', label: 'Out for Delivery', subtitle: 'Courier is arriving at your address' },
  { key: 'delivered', label: 'Delivered', subtitle: 'Delivered successfully' },
];

export function mapOrderStatusStepIndex(orderStatus) {
  switch (orderStatus) {
    case 'pending':
      return 0;
    case 'confirmed':
      return 1;
    case 'packing':
      return 2;
    case 'dispatched':
      return 3;
    case 'out_for_delivery':
      return 4;
    case 'delivered':
    case 'return_requested':
    case 'returned':
      return 5;
    default:
      return 0;
  }
}

export function buildLocalQuoteFallback({
  items = [],
  couponRecord = null,
  pinCode = '',
  shippingCfg = null,
}) {
  let subtotal = 0;
  let productDiscount = 0;

  for (const item of items) {
    const qty = Math.max(1, Number(item.quantity || 1));
    const unitSell = Number(item.unitPrice || item.sellingPrice || 0);
    const unitMrp = Math.max(unitSell, Number(item.mrp || unitSell));
    subtotal += unitMrp * qty;
    if (unitMrp > unitSell) {
      productDiscount += (unitMrp - unitSell) * qty;
    }
  }

  const netBeforeCoupon = Math.max(0, subtotal - productDiscount);
  let couponDiscount = 0;
  let appliedCoupon = null;

  if (couponRecord && couponRecord.is_active) {
    const minOrder = Number(couponRecord.min_order_amount || 0);
    if (netBeforeCoupon >= minOrder) {
      if (couponRecord.discount_type === 'percentage') {
        couponDiscount = Math.round(((netBeforeCoupon * Number(couponRecord.discount_value || 0)) / 100) * 100) / 100;
      } else {
        couponDiscount = Number(couponRecord.discount_value || 0);
      }
      if (couponRecord.max_discount_amount != null) {
        couponDiscount = Math.min(couponDiscount, Number(couponRecord.max_discount_amount));
      }
      couponDiscount = Math.min(netBeforeCoupon, Math.max(0, couponDiscount));
      appliedCoupon = couponRecord.code;
    }
  }

  const afterCoupon = Math.max(0, netBeforeCoupon - couponDiscount);
  let shippingFee = 0;
  if (shippingCfg && shippingCfg.is_configured) {
    const freeThreshold = shippingCfg.free_shipping_threshold != null ? Number(shippingCfg.free_shipping_threshold) : null;
    if (freeThreshold != null && afterCoupon >= freeThreshold) {
      shippingFee = 0;
    } else {
      shippingFee = Number(shippingCfg.standard_shipping_charge ?? shippingCfg.flat_shipping_fee ?? 0);
    }
  } else {
    shippingFee = afterCoupon >= 2999 || afterCoupon === 0 ? 0 : 99;
  }

  const totalAmount = Math.max(0, afterCoupon + shippingFee);
  const validPin = !pinCode || /^[1-9]\d{5}$/.test(String(pinCode).trim());
  const codEligible = validPin && totalAmount <= 25000;

  return {
    subtotal,
    productDiscount,
    couponDiscount,
    shippingFee,
    totalAmount,
    appliedCoupon,
    codEligible,
  };
}

// ============================================================================
// CUSTOMER AUTH & PROFILE
// ============================================================================
export async function getCustomerSession() {
  if (!isSupabaseConfigured || !supabase) {
    return { user: null, customer: null };
  }
  const { data: sessionRes } = await supabase.auth.getSession();
  const user = sessionRes?.session?.user || null;
  if (!user) return { user: null, customer: null };

  const { data: customer } = await supabase
    .from('customers')
    .select('*')
    .eq('auth_user_id', user.id)
    .maybeSingle();

  if (customer) {
    return { user, customer };
  }

  try {
    const { data: ensured } = await supabase.rpc('ensure_customer_profile', {
      p_full_name: user.user_metadata?.full_name || user.user_metadata?.name || null,
      p_phone: user.user_metadata?.phone || null,
    });
    return { user, customer: ensured || null };
  } catch {
    return { user, customer: null };
  }
}

export async function signInWithGoogle(redirectPath = '/account/orders') {
  const client = requireSupabase();
  const safePath = String(redirectPath || '/account/orders').startsWith('/')
    ? redirectPath
    : '/account/orders';
  const redirectTo =
    typeof window !== 'undefined' ? `${window.location.origin}${safePath}` : undefined;

  // Pre-check Supabase Auth provider settings so disabled OAuth stays in-app instead of raw JSON 400
  const baseUrl = client?.supabaseUrl || import.meta.env.VITE_SUPABASE_URL?.trim();
  const apiKey =
    client?.supabaseKey ||
    import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY?.trim() ||
    import.meta.env.VITE_SUPABASE_ANON_KEY?.trim();

  if (baseUrl && apiKey && typeof fetch === 'function') {
    try {
      const res = await fetch(`${baseUrl}/auth/v1/settings`, {
        headers: { apikey: apiKey },
      });
      if (res.ok) {
        const settings = await res.json();
        if (settings?.external && settings.external.google === false) {
          throw new Error(
            'Google Sign-In is not enabled in Supabase yet. Please use Email / Password or Guest Checkout, or enable Authentication → Providers → Google in Supabase Dashboard.',
          );
        }
      }
    } catch (checkErr) {
      if (/Google Sign-In is not enabled/i.test(checkErr?.message || '')) {
        throw checkErr;
      }
      // Ignore transient settings check failure and proceed with OAuth
    }
  }

  const { data, error } = await client.auth.signInWithOAuth({
    provider: 'google',
    options: {
      redirectTo,
      queryParams: {
        access_type: 'offline',
        prompt: 'select_account',
      },
    },
  });

  if (error) {
    if (/provider is not enabled|unsupported provider/i.test(error.message || '')) {
      throw new Error(
        'Google Sign-In is not enabled in Supabase yet. Enable Google under Supabase Dashboard → Authentication → Providers → Google.',
      );
    }
    throw error;
  }

  return data;
}

export async function signInCustomer({ email, password }) {
  const client = requireSupabase();
  const { data, error } = await client.auth.signInWithPassword({
    email: String(email || '').trim(),
    password,
  });
  if (error) throw error;

  let customer = null;
  try {
    const { data: ensured } = await client.rpc('ensure_customer_profile', {
      p_full_name: data.user?.user_metadata?.full_name || null,
      p_phone: data.user?.user_metadata?.phone || null,
    });
    customer = ensured || null;
  } catch {
    // Allow login even if checkout migration hasn't run yet
  }
  return { user: data.user, customer };
}

export async function registerCustomer({ fullName, email, phone, password }) {
  const client = requireSupabase();
  const trimmedName = String(fullName || '').trim();
  if (trimmedName.length < 2) {
    throw new Error('Full name must be at least 2 characters.');
  }
  const phoneErr = validateMobileNumber(phone);
  if (phoneErr) {
    throw new Error(phoneErr);
  }
  if (!password || password.length < 6) {
    throw new Error('Password must be at least 6 characters.');
  }

  const normalizedPhone = normalizeIndianMobile(phone);
  const { data, error } = await client.auth.signUp({
    email: String(email || '').trim(),
    password,
    options: {
      data: {
        full_name: trimmedName,
        phone: normalizedPhone,
      },
    },
  });
  if (error) {
    if (/rate limit/i.test(error.message || '')) {
      throw new Error(
        'Email rate limit exceeded (Supabase default SMTP allows 2 confirmation emails/hour). You can use Guest Checkout right now, sign in with an existing account, or turn off "Confirm email" in Supabase Dashboard → Authentication → Providers → Email.',
      );
    }
    throw error;
  }

  if (!data.session) {
    return {
      user: data.user,
      customer: null,
      needsEmailConfirmation: true,
    };
  }

  let customer = null;
  try {
    const { data: ensured } = await client.rpc('ensure_customer_profile', {
      p_full_name: trimmedName,
      p_phone: normalizedPhone,
    });
    customer = ensured || null;
  } catch {
    // Migration may not be run yet
  }

  return {
    user: data.user,
    customer,
    needsEmailConfirmation: false,
  };
}

export async function signOutCustomer() {
  if (!supabase) return;
  await supabase.auth.signOut();
}

export async function sendCustomerPasswordReset(email) {
  const client = requireSupabase();
  const cleanEmail = String(email || '').trim();
  if (!cleanEmail) {
    throw new Error('Please enter your email address.');
  }
  const redirectTo =
    typeof window !== 'undefined'
      ? `${window.location.origin}/account/reset-password`
      : undefined;
  const { error } = await client.auth.resetPasswordForEmail(cleanEmail, {
    redirectTo,
  });
  if (error) {
    if (/rate limit/i.test(error.message || '')) {
      throw new Error(
        'Email rate limit exceeded (2 emails/hour on default Supabase SMTP). Wait a little while or configure custom SMTP in Supabase Auth.',
      );
    }
    throw error;
  }
}

export async function updateCustomerPassword(newPassword) {
  const client = requireSupabase();
  if (!newPassword || newPassword.length < 6) {
    throw new Error('New password must be at least 6 characters.');
  }
  const { error } = await client.auth.updateUser({ password: newPassword });
  if (error) throw error;
}

async function ensureAuthenticatedCustomerId() {
  const client = requireSupabase();
  const { data: sessionRes } = await client.auth.getSession();
  const user = sessionRes?.session?.user;
  if (!user) {
    throw new Error('Please sign in to your OUTFIT SENSE account to continue.');
  }
  const { data: ensured, error } = await client.rpc('ensure_customer_profile', {
    p_full_name: user.user_metadata?.full_name || null,
    p_phone: user.user_metadata?.phone || null,
  });
  if (error || !ensured?.id) {
    throw new Error(
      error?.message || 'Customer profile could not be initialized. Ensure checkout_system_migration.sql is applied.',
    );
  }
  return ensured.id;
}

// ============================================================================
// CART SYNCHRONIZATION (SUPABASE `carts` & `cart_items`)
// ============================================================================
async function getOrCreateCustomerCartId() {
  const client = requireSupabase();
  const customerId = await ensureAuthenticatedCustomerId();
  const { data: existing } = await client
    .from('carts')
    .select('id')
    .eq('customer_id', customerId)
    .maybeSingle();

  if (existing?.id) return existing.id;

  const { data: created, error } = await client
    .from('carts')
    .insert({ customer_id: customerId })
    .select('id')
    .single();
  if (error) throw error;
  return created.id;
}

export async function fetchSupabaseCart() {
  if (!isSupabaseConfigured || !supabase) return null;
  const { data: sessionRes } = await supabase.auth.getSession();
  if (!sessionRes?.session?.user) return null;

  try {
    const customerId = await ensureAuthenticatedCustomerId();
    const { data: cartRow } = await supabase
      .from('carts')
      .select('id')
      .eq('customer_id', customerId)
      .maybeSingle();
    if (!cartRow?.id) return { bagItems: [], savedForLaterItems: [] };

    const { data: rows, error } = await supabase
      .from('cart_items')
      .select(
        `
        id,
        product_id,
        variant_id,
        size_code,
        colour_name,
        quantity,
        saved_for_later,
        product:products(
          id,
          title,
          slug,
          mrp,
          selling_price,
          discount_price,
          images:product_images(public_url, is_primary, display_order)
        ),
        variant:product_variants(
          id,
          mrp,
          selling_price,
          discount_price,
          stock_quantity,
          size:sizes(code),
          colour:colours(name)
        )
      `,
      )
      .eq('cart_id', cartRow.id)
      .order('created_at', { ascending: true });

    if (error) return null;

    const mapRow = (r) => {
      const prod = r.product || {};
      const imgs = [...(prod.images || [])].sort(
        (a, b) => Number(b.is_primary) - Number(a.is_primary) || (a.display_order || 0) - (b.display_order || 0),
      );
      const unitPrice = Number(
        r.variant?.discount_price ||
          r.variant?.selling_price ||
          prod.discount_price ||
          prod.selling_price ||
          0,
      );
      const mrp = Number(r.variant?.mrp || prod.mrp || unitPrice);
      return {
        productId: r.product_id,
        variantId: r.variant_id || null,
        slug: prod.slug || r.product_id,
        title: prod.title || 'OUTFIT SENSE Garment',
        sizeCode: r.size_code,
        colourName: r.colour_name || r.variant?.colour?.name || '',
        unitPrice,
        mrp,
        imageUrl: imgs[0]?.public_url || '',
        quantity: Number(r.quantity || 1),
        stockQuantity: r.variant?.stock_quantity ?? null,
      };
    };

    const bagItems = (rows || []).filter((r) => !r.saved_for_later).map(mapRow);
    const savedForLaterItems = (rows || []).filter((r) => r.saved_for_later).map(mapRow);
    return { bagItems, savedForLaterItems };
  } catch {
    return null;
  }
}

export async function syncLocalCartToSupabase({ bagItems = [], savedForLaterItems = [] }) {
  if (!isSupabaseConfigured || !supabase) return null;
  const { data: sessionRes } = await supabase.auth.getSession();
  if (!sessionRes?.session?.user) return null;

  try {
    const cartId = await getOrCreateCustomerCartId();
    const toRows = [
      ...bagItems.map((i) => ({ ...i, saved_for_later: false })),
      ...savedForLaterItems.map((i) => ({ ...i, saved_for_later: true })),
    ].filter((i) => isUuid(i.productId));

    if (toRows.length > 0) {
      const payload = toRows.map((i) => ({
        cart_id: cartId,
        product_id: i.productId,
        variant_id: isUuid(i.variantId) ? i.variantId : null,
        size_code: i.sizeCode || 'Standard',
        colour_name: i.colourName || '',
        quantity: Math.max(1, Number(i.quantity || 1)),
        saved_for_later: Boolean(i.saved_for_later),
      }));

      await supabase.from('cart_items').upsert(payload, {
        onConflict: 'cart_id,product_id,size_code,colour_name',
      });
    }

    return fetchSupabaseCart();
  } catch {
    return null;
  }
}

export async function upsertSupabaseCartItem(item, savedForLater = false) {
  if (!isSupabaseConfigured || !supabase || !isUuid(item?.productId)) return;
  const { data: sessionRes } = await supabase.auth.getSession();
  if (!sessionRes?.session?.user) return;

  try {
    const cartId = await getOrCreateCustomerCartId();
    await supabase.from('cart_items').upsert(
      {
        cart_id: cartId,
        product_id: item.productId,
        variant_id: isUuid(item.variantId) ? item.variantId : null,
        size_code: item.sizeCode || 'Standard',
        colour_name: item.colourName || '',
        quantity: Math.max(1, Number(item.quantity || 1)),
        saved_for_later: Boolean(savedForLater),
      },
      { onConflict: 'cart_id,product_id,size_code,colour_name' },
    );
  } catch {
    // Non-blocking sync when migration isn't applied
  }
}

export async function removeSupabaseCartItem(productId, sizeCode, colourName = '') {
  if (!isSupabaseConfigured || !supabase || !isUuid(productId)) return;
  const { data: sessionRes } = await supabase.auth.getSession();
  if (!sessionRes?.session?.user) return;

  try {
    const cartId = await getOrCreateCustomerCartId();
    await supabase
      .from('cart_items')
      .delete()
      .eq('cart_id', cartId)
      .eq('product_id', productId)
      .eq('size_code', sizeCode || 'Standard')
      .eq('colour_name', colourName || '');
  } catch {
    // Ignore sync errors
  }
}

// ============================================================================
// SERVER QUOTE & COUPONS
// ============================================================================
export async function fetchActiveCoupons() {
  if (!isSupabaseConfigured || !supabase) return [];
  try {
    const { data, error } = await supabase
      .from('coupons')
      .select('id, code, discount_type, discount_value, min_order_amount, max_discount_amount, expires_at')
      .eq('is_active', true)
      .order('discount_value', { ascending: false });
    if (error) return [];
    const now = Date.now();
    return (data || []).filter((c) => !c.expires_at || new Date(c.expires_at).getTime() > now);
  } catch {
    return [];
  }
}

export async function calculateCheckoutQuote({ items = [], couponCode = '', pinCode = '' }) {
  if (items.length === 0) {
    return {
      subtotal: 0,
      productDiscount: 0,
      couponDiscount: 0,
      shippingFee: 0,
      totalAmount: 0,
      appliedCoupon: null,
      codEligible: true,
      couponError: null,
    };
  }

  const allUuids = items.every((item) => isUuid(item.productId));
  const cleanedCoupon = String(couponCode || '').trim().toUpperCase();

  if (isSupabaseConfigured && supabase && allUuids) {
    try {
      const rpcItems = items.map((item) => ({
        product_id: item.productId,
        variant_id: isUuid(item.variantId) ? item.variantId : null,
        quantity: Math.max(1, Number(item.quantity || 1)),
      }));
      const { data, error } = await supabase.rpc('calculate_checkout_quote', {
        p_items: rpcItems,
        p_coupon_code: cleanedCoupon || null,
        p_pin_code: pinCode ? String(pinCode).trim() : null,
      });

      if (!error && Array.isArray(data) && data[0]) {
        const row = data[0];
        return {
          subtotal: Number(row.subtotal || 0),
          productDiscount: Number(row.product_discount || 0),
          couponDiscount: Number(row.coupon_discount || 0),
          shippingFee: Number(row.shipping_fee || 0),
          totalAmount: Number(row.total_amount || 0),
          appliedCoupon: row.applied_coupon || null,
          codEligible: Boolean(row.cod_eligible),
          couponError:
            cleanedCoupon && !row.applied_coupon
              ? `Coupon "${cleanedCoupon}" is invalid, expired, or below the minimum order amount.`
              : null,
        };
      }
    } catch {
      // Fall back cleanly if migration RPC is not installed yet
    }
  }

  let couponRecord = null;
  let shippingCfg = null;
  if (isSupabaseConfigured && supabase && (allUuids || cleanedCoupon)) {
    try {
      if (cleanedCoupon) {
        const { data: coup } = await supabase
          .from('coupons')
          .select('*')
          .eq('code', cleanedCoupon)
          .eq('is_active', true)
          .maybeSingle();
        couponRecord = coup || null;
      }
      if (allUuids) {
        const { data: ship } = await supabase
          .from('shipping_settings')
          .select('*')
          .eq('singleton_key', 'default')
          .maybeSingle();
        shippingCfg = ship || null;
      }
    } catch {
      // Fall back cleanly if offline or schema unavailable
    }
  }

  const fallback = buildLocalQuoteFallback({
    items,
    couponRecord,
    pinCode,
    shippingCfg,
  });

  return {
    ...fallback,
    couponError:
      cleanedCoupon && !fallback.appliedCoupon
        ? `Coupon "${cleanedCoupon}" is not valid for this order.`
        : null,
  };
}

// ============================================================================
// DELIVERY ADDRESSES (`customer_addresses` with seamless local fallback)
// ============================================================================
async function getCurrentOwnerContext() {
  if (!isSupabaseConfigured || !supabase) {
    return { ownerKey: 'guest', email: 'customer@outfitsense.in', name: '' };
  }
  try {
    const { data } = await supabase.auth.getSession();
    const user = data?.session?.user;
    return {
      ownerKey: user?.id || 'guest',
      email: user?.email || 'customer@outfitsense.in',
      name: user?.user_metadata?.full_name || '',
    };
  } catch {
    return { ownerKey: 'guest', email: 'customer@outfitsense.in', name: '' };
  }
}

export async function fetchCustomerAddresses() {
  const { ownerKey } = await getCurrentOwnerContext();
  if (!isSupabaseConfigured || !supabase || ownerKey === 'guest') {
    return getLocalAddresses(ownerKey);
  }
  try {
    const client = requireSupabase();
    const customerId = await ensureAuthenticatedCustomerId();
    const { data, error } = await client
      .from('customer_addresses')
      .select('*')
      .eq('customer_id', customerId)
      .order('is_default', { ascending: false })
      .order('created_at', { ascending: false });
    if (error) throw error;
    let remote = data || [];

    // Migrate stale local-addr-* entries (from guest/pre-migration) into Supabase automatically
    const staleLocals = [
      ...getLocalAddresses(ownerKey),
      ...getLocalAddresses('guest'),
    ].filter((a) => String(a.id || '').startsWith('local-addr-'));

    for (const localAddr of staleLocals) {
      const alreadyExists = remote.some(
        (r) => r.line1 === localAddr.line1 && r.pin_code === localAddr.pin_code,
      );
      if (!alreadyExists) {
        try {
          const { data: inserted } = await client
            .from('customer_addresses')
            .insert({
              customer_id: customerId,
              recipient_name: localAddr.recipient_name,
              phone: localAddr.phone,
              line1: localAddr.line1,
              line2: localAddr.line2 || '',
              landmark: localAddr.landmark || null,
              city: localAddr.city,
              state: localAddr.state,
              pin_code: localAddr.pin_code,
              address_type: localAddr.address_type === 'work' ? 'work' : 'home',
              country: 'India',
              is_default: remote.length === 0,
            })
            .select('*')
            .single();
          if (inserted) remote = [inserted, ...remote];
        } catch {
          // Ignore invalid local address record
        }
      }
      deleteLocalAddress(localAddr.owner_key || ownerKey, localAddr.id);
    }

    return remote;
  } catch (err) {
    if (isSchemaOrDemoFallbackError(err)) {
      return getLocalAddresses(ownerKey);
    }
    throw err;
  }
}

export async function saveCustomerAddress(address) {
  const validationErr = validateDeliveryAddress(address);
  if (validationErr) {
    throw new Error(validationErr);
  }

  const { ownerKey } = await getCurrentOwnerContext();
  if (!isSupabaseConfigured || !supabase || ownerKey === 'guest') {
    return saveLocalAddress(ownerKey, address);
  }

  try {
    const client = requireSupabase();
    const customerId = await ensureAuthenticatedCustomerId();
    const makeDefault = Boolean(address.isDefault ?? address.is_default);

    if (makeDefault) {
      await client
        .from('customer_addresses')
        .update({ is_default: false })
        .eq('customer_id', customerId);
    }

    const payload = {
      customer_id: customerId,
      recipient_name: String(address.fullName ?? address.recipient_name).trim(),
      phone: normalizeIndianMobile(address.mobile ?? address.phone),
      line1: String(address.houseNo ?? address.line1).trim(),
      line2: String(address.street ?? address.line2).trim(),
      landmark: String(address.landmark || '').trim() || null,
      city: String(address.city).trim(),
      state: String(address.state).trim(),
      pin_code: String(address.pinCode ?? address.pin_code).trim(),
      address_type: (address.addressType ?? address.address_type ?? 'home').toLowerCase() === 'work' ? 'work' : 'home',
      country: 'India',
      is_default: makeDefault,
    };

    if (address.id && !String(address.id).startsWith('local-addr-')) {
      const { data, error } = await client
        .from('customer_addresses')
        .update(payload)
        .eq('id', address.id)
        .eq('customer_id', customerId)
        .select('*')
        .single();
      if (error) throw error;
      return data;
    }

    const { data, error } = await client
      .from('customer_addresses')
      .insert(payload)
      .select('*')
      .single();
    if (error) throw error;
    return data;
  } catch (err) {
    if (isSchemaOrDemoFallbackError(err)) {
      return saveLocalAddress(ownerKey, address);
    }
    throw err;
  }
}

export async function deleteCustomerAddress(addressId) {
  const { ownerKey } = await getCurrentOwnerContext();
  if (!isSupabaseConfigured || !supabase || String(addressId || '').startsWith('local-addr-')) {
    deleteLocalAddress(ownerKey, addressId);
    return;
  }
  try {
    const client = requireSupabase();
    const customerId = await ensureAuthenticatedCustomerId();
    const { error } = await client
      .from('customer_addresses')
      .delete()
      .eq('id', addressId)
      .eq('customer_id', customerId);
    if (error) throw error;
  } catch (err) {
    if (isSchemaOrDemoFallbackError(err)) {
      deleteLocalAddress(ownerKey, addressId);
      return;
    }
    throw err;
  }
}

export async function setDefaultCustomerAddress(addressId) {
  const { ownerKey } = await getCurrentOwnerContext();
  if (!isSupabaseConfigured || !supabase || String(addressId || '').startsWith('local-addr-')) {
    return setDefaultLocalAddress(ownerKey, addressId);
  }
  try {
    const client = requireSupabase();
    const customerId = await ensureAuthenticatedCustomerId();
    await client
      .from('customer_addresses')
      .update({ is_default: false })
      .eq('customer_id', customerId);

    const { data, error } = await client
      .from('customer_addresses')
      .update({ is_default: true })
      .eq('id', addressId)
      .eq('customer_id', customerId)
      .select('*')
      .single();
    if (error) throw error;
    return data;
  } catch (err) {
    if (isSchemaOrDemoFallbackError(err)) {
      return setDefaultLocalAddress(ownerKey, addressId);
    }
    throw err;
  }
}

// ============================================================================
// ORDER PLACEMENT & RAZORPAY GATEWAY VERIFICATION
// ============================================================================
async function resolveLiveCheckoutItems(client, items) {
  if (!client || items.every((item) => isUuid(item.productId) && isUuid(item.variantId))) {
    return items;
  }
  try {
    const { data: liveProducts, error } = await client
      .from('products')
      .select('id, slug, sku, title, product_variants(id, sku, status, size:sizes(code))')
      .eq('status', 'active');
    if (error || !Array.isArray(liveProducts) || liveProducts.length === 0) {
      return items;
    }

    return items.map((item) => {
      if (isUuid(item.productId) && isUuid(item.variantId)) return item;
      const cleanTitle = String(item.title || '').replace(' [AI Demo]', '').trim().toLowerCase();
      const matchedProd = liveProducts.find(
        (p) =>
          (item.slug && p.slug === item.slug) ||
          (item.sku && String(p.sku || '').toUpperCase() === String(item.sku).toUpperCase()) ||
          String(p.title || '').replace(' [AI Demo]', '').trim().toLowerCase() === cleanTitle,
      );
      if (!matchedProd) return item;

      const variants = (matchedProd.product_variants || []).filter((v) => v.status === 'active');
      const matchedVariant =
        variants.find(
          (v) =>
            String(v.size?.code || '').toUpperCase() ===
            String(item.sizeCode || '').toUpperCase(),
        ) || variants[0];

      return {
        ...item,
        productId: matchedProd.id,
        variantId: matchedVariant?.id || item.variantId,
      };
    });
  } catch {
    return items;
  }
}

export async function placeCustomerOrder({
  items,
  addressId,
  address = null,
  paymentMethod,
  couponCode = '',
  idempotencyKey,
  clearCart = true,
}) {
  if (!Array.isArray(items) || items.length === 0) {
    throw new Error('Your checkout bag is empty.');
  }
  if (!addressId) {
    throw new Error('Please select or add a delivery address.');
  }

  const { ownerKey, email } = await getCurrentOwnerContext();
  let resolvedItems = items;
  if (ownerKey !== 'guest' && isSupabaseConfigured && supabase) {
    resolvedItems = await resolveLiveCheckoutItems(supabase, items);
  }

  const allUuids = resolvedItems.every((item) => isUuid(item.productId));
  const useLocalDirectly =
    !isSupabaseConfigured ||
    !supabase ||
    ownerKey === 'guest' ||
    !allUuids ||
    String(addressId).startsWith('local-addr-');

  const resolveSelectedAddress = async () => {
    if (address) return address;
    const list = await fetchCustomerAddresses();
    return list.find((a) => a.id === addressId) || null;
  };

  if (useLocalDirectly) {
    const addr = await resolveSelectedAddress();
    const quote = await calculateCheckoutQuote({
      items: resolvedItems,
      couponCode,
      pinCode: addr?.pin_code || '',
    });
    if (paymentMethod === 'cod' && !quote.codEligible) {
      throw new Error('Cash on Delivery is unavailable for orders over ₹25,000 or invalid PIN code');
    }
    const localReason = !isSupabaseConfigured || !supabase
      ? 'Supabase env not configured'
      : ownerKey === 'guest'
        ? 'Guest Checkout session (not signed in)'
        : !allUuids
          ? `Non-UUID item(s): ${resolvedItems.filter((i) => !isUuid(i.productId)).map((i) => `${i.title} [${i.productId}]`).join(', ')}`
          : `Local address selected (${addressId})`;
    const localOrder = createLocalFallbackOrder({
      ownerKey,
      customerEmail: email,
      items: resolvedItems,
      address: addr,
      paymentMethod,
      quote,
      idempotencyKey: idempotencyKey || generateIdempotencyKey(),
    });
    localOrder._fallbackReason = localReason;
    return localOrder;
  }

  try {
    const client = requireSupabase();
    const rpcItems = resolvedItems.map((item) => ({
      product_id: item.productId,
      variant_id: isUuid(item.variantId) ? item.variantId : null,
      quantity: Math.max(1, Number(item.quantity || 1)),
      variant_label: [item.sizeCode, item.colourName].filter(Boolean).join(' • ') || 'Standard',
    }));

    const { data, error } = await client.rpc('create_customer_order', {
      p_items: rpcItems,
      p_address_id: addressId,
      p_payment_method: paymentMethod,
      p_coupon_code: couponCode ? String(couponCode).trim().toUpperCase() : null,
      p_idempotency_key: idempotencyKey || generateIdempotencyKey(),
      p_clear_cart: Boolean(clearCart),
    });

    if (error) throw error;
    return data;
  } catch (err) {
    if (isSchemaOrDemoFallbackError(err)) {
      const addr = await resolveSelectedAddress();
      const quote = await calculateCheckoutQuote({
        items: resolvedItems,
        couponCode,
        pinCode: addr?.pin_code || '',
      });
      if (paymentMethod === 'cod' && !quote.codEligible) {
        throw new Error('Cash on Delivery is unavailable for orders over ₹25,000 or invalid PIN code');
      }
      const localOrder = createLocalFallbackOrder({
        ownerKey,
        customerEmail: email,
        items: resolvedItems,
        address: addr,
        paymentMethod,
        quote,
        idempotencyKey: idempotencyKey || generateIdempotencyKey(),
      });
      localOrder._fallbackReason = `Supabase RPC fallback (${err?.code || 'ERR'}): ${err?.message || 'unknown error'}`;
      return localOrder;
    }
    throw new Error(err.message || 'Unable to place order. Please review stock & address details.');
  }
}

async function extractEdgeFunctionError(error, fallbackMessage) {
  try {
    if (error?.context && typeof error.context.json === 'function') {
      const parsed = await error.context.json();
      if (parsed?.error) return parsed.error;
    }
  } catch {
    // Ignore JSON parse error from edge response
  }
  return error?.message || fallbackMessage;
}

export async function createRazorpayGatewayOrder(orderId) {
  const client = requireSupabase();
  const { data, error } = await client.functions.invoke('razorpay-checkout', {
    body: { action: 'create_order', order_id: orderId },
  });
  if (error) {
    const detailed = await extractEdgeFunctionError(
      error,
      'Payment gateway service unavailable. Deploy the razorpay-checkout Supabase Edge Function and configure RAZORPAY_KEY_ID / RAZORPAY_KEY_SECRET.',
    );
    throw new Error(detailed);
  }
  if (data?.error) {
    throw new Error(data.error);
  }
  return data;
}

export async function verifyRazorpayGatewayPayment({
  orderId,
  razorpayOrderId,
  razorpayPaymentId,
  razorpaySignature,
}) {
  const client = requireSupabase();
  const { data, error } = await client.functions.invoke('razorpay-checkout', {
    body: {
      action: 'verify_payment',
      order_id: orderId,
      razorpay_order_id: razorpayOrderId,
      razorpay_payment_id: razorpayPaymentId,
      razorpay_signature: razorpaySignature,
    },
  });
  if (error) {
    const detailed = await extractEdgeFunctionError(error, 'Payment verification failed on server.');
    throw new Error(detailed);
  }
  if (data?.error) {
    throw new Error(data.error);
  }
  return data;
}

export async function recordRazorpayPaymentFailure({
  orderId,
  status = 'failed',
  reason = '',
  razorpayPaymentId = null,
}) {
  if (!orderId) return null;
  if (String(orderId).startsWith('local-ord-')) {
    return recordLocalPaymentFailure({ orderId, status, reason });
  }
  try {
    const client = requireSupabase();
    const { data, error } = await client.functions.invoke('razorpay-checkout', {
      body: {
        action: 'record_failure',
        order_id: orderId,
        status,
        reason,
        razorpay_payment_id: razorpayPaymentId,
      },
    });
    if (error) return null;
    return data;
  } catch {
    return null;
  }
}

export function loadRazorpayCheckoutScript() {
  if (typeof window === 'undefined') {
    return Promise.reject(new Error('Razorpay checkout requires a browser environment.'));
  }
  if (window.Razorpay) {
    return Promise.resolve(window.Razorpay);
  }
  return new Promise((resolve, reject) => {
    const existing = document.querySelector('script[src="https://checkout.razorpay.com/v1/checkout.js"]');
    if (existing) {
      existing.addEventListener('load', () => resolve(window.Razorpay));
      existing.addEventListener('error', () => reject(new Error('Failed to load Razorpay Checkout SDK.')));
      return;
    }
    const script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.async = true;
    script.onload = () => {
      if (window.Razorpay) resolve(window.Razorpay);
      else reject(new Error('Razorpay SDK loaded without initializing window.Razorpay.'));
    };
    script.onerror = () => reject(new Error('Unable to load Razorpay Checkout SDK. Check network connection.'));
    document.body.appendChild(script);
  });
}

// ============================================================================
// MY ORDERS, TRACKING, CANCEL, RETURN/REPLACE & INVOICE
// ============================================================================
export async function fetchMyOrders() {
  const { ownerKey } = await getCurrentOwnerContext();
  const localOrders = getLocalOrdersForOwner(ownerKey);

  if (ownerKey === 'guest' || !isSupabaseConfigured || !supabase) {
    return localOrders;
  }

  try {
    const client = requireSupabase();
    const customerId = await ensureAuthenticatedCustomerId();
    const { data, error } = await client
      .from('orders')
      .select(
        `
      *,
      items:order_items(*),
      payments(*),
      refunds(*),
      status_history:order_status_history(*),
      return_requests(*)
    `,
      )
      .eq('customer_id', customerId)
      .order('placed_at', { ascending: false });
    if (error) throw error;
    return [...localOrders, ...(data || [])].sort(
      (a, b) => new Date(b.placed_at) - new Date(a.placed_at),
    );
  } catch (err) {
    if (isSchemaOrDemoFallbackError(err)) {
      return localOrders;
    }
    throw err;
  }
}

export async function fetchMyOrderDetail(orderId) {
  if (String(orderId || '').startsWith('local-ord-')) {
    const local = getLocalOrderById(orderId);
    if (!local) throw new Error('Order not found');
    return local;
  }

  try {
    const client = requireSupabase();
    const customerId = await ensureAuthenticatedCustomerId();
    const { data, error } = await client
      .from('orders')
      .select(
        `
      *,
      items:order_items(*),
      payments(*),
      refunds(*),
      status_history:order_status_history(*),
      return_requests(*)
    `,
      )
      .eq('id', orderId)
      .eq('customer_id', customerId)
      .single();
    if (error) throw error;
    return data;
  } catch (err) {
    const local = getLocalOrderById(orderId);
    if (local && isSchemaOrDemoFallbackError(err)) return local;
    throw err;
  }
}

export async function requestCustomerOrderCancel({ orderId, reason }) {
  if (String(orderId || '').startsWith('local-ord-')) {
    return requestLocalOrderCancel({ orderId, reason });
  }
  const client = requireSupabase();
  const { data, error } = await client.rpc('request_customer_order_cancel', {
    p_order_id: orderId,
    p_reason: String(reason || '').trim() || 'Changed mind before dispatch',
  });
  if (error) throw new Error(error.message || 'Unable to submit cancellation request.');
  return data;
}

export async function submitCustomerReturnRequest({ orderId, requestType, reason, notes = '' }) {
  if (String(orderId || '').startsWith('local-ord-')) {
    return submitLocalReturnRequest({ orderId, requestType, reason, notes });
  }
  const client = requireSupabase();
  const { data, error } = await client.rpc('submit_customer_return_request', {
    p_order_id: orderId,
    p_request_type: requestType,
    p_reason: String(reason || '').trim(),
    p_notes: String(notes || '').trim() || null,
  });
  if (error) throw new Error(error.message || 'Unable to submit return/replacement request.');
  return data;
}

export function buildOrderInvoiceHtml(order) {
  const addr = order?.shipping_address_snapshot || {};
  const items = order?.items || order?.order_items || [];
  const rowsHtml = items
    .map(
      (item, idx) => `
      <tr>
        <td style="padding:10px;border-bottom:1px solid #E6DDD0;">${idx + 1}</td>
        <td style="padding:10px;border-bottom:1px solid #E6DDD0;">
          <strong>${escapeHtml(item.product_title_snapshot)}</strong><br/>
          <span style="font-size:12px;color:#666;">SKU: ${escapeHtml(item.sku_snapshot)} • ${escapeHtml(item.variant_snapshot)}</span>
        </td>
        <td style="padding:10px;border-bottom:1px solid #E6DDD0;text-align:center;">${Number(item.quantity || 1)}</td>
        <td style="padding:10px;border-bottom:1px solid #E6DDD0;text-align:right;">${escapeHtml(formatInr(item.unit_price))}</td>
        <td style="padding:10px;border-bottom:1px solid #E6DDD0;text-align:right;"><strong>${escapeHtml(formatInr(item.line_total))}</strong></td>
      </tr>`,
    )
    .join('');

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>OUTFIT SENSE Invoice — ${escapeHtml(order.order_number)}</title>
</head>
<body style="font-family:Georgia,serif;color:#1F1F23;background:#FAF7F2;padding:32px;">
  <div style="max-width:820px;margin:0 auto;background:#FFFFFF;border:1px solid #E6DDD0;border-radius:16px;padding:32px;">
    <div style="display:flex;justify-content:space-between;align-items:flex-start;border-bottom:1px solid #E6DDD0;padding-bottom:20px;">
      <div>
        <h1 style="margin:0;letter-spacing:2px;font-size:24px;">OUTFIT SENSE</h1>
        <p style="margin:4px 0 0;font-size:12px;color:#666;">Udupi, Karnataka • Official Retail Invoice</p>
      </div>
      <div style="text-align:right;font-size:13px;">
        <p style="margin:0;"><strong>Order #:</strong> ${escapeHtml(order.order_number)}</p>
        <p style="margin:4px 0 0;"><strong>Date:</strong> ${escapeHtml(formatDateTime(order.placed_at))}</p>
        <p style="margin:4px 0 0;"><strong>Payment:</strong> ${escapeHtml(order.payment_method_label)} (${escapeHtml(order.payment_status)})</p>
        ${order.payments?.[0]?.gateway_payment_id ? `<p style="margin:4px 0 0;"><strong>Razorpay Payment ID:</strong> ${escapeHtml(order.payments[0].gateway_payment_id)}</p>` : ''}
        ${order.payments?.[0]?.gateway_order_id ? `<p style="margin:4px 0 0;"><strong>Razorpay Order ID:</strong> ${escapeHtml(order.payments[0].gateway_order_id)}</p>` : ''}
      </div>
    </div>

    <div style="margin:20px 0;font-size:13px;line-height:1.6;">
      <p style="margin:0 0 4px;font-weight:bold;text-transform:uppercase;font-size:11px;color:#666;">Billed & Shipped To</p>
      <p style="margin:0;"><strong>${escapeHtml(addr.recipient_name || order.customer_name_snapshot)}</strong> (${escapeHtml(addr.phone || order.customer_phone_snapshot || '')})</p>
      <p style="margin:0;">${escapeHtml(addr.line1 || '')}${addr.line2 ? `, ${escapeHtml(addr.line2)}` : ''}</p>
      ${addr.landmark ? `<p style="margin:0;">Landmark: ${escapeHtml(addr.landmark)}</p>` : ''}
      <p style="margin:0;">${escapeHtml(addr.city || '')}, ${escapeHtml(addr.state || '')} – ${escapeHtml(addr.pin_code || '')}</p>
    </div>

    <table style="width:100%;border-collapse:collapse;font-size:13px;margin-top:16px;">
      <thead>
        <tr style="background:#F2EAE0;text-align:left;">
          <th style="padding:10px;">#</th>
          <th style="padding:10px;">Product</th>
          <th style="padding:10px;text-align:center;">Qty</th>
          <th style="padding:10px;text-align:right;">Rate</th>
          <th style="padding:10px;text-align:right;">Amount</th>
        </tr>
      </thead>
      <tbody>${rowsHtml}</tbody>
    </table>

    <div style="margin-top:20px;margin-left:auto;max-width:300px;font-size:13px;">
      <div style="display:flex;justify-content:space-between;padding:4px 0;">
        <span>MRP / Subtotal</span><span>${escapeHtml(formatInr(order.subtotal_amount))}</span>
      </div>
      <div style="display:flex;justify-content:space-between;padding:4px 0;color:#2E6B46;">
        <span>Savings & Coupon</span><span>-${escapeHtml(formatInr(order.discount_amount || 0))}</span>
      </div>
      <div style="display:flex;justify-content:space-between;padding:4px 0;">
        <span>Delivery Charges</span><span>${Number(order.shipping_amount || 0) === 0 ? 'FREE' : escapeHtml(formatInr(order.shipping_amount))}</span>
      </div>
      <div style="display:flex;justify-content:space-between;padding:10px 0 0;margin-top:6px;border-top:1px solid #E6DDD0;font-size:16px;font-weight:bold;">
        <span>Total Paid / Payable</span><span>${escapeHtml(formatInr(order.total_amount))}</span>
      </div>
    </div>
  </div>
</body>
</html>`;
}

export function downloadOrderInvoice(order) {
  if (!order || typeof document === 'undefined') return;
  const html = buildOrderInvoiceHtml(order);
  const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${order.order_number || 'outfit-sense-invoice'}.html`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}
