# Development Log

---

## 2026-12-04 — Checkpoints 2–7: Consolidated `database_setup.sql` & React/Vite/JS/Supabase Phase 1 Admin Panel

- **Summary:**
  - Archived prior Next.js + TypeScript + Prisma codebase to Git branch `archive/nextjs-prisma-v1` and switched `main` to React + Vite + JavaScript + Tailwind CSS v4 + Supabase (`DEC-005`, `DEC-006`).
  - **Checkpoint 2 & 3:** Designed normalized 35-table schema and created single consolidated `database_setup.sql` (UUID PKs, `TIMESTAMPTZ`, `NUMERIC(12,2)`, `ON DELETE RESTRICT` historical snapshot protection, `adjust_variant_stock` `FOR UPDATE` RPC, `guard_admin_profile_changes`, `record_admin_login`, `get_my_admin_context`, RLS enabled on all 35 tables, 4 Supabase Storage buckets + policies, essential seed records, and verification queries).
  - **Checkpoint 4, 5 & 6:** Scaffolded Vite + React + JavaScript + Tailwind v4 app (`src/`), Supabase client (`supabase.js`), `AuthContext`, `ProtectedRoute`, `AdminLayout`/`Sidebar`/`Header`, reusable UI components (`DataTable`, `SearchFilterBar`, `Pagination`, `Modal`, `ConfirmDialog`, `ImageUploadField`, `StatusAlert`, `LoadingState`, `EmptyState`), services (`catalogueService`, `inventoryService`, `businessService`, `storageService`, `activityService`), and all 17 Admin pages.
  - **Checkpoint 7:** Added unit, component, and SQL structural tests; verified `npm run lint`, `npm run test` (4 files, 15 tests), and `npm run build` (`vite build`) all exited `0`. Updated all 13 `.ai/` files.
- **Files created/modified:** `database_setup.sql`, `package.json`, `vite.config.js`, `eslint.config.js`, `index.html`, `.env.example`, `.gitignore`, `src/**/*`, `.ai/*`.
- **Database execution status:** `database_setup.sql` **prepared only**; NOT executed against Supabase (manual owner execution required per §9).
- **Commands run & results:**
  - `npm install` & `npm install -D eslint-plugin-react` -> exit `0`
  - `npm run lint` -> exit `0` (0 errors, 0 warnings)
  - `npm run test` -> exit `0` (4 files, 15 tests passed)
  - `npm run build` -> exit `0` (`dist/` compiled)
- **Next action:** Owner executes `database_setup.sql` in Supabase SQL Editor, creates first Super Admin user in Supabase Auth, sets `.env.local`, and runs live verification tests.

---

## 2026-12-04 — Configure Supabase Project Connection (`.env.local` & `VITE_SUPABASE_PUBLISHABLE_KEY`)

- **Summary:**
  - Updated `src/lib/supabase.js`, `.env.example`, and `src/pages/LoginPage.jsx` to support `VITE_SUPABASE_PUBLISHABLE_KEY` (with `VITE_SUPABASE_ANON_KEY` fallback).
  - Created gitignored `.env.local` with the project's `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` (preserved OUTFIT SENSE Admin Panel; did not overwrite `App.jsx` with the Supabase `todos` quickstart example).
  - Verified read-only connectivity to `/auth/v1/settings` (`200`) and confirmed `database_setup.sql` is not yet executed (`public.roles` -> `404 PGRST205`).
- **Next action:** Execute `database_setup.sql` in Supabase Dashboard -> SQL Editor and create the first Super Admin user.

---

## 2026-12-04 — Switched to Clean Supabase Project (`ufykfbcglhniuvjcrpep`) & Verified Executed Schema

- **Summary:**
  - Updated `.env.local` to `https://ufykfbcglhniuvjcrpep.supabase.co`.
  - Verified live Auth endpoint (`200`), confirmed `roles`, `admin_profiles`, `brand_profile`, `categories`, `products`, `orders`, and `banners` exist and reject `anon` (`401`), and confirmed all 4 Storage buckets (`product-media`, `brand-assets`, `banners`, `admin-documents`) exist.
