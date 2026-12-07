# OUTFIT SENSE — System Architecture (Admin Panel, Customer Storefront & Razorpay Gateway)

**Status:** **Implemented Frontend + Prepared SQL (`database_setup.sql`, `checkout_system_migration.sql`, `razorpay_payment_migration.sql`) + Supabase Edge Functions (`razorpay-checkout`, `razorpay-webhook`)**  
**Last updated:** 2026-12-05

---

## 1. Approved Technology Stack (`DEC-005`)

- **Frontend:** React `19.x` + Vite `6.x` + JavaScript (ESM) + HTML5 + CSS3 + Tailwind CSS `4.x` (`@tailwindcss/vite`)
- **Routing:** `react-router-dom` `7.x`
- **Backend / Database / Auth / Storage:** Supabase (`@supabase/supabase-js` `2.x`)
  - **Authentication:** Supabase Auth (`signInWithPassword` — no public admin registration)
  - **Database:** Supabase PostgreSQL (`database_setup.sql`, UUID PKs, `NUMERIC(12,2)` currency, `TIMESTAMPTZ`, triggers, RPCs, strict Row Level Security)
  - **Storage:** Supabase Storage (`product-media`, `brand-assets`, `banners`, `admin-documents`)
- **Testing & Quality:** ESLint `9.x` (`eslint-plugin-react`, `react-hooks`, `react-refresh`), Vitest `3.x`, `@testing-library/react`, `jsdom`.

---

## 2. Application Separation (`src/`)

- `src/lib/` — Supabase client initialization (`supabase.js`), INR formatting (`format.js`), domain/file validators (`validators.js`).
- `src/auth/` — `AuthContext.jsx` (session sync + `get_my_admin_context` RPC + `record_admin_login`) & `ProtectedRoute.jsx`.
- `src/services/` — Clean data-access & RPC adapters (`catalogueService.js`, `inventoryService.js`, `businessService.js`, `storageService.js`, `activityService.js`).
- `src/components/layout/` — `AdminLayout.jsx`, `Sidebar.jsx` (permission-filtered), `Header.jsx` (notification badge + sign out).
- `src/components/ui/` — Reusable `DataTable`, `SearchFilterBar`, `Pagination`, `Modal`, `ConfirmDialog`, `ImageUploadField`, `StatusAlert`, `LoadingState`, `EmptyState`.
- `src/pages/` — 17 Admin views (`LoginPage`, `DashboardPage`, `ProductsPage`, `ProductEditorPage`, `CategoriesPage`, `InventoryPage`, `OrdersPage`, `OrderDetailPage`, `CustomersPage`, `CouponsPage`, `TaxInvoicesPage`, `BannersPage`, `BrandSettingsPage`, `ShippingSettingsPage`, `StoreSettingsPage`, `StaffRolesPage`, `ActivityLogsPage`).

---

## 3. Security Boundaries

- **No Service-Role or Razorpay Secrets in Frontend:** `.env.example` strictly exposes `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`; `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, and `RAZORPAY_WEBHOOK_SECRET` stay strictly inside Supabase Edge Function secrets.
- **Database-Enforced RLS & Triggers:** Frontend `ProtectedRoute` is UX only; all authorization is enforced inside PostgreSQL via `is_active_admin()`, `current_admin_role()`, `has_admin_permission(text)`, `guard_admin_profile_changes()`, `guard_payment_status_update()`, `adjust_variant_stock(...)`, and `verify_gateway_payment_internal(...)` (`REVOKE ALL` from public/anon/authenticated).
- **Zero Client-Side Payment Trust:** Customer checkout creates server-calculated orders, calls `razorpay-checkout` Edge Function (`create_order`, `verify_payment`, `record_failure`), verifies HMAC-SHA256 + Razorpay Payments API amount/currency, and reconciles asynchronous events idempotently via `razorpay-webhook` (`razorpay_webhook_events`).
- **Admin vs Staff Separation:** `OrderDetailPage` shows Razorpay Payment & Refund records read-only to all order-reading staff while restricting manual payment edits and Razorpay Full/Partial Refunds (`create_refund`) strictly to active `super_admin` users.
