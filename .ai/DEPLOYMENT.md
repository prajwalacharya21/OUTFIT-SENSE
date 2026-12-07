# Deployment & Environment Runbook

**Last updated:** 2026-12-04

---

## 1. Local Development & Build

- **Install:** `npm install`
- **Lint:** `npm run lint`
- **Unit & SQL Structural Tests:** `npm run test`
- **Production Bundle:** `npm run build` (outputs static Vite SPA to `dist/`)
- **Dev Server:** `npm run dev`

---

## 2. Environment Variables (Names Only — Never Commit Secrets)

Configure in `.env.local` (for local dev) or hosting environment settings:
- `VITE_SUPABASE_URL` — Supabase Project URL
- `VITE_SUPABASE_PUBLISHABLE_KEY` — Supabase Publishable Key (or legacy `VITE_SUPABASE_ANON_KEY`)

**Security Rule:** Never expose the Supabase `service_role` key or database password in any `VITE_*` variable or frontend source file.

---

## 3. Manual Supabase Database Setup (Owner Action)

1. Execute `database_setup.sql` in Supabase Dashboard -> SQL Editor.
2. Run the verification queries from Section 15 of `database_setup.sql`.
3. Create the first admin user in Supabase Dashboard -> Authentication -> Users.
4. Insert their `public.admin_profiles` row with `super_admin` role using the SQL snippet in Section 15 of `database_setup.sql`.
5. Configure `.env.local` and run `npm run dev` to verify login.
