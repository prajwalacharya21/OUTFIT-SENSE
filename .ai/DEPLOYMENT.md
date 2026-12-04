# Deployment, Environment & Operations Runbook

**Status:** **PROPOSED** (No hosting, domain, or CI/CD configured yet)  
**Last updated:** 2026-12-03

---

## 1. Hosting & Stack Compatibility Assessment

- **Vercel Evaluation:** Vercel is explicitly noted as a requested possibility in the project brief.
  - **Compatible if:** We adopt the recommended Next.js (App Router) + managed PostgreSQL (e.g., Neon, Supabase, or AWS RDS) + external object storage (Cloudinary / Cloudflare R2 / S3) + external transactional email/WhatsApp providers.
  - **Not compatible if:** Local filesystem storage is used for product/review uploads or SQLite/local DB is used, because Vercel serverless storage is ephemeral.
- **Alternative Hosting:** Dockerized Node/Next.js container on Railway, Render, Fly.io, or AWS ECS + Managed PostgreSQL if long-running background workers or non-serverless execution are preferred.

---

## 2. GitHub & Release Workflow (To Be Configured in Phase 1 / Phase 6)

- Git is installed locally (`2.52.0.windows.1`), but `d:\PROJECT` is not yet initialized as a Git repository (`git init`) and no remote GitHub URL is configured.
- Proposed branching: `main` (production, protected, CI required) + short-lived feature/phase branches (`feat/p1-setup`, `feat/p2-admin`, etc.).
- Required CI checks before merge: `lint`, `typecheck`, `test`, `build`.

---

## 3. Environment Variables Inventory (Names Only — NEVER Store Secrets Here)

Exact names will be finalized once stack & providers are approved in `P1-003`/`P1-004`:

- **Core App:** `NODE_ENV`, `APP_URL`
- **Database:** `DATABASE_URL`, `DIRECT_URL` *(if using pooled serverless Postgres)*
- **Auth & Security:** `SESSION_SECRET`, `CSRF_SECRET` *(or unified signing secret)*
- **Media Storage:** Provider credentials/bucket/cloud name (TBD)
- **Payment Gateway (Phase 5 — Sandbox First):** Provider public key ID, server secret key, webhook signing secret (TBD)
- **Courier & WhatsApp (Phase 5):** Courier API credentials, WhatsApp Business API token & webhook verify token (TBD)
- **Observability (Phase 6):** Error tracking DSN (TBD)

---

## 4. Database Migrations, Backups & Rollback (Plan)

- **Migrations:** Run via CI/release step before routing production traffic (`prisma migrate deploy` or equivalent).
- **Backups:** Automated daily managed Postgres backups + Point-In-Time Recovery (PITR) verified by a documented restore drill in Phase 6 (`P6-003`).
- **Rollback:** Revert deployment to previous immutable build + run documented backward-safe migration policy (avoid destructive column drops until one release after code stops referencing them).