- **Next action:** Confirm first Super Admin user in Supabase Auth + `admin_profiles` and run `npm run dev` to test live login & CRUD.

---

## 2026-12-04 — Fix Table Permission Grants & Add Multi-Image Upload Section in `+ Add Product`

- **Summary:**
  - Diagnosed `permission denied for table products` (`42501`) on authenticated Super Admin session: `database_setup.sql` enabled RLS without granting `USAGE` / `SELECT, INSERT, UPDATE, DELETE` / `EXECUTE` to `authenticated` (checked before RLS by PostgreSQL).
  - Updated `database_setup.sql` Section 12 with `REVOKE ALL ON ALL TABLES IN SCHEMA public FROM anon` + `GRANT ... TO authenticated` and added SQL test assertion in `src/test/databaseSetup.test.js`.
  - Built `src/components/catalogue/ProductImagesSection.jsx` (drag-and-drop multi-file upload, JPG/JPEG/PNG/WEBP validation, instant pre-save previews, set primary, reorder left/right, replace, remove, upload progress bar) and integrated it into `src/pages/ProductEditorPage.jsx` for both `+ Add Product` and `Edit Product`.
  - Updated `src/pages/ProductsPage.jsx` to sort `product_images` by `is_primary` first then `display_order` and show a clean placeholder icon when no images exist.
  - Added `src/components/catalogue/ProductImagesSection.test.jsx`.
- **Next action:** Owner runs the 5 `REVOKE`/`GRANT` lines in Supabase SQL Editor and tests `+ Add Product` with multiple images at `http://localhost:5173/products`.

---

## 2026-12-04 — Add Authenticated AI Demo Catalogue Importer (`5 Products / 13 Images Ready`)

- **Summary:**
  - Owner confirmed using `[AI Demo]` sample products with AI-generated fashion photography imported via the Admin **Products** page (target plan: 25 products × 4 images = 100 images across all 13 subcategories).
  - Generated 13 studio fashion images via `image-generator` (`warm-ivory-linen-tiered-maxi-dress` × 3, `emerald-breeze-pleated-maxi-dress` × 2, `soft-beige-a-line-shirt-midi-dress` × 2, `rosewood-wrap-belt-midi-dress` × 3, `charcoal-tailored-shift-mini-dress` × 3) and placed them in `public/ai-catalog/<slug>/`. Stopped at 13/100 due to a hard `429 RESOURCE_EXHAUSTED` quota limit on `gemini-3.1-flash-image` (~4h59m reset delay).
  - Created `src/data/aiCatalogManifest.js` (`AI_DEMO_CATALOG_PRODUCTS`, `AI_DEMO_PLAN_SUMMARY`) and `src/services/aiCatalogImporter.js` (`importAiDemoProducts`) using the active authenticated admin session (zero `service_role` keys) with SKU/slug deduplication and HTML-fallback protection.
  - Added `Import AI Demo (5 Products • 13 Images)` confirmation modal and live progress indicator to `src/pages/ProductsPage.jsx`.
  - Added `src/services/aiCatalogImporter.test.js` verifying pricing/SKU/slug rules, on-disk existence of all 13 `.jpg` assets, idempotency, and upload mocks.
- **Commands run & results:**
  - `npm run lint` -> exit `0`
  - `npm run test` -> exit `0` (6 files, 20 tests passed)
  - `npm run build` -> exit `0` (`dist/assets/index-4XI2ggK-.css` 27.17 kB, `dist/assets/index-DhImwPk-.js` 666.16 kB)
- **Next action:** Click **Import AI Demo (5 Products • 13 Images)** in `http://localhost:5173/products`, and resume image generation for the remaining 87 images after quota reset if desired.

---

## 2026-12-04 — Build 3D Spatial Main Website (`/`) & Scope Admin Panel to `/admin/*`

