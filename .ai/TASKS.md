# OUTFIT SENSE — Task Queue

Status legend: `Not Started` | `In Progress` | `Blocked` | `Done`

---

## Phase 1 — Project Setup and Architecture

### P1-001 — Inspect existing repository, `REF/`, and local environment
- **Phase:** 1
- **Status:** Done
- **Description:** Inspect `d:\PROJECT`, read all files in `REF/`, verify presence/absence of existing code, manifests, migrations, and git history, and check available local runtimes/tools.
- **Dependencies:** None
- **Acceptance criteria:**
  - [x] Full directory tree of `d:\PROJECT` inspected
  - [x] All files in `REF/` (`DESIGN (1).md`, `PROJECT_OVERVIEW (2).md`, `LOGO.jpeg`, `MODEL.mp4`) inspected
  - [x] Available local runtimes checked (`node`, `npm`, `pnpm`, `git`, `python`)
  - [x] Findings recorded in `.ai/FILE_MAP.md` and `.ai/CURRENT_STATE.md`
- **Verification evidence:** `Get-ChildItem -Force -Recurse -Depth 3` showed only `D:\PROJECT\REF\` with 4 files; `read_file` inspected all 816 lines of `DESIGN (1).md`, all 653 lines of `PROJECT_OVERVIEW (2).md`, `LOGO.jpeg`, and `MODEL.mp4`; runtime command verified `node v25.2.1`, `npm 11.6.2`, `git 2.52.0.windows.1`, `Python 3.14.2`, `pnpm` absent.
- **Related files:** `REF/DESIGN (1).md`, `REF/PROJECT_OVERVIEW (2).md`, `REF/LOGO.jpeg`, `REF/MODEL.mp4`, `.ai/FILE_MAP.md`, `.ai/CURRENT_STATE.md`

### P1-002 — Resolve reference conflict and initialize `.ai/` memory
- **Phase:** 1
- **Status:** Done
- **Description:** Resolve `Little Wonders` (`DESIGN (1).md`) vs. `OUTFIT SENSE` (`PROJECT_OVERVIEW (2).md`) conflict and create all mandatory `.ai/` documentation files.
- **Dependencies:** `P1-001`
- **Acceptance criteria:**
  - [x] Conflict and resolution recorded in `.ai/DECISIONS.md` (`DEC-001`) and `.ai/PROJECT_CONTEXT.md`
  - [x] All 13 mandatory `.ai/` files (plus `README.md`) created with accurate baseline facts
- **Verification evidence:** Files written and verified in `d:\PROJECT\.ai\`.
- **Related files:** `.ai/*`

### P1-003 — Propose stack, architecture, provisional design tokens, and conceptual schema for owner review
- **Phase:** 1
- **Status:** Done
- **Description:** Document technology stack comparisons, system boundaries, provisional OUTFIT SENSE design tokens, and initial conceptual domain model; obtain owner confirmation on stack and open Phase 1 items before generating application code.
- **Dependencies:** `P1-002`
- **Acceptance criteria:**
  - [x] Stack options and trade-offs documented in `.ai/ARCHITECTURE.md` and `.ai/DECISIONS.md` (`DEC-002`)
  - [x] Provisional palette tokens documented without using Walnut as approved palette (`DEC-003`)
  - [x] Conceptual entities, invariants, and migration strategy drafted in `.ai/DATABASE_SCHEMA.md`
  - [x] Owner reviews findings and confirms stack/direction to proceed with scaffolding
- **Verification evidence:** Owner replied `PROCEED` on 2026-12-03; `DEC-002` accepted.
- **Related files:** `.ai/ARCHITECTURE.md`, `.ai/DECISIONS.md`, `.ai/DATABASE_SCHEMA.md`

### P1-004 — Scaffold application structure, Git repository, and environment templates
- **Phase:** 1
- **Status:** Done
- **Description:** Initialize Git, scaffold Next.js App Router + TypeScript + Tailwind CSS v4, configure `.gitignore`, `.env.example` (no real secrets), and directory boundaries for storefront, admin, staff, shared domain/UI, and integrations.
- **Dependencies:** `P1-003`
- **Acceptance criteria:**
  - [x] Application boots locally via documented commands
  - [x] `.env.example` documents required env variable names without real secrets
  - [x] `.gitignore` excludes `.env*` (except `.env.example`), build outputs, and `node_modules`
  - [x] Route boundaries for storefront, admin, and staff established
- **Verification evidence:** `git init` succeeded; `git status --short` confirms `.env` is ignored; `npm run start` served `/`, `/collections`, `/products`, `/admin`, `/staff`, and `/api/health` with HTTP `200`.
- **Related files:** `package.json`, `.gitignore`, `.env.example`, `src/lib/env.ts`, `src/app/(storefront)/*`, `src/app/admin/*`, `src/app/staff/*`, `src/app/api/health/route.ts`

### P1-005 — Configure linting, formatting, strict type-checking, and test runner
- **Phase:** 1
- **Status:** Done
- **Description:** Set up automated quality gates (ESLint, Prettier, TypeScript strict mode, Vitest unit/integration test runner, and baseline accessibility/responsive setup).
- **Dependencies:** `P1-004`
- **Acceptance criteria:**
  - [x] `lint`, `typecheck`, `test`, and `build` scripts pass cleanly
- **Verification evidence:** `npm run check` (`tsc --noEmit`, `eslint .`, `prettier --check .`, `vitest run` — 3 files / 9 tests) and `npm run build` all exited `0`.
- **Related files:** `tsconfig.json`, `eslint.config.mjs`, `.prettierrc`, `vitest.config.mts`, `src/lib/*.test.ts`, `src/server/auth/roles.test.ts`

### P1-006 — Configure provisional design tokens and database migration baseline
- **Phase:** 1
- **Status:** Done
- **Description:** Implement provisional OUTFIT SENSE design tokens (clearly marked provisional) and establish the relational database + migration tool + clearly labelled non-production development seed fixtures.
- **Dependencies:** `P1-004`
- **Acceptance criteria:**
  - [x] Provisional tokens reflect warm ivory, soft beige, charcoal, and champagne gold
  - [x] Initial database schema documented in `.ai/DATABASE_SCHEMA.md` and applied via migration tool
  - [x] Dev seed script populates clearly labelled structural/sample fixtures only in non-production environments
- **Verification evidence:** `src/styles/tokens.css` uses provisional Warm Ivory / Soft Beige / Charcoal / Champagne Gold variables; `npx prisma migrate dev --name init_foundation` created and applied `prisma/migrations/20261203182851_init_foundation/migration.sql`; `npm run db:seed` succeeded; `/api/health` reported `"database":"connected"`.
- **Related files:** `src/styles/tokens.css`, `src/app/globals.css`, `prisma7.config.ts`, `prisma/schema.prisma`, `prisma/seed.ts`, `src/server/repositories/db.ts`

### P1-007 — Verify Phase 1 Exit Gate
- **Phase:** 1
- **Status:** Done
- **Description:** Verify local startup, `.ai/` completeness, absence of secrets, automated quality checks, and conflict removal before starting Phase 2.
- **Dependencies:** `P1-004`, `P1-005`, `P1-006`
- **Acceptance criteria:**
  - [x] Project starts locally using documented steps
  - [x] Architecture and technology decisions accepted and recorded
  - [x] `.ai/` files accurately describe the repository
  - [x] No production secrets committed
  - [x] Basic automated quality checks pass
- **Verification evidence:** `npm run check` (9 tests passed), `npm run build` (passed), live HTTP checks on `/`, `/collections`, `/products`, `/admin`, `/staff`, and `/api/health` (all `200`, DB `connected`), `git status` verified `.env` excluded.
- **Related files:** `.ai/*`

---

## Phase 2 — Complete Admin Panel *(Done — Exit Gate Verified 2026-12-04)*

- **P2-001** — Design and approve staff permission matrix & authentication/session security (`Status: Done`, deps: `P1-007`) — Verified `roles.ts`, `password.ts`, `session.ts`, and `password.test.ts` + `roles.test.ts`.
- **P2-002** — Admin authentication, route protection, and server-side RBAC guards (`Status: Done`, deps: `P2-001`) — Verified `/admin/login`, `/api/auth/*`, `requireStaffPage`, `requireStaffApi`, 401/403 enforcement.
- **P2-003** — Categories, collections, products, sizes, colours, fabrics, occasions, and media management (`Status: Done`, deps: `P2-002`) — Verified `/admin/catalogue`, `/admin/catalogue/[id]`, and `/api/admin/products*` + archive safeguard.
- **P2-004** — Variant-level real-time inventory & stock movement ledger (`Status: Done`, deps: `P2-003`) — Verified `/admin/inventory`, `/api/admin/inventory`, atomic `adjustVariantInventory`, negative-stock `409` guard.
- **P2-005** — Order management & status history (`Status: Done`, deps: `P2-004`) — Verified `/admin/orders`, `/admin/orders/[id]`, `/api/admin/orders*`, state machine & cancel confirmation + stock release.
- **P2-006** — Return & exchange administration (`Status: Done`, deps: `P2-005`) — Verified `/admin/returns`, `/api/admin/returns*`, restock & exchange dispatch transactions.
- **P2-007** — Least-privilege customer records (`Status: Done`, deps: `P2-002`) — Verified `/admin/customers` & `/api/admin/customers` PII masking for non-Super-Admin vs. full for Super Admin.
- **P2-008** — Promo codes & discount administration (`Status: Done`, deps: `P2-002`) — Verified `/admin/promotions`, `/api/admin/promotions*`, discount math tests & delete safeguard.
- **P2-009** — GST invoice administration shell (disabled/configurable until verified tax details) (`Status: Done`, deps: `P2-005`) — Verified `/admin/invoices`, `/api/admin/tax-config` (`gstEnabled: false` default, GSTIN format gate).
- **P2-010** — Staff accounts, role assignment, audit log viewer, and dashboard analytics (`Status: Done`, deps: `P2-002`) — Verified `/admin`, `/admin/staff`, `/admin/audit`, self-deactivation `409` guard.
- **P2-011** — Phase 2 testing & exit-gate verification (`Status: Done`, deps: `P2-003`..`P2-010`) — Verified `npm run check` (17 tests), `npm run build` (36 routes), and live authenticated verification suite against Postgres.

---

## Phase 3 — Customer Website *(High-Level Queue — Expand After Phase 2)*

- **P3-001** — Editorial storefront shell, navigation, homepage, collections, and category pages (`Status: Not Started`, deps: `P2-011`)
- **P3-002** — Smart search and attribute filters (size, colour, fabric, occasion, price) (`Status: Not Started`, deps: `P3-001`)
- **P3-003** — Product detail page, image gallery, garment/fabric details, interactive size guide (`Status: Not Started`, deps: `P3-001`)
- **P3-004** — Customer accounts, profile, and address book (`Status: Not Started`, deps: `P3-001`)
- **P3-005** — Wishlist and persistent cart (`Status: Not Started`, deps: `P3-003`)
- **P3-006** — Server-validated checkout (test mode), order confirmation, customer order history & status (`Status: Not Started`, deps: `P3-004`, `P3-005`)
- **P3-007** — Verified customer reviews with moderated photo uploads (`Status: Not Started`, deps: `P3-006`)
- **P3-008** — Basic SEO metadata, Open Graph social previews, accessibility, and responsive verification (`Status: Not Started`, deps: `P3-001`..`P3-007`)

---

## Phase 4 — Staff Panel and Permissions *(High-Level Queue — Expand After Phase 3)*

- **P4-001** — Role-separated staff workspace & server-enforced permission matrix (`Status: Not Started`, deps: `P3-008`)
- **P4-002** — Order packing, fulfilment tasks, shipment updates, and return/exchange workflow (`Status: Not Started`, deps: `P4-001`)
- **P4-003** — Staff action attribution, least-privilege data redaction, session expiry, and permission tests (`Status: Not Started`, deps: `P4-002`)

---

## Phase 5 — Payment Gateway, GST, Shipping, and Business Settings *(High-Level Queue — Expand After Phase 4)*

- **P5-001** — Payment gateway integration (sandbox/test mode, server verification, idempotent webhooks) (`Status: Not Started`, deps: `P4-003` + owner provider confirmation)
- **P5-002** — Courier integration, pin-code serviceability, shipping rates, tracking, and reverse pickup (`Status: Not Started`, deps: `P4-003` + owner courier/coverage confirmation)
- **P5-003** — Confirmed GST invoice settings & PDF generation (`Status: Not Started`, deps: `P4-003` + confirmed GST registration details)
- **P5-004** — Store settings, legal/policy pages, support contact, and WhatsApp notifications with consent (`Status: Not Started`, deps: `P4-003` + policy/provider confirmation)

---

## Phase 6 — Testing, Security, and Deployment *(High-Level Queue — Expand After Phase 5)*

- **P6-001** — Full automated test suite (unit, integration, E2E, RBAC, webhook idempotency, concurrency) (`Status: Not Started`, deps: `P5-004`)
- **P6-002** — Security, accessibility (WCAG 2.2 AA), performance, and image optimization audit (`Status: Not Started`, deps: `P6-001`)
- **P6-003** — Backup/restore verification, GitHub/CI workflow, hosting/DNS/HTTPS deployment, and handover runbook (`Status: Not Started`, deps: `P6-002`)
