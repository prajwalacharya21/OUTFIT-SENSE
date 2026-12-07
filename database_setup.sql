-- ============================================================================
-- OUTFIT SENSE — Phase 1 Consolidated Supabase PostgreSQL Setup
-- ============================================================================
-- File: database_setup.sql
-- Purpose: Complete database schema, constraints, indexes, triggers, functions,
--          Row Level Security (RLS), Supabase Storage buckets/policies,
--          essential seed records, and verification queries for OUTFIT SENSE.
--
-- IMPORTANT EXECUTION RULES:
--   1. Execute this file manually in the Supabase Dashboard -> SQL Editor.
--   2. Do NOT store passwords or service-role keys in frontend code.
--   3. Do NOT insert fake auth.users rows in SQL. Create the first Super Admin
--      via Supabase Dashboard -> Authentication -> Users, then assign their
--      admin_profiles row using the documented procedure in the final section.
--   4. Currency uses NUMERIC(12,2) (INR); primary keys use UUID; timestamps use
--      TIMESTAMPTZ.
-- ============================================================================

-- ============================================================================
-- SECTION 1: EXTENSIONS
-- ============================================================================
CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- ============================================================================
-- SECTION 2: TRIGGER UTILITY FUNCTION
-- ============================================================================
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

-- ============================================================================
-- SECTION 3: IDENTITY, ROLES, PERMISSIONS & ACTIVITY TRACKING
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.roles (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code        TEXT NOT NULL UNIQUE CHECK (code IN ('super_admin', 'store_manager', 'fulfillment_support')),
  name        TEXT NOT NULL,
  description TEXT,
  is_system   BOOLEAN NOT NULL DEFAULT true,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.permissions (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code        TEXT NOT NULL UNIQUE,
  module      TEXT NOT NULL,
  description TEXT NOT NULL,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.role_permissions (
  role_id       UUID NOT NULL REFERENCES public.roles(id) ON DELETE CASCADE,
  permission_id UUID NOT NULL REFERENCES public.permissions(id) ON DELETE CASCADE,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (role_id, permission_id)
);

CREATE TABLE IF NOT EXISTS public.admin_profiles (
  id            UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email         TEXT NOT NULL UNIQUE,
  full_name     TEXT NOT NULL,
  employee_code TEXT UNIQUE,
  role_id       UUID NOT NULL REFERENCES public.roles(id) ON DELETE RESTRICT,
  is_active     BOOLEAN NOT NULL DEFAULT true,
  last_login_at TIMESTAMPTZ,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_admin_profiles_role_id ON public.admin_profiles(role_id);
CREATE INDEX IF NOT EXISTS idx_admin_profiles_active ON public.admin_profiles(is_active);

CREATE TABLE IF NOT EXISTS public.activity_logs (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_user_id UUID REFERENCES public.admin_profiles(id) ON DELETE SET NULL,
  actor_email   TEXT,
  actor_role    TEXT,
  action        TEXT NOT NULL,
  entity_type   TEXT NOT NULL,
  entity_id     TEXT,
  metadata      JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_activity_logs_created_at ON public.activity_logs(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_activity_logs_entity ON public.activity_logs(entity_type, entity_id);
CREATE INDEX IF NOT EXISTS idx_activity_logs_actor ON public.activity_logs(actor_user_id);

CREATE TABLE IF NOT EXISTS public.admin_notifications (
  id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  recipient_role_code TEXT REFERENCES public.roles(code) ON DELETE CASCADE,
  title               TEXT NOT NULL,
  message             TEXT NOT NULL,
  severity            TEXT NOT NULL DEFAULT 'info' CHECK (severity IN ('info', 'warning', 'critical')),
  entity_type         TEXT,
  entity_id           TEXT,
  is_read             BOOLEAN NOT NULL DEFAULT false,
  read_at             TIMESTAMPTZ,
  created_at          TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_admin_notifications_unread ON public.admin_notifications(is_read, created_at DESC);

-- ============================================================================
-- SECTION 4: SECURITY HELPER FUNCTIONS (RLS & PERMISSION CHECKS)
-- ============================================================================
CREATE OR REPLACE FUNCTION public.is_active_admin()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.admin_profiles ap
    WHERE ap.id = auth.uid()
      AND ap.is_active = true
  );
$$;

CREATE OR REPLACE FUNCTION public.current_admin_role()
RETURNS TEXT
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT r.code
  FROM public.admin_profiles ap
  JOIN public.roles r ON r.id = ap.role_id
  WHERE ap.id = auth.uid()
    AND ap.is_active = true
  LIMIT 1;
$$;

CREATE OR REPLACE FUNCTION public.has_admin_permission(p_permission_code TEXT)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.admin_profiles ap
    JOIN public.roles r ON r.id = ap.role_id
    JOIN public.role_permissions rp ON rp.role_id = r.id
    JOIN public.permissions p ON p.id = rp.permission_id
    WHERE ap.id = auth.uid()
      AND ap.is_active = true
      AND (r.code = 'super_admin' OR p.code = p_permission_code)
  );
$$;

CREATE OR REPLACE FUNCTION public.get_my_admin_context()
RETURNS TABLE (
  id UUID,
  email TEXT,
  full_name TEXT,
  employee_code TEXT,
  role_code TEXT,
  role_name TEXT,
  is_active BOOLEAN,
  permissions TEXT[]
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT
    ap.id,
    ap.email,
    ap.full_name,
    ap.employee_code,
    r.code AS role_code,
    r.name AS role_name,
    ap.is_active,
    CASE
      WHEN r.code = 'super_admin' THEN ARRAY(SELECT p.code FROM public.permissions p ORDER BY p.code)
      ELSE ARRAY(
        SELECT p.code
        FROM public.role_permissions rp
        JOIN public.permissions p ON p.id = rp.permission_id
        WHERE rp.role_id = r.id
        ORDER BY p.code
      )
    END AS permissions
  FROM public.admin_profiles ap
  JOIN public.roles r ON r.id = ap.role_id
  WHERE ap.id = auth.uid()
    AND ap.is_active = true
  LIMIT 1;
$$;

-- Prevent non-super-admins from self-assigning roles and block self-lockout
CREATE OR REPLACE FUNCTION public.guard_admin_profile_changes()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_actor_id UUID := auth.uid();
  v_new_role_code TEXT;
BEGIN
  -- Allow direct SQL Editor / postgres superuser migrations when auth.uid() IS NULL
  IF v_actor_id IS NULL THEN
    RETURN NEW;
  END IF;

  IF TG_OP = 'UPDATE'
     AND NEW.id = v_actor_id
     AND NEW.role_id = OLD.role_id
     AND NEW.is_active = OLD.is_active
     AND NEW.email = OLD.email
     AND NEW.full_name = OLD.full_name
     AND NEW.employee_code IS NOT DISTINCT FROM OLD.employee_code
  THEN
    RETURN NEW;
  END IF;

  IF NOT public.has_admin_permission('staff.manage') THEN
    RAISE EXCEPTION 'Forbidden: staff.manage permission required to modify admin profiles';
  END IF;

  IF TG_OP = 'UPDATE' AND NEW.id = v_actor_id THEN
    SELECT code INTO v_new_role_code FROM public.roles WHERE id = NEW.role_id;
    IF NEW.is_active = false THEN
      RAISE EXCEPTION 'Cannot deactivate your own active Super Admin account';
    END IF;
    IF v_new_role_code <> 'super_admin' THEN
      RAISE EXCEPTION 'Cannot demote your own active Super Admin role';
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_guard_admin_profile_changes ON public.admin_profiles;
CREATE TRIGGER trg_guard_admin_profile_changes
  BEFORE INSERT OR UPDATE ON public.admin_profiles
  FOR EACH ROW
  EXECUTE FUNCTION public.guard_admin_profile_changes();

-- ============================================================================
-- SECTION 5: BRAND, WEBSITE, SHIPPING & GST TAX CONFIGURATION
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.brand_profile (
  id                   UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  singleton_key        TEXT NOT NULL UNIQUE DEFAULT 'default' CHECK (singleton_key = 'default'),
  brand_name           TEXT NOT NULL DEFAULT 'OUTFIT SENSE',
  tagline              TEXT,
  description          TEXT,
  logo_url             TEXT,
  logo_storage_path    TEXT,
  favicon_url          TEXT,
  favicon_storage_path TEXT,
  support_email        TEXT,
  support_phone        TEXT,
  whatsapp_number      TEXT,
  social_links         JSONB NOT NULL DEFAULT '{}'::jsonb,
  updated_by           UUID REFERENCES public.admin_profiles(id) ON DELETE SET NULL,
  created_at           TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at           TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.store_settings (
  id                      UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  singleton_key           TEXT NOT NULL UNIQUE DEFAULT 'default' CHECK (singleton_key = 'default'),
  store_name              TEXT NOT NULL DEFAULT 'OUTFIT SENSE',
  support_email           TEXT,
  support_phone           TEXT,
  whatsapp_contact        TEXT,
  store_address           TEXT DEFAULT 'Udupi, Karnataka, India',
  currency_code           TEXT NOT NULL DEFAULT 'INR' CHECK (currency_code = 'INR'),
  currency_symbol         TEXT NOT NULL DEFAULT '₹',
  default_seo_title       TEXT,
  default_seo_description TEXT,
  announcement_text       TEXT,
  announcement_active     BOOLEAN NOT NULL DEFAULT false,
  social_links            JSONB NOT NULL DEFAULT '{}'::jsonb,
  updated_by              UUID REFERENCES public.admin_profiles(id) ON DELETE SET NULL,
  created_at              TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at              TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.shipping_settings (
  id                        UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  singleton_key             TEXT NOT NULL UNIQUE DEFAULT 'default' CHECK (singleton_key = 'default'),
  dispatch_location         TEXT DEFAULT 'Udupi, Karnataka',
  return_address            TEXT,
  serviceable_regions_mode  TEXT NOT NULL DEFAULT 'unconfigured' CHECK (serviceable_regions_mode IN ('unconfigured', 'selected_regions', 'all_india')),
  serviceable_regions_notes TEXT DEFAULT 'Delivery coverage and courier partner are not yet confirmed.',
  standard_shipping_charge  NUMERIC(12, 2) NOT NULL DEFAULT 0.00 CHECK (standard_shipping_charge >= 0),
  free_shipping_threshold   NUMERIC(12, 2) CHECK (free_shipping_threshold IS NULL OR free_shipping_threshold >= 0),
  shipping_methods          JSONB NOT NULL DEFAULT '[]'::jsonb,
  dispatch_notes            TEXT,
  is_configured             BOOLEAN NOT NULL DEFAULT false,
  updated_by                UUID REFERENCES public.admin_profiles(id) ON DELETE SET NULL,
  created_at                TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at                TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.tax_settings (
  id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  singleton_key       TEXT NOT NULL UNIQUE DEFAULT 'default' CHECK (singleton_key = 'default'),
  is_gst_registered   BOOLEAN NOT NULL DEFAULT false,
  is_configured       BOOLEAN NOT NULL DEFAULT false,
  legal_business_name TEXT,
  gstin               TEXT CHECK (gstin IS NULL OR gstin ~ '^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$'),
  state_code          TEXT,
  default_cgst_rate   NUMERIC(5, 2) CHECK (default_cgst_rate IS NULL OR (default_cgst_rate >= 0 AND default_cgst_rate <= 50)),
  default_sgst_rate   NUMERIC(5, 2) CHECK (default_sgst_rate IS NULL OR (default_sgst_rate >= 0 AND default_sgst_rate <= 50)),
  default_igst_rate   NUMERIC(5, 2) CHECK (default_igst_rate IS NULL OR (default_igst_rate >= 0 AND default_igst_rate <= 50)),
  default_hsn         TEXT,
  effective_from      DATE,
  verification_notes  TEXT DEFAULT 'Unconfigured — confirm GST registration status and verified rates before enabling tax invoices.',
  updated_by          UUID REFERENCES public.admin_profiles(id) ON DELETE SET NULL,
  created_at          TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at          TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ============================================================================
-- SECTION 6: CATALOGUE, LOOKUPS, VARIANTS & PRICING
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.categories (
  id                 UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  parent_id          UUID REFERENCES public.categories(id) ON DELETE RESTRICT,
  name               TEXT NOT NULL,
  slug               TEXT NOT NULL UNIQUE,
  description        TEXT,
  image_url          TEXT,
  image_storage_path TEXT,
  display_order      INTEGER NOT NULL DEFAULT 0,
  is_active          BOOLEAN NOT NULL DEFAULT true,
  created_at         TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at         TIMESTAMPTZ NOT NULL DEFAULT now(),
  CHECK (parent_id IS DISTINCT FROM id)
);

CREATE INDEX IF NOT EXISTS idx_categories_parent_order ON public.categories(parent_id, display_order);

CREATE TABLE IF NOT EXISTS public.collections (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name          TEXT NOT NULL,
  slug          TEXT NOT NULL UNIQUE,
  description   TEXT,
  display_order INTEGER NOT NULL DEFAULT 0,
  is_active     BOOLEAN NOT NULL DEFAULT true,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.fabrics (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name          TEXT NOT NULL UNIQUE,
  description   TEXT,
  care_guidance TEXT,
  is_active     BOOLEAN NOT NULL DEFAULT true,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.occasions (
  id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name       TEXT NOT NULL UNIQUE,
  slug       TEXT NOT NULL UNIQUE,
  is_active  BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.sizes (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code          TEXT NOT NULL UNIQUE,
  label         TEXT NOT NULL,
  is_custom     BOOLEAN NOT NULL DEFAULT false,
  display_order INTEGER NOT NULL DEFAULT 0,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.colours (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name          TEXT NOT NULL UNIQUE,
  hex_code      TEXT CHECK (hex_code IS NULL OR hex_code ~ '^#[0-9A-Fa-f]{6}$'),
  display_order INTEGER NOT NULL DEFAULT 0,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.size_charts (
  id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name         TEXT NOT NULL UNIQUE,
  category_id  UUID REFERENCES public.categories(id) ON DELETE SET NULL,
  unit         TEXT NOT NULL DEFAULT 'inches' CHECK (unit IN ('inches', 'cm')),
  measurements JSONB NOT NULL DEFAULT '[]'::jsonb,
  notes        TEXT,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at   TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.products (
  id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  category_id       UUID NOT NULL REFERENCES public.categories(id) ON DELETE RESTRICT,
  fabric_id         UUID REFERENCES public.fabrics(id) ON DELETE SET NULL,
  occasion_id       UUID REFERENCES public.occasions(id) ON DELETE SET NULL,
  size_chart_id     UUID REFERENCES public.size_charts(id) ON DELETE SET NULL,
  title             TEXT NOT NULL,
  slug              TEXT NOT NULL UNIQUE,
  sku               TEXT NOT NULL UNIQUE,
  description       TEXT NOT NULL,
  fabric_details    TEXT,
  occasion_notes    TEXT,
  care_instructions TEXT,
  hsn_code          TEXT,
  mrp               NUMERIC(12, 2) NOT NULL CHECK (mrp > 0),
  selling_price     NUMERIC(12, 2) NOT NULL CHECK (selling_price > 0 AND selling_price <= mrp),
  discount_price    NUMERIC(12, 2) CHECK (discount_price IS NULL OR (discount_price > 0 AND discount_price < selling_price)),
  status            TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'active', 'archived')),
  is_new_arrival    BOOLEAN NOT NULL DEFAULT false,
  is_bestseller     BOOLEAN NOT NULL DEFAULT false,
  seo_title         TEXT,
  seo_description   TEXT,
  created_by        UUID REFERENCES public.admin_profiles(id) ON DELETE SET NULL,
  updated_by        UUID REFERENCES public.admin_profiles(id) ON DELETE SET NULL,
  created_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at        TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_products_category_status ON public.products(category_id, status);
CREATE INDEX IF NOT EXISTS idx_products_status_created ON public.products(status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_products_flags ON public.products(is_new_arrival, is_bestseller);

CREATE TABLE IF NOT EXISTS public.product_collections (
  product_id    UUID NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  collection_id UUID NOT NULL REFERENCES public.collections(id) ON DELETE CASCADE,
  display_order INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (product_id, collection_id)
);

CREATE TABLE IF NOT EXISTS public.product_images (
  id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id     UUID NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  colour_id      UUID REFERENCES public.colours(id) ON DELETE SET NULL,
  storage_bucket TEXT NOT NULL DEFAULT 'product-media',
  storage_path   TEXT NOT NULL,
  public_url     TEXT NOT NULL,
  alt_text       TEXT NOT NULL,
  display_order  INTEGER NOT NULL DEFAULT 0,
  is_primary     BOOLEAN NOT NULL DEFAULT false,
  created_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at     TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_product_images_product_order ON public.product_images(product_id, display_order);

CREATE TABLE IF NOT EXISTS public.product_variants (
  id                   UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id           UUID NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  size_id              UUID NOT NULL REFERENCES public.sizes(id) ON DELETE RESTRICT,
  colour_id            UUID NOT NULL REFERENCES public.colours(id) ON DELETE RESTRICT,
  sku                  TEXT NOT NULL UNIQUE,
  mrp                  NUMERIC(12, 2) CHECK (mrp IS NULL OR mrp > 0),
  selling_price        NUMERIC(12, 2) CHECK (selling_price IS NULL OR selling_price > 0),
  discount_price       NUMERIC(12, 2) CHECK (discount_price IS NULL OR discount_price > 0),
  stock_quantity       INTEGER NOT NULL DEFAULT 0 CHECK (stock_quantity >= 0),
  low_stock_threshold  INTEGER NOT NULL DEFAULT 3 CHECK (low_stock_threshold >= 0),
  garment_measurements JSONB,
  status               TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'inactive')),
  created_at           TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at           TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (product_id, size_id, colour_id),
  CHECK (mrp IS NULL OR selling_price IS NULL OR selling_price <= mrp),
  CHECK (discount_price IS NULL OR selling_price IS NULL OR discount_price < selling_price)
);

CREATE INDEX IF NOT EXISTS idx_product_variants_product ON public.product_variants(product_id, status);
CREATE INDEX IF NOT EXISTS idx_product_variants_stock ON public.product_variants(stock_quantity, low_stock_threshold);

-- ============================================================================
-- SECTION 7: INVENTORY SETTINGS, MOVEMENTS & CONCURRENCY-SAFE ADJUSTMENT
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.inventory_settings (
  id                          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  singleton_key               TEXT NOT NULL UNIQUE DEFAULT 'default' CHECK (singleton_key = 'default'),
  default_low_stock_threshold INTEGER NOT NULL DEFAULT 3 CHECK (default_low_stock_threshold >= 0),
  allow_negative_stock        BOOLEAN NOT NULL DEFAULT false CHECK (allow_negative_stock = false),
  updated_by                  UUID REFERENCES public.admin_profiles(id) ON DELETE SET NULL,
  updated_at                  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.inventory_movements (
  id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  variant_id        UUID NOT NULL REFERENCES public.product_variants(id) ON DELETE RESTRICT,
  quantity_delta    INTEGER NOT NULL CHECK (quantity_delta <> 0),
  previous_quantity INTEGER NOT NULL CHECK (previous_quantity >= 0),
  new_quantity      INTEGER NOT NULL CHECK (new_quantity >= 0),
  reason            TEXT NOT NULL CHECK (reason IN ('initial_stock', 'restock', 'damage_writeoff', 'manual_correction', 'return_restock', 'order_deduction', 'order_release')),
  notes             TEXT NOT NULL,
  reference_type    TEXT,
  reference_id      TEXT,
  actor_user_id     UUID REFERENCES public.admin_profiles(id) ON DELETE SET NULL,
  created_at        TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_inventory_movements_variant_created ON public.inventory_movements(variant_id, created_at DESC);

CREATE OR REPLACE FUNCTION public.adjust_variant_stock(
  p_variant_id UUID,
  p_delta INTEGER,
  p_reason TEXT,
  p_notes TEXT
)
RETURNS TABLE (
  variant_id UUID,
  previous_quantity INTEGER,
  new_quantity INTEGER,
  movement_id UUID
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_actor_id UUID := auth.uid();
  v_actor_email TEXT;
  v_actor_role TEXT;
  v_prev_qty INTEGER;
  v_new_qty INTEGER;
  v_threshold INTEGER;
  v_sku TEXT;
  v_movement_id UUID;
BEGIN
  IF v_actor_id IS NULL OR NOT public.has_admin_permission('inventory.write') THEN
    RAISE EXCEPTION 'Forbidden: inventory.write permission required';
  END IF;

  IF p_delta = 0 THEN
    RAISE EXCEPTION 'Stock adjustment delta cannot be zero';
  END IF;

  IF trim(coalesce(p_notes, '')) = '' THEN
    RAISE EXCEPTION 'Adjustment reason notes are required';
  END IF;

  SELECT ap.email, r.code
  INTO v_actor_email, v_actor_role
  FROM public.admin_profiles ap
  JOIN public.roles r ON r.id = ap.role_id
  WHERE ap.id = v_actor_id;

  -- Lock the variant row to prevent concurrent update anomalies
  SELECT pv.stock_quantity, pv.low_stock_threshold, pv.sku
  INTO v_prev_qty, v_threshold, v_sku
  FROM public.product_variants pv
  WHERE pv.id = p_variant_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Product variant % not found', p_variant_id;
  END IF;

  v_new_qty := v_prev_qty + p_delta;
  IF v_new_qty < 0 THEN
    RAISE EXCEPTION 'Cannot reduce stock below 0 (current: %, delta: %)', v_prev_qty, p_delta;
  END IF;

  UPDATE public.product_variants
  SET stock_quantity = v_new_qty,
      updated_at = now()
  WHERE id = p_variant_id;

  INSERT INTO public.inventory_movements (
    variant_id, quantity_delta, previous_quantity, new_quantity, reason, notes, reference_type, actor_user_id
  ) VALUES (
    p_variant_id, p_delta, v_prev_qty, v_new_qty, p_reason, trim(p_notes), 'admin_adjustment', v_actor_id
  )
  RETURNING id INTO v_movement_id;

  INSERT INTO public.activity_logs (
    actor_user_id, actor_email, actor_role, action, entity_type, entity_id, metadata
  ) VALUES (
    v_actor_id, v_actor_email, v_actor_role, 'inventory.adjusted', 'product_variant', p_variant_id::text,
    jsonb_build_object('sku', v_sku, 'delta', p_delta, 'previous_quantity', v_prev_qty, 'new_quantity', v_new_qty, 'reason', p_reason)
  );

  IF v_new_qty <= v_threshold THEN
    INSERT INTO public.admin_notifications (
      recipient_role_code, title, message, severity, entity_type, entity_id
    ) VALUES (
      'store_manager',
      CASE WHEN v_new_qty = 0 THEN 'Out of Stock Variant: ' || v_sku ELSE 'Low Stock Alert: ' || v_sku END,
      format('Variant %s now has %s unit(s) remaining (threshold: %s).', v_sku, v_new_qty, v_threshold),
      CASE WHEN v_new_qty = 0 THEN 'critical' ELSE 'warning' END,
      'product_variant',
      p_variant_id::text
    );
  END IF;

  RETURN QUERY SELECT p_variant_id, v_prev_qty, v_new_qty, v_movement_id;
END;
$$;

-- ============================================================================
-- SECTION 8: COUPONS & PROMOTIONS
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.coupons (
  id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code                TEXT NOT NULL UNIQUE CHECK (code = upper(code)),
  title               TEXT NOT NULL,
  description         TEXT,
  discount_type       TEXT NOT NULL CHECK (discount_type IN ('percentage', 'fixed')),
  discount_value      NUMERIC(12, 2) NOT NULL CHECK (discount_value > 0),
  min_order_amount    NUMERIC(12, 2) NOT NULL DEFAULT 0.00 CHECK (min_order_amount >= 0),
  max_discount_amount NUMERIC(12, 2) CHECK (max_discount_amount IS NULL OR max_discount_amount > 0),
  starts_at           TIMESTAMPTZ,
  expires_at          TIMESTAMPTZ,
  usage_limit         INTEGER CHECK (usage_limit IS NULL OR usage_limit > 0),
  per_customer_limit  INTEGER CHECK (per_customer_limit IS NULL OR per_customer_limit > 0),
  used_count          INTEGER NOT NULL DEFAULT 0 CHECK (used_count >= 0),
  is_active           BOOLEAN NOT NULL DEFAULT false,
  created_by          UUID REFERENCES public.admin_profiles(id) ON DELETE SET NULL,
  created_at          TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at          TIMESTAMPTZ NOT NULL DEFAULT now(),
  CHECK (discount_type <> 'percentage' OR discount_value <= 100),
  CHECK (starts_at IS NULL OR expires_at IS NULL OR expires_at > starts_at)
);

CREATE TABLE IF NOT EXISTS public.coupon_products (
  coupon_id  UUID NOT NULL REFERENCES public.coupons(id) ON DELETE CASCADE,
  product_id UUID NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  PRIMARY KEY (coupon_id, product_id)
);

CREATE TABLE IF NOT EXISTS public.coupon_categories (
  coupon_id   UUID NOT NULL REFERENCES public.coupons(id) ON DELETE CASCADE,
  category_id UUID NOT NULL REFERENCES public.categories(id) ON DELETE CASCADE,
  PRIMARY KEY (coupon_id, category_id)
);

-- ============================================================================
-- SECTION 9: CUSTOMERS, ORDERS & INVOICES (HISTORICAL SNAPSHOT INTEGRITY)
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.customers (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  full_name   TEXT NOT NULL,
  email       TEXT NOT NULL UNIQUE,
  phone       TEXT,
  status      TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'inactive', 'blocked')),
  admin_notes TEXT,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_customers_email ON public.customers(email);
CREATE INDEX IF NOT EXISTS idx_customers_status ON public.customers(status);

CREATE TABLE IF NOT EXISTS public.customer_addresses (
  id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  customer_id    UUID NOT NULL REFERENCES public.customers(id) ON DELETE CASCADE,
  label          TEXT DEFAULT 'Home',
  recipient_name TEXT NOT NULL,
  phone          TEXT NOT NULL,
  line1          TEXT NOT NULL,
  line2          TEXT,
  city           TEXT NOT NULL,
  state          TEXT NOT NULL,
  pin_code       TEXT NOT NULL,
  country        TEXT NOT NULL DEFAULT 'India',
  is_default     BOOLEAN NOT NULL DEFAULT false,
  created_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at     TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_customer_addresses_customer ON public.customer_addresses(customer_id);

CREATE TABLE IF NOT EXISTS public.orders (
  id                        UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_number              TEXT NOT NULL UNIQUE,
  customer_id               UUID REFERENCES public.customers(id) ON DELETE RESTRICT,
  customer_name_snapshot    TEXT NOT NULL,
  customer_email_snapshot   TEXT NOT NULL,
  customer_phone_snapshot   TEXT,
  shipping_address_snapshot JSONB NOT NULL DEFAULT '{}'::jsonb,
  order_status              TEXT NOT NULL DEFAULT 'pending' CHECK (order_status IN ('pending', 'confirmed', 'packing', 'dispatched', 'delivered', 'cancelled', 'return_requested', 'returned')),
  payment_status            TEXT NOT NULL DEFAULT 'unpaid' CHECK (payment_status IN ('unpaid', 'pending', 'authorized', 'paid', 'failed', 'refunded')),
  payment_method_label      TEXT,
  subtotal_amount           NUMERIC(12, 2) NOT NULL CHECK (subtotal_amount >= 0),
  discount_amount           NUMERIC(12, 2) NOT NULL DEFAULT 0.00 CHECK (discount_amount >= 0),
  coupon_code_snapshot      TEXT,
  shipping_amount           NUMERIC(12, 2) NOT NULL DEFAULT 0.00 CHECK (shipping_amount >= 0),
  tax_amount                NUMERIC(12, 2) NOT NULL DEFAULT 0.00 CHECK (tax_amount >= 0),
  total_amount              NUMERIC(12, 2) NOT NULL CHECK (total_amount >= 0),
  admin_notes               TEXT,
  placed_at                 TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_at                TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at                TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_orders_customer ON public.orders(customer_id);
CREATE INDEX IF NOT EXISTS idx_orders_status_placed ON public.orders(order_status, placed_at DESC);
CREATE INDEX IF NOT EXISTS idx_orders_payment_status ON public.orders(payment_status);

CREATE TABLE IF NOT EXISTS public.order_items (
  id                     UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id               UUID NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
  product_id             UUID NOT NULL REFERENCES public.products(id) ON DELETE RESTRICT,
  variant_id             UUID NOT NULL REFERENCES public.product_variants(id) ON DELETE RESTRICT,
  product_title_snapshot TEXT NOT NULL,
  sku_snapshot           TEXT NOT NULL,
  variant_snapshot       TEXT NOT NULL,
  unit_price             NUMERIC(12, 2) NOT NULL CHECK (unit_price >= 0),
  discount_amount        NUMERIC(12, 2) NOT NULL DEFAULT 0.00 CHECK (discount_amount >= 0),
  tax_rate               NUMERIC(5, 2) NOT NULL DEFAULT 0.00 CHECK (tax_rate >= 0),
  cgst_amount            NUMERIC(12, 2) NOT NULL DEFAULT 0.00 CHECK (cgst_amount >= 0),
  sgst_amount            NUMERIC(12, 2) NOT NULL DEFAULT 0.00 CHECK (sgst_amount >= 0),
  igst_amount            NUMERIC(12, 2) NOT NULL DEFAULT 0.00 CHECK (igst_amount >= 0),
  quantity               INTEGER NOT NULL CHECK (quantity > 0),
  line_total             NUMERIC(12, 2) NOT NULL CHECK (line_total >= 0),
  created_at             TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_order_items_order ON public.order_items(order_id);
CREATE INDEX IF NOT EXISTS idx_order_items_variant ON public.order_items(variant_id);

CREATE TABLE IF NOT EXISTS public.order_status_history (
  id                      UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id                UUID NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
  previous_status         TEXT,
  new_status              TEXT NOT NULL,
  payment_status_snapshot TEXT,
  note                    TEXT,
  actor_user_id           UUID REFERENCES public.admin_profiles(id) ON DELETE SET NULL,
  created_at              TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_order_status_history_order ON public.order_status_history(order_id, created_at DESC);

CREATE TABLE IF NOT EXISTS public.invoice_settings (
  id                     UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  singleton_key          TEXT NOT NULL UNIQUE DEFAULT 'default' CHECK (singleton_key = 'default'),
  invoice_prefix         TEXT NOT NULL DEFAULT 'OS-INV',
  next_sequence_number   INTEGER NOT NULL DEFAULT 1 CHECK (next_sequence_number >= 1),
  financial_year_label   TEXT NOT NULL DEFAULT '2026-27',
  is_gst_invoice_enabled BOOLEAN NOT NULL DEFAULT false,
  terms_and_conditions   TEXT,
  updated_by             UUID REFERENCES public.admin_profiles(id) ON DELETE SET NULL,
  created_at             TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at             TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.invoices (
  id                      UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id                UUID NOT NULL UNIQUE REFERENCES public.orders(id) ON DELETE RESTRICT,
  invoice_number          TEXT NOT NULL UNIQUE,
  invoice_type            TEXT NOT NULL DEFAULT 'order_summary' CHECK (invoice_type IN ('order_summary', 'gst_tax_invoice')),
  status                  TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'issued', 'void')),
  seller_name_snapshot    TEXT NOT NULL,
  seller_gstin_snapshot   TEXT,
  seller_address_snapshot TEXT,
  buyer_name_snapshot     TEXT NOT NULL,
  buyer_address_snapshot  JSONB NOT NULL DEFAULT '{}'::jsonb,
  place_of_supply         TEXT,
  subtotal_amount         NUMERIC(12, 2) NOT NULL CHECK (subtotal_amount >= 0),
  discount_amount         NUMERIC(12, 2) NOT NULL DEFAULT 0.00 CHECK (discount_amount >= 0),
  cgst_total              NUMERIC(12, 2) NOT NULL DEFAULT 0.00 CHECK (cgst_total >= 0),
  sgst_total              NUMERIC(12, 2) NOT NULL DEFAULT 0.00 CHECK (sgst_total >= 0),
  igst_total              NUMERIC(12, 2) NOT NULL DEFAULT 0.00 CHECK (igst_total >= 0),
  tax_total               NUMERIC(12, 2) NOT NULL DEFAULT 0.00 CHECK (tax_total >= 0),
  grand_total             NUMERIC(12, 2) NOT NULL CHECK (grand_total >= 0),
  issued_at               TIMESTAMPTZ,
  created_at              TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at              TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.invoice_items (
  id                     UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  invoice_id             UUID NOT NULL REFERENCES public.invoices(id) ON DELETE CASCADE,
  order_item_id          UUID REFERENCES public.order_items(id) ON DELETE RESTRICT,
  product_title_snapshot TEXT NOT NULL,
  sku_snapshot           TEXT NOT NULL,
  variant_snapshot       TEXT NOT NULL,
  hsn_snapshot           TEXT,
  quantity               INTEGER NOT NULL CHECK (quantity > 0),
  unit_price             NUMERIC(12, 2) NOT NULL CHECK (unit_price >= 0),
  discount_amount        NUMERIC(12, 2) NOT NULL DEFAULT 0.00 CHECK (discount_amount >= 0),
  taxable_value          NUMERIC(12, 2) NOT NULL CHECK (taxable_value >= 0),
  tax_rate               NUMERIC(5, 2) NOT NULL DEFAULT 0.00 CHECK (tax_rate >= 0),
  cgst_amount            NUMERIC(12, 2) NOT NULL DEFAULT 0.00 CHECK (cgst_amount >= 0),
  sgst_amount            NUMERIC(12, 2) NOT NULL DEFAULT 0.00 CHECK (sgst_amount >= 0),
  igst_amount            NUMERIC(12, 2) NOT NULL DEFAULT 0.00 CHECK (igst_amount >= 0),
  line_total             NUMERIC(12, 2) NOT NULL CHECK (line_total >= 0)
);

CREATE INDEX IF NOT EXISTS idx_invoice_items_invoice ON public.invoice_items(invoice_id);

-- ============================================================================
-- SECTION 10: BANNERS (ADMIN CMS)
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.banners (
  id                   UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title                TEXT NOT NULL,
  subtitle             TEXT,
  desktop_image_url    TEXT NOT NULL,
  desktop_storage_path TEXT,
  mobile_image_url     TEXT,
  mobile_storage_path  TEXT,
  cta_text             TEXT,
  cta_destination      TEXT,
  display_order        INTEGER NOT NULL DEFAULT 0,
  starts_at            TIMESTAMPTZ,
  ends_at              TIMESTAMPTZ,
  is_active            BOOLEAN NOT NULL DEFAULT false,
  created_by           UUID REFERENCES public.admin_profiles(id) ON DELETE SET NULL,
  created_at           TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at           TIMESTAMPTZ NOT NULL DEFAULT now(),
  CHECK (starts_at IS NULL OR ends_at IS NULL OR ends_at > starts_at)
);

CREATE INDEX IF NOT EXISTS idx_banners_active_order ON public.banners(is_active, display_order);

-- ============================================================================
-- SECTION 11: UPDATED_AT & HISTORICAL INTEGRITY TRIGGERS
-- ============================================================================
DO $$
DECLARE
  tbl TEXT;
  tables TEXT[] := ARRAY[
    'roles', 'admin_profiles', 'brand_profile', 'store_settings',
    'shipping_settings', 'tax_settings', 'categories', 'collections',
    'fabrics', 'occasions', 'size_charts', 'products', 'product_images',
    'product_variants', 'inventory_settings', 'coupons', 'customers',
    'customer_addresses', 'orders', 'invoice_settings', 'invoices', 'banners'
  ];
BEGIN
  FOREACH tbl IN ARRAY tables LOOP
    EXECUTE format('DROP TRIGGER IF EXISTS trg_set_updated_at_%I ON public.%I;', tbl, tbl);
    EXECUTE format(
      'CREATE TRIGGER trg_set_updated_at_%I BEFORE UPDATE ON public.%I FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();',
      tbl, tbl
    );
  END LOOP;
END $$;

-- Log helper callable by authenticated active admins
CREATE OR REPLACE FUNCTION public.log_admin_activity(
  p_action TEXT,
  p_entity_type TEXT,
  p_entity_id TEXT DEFAULT NULL,
  p_metadata JSONB DEFAULT '{}'::jsonb
)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_actor_id UUID := auth.uid();
  v_email TEXT;
  v_role TEXT;
  v_log_id UUID;
BEGIN
  IF v_actor_id IS NULL OR NOT public.is_active_admin() THEN
    RAISE EXCEPTION 'Forbidden: active admin required to write activity logs';
  END IF;

  SELECT ap.email, r.code INTO v_email, v_role
  FROM public.admin_profiles ap
  JOIN public.roles r ON r.id = ap.role_id
  WHERE ap.id = v_actor_id;

  INSERT INTO public.activity_logs (
    actor_user_id, actor_email, actor_role, action, entity_type, entity_id, metadata
  ) VALUES (
    v_actor_id, v_email, v_role, p_action, p_entity_type, p_entity_id,
    coalesce(p_metadata, '{}'::jsonb) - 'password' - 'token' - 'access_token' - 'service_role_key'
  )
  RETURNING id INTO v_log_id;

  RETURN v_log_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.record_admin_login()
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_actor_id UUID := auth.uid();
  v_email TEXT;
  v_role TEXT;
BEGIN
  IF v_actor_id IS NULL OR NOT public.is_active_admin() THEN
    RETURN;
  END IF;

  UPDATE public.admin_profiles
  SET last_login_at = now()
  WHERE id = v_actor_id;

  SELECT ap.email, r.code INTO v_email, v_role
  FROM public.admin_profiles ap
  JOIN public.roles r ON r.id = ap.role_id
  WHERE ap.id = v_actor_id;

  INSERT INTO public.activity_logs (
    actor_user_id, actor_email, actor_role, action, entity_type, entity_id, metadata
  ) VALUES (
    v_actor_id, v_email, v_role, 'auth.login', 'admin_profile', v_actor_id::text, '{}'::jsonb
  );
END;
$$;

-- ============================================================================
-- SECTION 12: ROW LEVEL SECURITY (RLS) & PERMISSION POLICIES
-- ============================================================================
DO $$
DECLARE
  tbl TEXT;
  all_tables TEXT[] := ARRAY[
    'roles', 'permissions', 'role_permissions', 'admin_profiles',
    'activity_logs', 'admin_notifications', 'brand_profile', 'store_settings',
    'shipping_settings', 'tax_settings', 'categories', 'collections',
    'fabrics', 'occasions', 'sizes', 'colours', 'size_charts', 'products',
    'product_collections', 'product_images', 'product_variants',
    'inventory_settings', 'inventory_movements', 'coupons', 'coupon_products',
    'coupon_categories', 'customers', 'customer_addresses', 'orders',
    'order_items', 'order_status_history', 'invoice_settings', 'invoices',
    'invoice_items', 'banners'
  ];
BEGIN
  FOREACH tbl IN ARRAY all_tables LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY;', tbl);
  END LOOP;
END $$;

-- Table, sequence, and function privileges:
-- PostgreSQL checks table GRANTs before evaluating RLS policies.
-- Revoking anon table access keeps unauthenticated requests blocked;
-- granting to authenticated delegates enforcement strictly to the RLS policies below.
REVOKE ALL ON ALL TABLES IN SCHEMA public FROM anon;
GRANT USAGE ON SCHEMA public TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO authenticated;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO authenticated;
GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA public TO authenticated;

-- Roles & Permissions (read by active admins; write by super_admin / staff.manage)
DROP POLICY IF EXISTS roles_select_admin ON public.roles;
CREATE POLICY roles_select_admin ON public.roles FOR SELECT TO authenticated USING (public.is_active_admin());
DROP POLICY IF EXISTS roles_manage_super ON public.roles;
CREATE POLICY roles_manage_super ON public.roles FOR ALL TO authenticated USING (public.has_admin_permission('staff.manage')) WITH CHECK (public.has_admin_permission('staff.manage'));

DROP POLICY IF EXISTS permissions_select_admin ON public.permissions;
CREATE POLICY permissions_select_admin ON public.permissions FOR SELECT TO authenticated USING (public.is_active_admin());

DROP POLICY IF EXISTS role_permissions_select_admin ON public.role_permissions;
CREATE POLICY role_permissions_select_admin ON public.role_permissions FOR SELECT TO authenticated USING (public.is_active_admin());
DROP POLICY IF EXISTS role_permissions_manage ON public.role_permissions;
CREATE POLICY role_permissions_manage ON public.role_permissions FOR ALL TO authenticated USING (public.has_admin_permission('staff.manage')) WITH CHECK (public.has_admin_permission('staff.manage'));

-- Admin Profiles (own profile readable; full directory & mutations require staff.manage)
DROP POLICY IF EXISTS admin_profiles_select ON public.admin_profiles;
CREATE POLICY admin_profiles_select ON public.admin_profiles FOR SELECT TO authenticated
  USING (id = auth.uid() OR public.has_admin_permission('staff.manage'));
DROP POLICY IF EXISTS admin_profiles_manage ON public.admin_profiles;
CREATE POLICY admin_profiles_manage ON public.admin_profiles FOR ALL TO authenticated
  USING (public.has_admin_permission('staff.manage')) WITH CHECK (public.has_admin_permission('staff.manage'));

-- Activity Logs (append-only for active admins; read via audit.read)
DROP POLICY IF EXISTS activity_logs_select ON public.activity_logs;
CREATE POLICY activity_logs_select ON public.activity_logs FOR SELECT TO authenticated
  USING (public.has_admin_permission('audit.read'));
DROP POLICY IF EXISTS activity_logs_insert ON public.activity_logs;
CREATE POLICY activity_logs_insert ON public.activity_logs FOR INSERT TO authenticated
  WITH CHECK (public.is_active_admin() AND actor_user_id = auth.uid());

-- Notifications
DROP POLICY IF EXISTS admin_notifications_select ON public.admin_notifications;
CREATE POLICY admin_notifications_select ON public.admin_notifications FOR SELECT TO authenticated
  USING (public.is_active_admin() AND (recipient_role_code IS NULL OR recipient_role_code = public.current_admin_role() OR public.current_admin_role() = 'super_admin'));
DROP POLICY IF EXISTS admin_notifications_update ON public.admin_notifications;
CREATE POLICY admin_notifications_update ON public.admin_notifications FOR UPDATE TO authenticated
  USING (public.is_active_admin()) WITH CHECK (public.is_active_admin());

-- Store, Brand, Shipping & Tax Settings
DROP POLICY IF EXISTS brand_profile_select ON public.brand_profile;
CREATE POLICY brand_profile_select ON public.brand_profile FOR SELECT TO authenticated USING (public.is_active_admin());
DROP POLICY IF EXISTS brand_profile_write ON public.brand_profile;
CREATE POLICY brand_profile_write ON public.brand_profile FOR ALL TO authenticated USING (public.has_admin_permission('settings.manage')) WITH CHECK (public.has_admin_permission('settings.manage'));

DROP POLICY IF EXISTS store_settings_select ON public.store_settings;
CREATE POLICY store_settings_select ON public.store_settings FOR SELECT TO authenticated USING (public.is_active_admin());
DROP POLICY IF EXISTS store_settings_write ON public.store_settings;
CREATE POLICY store_settings_write ON public.store_settings FOR ALL TO authenticated USING (public.has_admin_permission('settings.manage')) WITH CHECK (public.has_admin_permission('settings.manage'));

DROP POLICY IF EXISTS shipping_settings_select ON public.shipping_settings;
CREATE POLICY shipping_settings_select ON public.shipping_settings FOR SELECT TO authenticated USING (public.is_active_admin());
DROP POLICY IF EXISTS shipping_settings_write ON public.shipping_settings;
CREATE POLICY shipping_settings_write ON public.shipping_settings FOR ALL TO authenticated USING (public.has_admin_permission('settings.manage')) WITH CHECK (public.has_admin_permission('settings.manage'));

DROP POLICY IF EXISTS tax_settings_select ON public.tax_settings;
CREATE POLICY tax_settings_select ON public.tax_settings FOR SELECT TO authenticated USING (public.has_admin_permission('tax.read') OR public.has_admin_permission('settings.manage'));
DROP POLICY IF EXISTS tax_settings_write ON public.tax_settings;
CREATE POLICY tax_settings_write ON public.tax_settings FOR ALL TO authenticated USING (public.has_admin_permission('settings.manage')) WITH CHECK (public.has_admin_permission('settings.manage'));

-- Catalogue & Lookups
DROP POLICY IF EXISTS categories_select ON public.categories;
CREATE POLICY categories_select ON public.categories FOR SELECT TO authenticated USING (public.has_admin_permission('catalogue.read'));
DROP POLICY IF EXISTS categories_write ON public.categories;
CREATE POLICY categories_write ON public.categories FOR ALL TO authenticated USING (public.has_admin_permission('catalogue.write')) WITH CHECK (public.has_admin_permission('catalogue.write'));

DROP POLICY IF EXISTS collections_select ON public.collections;
CREATE POLICY collections_select ON public.collections FOR SELECT TO authenticated USING (public.has_admin_permission('catalogue.read'));
DROP POLICY IF EXISTS collections_write ON public.collections;
CREATE POLICY collections_write ON public.collections FOR ALL TO authenticated USING (public.has_admin_permission('catalogue.write')) WITH CHECK (public.has_admin_permission('catalogue.write'));

DROP POLICY IF EXISTS fabrics_select ON public.fabrics;
CREATE POLICY fabrics_select ON public.fabrics FOR SELECT TO authenticated USING (public.has_admin_permission('catalogue.read'));
DROP POLICY IF EXISTS fabrics_write ON public.fabrics;
CREATE POLICY fabrics_write ON public.fabrics FOR ALL TO authenticated USING (public.has_admin_permission('catalogue.write')) WITH CHECK (public.has_admin_permission('catalogue.write'));

DROP POLICY IF EXISTS occasions_select ON public.occasions;
CREATE POLICY occasions_select ON public.occasions FOR SELECT TO authenticated USING (public.has_admin_permission('catalogue.read'));
DROP POLICY IF EXISTS occasions_write ON public.occasions;
CREATE POLICY occasions_write ON public.occasions FOR ALL TO authenticated USING (public.has_admin_permission('catalogue.write')) WITH CHECK (public.has_admin_permission('catalogue.write'));

DROP POLICY IF EXISTS sizes_select ON public.sizes;
CREATE POLICY sizes_select ON public.sizes FOR SELECT TO authenticated USING (public.has_admin_permission('catalogue.read'));
DROP POLICY IF EXISTS sizes_write ON public.sizes;
CREATE POLICY sizes_write ON public.sizes FOR ALL TO authenticated USING (public.has_admin_permission('catalogue.write')) WITH CHECK (public.has_admin_permission('catalogue.write'));

DROP POLICY IF EXISTS colours_select ON public.colours;
CREATE POLICY colours_select ON public.colours FOR SELECT TO authenticated USING (public.has_admin_permission('catalogue.read'));
DROP POLICY IF EXISTS colours_write ON public.colours;
CREATE POLICY colours_write ON public.colours FOR ALL TO authenticated USING (public.has_admin_permission('catalogue.write')) WITH CHECK (public.has_admin_permission('catalogue.write'));

DROP POLICY IF EXISTS size_charts_select ON public.size_charts;
CREATE POLICY size_charts_select ON public.size_charts FOR SELECT TO authenticated USING (public.has_admin_permission('catalogue.read'));
DROP POLICY IF EXISTS size_charts_write ON public.size_charts;
CREATE POLICY size_charts_write ON public.size_charts FOR ALL TO authenticated USING (public.has_admin_permission('catalogue.write')) WITH CHECK (public.has_admin_permission('catalogue.write'));

DROP POLICY IF EXISTS products_select ON public.products;
CREATE POLICY products_select ON public.products FOR SELECT TO authenticated USING (public.has_admin_permission('catalogue.read'));
DROP POLICY IF EXISTS products_write ON public.products;
CREATE POLICY products_write ON public.products FOR ALL TO authenticated USING (public.has_admin_permission('catalogue.write')) WITH CHECK (public.has_admin_permission('catalogue.write'));

DROP POLICY IF EXISTS product_collections_select ON public.product_collections;
CREATE POLICY product_collections_select ON public.product_collections FOR SELECT TO authenticated USING (public.has_admin_permission('catalogue.read'));
DROP POLICY IF EXISTS product_collections_write ON public.product_collections;
CREATE POLICY product_collections_write ON public.product_collections FOR ALL TO authenticated USING (public.has_admin_permission('catalogue.write')) WITH CHECK (public.has_admin_permission('catalogue.write'));

DROP POLICY IF EXISTS product_images_select ON public.product_images;
CREATE POLICY product_images_select ON public.product_images FOR SELECT TO authenticated USING (public.has_admin_permission('catalogue.read'));
DROP POLICY IF EXISTS product_images_write ON public.product_images;
CREATE POLICY product_images_write ON public.product_images FOR ALL TO authenticated USING (public.has_admin_permission('catalogue.write')) WITH CHECK (public.has_admin_permission('catalogue.write'));

DROP POLICY IF EXISTS product_variants_select ON public.product_variants;
CREATE POLICY product_variants_select ON public.product_variants FOR SELECT TO authenticated USING (public.has_admin_permission('catalogue.read') OR public.has_admin_permission('inventory.read'));
DROP POLICY IF EXISTS product_variants_write ON public.product_variants;
CREATE POLICY product_variants_write ON public.product_variants FOR ALL TO authenticated USING (public.has_admin_permission('catalogue.write')) WITH CHECK (public.has_admin_permission('catalogue.write'));

-- Inventory
DROP POLICY IF EXISTS inventory_settings_select ON public.inventory_settings;
CREATE POLICY inventory_settings_select ON public.inventory_settings FOR SELECT TO authenticated USING (public.has_admin_permission('inventory.read'));
DROP POLICY IF EXISTS inventory_settings_write ON public.inventory_settings;
CREATE POLICY inventory_settings_write ON public.inventory_settings FOR ALL TO authenticated USING (public.has_admin_permission('settings.manage')) WITH CHECK (public.has_admin_permission('settings.manage'));

DROP POLICY IF EXISTS inventory_movements_select ON public.inventory_movements;
CREATE POLICY inventory_movements_select ON public.inventory_movements FOR SELECT TO authenticated USING (public.has_admin_permission('inventory.read'));
DROP POLICY IF EXISTS inventory_movements_insert ON public.inventory_movements;
CREATE POLICY inventory_movements_insert ON public.inventory_movements FOR INSERT TO authenticated WITH CHECK (public.has_admin_permission('inventory.write'));

-- Coupons
DROP POLICY IF EXISTS coupons_select ON public.coupons;
CREATE POLICY coupons_select ON public.coupons FOR SELECT TO authenticated USING (public.has_admin_permission('promotions.read'));
DROP POLICY IF EXISTS coupons_write ON public.coupons;
CREATE POLICY coupons_write ON public.coupons FOR ALL TO authenticated USING (public.has_admin_permission('promotions.write')) WITH CHECK (public.has_admin_permission('promotions.write'));

DROP POLICY IF EXISTS coupon_products_select ON public.coupon_products;
CREATE POLICY coupon_products_select ON public.coupon_products FOR SELECT TO authenticated USING (public.has_admin_permission('promotions.read'));
DROP POLICY IF EXISTS coupon_products_write ON public.coupon_products;
CREATE POLICY coupon_products_write ON public.coupon_products FOR ALL TO authenticated USING (public.has_admin_permission('promotions.write')) WITH CHECK (public.has_admin_permission('promotions.write'));

DROP POLICY IF EXISTS coupon_categories_select ON public.coupon_categories;
CREATE POLICY coupon_categories_select ON public.coupon_categories FOR SELECT TO authenticated USING (public.has_admin_permission('promotions.read'));
DROP POLICY IF EXISTS coupon_categories_write ON public.coupon_categories;
CREATE POLICY coupon_categories_write ON public.coupon_categories FOR ALL TO authenticated USING (public.has_admin_permission('promotions.write')) WITH CHECK (public.has_admin_permission('promotions.write'));

-- Customers & Orders
DROP POLICY IF EXISTS customers_select ON public.customers;
CREATE POLICY customers_select ON public.customers FOR SELECT TO authenticated USING (public.has_admin_permission('customers.read'));
DROP POLICY IF EXISTS customers_write ON public.customers;
CREATE POLICY customers_write ON public.customers FOR ALL TO authenticated USING (public.has_admin_permission('customers.write')) WITH CHECK (public.has_admin_permission('customers.write'));

DROP POLICY IF EXISTS customer_addresses_select ON public.customer_addresses;
CREATE POLICY customer_addresses_select ON public.customer_addresses FOR SELECT TO authenticated USING (public.has_admin_permission('customers.read'));
DROP POLICY IF EXISTS customer_addresses_write ON public.customer_addresses;
CREATE POLICY customer_addresses_write ON public.customer_addresses FOR ALL TO authenticated USING (public.has_admin_permission('customers.write')) WITH CHECK (public.has_admin_permission('customers.write'));

DROP POLICY IF EXISTS orders_select ON public.orders;
CREATE POLICY orders_select ON public.orders FOR SELECT TO authenticated USING (public.has_admin_permission('orders.read'));
DROP POLICY IF EXISTS orders_write ON public.orders;
CREATE POLICY orders_write ON public.orders FOR ALL TO authenticated USING (public.has_admin_permission('orders.write')) WITH CHECK (public.has_admin_permission('orders.write'));

DROP POLICY IF EXISTS order_items_select ON public.order_items;
CREATE POLICY order_items_select ON public.order_items FOR SELECT TO authenticated USING (public.has_admin_permission('orders.read'));
DROP POLICY IF EXISTS order_items_write ON public.order_items;
CREATE POLICY order_items_write ON public.order_items FOR ALL TO authenticated USING (public.has_admin_permission('orders.write')) WITH CHECK (public.has_admin_permission('orders.write'));

DROP POLICY IF EXISTS order_status_history_select ON public.order_status_history;
CREATE POLICY order_status_history_select ON public.order_status_history FOR SELECT TO authenticated USING (public.has_admin_permission('orders.read'));
DROP POLICY IF EXISTS order_status_history_insert ON public.order_status_history;
CREATE POLICY order_status_history_insert ON public.order_status_history FOR INSERT TO authenticated WITH CHECK (public.has_admin_permission('orders.write'));

-- Invoices
DROP POLICY IF EXISTS invoice_settings_select ON public.invoice_settings;
CREATE POLICY invoice_settings_select ON public.invoice_settings FOR SELECT TO authenticated USING (public.has_admin_permission('invoices.read'));
DROP POLICY IF EXISTS invoice_settings_write ON public.invoice_settings;
CREATE POLICY invoice_settings_write ON public.invoice_settings FOR ALL TO authenticated USING (public.has_admin_permission('settings.manage')) WITH CHECK (public.has_admin_permission('settings.manage'));

DROP POLICY IF EXISTS invoices_select ON public.invoices;
CREATE POLICY invoices_select ON public.invoices FOR SELECT TO authenticated USING (public.has_admin_permission('invoices.read'));
DROP POLICY IF EXISTS invoices_write ON public.invoices;
CREATE POLICY invoices_write ON public.invoices FOR ALL TO authenticated USING (public.has_admin_permission('invoices.write')) WITH CHECK (public.has_admin_permission('invoices.write'));

DROP POLICY IF EXISTS invoice_items_select ON public.invoice_items;
CREATE POLICY invoice_items_select ON public.invoice_items FOR SELECT TO authenticated USING (public.has_admin_permission('invoices.read'));
DROP POLICY IF EXISTS invoice_items_write ON public.invoice_items;
CREATE POLICY invoice_items_write ON public.invoice_items FOR ALL TO authenticated USING (public.has_admin_permission('invoices.write')) WITH CHECK (public.has_admin_permission('invoices.write'));

-- Banners
DROP POLICY IF EXISTS banners_select ON public.banners;
CREATE POLICY banners_select ON public.banners FOR SELECT TO authenticated USING (public.has_admin_permission('banners.read'));
DROP POLICY IF EXISTS banners_write ON public.banners;
CREATE POLICY banners_write ON public.banners FOR ALL TO authenticated USING (public.has_admin_permission('banners.write')) WITH CHECK (public.has_admin_permission('banners.write'));

-- ============================================================================
-- SECTION 13: SUPABASE STORAGE BUCKETS & POLICIES
-- ============================================================================
-- Public storefront media buckets (public read; strictly admin-permission write)
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES
  ('product-media', 'product-media', true, 5242880, ARRAY['image/jpeg', 'image/png', 'image/webp', 'image/avif']),
  ('brand-assets',  'brand-assets',  true, 5242880, ARRAY['image/jpeg', 'image/png', 'image/webp', 'image/svg+xml', 'image/x-icon']),
  ('banners',       'banners',       true, 8388608, ARRAY['image/jpeg', 'image/png', 'image/webp', 'image/avif'])
ON CONFLICT (id) DO UPDATE SET
  public = EXCLUDED.public,
  file_size_limit = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;

-- Private admin documents bucket (strictly admin-only read and write)
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES
  ('admin-documents', 'admin-documents', false, 10485760, ARRAY['application/pdf', 'image/png', 'image/jpeg'])
ON CONFLICT (id) DO UPDATE SET
  public = EXCLUDED.public,
  file_size_limit = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;

-- Storage RLS policies
DROP POLICY IF EXISTS storage_public_media_read ON storage.objects;
CREATE POLICY storage_public_media_read ON storage.objects
  FOR SELECT TO public
  USING (bucket_id IN ('product-media', 'brand-assets', 'banners'));

DROP POLICY IF EXISTS storage_product_media_write ON storage.objects;
CREATE POLICY storage_product_media_write ON storage.objects
  FOR ALL TO authenticated
  USING (bucket_id = 'product-media' AND public.has_admin_permission('catalogue.write'))
  WITH CHECK (bucket_id = 'product-media' AND public.has_admin_permission('catalogue.write'));

DROP POLICY IF EXISTS storage_brand_assets_write ON storage.objects;
CREATE POLICY storage_brand_assets_write ON storage.objects
  FOR ALL TO authenticated
  USING (bucket_id = 'brand-assets' AND public.has_admin_permission('settings.manage'))
  WITH CHECK (bucket_id = 'brand-assets' AND public.has_admin_permission('settings.manage'));

DROP POLICY IF EXISTS storage_banners_write ON storage.objects;
CREATE POLICY storage_banners_write ON storage.objects
  FOR ALL TO authenticated
  USING (bucket_id = 'banners' AND public.has_admin_permission('banners.write'))
  WITH CHECK (bucket_id = 'banners' AND public.has_admin_permission('banners.write'));

DROP POLICY IF EXISTS storage_admin_documents_all ON storage.objects;
CREATE POLICY storage_admin_documents_all ON storage.objects
  FOR ALL TO authenticated
  USING (bucket_id = 'admin-documents' AND public.has_admin_permission('invoices.read'))
  WITH CHECK (bucket_id = 'admin-documents' AND public.has_admin_permission('invoices.write'));

-- ============================================================================
-- SECTION 14: ESSENTIAL SEED RECORDS (NO FAKE USERS, NO FAKE REVENUE)
-- ============================================================================
-- 14.1 Roles
INSERT INTO public.roles (code, name, description, is_system) VALUES
  ('super_admin', 'Super Admin', 'Full administrative, staff, tax, settings, and audit access.', true),
  ('store_manager', 'Store Manager', 'Catalogue, variants, inventory, orders, and promotions management.', true),
  ('fulfillment_support', 'Fulfillment / Support Staff', 'Order packing, shipping updates, and customer return support.', true)
ON CONFLICT (code) DO UPDATE SET name = EXCLUDED.name, description = EXCLUDED.description;

-- 14.2 Permissions
INSERT INTO public.permissions (code, module, description) VALUES
  ('dashboard.read',   'dashboard',   'View admin dashboard statistics'),
  ('catalogue.read',   'catalogue',   'View categories, collections, products, variants, and media'),
  ('catalogue.write',  'catalogue',   'Create and edit products, categories, variants, and media'),
  ('inventory.read',   'inventory',   'View variant stock levels and movement history'),
  ('inventory.write',  'inventory',   'Perform stock adjustments and update thresholds'),
  ('orders.read',      'orders',      'View orders and order status history'),
  ('orders.write',     'orders',      'Update order status and admin order notes'),
  ('customers.read',   'customers',   'View customer records and addresses'),
  ('customers.write',  'customers',   'Edit customer status and admin notes'),
  ('promotions.read',  'promotions',  'View coupons and promotional campaigns'),
  ('promotions.write', 'promotions',  'Create, toggle, and manage coupons'),
  ('tax.read',         'tax',         'View GST and tax configuration'),
  ('invoices.read',    'invoices',    'View invoice records and settings'),
  ('invoices.write',   'invoices',    'Prepare and manage invoice drafts'),
  ('banners.read',     'banners',     'View promotional banners'),
  ('banners.write',    'banners',     'Create, edit, and order banners'),
  ('settings.manage',  'settings',    'Manage brand, store, shipping, and tax settings'),
  ('staff.manage',     'staff',       'Manage staff admin profiles and role assignments'),
  ('audit.read',       'audit',       'View immutable admin activity logs')
ON CONFLICT (code) DO UPDATE SET module = EXCLUDED.module, description = EXCLUDED.description;

-- 14.3 Role -> Permission Matrix
WITH matrix (role_code, perm_code) AS (
  VALUES
    -- Store Manager
    ('store_manager', 'dashboard.read'),
    ('store_manager', 'catalogue.read'),
    ('store_manager', 'catalogue.write'),
    ('store_manager', 'inventory.read'),
    ('store_manager', 'inventory.write'),
    ('store_manager', 'orders.read'),
    ('store_manager', 'orders.write'),
    ('store_manager', 'customers.read'),
    ('store_manager', 'promotions.read'),
    ('store_manager', 'promotions.write'),
    ('store_manager', 'banners.read'),
    ('store_manager', 'banners.write'),
    ('store_manager', 'invoices.read'),
    ('store_manager', 'tax.read'),
    -- Fulfillment / Support Staff
    ('fulfillment_support', 'dashboard.read'),
    ('fulfillment_support', 'orders.read'),
    ('fulfillment_support', 'orders.write'),
    ('fulfillment_support', 'inventory.read'),
    ('fulfillment_support', 'customers.read')
)
INSERT INTO public.role_permissions (role_id, permission_id)
SELECT r.id, p.id
FROM matrix m
JOIN public.roles r ON r.code = m.role_code
JOIN public.permissions p ON p.code = m.perm_code
ON CONFLICT (role_id, permission_id) DO NOTHING;

-- Super Admin receives every permission explicitly as well as via helper
INSERT INTO public.role_permissions (role_id, permission_id)
SELECT r.id, p.id
FROM public.roles r
CROSS JOIN public.permissions p
WHERE r.code = 'super_admin'
ON CONFLICT (role_id, permission_id) DO NOTHING;

-- 14.4 Default Singleton Store Settings (Unconfigured Tax & Shipping)
INSERT INTO public.brand_profile (singleton_key, brand_name, tagline, description)
VALUES (
  'default',
  'OUTFIT SENSE',
  'Modern Editorial Women''s Fashion Boutique',
  'Single-brand direct-to-consumer women''s fashion store based in Udupi, Karnataka, India.'
)
ON CONFLICT (singleton_key) DO NOTHING;

INSERT INTO public.store_settings (singleton_key, store_name, store_address, currency_code, currency_symbol)
VALUES ('default', 'OUTFIT SENSE', 'Udupi, Karnataka, India', 'INR', '₹')
ON CONFLICT (singleton_key) DO NOTHING;

INSERT INTO public.shipping_settings (singleton_key, dispatch_location, serviceable_regions_mode, is_configured)
VALUES ('default', 'Udupi, Karnataka', 'unconfigured', false)
ON CONFLICT (singleton_key) DO NOTHING;

INSERT INTO public.tax_settings (singleton_key, is_gst_registered, is_configured)
VALUES ('default', false, false)
ON CONFLICT (singleton_key) DO NOTHING;

INSERT INTO public.invoice_settings (singleton_key, invoice_prefix, next_sequence_number, is_gst_invoice_enabled)
VALUES ('default', 'OS-INV', 1, false)
ON CONFLICT (singleton_key) DO NOTHING;

INSERT INTO public.inventory_settings (singleton_key, default_low_stock_threshold, allow_negative_stock)
VALUES ('default', 3, false)
ON CONFLICT (singleton_key) DO NOTHING;

-- 14.5 Categories & Nested Subcategories (per Section 5.6 + Boys & Men's options)
INSERT INTO public.categories (parent_id, name, slug, display_order) VALUES
  (NULL, 'Casual Wear',           'casual-wear',           1),
  (NULL, 'Ethnic & Festive Wear', 'ethnic-festive-wear',   2),
  (NULL, 'Indo-Western',          'indo-western',          3),
  (NULL, 'Party & Occasion Wear', 'party-occasion-wear',   4),
  (NULL, 'Boys Wear',             'boys-wear',             5),
  (NULL, 'Men''s Wear',            'mens-wear',             6)
ON CONFLICT (slug) DO NOTHING;

WITH subcats (parent_slug, name, slug, disp_order) AS (
  VALUES
    ('casual-wear',         'Maxi',             'maxi',             1),
    ('casual-wear',         'Midi',             'midi',             2),
    ('casual-wear',         'Mini',             'mini',             3),
    ('casual-wear',         'Sundresses',       'sundresses',       4),
    ('ethnic-festive-wear', 'Anarkalis',        'anarkalis',        1),
    ('ethnic-festive-wear', 'Kurtis',           'kurtis',           2),
    ('ethnic-festive-wear', 'Lehengas',         'lehengas',         3),
    ('ethnic-festive-wear', 'Sarees',           'sarees',           4),
    ('indo-western',        'Co-ord Sets',      'co-ord-sets',      1),
    ('indo-western',        'Jumpsuits',        'jumpsuits',        2),
    ('indo-western',        'Tunics',           'tunics',           3),
    ('party-occasion-wear', 'Evening Gowns',    'evening-gowns',    1),
    ('party-occasion-wear', 'Cocktail Dresses', 'cocktail-dresses', 2),
    ('boys-wear',           'Boys Hoodies',                 'boys-hoodies',     1),
    ('mens-wear',           'Men''s T-Shirts',              'mens-t-shirts',    1),
    ('mens-wear',           'Men''s Hoodies & Sweatshirts', 'mens-hoodies',     2),
    ('mens-wear',           'Men''s Shirts',                'mens-shirts',      3),
    ('mens-wear',           'Men''s Ethnic Kurtas',         'mens-kurtas',      4),
    ('mens-wear',           'Men''s Trousers & Chinos',     'mens-trousers',    5)
)
INSERT INTO public.categories (parent_id, name, slug, display_order)
SELECT p.id, s.name, s.slug, s.disp_order
FROM subcats s
JOIN public.categories p ON p.slug = s.parent_slug
ON CONFLICT (slug) DO NOTHING;

-- 14.6 Collections, Standard Sizes, Base Colours, Fabrics & Occasions
INSERT INTO public.collections (name, slug, display_order) VALUES
  ('New Arrivals',         'new-arrivals',         1),
  ('Bestsellers',          'bestsellers',          2),
  ('Seasonal Collections', 'seasonal-collections', 3)
ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.sizes (code, label, is_custom, display_order) VALUES
  ('XS',  'Extra Small', false, 1),
  ('S',   'Small',       false, 2),
  ('M',   'Medium',      false, 3),
  ('L',   'Large',       false, 4),
  ('XL',  'Extra Large', false, 5),
  ('XXL', '2XL',         false, 6)
ON CONFLICT (code) DO NOTHING;

INSERT INTO public.colours (name, hex_code, display_order) VALUES
  ('Warm Ivory',     '#FAF7F2', 1),
  ('Soft Beige',     '#E8DFD1', 2),
  ('Charcoal',       '#1F1F23', 3),
  ('Champagne Gold', '#C5A46D', 4),
  ('Rosewood',       '#8C4A4E', 5),
  ('Emerald',        '#2A5C45', 6)
ON CONFLICT (name) DO NOTHING;

INSERT INTO public.fabrics (name, description) VALUES
  ('Mulmul Cotton',  'Lightweight breathable cotton ideal for everyday wear'),
  ('Chanderi Silk',  'Sheer textured handloom-inspired blend for festive wear'),
  ('Pure Linen',     'Crisp breathable summer weave'),
  ('Georgette',      'Flowy crepe-textured drape for party & occasion silhouettes')
ON CONFLICT (name) DO NOTHING;

INSERT INTO public.occasions (name, slug) VALUES
  ('Everyday Casual', 'everyday-casual'),
  ('Workwear',        'workwear'),
  ('Festive',         'festive'),
  ('Wedding & Party', 'wedding-party')
ON CONFLICT (slug) DO NOTHING;

-- ============================================================================
-- SECTION 15: POST-EXECUTION MANUAL SUPER ADMIN BOOTSTRAP & VERIFICATION QUERIES
-- ============================================================================
-- STEP A: Create your first admin user manually in Supabase Dashboard:
--   Authentication -> Users -> Add User (email + strong password, auto-confirm).
--   Copy that user's UUID from the Authentication Users table, then run:
--
-- INSERT INTO public.admin_profiles (id, email, full_name, employee_code, role_id, is_active)
-- SELECT
--   '<AUTH_USER_UUID>'::uuid,
--   '<ADMIN_EMAIL>',
--   'Owner Super Admin',
--   'OS-001',
--   r.id,
--   true
-- FROM public.roles r
-- WHERE r.code = 'super_admin';
--
-- STEP B: Verification Queries (run after executing database_setup.sql):
--
-- 1. Verify all tables exist & have RLS enabled:
--    SELECT tablename, rowsecurity
--    FROM pg_tables
--    WHERE schemaname = 'public'
--    ORDER BY tablename;
--
-- 2. Verify RLS policies count per table:
--    SELECT tablename, count(*) AS policy_count
--    FROM pg_policies
--    WHERE schemaname = 'public'
--    GROUP BY tablename
--    ORDER BY tablename;
--
-- 3. Verify triggers:
--    SELECT trigger_name, event_object_table
--    FROM information_schema.triggers
--    WHERE trigger_schema = 'public'
--    ORDER BY event_object_table, trigger_name;
--
-- 4. Verify seed data counts (roles, permissions, categories, sizes, collections):
--    SELECT
--      (SELECT count(*) FROM public.roles) AS roles_count,
--      (SELECT count(*) FROM public.permissions) AS permissions_count,
--      (SELECT count(*) FROM public.categories) AS categories_count,
--      (SELECT count(*) FROM public.collections) AS collections_count,
--      (SELECT count(*) FROM public.sizes) AS sizes_count;
--
-- 5. Verify Supabase Storage buckets & storage policies:
--    SELECT id, name, public, file_size_limit FROM storage.buckets ORDER BY id;
--    SELECT policyname FROM pg_policies WHERE schemaname = 'storage' AND tablename = 'objects';