- **Summary:**
  - Inspected `REF/MODEL.mp4` and built the main customer storefront at `/` in `src/storefront/` (`StorefrontPage`, `StorefrontNavbar`, `SpatialHeroStage`, `SpatialProductCarousel`, `OrbitViewerModal`, `BagDrawer`) plus `src/services/storefrontService.js` and 3D CSS transforms/utilities in `src/styles/index.css` using OUTFIT SENSE tokens.
  - Moved the protected Admin Panel routes cleanly to `/admin/*` (`/admin/login` + `/login` redirect alias) across `App.jsx`, `ProtectedRoute.jsx`, `AdminLayout.jsx`, `Header.jsx`, `Sidebar.jsx`, `LoginPage.jsx`, `DashboardPage.jsx`, `ProductsPage.jsx`, `ProductEditorPage.jsx`, `OrdersPage.jsx`, and `OrderDetailPage.jsx`.
  - Created `storefront_public_read.sql` granting read-only `SELECT` to `anon` strictly for active public storefront tables/records while leaving admin/order/customer/draft data isolated.
  - Added `src/storefront/StorefrontPage.test.jsx` and updated `src/components/ui/ui.test.jsx`.
- **Commands run & results:**
  - `npm run lint` -> exit `0`
  - `npm run test` -> exit `0` (7 files, 22 tests passed)
  - `npm run build` -> exit `0` (`dist/assets/index-oZ18YGik.css` 46.97 kB, `dist/assets/index-Bh-SCZyZ.js` 719.92 kB)

---

## 2026-12-04 — Add Permanent Product Delete Option in Admin Catalogue

- **Summary:**
  - Added `deleteProduct(product)` in `src/services/catalogueService.js`: deletes the product in PostgreSQL first (preserving Storage files and throwing a clear `Use Archive instead` error if foreign key `23503` blocks deletion due to existing orders or inventory history), then cleans up all `product-media` Storage files and records `product.deleted` in `activity_logs`.
  - Wired permanent **Delete** + `ConfirmDialog` actions into `src/pages/ProductsPage.jsx` (`Edit | Archive | Delete`) and `src/pages/ProductEditorPage.jsx` (`Delete Product` header action).
  - Added `src/services/catalogueService.test.js` covering Storage cleanup on delete and `23503` historical reference protection.
- **Commands run & results:**
  - `npm run lint` -> exit `0`
  - `npm run test` -> exit `0` (8 files, 24 tests passed)
  - `npm run build` -> exit `0` (`dist/assets/index-u-a6V1F0.css` 47.02 kB, `dist/assets/index-FplGrrSI.js` 722.25 kB)

---

## 2026-12-04 — Add Boys Hoodies & Men's T-Shirts Categories (AI Images Blocked by Quota Until 16:24 IST)

- **Summary:**
  - Prepared standalone idempotent SQL migration `categories_mens_boys_migration.sql` and updated `database_setup.sql` §14.5 with `Boys Wear` -> `Boys Hoodies` (`boys-hoodies`) and `Men's Wear` -> `Men's T-Shirts` (`mens-t-shirts`).
  - Added both subcategories to `FALLBACK_CATEGORIES` in `src/services/storefrontService.js`, filter pills in `src/storefront/SpatialProductCarousel.jsx`, and assertions in `src/test/databaseSetup.test.js`.
  - Attempted live `image-generator` generation for Boys Hoodie; confirmed `gemini-3.1-flash-image` remains blocked (`429 RESOURCE_EXHAUSTED`, quota resets `2026-12-04T10:54:25Z` / ~4:24 PM IST). No fake images added.
- **Commands run & results:**
  - `npm run lint` -> exit `0`
  - `npm run test` -> exit `0` (8 files, 24 tests passed)
  - `npm run build` -> exit `0` (`dist/assets/index-u-a6V1F0.css` 47.02 kB, `dist/assets/index-DommnK7R.js` 722.64 kB)

---

## 2026-12-04 — Add Dedicated Men's Section on Storefront & Full Men's Categories

