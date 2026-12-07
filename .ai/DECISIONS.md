# Decision Records

---

## DEC-001 — Resolve `Little Wonders` (`REF/DESIGN (1).md`) vs. `OUTFIT SENSE` (`REF/PROJECT_OVERVIEW (2).md`) Conflict
- **Date:** 2026-12-03
- **Status:** Accepted (mandated by project brief & source-of-truth rules)

### Context
`REF/DESIGN (1).md` is titled "Premium Immersive Handcrafted E-commerce" and adapts `REF/MODEL.mp4` (the Orizon luxury fashion AR concept video) into a provisional wooden-toy and Indian-craft store named **Little Wonders**, complete with walnut-heavy color tokens, toy categories, age suitability fields, and craft storytelling. In contrast, `REF/PROJECT_OVERVIEW (2).md` and `REF/LOGO.jpeg` define **OUTFIT SENSE**, a single-brand D2C women's fashion e-commerce store based in Udupi, Karnataka, India, using a warm ivory, soft beige, charcoal, and champagne gold editorial boutique direction.

### Decision
1. `REF/PROJECT_OVERVIEW (2).md` is the authoritative business and functional requirements baseline.
2. All Little Wonders / wooden-toy branding, categories, copy, product fields, and walnut-dominant brand identity in `REF/DESIGN (1).md` are **rejected** for implementation.
3. Only domain-agnostic visual, structural, UX, performance, and WCAG 2.2 AA accessibility principles from `REF/DESIGN (1).md` (and fashion composition inspiration from `REF/MODEL.mp4`) will be carried forward, adapted to women's apparel and the OUTFIT SENSE palette.

### Alternatives considered
- **Adopt `DESIGN (1).md` literally (including walnut palette/craft framing):** Rejected because it contradicts the women's fashion brand identity and `PROJECT_OVERVIEW (2).md`.
- **Discard `DESIGN (1).md` and `MODEL.mp4` entirely:** Rejected because `MODEL.mp4` is actually a fashion boutique concept and `DESIGN (1).md` contains valuable responsive, glass-surface legibility, checkout-clarity, and accessibility guidance.

### Reason
Preserves alignment with the actual business (OUTFIT SENSE) while retaining the strongest architectural, accessibility, and editorial UX guidelines from the design blueprint.

### Consequences
- All OUTFIT SENSE HEX colour tokens remain provisional until confirmed by the project owner.
- Product cards, ratios, and PDPs must follow women's apparel needs (4:5 or 3:4 portrait fashion framing, fabric, size chart, colour/size variants) rather than square toy specs.

---

## DEC-002 — Application Stack & Architecture (Modular Monolith)
- **Date:** 2026-12-03
- **Status:** Superseded by `DEC-005` (archived on Git branch `archive/nextjs-prisma-v1`)

### Context
Workspace inspection confirmed `d:\PROJECT` contains no existing source code, package manifest, database, or deployment configuration. The project requires:
- High mobile performance and SEO/Open Graph support for Instagram-driven traffic and product/category pages.
- A rich, role-protected Admin Panel and Staff Workspace.
- Transactional integrity for variant-level inventory, promo codes, orders, idempotent payment webhooks, and future GST invoices.
- Potential deployment to Vercel (explicitly noted as a possibility to evaluate for compatibility).

### Decision (Proposed)
Recommend a **TypeScript Modular Monolith** built on:
- **Framework:** Next.js (App Router) with React + TypeScript (strict mode).
- **Styling / UI:** Tailwind CSS + CSS custom-property design tokens + accessible headless primitives (e.g., Radix UI / React Aria) for drawers, dialogs, focus management, and WCAG 2.2 AA compliance.
- **Backend / API:** Next.js Route Handlers & Server Actions for BFF/API endpoints, backed by a clearly separated `src/server/` domain & service layer (decoupled from UI).
- **Database & Migrations:** PostgreSQL + Prisma ORM (with versioned SQL migrations and row-level transactional locking for variant inventory).
- **Auth:** Server-verified HTTP-only session cookies (e.g., Auth.js / Lucia-style DB sessions or custom secure session store) supporting distinct customer vs. staff/admin RBAC checks.
- **Validation & Testing:** Zod (shared schema contracts), ESLint, Prettier, Vitest (unit/integration), Playwright (E2E & responsive checks).

### Alternatives considered
1. **Separate React/Vite SPA + Node (NestJS/Fastify) or Python (FastAPI) API:** Strong physical separation, but duplicates routing/type contracts, complicates SSR/ISR SEO for fashion product pages, and requires managing two deployments/CORS early on.
2. **Headless commerce platform (e.g., Medusa.js) + Next.js storefront:** Built-in commerce entities, but introduces steep framework coupling, extra infrastructure (Redis/worker), and friction when customizing India-specific 7-day size exchanges, GST configuration gates, and staff role matrices.
3. **Django / Laravel monolith:** Mature admin & ORM, but less seamless for interactive modern storefront galleries/drawers and less native to Vercel hosting if Vercel is chosen.

