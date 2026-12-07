import {
  createLocalRefundAdmin,
  getAllLocalOrders,
  getLocalOrderById,
  resolveLocalCancellationAdmin,
  updateLocalOrderAdmin,
  updateLocalReturnRequestAdmin,
} from '../lib/localCheckoutBridge';
import { requireSupabase } from '../lib/supabase';
import { logAdminActivity } from './activityService';

export async function fetchDashboardMetrics() {
  const supabase = requireSupabase();
  const [
    ordersRes,
    productsRes,
    variantsRes,
    movementsRes,
    logsRes,
    notificationsRes,
  ] = await Promise.all([
    supabase
      .from('orders')
      .select('id, order_number, customer_name_snapshot, total_amount, order_status, payment_status, placed_at')
      .order('placed_at', { ascending: false }),
    supabase.from('products').select('id, status'),
    supabase
      .from('product_variants')
      .select('id, sku, stock_quantity, low_stock_threshold, product:products(title), size:sizes(code), colour:colours(name)'),
    supabase
      .from('inventory_movements')
      .select('id, quantity_delta, reason, created_at, variant:product_variants(sku)')
      .order('created_at', { ascending: false })
      .limit(8),
    supabase
      .from('activity_logs')
      .select('id, action, entity_type, actor_email, created_at')
      .order('created_at', { ascending: false })
      .limit(8),
    supabase
      .from('admin_notifications')
      .select('*')
      .eq('is_read', false)
      .order('created_at', { ascending: false })
      .limit(8),
  ]);

  for (const r of [ordersRes, productsRes, variantsRes, movementsRes, logsRes, notificationsRes]) {
    if (r.error) throw r.error;
  }

  const localOrders = getAllLocalOrders();
  const orders = [...localOrders, ...(ordersRes.data || [])].sort(
    (a, b) => new Date(b.placed_at) - new Date(a.placed_at),
  );
  const products = productsRes.data || [];
  const variants = variantsRes.data || [];

  const nonCancelled = orders.filter((o) => o.order_status !== 'cancelled');
  const totalSales = nonCancelled.reduce((sum, o) => sum + Number(o.total_amount || 0), 0);
  const lowStockVariants = variants.filter(
    (v) => v.stock_quantity > 0 && v.stock_quantity <= v.low_stock_threshold,
  );
  const outOfStockVariants = variants.filter((v) => v.stock_quantity === 0);

  return {
    totalOrders: orders.length,
    totalSales,
    totalProducts: products.length,
    activeProducts: products.filter((p) => p.status === 'active').length,
    lowStockVariants,
    outOfStockVariants,
    recentOrders: orders.slice(0, 6),
    recentMovements: movementsRes.data || [],
    recentLogs: logsRes.data || [],
    unreadNotifications: notificationsRes.data || [],
  };
}

export async function fetchOrders({ page = 1, pageSize = 20, status = '', search = '' } = {}) {
  const supabase = requireSupabase();
  const from = (page - 1) * pageSize;
  const to = from + pageSize - 1;

  let query = supabase
    .from('orders')
    .select('*', { count: 'exact' })
    .order('placed_at', { ascending: false })
    .range(from, to);

  if (status) query = query.eq('order_status', status);
  if (search.trim()) {
    const q = search.trim();
    query = query.or(
      `order_number.ilike.%${q}%,customer_name_snapshot.ilike.%${q}%,customer_email_snapshot.ilike.%${q}%`,
    );
  }

  const { data, count, error } = await query;
  if (error) throw error;

  const qLower = search.trim().toLowerCase();
  const localFiltered = getAllLocalOrders().filter((o) => {
    if (status && o.order_status !== status) return false;
    if (!qLower) return true;
    return `${o.order_number} ${o.customer_name_snapshot} ${o.customer_email_snapshot}`
      .toLowerCase()
      .includes(qLower);
  });

  if (page === 1 && localFiltered.length > 0) {
    const merged = [...localFiltered, ...(data || [])].sort(
      (a, b) => new Date(b.placed_at) - new Date(a.placed_at),
    );
    return {
      rows: merged.slice(0, pageSize),
      total: (count || 0) + localFiltered.length,
    };
  }

  return { rows: data || [], total: (count || 0) + localFiltered.length };
}

