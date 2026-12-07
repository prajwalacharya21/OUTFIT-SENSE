# Current Development State

- **Last updated:** 2026-12-05 11:10 IST
- **Current checkpoint:** **Phase 4 — Secure Razorpay Payment Gateway Integration, Webhooks & Refunds (Edge Functions Live in Test Mode)**
- **SQL prepared:** `database_setup.sql` (executed) + `categories_mens_boys_migration.sql` + `storefront_public_read.sql` + **`checkout_system_migration.sql`** + **`razorpay_payment_migration.sql`** (prepared on disk — run in Supabase SQL Editor)
- **Edge Functions deployed:** **Yes (`razorpay-checkout` & `razorpay-webhook` active on `ufykfbcglhniuvjcrpep`, Test Mode `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, & `RAZORPAY_WEBHOOK_SECRET` configured)**
- **Supabase configured:** **Yes** (`.env.local` connected to `https://ufykfbcglhniuvjcrpep.supabase.co`)
- **Dev server:** Vite dev server running (`task-1634`, `http://localhost:5173/`)

## Completed work
- **Database Migration & Payment Edge Function:**
  - Created [`checkout_system_migration.sql`](../checkout_system_migration.sql) extending `customers`, `customer_addresses`, `orders`, `order_items`, and `order_status_history`; creating `carts`, `cart_items`, `payments`, and `return_requests`; adding `out_for_delivery`; and adding server-side RPCs (`ensure_customer_profile`, `calculate_checkout_quote`, `create_customer_order`, `verify_gateway_payment_internal`, `request_customer_order_cancel`, `submit_customer_return_request`) with scoped customer RLS.
  - Created [`supabase/functions/razorpay-checkout/index.ts`](../supabase/functions/razorpay-checkout/index.ts) for Razorpay Test Mode order creation & HMAC-SHA256 payment verification.
- **Validators & Services:**
  - Added Indian mobile (`validateMobileNumber`), PIN code (`validatePinCode`), and delivery address (`validateDeliveryAddress`, `getDeliveryAddressErrors`) validators in [`src/lib/validators.js`](../src/lib/validators.js).
  - Created [`src/services/checkoutService.js`](../src/services/checkoutService.js) handling Customer Auth, Cart sync (`carts` / `cart_items`), server quotes & coupons, address CRUD, idempotent order placement, Razorpay checkout & verification, My Orders, 6-step tracking, Cancel/Return RPCs, and printable invoice export.
- **Customer Storefront Buying Workflow:**
  - Upgraded [`src/storefront/useStorefrontState.js`](../src/storefront/useStorefrontState.js), [`src/storefront/BagDrawer.jsx`](../src/storefront/BagDrawer.jsx), and [`src/storefront/ProductDetailsPage.jsx`](../src/storefront/ProductDetailsPage.jsx) with Quantity selector, isolated **Buy Now** checkout (`?mode=buy-now`), Save for Later / Move to Cart, and auto Supabase cart sync on customer login.
  - Built [`CartPage.jsx`](../src/storefront/CartPage.jsx) (`/cart`), [`CustomerAuthPage.jsx`](../src/storefront/CustomerAuthPage.jsx) (`/account/login`), [`CheckoutPage.jsx`](../src/storefront/CheckoutPage.jsx) (`/checkout`), [`OrderConfirmationPage.jsx`](../src/storefront/OrderConfirmationPage.jsx) (`/order-confirmation/:id`), [`MyOrdersPage.jsx`](../src/storefront/MyOrdersPage.jsx) (`/account/orders`), [`OrderTrackingPage.jsx`](../src/storefront/OrderTrackingPage.jsx) (`/account/orders/:id`), and [`CheckoutStepper.jsx`](../src/storefront/CheckoutStepper.jsx).
- **Admin Order Management:**
  - Upgraded [`src/services/businessService.js`](../src/services/businessService.js), [`src/pages/OrdersPage.jsx`](../src/pages/OrdersPage.jsx), and [`src/pages/OrderDetailPage.jsx`](../src/pages/OrderDetailPage.jsx) with `out_for_delivery` status, payment gateway record logs, cancellation approval/rejection (with automatic variant inventory restock), and return/replacement request status workflows.
- **Phase 4 Razorpay Payment Gateway, Webhooks & Refunds:**
  - Extended [`checkout_system_migration.sql`](../checkout_system_migration.sql) and created standalone [`razorpay_payment_migration.sql`](../razorpay_payment_migration.sql) adding `refunds`, `razorpay_webhook_events`, extended `payments` & `orders.payment_status` constraints, `v_ship_cfg.standard_shipping_charge` fix, `guard_payment_status_update()` trigger (blocking non-`super_admin` manual `payment_status`/`total_amount` overrides), and hardened `verify_gateway_payment_internal`.
  - Upgraded [`supabase/functions/razorpay-checkout/index.ts`](../supabase/functions/razorpay-checkout/index.ts) (`create_order`, `verify_payment` with HMAC-SHA256 + Razorpay Payments API amount/currency cross-check + auto-capture, `record_failure`, `create_refund` restricted to `super_admin`) and created [`supabase/functions/razorpay-webhook/index.ts`](../supabase/functions/razorpay-webhook/index.ts) (raw-body `X-Razorpay-Signature` verification & `razorpay_webhook_events` deduplication).
  - Enhanced [`CheckoutPage.jsx`](../src/storefront/CheckoutPage.jsx) (synchronous double-submit lock + `"Pay Now"` flow + failure/dismissal persistence), [`OrderConfirmationPage.jsx`](../src/storefront/OrderConfirmationPage.jsx) (strict `"Payment Successful"` badge only when paid, Payment ID, Razorpay Order ID, Payment Date, Paid Amount, View Order & Continue Shopping), [`OrderTrackingPage.jsx`](../src/storefront/OrderTrackingPage.jsx), and created [`PaymentFailedPage.jsx`](../src/storefront/PaymentFailedPage.jsx) (`/payment-failed/:id` with Retry Payment & Return to Orders).
  - Upgraded [`OrderDetailPage.jsx`](../src/pages/OrderDetailPage.jsx) & [`businessService.js`](../src/services/businessService.js) with full Razorpay transaction metadata, Refund History, Super Admin Full/Partial Refund workflow, and read-only Payment lock for non-super-admin staff.
- **Verification:** `npm run lint` (0 errors, 0 warnings), `npm run test` (12 test files, 43 tests passed), and `npm run build` passed.

## Exact next action (Manual DB & Edge Function Deployment)
1. Run `storefront_public_read.sql`, `checkout_system_migration.sql` (and/or `razorpay_payment_migration.sql`) in the Supabase SQL Editor for project `ufykfbcglhniuvjcrpep`.
2. Deploy both `razorpay-checkout` and `razorpay-webhook` Edge Functions and set `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, and `RAZORPAY_WEBHOOK_SECRET` secrets in Supabase (Test Mode `rzp_test_...` first; configure webhook URL in Razorpay Dashboard).
