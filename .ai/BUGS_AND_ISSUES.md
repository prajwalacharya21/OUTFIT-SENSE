# Bugs, Conflicts, and Known Gaps

Do not delete resolved issues; mark them **Resolved** with root cause and verification evidence.

---

## ISS-001 — Business & Brand Conflict Between `REF/DESIGN (1).md` and `REF/PROJECT_OVERVIEW (2).md`
- **Severity:** High (would cause wrong brand/product build if unnoticed)
- **Status:** **Resolved (Policy & Documentation)** — `2026-12-03`
- **Symptoms:** `REF/DESIGN (1).md` specifies a wooden-toy brand ("Little Wonders") with `#211713` walnut palette, toy categories, and age-guidance fields, whereas `REF/PROJECT_OVERVIEW (2).md` and `REF/LOGO.jpeg` define "OUTFIT SENSE", a D2C women's fashion store with warm ivory, soft beige, charcoal, and champagne gold.
- **Root Cause:** `DESIGN (1).md` was earlier adapted from `MODEL.mp4` (which is itself a luxury fashion AR video) for a different provisional toy concept.
- **Resolution:** Recorded `DEC-001` in `.ai/DECISIONS.md` and `.ai/PROJECT_CONTEXT.md`: `PROJECT_OVERVIEW (2).md` is authoritative; Little Wonders content and walnut palette are excluded; only compatible layout/accessibility/UX principles are reused.
- **Affected files:** `REF/DESIGN (1).md`, `.ai/DECISIONS.md`, `.ai/PROJECT_CONTEXT.md`.

---

## ISS-002 — `REF/LOGO.jpeg` Contains Watermark and Unconfirmed Brand Palette/Typography
- **Severity:** Medium
- **Status:** **Open (Blocked on Owner Input)** — `2026-12-03`
- **Symptoms:** `REF/LOGO.jpeg` is a flattened JPEG on a parchment background featuring a gold/navy crest, filigree `S` emblem, `OUTFIT SENSE / EST. 2024 / ROYAL CURATED FASHION` text, and a small Gemini sparkle watermark in the bottom-right corner. Exact brand HEX values and final typography are not specified in `PROJECT_OVERVIEW (2).md`.
- **Impact:** Cannot finalize production header SVG logo, favicon, or final brand colour tokens without owner confirmation.
- **Temporary Workaround:** Use provisional semantic CSS tokens (`DEC-003`) and avoid embedding the watermarked JPEG in production UI.
- **Affected files:** `REF/LOGO.jpeg`, `.ai/DECISIONS.md`.

---

## ISS-003 — Missing Operational, Legal, Tax, Payment, and Courier Confirmations
- **Severity:** High (blocks Phase 5 live integrations; does not block Phase 1 architecture/scaffolding)
- **Status:** **Open (Blocked on Owner Input)** — `2026-12-03`
- **Symptoms:** Unconfirmed items in `REF/PROJECT_OVERVIEW (2).md` §15: initial SKU list & photography, launch pin codes, courier partner, payment gateway finalization, COD rules, GST registration/GSTIN/HSN, 7-day size exchange exact policy, WhatsApp provider/consent, guest checkout choice, and detailed staff permission matrix.
- **Workaround:** Keep tax/GST invoicing, shipping rates, payment adapters, and policy pages modular and configurable behind safe sandbox/placeholder states until confirmed.

---

## ISS-004 — Major Stack & Scope Conflict Between Existing Next.js/Prisma Codebase and New React/Vite/JS/Supabase Phase 1 Specification
- **Severity:** Critical (blocks Checkpoint 2–4 development until owner authorizes migration/replacement)
- **Status:** **Open (Awaiting Explicit Owner Authorization)** — `2026-12-04`
- **Symptoms:**
  1. Existing codebase on disk (`src/`, `prisma/`, `package.json`, `next.config.ts`, `tsconfig.json`) implements Phases 1–2 using **Next.js 16.5.0 + TypeScript + Prisma 7.10.1 + PostgreSQL + custom `scrypt` sessions** per earlier `DEC-002` and `DEC-004`.
  2. New Phase 1 Admin Panel specification mandates **React + Vite + JavaScript + HTML + CSS + Tailwind CSS + Supabase Auth + Supabase PostgreSQL (`database_setup.sql` with UUIDs, `NUMERIC`, RLS, triggers) + Supabase Storage**, and explicitly forbids deviating from this stack or executing SQL remotely.
  3. New spec expands Phase 1 Admin scope to include Brand Management, Category nested subcategories (`Maxi/Midi/Mini/Sundresses`, `Anarkalis/Kurtis/Lehengas/Sarees`, `Co-ord Sets/Jumpsuits/Tunics`, `Evening Gowns/Cocktail Dresses`), Fabrics/Occasions/Size Charts, Banner Management, Shipping Settings, Website Settings, optional Suppliers (§5.7), and optional `admin_notifications`.
- **Root Cause:** Project brief updated from Next.js/Prisma modular monolith to React/Vite/JavaScript + Supabase architecture.
- **Resolution Pending:** Present Checkpoint 1 Repository Audit (`DEC-005` proposed) and obtain explicit owner authorization before archiving/replacing the existing Next.js/Prisma codebase and preparing `database_setup.sql`.
- **Affected files:** `package.json`, `src/*`, `prisma/*`, `.ai/*`.