export async function fetchOrderById(orderId) {
  if (String(orderId || '').startsWith('local-ord-')) {
    const local = getLocalOrderById(orderId);
    if (!local) throw new Error('Order not found.');
    return local;
  }

  const supabase = requireSupabase();
  const { data, error } = await supabase
    .from('orders')
    .select(
      `*, order_items(*), order_status_history(*, actor:admin_profiles(email)), invoices(*)`,
    )
    .eq('id', orderId)
    .single();
  if (error) throw error;
  return data;
}

export async function updateOrderAdmin({ orderId, previousStatus, orderStatus, paymentStatus, adminNotes, note, actorId }) {
  if (String(orderId || '').startsWith('local-ord-')) {
    return updateLocalOrderAdmin({
      orderId,
      previousStatus,
      orderStatus,
      paymentStatus,
      adminNotes,
      note,
    });
  }

  const supabase = requireSupabase();
  const { data, error } = await supabase
    .from('orders')
    .update({
      order_status: orderStatus,
      payment_status: paymentStatus,
      admin_notes: adminNotes,
    })
    .eq('id', orderId)
    .select()
    .single();
  if (error) throw error;

  if (previousStatus !== orderStatus || note) {
    const { error: histErr } = await supabase.from('order_status_history').insert({
      order_id: orderId,
      previous_status: previousStatus,
      new_status: orderStatus,
      payment_status_snapshot: paymentStatus,
      note: note || null,
      actor_user_id: actorId || null,
    });
    if (histErr) throw histErr;
  }

  await logAdminActivity('order.updated', 'order', orderId, {
    order_number: data.order_number,
    previous_status: previousStatus,
    order_status: orderStatus,
    payment_status: paymentStatus,
  });

  return data;
}

export async function fetchCustomers({ page = 1, pageSize = 20, search = '' } = {}) {
  const supabase = requireSupabase();
  const from = (page - 1) * pageSize;
  const to = from + pageSize - 1;

  let query = supabase
    .from('customers')
    .select(`*, customer_addresses(*), orders(id, order_number, total_amount, order_status, placed_at)`, {
      count: 'exact',
    })
    .order('created_at', { ascending: false })
    .range(from, to);

  if (search.trim()) {
    const q = search.trim();
    query = query.or(`full_name.ilike.%${q}%,email.ilike.%${q}%,phone.ilike.%${q}%`);
  }

  const { data, count, error } = await query;
  if (error) throw error;
  return { rows: data || [], total: count || 0 };
}

export async function updateCustomerAdmin(customerId, payload) {
  const supabase = requireSupabase();
  const { data, error } = await supabase
    .from('customers')
    .update(payload)
    .eq('id', customerId)
    .select()
    .single();
  if (error) throw error;
  await logAdminActivity('customer.updated', 'customer', customerId, { status: data.status });
  return data;
}

export async function fetchCoupons() {
  const supabase = requireSupabase();
  const { data, error } = await supabase
    .from('coupons')
    .select('*, coupon_products(product_id), coupon_categories(category_id)')
    .order('created_at', { ascending: false });
  if (error) throw error;
  return data || [];
}

