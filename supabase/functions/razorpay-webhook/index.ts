// =============================================================================
// OUTFIT SENSE — Supabase Edge Function: razorpay-webhook
// Receives asynchronous Razorpay webhook notifications, validates raw-body
// X-Razorpay-Signature HMAC-SHA256 via RAZORPAY_WEBHOOK_SECRET, deduplicates
// by event ID in public.razorpay_webhook_events, and reconciles order/payment/refund state.
// =============================================================================
import { createClient } from 'npm:@supabase/supabase-js@2';

function jsonResponse(payload: unknown, status = 200) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

async function computeSha256Hex(input: string): Promise<string> {
  const enc = new TextEncoder();
  const digest = await crypto.subtle.digest('SHA-256', enc.encode(input));
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

async function computeHmacHex(secret: string, rawBody: string): Promise<string> {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey(
    'raw',
    enc.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  );
  const sig = await crypto.subtle.sign('HMAC', key, enc.encode(rawBody));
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

function mapMethod(raw: unknown, cardType: unknown): string {
  const method = String(raw || '').toLowerCase();
  const type = String(cardType || '').toLowerCase();
  if (method === 'upi') return 'upi';
  if (method === 'netbanking') return 'netbanking';
  if (method === 'wallet') return 'wallet';
  if (method === 'emi') return 'emi';
  if (method === 'paylater') return 'paylater';
  if (method === 'card') {
    if (type === 'credit') return 'credit_card';
    if (type === 'debit') return 'debit_card';
    return 'card';
  }
  return 'upi';
}

Deno.serve(async (req) => {
  if (req.method !== 'POST') {
    return jsonResponse({ error: 'Method not allowed' }, 405);
  }

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL') || '';
    const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') || '';
    const webhookSecret = Deno.env.get('RAZORPAY_WEBHOOK_SECRET') || '';

    if (!supabaseUrl || !serviceRoleKey || !webhookSecret) {
      return jsonResponse(
        { error: 'Razorpay webhook secrets are not configured on Edge Functions.' },
        503,
      );
    }

    const rawBody = await req.text();
    const signatureHeader =
      req.headers.get('x-razorpay-signature') || req.headers.get('X-Razorpay-Signature') || '';

    const expectedSignature = await computeHmacHex(webhookSecret, rawBody);
    if (!timingSafeEqual(expectedSignature, signatureHeader.trim())) {
      return jsonResponse({ error: 'Invalid webhook signature' }, 400);
    }

    const payload = JSON.parse(rawBody || '{}') as Record<string, unknown>;
    const payloadHash = await computeSha256Hex(rawBody);
    const eventType = String(payload?.event || 'unknown');
    const eventId =
      req.headers.get('x-razorpay-event-id') ||
      req.headers.get('X-Razorpay-Event-Id') ||
      `hash_${payloadHash.slice(0, 32)}`;

    const payloadNode = (payload?.payload || {}) as Record<string, unknown>;
    const paymentEntity = ((payloadNode?.payment as Record<string, unknown> | undefined)?.entity ||
      null) as Record<string, unknown> | null;
    const orderEntity = ((payloadNode?.order as Record<string, unknown> | undefined)?.entity ||
      null) as Record<string, unknown> | null;
    const refundEntity = ((payloadNode?.refund as Record<string, unknown> | undefined)?.entity ||
      null) as Record<string, unknown> | null;

    const gatewayPaymentId =
      (paymentEntity?.id as string | undefined) ||
      (refundEntity?.payment_id as string | undefined) ||
      null;
    const gatewayOrderId =
      (paymentEntity?.order_id as string | undefined) ||
      (orderEntity?.id as string | undefined) ||
      null;

    const adminClient = createClient(supabaseUrl, serviceRoleKey, {
      auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    });

    // Deduplicate already-processed events cleanly (Razorpay retries on non-2xx)
    const { data: existingEvent } = await adminClient
      .from('razorpay_webhook_events')
      .select('id, processing_status')
      .eq('event_id', eventId)
      .maybeSingle();

    if (existingEvent && existingEvent.processing_status === 'processed') {
      return jsonResponse({ received: true, duplicate: true, event_id: eventId });
    }

    let matchedPayment: Record<string, unknown> | null = null;
    if (gatewayOrderId) {
      const { data } = await adminClient
        .from('payments')
        .select('*')
        .eq('gateway_order_id', gatewayOrderId)
        .order('created_at', { ascending: false })
        .limit(1)
        .maybeSingle();
      matchedPayment = data;
    }

    if (!matchedPayment && gatewayPaymentId) {
      const { data } = await adminClient
        .from('payments')
        .select('*')
        .eq('gateway_payment_id', gatewayPaymentId)
        .order('created_at', { ascending: false })
        .limit(1)
        .maybeSingle();
      matchedPayment = data;
    }

    let orderId = (matchedPayment?.order_id as string | undefined) || null;
    const notesOrderId =
      ((paymentEntity?.notes as Record<string, unknown> | undefined)?.outfit_sense_order_id as
        | string
        | undefined) ||
      ((orderEntity?.notes as Record<string, unknown> | undefined)?.outfit_sense_order_id as
        | string
        | undefined) ||
      null;

    if (!orderId && notesOrderId) {
      orderId = notesOrderId;
    }

    await adminClient.from('razorpay_webhook_events').upsert(
      {
        event_id: eventId,
        event_type: eventType,
        gateway_order_id: gatewayOrderId,
        gateway_payment_id: gatewayPaymentId,
        order_id: orderId,
        signature_verified: true,
        payload_hash: payloadHash,
        payload,
        processing_status: 'received',
      },
      { onConflict: 'event_id' },
    );

    if (!orderId) {
      await adminClient
        .from('razorpay_webhook_events')
        .update({
          processing_status: 'ignored',
          error_message: 'No matching OUTFIT SENSE order found for webhook event.',
          processed_at: new Date().toISOString(),
        })
        .eq('event_id', eventId);

      return jsonResponse({ received: true, ignored: true });
    }

    const { data: order } = await adminClient
      .from('orders')
      .select('id, order_number, order_status, payment_status, total_amount')
      .eq('id', orderId)
      .single();

    if (!order) {
      await adminClient
        .from('razorpay_webhook_events')
        .update({
          processing_status: 'ignored',
          error_message: 'Referenced order no longer exists.',
          processed_at: new Date().toISOString(),
        })
        .eq('event_id', eventId);

      return jsonResponse({ received: true, ignored: true });
    }

    // -------------------------------------------------------------------------
    // Reconcile verified payment lifecycle events
    // -------------------------------------------------------------------------
    if (eventType === 'payment.authorized') {
      if (!['paid', 'refunded', 'partially_refunded'].includes(String(order.payment_status))) {
        await adminClient
          .from('payments')
          .update({
            gateway_payment_id: gatewayPaymentId,
            status: 'authorized',
            updated_at: new Date().toISOString(),
          })
          .eq('order_id', order.id);

        await adminClient
          .from('orders')
          .update({ payment_status: 'authorized', updated_at: new Date().toISOString() })
          .eq('id', order.id);
      }
    } else if (eventType === 'payment.captured' || eventType === 'order.paid') {
      const paidPaise = Number(paymentEntity?.amount || orderEntity?.amount_paid || 0);
      const expectedPaise = Math.round(Number(order.total_amount) * 100);
      if (paidPaise > 0 && paidPaise !== expectedPaise) {
        await adminClient
          .from('razorpay_webhook_events')
          .update({
            processing_status: 'failed',
            error_message: `Webhook paid amount ${paidPaise} != expected ${expectedPaise}`,
            processed_at: new Date().toISOString(),
          })
          .eq('event_id', eventId);

        return jsonResponse({ error: 'Amount mismatch' }, 400);
      }

      if (paymentEntity) {
        const card = (paymentEntity.card || {}) as Record<string, unknown>;
        await adminClient
          .from('payments')
          .update({
            method: mapMethod(paymentEntity.method, card.type),
            verified_at: new Date().toISOString(),
            metadata: {
              rzp_status: paymentEntity.status || 'captured',
              method: paymentEntity.method || null,
              bank: paymentEntity.bank || null,
              wallet: paymentEntity.wallet || null,
              source: 'webhook',
            },
            updated_at: new Date().toISOString(),
          })
          .eq('order_id', order.id);
      }

      await adminClient.rpc('verify_gateway_payment_internal', {
        p_order_id: order.id,
        p_gateway_order_id: gatewayOrderId || (matchedPayment?.gateway_order_id as string) || '',
        p_gateway_payment_id:
          gatewayPaymentId || (matchedPayment?.gateway_payment_id as string) || '',
      });
    } else if (eventType === 'payment.failed') {
      if (!['paid', 'refunded', 'partially_refunded'].includes(String(order.payment_status))) {
        const reason = String(
          paymentEntity?.error_description ||
            paymentEntity?.error_reason ||
            'Payment failed notification from Razorpay webhook.',
        ).slice(0, 300);

        await adminClient
          .from('payments')
          .update({
            gateway_payment_id: gatewayPaymentId,
            status: 'failed',
            failure_reason: reason,
            updated_at: new Date().toISOString(),
          })
          .eq('order_id', order.id);

        await adminClient
          .from('orders')
          .update({ payment_status: 'failed', updated_at: new Date().toISOString() })
          .eq('id', order.id);

        await adminClient.from('order_status_history').insert({
          order_id: order.id,
          previous_status: order.order_status,
          new_status: order.order_status,
          payment_status_snapshot: 'failed',
          note: `Razorpay webhook reported failure: ${reason}`,
        });
      }
    } else if (
      eventType === 'refund.created' ||
      eventType === 'refund.processed' ||
      eventType === 'refund.failed'
    ) {
      if (refundEntity && matchedPayment) {
        const rzpRefundId = String(refundEntity.id || '');
        const refundAmountRupees = roundCurrency(Number(refundEntity.amount || 0) / 100);
        const mappedRefundStatus =
          eventType === 'refund.processed'
            ? 'processed'
            : eventType === 'refund.failed'
              ? 'failed'
              : 'pending';

        await adminClient.from('refunds').upsert(
          {
            order_id: order.id,
            payment_id: matchedPayment.id,
            gateway_refund_id: rzpRefundId,
            gateway_payment_id: gatewayPaymentId,
            amount: refundAmountRupees > 0 ? refundAmountRupees : Number(matchedPayment.amount),
            currency: 'INR',
            refund_type:
              refundAmountRupees < Number(matchedPayment.amount) ? 'partial' : 'full',
            status: mappedRefundStatus,
            reason:
              ((refundEntity.notes as Record<string, unknown> | undefined)?.reason as
                | string
                | undefined) || `Synced via Razorpay ${eventType}`,
            gateway_response: refundEntity,
            processed_at: mappedRefundStatus === 'processed' ? new Date().toISOString() : null,
            updated_at: new Date().toISOString(),
          },
          { onConflict: 'gateway_refund_id' },
        );

        if (mappedRefundStatus !== 'failed') {
          const { data: processedRefunds } = await adminClient
            .from('refunds')
            .select('amount, status')
            .eq('payment_id', matchedPayment.id)
            .in('status', ['pending', 'processed']);

          const totalRefunded = roundCurrency(
            (processedRefunds || []).reduce((acc, r) => acc + Number(r.amount || 0), 0),
          );
          const nextStatus =
            totalRefunded >= roundCurrency(Number(matchedPayment.amount))
              ? 'refunded'
              : totalRefunded > 0
                ? 'partially_refunded'
                : 'paid';

          await adminClient
            .from('payments')
            .update({
              refunded_amount: totalRefunded,
              status: nextStatus,
              updated_at: new Date().toISOString(),
            })
            .eq('id', matchedPayment.id);

          await adminClient
            .from('orders')
            .update({ payment_status: nextStatus, updated_at: new Date().toISOString() })
            .eq('id', order.id);
        }
      }
    }

    await adminClient
      .from('razorpay_webhook_events')
      .update({
        processing_status: 'processed',
        processed_at: new Date().toISOString(),
      })
      .eq('event_id', eventId);

    return jsonResponse({ received: true, event_id: eventId, event_type: eventType });
  } catch (err) {
    return jsonResponse({ error: err instanceof Error ? err.message : 'Webhook error' }, 500);
  }
});
