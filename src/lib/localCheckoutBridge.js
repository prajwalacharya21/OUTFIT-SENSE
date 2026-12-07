import { normalizeIndianMobile, validateDeliveryAddress } from './validators';

const LOCAL_ADDRESSES_KEY = 'os_local_addresses';
const LOCAL_ORDERS_KEY = 'os_local_orders';

function readStore(key, fallback) {
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function writeStore(key, value) {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota restrictions
  }
}

export function isSchemaOrDemoFallbackError(err) {
  const code = String(err?.code || '');
  const msg = String(err?.message || err || '');
  if (code === 'PGRST202' || code === '42883' || code === '42P01') return true;
  return /schema cache|could not find the function|does not exist|checkout_system_migration|local preview item|row-level security policy/i.test(
    msg,
  );
}

export function getLocalAddresses(ownerKey = 'guest') {
  const all = readStore(LOCAL_ADDRESSES_KEY, []);
  return all
    .filter((a) => !ownerKey || a.owner_key === ownerKey)
    .sort((a, b) => Number(b.is_default) - Number(a.is_default));
}

export function saveLocalAddress(ownerKey = 'guest', address) {
  const validationErr = validateDeliveryAddress(address);
  if (validationErr) throw new Error(validationErr);

  const all = readStore(LOCAL_ADDRESSES_KEY, []);
  const makeDefault = Boolean(address.isDefault ?? address.is_default) || all.filter((a) => a.owner_key === ownerKey).length === 0;

  let nextAll = makeDefault
    ? all.map((a) => (a.owner_key === ownerKey ? { ...a, is_default: false } : a))
    : [...all];

  const now = new Date().toISOString();
  const id = address.id || `local-addr-${Date.now()}`;
  const record = {
    id,
    owner_key: ownerKey,
    recipient_name: String(address.fullName ?? address.recipient_name).trim(),
    phone: normalizeIndianMobile(address.mobile ?? address.phone),
    line1: String(address.houseNo ?? address.line1).trim(),
    line2: String(address.street ?? address.line2).trim(),
    landmark: String(address.landmark || '').trim() || null,
    city: String(address.city).trim(),
    state: String(address.state).trim(),
    pin_code: String(address.pinCode ?? address.pin_code).trim(),
    address_type:
      String(address.addressType ?? address.address_type ?? 'home').toLowerCase() === 'work'
        ? 'work'
        : 'home',
    country: 'India',
    is_default: makeDefault,
    created_at: now,
  };

  const idx = nextAll.findIndex((a) => a.id === id);
  if (idx >= 0) {
    nextAll[idx] = { ...nextAll[idx], ...record };
  } else {
    nextAll = [record, ...nextAll];
  }

  writeStore(LOCAL_ADDRESSES_KEY, nextAll);
  return record;
}

export function deleteLocalAddress(ownerKey = 'guest', addressId) {
  const all = readStore(LOCAL_ADDRESSES_KEY, []);
  writeStore(
    LOCAL_ADDRESSES_KEY,
    all.filter((a) => !(a.id === addressId && a.owner_key === ownerKey)),
  );
}

export function setDefaultLocalAddress(ownerKey = 'guest', addressId) {
  const all = readStore(LOCAL_ADDRESSES_KEY, []);
  let updatedRow = null;
  const next = all.map((a) => {
    if (a.owner_key !== ownerKey) return a;
    const match = a.id === addressId;
    const row = { ...a, is_default: match };
    if (match) updatedRow = row;
    return row;
  });
  writeStore(LOCAL_ADDRESSES_KEY, next);
  return updatedRow;
}

const PAYMENT_LABELS = {
  cod: 'Cash on Delivery (COD)',
  upi: 'UPI',
  credit_card: 'Credit Card',
  debit_card: 'Debit Card',
  netbanking: 'Net Banking',
};