export async function saveCoupon(payload, productIds = [], categoryIds = [], editingId = null) {
  const supabase = requireSupabase();
  let saved;
  if (editingId) {
    const { data, error } = await supabase
      .from('coupons')
      .update(payload)
      .eq('id', editingId)
      .select()
      .single();
    if (error) throw error;
    saved = data;
    await Promise.all([
      supabase.from('coupon_products').delete().eq('coupon_id', saved.id),
      supabase.from('coupon_categories').delete().eq('coupon_id', saved.id),
    ]);
  } else {
    const { data, error } = await supabase.from('coupons').insert(payload).select().single();
    if (error) throw error;
    saved = data;
  }

  if (productIds.length > 0) {
    await supabase
      .from('coupon_products')
      .insert(productIds.map((pid) => ({ coupon_id: saved.id, product_id: pid })));
  }
  if (categoryIds.length > 0) {
    await supabase
      .from('coupon_categories')
      .insert(categoryIds.map((cid) => ({ coupon_id: saved.id, category_id: cid })));
  }

  await logAdminActivity(editingId ? 'coupon.updated' : 'coupon.created', 'coupon', saved.id, {
    code: saved.code,
    is_active: saved.is_active,
  });
  return saved;
}

export async function deleteCoupon(couponId, code) {
  const supabase = requireSupabase();
  const { error } = await supabase.from('coupons').delete().eq('id', couponId);
  if (error) throw error;
  await logAdminActivity('coupon.deleted', 'coupon', couponId, { code });
}

export async function fetchBanners() {
  const supabase = requireSupabase();
  const { data, error } = await supabase
    .from('banners')
    .select('*')
    .order('display_order')
    .order('created_at', { ascending: false });
  if (error) throw error;
  return data || [];
}

export async function saveBanner(payload, editingId = null) {
  const supabase = requireSupabase();
  if (editingId) {
    const { data, error } = await supabase
      .from('banners')
      .update(payload)
      .eq('id', editingId)
      .select()
      .single();
    if (error) throw error;
    await logAdminActivity('banner.updated', 'banner', data.id, { title: data.title });
    return data;
  }
  const { data, error } = await supabase.from('banners').insert(payload).select().single();
  if (error) throw error;
  await logAdminActivity('banner.created', 'banner', data.id, { title: data.title });
  return data;
}

export async function deleteBanner(bannerId, title) {
  const supabase = requireSupabase();
  const { error } = await supabase.from('banners').delete().eq('id', bannerId);
  if (error) throw error;
  await logAdminActivity('banner.deleted', 'banner', bannerId, { title });
}

export async function fetchSingletonSetting(table) {
  const supabase = requireSupabase();
  const { data, error } = await supabase
    .from(table)
    .select('*')
    .eq('singleton_key', 'default')
    .single();
  if (error) throw error;
  return data;
}

export async function updateSingletonSetting(table, payload, actionName) {
  const supabase = requireSupabase();
  const { data, error } = await supabase
    .from(table)
    .update(payload)
    .eq('singleton_key', 'default')
    .select()
    .single();
  if (error) throw error;
  await logAdminActivity(actionName, table, data.id, {});
  return data;
}

export async function fetchInvoices() {
  const supabase = requireSupabase();
  const [invRes, taxRes, invCfgRes] = await Promise.all([
    supabase
      .from('invoices')
      .select('*, order:orders(order_number, customer_name_snapshot)')
      .order('created_at', { ascending: false }),
    fetchSingletonSetting('tax_settings'),
    fetchSingletonSetting('invoice_settings'),
  ]);
  if (invRes.error) throw invRes.error;
  return {
    invoices: invRes.data || [],
    taxSettings: taxRes,
    invoiceSettings: invCfgRes,
  };
}

export async function fetchStaffAndRoles() {
  const supabase = requireSupabase();
  const [staffRes, rolesRes, permsRes, rolePermsRes] = await Promise.all([
    supabase
      .from('admin_profiles')
      .select('*, role:roles(id, code, name)')
      .order('created_at', { ascending: true }),
    supabase.from('roles').select('*').order('code'),
    supabase.from('permissions').select('*').order('module').order('code'),
    supabase.from('role_permissions').select('*'),
  ]);
  for (const r of [staffRes, rolesRes, permsRes, rolePermsRes]) {
    if (r.error) throw r.error;
  }
  return {
    staff: staffRes.data || [],
    roles: rolesRes.data || [],
    permissions: permsRes.data || [],
    rolePermissions: rolePermsRes.data || [],
  };
}

