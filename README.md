<div align="center">

# OUTFIT SENSE

**Modern D2C Fashion Atelier — 3D Spatial Storefront, Server-Verified Razorpay Checkout & Operations Admin Panel**

[![Live on Vercel](https://img.shields.io/badge/Live%20Demo-outfit--sense.vercel.app-1F1F23?style=for-the-badge&logo=vercel&logoColor=white)](https://outfit-sense.vercel.app)
[![React 19](https://img.shields.io/badge/React-19.1-1F1F23?style=for-the-badge&logo=react&logoColor=C5A46D)](https://react.dev)
[![Vite 6](https://img.shields.io/badge/Vite-6.3-1F1F23?style=for-the-badge&logo=vite&logoColor=C5A46D)](https://vite.dev)
[![Tailwind CSS 4](https://img.shields.io/badge/Tailwind%20CSS-4.1-1F1F23?style=for-the-badge&logo=tailwindcss&logoColor=C5A46D)](https://tailwindcss.com)
[![Supabase](https://img.shields.io/badge/Supabase-Postgres%20%7C%20RLS%20%7C%20Edge%20Functions-1F1F23?style=for-the-badge&logo=supabase&logoColor=3ECF8E)](https://supabase.com)
[![Razorpay](https://img.shields.io/badge/Payments-Razorpay%20%2B%20COD-1F1F23?style=for-the-badge&logo=razorpay&logoColor=3395FF)](https://razorpay.com)

[Live Storefront](https://outfit-sense.vercel.app) · [Admin Portal](https://outfit-sense.vercel.app/admin/login) · [Architecture](.ai/ARCHITECTURE.md) · [Database Schema](.ai/DATABASE_SCHEMA.md)

</div>

---

## Overview

**OUTFIT SENSE** (based in Udupi, Karnataka, India) is a full-stack single-brand fashion e-commerce platform combining an editorial customer storefront, a transactional cart and multi-step checkout pipeline, server-verified Razorpay online payments with idempotent webhooks and refunds, and a role-based Admin Operations Panel backed by PostgreSQL Row Level Security (RLS).

---

## System Architecture

```mermaid
flowchart LR
  Customer["Customer Storefront & Account (React 19 + Vite SPA)"] -->|"Anon / Customer JWT (RLS Scoped)"| Postgres["Supabase PostgreSQL + Storage"]
  Admin["Admin Operations Panel (/admin/* RBAC)"] -->|"Admin JWT + has_admin_permission()"| Postgres
  Customer -->|"create_order / verify_payment / record_failure"| CheckoutFn["Edge Function: razorpay-checkout"]
  Admin -->|"Super Admin create_refund"| CheckoutFn
  CheckoutFn -->|"Basic Auth (Server Secrets Only)"| Razorpay["Razorpay Orders, Payments & Refunds API"]
  Razorpay -->|"POST X-Razorpay-Signature (HMAC-SHA256)"| WebhookFn["Edge Function: razorpay-webhook"]
  CheckoutFn -->|"service_role RPC verify_gateway_payment_internal"| Postgres
  WebhookFn -->|"Deduplicated Event Sync (razorpay_webhook_events)"| Postgres
```

---

## Core Features

### Customer Storefront & Buying Experience
- **3D Spatial Showcase (`/`):** Interactive parallax hero spotlight reel, category & collection filtering across Women's Wear, Men's Wear, and Boys Wear, `360°` orbital garment viewer, wishlist, and persistent shopping bag drawer.
- **Dynamic Product Details (`/product/:id`):** Multi-angle and colour-switched imagery, size selection, live variant stock availability, size charts, care notes, related garment recommendations, and isolated **Buy Now** checkout (`?mode=buy-now`).
- **Cart & Saved Items (`/cart`):** Supabase-synced cart (`carts` & `cart_items`), quantity controls, **Save for Later**, **Move to Cart**, and itemized savings summary.
- **Multi-Step Checkout (`/checkout`):** Indian mobile & 6-digit PIN validation, saved delivery addresses (`customer_addresses`), server-side pricing & coupon calculation (`calculate_checkout_quote`), idempotent order creation (`create_customer_order`), and clean 3-option payment selection (**Razorpay**, **Cash on Delivery**, and preview **Stripe**).
- **Post-Order Confirmation, Retry & Tracking:** Dedicated confirmation view (`/order-confirmation/:id`), payment failure/cancellation retry page (`/payment-failed/:id`), downloadable HTML retail invoices, 6-step order tracking (`/account/orders/:id`), cancellation requests, and return/replacement requests.

### Razorpay Payment Gateway Security
- **Zero Client-Side Payment Trust:** Order amounts (`amount_paise`), Razorpay order creation, HMAC-SHA256 signature verification, and Razorpay `GET /v1/payments/{id}` amount/currency cross-checks run strictly inside Supabase Edge Functions (`razorpay-checkout`).
- **Atomic Inventory Reservation:** Online orders deduct variant stock inside `verify_gateway_payment_internal` (`FOR UPDATE` row locking + `inventory_movements` ledger), executed exclusively via `service_role`.
- **Idempotent Webhooks:** `razorpay-webhook` verifies raw-body `X-Razorpay-Signature` HMACs, deduplicates events in `razorpay_webhook_events`, and reconciles `payment.authorized`, `payment.captured`, `order.paid`, `payment.failed`, `refund.created`, `refund.processed`, and `refund.failed`.
- **Tamper Guard:** PostgreSQL trigger `guard_payment_status_update()` blocks non-`super_admin` authenticated users from manually modifying `orders.payment_status` or `orders.total_amount`.

### Admin Operations Panel (`/admin/*`)
- **Role-Based Access Control (RBAC):** Enforced by PostgreSQL RLS (`super_admin`, `store_manager`, `fulfillment_support`) across 19 granular permissions (`dashboard.read`, `catalogue.write`, `orders.write`, `staff.manage`, `settings.manage`, etc.).
- **Catalogue & Media Management (`/admin/products`, `/admin/categories`):** Variants (Size × Colour, SKU, measurements), nested categories, Supabase Storage uploads (`product-media`, `brand-assets`, `banners`), 1-click studio catalogue importer, and bulk draft publishing.
- **Orders, Cancellations & Razorpay Refunds (`/admin/orders/:id`):** Historical price/address snapshots, payment gateway verification metadata, cancellation approval with automatic inventory restock, return workflow, and **Super Admin–only full/partial Razorpay refunds**.
- **Operations & Audit Modules:** Inventory stock adjustments (`adjust_variant_stock`), coupons & promos, GST/tax configuration & invoice settings, banners, shipping settings, customer management, staff role management, and immutable `activity_logs`.

---

## Tech Stack

| Layer | Technology |
|---|---|
| **Frontend** | React `19.1`, Vite `6.3`, React Router `7.6`, Tailwind CSS `4.1`, Lucide Icons |
| **Database & Auth** | Supabase PostgreSQL (UUID PKs, `NUMERIC(12,2)`, triggers, RPCs, RLS), Supabase Auth, Supabase Storage |
| **Serverless Backend** | Supabase Edge Functions (Deno / TypeScript: `razorpay-checkout`, `razorpay-webhook`) |
| **Payments** | Razorpay Checkout SDK, Orders / Payments / Refunds APIs, Webhooks + Cash on Delivery (COD) |
| **Testing & Quality** | ESLint `9`, Vitest `3`, React Testing Library, `jsdom` |
| **Hosting** | Vercel (`vercel.json` SPA rewrites + Vite production build) |

---

## Project Structure

```text
├── src/
│   ├── auth/                # AuthContext & RBAC ProtectedRoute
│   ├── components/          # Shared Admin layout & reusable UI primitives
│   ├── data/                # Curated studio catalogue manifest
│   ├── lib/                 # Supabase client, INR formatting, validators & local demo bridge
│   ├── pages/               # 17 protected Admin & Operations pages
│   ├── services/            # Catalogue, inventory, business, storage, storefront & checkout services
│   ├── storefront/          # 3D Storefront, PDP, Cart, Checkout, Confirmation, Retry & Tracking
│   └── styles/              # Editorial design tokens & Tailwind CSS setup
├── supabase/
│   └── functions/
│       ├── razorpay-checkout/ # Order creation, HMAC + API verification, failure logging & refunds
│       └── razorpay-webhook/  # Raw-body webhook verification & event deduplication
├── scripts/                 # Razorpay secrets/deploy & GitHub/Vercel helper PowerShell scripts
├── database_setup.sql       # Core 35-table schema, RBAC roles/permissions, Storage buckets & triggers
├── storefront_public_read.sql # Scoped read-only SELECT policies for active storefront catalogue
├── checkout_system_migration.sql # Carts, customer orders, payments, refunds, webhooks & RPCs
├── razorpay_payment_migration.sql # Standalone incremental Phase 4 Razorpay SQL additions
└── vercel.json              # Vite build config & React Router SPA fallback rewrites
```

---

## Routes Summary

| Scope | Routes |
|---|---|
| **Storefront & Shopping** | `/`, `/product/:id`, `/cart`, `/checkout`, `/order-confirmation/:id`, `/payment-failed/:id` |
| **Customer Account** | `/account`, `/account/login`, `/account/reset-password`, `/account/orders`, `/account/orders/:id` |
| **Admin Operations** | `/admin/login`, `/admin`, `/admin/products`, `/admin/products/:id`, `/admin/categories`, `/admin/inventory`, `/admin/orders`, `/admin/orders/:id`, `/admin/customers`, `/admin/coupons`, `/admin/tax-invoices`, `/admin/banners`, `/admin/brand`, `/admin/shipping`, `/admin/settings`, `/admin/staff`, `/admin/activity` |

---

## Local Development & Setup

### 1. Install Dependencies & Configure Public Environment
```bash
npm install
cp .env.example .env.local
```

Set only public Supabase client keys in `.env.local` (see [`.env.example`](.env.example)):
```env
VITE_SUPABASE_URL="https://your-project-ref.supabase.co"
VITE_SUPABASE_PUBLISHABLE_KEY="your-supabase-publishable-key"
```

### 2. Database & Edge Function Setup (Supabase)
Run the SQL scripts in **Supabase Dashboard → SQL Editor** in order:
1. [`database_setup.sql`](database_setup.sql) (core tables, RBAC roles/permissions, storage policies)
2. [`storefront_public_read.sql`](storefront_public_read.sql) (read-only access to active products for `anon` & `authenticated`)
3. [`checkout_system_migration.sql`](checkout_system_migration.sql) (carts, customer orders, payments, refunds, webhooks, triggers)

Deploy Supabase Edge Functions and set server-side secrets cleanly:
```powershell
supabase secrets set RAZORPAY_KEY_ID="rzp_test_..." RAZORPAY_KEY_SECRET="..." RAZORPAY_WEBHOOK_SECRET="..."
supabase functions deploy razorpay-checkout
supabase functions deploy razorpay-webhook --no-verify-jwt
```
Configure the webhook URL in **Razorpay Dashboard → Webhooks** as `https://<project-ref>.supabase.co/functions/v1/razorpay-webhook` with events `payment.authorized`, `payment.captured`, `payment.failed`, `order.paid`, `refund.created`, `refund.processed`, and `refund.failed`.

### 3. Available Commands
```bash
npm run dev      # Start local Vite development server
npm run lint     # Run ESLint across src/
npm run test     # Run Vitest unit, UI & SQL/Edge security test suite
npm run build    # Build production bundle to dist/
npm run preview  # Preview production build locally
```

---

## Security & Secrets Policy

- **Frontend Isolation:** Only `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` are exposed to the browser bundle.
- **Server-Only Secrets:** `SUPABASE_SERVICE_ROLE_KEY`, `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, and `RAZORPAY_WEBHOOK_SECRET` stay strictly inside Supabase Edge Function secrets.
- **Ignored Files:** `.env`, `.env.*`, `REF/*.csv`, `.vercel`, and `supabase/.temp` are excluded in [`.gitignore`](.gitignore) so credentials are never committed.
- **PCI Data Minimization:** Card numbers, CVVs, and UPI PINs are never handled or stored by OUTFIT SENSE.