### Reason
A Next.js + TypeScript + PostgreSQL + Prisma modular monolith provides fast SEO-friendly mobile rendering, single-language type safety from DB to UI, clean internal domain boundaries (easy to split later if ever needed), straightforward Vercel + managed Postgres hosting (e.g., Neon/Supabase/RDS), and zero unnecessary microservice overhead for a single-brand launch.

### Consequences
- Vercel serverless functions have execution time/memory limits; long-running jobs (e.g., future bulk exports or webhook retries) must be designed cleanly and media stored in external object storage (e.g., Cloudinary/S3/R2), never on local disk.
- Requires owner sign-off before scaffolding (`P1-004`).

---

## DEC-003 — Provisional OUTFIT SENSE Design Tokens (Candidate Palette & Typography)
- **Date:** 2026-12-03
- **Status:** Accepted as Provisional (implemented as CSS variables in `src/styles/tokens.css`; exact HEX values await final owner brand approval)

### Context
`PROJECT_OVERVIEW (2).md` specifies warm ivory, soft beige, charcoal, and champagne gold without exact HEX values. `REF/LOGO.jpeg` uses warm ivory/parchment background, gold/champagne metallic filigree, and deep navy/charcoal lettering (`OUTFIT SENSE`), with a Gemini watermark in the corner.

### Decision (Proposed)
Establish **provisional** CSS variables mapped to semantic roles so UI work does not hardcode colours or accidentally adopt `DESIGN (1).md`'s `#211713` Walnut palette:
- **Canvas / Backgrounds (Provisional):** Warm Ivory `#FAF7F2`, Soft Beige `#F2EAE0`, Elevated Ivory `#FFFFFF`, Border Sand `#E5DDD0`.
- **Text / Ink (Provisional):** Charcoal `#1F1F23`, Muted Charcoal `#595652`.
- **Brand Accents (Provisional):** Champagne Gold `#C5A46D` (accent/border/highlight—never used for small body text on light backgrounds due to contrast), Deep Atelier Navy `#1B263B` *(optional candidate matching `LOGO.jpeg`, confirm with owner)*.
- **Typography (Provisional):** Editorial serif display (`Cormorant Garamond` or `Playfair Display`) + clean UI sans-serif (`Plus Jakarta Sans` or `Inter`), loaded cleanly with system fallbacks.

### Alternatives considered
- Wait to define any CSS variables until final brand guidelines arrive (slows Phase 1 setup) or reuse Walnut tokens (violates source-of-truth rules).

### Reason
Using semantic CSS variables (`--bg-canvas`, `--text-primary`, `--accent-gold`, etc.) lets Phase 1–3 progress cleanly while allowing instant token updates once final brand HEX values and vector logo files are supplied.

### Consequences
- All tokens must remain explicitly flagged `PROVISIONAL` in code comments and `.ai/PROJECT_CONTEXT.md` until owner approval.

---

## DEC-004 — Staff Authentication & Session Mechanism (`scrypt` + DB-Backed HTTP-Only Sessions)
- **Date:** 2026-12-04
- **Status:** Superseded by `DEC-005` (replaced by Supabase Auth + DB RLS in `main`)

### Context
Phase 2 requires secure staff authentication, server-side RBAC enforcement, session revocation when deactivating a staff member, and compatibility with Windows Node `v25.2.1` without native C++ build tool dependencies.

### Decision
1. Use Node's built-in `crypto.scrypt` with a 16-byte random per-password salt and `timingSafeEqual` (`src/server/auth/password.ts`).
2. Issue 32-byte random session tokens stored as SHA-256 hashes in PostgreSQL (`Session.tokenHash`) with a 12-hour TTL, delivered via `httpOnly`, `sameSite: 'lax'`, `secure` (in production) cookie `os_session` (`src/server/auth/session.ts`).
3. Enforce authentication and granular permissions server-side in `requireStaffPage()` and `requireStaffApi()`.

### Alternatives considered
- **Stateless JWTs:** Harder to revoke immediately upon staff deactivation or role downgrade.
- **Native `bcrypt` package:** Requires native compilation on Windows / Node 25.

### Reason
Zero native compilation issues, immediate server-side session revocation on logout or staff deactivation, and explicit per-endpoint RBAC checks.

### Consequences
- Every authenticated admin request queries the `Session` table by indexed `tokenHash`.

---

## DEC-005 — Stack Pivot: React + Vite + JavaScript + Tailwind CSS + Supabase
- **Date:** 2026-12-04
- **Status:** Accepted (owner replied `approved` on 2026-12-04; prior Next.js/Prisma work archived on `archive/nextjs-prisma-v1`)

