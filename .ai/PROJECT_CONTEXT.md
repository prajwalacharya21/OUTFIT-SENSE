# OUTFIT SENSE — Project Context

**Last updated:** 2026-12-03  
**Primary business source of truth:** `REF/PROJECT_OVERVIEW (2).md` (Version 1.0)  
**Secondary visual reference:** `REF/MODEL.mp4` and reusable UX/component principles from `REF/DESIGN (1).md`  
**Brand asset reference:** `REF/LOGO.jpeg` (requires owner confirmation)

---

## 1. Business Identity & Positioning (Confirmed in `PROJECT_OVERVIEW (2).md`)

- **Brand name:** OUTFIT SENSE
- **Business model:** Single-brand, direct-to-consumer (D2C) women's fashion e-commerce store selling curated and in-house collections.
- **Business base:** Udupi, Karnataka, India.
- **Intended market:** Women across India (actual launch delivery coverage/pin codes remain undecided).
- **Positioning:** Stylish, comfortable, and affordable women's apparel for everyday and occasion wear.
- **Target audience:** Women aged 18–45 across India, including:
  - College students (trend-conscious, affordable casual and occasion outfits)
  - Working professionals (comfortable, versatile everyday/work clothing)
  - Festive shoppers (ethnic, fusion, party, and occasion wear)
  - General fashion shoppers (new arrivals, bestsellers, seasonal collections)
- **Primary traffic priority:** Mobile-first, specifically optimized for visitors arriving from Instagram/social media.

---

## 2. Source-of-Truth & Conflict Resolution

`REF/DESIGN (1).md` adapts `REF/MODEL.mp4` (an Orizon fashion AR concept) to a provisional wooden-toy brand called **Little Wonders**. This directly conflicts with `REF/PROJECT_OVERVIEW (2).md`.

**Resolution (recorded in `DEC-001`):**
1. **OUTFIT SENSE** (`REF/PROJECT_OVERVIEW (2).md`) is the active business and requirements baseline.
2. **Little Wonders** content—wooden toys, dolls, puzzles, craft claims, age suitability, toy image ratios, and walnut-dominant branding—must **not** be implemented.
3. Only compatible **visual, UX, accessibility, and structural principles** from `REF/DESIGN (1).md` and `REF/MODEL.mp4` may be reused, adapted to women's fashion:
   - Editorial, image-led composition with generous whitespace
   - Refined serif display typography + clean sans-serif UI text
   - Restrained floating/translucent cards and pill-shaped navigation where legible
   - Restrained, purposeful micro-interactions with `prefers-reduced-motion` support
   - Conventional, low-friction, accessible cart and checkout (no 3D checkout experiment)
   - WCAG 2.2 AA accessibility target and no fake/non-functional UI controls

---

## 3. Approved Visual Direction & Provisional Design Tokens

