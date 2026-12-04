# Testing Strategy & Verification Log

**Status:** **Phase 1 Automated Checks Active** (`vitest 4.1.12`, `tsc`, `eslint`, `prettier`)  
**Last updated:** 2026-12-04

---

## 1. Testing Layers

| Layer | Tooling | Scope & Critical Assertions |
|---|---|---|
| **Static Checks** | TypeScript (`tsc --noEmit`), ESLint (`eslint .`), Prettier (`prettier --check .`) | Strict type safety, Next.js/TS lint rules, formatting gate |
| **Unit Tests** | Vitest (`vitest run`) | Env validation & production placeholder guard (`env.test.ts`), INR paise formatting (`format.test.ts`), RBAC role permission matrix (`roles.test.ts`), plus upcoming Phase 2–5 domain rules |
| **Integration Tests** | Vitest + test PostgreSQL DB *(Phase 2+)* | API route handlers, server-side RBAC enforcement (`401`/`403`), variant stock atomic transactions & concurrency, idempotent webhook replay handling |
| **End-to-End (E2E)** | Playwright *(Phase 3/6)* | Full purchase journey, admin product/variant CRUD, staff fulfilment role isolation |
| **Responsive & A11y** | Playwright viewports (`320px`–`1440px`) + `@axe-core/playwright` *(Phase 3/6)* | Zero horizontal overflow at `320px`, keyboard navigation, WCAG 2.2 AA contrast & labels |

---

## 2. Mandatory Verification Rules

1. Never mark a task or phase complete without running the relevant checks and recording actual output here.
2. Never claim tests pass if skipped, mocked beyond unit boundaries, or not re-run after the final edit.
3. Payment & webhook tests in Phase 5 must cover: success, failure, user cancellation, retry, and duplicate webhook delivery.
4. RBAC tests in Phase 2 & 4 must verify direct HTTP requests fail with `401`/`403` for unauthorized roles.

---

## 3. Executed Test & Build Runs

| Date | Phase / Task | Command | Scope | Result | Notes |
|---|---|---|---|---|---|
| 2026-12-03 | `P1-001` | — | Pre-code inspection only | N/A | `.ai/` initialized |
| 2026-12-04 | `P1-005`..`P1-007` | `npm run check` | `tsc --noEmit`, `eslint .`, `prettier --check .`, `vitest run` | **Passed** | 3 test files, 9 tests passed (`env.test.ts`, `format.test.ts`, `roles.test.ts`) |
| 2026-12-04 | `P1-007` | `npm run build` | Next.js `16.5.0` production build (Turbopack) | **Passed** | Routes `/`, `/_not-found`, `/admin`, `/api/health`, `/collections`, `/products`, `/staff` compiled |
| 2026-12-04 | `P1-007` | `Invoke-WebRequest` against `npm run start` + `prisma dev` | Live HTTP checks on `/`, `/collections`, `/products`, `/admin`, `/staff`, `/api/health` | **Passed** | All 6 routes returned `200`; `/api/health` returned `status: "ok"`, `database: "connected"` |
| 2026-12-04 | `P2-011` | `npm run check` | `next typegen && tsc --noEmit`, `eslint .`, `prettier --check .`, `vitest run` | **Passed** | 5 test files, 17 tests passed (`env`, `format`, `roles`, `password`, `orders`) |
| 2026-12-04 | `P2-011` | `npm run build` | Next.js `16.5.0` production build | **Passed** | All 36 routes compiled cleanly |
| 2026-12-04 | `P2-011` | `verify-phase2.mjs` against `npm run start` + `prisma dev` | Live auth, 401/403 RBAC, PII masking, self-lockout `409`, product/variant/stock persistence, negative-stock `409`, promo validation/CRUD, invalid order transition `409`, all Admin SSR routes, logout revocation | **Passed** | All assertions passed (`exit 0`) |
