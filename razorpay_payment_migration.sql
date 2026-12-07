-- ============================================================================
-- OUTFIT SENSE — PHASE 4: RAZORPAY PAYMENT GATEWAY MIGRATION (IDEMPOTENT)
-- Run in Supabase SQL Editor after `database_setup.sql` and `checkout_system_migration.sql`
-- (Note: `checkout_system_migration.sql` also includes these Phase 4 additions.)
-- ============================================================================

-- 1. Extend orders.payment_status for full Razorpay & refund lifecycle
ALTER TABLE public.orders
  DROP CONSTRAINT IF EXISTS orders_payment_status_check;
ALTER TABLE public.orders
  ADD CONSTRAINT orders_payment_status_check CHECK (
    payment_status IN (
      'unpaid',
      'pending',
      'processing',
      'authorized',
      'paid',
      'failed',
      'cancelled',
      'refunded',
      'partially_refunded'
    )
  );

-- 2. Extend public.payments with customer reference, signature audit & refund totals
ALTER TABLE public.payments
  ADD COLUMN IF NOT EXISTS customer_id UUID REFERENCES public.customers(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS razorpay_signature TEXT,
  ADD COLUMN IF NOT EXISTS refunded_amount NUMERIC(12, 2) NOT NULL DEFAULT 0.00,
  ADD COLUMN IF NOT EXISTS verified_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS metadata JSONB NOT NULL DEFAULT '{}'::jsonb;

ALTER TABLE public.payments
  DROP CONSTRAINT IF EXISTS payments_method_check;
ALTER TABLE public.payments
  ADD CONSTRAINT payments_method_check CHECK (
    method IN ('upi', 'card', 'credit_card', 'debit_card', 'netbanking', 'wallet', 'emi', 'paylater', 'cod')
  );

ALTER TABLE public.payments
  DROP CONSTRAINT IF EXISTS payments_status_check;
ALTER TABLE public.payments
  ADD CONSTRAINT payments_status_check CHECK (
    status IN ('created', 'pending', 'processing', 'authorized', 'paid', 'failed', 'cancelled', 'refunded', 'partially_refunded')
  );

CREATE UNIQUE INDEX IF NOT EXISTS idx_payments_gateway_payment_unique
  ON public.payments(gateway_payment_id) WHERE gateway_payment_id IS NOT NULL;

-- 3. Verified Razorpay webhook event deduplication & audit log
CREATE TABLE IF NOT EXISTS public.razorpay_webhook_events (
  id                 UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id           TEXT NOT NULL UNIQUE,
  event_type         TEXT NOT NULL,
  gateway_order_id   TEXT,
  gateway_payment_id TEXT,
  order_id           UUID REFERENCES public.orders(id) ON DELETE SET NULL,
  signature_verified BOOLEAN NOT NULL DEFAULT false,
  payload_hash       TEXT NOT NULL,
  payload            JSONB NOT NULL DEFAULT '{}'::jsonb,
  processing_status  TEXT NOT NULL DEFAULT 'received' CHECK (processing_status IN ('received', 'processed', 'ignored', 'failed')),
  error_message      TEXT,
  processed_at       TIMESTAMPTZ,
  created_at         TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_webhook_events_type ON public.razorpay_webhook_events(event_type, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_webhook_events_order ON public.razorpay_webhook_events(order_id);

-- 4. Refunds audit table (full & partial Razorpay refunds initiated by Super Admin)
CREATE TABLE IF NOT EXISTS public.refunds (
  id                 UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id           UUID NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
  payment_id         UUID NOT NULL REFERENCES public.payments(id) ON DELETE CASCADE,
  gateway_refund_id  TEXT UNIQUE,
  gateway_payment_id TEXT,
  amount             NUMERIC(12, 2) NOT NULL CHECK (amount > 0),
  currency           TEXT NOT NULL DEFAULT 'INR',
  refund_type        TEXT NOT NULL DEFAULT 'full' CHECK (refund_type IN ('full', 'partial')),
  status             TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'processed', 'failed')),
  reason             TEXT,
  initiated_by       UUID REFERENCES public.admin_profiles(id) ON DELETE SET NULL,
  gateway_response   JSONB NOT NULL DEFAULT '{}'::jsonb,
  processed_at       TIMESTAMPTZ,
  created_at         TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at         TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_refunds_order ON public.refunds(order_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_refunds_payment ON public.refunds(payment_id);

-- 5. Hardened gateway verification RPC (service_role only)
CREATE OR REPLACE FUNCTION public.verify_gateway_payment_internal(
  p_order_id UUID,
  p_gateway_order_id TEXT,
  p_gateway_payment_id TEXT
)
RETURNS public.orders
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_order public.orders;
  v_payment public.payments;
  v_item RECORD;
  v_var public.product_variants;
  v_prev_status TEXT;
BEGIN
  SELECT * INTO v_order FROM public.orders WHERE id = p_order_id FOR UPDATE;
  IF v_order.id IS NULL THEN
    RAISE EXCEPTION 'Order not found';
  END IF;

  SELECT * INTO v_payment
  FROM public.payments
  WHERE order_id = v_order.id AND gateway = 'razorpay'
  ORDER BY created_at DESC
  LIMIT 1
  FOR UPDATE;

  IF v_payment.id IS NOT NULL
     AND v_payment.gateway_order_id IS NOT NULL
     AND p_gateway_order_id IS NOT NULL
     AND v_payment.gateway_order_id <> p_gateway_order_id
  THEN
    RAISE EXCEPTION 'Razorpay order ID mismatch for order %', v_order.order_number;
  END IF;

  IF v_order.payment_status IN ('paid', 'partially_refunded', 'refunded') THEN
    RETURN v_order;
  END IF;

  FOR v_item IN SELECT * FROM public.order_items WHERE order_id = v_order.id
  LOOP
    SELECT * INTO v_var FROM public.product_variants WHERE id = v_item.variant_id FOR UPDATE;
    IF v_var.stock_quantity < v_item.quantity THEN
      RAISE EXCEPTION 'Stock unavailable during payment verification for SKU %', v_item.sku_snapshot;
    END IF;

    UPDATE public.product_variants
    SET stock_quantity = stock_quantity - v_item.quantity
    WHERE id = v_var.id;

    INSERT INTO public.inventory_movements (
      variant_id, quantity_delta, previous_quantity, new_quantity, reason, notes, reference_type, reference_id
    ) VALUES (
      v_var.id, -v_item.quantity, v_var.stock_quantity, v_var.stock_quantity - v_item.quantity,
      'order_deduction', 'Verified Gateway Payment ' || v_order.order_number, 'order', v_order.id::text
    );
  END LOOP;

  UPDATE public.payments
  SET gateway_order_id = coalesce(p_gateway_order_id, gateway_order_id),
      gateway_payment_id = coalesce(p_gateway_payment_id, gateway_payment_id),
      gateway_signature_verified = true,
      status = 'paid',
      failure_reason = NULL,
      verified_at = coalesce(verified_at, now()),
      updated_at = now()
  WHERE order_id = v_order.id;

  v_prev_status := coalesce(v_order.order_status, 'pending');

  UPDATE public.orders
  SET payment_status = 'paid',
      order_status = CASE WHEN v_order.order_status IN ('pending', 'cancelled') THEN 'confirmed' ELSE v_order.order_status END,
      updated_at = now()
  WHERE id = v_order.id
  RETURNING * INTO v_order;

  INSERT INTO public.order_status_history (
    order_id, previous_status, new_status, payment_status_snapshot, note
  ) VALUES (
    v_order.id, v_prev_status, v_order.order_status, 'paid',
    'Online payment verified via Razorpay signature (' || p_gateway_payment_id || ').'
  );

  IF v_order.coupon_code_snapshot IS NOT NULL THEN
    UPDATE public.coupons SET used_count = used_count + 1 WHERE code = v_order.coupon_code_snapshot;
  END IF;

  DELETE FROM public.cart_items
  WHERE saved_for_later = false
    AND cart_id IN (SELECT id FROM public.carts WHERE customer_id = v_order.customer_id);

  RETURN v_order;
END;
$$;

REVOKE ALL ON FUNCTION public.verify_gateway_payment_internal(UUID, TEXT, TEXT) FROM PUBLIC, anon, authenticated;

-- 6. Guard payment_status & total_amount from non-super-admin manual tampering
CREATE OR REPLACE FUNCTION public.guard_payment_status_update()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF TG_OP = 'UPDATE' AND (
    NEW.payment_status IS DISTINCT FROM OLD.payment_status OR
    NEW.total_amount IS DISTINCT FROM OLD.total_amount
  ) THEN
    IF coalesce(current_setting('request.jwt.claim.role', true), current_setting('role', true)) <> 'service_role'
       AND auth.uid() IS NOT NULL
       AND public.current_admin_role() IS DISTINCT FROM 'super_admin'
    THEN
      RAISE EXCEPTION 'Only Super Admin or verified payment gateway webhooks may modify payment status or order totals.';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_orders_guard_payment_status ON public.orders;
CREATE TRIGGER trg_orders_guard_payment_status
  BEFORE UPDATE ON public.orders
  FOR EACH ROW
  EXECUTE FUNCTION public.guard_payment_status_update();

-- 7. Scoped RLS & Grants for refunds & webhook event audits
ALTER TABLE public.refunds ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.razorpay_webhook_events ENABLE ROW LEVEL SECURITY;

GRANT SELECT ON public.refunds, public.razorpay_webhook_events TO authenticated;
GRANT USAGE ON SCHEMA public TO service_role;
GRANT ALL PRIVILEGES ON ALL TABLES IN SCHEMA public TO service_role;
GRANT ALL PRIVILEGES ON ALL SEQUENCES IN SCHEMA public TO service_role;
GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA public TO service_role;
GRANT EXECUTE ON FUNCTION public.verify_gateway_payment_internal(UUID, TEXT, TEXT) TO service_role;

DROP POLICY IF EXISTS customer_refunds_read_own ON public.refunds;
CREATE POLICY customer_refunds_read_own ON public.refunds
  FOR SELECT TO authenticated
  USING (
    public.has_admin_permission('orders.read') OR
    EXISTS (SELECT 1 FROM public.orders o WHERE o.id = refunds.order_id AND o.customer_id = public.my_customer_id())
  );

DROP POLICY IF EXISTS admin_webhook_events_read ON public.razorpay_webhook_events;
CREATE POLICY admin_webhook_events_read ON public.razorpay_webhook_events
  FOR SELECT TO authenticated
  USING (public.current_admin_role() = 'super_admin' OR public.has_admin_permission('orders.read'));