- **Summary:**
  - Created `src/storefront/MensSection.jsx` showcasing 5 Men's Atelier departments (`Men's T-Shirts`, `Men's Hoodies & Sweatshirts`, `Men's Shirts`, `Men's Ethnic Kurtas`, `Men's Trousers & Chinos`) with 3D frosted glass tiles, carousel filtering, and dynamic rendering of uploaded active Men's products.
  - Added `Men's` navigation mode pill in `src/storefront/StorefrontNavbar.jsx`, Men's category tabs in `src/storefront/SpatialProductCarousel.jsx`, fallback categories in `src/services/storefrontService.js`, and SQL rows in `categories_mens_boys_migration.sql` + `database_setup.sql`.
  - Added Men's Section test assertions in `src/storefront/StorefrontPage.test.jsx`.
- **Commands run & results:**
  - `npm run lint` -> exit `0` (0 errors, 0 warnings)
  - `npm run test` -> exit `0` (8 files, 24 tests passed)
  - `npm run build` -> exit `0` (`dist/assets/index-DMHhg8_t.css` 47.99 kB, `dist/assets/index-LGbBqKVD.js` 729.59 kB)

---

## 2026-12-04 — Add Subcategory-Filtered AI Studio Gallery Picker in `+ Add Product` / `Edit Product`

- **Summary:**
  - Verified live `gemini-3.1-flash-image` check remains rate-limited (`429 RESOURCE_EXHAUSTED`, quota resets `2026-12-04T10:54:25Z` / ~4:24 PM IST), blocking AI image generation for the remaining 10 subcategories (`Sundresses`, `Anarkalis`, `Kurtis`, `Lehengas`, `Sarees`, `Co-ord Sets`, `Jumpsuits`, `Tunics`, `Evening Gowns`, `Cocktail Dresses`).
  - Added a subcategory-filtered **Browse AI Studio Gallery** picker inside `src/components/catalogue/ProductImagesSection.jsx` (receiving `selectedCategory` from `src/pages/ProductEditorPage.jsx`) so admins can preview and select verified AI images (`Maxi`, `Midi`, `Mini` — 13 assets) directly inside `+ Add Product` / `Edit Product` and upload them into Supabase Storage (`product-media`) without altering layout, colours, Category Tree, or sidebar.
  - Added unit test coverage in `src/components/catalogue/ProductImagesSection.test.jsx`.
- **Commands run & results:**
  - `npm run lint` -> exit `0` (0 errors, 0 warnings)
  - `npm run test` -> exit `0` (8 files, 25 tests passed)
  - `npm run build` -> exit `0` (`dist/assets/index-lIw4jWoM.css` 48.48 kB, `dist/assets/index-Dd0gLbdk.js` 733.72 kB)

---

## 2026-12-04 — Implement Dynamic Product Details Page (`/product/:id`)

- **Summary:**
  - Built `src/storefront/ProductDetailsPage.jsx` and wired `/product/:id` in `src/App.jsx` while preserving existing homepage, navbar, footer, sidebar, and theme tokens untouched.
  - Added `fetchStorefrontProductDetail` and `selectRelatedProducts` in `src/services/storefrontService.js` (including variant pricing overrides, `garment_measurements`, `size_chart`, `colour_id` on images, `occasion_notes`, and fallback support) plus `size_charts` public `SELECT` grant in `storefront_public_read.sql`.
  - Extracted shared Bag & Wishlist persistence (`src/storefront/useStorefrontState.js`) and updated `BagDrawer.jsx`, `StorefrontPage.jsx`, `SpatialProductCarousel.jsx`, and `MensSection.jsx` to link cards directly to `/product/:id`.
  - Added `src/storefront/ProductDetailsPage.test.jsx` testing dynamic rendering, discount calculation, thumbnail click switching, colour-to-image switching, Add to Cart confirmation, Size Guide modal, tabs, and You May Also Like cards.
- **Commands run & results:**
  - `npm run lint` -> exit `0` (0 errors, 0 warnings)
  - `npm run test` -> exit `0` (9 files, 26 tests passed)
  - `npm run build` -> exit `0` (`dist/assets/index-C8Q4oAYV.css` 52.27 kB, `dist/assets/index-DqcBa5qk.js` 768.73 kB)

