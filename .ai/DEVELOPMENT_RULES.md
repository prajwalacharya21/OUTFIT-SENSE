# OUTFIT SENSE — Development Rules & Engineering Standards

**Status:** Active baseline (`2026-12-03`)

---

## 1. Source-of-Truth & Scope Discipline

1. **`REF/PROJECT_OVERVIEW (2).md` governs business rules.** Never copy wooden-toy branding, categories, or walnut-dominant palettes from `REF/DESIGN (1).md`.
2. **Never invent business facts.** Do not fabricate product SKUs, prices, fabric details, size charts, reviews, GSTIN, tax rates, courier names, delivery pin codes, or legal policies. Use clearly labelled dev-only fixtures when needed and block them in production.
3. **Follow the 6 Phases in order.** Do not mark a phase done until every item in its exit gate is verified.

---

## 2. Code Quality & Architecture Rules

1. **Strict TypeScript** (`strict: true`, no unverified `any`). Validate all external inputs (HTTP bodies, query params, env vars, webhook payloads) with runtime schemas (e.g., Zod).
2. **Keep boundaries clean:** UI components must not contain raw DB queries, payment secrets, or business-critical price/permission logic.
3. **No duplicated logic:** Extract shared domain helpers (currency formatting in INR paise, price/discount calculation, permission checks, validation schemas).
4. **Small, focused functions:** Shallow nesting, early returns, explicit error handling.
5. **Uniform state handling:** Every async UI flow must handle loading, empty, validation, success, and error states.
6. **No fake controls:** Never render non-functional 3D toggles, fake stock alerts, or unbacked badges ("Bestseller" without data).

---

## 3. Security, Privacy & Commerce Integrity

1. **Secrets hygiene:** Never commit `.env` files, API keys, private keys, or customer data. `.env.example` holds variable names and safe dummy placeholders only.
2. **Server-side authority:** Prices, discounts, promo rules, shipping fees, stock availability, and final order totals are always computed and validated on the server.
3. **Server-side RBAC:** Every admin and staff endpoint/action verifies authentication + role permission on the server.
4. **Payment integrity:** Never mark an order paid from a client-side redirect alone. Verify server-side signatures and enforce webhook idempotency.
5. **No raw card data:** Never collect, transmit through custom fields, or store card numbers/CVV.
6. **Fit data protection:** Treat height/weight/body measurements as sensitive PII; minimize collection, disclose usage, and provide user deletion.

---

## 4. Accessibility & Responsive Standards

1. Target **WCAG 2.2 AA**: 4.5:1 contrast for normal text, 3:1 for large text/UI graphics.
2. Mobile-first responsive design tested down to `320px` width with zero horizontal overflow.
3. Full keyboard operability (`Tab`, `Enter`, `Space`, `Escape` for overlays/drawers) with visible focus rings and managed focus trapping in modals/drawers.
4. Minimum `44x44px` practical touch targets for primary mobile controls.
5. Respect `prefers-reduced-motion`; essential product info and purchase CTAs must never depend on hover or animation completion.
6. Meaningful `alt` text for product/editorial images; empty `alt=""` for purely decorative visuals.

---

## 5. Git, Migrations & `.ai/` Documentation Rules

1. **Migrations:** Every schema change must be generated as a versioned migration and immediately documented in `.ai/DATABASE_SCHEMA.md`.
2. **Quality checks before reporting done:** Run lint, typecheck, relevant tests, and build after edits; inspect diff for accidental secrets or unrelated changes.
3. **Mandatory `.ai/` update after every task:**
   - Always update `.ai/CURRENT_STATE.md` and `.ai/DEVELOPMENT_LOG.md`.
   - Update `.ai/TASKS.md` & `.ai/PROGRESS.md` when task/phase status changes.
   - Update `.ai/FILE_MAP.md` when files are created, moved, renamed, or deleted.
   - Update `.ai/DECISIONS.md` / `.ai/ARCHITECTURE.md` / `.ai/DATABASE_SCHEMA.md` / `.ai/BUGS_AND_ISSUES.md` / `.ai/TESTING.md` / `.ai/DEPLOYMENT.md` whenever their domain changes.
4. **Factual reporting only:** Never report a test, build, or deployment as passing unless actually executed and observed after the final edit.
