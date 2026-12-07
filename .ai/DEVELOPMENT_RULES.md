# OUTFIT SENSE — Development Rules

**Status:** Active (`2026-12-05`)

1. **Stack Fidelity (`DEC-005`):** Use React + Vite + JavaScript + HTML + CSS + Tailwind CSS + Supabase (Auth, PostgreSQL, Storage, Edge Functions).
2. **Database Integrity:** Use `UUID` PKs, `TIMESTAMPTZ`, `NUMERIC(12,2)` for currency (never `FLOAT`/`REAL`), `ON DELETE RESTRICT` on historical order/invoice references, and RLS on every exposed table.
3. **Manual SQL Rule (§9):** Never execute SQL remotely against Supabase or create fake `auth.users` rows in SQL.
4. **Secrets & Payment Security Hygiene:** Only `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` belong in frontend `.env.local`; never expose `service_role`, `RAZORPAY_KEY_SECRET`, or `RAZORPAY_WEBHOOK_SECRET` in frontend code, never store card numbers/CVVs/UPI PINs, and never trust frontend payment success callbacks without Edge Function HMAC + Razorpay API/webhook verification.
5. **Test Mode Safety (`DEC-009`):** Always develop and test against Razorpay Test Mode (`rzp_test_...`); never activate Live Mode (`rzp_live_...`) without explicit owner confirmation.
6. **Truthfulness:** Never invent GSTINs, tax rates, shipping coverage, fake orders, or claim live DB tests passed before the owner executes prepared SQL and deploys Edge Functions.
7. **Documentation:** Update `.ai/` files after every checkpoint/task.