export async function assignAdminProfile({ id, email, fullName, employeeCode, roleId, isActive }, isNew = false) {
  const supabase = requireSupabase();
  if (isNew) {
    const { data, error } = await supabase
      .from('admin_profiles')
      .insert({
        id,
        email: email.trim().toLowerCase(),
        full_name: fullName.trim(),
        employee_code: employeeCode?.trim() || null,
        role_id: roleId,
        is_active: isActive,
      })
      .select()
      .single();
    if (error) throw error;
    await logAdminActivity('staff.created', 'admin_profile', data.id, {
      email: data.email,
      role_id: data.role_id,
    });
    return data;
  }

  const { data, error } = await supabase
    .from('admin_profiles')
    .update({
      full_name: fullName.trim(),
      employee_code: employeeCode?.trim() || null,
      role_id: roleId,
      is_active: isActive,
    })
    .eq('id', id)
    .select()
    .single();
  if (error) throw error;
  await logAdminActivity('staff.updated', 'admin_profile', data.id, {
    role_id: data.role_id,
    is_active: data.is_active,
  });
  return data;
}


export async function fetchOrderCheckoutExtras(orderId) {
  if (String(orderId || '').startsWith('local-ord-')) {
    const local = getLocalOrderById(orderId);
    return {
      payments: local?.payments || [],
      refunds: local?.refunds || [],
      returnRequests: local?.return_requests || [],
    };
  }
  const client = requireSupabase();
  const [paymentsRes, refundsRes, returnsRes] = await Promise.all([
    client.from('payments').select('*').eq('order_id', orderId).order('created_at', { ascending: false }),
    client.from('refunds').select('*').eq('order_id', orderId).order('created_at', { ascending: false }),
    client.from('return_requests').select('*').eq('order_id', orderId).order('created_at', { ascending: false }),
  ]);
  return {
    payments: paymentsRes.data || [],
    refunds: refundsRes.data || [],
    returnRequests: returnsRes.data || [],
  };
}

export async function initiateRazorpayRefundAdmin({
  orderId,
  amount = null,
  reason = 'Customer return / refund approved',
}) {
  if (!orderId) throw new Error('Order ID is required');
  if (String(orderId).startsWith('local-ord-')) {
    return {
      refunded: true,
      order: createLocalRefundAdmin({ orderId, amount, reason }),
    };
  }

  const client = requireSupabase();
  const { data, error } = await client.functions.invoke('razorpay-checkout', {
    body: {
      action: 'create_refund',
      order_id: orderId,
      amount: amount != null && amount !== '' ? Number(amount) : null,
      reason: String(reason || '').trim(),
    },
  });
  if (error) {
    throw new Error(error.message || 'Unable to process Razorpay refund.');
  }
  if (data?.error) {
    throw new Error(data.error);
  }
  return data;
}

