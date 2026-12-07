// =============================================================================
// OUTFIT SENSE — Supabase Edge Function: razorpay-checkout
// Handles secure server-side Razorpay Order creation, HMAC-SHA256 verification,
// Razorpay Payments API cross-checks, safe failure logging, and Super Admin refunds.
// Never exposes RAZORPAY_KEY_SECRET or SUPABASE_SERVICE_ROLE_KEY to the browser.
// =============================================================================
import { createClient } from 'npm:@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

function jsonResponse(payload: unknown, status = 200) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
}

async function computeHmacHex(secret: string, payload: string): Promise<string> {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey(
    'raw',
    enc.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  );
  const sig = await crypto.subtle.sign('HMAC', key, enc.encode(payload));
  return Array.from(new Uint8Array(sig))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function timingSafeEqual(a: string, b: string): boolean {
  if (!a || !b || a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

function roundCurrency(value: number): number {
  return Math.round((Number(value || 0) + Number.EPSILON) * 100) / 100;
}

function normalizeGatewayMethod(rzpPayment: Record<string, unknown>): {
  method: string;
  label: string;
} {
  const raw = String(rzpPayment?.method || '').toLowerCase();
  const card = (rzpPayment?.card || {}) as Record<string, unknown>;
  const cardType = String(card?.type || '').toLowerCase();

  if (raw === 'upi') return { method: 'upi', label: 'UPI (Razorpay)' };
  if (raw === 'netbanking') return { method: 'netbanking', label: 'Net Banking (Razorpay)' };
  if (raw === 'wallet') return { method: 'wallet', label: 'Wallet (Razorpay)' };
  if (raw === 'emi') return { method: 'emi', label: 'EMI (Razorpay)' };
  if (raw === 'paylater') return { method: 'paylater', label: 'Pay Later (Razorpay)' };
  if (raw === 'card') {
    if (cardType === 'credit') return { method: 'credit_card', label: 'Credit Card (Razorpay)' };
    if (cardType === 'debit') return { method: 'debit_card', label: 'Debit Card (Razorpay)' };
    return { method: 'card', label: 'Card (Razorpay)' };
  }
  return { method: 'upi', label: 'Online (Razorpay)' };
}

function sanitizeGatewayAuditMeta(rzpPayment: Record<string, unknown>): Record<string, unknown> {
  return {
    rzp_status: rzpPayment?.status || null,
    method: rzpPayment?.method || null,
    bank: rzpPayment?.bank || null,
    wallet: rzpPayment?.wallet || null,
    fee_paise: rzpPayment?.fee ?? null,
    tax_paise: rzpPayment?.tax ?? null,
    acquirer_rrn: (rzpPayment?.acquirer_data as Record<string, unknown> | undefined)?.rrn || null,
  };
}

async function fetchOrderWithOwner(
  adminClient: ReturnType<typeof createClient>,
  orderId: string,
) {
  const { data: rawOrder, error: ordErr } = await adminClient
    .from('orders')
    .select('id, order_number, total_amount, payment_status, order_status, customer_id')
    .eq('id', orderId)
    .maybeSingle();

  if (ordErr) {
    return { order: null, dbError: `orders lookup: ${ordErr.message}` };
  }
  if (!rawOrder) {
    return { order: null, dbError: null };
  }

  let authUserId: string | null = null;
  if (rawOrder.customer_id) {
    const { data: cust, error: custErr } = await adminClient
      .from('customers')
      .select('id, auth_user_id')
      .eq('id', rawOrder.customer_id)
      .maybeSingle();

    if (custErr) {
      return { order: null, dbError: `customers lookup: ${custErr.message}` };
    }
    authUserId = cust?.auth_user_id || null;
  }

  return {
    order: {
      ...rawOrder,
      customers: { auth_user_id: authUserId },
    },
    dbError: null,
  };
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL') || '';
    const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') || '';
    const razorpayKeyId = Deno.env.get('RAZORPAY_KEY_ID') || '';
    const razorpayKeySecret = Deno.env.get('RAZORPAY_KEY_SECRET') || '';

    if (!supabaseUrl || !serviceRoleKey || !razorpayKeyId || !razorpayKeySecret) {
      return jsonResponse(
        {
          error:
            'Razorpay gateway secrets (RAZORPAY_KEY_ID, RAZORPAY_KEY_SECRET) are not configured on Supabase Edge Functions yet.',
        },
        503,
      );
    }

    const authHeader = req.headers.get('Authorization') || '';
    const token = authHeader.replace(/^Bearer\s+/i, '').trim();
    const clientOpts = {
      auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    };
    const adminClient = createClient(supabaseUrl, serviceRoleKey, clientOpts);
    const authClient = createClient(
      supabaseUrl,
      Deno.env.get('SUPABASE_ANON_KEY') || serviceRoleKey,
      clientOpts,
    );

    if (!token) {
      return jsonResponse({ error: 'Unauthorized session. Please sign in again.' }, 401);
    }

    const { data: authUser, error: authErr } = await authClient.auth.getUser(token);
    if (authErr || !authUser?.user) {
      return jsonResponse({ error: 'Unauthorized session. Please sign in again.' }, 401);
    }

    const body = await req.json();
    const action = String(body?.action || '');
    const orderId = String(body?.order_id || body?.orderId || '').trim();
    const basicAuth = btoa(`${razorpayKeyId}:${razorpayKeySecret}`);

    // -------------------------------------------------------------------------
    // 1. CREATE RAZORPAY ORDER (Server-trusted amount + ownership verification)
    // -------------------------------------------------------------------------
    if (action === 'create_order') {
      if (!orderId) return jsonResponse({ error: 'order_id is required' }, 400);

      const { order, dbError } = await fetchOrderWithOwner(adminClient, orderId);
      if (dbError) {
        return jsonResponse({ error: dbError }, 500);
      }
      if (!order) {
        return jsonResponse({ error: `Order not found (${orderId})` }, 404);
      }

      if (order.customers?.auth_user_id !== authUser.user.id) {
        return jsonResponse({ error: 'Forbidden: order belongs to another customer' }, 403);
      }

      if (['paid', 'refunded', 'partially_refunded'].includes(String(order.payment_status || ''))) {
        return jsonResponse({ error: 'This order has already been paid.' }, 409);
      }

      const amountPaise = Math.round(Number(order.total_amount) * 100);
      if (!Number.isFinite(amountPaise) || amountPaise <= 0) {
        return jsonResponse({ error: 'Invalid payable order total.' }, 400);
      }

      const { data: existingPayment } = await adminClient
        .from('payments')
        .select('id, gateway_order_id, amount, status')
        .eq('order_id', order.id)
        .eq('gateway', 'razorpay')
        .order('created_at', { ascending: false })
        .limit(1)
        .maybeSingle();

      // Idempotently reuse pending gateway order if amount matches
      if (
        existingPayment?.gateway_order_id &&
        ['created', 'pending', 'failed', 'cancelled'].includes(String(existingPayment.status || '')) &&
        Math.round(Number(existingPayment.amount) * 100) === amountPaise
      ) {
        await adminClient
          .from('payments')
          .update({ status: 'pending', failure_reason: null, updated_at: new Date().toISOString() })
          .eq('id', existingPayment.id);

        return jsonResponse({
          key_id: razorpayKeyId,
          razorpay_order_id: existingPayment.gateway_order_id,
          amount_paise: amountPaise,
          currency: 'INR',
          receipt: order.order_number,
          order_number: order.order_number,
        });
      }

      const rzpRes = await fetch('https://api.razorpay.com/v1/orders', {
        method: 'POST',
        headers: {
          Authorization: `Basic ${basicAuth}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          amount: amountPaise,
          currency: 'INR',
          receipt: order.order_number,
          notes: {
            outfit_sense_order_id: order.id,
            order_number: order.order_number,
          },
        }),
      });

      const rzpData = await rzpRes.json();
      if (!rzpRes.ok || !rzpData?.id) {
        return jsonResponse(
          { error: rzpData?.error?.description || 'Razorpay order creation failed' },
          502,
        );
      }

      await adminClient
        .from('payments')
        .update({
          customer_id: order.customer_id,
          gateway_order_id: rzpData.id,
          status: 'pending',
          failure_reason: null,
          updated_at: new Date().toISOString(),
        })
        .eq('order_id', order.id);

      return jsonResponse({
        key_id: razorpayKeyId,
        razorpay_order_id: rzpData.id,
        amount_paise: amountPaise,
        currency: 'INR',
        receipt: order.order_number,
        order_number: order.order_number,
      });
    }

    // -------------------------------------------------------------------------
    // 2. VERIFY PAYMENT SIGNATURE + CROSS-CHECK RAZORPAY API + LOCK INVENTORY
    // -------------------------------------------------------------------------
    if (action === 'verify_payment') {
      const razorpayOrderId = String(body?.razorpay_order_id || body?.razorpayOrderId || '').trim();
      const razorpayPaymentId = String(body?.razorpay_payment_id || body?.razorpayPaymentId || '').trim();
      const razorpaySignature = String(body?.razorpay_signature || body?.razorpaySignature || '').trim();

      if (!orderId || !razorpayOrderId || !razorpayPaymentId || !razorpaySignature) {
        return jsonResponse({ error: 'Missing required payment verification fields' }, 400);
      }

      const { order, dbError } = await fetchOrderWithOwner(adminClient, orderId);
      if (dbError) {
        return jsonResponse({ error: dbError }, 500);
      }
      if (!order) {
        return jsonResponse({ error: `Order not found (${orderId})` }, 404);
      }

      if (order.customers?.auth_user_id !== authUser.user.id) {
        return jsonResponse({ error: 'Forbidden: order belongs to another customer' }, 403);
      }

      if (order.payment_status === 'paid') {
        return jsonResponse({ verified: true, already_paid: true, order });
      }

      const { data: paymentRow } = await adminClient
        .from('payments')
        .select('id, gateway_order_id, status')
        .eq('order_id', order.id)
        .eq('gateway', 'razorpay')
        .order('created_at', { ascending: false })
        .limit(1)
        .maybeSingle();

      if (paymentRow?.gateway_order_id && paymentRow.gateway_order_id !== razorpayOrderId) {
        return jsonResponse({ error: 'Razorpay order ID does not match this order' }, 400);
      }

      const expectedSig = await computeHmacHex(
        razorpayKeySecret,
        `${razorpayOrderId}|${razorpayPaymentId}`,
      );

      if (!timingSafeEqual(expectedSig, razorpaySignature)) {
        await adminClient
          .from('payments')
          .update({
            status: 'failed',
            failure_reason: 'Invalid HMAC signature',
            updated_at: new Date().toISOString(),
          })
          .eq('order_id', order.id);

        await adminClient
          .from('orders')
          .update({ payment_status: 'failed', updated_at: new Date().toISOString() })
          .eq('id', order.id)
          .neq('payment_status', 'paid');

        return jsonResponse({ error: 'Payment signature verification failed' }, 400);
      }

      // Cross-verify actual payment status, amount, and currency with Razorpay server API
      const rzpPayRes = await fetch(`https://api.razorpay.com/v1/payments/${razorpayPaymentId}`, {
        method: 'GET',
        headers: { Authorization: `Basic ${basicAuth}` },
      });
      const rzpPayment = await rzpPayRes.json();

      if (!rzpPayRes.ok || !rzpPayment?.id) {
        return jsonResponse(
          { error: rzpPayment?.error?.description || 'Unable to verify payment with Razorpay API' },
          502,
        );
      }

      const expectedPaise = Math.round(Number(order.total_amount) * 100);
      if (
        String(rzpPayment.order_id || '') !== razorpayOrderId ||
        Number(rzpPayment.amount) !== expectedPaise ||
        String(rzpPayment.currency || '').toUpperCase() !== 'INR'
      ) {
        await adminClient
          .from('payments')
          .update({
            status: 'failed',
            failure_reason: 'Payment amount, currency, or order mismatch detected by server.',
            updated_at: new Date().toISOString(),
          })
          .eq('order_id', order.id);

        await adminClient
          .from('orders')
          .update({ payment_status: 'failed', updated_at: new Date().toISOString() })
          .eq('id', order.id)
          .neq('payment_status', 'paid');

        return jsonResponse({ error: 'Payment amount or currency verification mismatch' }, 400);
      }

      // Auto-capture if Razorpay authorized payment without immediate auto-capture
      let resolvedRzpPayment = rzpPayment;
      if (rzpPayment.status === 'authorized') {
        const capRes = await fetch(
          `https://api.razorpay.com/v1/payments/${razorpayPaymentId}/capture`,
          {
            method: 'POST',
            headers: {
              Authorization: `Basic ${basicAuth}`,
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({ amount: expectedPaise, currency: 'INR' }),
          },
        );
        if (capRes.ok) {
          resolvedRzpPayment = await capRes.json();
        }
      }

      if (!['captured', 'authorized'].includes(String(resolvedRzpPayment.status || ''))) {
        return jsonResponse(
          { error: `Payment status is ${resolvedRzpPayment.status || 'not captured'}` },
          400,
        );
      }

      const normalized = normalizeGatewayMethod(resolvedRzpPayment);
      await adminClient
        .from('payments')
        .update({
          razorpay_signature: razorpaySignature,
          method: normalized.method,
          verified_at: new Date().toISOString(),
          metadata: sanitizeGatewayAuditMeta(resolvedRzpPayment),
          updated_at: new Date().toISOString(),
        })
        .eq('order_id', order.id);

      const { data: verifiedOrder, error: verErr } = await adminClient.rpc(
        'verify_gateway_payment_internal',
        {
          p_order_id: order.id,
          p_gateway_order_id: razorpayOrderId,
          p_gateway_payment_id: razorpayPaymentId,
        },
      );

      if (verErr) {
        return jsonResponse({ error: verErr.message }, 400);
      }

      await adminClient
        .from('orders')
        .update({ payment_method_label: normalized.label })
        .eq('id', order.id);

      return jsonResponse({ verified: true, order: verifiedOrder });
    }

    // -------------------------------------------------------------------------
    // 3. RECORD PAYMENT FAILURE / CUSTOMER MODAL DISMISSAL
    // -------------------------------------------------------------------------
    if (action === 'record_failure') {
      if (!orderId) return jsonResponse({ error: 'order_id is required' }, 400);

      const { order, dbError } = await fetchOrderWithOwner(adminClient, orderId);
      if (dbError) {
        return jsonResponse({ error: dbError }, 500);
      }
      if (!order) {
        return jsonResponse({ error: `Order not found (${orderId})` }, 404);
      }

      if (order.customers?.auth_user_id !== authUser.user.id) {
        return jsonResponse({ error: 'Forbidden' }, 403);
      }

      if (['paid', 'refunded', 'partially_refunded'].includes(String(order.payment_status || ''))) {
        return jsonResponse({ ignored: true, reason: 'Order already paid' });
      }

      const status = body?.status === 'cancelled' ? 'cancelled' : 'failed';
      const reason = String(
        body?.reason ||
          (status === 'cancelled'
            ? 'Customer closed the Razorpay checkout modal before completing payment.'
            : 'Payment failed at Razorpay gateway.'),
      ).slice(0, 300);

      const gatewayPaymentId = body?.razorpay_payment_id
        ? String(body.razorpay_payment_id).trim()
        : null;

      const paymentPatch: Record<string, unknown> = {
        status,
        failure_reason: reason,
        updated_at: new Date().toISOString(),
      };
      if (gatewayPaymentId) paymentPatch.gateway_payment_id = gatewayPaymentId;

      await adminClient.from('payments').update(paymentPatch).eq('order_id', order.id);
      await adminClient
        .from('orders')
        .update({ payment_status: status, updated_at: new Date().toISOString() })
        .eq('id', order.id)
        .neq('payment_status', 'paid');

      await adminClient.from('order_status_history').insert({
        order_id: order.id,
        previous_status: order.order_status,
        new_status: order.order_status,
        payment_status_snapshot: status,
        note: reason,
      });

      return jsonResponse({ recorded: true, payment_status: status });
    }

    // -------------------------------------------------------------------------
    // 4. SUPER ADMIN REFUND INITIATION (FULL OR PARTIAL)
    // -------------------------------------------------------------------------
    if (action === 'create_refund') {
      if (!orderId) return jsonResponse({ error: 'order_id is required' }, 400);

      const { data: adminProfile } = await adminClient
        .from('admin_profiles')
        .select('id, is_active, roles(role_code)')
        .eq('auth_user_id', authUser.user.id)
        .eq('is_active', true)
        .maybeSingle();

      const roleCode = (adminProfile?.roles as { role_code?: string } | null)?.role_code;
      if (!adminProfile || roleCode !== 'super_admin') {
        return jsonResponse(
          { error: 'Only an active Super Admin can issue Razorpay refunds.' },
          403,
        );
      }

      const { data: order, error: ordErr } = await adminClient
        .from('orders')
        .select('id, order_number, order_status, payment_status, total_amount')
        .eq('id', orderId)
        .single();

      if (ordErr || !order) return jsonResponse({ error: 'Order not found' }, 404);

      const { data: payment } = await adminClient
        .from('payments')
        .select('*')
        .eq('order_id', order.id)
        .eq('gateway', 'razorpay')
        .order('created_at', { ascending: false })
        .limit(1)
        .maybeSingle();

      if (!payment || !payment.gateway_payment_id) {
        return jsonResponse({ error: 'No captured Razorpay payment found for this order.' }, 400);
      }

      const alreadyRefunded = roundCurrency(Number(payment.refunded_amount || 0));
      const remainingRefundable = roundCurrency(Number(payment.amount) - alreadyRefunded);

      if (remainingRefundable <= 0) {
        return jsonResponse({ error: 'This payment has already been fully refunded.' }, 409);
      }

      const requestedAmount =
        body?.amount != null && body?.amount !== ''
          ? roundCurrency(Number(body.amount))
          : remainingRefundable;

      if (!Number.isFinite(requestedAmount) || requestedAmount <= 0 || requestedAmount > remainingRefundable) {
        return jsonResponse(
          {
            error: `Refund amount must be between ₹1 and remaining balance ₹${remainingRefundable.toFixed(2)}.`,
          },
          400,
        );
      }

      const refundType =
        requestedAmount < Number(payment.amount) || alreadyRefunded > 0 ? 'partial' : 'full';
      const reason = String(body?.reason || 'Refund initiated from OUTFIT SENSE Admin Panel').trim();

      const rzpRes = await fetch(
        `https://api.razorpay.com/v1/payments/${payment.gateway_payment_id}/refund`,
        {
          method: 'POST',
          headers: {
            Authorization: `Basic ${basicAuth}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            amount: Math.round(requestedAmount * 100),
            speed: 'normal',
            notes: {
              outfit_sense_order_id: order.id,
              order_number: order.order_number,
              reason,
              initiated_by: adminProfile.id,
            },
          }),
        },
      );

      const rzpRefund = await rzpRes.json();
      if (!rzpRes.ok || !rzpRefund?.id) {
        return jsonResponse(
          { error: rzpRefund?.error?.description || 'Razorpay refund API rejected request' },
          502,
        );
      }

      const refundStatus = rzpRefund.status === 'processed' ? 'processed' : 'pending';
      const { data: insertedRefund, error: refErr } = await adminClient
        .from('refunds')
        .insert({
          order_id: order.id,
          payment_id: payment.id,
          gateway_refund_id: rzpRefund.id,
          gateway_payment_id: payment.gateway_payment_id,
          amount: requestedAmount,
          currency: 'INR',
          refund_type: refundType,
          status: refundStatus,
          reason,
          initiated_by: adminProfile.id,
          gateway_response: rzpRefund,
          processed_at: refundStatus === 'processed' ? new Date().toISOString() : null,
        })
        .select('*')
        .single();

      if (refErr) {
        return jsonResponse({ error: refErr.message }, 500);
      }

      const newRefundedTotal = roundCurrency(alreadyRefunded + requestedAmount);
      const nextPaymentStatus =
        newRefundedTotal >= roundCurrency(Number(payment.amount))
          ? 'refunded'
          : 'partially_refunded';

      await adminClient
        .from('payments')
        .update({
          refunded_amount: newRefundedTotal,
          status: nextPaymentStatus,
          updated_at: new Date().toISOString(),
        })
        .eq('id', payment.id);

      await adminClient
        .from('orders')
        .update({
          payment_status: nextPaymentStatus,
          updated_at: new Date().toISOString(),
        })
        .eq('id', order.id);

      await adminClient.from('order_status_history').insert({
        order_id: order.id,
        previous_status: order.order_status,
        new_status: order.order_status,
        payment_status_snapshot: nextPaymentStatus,
        note: `${refundType === 'full' ? 'Full' : 'Partial'} Razorpay refund ₹${requestedAmount.toFixed(2)} (${rzpRefund.id}): ${reason}`,
        actor_user_id: adminProfile.id,
      });

      await adminClient.from('activity_logs').insert({
        actor_id: adminProfile.id,
        action_type: 'refund_initiated',
        entity_type: 'order',
        entity_id: order.id,
        summary: `Initiated ${refundType} refund ₹${requestedAmount.toFixed(2)} for ${order.order_number} (${rzpRefund.id}).`,
      });

      return jsonResponse({
        refunded: true,
        refund: insertedRefund,
        payment_status: nextPaymentStatus,
        refunded_amount: newRefundedTotal,
      });
    }

    return jsonResponse({ error: 'Unsupported action' }, 400);
  } catch (err) {
    return jsonResponse({ error: err instanceof Error ? err.message : 'Server error' }, 500);
  }
});