### Context
The Phase 1 Admin Panel & Database Development specification mandates React + Vite + JavaScript + HTML + CSS + Tailwind CSS + Supabase Authentication + Supabase PostgreSQL (`database_setup.sql` executed manually by owner) + Supabase Storage.

### Decision
1. Archived the prior Next.js + TypeScript + Prisma codebase to Git branch `archive/nextjs-prisma-v1`.
2. Replaced `main` with a clean React + Vite + JavaScript + Tailwind CSS v4 + Supabase Admin Panel and consolidated `database_setup.sql`.

---

## DEC-006 — Phase 1 Scope: Defer Suppliers (§5.7) & Include Admin Notifications (§5.18 / §6)
- **Date:** 2026-12-04
- **Status:** Accepted (per §5.7 / §5.18 guidance and owner approval)

### Context
- `REF/PROJECT_OVERVIEW (2).md` describes OUTFIT SENSE as a single-brand D2C store selling curated and in-house collections without external supplier workflows; §5.7 directs deferring supplier tracking if not required.
- §5.18 and §6 cover Admin Notifications and Activity Logs (`admin_notifications`, `activity_logs`).

### Decision
- Defer Dealer / Supplier Management to a future phase if external vendor tracking is requested later.
- Include `admin_notifications` (low-stock/out-of-stock alerts generated by `adjust_variant_stock`) alongside `activity_logs`.

---

## DEC-007 — Main 3D Spatial Storefront at `/` & Admin Panel Scoped to `/admin/*`
- **Date:** 2026-12-04
- **Status:** Accepted (owner approved on 2026-12-04)

### Context
Owner requested building the main customer website inspired by `REF/MODEL.mp4` ("Orizon AR Concept") with 3D spatial animations while completely preserving the existing Admin Operations Panel.

### Decision
1. Moved the protected Admin Panel routes cleanly to `/admin/*` (`/admin/login` + `/login` alias) with a quick `"Storefront ↗"` header link back to `/`.
2. Built the main customer storefront at `/` combining the OUTFIT SENSE palette (`Warm Ivory`, `Soft Beige`, `Charcoal`, `Champagne Gold`) with `MODEL.mp4`-inspired 3D perspective depth: frosted-glass spatial hero with pointer parallax and category matrix, 3D depth card carousel, interactive `360°` orbital garment stage (drag/slider/auto-orbit across multi-angle photography), wishlist, and slide-over bag drawer.
3. Prepared `storefront_public_read.sql` granting read-only `anon` `SELECT` strictly to `status = 'active'` storefront items; until executed or active live products exist, `fetchStorefrontCatalogue()` renders the curated verified AI demo showcase cleanly without broken images.

---

## DEC-008 — Expand Catalogue Categories to Include Boys Hoodies & Men's T-Shirts
- **Date:** 2026-12-04
- **Status:** Accepted (owner explicitly requested Boys Hoodies & Men's T-Shirts)

### Decision
Expanded category taxonomy beyond the initial women's apparel scope (`PROJECT_OVERVIEW (2).md`) by adding `Boys Wear` (`boys-wear` -> `Boys Hoodies`) and `Men's Wear` (`mens-wear` -> `Men's T-Shirts`) across SQL seed migrations and Storefront filter pills.

---

## DEC-009 — Server-Verified Razorpay Integration & Idempotent Webhook Reconciliation (Phase 4)
- **Date:** 2026-12-05
- **Status:** Accepted (owner approved Phase 4 plan on 2026-12-05)

### Decision
1. Extend the existing checkout, `payments`, and `orders` schema (`checkout_system_migration.sql` + standalone `razorpay_payment_migration.sql`) rather than creating duplicate checkout/payment tables; fix `calculate_checkout_quote` (`standard_shipping_charge`) and lock manual `payment_status` overrides with `guard_payment_status_update()`.
2. Enforce server-side payment lifecycle in Supabase Edge Functions (`razorpay-checkout` & `razorpay-webhook`): customer ownership checks on every action, server-computed totals, `payments.gateway_order_id` binding, constant-time HMAC-SHA256 signature verification, Razorpay Payments API amount/currency verification, atomic `verify_gateway_payment_internal`, safe `record_failure`, `razorpay_webhook_events` deduplication, and `super_admin`-only full/partial `refunds` (`create_refund`).
3. Keep `RAZORPAY_KEY_SECRET` and `RAZORPAY_WEBHOOK_SECRET` strictly in Supabase Edge Function secrets, remain in Test Mode (`rzp_test_...`) until Live Mode sign-off, and route failed/cancelled Razorpay payments cleanly to `/payment-failed/:id` with retry support.


