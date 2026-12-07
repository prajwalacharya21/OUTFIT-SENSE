# Bugs, Conflicts, and Known Gaps

Do not delete resolved issues; mark them **Resolved** with root cause and verification evidence.

---

## ISS-001 — Business Conflict (`Little Wonders` vs. `OUTFIT SENSE`)
- **Severity:** High
- **Status:** **Resolved** (`2026-12-03`, `DEC-001`)

## ISS-002 — `REF/LOGO.jpeg` Contains Corner Watermark & Unconfirmed HEX Tokens
- **Severity:** Medium
- **Status:** **Open (Owner Input Needed)** — Upload clean SVG/PNG logo via Brand Profile once ready; tokens in `src/styles/tokens.css` remain provisional.

## ISS-003 — Unconfirmed Business Settings (GSTIN, Courier, Coverage, Payment Gateway, Policies)
- **Severity:** High (blocks future live commerce, does not block Phase 1 Admin Panel)
- **Status:** **Open (Owner Input Needed)** — `tax_settings` and `shipping_settings` default to `is_configured = false` / `is_gst_registered = false`.

## ISS-004 — Stack Pivot Conflict (Next.js/Prisma vs. React/Vite/JS/Supabase)
- **Severity:** Critical
- **Status:** **Resolved** (`2026-12-04`, `DEC-005`) — Prior Next.js/Prisma work archived on Git branch `archive/nextjs-prisma-v1`; `main` now runs React + Vite + JavaScript + Tailwind + Supabase.

## ISS-005 — Live Supabase Execution & Authenticated Smoke Test
- **Severity:** Medium
- **Status:** **Partially Resolved (SQL Grant Fix Prepared; Live Re-Test Pending Owner SQL Run)** — `2026-12-04`
- **Details:** Super Admin login succeeded on `https://ufykfbcglhniuvjcrpep.supabase.co`, and `/products` surfaced `42501 permission denied for table products` because `database_setup.sql` lacked table-level `GRANT ... TO authenticated` statements prior to RLS evaluation. Added `REVOKE ALL ... FROM anon` + `GRANT ... TO authenticated` to `database_setup.sql` Section 12; owner needs to run those 5 grant lines in Supabase SQL Editor, then test Add Product + multi-image upload.
