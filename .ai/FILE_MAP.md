# Workspace File Map

**Last verified:** 2026-12-05  
**Rule:** Only list verified files on disk. (Prior Next.js prototype preserved on Git branch `archive/nextjs-prisma-v1`.)

```
d:\PROJECT\
├── .ai/                         # Persistent project memory (14 markdown files)
├── .env.example                 # Safe Vite + Supabase placeholder env vars
├── .gitignore                   # Excludes node_modules, dist, .env*, REF/*.csv, .vercel
├── README.md                    # Executive GitHub repository documentation
├── vercel.json                  # Vercel Vite build config & React Router SPA rewrites
├── scripts/                     # Razorpay & GitHub/Vercel deployment PowerShell scripts
├── database_setup.sql           # Consolidated Supabase PostgreSQL & Storage setup SQL
├── checkout_system_migration.sql # Customer auth, carts, addresses, checkout RPCs, payments, refunds, webhook dedup & return_requests SQL
├── razorpay_payment_migration.sql # Standalone incremental Phase 4 Razorpay payment, refunds & webhook migration SQL
├── categories_mens_boys_migration.sql # Optional Boys Wear (Boys Hoodies) & Men's Wear (Men's T-Shirts) migration
├── storefront_public_read.sql   # Optional read-only public RLS/SELECT grant for active storefront products
├── supabase/
│   └── functions/
│       ├── razorpay-checkout/
│       │   └── index.ts         # Deno Edge Function: create_order, verify_payment, record_failure, Super Admin create_refund
│       └── razorpay-webhook/
│           └── index.ts         # Deno Edge Function: raw-body X-Razorpay-Signature webhook handler & deduplication
├── eslint.config.js             # ESLint 9 flat config (React, Hooks, Refresh)
├── index.html                   # Vite HTML entry with OUTFIT SENSE typography
├── package.json                 # React + Vite + Tailwind + Supabase + Vitest manifest
├── package-lock.json            # Locked dependencies
├── public/
│   ├── ai-catalog/              # Verified AI-generated demo fashion images (13 JPGs across 5 products)
│   └── ref-catalog/             # Curated 53 product images mapped from REF/images/ across Women's, Men's & Boys categories
├── REF/                         # Read-only user reference files
├── src/
│   ├── App.jsx                  # Router & RBAC ProtectedRoute tree
│   ├── main.jsx                 # React entry point
│   ├── auth/
│   │   ├── AuthContext.jsx
│   │   └── ProtectedRoute.jsx
│   ├── components/
│   │   ├── catalogue/
│   │   │   ├── ProductImagesSection.jsx
│   │   │   └── ProductImagesSection.test.jsx
│   │   ├── layout/
│   │   │   ├── AdminLayout.jsx
│   │   │   ├── Header.jsx
│   │   │   └── Sidebar.jsx
│   │   └── ui/
│   │       ├── ConfirmDialog.jsx
│   │       ├── DataTable.jsx
│   │       ├── EmptyState.jsx
│   │       ├── ImageUploadField.jsx
│   │       ├── LoadingState.jsx
│   │       ├── Modal.jsx
│   │       ├── Pagination.jsx
│   │       ├── SearchFilterBar.jsx
│   │       ├── StatusAlert.jsx
│   │       └── ui.test.jsx
│   ├── data/
│   │   ├── aiCatalogManifest.js # Unified manifest combining AI-generated dresses + REF catalog (58 products)
│   │   └── refCatalogManifest.js # Visually inspected 53 products from REF/images/ with INR pricing & specs
│   ├── lib/
│   │   ├── format.js / format.test.js
│   │   ├── supabase.js
│   │   └── validators.js / validators.test.js
│   ├── pages/
│   │   ├── ActivityLogsPage.jsx
│   │   ├── BannersPage.jsx
│   │   ├── BrandSettingsPage.jsx
│   │   ├── CategoriesPage.jsx
│   │   ├── CouponsPage.jsx
│   │   ├── CustomersPage.jsx
│   │   ├── DashboardPage.jsx
│   │   ├── InventoryPage.jsx
│   │   ├── LoginPage.jsx
│   │   ├── OrderDetailPage.jsx
│   │   ├── OrderDetailPayment.test.jsx
│   │   ├── OrdersPage.jsx
│   │   ├── ProductEditorPage.jsx
│   │   ├── ProductsPage.jsx
│   │   ├── ShippingSettingsPage.jsx
│   │   ├── StaffRolesPage.jsx
│   │   ├── StoreSettingsPage.jsx
│   │   └── TaxInvoicesPage.jsx
│   ├── services/
│   │   ├── activityService.js
│   │   ├── aiCatalogImporter.js / aiCatalogImporter.test.js
│   │   ├── businessService.js
│   │   ├── catalogueService.js / catalogueService.test.js
│   │   ├── checkoutService.js / checkoutService.test.js
│   │   ├── inventoryService.js
│   │   ├── storageService.js
│   │   └── storefrontService.js
│   ├── storefront/
│   │   ├── BagDrawer.jsx
│   │   ├── CartPage.jsx
│   │   ├── CheckoutPage.jsx
│   │   ├── CheckoutStepper.jsx
│   │   ├── CustomerAuthPage.jsx
│   │   ├── GoogleSignInButton.jsx
│   │   ├── MensSection.jsx
│   │   ├── MyOrdersPage.jsx
│   │   ├── OrderConfirmationPage.jsx
│   │   ├── OrderTrackingPage.jsx
│   │   ├── OrbitViewerModal.jsx
│   │   ├── PaymentFailedPage.jsx
│   │   ├── ProductDetailsPage.jsx
│   │   ├── ProductDetailsPage.test.jsx
│   │   ├── SpatialHeroStage.jsx
│   │   ├── SpatialProductCarousel.jsx
│   │   ├── StorefrontNavbar.jsx
│   │   ├── StorefrontPage.jsx
│   │   ├── StorefrontPage.test.jsx
│   │   ├── checkout.test.jsx
│   │   └── useStorefrontState.js
│   ├── styles/
│   │   ├── index.css
│   │   └── tokens.css
│   └── test/
│       ├── databaseSetup.test.js
│       └── setup.js
└── vite.config.js
```
