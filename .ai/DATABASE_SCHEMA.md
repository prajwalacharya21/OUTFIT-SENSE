# OUTFIT SENSE — Database Schema (`database_setup.sql`, `checkout_system_migration.sql` & `razorpay_payment_migration.sql`)

**SQL Files Prepared:** Yes (`database_setup.sql`, `storefront_public_read.sql`, `categories_mens_boys_migration.sql`, `checkout_system_migration.sql`, `razorpay_payment_migration.sql`)  
**SQL Executed by Owner:** `database_setup.sql` (partially applied; `storefront_public_read.sql`, `checkout_system_migration.sql`, and `razorpay_payment_migration.sql` await manual execution in Supabase SQL Editor)  
**Last updated:** 2026-12-05

---

## 1. Design Rules & Data Types

- **Single consolidated file:** `database_setup.sql` (15 numbered sections).
- **Primary keys:** `UUID DEFAULT gen_random_uuid()`.
- **Timestamps:** `TIMESTAMPTZ NOT NULL DEFAULT now()`, kept current by `set_updated_at()` triggers.
- **Currency:** `NUMERIC(12, 2)` (INR) — zero `FLOAT` / `REAL` / `DOUBLE PRECISION`.
- **Historical snapshots:** `orders`, `order_items`, `invoices`, and `invoice_items` store immutable snapshots (`product_title_snapshot`, `sku_snapshot`, `variant_snapshot`, `unit_price`, `tax_rate`, `cgst_amount`, `sgst_amount`, `igst_amount`, `seller_*_snapshot`, `buyer_*_snapshot`) and enforce `ON DELETE RESTRICT` on `order_items.product_id`, `order_items.variant_id`, and `invoice_items.order_item_id`.

---

## 2. Normalized Tables (35 Tables)

- **Identity, RBAC & Audit:** `roles`, `permissions`, `role_permissions`, `admin_profiles` (FK -> `auth.users`), `activity_logs`, `admin_notifications`.
- **Store Configuration:** `brand_profile`, `store_settings`, `shipping_settings`, `tax_settings`.
- **Catalogue & Variants:** `categories` (self-referencing nested subcategories), `collections`, `fabrics`, `occasions`, `sizes`, `colours`, `size_charts`, `products`, `product_collections`, `product_images`, `product_variants`.
- **Inventory:** `inventory_settings`, `inventory_movements`.
- **Promotions:** `coupons`, `coupon_products`, `coupon_categories`.
- **Customers, Carts, Orders & Payments:** `customers` (`auth_user_id`), `customer_addresses`, `carts`, `cart_items`, `orders` (`idempotency_key`, extended `payment_status`), `order_items`, `order_status_history`, `payments` (`gateway_order_id`, `gateway_payment_id`, `razorpay_signature`, `refunded_amount`, `verified_at`, `metadata`), `refunds` (`gateway_refund_id`, `refund_type`, `status`, `initiated_by`), `razorpay_webhook_events` (`event_id UNIQUE`, `payload_hash`, `processing_status`), `return_requests`.
- **Invoices:** `invoice_settings`, `invoices`, `invoice_items`.
- **Content:** `banners`.
- **Deferred:** `suppliers` (deferred per §5.7 — single-brand D2C store).

---

## 3. Database Functions, Triggers & RLS

- `is_active_admin()`, `current_admin_role()`, `has_admin_permission(text)`, `get_my_admin_context()`, `record_admin_login()`, `log_admin_activity(...)`.
- `guard_admin_profile_changes()` trigger: blocks non-`staff.manage` role changes and blocks self-deactivation/demotion of `super_admin` (allowing self `last_login_at` updates).
- `guard_payment_status_update()` trigger: blocks authenticated non-`super_admin` users from manually tampering with `orders.payment_status` or `orders.total_amount` (permitting `service_role` gateway verification/webhooks and `super_admin` only).
- `verify_gateway_payment_internal(UUID, TEXT, TEXT)` (`SECURITY DEFINER`, `REVOKE ALL` from `PUBLIC, anon, authenticated`): atomically checks `payments.gateway_order_id`, deducts stock safely via `FOR UPDATE`, records `inventory_movements`, marks `payments`/`orders` as paid & confirmed, increments coupon usage, and clears purchased cart items idempotently.
- `adjust_variant_stock(p_variant_id, p_delta, p_reason, p_notes)`: checks `inventory.write`, locks variant row (`FOR UPDATE`), prevents negative stock, writes `inventory_movements`, logs `activity_logs`, and creates `admin_notifications` when stock <= threshold.
- **RLS & Grants:** Enabled on all 35 tables (`ENABLE ROW LEVEL SECURITY`) with `REVOKE ALL ON ALL TABLES IN SCHEMA public FROM anon;` and `GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO authenticated;` + permission-scoped `authenticated` policies (`has_admin_permission(...)`). Zero broad public read/write policies on admin/customer/order/audit tables.

---

## 4. Supabase Storage Buckets & Policies

- `product-media` (public read, `catalogue.write` write, 5 MB limit, JPEG/PNG/WebP/AVIF)
- `brand-assets` (public read, `settings.manage` write, 5 MB limit)
- `banners` (public read, `banners.write` write, 8 MB limit)
- `admin-documents` (private, `invoices.read`/`invoices.write`, 10 MB limit)

---

## 5. Essential Seed Records

- 3 roles (`super_admin`, `store_manager`, `fulfillment_support`), 19 granular permissions + `role_permissions` matrix.
- Default singletons (`brand_profile`, `store_settings`, `shipping_settings` unconfigured, `tax_settings` `is_gst_registered = false` & `is_configured = false`, `invoice_settings`, `inventory_settings`).
- All 4 main categories + 13 nested subcategories (`Casual Wear` -> Maxi/Midi/Mini/Sundresses; `Ethnic & Festive Wear` -> Anarkalis/Kurtis/Lehengas/Sarees; `Indo-Western` -> Co-ord Sets/Jumpsuits/Tunics; `Party & Occasion Wear` -> Evening Gowns/Cocktail Dresses).
- Collections (`New Arrivals`, `Bestsellers`, `Seasonal Collections`), sizes (`XS`–`XXL`), base colours, fabrics, and occasions.
- **Zero fake `auth.users` rows and zero fake order/revenue data.**