- **Direction:** Modern Editorial Fashion Boutique (`PROJECT_OVERVIEW (2).md` §3).
- **Approved palette direction:** Warm ivory, soft beige, charcoal, and champagne gold accents.
- **Observed logo (`REF/LOGO.jpeg`):** Displays wordmark `OUTFIT SENSE`, subtitle `EST. 2024 / ROYAL CURATED FASHION`, gold/deep-navy crest and filigree `S`-hanger emblem on warm ivory/champagne parchment, with a small Gemini watermark in the bottom-right corner. Owner confirmation is required on whether this is final, whether navy (`EST. 2024` / filigree) is an intended secondary accent, and whether clean vector/transparent assets exist.
- **Status of HEX values:** Exact HEX codes are **not confirmed** in `PROJECT_OVERVIEW (2).md`. Any tokens defined during Phase 1 are **PROVISIONAL** until approved by the project owner (never silently fall back to `DESIGN (1).md`'s `#211713` Walnut palette).

---

## 4. Product Catalogue Scope

| Main Category | Planned Subcategories / Examples |
|---|---|
| **Casual Wear** | Maxi dresses, Midi dresses, Mini dresses, Sundresses |
| **Ethnic & Festive Wear** | Anarkalis, Kurtis, Lehengas, Sarees |
| **Indo-Western** | Co-ord sets, Jumpsuits, Tunics |
| **Party & Occasion Wear** | Evening Gowns, Cocktail Dresses |
| **Collections** | New Arrivals, Bestsellers, Seasonal Collections |

**Required product data:** Name, description, category/subcategory, price, discount, available sizes, available colours, fabric details, occasion/style tags, product & lookbook photos, variant-level stock, size chart / garment measurements, care instructions (where supplied), customer ratings & reviews, and product status (`active`, `draft`, `unavailable`).

---

## 5. Required Capabilities

### Customer Storefront
- Responsive mobile-first navigation, homepage, collections, categories, and product listing pages.
- Smart search and filters (size, colour, fabric, occasion, price).
- Product detail pages (gallery, variant selectors, fabric/care details, availability, delivery/return info, related products / Complete the Look).
- Interactive size guide + planned Size & Fit Recommender (treat height/weight/body measurements as sensitive personal data; guidance only, never guarantee fit).
- Customer accounts, profile, and saved delivery addresses (guest checkout undecided).
- Wishlist and cart.
- Checkout supporting UPI, debit/credit cards, and COD (pending final payment provider & COD rules).
- Order confirmation, live order tracking (courier-dependent), and order history.
- Returns and exchanges, including requested 7-day size exchange workflow (pending confirmed policy).
- Verified customer reviews with photo uploads and moderation.
- WhatsApp chat support & automated order updates (pending provider & consent rules).
- Gift wrapping & custom message cards (pending pricing/eligibility rules).
- Festive sale banners, basic product SEO, and social sharing previews.
- **Future scope (do not block core launch):** AI Virtual Try-On, Style Quiz.

### Admin & Staff Operations
- Protected Admin Panel: sales analytics dashboard, product/category/collection CRUD, size/colour variant & image management, real-time variant-level inventory & stock movement history, order management & status lifecycle, returns/exchanges management, customer database (least-privilege), promo codes & discounts, GST invoice generation & PDF downloads (only after verified tax registration/GSTIN), staff management, and audit logs.
- **Three Staff Roles (server-enforced via explicit permission matrix):**
  1. `Super Admin` — Full administrative access, staff/role management.
  2. `Store Manager` — Inventory, orders, and discounts.
  3. `Fulfillment / Support Staff` — Order packing, shipping updates, and customer returns.

---

## 6. Six Mandatory Development Phases

1. **Phase 1 — Project setup and architecture** *(Current)*
2. **Phase 2 — Complete Admin Panel**
3. **Phase 3 — Customer Website**
4. **Phase 4 — Staff Panel and permissions**
5. **Phase 5 — Payment Gateway, GST, shipping and business settings**
6. **Phase 6 — Testing, security and deployment**

No phase may be marked complete until its exit gate is verified.

---

## 7. Confirmed Facts vs. Provisional Proposals vs. Open Questions

### Confirmed Facts
- Brand is `OUTFIT SENSE`, based in Udupi, Karnataka, India; women's D2C fashion (ages 18–45).
- Five catalogue groupings and subcategories defined in `PROJECT_OVERVIEW (2).md` §6.
- Three staff role names defined (`Super Admin`, `Store Manager`, `Fulfillment / Support Staff`).
- Visual direction: Warm ivory, soft beige, charcoal, champagne gold ("Modern Editorial Fashion Boutique").
- Workspace currently contains only `REF/` (`DESIGN (1).md`, `PROJECT_OVERVIEW (2).md`, `LOGO.jpeg`, `MODEL.mp4`) and no source code.

### Provisional Recommendations (Awaiting Owner Review)
- Tech stack options (proposed primary: Next.js App Router + TypeScript + Tailwind CSS + PostgreSQL + Prisma modular monolith; see `ARCHITECTURE.md` and `DECDEC-002`).
- Candidate HEX tokens for warm ivory / soft beige / charcoal / champagne gold.
- Conceptual domain schema (see `DATABASE_SCHEMA.md`).
- Draft staff permission matrix.

### Unresolved Business Decisions (Must Confirm Before Relevant Implementation / Launch)
1. **Brand assets (`REF/LOGO.jpeg`):** Confirm if `LOGO.jpeg` is final, whether clean SVG/transparent PNG exists without the corner watermark, and confirm approved HEX values + typography.
2. **Product catalogue:** Initial SKUs, SKU format, sizing labels, colour naming, prices, stock, garment measurements, care instructions, and real product photography.
3. **Delivery & courier:** Launch pin codes/regions (all-India vs. regional), courier partner/aggregator, shipping rates, free-shipping threshold, reverse pickup support, dispatch cut-off times.
4. **Payments & COD:** Confirm payment gateway (Razorpay mentioned, not finalized), merchant onboarding, COD eligibility, order value limits, COD fee, verification rules.
5. **GST & invoicing:** Confirm GST registration status, GSTIN, applicable tax rates/HSN, place-of-supply rules, and invoice numbering before enabling GST invoices.
6. **Returns & 7-day size exchange:** Exact 7-day start trigger (e.g., delivery date), eligible/excluded categories, refund vs. exchange-only rules, reverse shipping cost, exchange count limits, condition checks.
7. **Guest checkout & cart/stock rules:** Whether guest checkout is allowed; when stock is reserved/deducted (order placed vs. paid vs. confirmed) and released on unpaid/failed orders.
8. **Fit recommender & privacy:** Exact measurements requested, calculation logic, whether saved to account vs. session-only, retention/deletion rules.
9. **Reviews, gift wrap, promos, WhatsApp, policies:** Review photo moderation/consent rules, gift wrap pricing/rules, promo stacking rules, WhatsApp provider & consent triggers, exact legal/policy copy and support hours/contact details.
10. **Staff permission matrix & dashboard metrics:** Exact permissions per role, approval gates, and required dashboard KPIs/date ranges.
