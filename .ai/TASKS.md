# OUTFIT SENSE — Phase 1 Checkpoint Tasks

- **CP-1 (Repository Audit):** Done — Archived prior Next.js/Prisma prototype on `archive/nextjs-prisma-v1`; recorded `DEC-005` & `DEC-006`.
- **CP-2 (Database Planning):** Done — Documented 35 normalized tables, UUIDs, `NUMERIC(12,2)`, `TIMESTAMPTZ`, RLS, and storage in `.ai/DATABASE_SCHEMA.md`.
- **CP-3 (SQL Preparation):** Done — Created `database_setup.sql` (15 sections, RLS on all 35 tables, triggers, `adjust_variant_stock`, storage buckets/policies, verification queries). **Not executed remotely.**
- **CP-4 (Admin Foundation):** Done — Scaffolded Vite + React + JS + Tailwind v4, `.env.example`, `supabase.js`, `AuthContext.jsx`, `ProtectedRoute.jsx`, `AdminLayout.jsx`, reusable UI components.
- **CP-5 (Catalogue & Inventory):** Done — `ProductsPage`, `ProductEditorPage` (multi-image Supabase Storage upload/replace/order/delete, variants, custom sizes/colours), `CategoriesPage` (nested subcategories), `InventoryPage` (`adjust_variant_stock` RPC), `BrandSettingsPage`.
- **CP-6 (Business Management):** Done — `OrdersPage`, `OrderDetailPage` (snapshots + separate payment/order status), `CustomersPage`, `CouponsPage`, `TaxInvoicesPage` (`is_configured = false` guard), `ShippingSettingsPage`, `StoreSettingsPage`, `BannersPage`, `StaffRolesPage`, `ActivityLogsPage`.
- **CP-7 (Testing & Handover):**
  - [x] `npm run lint` passed (0 errors, 0 warnings)
  - [x] `npm run test` passed (4 test files, 15 tests: validators, formatters, UI/RBAC components, `database_setup.sql` structural/security checks)
  - [x] `npm run build` passed (`dist/` built cleanly)
  - [x] `.ai/` documentation updated
  - [ ] **Owner manual steps:** Execute `database_setup.sql` in Supabase SQL Editor, run verification queries, create first Super Admin in Supabase Auth, configure `.env.local`, and run live Supabase CRUD/Storage/RLS verification.
