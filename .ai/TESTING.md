# Testing Strategy & Verification Log

**Last updated:** 2026-12-05

---

## Executed Automated Checks (Verified After Final Edits)

| Date | Command | Scope | Result | Notes |
|---|---|---|---|---|
| 2026-12-05 | `npm run lint` | ESLint 9 across `src/` & config | **Passed** | 0 errors, 0 warnings |
| 2026-12-05 | `npm run test` | Vitest (`validators.test.js`, `format.test.js`, `databaseSetup.test.js`, `ui.test.jsx`, `ProductImagesSection.test.jsx`, `aiCatalogImporter.test.js`, `StorefrontPage.test.jsx`, `ProductDetailsPage.test.jsx`, `catalogueService.test.js`, `checkoutService.test.js`, `checkout.test.jsx`, `OrderDetailPayment.test.jsx`) | **Passed** | 12 test files, 43 tests passed |
| 2026-12-05 | `npm run build` | `vite build` production bundle | **Passed** | `dist/index.html` (`0.76 kB`), CSS (`62.83 kB`), JS (`995.12 kB`) built cleanly |
| 2026-12-05 | Read-only live probe | `curl.exe -4` to `https://ufykfbcglhniuvjcrpep.supabase.co` | **Passed** | `/auth/v1/settings` = `200`; `ensure_customer_profile` = `PGRST202` (`checkout_system_migration.sql` awaiting manual SQL run) |

---

## Pending Live Integration Tests (Blocked Until Owner Executes Prepared SQL & Deploys Edge Functions)

Because SQL execution in Supabase is strictly manual (§9) and Edge Functions/Razorpay Dashboard secrets require owner action, live gateway roundtrips must be verified in **Razorpay Test Mode (`rzp_test_...`)** after deployment:
- Live Supabase Auth & `ensure_customer_profile` / `create_customer_order` RPC execution
- Live Edge Function `razorpay-checkout` (`create_order`, `verify_payment`, `record_failure`, `create_refund`) and `razorpay-webhook` (`payment.authorized`, `payment.captured`, `payment.failed`, `refund.processed`)
- Live PostgreSQL RLS & trigger enforcement (`guard_payment_status_update` blocking non-`super_admin` edits)
- Live Test Mode payment checks via UPI (`success@razorpay`), Test Cards, and Net Banking plus Dashboard refund initiation.