export function createLocalFallbackOrder({
  ownerKey = 'guest',
  customerEmail = 'customer@outfitsense.in',
  items = [],
  address,
  paymentMethod = 'cod',
  quote,
  idempotencyKey = '',
}) {
  if (!address) {
    throw new Error('Please select or add a delivery address.');
  }
  const existingOrders = readStore(LOCAL_ORDERS_KEY, []);
  if (idempotencyKey) {
    const dup = existingOrders.find((o) => o.idempotency_key === idempotencyKey);
    if (dup) return dup;
  }

  const now = new Date();
  const expectedDate = new Date(now.getTime() + 5 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
  const id = `local-ord-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
  const orderNumber = `OS-ORD-${now.toISOString().slice(0, 10).replace(/-/g, '')}-${Math.random()
    .toString(36)
    .slice(2, 8)
    .toUpperCase()}`;

  const isCod = paymentMethod === 'cod';
  const orderItems = items.map((item, idx) => {
    const qty = Math.max(1, Number(item.quantity || 1));
    const unitPrice = Number(item.unitPrice || 0);
    return {
      id: `local-oi-${Date.now()}-${idx}`,
      order_id: id,
      product_id: item.productId,
      variant_id: item.variantId || null,
      product_title_snapshot: item.title,
      sku_snapshot: item.sku || `OS-${String(item.productId || 'ITEM').slice(0, 6).toUpperCase()}`,
      variant_snapshot: [item.sizeCode, item.colourName].filter(Boolean).join(' • ') || 'Standard',
      image_url_snapshot: item.imageUrl || '',
      unit_price: unitPrice,
      discount_amount: 0,
      quantity: qty,
      line_total: unitPrice * qty,
    };
  });

  const history = [
    {
      id: `local-hist-${Date.now()}`,
      order_id: id,
      previous_status: null,
      new_status: isCod ? 'confirmed' : 'pending',
      payment_status_snapshot: 'pending',
      note: isCod
        ? 'Order placed and confirmed via Cash on Delivery.'
        : 'Order created awaiting payment gateway verification.',
      created_at: now.toISOString(),
    },
  ];

  const payments = [
    {
      id: `local-pay-${Date.now()}`,
      order_id: id,
      gateway: isCod ? 'cod' : 'razorpay',
      method: paymentMethod,
      gateway_signature_verified: false,
      amount: Number(quote?.totalAmount || 0),
      currency: 'INR',
      status: 'pending',
      created_at: now.toISOString(),
    },
  ];

  const orderRecord = {
    id,
    owner_key: ownerKey,
    order_number: orderNumber,
    customer_id: ownerKey,
    customer_name_snapshot: address.recipient_name,
    customer_email_snapshot: customerEmail,
    customer_phone_snapshot: address.phone,
    delivery_address_id: address.id,
    shipping_address_snapshot: {
      recipient_name: address.recipient_name,
      phone: address.phone,
      line1: address.line1,
      line2: address.line2,
      landmark: address.landmark,
      city: address.city,
      state: address.state,
      pin_code: address.pin_code,
      address_type: address.address_type,
    },
    order_status: isCod ? 'confirmed' : 'pending',
    payment_status: 'pending',
    payment_method_label: PAYMENT_LABELS[paymentMethod] || paymentMethod,
    subtotal_amount: Number(quote?.subtotal || 0),
    discount_amount: Number(quote?.productDiscount || 0) + Number(quote?.couponDiscount || 0),
    coupon_code_snapshot: quote?.appliedCoupon || null,
    shipping_amount: Number(quote?.shippingFee || 0),
    tax_amount: 0,
    total_amount: Number(quote?.totalAmount || 0),
    idempotency_key: idempotencyKey || null,
    expected_delivery_date: expectedDate,
    cancellation_status: 'none',
    cancel_reason: null,
    admin_notes: '',
    placed_at: now.toISOString(),
    is_local_demo: true,
    items: orderItems,
    order_items: orderItems,
    payments,
    status_history: history,
    order_status_history: history,
    return_requests: [],
  };

  writeStore(LOCAL_ORDERS_KEY, [orderRecord, ...existingOrders]);
  return orderRecord;
}

export function getAllLocalOrders() {
  return readStore(LOCAL_ORDERS_KEY, []);
}

export function getLocalOrdersForOwner(ownerKey) {
  const all = readStore(LOCAL_ORDERS_KEY, []);
  if (!ownerKey) return all;
  return all.filter((o) => o.owner_key === ownerKey || o.owner_key === 'guest');
}

export function getLocalOrderById(orderId) {
  const all = readStore(LOCAL_ORDERS_KEY, []);
  return all.find((o) => o.id === orderId) || null;
}

function mutateLocalOrder(orderId, updater) {
  const all = readStore(LOCAL_ORDERS_KEY, []);
  let target = null;
  const next = all.map((o) => {
    if (o.id !== orderId) return o;
    target = updater(o);
    return target;
  });
  writeStore(LOCAL_ORDERS_KEY, next);
  return target;
}

export function updateLocalOrderAdmin({
  orderId,
  previousStatus,
  orderStatus,
  paymentStatus,
  adminNotes = '',
  note = '',
}) {
  return mutateLocalOrder(orderId, (o) => {
    const historyEntry =
      previousStatus !== orderStatus || note
        ? [
            {
              id: `local-hist-${Date.now()}`,
              order_id: orderId,
              previous_status: previousStatus,
              new_status: orderStatus,
              payment_status_snapshot: paymentStatus,
              note: note || `Status changed from ${previousStatus} to ${orderStatus}`,
              created_at: new Date().toISOString(),
            },
          ]
        : [];
    const nextHist = [...(o.order_status_history || []), ...historyEntry];
    return {
      ...o,
      order_status: orderStatus,
      payment_status: paymentStatus,
      admin_notes: adminNotes,
      order_status_history: nextHist,
      status_history: nextHist,
    };
  });
}

export function requestLocalOrderCancel({ orderId, reason }) {
  return mutateLocalOrder(orderId, (o) => {
    if (!['pending', 'confirmed', 'packing'].includes(o.order_status)) {
      throw new Error('Orders already dispatched or delivered cannot be cancelled directly');
    }
    const cleanReason = String(reason || '').trim() || 'Customer requested cancellation';
    const nextHist = [
      ...(o.order_status_history || []),
      {
        id: `local-hist-${Date.now()}`,
        order_id: orderId,
        previous_status: o.order_status,
        new_status: o.order_status,
        payment_status_snapshot: o.payment_status,
        note: `Customer requested cancellation: ${cleanReason}`,
        created_at: new Date().toISOString(),
      },
    ];
    return {
      ...o,
      cancellation_status: 'requested',
      cancel_reason: cleanReason,
      order_status_history: nextHist,
      status_history: nextHist,
    };
  });
}

export function resolveLocalCancellationAdmin({ orderId, decision, adminNotes = '' }) {
  return mutateLocalOrder(orderId, (o) => {
    if (decision === 'reject') {
      const nextHist = [
        ...(o.order_status_history || []),
        {
          id: `local-hist-${Date.now()}`,
          order_id: orderId,
          previous_status: o.order_status,
          new_status: o.order_status,
          payment_status_snapshot: o.payment_status,
          note: 'Admin rejected cancellation request.',
          created_at: new Date().toISOString(),
        },
      ];
      return {
        ...o,
        cancellation_status: 'rejected',
        admin_notes: adminNotes || o.admin_notes,
        order_status_history: nextHist,
        status_history: nextHist,
      };
    }

    const nextPaymentStatus = o.payment_status === 'paid' ? 'refunded' : o.payment_status;
    const nextHist = [
      ...(o.order_status_history || []),
      {
        id: `local-hist-${Date.now()}`,
        order_id: orderId,
        previous_status: o.order_status,
        new_status: 'cancelled',
        payment_status_snapshot: nextPaymentStatus,
        note: 'Admin approved cancellation.',
        created_at: new Date().toISOString(),
      },
    ];
    return {
      ...o,
      order_status: 'cancelled',
      cancellation_status: 'approved',
      payment_status: nextPaymentStatus,
      admin_notes: adminNotes || o.admin_notes,
      order_status_history: nextHist,
      status_history: nextHist,
    };
  });
}

export function submitLocalReturnRequest({ orderId, requestType, reason, notes = '' }) {
  return mutateLocalOrder(orderId, (o) => {
    if (o.order_status !== 'delivered') {
      throw new Error('Returns or replacements can only be requested after delivery');
    }
    const req = {
      id: `local-ret-${Date.now()}`,
      order_id: orderId,
      request_type: requestType,
      reason: String(reason || '').trim(),
      notes: String(notes || '').trim() || null,
      status: 'requested',
      created_at: new Date().toISOString(),
    };
    const nextHist = [
      ...(o.order_status_history || []),
      {
        id: `local-hist-${Date.now()}`,
        order_id: orderId,
        previous_status: 'delivered',
        new_status: 'return_requested',
        payment_status_snapshot: o.payment_status,
        note: `Customer requested ${requestType}: ${req.reason}`,
        created_at: new Date().toISOString(),
      },
    ];
    return {
      ...o,
      order_status: 'return_requested',
      return_requests: [req, ...(o.return_requests || [])],
      order_status_history: nextHist,
      status_history: nextHist,
    };
  });
}

export function updateLocalReturnRequestAdmin({
  returnRequestId,
  orderId,
  status,
  adminNotes = '',
}) {
  return mutateLocalOrder(orderId, (o) => {
    let nextOrderStatus = o.order_status;
    let nextPaymentStatus = o.payment_status;
    if (status === 'completed') {
      nextOrderStatus = 'returned';
      if (o.payment_status === 'paid') nextPaymentStatus = 'refunded';
    } else if (status === 'rejected' && o.order_status === 'return_requested') {
      nextOrderStatus = 'delivered';
    }

    const nextReturns = (o.return_requests || []).map((r) =>
      r.id === returnRequestId ? { ...r, status, admin_notes: adminNotes || null } : r,
    );
    const nextHist = [
      ...(o.order_status_history || []),
      {
        id: `local-hist-${Date.now()}`,
        order_id: orderId,
        previous_status: o.order_status,
        new_status: nextOrderStatus,
        payment_status_snapshot: nextPaymentStatus,
        note: `Return/Replace request marked ${status}.${adminNotes ? ` ${adminNotes}` : ''}`,
        created_at: new Date().toISOString(),
      },
    ];
    return {
      ...o,
      order_status: nextOrderStatus,
      payment_status: nextPaymentStatus,
      return_requests: nextReturns,
      order_status_history: nextHist,
      status_history: nextHist,
    };
  });
}


export function markLocalOrderSandboxPaid({ orderId, method = 'upi' }) {
  return mutateLocalOrder(orderId, (o) => {
    const paymentId = `pay_sandbox_${Date.now()}`;
    const rzpOrderId = o.payments?.[0]?.gateway_order_id || `order_sandbox_${Date.now()}`;
    const nowIso = new Date().toISOString();
    const nextPayments = (o.payments || []).map((p) => ({
      ...p,
      method: method || p.method,
      gateway_order_id: p.gateway_order_id || rzpOrderId,
      gateway_payment_id: paymentId,
      gateway_signature_verified: true,
      verified_at: nowIso,
      failure_reason: null,
      status: 'paid',
      updated_at: nowIso,
    }));
    const nextHist = [
      ...(o.order_status_history || []),
      {
        id: `local-hist-${Date.now()}`,
        order_id: orderId,
        previous_status: o.order_status,
        new_status: 'confirmed',
        payment_status_snapshot: 'paid',
        note: `Test Sandbox payment verified (${method.toUpperCase()} • ${paymentId}).`,
        created_at: nowIso,
      },
    ];
    return {
      ...o,
      order_status: 'confirmed',
      payment_status: 'paid',
      payments: nextPayments,
      order_status_history: nextHist,
      status_history: nextHist,
    };
  });
}

export function recordLocalPaymentFailure({ orderId, status = 'failed', reason = '' }) {
  return mutateLocalOrder(orderId, (o) => {
    if (['paid', 'refunded', 'partially_refunded'].includes(o.payment_status)) {
      return o;
    }
    const safeStatus = status === 'cancelled' ? 'cancelled' : 'failed';
    const cleanReason = String(reason || '').trim() || 'Payment was not completed at gateway.';
    const nowIso = new Date().toISOString();
    const nextPayments = (o.payments || []).map((p) => ({
      ...p,
      status: safeStatus,
      failure_reason: cleanReason,
      updated_at: nowIso,
    }));
    const nextHist = [
      ...(o.order_status_history || []),
      {
        id: `local-hist-${Date.now()}`,
        order_id: orderId,
        previous_status: o.order_status,
        new_status: o.order_status,
        payment_status_snapshot: safeStatus,
        note: cleanReason,
        created_at: nowIso,
      },
    ];
    return {
      ...o,
      payment_status: safeStatus,
      payments: nextPayments,
      order_status_history: nextHist,
      status_history: nextHist,
    };
  });
}

export function createLocalRefundAdmin({ orderId, amount = null, reason = '' }) {
  return mutateLocalOrder(orderId, (o) => {
    const payment = o.payments?.[0];
    const totalAmt = Number(payment?.amount ?? o.total_amount ?? 0);
    const prevRefunded = Number(payment?.refunded_amount || 0);
    const remaining = Math.max(0, totalAmt - prevRefunded);
    const refundAmt = amount != null && Number(amount) > 0 ? Math.min(remaining, Number(amount)) : remaining;
    if (refundAmt <= 0) return o;
    const nowIso = new Date().toISOString();
    const nextRefundedTotal = Math.round((prevRefunded + refundAmt) * 100) / 100;
    const nextStatus = nextRefundedTotal >= totalAmt ? 'refunded' : 'partially_refunded';
    const refundRow = {
      id: `local-rfnd-${Date.now()}`,
      order_id: orderId,
      payment_id: payment?.id || null,
      gateway_refund_id: `rfnd_sandbox_${Date.now()}`,
      gateway_payment_id: payment?.gateway_payment_id || null,
      amount: refundAmt,
      currency: 'INR',
      refund_type: refundAmt < totalAmt ? 'partial' : 'full',
      status: 'processed',
      reason: String(reason || '').trim() || 'Refund initiated by Super Admin',
      processed_at: nowIso,
      created_at: nowIso,
    };
    const nextPayments = (o.payments || []).map((p, idx) =>
      idx === 0 ? { ...p, refunded_amount: nextRefundedTotal, status: nextStatus, updated_at: nowIso } : p,
    );
    const nextHist = [
      ...(o.order_status_history || []),
      {
        id: `local-hist-${Date.now()}`,
        order_id: orderId,
        previous_status: o.order_status,
        new_status: o.order_status,
        payment_status_snapshot: nextStatus,
        note: `Issued ${refundRow.refund_type} refund ₹${refundAmt.toFixed(2)} (${refundRow.gateway_refund_id})`,
        created_at: nowIso,
      },
    ];
    return {
      ...o,
      payment_status: nextStatus,
      payments: nextPayments,
      refunds: [refundRow, ...(o.refunds || [])],
      order_status_history: nextHist,
      status_history: nextHist,
    };
  });
}
