# OUTFIT SENSE — Project Context

**Last updated:** 2026-12-05  
**Business baseline:** `REF/PROJECT_OVERVIEW (2).md` (Version 1.0)  
**Approved stack (`DEC-005`):** React + Vite + JavaScript + HTML + CSS + Tailwind CSS + Supabase (Auth, PostgreSQL, Storage, Edge Functions)

---

## 1. Business Identity & Design Direction

- **Brand:** OUTFIT SENSE (single-brand D2C women's fashion e-commerce store based in Udupi, Karnataka, India; target market India, delivery coverage unconfirmed).
- **Categories:** Casual Wear (Maxi, Midi, Mini, Sundresses), Ethnic & Festive Wear (Anarkalis, Kurtis, Lehengas, Sarees), Indo-Western (Co-ord Sets, Jumpsuits, Tunics), Party & Occasion Wear (Evening Gowns, Cocktail Dresses), plus New Arrivals, Bestsellers, and Seasonal Collections.
- **Visual Direction:** Modern Editorial Fashion Boutique — Warm Ivory (`#FAF7F2`), Soft Beige (`#F2EAE0`), Charcoal (`#1F1F23`), Champagne Gold (`#C5A46D`) *(provisional tokens)*.
- **Conflict Resolution (`DEC-001`):** `REF/DESIGN (1).md` ("Little Wonders" wooden toys) is strictly excluded; only compatible layout/accessibility principles are reused.

---

## 2. Phase 1 Scope Status

- **Implemented in Phase 1 + Phase 2 + Phase 4 (Code Complete; Live SQL/Edge Deploy Pending Manual Execution):**
  - Admin Auth & RBAC (`super_admin`, `store_manager`, `fulfillment_support`)
  - Dashboard, Products, Variants (Size × Colour, SKU, pricing, stock, measurements), Categories/Subcategories (including Women's, Men's T-Shirts & Boys Hoodies), Brand Profile, Inventory (`adjust_variant_stock`), Pricing (INR `NUMERIC(12,2)`), Tax/GST Config (unconfigured until verified), Coupons, Orders (snapshots + separate payment/order status + DB `guard_payment_status_update` trigger), Customers, Invoices, Banners, Shipping Settings, Website Settings, Notifications & Activity Logs.
  - Customer 3D Spatial Storefront (`/`), PDP (`/product/:id`), Cart (`/cart`), Guest/Customer Auth (`/account`), 5-Step Checkout (`/checkout`), Order Confirmation (`/order-confirmation/:id`), Payment Failure & Retry (`/payment-failed/:id`), Order Tracking (`/account/orders/:id`).
  - Phase 4 Razorpay Payment Gateway (`razorpay-checkout` & `razorpay-webhook` Edge Functions, `payments`, `refunds`, `razorpay_webhook_events`, UPI/Cards/NetBanking/Wallet/COD, HMAC-SHA256 verification, Razorpay Payments API cross-checks, webhook deduplication, and Super Admin full/partial refunds).
- **Deferred Beyond Current Phase:**
  - Dealer / Supplier Management (`DEC-006` — single-brand D2C store)
  - Dedicated `/staff/*` Staff Panel UI (Phase 3), Courier APIs / Live Tracking, WhatsApp Automation, AI Virtual Try-On, Style Quiz, Razorpay Live Mode (`rzp_live_...` requires explicit owner activation after Test Mode verification).