export async function resolveOrderCancellationAdmin({
  order,
  decision,
  adminNotes = '',
  actorId = null,
}) {
  if (String(order?.id || '').startsWith('local-ord-')) {
    resolveLocalCancellationAdmin({
      orderId: order.id,
      decision,
      adminNotes,
    });
    return;
  }
  const client = requireSupabase();
  if (!order?.id) throw new Error('Order ID is required');

  if (decision === 'reject') {
    const { error } = await client
      .from('orders')
      .update({
        cancellation_status: 'rejected',
        admin_notes: adminNotes || order.admin_notes || null,
      })
      .eq('id', order.id);
    if (error) throw error;

    await client.from('order_status_history').insert({
      order_id: order.id,
      previous_status: order.order_status,
      new_status: order.order_status,
      payment_status_snapshot: order.payment_status,
      note: 'Admin rejected cancellation request.',
      changed_by: actorId || null,
    });
    return;
  }

  // Approve cancellation and restock variants if stock was previously deducted
  const { data: existingDeductions } = await client
    .from('inventory_movements')
    .select('id, variant_id')
    .eq('reference_type', 'order')
    .eq('reference_id', String(order.id))
    .eq('reason', 'order_deduction');

  const { data: existingRestocks } = await client
    .from('inventory_movements')
    .select('id')
    .eq('reference_type', 'order')
    .eq('reference_id', String(order.id))
    .eq('reason', 'return_restock');

  if ((existingDeductions?.length || 0) > 0 && (existingRestocks?.length || 0) === 0) {
    for (const item of order.order_items || []) {
      if (!item.variant_id) continue;
      const { data: variant } = await client
        .from('product_variants')
        .select('id, stock_quantity')
        .eq('id', item.variant_id)
        .single();
      if (!variant) continue;

      const prevQty = Number(variant.stock_quantity || 0);
      const restoreQty = Number(item.quantity || 1);
      const nextQty = prevQty + restoreQty;

      await client
        .from('product_variants')
        .update({ stock_quantity: nextQty })
        .eq('id', variant.id);

      await client.from('inventory_movements').insert({
        variant_id: variant.id,
        quantity_delta: restoreQty,
        previous_quantity: prevQty,
        new_quantity: nextQty,
        reason: 'return_restock',
        notes: `Restocked upon order cancellation (${order.order_number})`,
        reference_type: 'order',
        reference_id: String(order.id),
        created_by: actorId || null,
      });
    }
  }

  const nextPaymentStatus = order.payment_status === 'paid' ? 'refunded' : order.payment_status;
  const { error: updErr } = await client
    .from('orders')
    .update({
      order_status: 'cancelled',
      cancellation_status: 'approved',
      payment_status: nextPaymentStatus,
      admin_notes: adminNotes || order.admin_notes || null,
    })
    .eq('id', order.id);
  if (updErr) throw updErr;

  await client.from('order_status_history').insert({
    order_id: order.id,
    previous_status: order.order_status,
    new_status: 'cancelled',
    payment_status_snapshot: nextPaymentStatus,
    note: 'Admin approved cancellation & restored inventory.',
    changed_by: actorId || null,
  });
}

export async function updateReturnRequestAdmin({
  returnRequestId,
  orderId,
  previousOrderStatus,
  paymentStatus,
  status,
  adminNotes = '',
  actorId = null,
}) {
  if (String(orderId || '').startsWith('local-ord-')) {
    updateLocalReturnRequestAdmin({
      returnRequestId,
      orderId,
      status,
      adminNotes,
    });
    return;
  }
  const client = requireSupabase();
  const { error } = await client
    .from('return_requests')
    .update({
      status,
      admin_notes: adminNotes || null,
    })
    .eq('id', returnRequestId);
  if (error) throw error;

  let nextOrderStatus = previousOrderStatus;
  let nextPaymentStatus = paymentStatus;

  if (status === 'completed') {
    nextOrderStatus = 'returned';
    if (paymentStatus === 'paid') {
      nextPaymentStatus = 'refunded';
    }
  } else if (status === 'rejected' && previousOrderStatus === 'return_requested') {
    nextOrderStatus = 'delivered';
  }

  if (nextOrderStatus !== previousOrderStatus || nextPaymentStatus !== paymentStatus) {
    await client
      .from('orders')
      .update({
        order_status: nextOrderStatus,
        payment_status: nextPaymentStatus,
      })
      .eq('id', orderId);
  }

  await client.from('order_status_history').insert({
    order_id: orderId,
    previous_status: previousOrderStatus,
    new_status: nextOrderStatus,
    payment_status_snapshot: nextPaymentStatus,
    note: `Return/Replace request marked ${status}.${adminNotes ? ` ${adminNotes}` : ''}`,
    changed_by: actorId || null,
  });
}