---

## 2026-12-04 — Remove Admin Prompt from Storefront Men's Section & Check AI Image Quota

- **Summary:**
  - Removed both the `+ Add Men’s Products in Admin` CTA button and the empty-state Admin upload prompt from `src/storefront/MensSection.jsx`.
  - Added regression test in `src/storefront/StorefrontPage.test.jsx`.
  - Re-tested `image-generator` for Men's T-Shirt studio image; confirmed `gemini-3.1-flash-image` remains blocked (`429 RESOURCE_EXHAUSTED`, quota resets `2026-12-04T10:54:25Z` / ~4:24 PM IST), blocking the 50 requested Men's AI images until reset.
- **Commands run & results:**
  - `npm run lint` -> exit `0` (0 errors, 0 warnings)
  - `npm run test` -> exit `0` (9 files, 26 tests passed)
  - `npm run build` -> exit `0` (`dist/assets/index-rwU1cFXJ.css` 51.90 kB, `dist/assets/index-BWvCMQYu.js` 767.72 kB)

---

## 2026-12-04 — Add `Men's Wear` Parent Category Filter & Re-Verify AI Image Quota

- **Summary:**
  - Added `Men's Wear` (`mens-wear`) parent category pill in `src/storefront/SpatialProductCarousel.jsx` and parent-to-child category resolution (`categorySlugById`) in `src/storefront/StorefrontPage.jsx` so filtering by `Men's Wear` matches all 5 Men's subcategories cleanly.
  - Re-tested `image-generator` at `14:13 IST`; confirmed `gemini-3.1-flash-image` remains blocked (`429 RESOURCE_EXHAUSTED`, quota resets `2026-12-04T10:54:25Z` / `4:24 PM IST`, `2h10m50s` remaining).
- **Commands run & results:**
  - `npm run lint` -> exit `0` (0 errors, 0 warnings)
  - `npm run test` -> exit `0` (9 files, 26 tests passed)
  - `npm run build` -> exit `0` (`dist/assets/index-rwU1cFXJ.css` 51.90 kB, `dist/assets/index-CNltrDSj.js` 767.97 kB)

---

## 2026-12-04 — Map & Integrate All 53 Valid Products from `REF/images/` (Women's Ethnic/Co-ords, Men's Section & Boys Hoodies)

- **Summary:**
  - Inspected all 55 files inside `REF/images/`, excluded 2 empty 1572-byte black PNG placeholders (`h10.png`, `TR3.png`), and copied 53 valid product photos into `public/ref-catalog/<slug>/`.
  - Authored `src/data/refCatalogManifest.js` assigning style-matched product names, fabric/occasion details, colour names, sizes, SKUs, and realistic INR boutique MRP/selling/discount prices across 9 categories (`anarkalis` 5, `co-ord-sets` 5, `sarees` 4, `boys-hoodies` 3, `mens-hoodies` 7, `mens-kurtas` 7, `mens-trousers` 6, `mens-shirts` 10, `mens-t-shirts` 6), merged into `src/data/aiCatalogManifest.js` (`58` products / `66` images total).
  - Updated `src/services/aiCatalogImporter.js` (per-image `url` resolution + `ensureRequiredCategories`), `src/services/storefrontService.js`, `src/components/catalogue/ProductImagesSection.jsx`, `src/pages/ProductsPage.jsx`, and `src/storefront/SpatialHeroStage.jsx`.
  - Updated `aiCatalogImporter.test.js`, `ProductImagesSection.test.jsx`, and `StorefrontPage.test.jsx`.
- **Commands run & results:**
  - `npm run lint` -> exit `0` (0 errors, 0 warnings)
  - `npm run test` -> exit `0` (9 files, 26 tests passed)
  - `npm run build` -> exit `0` (`dist/assets/index-rwU1cFXJ.css` 51.90 kB, `dist/assets/index-vb3lJSI2.js` 817.69 kB)
