-- ============================================================================
-- OUTFIT SENSE — Flipkart-Inspired Buying, Cart, Checkout, Payments & Tracking
-- Consolidated, idempotent PostgreSQL migration extending `database_setup.sql`.
-- Safe to run on top of existing tables in Supabase SQL Editor.
-- ============================================================================

-- ============================================================================
-- 1. SCHEMA EXTENSIONS (CUSTOMERS, ADDRESSES, ORDERS, ITEMS, HISTORY)
-- ============================================================================
ALTER TABLE public.customers
  ADD COLUMN IF NOT EXISTS auth_user_id UUID UNIQUE REFERENCES auth.users(id) ON DELETE SET NULL;

ALTER TABLE public.customer_addresses
  ADD COLUMN IF NOT EXISTS landmark TEXT,
  ADD COLUMN IF NOT EXISTS address_type TEXT NOT NULL DEFAULT 'home';

ALTER TABLE public.customer_addresses
  DROP CONSTRAINT IF EXISTS customer_addresses_address_type_check;
ALTER TABLE public.customer_addresses
  ADD CONSTRAINT customer_addresses_address_type_check CHECK (address_type IN ('home', 'work'));

ALTER TABLE public.orders
  ADD COLUMN IF NOT EXISTS delivery_address_id UUID REFERENCES public.customer_addresses(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS idempotency_key TEXT UNIQUE,
  ADD COLUMN IF NOT EXISTS expected_delivery_date DATE,
  ADD COLUMN IF NOT EXISTS cancel_reason TEXT,
  ADD COLUMN IF NOT EXISTS cancellation_status TEXT NOT NULL DEFAULT 'none';

ALTER TABLE public.orders
  DROP CONSTRAINT IF EXISTS orders_order_status_check;
ALTER TABLE public.orders
  ADD CONSTRAINT orders_order_status_check CHECK (
    order_status IN (
      'pending',
      'confirmed',
      'packing',
      'dispatched',
      'out_for_delivery',
      'delivered',
      'cancelled',
      'return_requested',
      'returned'
    )
  );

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

ALTER TABLE public.orders
  DROP CONSTRAINT IF EXISTS orders_cancellation_status_check;
ALTER TABLE public.orders
  ADD CONSTRAINT orders_cancellation_status_check CHECK (
    cancellation_status IN ('none', 'requested', 'approved', 'rejected')
  );

ALTER TABLE public.order_items
  ADD COLUMN IF NOT EXISTS image_url_snapshot TEXT;

ALTER TABLE public.order_status_history
  ADD COLUMN IF NOT EXISTS actor_customer_id UUID REFERENCES public.customers(id) ON DELETE SET NULL;

-- ============================================================================
-- 2. CARTS, CART_ITEMS, PAYMENTS & RETURN_REQUESTS
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.carts (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  customer_id UUID NOT NULL UNIQUE REFERENCES public.customers(id) ON DELETE CASCADE,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.cart_items (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  cart_id         UUID NOT NULL REFERENCES public.carts(id) ON DELETE CASCADE,
  product_id      UUID NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  variant_id      UUID REFERENCES public.product_variants(id) ON DELETE CASCADE,
  size_code       TEXT NOT NULL,
  colour_name     TEXT DEFAULT '',
  quantity        INTEGER NOT NULL DEFAULT 1 CHECK (quantity > 0),
  saved_for_later BOOLEAN NOT NULL DEFAULT false,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (cart_id, product_id, size_code, colour_name)
);

CREATE INDEX IF NOT EXISTS idx_cart_items_cart ON public.cart_items(cart_id, saved_for_later);

CREATE TABLE IF NOT EXISTS public.payments (
  id                         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id                   UUID NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
  customer_id                UUID REFERENCES public.customers(id) ON DELETE SET NULL,
  gateway                    TEXT NOT NULL CHECK (gateway IN ('razorpay', 'cod')),
  method                     TEXT NOT NULL CHECK (method IN ('upi', 'card', 'credit_card', 'debit_card', 'netbanking', 'wallet', 'emi', 'paylater', 'cod')),
  gateway_order_id           TEXT,
  gateway_payment_id         TEXT,
  razorpay_signature         TEXT,
  gateway_signature_verified BOOLEAN NOT NULL DEFAULT false,
  amount                     NUMERIC(12, 2) NOT NULL CHECK (amount >= 0),
  refunded_amount            NUMERIC(12, 2) NOT NULL DEFAULT 0.00 CHECK (refunded_amount >= 0),
  currency                   TEXT NOT NULL DEFAULT 'INR',
  status                     TEXT NOT NULL DEFAULT 'created' CHECK (status IN ('created', 'pending', 'processing', 'authorized', 'paid', 'failed', 'cancelled', 'refunded', 'partially_refunded')),
  failure_reason             TEXT,
  verified_at                TIMESTAMPTZ,
  metadata                   JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at                 TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at                 TIMESTAMPTZ NOT NULL DEFAULT now()
);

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

CREATE INDEX IF NOT EXISTS idx_payments_order ON public.payments(order_id);
CREATE INDEX IF NOT EXISTS idx_payments_gateway_order ON public.payments(gateway_order_id);
CREATE UNIQUE INDEX IF NOT EXISTS idx_payments_gateway_payment_unique
  ON public.payments(gateway_payment_id) WHERE gateway_payment_id IS NOT NULL;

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

CREATE TABLE IF NOT EXISTS public.return_requests (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id      UUID NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
  order_item_id UUID REFERENCES public.order_items(id) ON DELETE SET NULL,
  customer_id   UUID NOT NULL REFERENCES public.customers(id) ON DELETE CASCADE,
  request_type  TEXT NOT NULL CHECK (request_type IN ('return', 'replace')),
  reason        TEXT NOT NULL,
  notes         TEXT,
  status        TEXT NOT NULL DEFAULT 'requested' CHECK (status IN ('requested', 'approved', 'rejected', 'pickup_scheduled', 'completed')),
  admin_notes   TEXT,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_return_requests_order ON public.return_requests(order_id);
CREATE INDEX IF NOT EXISTS idx_return_requests_customer ON public.return_requests(customer_id);

-- Updated-at triggers (reuse existing set_updated_at if present)
DO $$
DECLARE tbl TEXT;
BEGIN
  FOREACH tbl IN ARRAY ARRAY['carts', 'cart_items', 'payments', 'return_requests']
  LOOP
    EXECUTE format('DROP TRIGGER IF EXISTS trg_%s_updated_at ON public.%I;', tbl, tbl);
    EXECUTE format(
      'CREATE TRIGGER trg_%s_updated_at BEFORE UPDATE ON public.%I FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();',
      tbl, tbl
    );
  END LOOP;
END $$;

-- ============================================================================
-- 3. CUSTOMER IDENTITY HELPERS & SERVER-SIDE CHECKOUT RPCS
-- ============================================================================
CREATE OR REPLACE FUNCTION public.my_customer_id()
RETURNS UUID
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT id
  FROM public.customers
  WHERE auth_user_id = auth.uid()
  LIMIT 1;
$$;

CREATE OR REPLACE FUNCTION public.ensure_customer_profile(
  p_full_name TEXT DEFAULT NULL,
  p_phone TEXT DEFAULT NULL
)
RETURNS public.customers
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_email TEXT;
  v_row public.customers;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  SELECT email INTO v_email FROM auth.users WHERE id = v_uid;

  SELECT * INTO v_row FROM public.customers WHERE auth_user_id = v_uid LIMIT 1;
  IF v_row.id IS NOT NULL THEN
    IF coalesce(trim(p_full_name), '') <> '' OR coalesce(trim(p_phone), '') <> '' THEN
      UPDATE public.customers
      SET full_name = coalesce(nullif(trim(p_full_name), ''), full_name),
          phone     = coalesce(nullif(trim(p_phone), ''), phone)
      WHERE id = v_row.id
      RETURNING * INTO v_row;
    END IF;
    RETURN v_row;
  END IF;

  -- Link existing customer row matching email if created earlier
  SELECT * INTO v_row FROM public.customers WHERE lower(email) = lower(v_email) LIMIT 1;
  IF v_row.id IS NOT NULL THEN
    UPDATE public.customers
    SET auth_user_id = v_uid,
        full_name = coalesce(nullif(trim(p_full_name), ''), full_name),
        phone     = coalesce(nullif(trim(p_phone), ''), phone)
    WHERE id = v_row.id
    RETURNING * INTO v_row;
    RETURN v_row;
  END IF;

  INSERT INTO public.customers (auth_user_id, full_name, email, phone, status)
  VALUES (
    v_uid,
    coalesce(nullif(trim(p_full_name), ''), split_part(coalesce(v_email, 'Guest'), '@', 1)),
    coalesce(v_email, v_uid::text || '@customer.outfitsense.in'),
    nullif(trim(coalesce(p_phone, '')), ''),
    'active'
  )
  RETURNING * INTO v_row;

  RETURN v_row;
END;
$$;

-- Server-side authoritative pricing & coupon validation
CREATE OR REPLACE FUNCTION public.calculate_checkout_quote(
  p_items JSONB,
  p_coupon_code TEXT DEFAULT NULL,
  p_pin_code TEXT DEFAULT NULL
)
RETURNS TABLE (
  subtotal NUMERIC(12, 2),
  product_discount NUMERIC(12, 2),
  coupon_discount NUMERIC(12, 2),
  shipping_fee NUMERIC(12, 2),
  total_amount NUMERIC(12, 2),
  applied_coupon TEXT,
  cod_eligible BOOLEAN
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_elem JSONB;
  v_prod public.products;
  v_var public.product_variants;
  v_qty INTEGER;
  v_unit_mrp NUMERIC(12, 2);
  v_unit_sell NUMERIC(12, 2);
  v_sub NUMERIC(12, 2) := 0;
  v_prod_disc NUMERIC(12, 2) := 0;
  v_coupon public.coupons;
  v_coup_disc NUMERIC(12, 2) := 0;
  v_ship_cfg public.shipping_settings;
  v_ship NUMERIC(12, 2) := 0;
  v_net NUMERIC(12, 2);
  v_cod BOOLEAN := true;
BEGIN
  IF p_items IS NULL OR jsonb_array_length(p_items) = 0 THEN
    RAISE EXCEPTION 'No items supplied for price calculation';
  END IF;

  FOR v_elem IN SELECT * FROM jsonb_array_elements(p_items)
  LOOP
    v_qty := greatest(1, coalesce((v_elem->>'quantity')::integer, 1));
    SELECT * INTO v_prod FROM public.products WHERE id = (v_elem->>'product_id')::uuid AND status = 'active';
    IF v_prod.id IS NULL THEN
      RAISE EXCEPTION 'One or more products are no longer active or available';
    END IF;

    v_unit_mrp := v_prod.mrp;
    v_unit_sell := coalesce(v_prod.discount_price, v_prod.selling_price);

    IF coalesce(v_elem->>'variant_id', '') <> '' THEN
      SELECT * INTO v_var FROM public.product_variants WHERE id = (v_elem->>'variant_id')::uuid AND product_id = v_prod.id;
      IF v_var.id IS NOT NULL THEN
        v_unit_mrp := coalesce(v_var.mrp, v_unit_mrp);
        v_unit_sell := coalesce(v_var.discount_price, v_var.selling_price, v_unit_sell);
      END IF;
    END IF;

    v_sub := v_sub + (v_unit_mrp * v_qty);
    IF v_unit_mrp > v_unit_sell THEN
      v_prod_disc := v_prod_disc + ((v_unit_mrp - v_unit_sell) * v_qty);
    END IF;
  END LOOP;

  v_net := greatest(0, v_sub - v_prod_disc);

  IF coalesce(trim(p_coupon_code), '') <> '' THEN
    SELECT * INTO v_coupon
    FROM public.coupons
    WHERE code = upper(trim(p_coupon_code))
      AND is_active = true
      AND (starts_at IS NULL OR starts_at <= now())
      AND (expires_at IS NULL OR expires_at > now())
      AND (usage_limit IS NULL OR used_count < usage_limit);

    IF v_coupon.id IS NOT NULL AND v_net >= coalesce(v_coupon.min_order_amount, 0) THEN
      IF v_coupon.discount_type = 'percentage' THEN
        v_coup_disc := round((v_net * v_coupon.discount_value) / 100.0, 2);
      ELSE
        v_coup_disc := v_coupon.discount_value;
      END IF;
      IF v_coupon.max_discount_amount IS NOT NULL AND v_coup_disc > v_coupon.max_discount_amount THEN
        v_coup_disc := v_coupon.max_discount_amount;
      END IF;
      v_coup_disc := least(v_net, v_coup_disc);
      applied_coupon := v_coupon.code;
    END IF;
  END IF;

  SELECT * INTO v_ship_cfg FROM public.shipping_settings WHERE singleton_key = 'default' LIMIT 1;
  IF v_ship_cfg.id IS NOT NULL AND v_ship_cfg.is_configured = true THEN
    IF v_ship_cfg.free_shipping_threshold IS NOT NULL AND (v_net - v_coup_disc) >= v_ship_cfg.free_shipping_threshold THEN
      v_ship := 0;
    ELSE
      v_ship := coalesce(v_ship_cfg.standard_shipping_charge, 0);
    END IF;
  ELSE
    -- Standard boutique delivery fallback: Free over ₹2,999, else ₹99
    v_ship := CASE WHEN (v_net - v_coup_disc) >= 2999 THEN 0 ELSE 99 END;
  END IF;

  IF p_pin_code IS NOT NULL AND trim(p_pin_code) !~ '^[1-9][0-9]{5}$' THEN
    v_cod := false;
  END IF;
  IF (v_net - v_coup_disc + v_ship) > 25000 THEN
    v_cod := false;
  END IF;

  RETURN QUERY SELECT
    v_sub,
    v_prod_disc,
    v_coup_disc,
    v_ship,
    greatest(0, (v_net - v_coup_disc) + v_ship),
    applied_coupon,
    v_cod;
END;
$$;

-- Server-side transactional order placement (locks stock, prevents duplicate clicks, verifies address)
CREATE OR REPLACE FUNCTION public.create_customer_order(
  p_items JSONB,
  p_address_id UUID,
  p_payment_method TEXT,
  p_coupon_code TEXT DEFAULT NULL,
  p_idempotency_key TEXT DEFAULT NULL,
  p_clear_cart BOOLEAN DEFAULT true
)
RETURNS public.orders
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_customer public.customers;
  v_addr public.customer_addresses;
  v_existing public.orders;
  v_quote RECORD;
  v_order public.orders;
  v_order_num TEXT;
  v_elem JSONB;
  v_prod public.products;
  v_var public.product_variants;
  v_qty INTEGER;
  v_unit_sell NUMERIC(12, 2);
  v_img_url TEXT;
  v_is_cod BOOLEAN := (p_payment_method = 'cod');
BEGIN
  IF p_payment_method NOT IN ('upi', 'credit_card', 'debit_card', 'netbanking', 'cod') THEN
    RAISE EXCEPTION 'Invalid payment method';
  END IF;

  v_customer := public.ensure_customer_profile(NULL, NULL);

  IF coalesce(trim(p_idempotency_key), '') <> '' THEN
    SELECT * INTO v_existing
    FROM public.orders
    WHERE idempotency_key = trim(p_idempotency_key)
      AND customer_id = v_customer.id
    LIMIT 1;
    IF v_existing.id IS NOT NULL THEN
      RETURN v_existing;
    END IF;
  END IF;

  SELECT * INTO v_addr
  FROM public.customer_addresses
  WHERE id = p_address_id AND customer_id = v_customer.id;
  IF v_addr.id IS NULL THEN
    RAISE EXCEPTION 'Please select a valid delivery address';
  END IF;

  IF v_addr.phone !~ '^[6-9][0-9]{9}$' OR v_addr.pin_code !~ '^[1-9][0-9]{5}$' THEN
    RAISE EXCEPTION 'Address must have a valid 10-digit Indian mobile number and 6-digit PIN code';
  END IF;

  SELECT * INTO v_quote FROM public.calculate_checkout_quote(p_items, p_coupon_code, v_addr.pin_code);

  IF v_is_cod AND NOT v_quote.cod_eligible THEN
    RAISE EXCEPTION 'Cash on Delivery is unavailable for orders over ₹25,000 or invalid PIN code';
  END IF;

  v_order_num := 'OS-ORD-' || to_char(now(), 'YYYYMMDD') || '-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 6));

  INSERT INTO public.orders (
    order_number,
    customer_id,
    customer_name_snapshot,
    customer_email_snapshot,
    customer_phone_snapshot,
    delivery_address_id,
    shipping_address_snapshot,
    order_status,
    payment_status,
    payment_method_label,
    subtotal_amount,
    discount_amount,
    coupon_code_snapshot,
    shipping_amount,
    tax_amount,
    total_amount,
    idempotency_key,
    expected_delivery_date
  ) VALUES (
    v_order_num,
    v_customer.id,
    v_addr.recipient_name,
    v_customer.email,
    v_addr.phone,
    v_addr.id,
    jsonb_build_object(
      'recipient_name', v_addr.recipient_name,
      'phone', v_addr.phone,
      'line1', v_addr.line1,
      'line2', v_addr.line2,
      'landmark', v_addr.landmark,
      'city', v_addr.city,
      'state', v_addr.state,
      'pin_code', v_addr.pin_code,
      'address_type', v_addr.address_type
    ),
    CASE WHEN v_is_cod THEN 'confirmed' ELSE 'pending' END,
    'pending',
    CASE p_payment_method
      WHEN 'cod' THEN 'Cash on Delivery (COD)'
      WHEN 'upi' THEN 'UPI'
      WHEN 'credit_card' THEN 'Credit Card'
      WHEN 'debit_card' THEN 'Debit Card'
      ELSE 'Net Banking'
    END,
    v_quote.subtotal,
    v_quote.product_discount + v_quote.coupon_discount,
    v_quote.applied_coupon,
    v_quote.shipping_fee,
    0,
    v_quote.total_amount,
    nullif(trim(coalesce(p_idempotency_key, '')), ''),
    (current_date + 5)
  )
  RETURNING * INTO v_order;

  FOR v_elem IN SELECT * FROM jsonb_array_elements(p_items)
  LOOP
    v_qty := greatest(1, coalesce((v_elem->>'quantity')::integer, 1));
    SELECT * INTO v_prod FROM public.products WHERE id = (v_elem->>'product_id')::uuid AND status = 'active';

    SELECT * INTO v_var
    FROM public.product_variants
    WHERE id = (v_elem->>'variant_id')::uuid AND product_id = v_prod.id
    FOR UPDATE;

    IF v_var.id IS NULL THEN
      RAISE EXCEPTION 'Selected variant is unavailable for product %', v_prod.title;
    END IF;
    IF v_var.stock_quantity < v_qty THEN
      RAISE EXCEPTION 'Insufficient stock for % (% available)', v_prod.title, v_var.stock_quantity;
    END IF;

    v_unit_sell := coalesce(v_var.discount_price, v_var.selling_price, v_prod.discount_price, v_prod.selling_price);

    SELECT public_url INTO v_img_url
    FROM public.product_images
    WHERE product_id = v_prod.id
    ORDER BY is_primary DESC, display_order ASC
    LIMIT 1;

    INSERT INTO public.order_items (
      order_id,
      product_id,
      variant_id,
      product_title_snapshot,
      sku_snapshot,
      variant_snapshot,
      image_url_snapshot,
      unit_price,
      discount_amount,
      quantity,
      line_total
    ) VALUES (
      v_order.id,
      v_prod.id,
      v_var.id,
      v_prod.title,
      v_var.sku,
      coalesce(v_elem->>'variant_label', v_var.sku),
      v_img_url,
      v_unit_sell,
      0,
      v_qty,
      v_unit_sell * v_qty
    );

    -- Reduce stock immediately only for confirmed COD orders; online gateway orders deduct upon verified confirmation
    IF v_is_cod THEN
      UPDATE public.product_variants
      SET stock_quantity = stock_quantity - v_qty
      WHERE id = v_var.id;

      INSERT INTO public.inventory_movements (
        variant_id,
        quantity_delta,
        previous_quantity,
        new_quantity,
        reason,
        notes,
        reference_type,
        reference_id
      ) VALUES (
        v_var.id,
        -v_qty,
        v_var.stock_quantity,
        v_var.stock_quantity - v_qty,
        'order_deduction',
        'Confirmed COD Order ' || v_order_num,
        'order',
        v_order.id::text
      );
    END IF;
  END LOOP;

  INSERT INTO public.payments (
    order_id,
    customer_id,
    gateway,
    method,
    gateway_signature_verified,
    amount,
    currency,
    status
  ) VALUES (
    v_order.id,
    v_customer.id,
    CASE WHEN v_is_cod THEN 'cod' ELSE 'razorpay' END,
    p_payment_method,
    false,
    v_quote.total_amount,
    'INR',
    'pending'
  );

  INSERT INTO public.order_status_history (
    order_id,
    previous_status,
    new_status,
    payment_status_snapshot,
    note,
    actor_customer_id
  ) VALUES (
    v_order.id,
    NULL,
    v_order.order_status,
    v_order.payment_status,
    CASE WHEN v_is_cod THEN 'Order placed and confirmed via Cash on Delivery.' ELSE 'Order created awaiting payment gateway verification.' END,
    v_customer.id
  );

  IF v_quote.applied_coupon IS NOT NULL AND v_is_cod THEN
    UPDATE public.coupons
    SET used_count = used_count + 1
    WHERE code = v_quote.applied_coupon;
  END IF;

  IF p_clear_cart AND v_is_cod THEN
    DELETE FROM public.cart_items
    WHERE saved_for_later = false
      AND cart_id IN (SELECT id FROM public.carts WHERE customer_id = v_customer.id);
  END IF;

  RETURN v_order;
END;
$$;

-- Server-side gateway verification RPC (invoked exclusively by server Edge Function with service_role)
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

-- Guard payment_status & total_amount from manual modification by non-super-admin users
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

-- Customer Cancellation Request & Return Request RPCs
CREATE OR REPLACE FUNCTION public.request_customer_order_cancel(
  p_order_id UUID,
  p_reason TEXT
)
RETURNS public.orders
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_cid UUID := public.my_customer_id();
  v_order public.orders;
BEGIN
  IF v_cid IS NULL THEN
    RAISE EXCEPTION 'Sign in required';
  END IF;
  SELECT * INTO v_order FROM public.orders WHERE id = p_order_id AND customer_id = v_cid FOR UPDATE;
  IF v_order.id IS NULL THEN
    RAISE EXCEPTION 'Order not found';
  END IF;
  IF v_order.order_status NOT IN ('pending', 'confirmed', 'packing') THEN
    RAISE EXCEPTION 'Orders already dispatched or delivered cannot be cancelled directly';
  END IF;

  UPDATE public.orders
  SET cancellation_status = 'requested',
      cancel_reason = coalesce(nullif(trim(p_reason), ''), 'Customer requested cancellation')
  WHERE id = v_order.id
  RETURNING * INTO v_order;

  INSERT INTO public.order_status_history (
    order_id, previous_status, new_status, payment_status_snapshot, note, actor_customer_id
  ) VALUES (
    v_order.id, v_order.order_status, v_order.order_status, v_order.payment_status,
    'Customer requested cancellation: ' || v_order.cancel_reason, v_cid
  );

  RETURN v_order;
END;
$$;

CREATE OR REPLACE FUNCTION public.submit_customer_return_request(
  p_order_id UUID,
  p_request_type TEXT,
  p_reason TEXT,
  p_notes TEXT DEFAULT NULL
)
RETURNS public.return_requests
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_cid UUID := public.my_customer_id();
  v_order public.orders;
  v_req public.return_requests;
BEGIN
  IF v_cid IS NULL THEN
    RAISE EXCEPTION 'Sign in required';
  END IF;
  IF p_request_type NOT IN ('return', 'replace') THEN
    RAISE EXCEPTION 'Request type must be return or replace';
  END IF;
  SELECT * INTO v_order FROM public.orders WHERE id = p_order_id AND customer_id = v_cid FOR UPDATE;
  IF v_order.id IS NULL THEN
    RAISE EXCEPTION 'Order not found';
  END IF;
  IF v_order.order_status <> 'delivered' THEN
    RAISE EXCEPTION 'Returns or replacements can only be requested after delivery';
  END IF;

  INSERT INTO public.return_requests (order_id, customer_id, request_type, reason, notes, status)
  VALUES (v_order.id, v_cid, p_request_type, trim(p_reason), nullif(trim(coalesce(p_notes, '')), ''), 'requested')
  RETURNING * INTO v_req;

  UPDATE public.orders SET order_status = 'return_requested' WHERE id = v_order.id;

  INSERT INTO public.order_status_history (
    order_id, previous_status, new_status, payment_status_snapshot, note, actor_customer_id
  ) VALUES (
    v_order.id, 'delivered', 'return_requested', v_order.payment_status,
    'Customer requested ' || p_request_type || ': ' || trim(p_reason), v_cid
  );

  RETURN v_req;
END;
$$;

-- ============================================================================
-- 4. RLS & GRANTS FOR CUSTOMER ACCOUNT ACCESS (STRICTLY SCOPED)
-- ============================================================================
ALTER TABLE public.carts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cart_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.refunds ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.razorpay_webhook_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.return_requests ENABLE ROW LEVEL SECURITY;

GRANT SELECT, INSERT, UPDATE, DELETE ON public.carts, public.cart_items, public.return_requests TO authenticated;
GRANT SELECT ON public.payments, public.refunds TO authenticated;
GRANT SELECT ON public.razorpay_webhook_events TO authenticated;
GRANT USAGE ON SCHEMA public TO service_role;
GRANT ALL PRIVILEGES ON ALL TABLES IN SCHEMA public TO service_role;
GRANT ALL PRIVILEGES ON ALL SEQUENCES IN SCHEMA public TO service_role;
GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA public TO service_role;
GRANT EXECUTE ON FUNCTION public.verify_gateway_payment_internal(UUID, TEXT, TEXT) TO service_role;
GRANT EXECUTE ON FUNCTION public.my_customer_id() TO authenticated;
GRANT EXECUTE ON FUNCTION public.ensure_customer_profile(TEXT, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.calculate_checkout_quote(JSONB, TEXT, TEXT) TO authenticated, anon;
GRANT EXECUTE ON FUNCTION public.create_customer_order(JSONB, UUID, TEXT, TEXT, TEXT, BOOLEAN) TO authenticated;
GRANT EXECUTE ON FUNCTION public.request_customer_order_cancel(UUID, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.submit_customer_return_request(UUID, TEXT, TEXT, TEXT) TO authenticated;

-- Customer own profile & addresses
DROP POLICY IF EXISTS customer_self_select ON public.customers;
CREATE POLICY customer_self_select ON public.customers
  FOR SELECT TO authenticated USING (auth_user_id = auth.uid() OR public.has_admin_permission('customers.read'));

DROP POLICY IF EXISTS customer_self_addresses ON public.customer_addresses;
CREATE POLICY customer_self_addresses ON public.customer_addresses
  FOR ALL TO authenticated
  USING (customer_id = public.my_customer_id() OR public.has_admin_permission('customers.read'))
  WITH CHECK (customer_id = public.my_customer_id() OR public.has_admin_permission('customers.write'));

-- Customer carts & cart_items
DROP POLICY IF EXISTS customer_carts_own ON public.carts;
CREATE POLICY customer_carts_own ON public.carts
  FOR ALL TO authenticated
  USING (customer_id = public.my_customer_id() OR public.is_active_admin())
  WITH CHECK (customer_id = public.my_customer_id());

DROP POLICY IF EXISTS customer_cart_items_own ON public.cart_items;
CREATE POLICY customer_cart_items_own ON public.cart_items
  FOR ALL TO authenticated
  USING (
    EXISTS (SELECT 1 FROM public.carts c WHERE c.id = cart_items.cart_id AND (c.customer_id = public.my_customer_id() OR public.is_active_admin()))
  )
  WITH CHECK (
    EXISTS (SELECT 1 FROM public.carts c WHERE c.id = cart_items.cart_id AND c.customer_id = public.my_customer_id())
  );

-- Customer read-only own orders, order_items, status history, payments, invoices, coupons
DROP POLICY IF EXISTS customer_orders_read_own ON public.orders;
CREATE POLICY customer_orders_read_own ON public.orders
  FOR SELECT TO authenticated
  USING (customer_id = public.my_customer_id() OR public.has_admin_permission('orders.read'));

DROP POLICY IF EXISTS customer_order_items_read_own ON public.order_items;
CREATE POLICY customer_order_items_read_own ON public.order_items
  FOR SELECT TO authenticated
  USING (
    EXISTS (SELECT 1 FROM public.orders o WHERE o.id = order_items.order_id AND (o.customer_id = public.my_customer_id() OR public.has_admin_permission('orders.read')))
  );

DROP POLICY IF EXISTS customer_order_history_read_own ON public.order_status_history;
CREATE POLICY customer_order_history_read_own ON public.order_status_history
  FOR SELECT TO authenticated
  USING (
    EXISTS (SELECT 1 FROM public.orders o WHERE o.id = order_status_history.order_id AND (o.customer_id = public.my_customer_id() OR public.has_admin_permission('orders.read')))
  );

DROP POLICY IF EXISTS customer_payments_read_own ON public.payments;
CREATE POLICY customer_payments_read_own ON public.payments
  FOR SELECT TO authenticated
  USING (
    public.has_admin_permission('orders.read') OR
    EXISTS (SELECT 1 FROM public.orders o WHERE o.id = payments.order_id AND o.customer_id = public.my_customer_id())
  );

DROP POLICY IF EXISTS customer_coupons_active_read ON public.coupons;
CREATE POLICY customer_coupons_active_read ON public.coupons
  FOR SELECT TO authenticated
  USING (is_active = true OR public.has_admin_permission('promotions.read'));

DROP POLICY IF EXISTS customer_returns_own ON public.return_requests;
CREATE POLICY customer_returns_own ON public.return_requests
  FOR ALL TO authenticated
  USING (customer_id = public.my_customer_id() OR public.has_admin_permission('orders.read'))
  WITH CHECK (customer_id = public.my_customer_id() OR public.has_admin_permission('orders.write'));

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
