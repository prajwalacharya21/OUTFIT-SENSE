# OUTFIT SENSE — System Architecture

**Status:** **Phase 1 Implemented** (Next.js App Router + TypeScript + Tailwind CSS v4 + Prisma 7 + PostgreSQL Modular Monolith per `DEC-002`)  
**Last updated:** 2026-12-04

---

## 1. Confirmed Implementation vs. Upcoming Phases

- **Confirmed Implementation (Phase 1):**
  - **Runtime & Package Manager:** `Node.js v25.2.1`, `npm 11.6.2`, `Git 2.52.0`.
  - **App Framework:** Next.js `16.5.0` (App Router, Turbopack), React `19.3.1`, TypeScript `6.0.3` (strict mode).
  - **Styling & Icons:** Tailwind CSS `4.1.8` (`@tailwindcss/postcss`), `lucide-react`, provisional CSS tokens in `src/styles/tokens.css`, Google Fonts (`Cormorant Garamond` + `Plus Jakarta Sans`).
  - **Validation & Testing:** Zod `4.3.6`, ESLint `9.27.0` (`eslint-config-next 16.5.0`), Prettier `3.5.3`, Vitest `4.1.12`.
  - **Database & ORM:** PostgreSQL via Prisma `7.10.1` + `@prisma/adapter-pg` + `pg` (`prisma7.config.ts`, `prisma/schema.prisma`), using `prisma dev` local Prisma Postgres (`outfit-sense` on port `51217` / shadow `51218`) for local development.
- **Upcoming Phases (Not Yet Implemented):**
  - Phase 2: Admin Panel UI, auth/sessions, catalogue CRUD, variant inventory workflows, orders, returns, promotions, audit UI.
  - Phase 3: Full Customer Storefront (product search/filters, PDP, size guide, cart, checkout, customer accounts, reviews).
  - Phase 4: Dedicated Staff Fulfilment Workspace & RBAC testing.
  - Phase 5: Live Payment Gateway, Courier/Pin-code Serviceability, GST Invoicing, WhatsApp notifications.
  - Phase 6: Full E2E/A11y/security audit and production deployment.

---

## 2. Technology Options Comparison (Recorded at `DEC-002`)

| Layer | Selected Option A *(Implemented)* | Option B *(Not Selected)* | Option C *(Not Selected)* |
|---|---|---|---|
| **App & UI Framework** | **Next.js (App Router) + React + TypeScript** | Vite React SPA + Fastify/NestJS API | Next.js + Medusa.js Headless |
| **Styling & A11y** | Tailwind CSS v4 + CSS Token Variables | Tailwind + custom components | Tailwind + Medusa UI |
| **Database & ORM** | **PostgreSQL + Prisma ORM (`7.10.1`)** | PostgreSQL + Drizzle ORM | PostgreSQL + MikroORM |
| **Auth & Sessions** | DB-backed HTTP-only secure sessions *(Phase 2)* | JWT + Refresh tokens | Medusa auth + custom RBAC |
| **Media Storage** | External object storage *(TBD before Phase 2/3 upload)* | S3 + CloudFront | Local/S3 adapter |
| **Hosting** | Vercel (or Docker/Node PaaS) + Managed Postgres | Separate SPA + API containers | Container PaaS + Redis + Postgres |

---

## 3. Logical System Areas & Implemented Route Boundaries

1. **Customer Storefront (`src/app/(storefront)/*`):**
   - `/` (editorial home foundation), `/collections`, `/products`.
   - Mobile-first layout, sticky translucent navigation bar, skip-to-content link, reduced-motion tokens.
2. **Admin Application (`src/app/admin/*`):**
   - `/admin` boundary with `noindex, nofollow` metadata. Server-side RBAC enforcement for `SUPER_ADMIN` and `STORE_MANAGER` planned in Phase 2.
3. **Staff Fulfilment Workspace (`src/app/staff/*`):**
   - `/staff` boundary with `noindex, nofollow` metadata. Server-side RBAC enforcement for `FULFILLMENT_SUPPORT` planned in Phase 4.
4. **System Health API (`src/app/api/health/route.ts`):**
   - `GET /api/health` verifies environment parsing (`src/lib/env.ts`) and live PostgreSQL connectivity (`SELECT 1`).

### Current Modular Directory Layout
```
src/
├── app/
│   ├── (storefront)/        # Storefront routes: /, /collections, /products
│   ├── admin/               # Admin Panel boundary (/admin)
│   ├── staff/               # Staff Fulfilment boundary (/staff)
│   ├── api/health/          # Health check endpoint
│   ├── globals.css
│   └── layout.tsx
├── generated/prisma/        # Generated Prisma Client (gitignored/eslint-ignored from lint)
├── lib/                     # Env validation (env.ts), INR currency formatter (format.ts) + tests
├── server/
│   ├── auth/                # Role & permission matrix baseline (roles.ts) + tests
│   └── repositories/        # Prisma DB singleton (db.ts)
└── styles/
    └── tokens.css           # Provisional OUTFIT SENSE CSS tokens
```

---

## 4. Security, Privacy & Non-Functional Architecture

- **Secrets:** Validated at startup via Zod (`src/lib/env.ts`). Production mode refuses default placeholder `SESSION_SECRET`. `.env` is excluded via `.gitignore`.
- **RBAC Baseline:** Explicit role-to-permission mapping defined in `src/server/auth/roles.ts` (`SUPER_ADMIN`, `STORE_MANAGER`, `FULFILLMENT_SUPPORT`, `CUSTOMER`).
- **Truthfulness Guard:** No fabricated product prices, inventory numbers, GSTINs, delivery promises, or reviews are rendered on the storefront.
