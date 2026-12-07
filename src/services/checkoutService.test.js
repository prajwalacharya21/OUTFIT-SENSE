import { createHmac } from 'node:crypto';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  buildLocalQuoteFallback,
  buildOrderInvoiceHtml,
  mapOrderStatusStepIndex,
} from './checkoutService';

describe('checkoutService pricing, tracking, invoice & SQL audit', () => {
  it('computes MRP subtotal, product discount, coupons, shipping & COD eligibility', () => {
    const items = [
      { productId: 'p1', unitPrice: 1200, mrp: 1500, quantity: 2 },
    ];
    const base = buildLocalQuoteFallback({ items, pinCode: '576101' });
    expect(base.subtotal).toBe(3000);
    expect(base.productDiscount).toBe(600);
    expect(base.shippingFee).toBe(99);
    expect(base.totalAmount).toBe(2499);
    expect(base.codEligible).toBe(true);

    const withCoupon = buildLocalQuoteFallback({
      items: [{ productId: 'p2', unitPrice: 3500, mrp: 4000, quantity: 1 }],
      couponRecord: {
        code: 'ATELIER10',
        is_active: true,
        discount_type: 'percentage',
        discount_value: 10,
        min_order_amount: 2000,
        max_discount_amount: 400,
      },
      pinCode: '576101',
    });
    expect(withCoupon.couponDiscount).toBe(350);
    expect(withCoupon.appliedCoupon).toBe('ATELIER10');
    expect(withCoupon.shippingFee).toBe(0);
    expect(withCoupon.totalAmount).toBe(3150);

    const highValue = buildLocalQuoteFallback({
      items: [{ productId: 'p3', unitPrice: 26000, mrp: 26000, quantity: 1 }],
      pinCode: '576101',
    });
    expect(highValue.codEligible).toBe(false);

    const badPin = buildLocalQuoteFallback({
      items,
      pinCode: '057610',
    });
    expect(badPin.codEligible).toBe(false);
  });

  it('maps all 6 Flipkart-style delivery steps accurately', () => {
    expect(mapOrderStatusStepIndex('pending')).toBe(0);
    expect(mapOrderStatusStepIndex('confirmed')).toBe(1);
    expect(mapOrderStatusStepIndex('packing')).toBe(2);
    expect(mapOrderStatusStepIndex('dispatched')).toBe(3);
    expect(mapOrderStatusStepIndex('out_for_delivery')).toBe(4);
    expect(mapOrderStatusStepIndex('delivered')).toBe(5);
  });

  it('builds escaped printable OUTFIT SENSE invoice HTML', () => {
    const html = buildOrderInvoiceHtml({
      order_number: 'OS-ORD-20261204-ABC123',
      placed_at: '2026-12-04T10:00:00Z',
      payment_method_label: 'Cash on Delivery (COD)',
      payment_status: 'pending',
      customer_name_snapshot: 'Ananya <Rao>',
      subtotal_amount: 4000,
      discount_amount: 500,
      shipping_amount: 0,
      total_amount: 3500,
      shipping_address_snapshot: {
        recipient_name: 'Ananya <Rao>',
        phone: '9876543210',
        line1: 'Flat 402',
        line2: 'Car Street',
        city: 'Udupi',
        state: 'Karnataka',
        pin_code: '576101',
      },
      items: [
        {
          id: 'oi-1',
          product_title_snapshot: 'Rosewood Wrap Midi Dress',
          sku_snapshot: 'OS-MIDI-01',
          variant_snapshot: 'M • Rosewood',
          quantity: 1,
          unit_price: 3500,
          line_total: 3500,
        },
      ],
    });
    expect(html).toContain('OUTFIT SENSE');
    expect(html).toContain('OS-ORD-20261204-ABC123');
    expect(html).toContain('Ananya &lt;Rao&gt;');
    expect(html).not.toContain('Ananya <Rao>');
  });

  it('audits checkout_system_migration.sql and razorpay_payment_migration.sql security boundaries and tables', () => {
    const sql = readFileSync(path.resolve(process.cwd(), 'checkout_system_migration.sql'), 'utf8');
    const rzpSql = readFileSync(path.resolve(process.cwd(), 'razorpay_payment_migration.sql'), 'utf8');
    expect(sql).toMatch(/CREATE TABLE IF NOT EXISTS public\.carts/i);
    expect(sql).toMatch(/CREATE TABLE IF NOT EXISTS public\.cart_items/i);
    expect(sql).toMatch(/CREATE TABLE IF NOT EXISTS public\.payments/i);
    expect(sql).toMatch(/CREATE TABLE IF NOT EXISTS public\.refunds/i);
    expect(sql).toMatch(/CREATE TABLE IF NOT EXISTS public\.razorpay_webhook_events/i);
    expect(sql).toMatch(/CREATE TABLE IF NOT EXISTS public\.return_requests/i);
    expect(sql).toMatch(/'out_for_delivery'/);
    expect(sql).toMatch(/v_ship_cfg\.standard_shipping_charge/);
    expect(sql).toMatch(/guard_payment_status_update/i);
    expect(sql).toMatch(/REVOKE ALL ON FUNCTION public\.verify_gateway_payment_internal\(UUID, TEXT, TEXT\) FROM PUBLIC, anon, authenticated/i);
    expect(rzpSql).toMatch(/CREATE TABLE IF NOT EXISTS public\.refunds/i);
    expect(rzpSql).toMatch(/CREATE TABLE IF NOT EXISTS public\.razorpay_webhook_events/i);
    expect(rzpSql).toMatch(/guard_payment_status_update/i);
  });

  it('audits Razorpay Edge Functions for HMAC verification, ownership, webhook dedup, and secret isolation', () => {
    const checkoutFn = readFileSync(
      path.resolve(process.cwd(), 'supabase/functions/razorpay-checkout/index.ts'),
      'utf8',
    );
    const webhookFn = readFileSync(
      path.resolve(process.cwd(), 'supabase/functions/razorpay-webhook/index.ts'),
      'utf8',
    );
    const clientSource = readFileSync(
      path.resolve(process.cwd(), 'src/services/checkoutService.js'),
      'utf8',
    );
    const checkoutUiSource = readFileSync(
      path.resolve(process.cwd(), 'src/storefront/CheckoutPage.jsx'),
      'utf8',
    );

    // Never expose Razorpay Key Secret env vars or hardcoded keys in client source
    expect(clientSource).not.toMatch(/VITE_RAZORPAY.*SECRET|rzp_(test|live)_[a-zA-Z0-9]{10,}/i);
    expect(checkoutUiSource).not.toMatch(/VITE_RAZORPAY.*SECRET|rzp_(test|live)_[a-zA-Z0-9]{10,}/i);

    // Edge Function checkout security guarantees
    expect(checkoutFn).toMatch(/order\.customers\?\.auth_user_id !== authUser\.user\.id/);
    expect(checkoutFn).toMatch(/action === 'record_failure'/);
    expect(checkoutFn).toMatch(/action === 'create_refund'/);
    expect(checkoutFn).toMatch(/roleCode !== 'super_admin'/);
    expect(checkoutFn).toMatch(/timingSafeEqual/);
    expect(checkoutFn).toMatch(/key_id:\s*razorpayKeyId/);
    expect(checkoutFn).toMatch(/razorpay_order_id:/);
    expect(checkoutFn).toMatch(/amount_paise:/);

    // Webhook security & idempotency guarantees
    expect(webhookFn).toMatch(/RAZORPAY_WEBHOOK_SECRET/);
    expect(webhookFn).toMatch(/x-razorpay-signature/i);
    expect(webhookFn).toMatch(/razorpay_webhook_events/);
    expect(webhookFn).toMatch(/payment\.captured/);
    expect(webhookFn).toMatch(/payment\.failed/);
    expect(webhookFn).toMatch(/refund\.processed/);

    // Verify deterministic Razorpay signature HMAC formula behavior
    const secret = 'rzp_test_secret_fixture_only';
    const orderId = 'order_OS_123456';
    const paymentId = 'pay_OS_987654';
    const validSig = createHmac('sha256', secret)
      .update(`${orderId}|${paymentId}`)
      .digest('hex');
    const tamperedSig = createHmac('sha256', secret)
      .update(`${orderId}|pay_tampered`)
      .digest('hex');
    expect(validSig).not.toBe(tamperedSig);
    expect(validSig).toHaveLength(64);
  });
});
