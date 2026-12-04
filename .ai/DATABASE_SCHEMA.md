# OUTFIT SENSE — Database Schema & Data Model

**Status:** **Phase 2 Migration Applied** (`20261204020819_phase2_admin_operations`)  
**Last updated:** 2026-12-04

---

## 1. Engine, ORM & Migration Configuration

- **Database Engine:** PostgreSQL (`prisma dev` local Prisma Postgres server `outfit-sense` on port `51217` with shadow database port `51218` in development).
- **ORM & Migration Tool:** Prisma `7.10.1` configured via `prisma7.config.ts` (includes `shadowDatabaseUrl: process.env['SHADOW_DATABASE_URL']` required for PGlite-backed `prisma dev` migrations) and `prisma/schema.prisma`.
- **Migration Rule:** Versioned SQL migrations under `prisma/migrations/`. Never use manual ad-hoc schema edits in staging/production.

---

## 2. Critical Data & Commerce Invariants

1. **Variant-level stock:** Stock is tracked per `ProductVariant` via `InventoryItem` (`onHand`, `reserved`, `lowStockThreshold`), never only on `Product`.
2. **Traceable inventory:** Every stock change writes an immutable `InventoryMovement` row (`INITIAL_STOCK`, `RESTOCK`, `ORDER_RESERVE`, `ORDER_COMMIT`, `ORDER_RELEASE`, `ADJUSTMENT`, `RETURN_RESTOCK`, `EXCHANGE_OUT`).
3. **Monetary representation:** All prices, discounts, shipping, tax, and order totals stored as integer paise.
4. **GST safety:** `TaxConfiguration` (`id="default"`) ships with `gstEnabled: false` and blocks enabling GST unless verified Legal Business Name, 15-char GSTIN, State Code, and Default HSN are supplied.
5. **Auditability:** `AuditLog` captures `actorUserId`, `actorRole`, `action`, `targetType`, `targetId`, and `metadataJson`.

---

## 3. Implemented Schema (`prisma/schema.prisma`)

### Enums
- `AccountRole`: `CUSTOMER`, `SUPER_ADMIN`, `STORE_MANAGER`, `FULFILLMENT_SUPPORT`
- `ProductStatus`: `DRAFT`, `ACTIVE`, `ARCHIVED`
- `InventoryMovementReason`: `INITIAL_STOCK`, `RESTOCK`, `ORDER_RESERVE`, `ORDER_COMMIT`, `ORDER_RELEASE`, `ADJUSTMENT`, `RETURN_RESTOCK`, `EXCHANGE_OUT`
- `PaymentMethod`: `UPI`, `CARD`, `COD`
- `PaymentStatus`: `UNPAID`, `PENDING`, `AUTHORIZED`, `CAPTURED`, `FAILED`, `REFUNDED`
- `FulfillmentStatus`: `PENDING`, `CONFIRMED`, `PACKING`, `DISPATCHED`, `DELIVERED`, `CANCELLED`
- `ReturnType`: `RETURN`, `SIZE_EXCHANGE`
- `ReturnStatus`: `REQUESTED`, `APPROVED`, `REJECTED`, `PICKUP_SCHEDULED`, `RECEIVED`, `EXCHANGE_DISPATCHED`, `REFUNDED`, `CLOSED`
- `DiscountType`: `PERCENT`, `FIXED_PAISE`
- `InvoiceStatus`: `DRAFT`, `ISSUED`, `VOID`

### Tables
- **Identity & Access:** `User`, `Session`, `CustomerProfile`, `Address`, `StaffProfile`
- **Catalogue & Merchandising:** `Category`, `Collection`, `Product`, `ProductCollection`, `Size`, `Colour`, `ProductImage`, `ProductVariant`, `SizeChart`
- **Inventory:** `InventoryItem`, `InventoryMovement`
- **Orders, Returns & Promos:** `Order`, `OrderItem`, `OrderStatusHistory`, `ReturnRequest`, `ReturnItem`, `Promotion`
- **Tax, Settings & Audit:** `TaxConfiguration`, `Invoice`, `StoreSetting`, `AuditLog`

---

## 4. Planned Phase 3 & 5 Entities (Not Yet Added to `schema.prisma`)

- **Phase 3 Storefront:** `Wishlist`, `WishlistItem`, `Cart`, `CartItem`, `SizeChartRow` (or structured JSON rows), `ProductRelation` (Complete the Look), `Review`, `ReviewImage`, `FitProfile`.
- **Phase 5 Payments, Shipping & Notifications:** `PaymentAttempt`, `WebhookEvent` (unique `externalEventId`), `Refund`, `Shipment`, `TrackingEvent`, `InvoiceSequence`, `Notification`.

---

## 5. Migration History

| Version | Date | Summary | Status |
|---|---|---|---|
| `20261203182851_init_foundation` | 2026-12-03 | Initial users, sessions, profiles, categories, collections, products, variants, inventory ledger, settings, and audit log | **Applied** |
| `20261204020819_phase2_admin_operations` | 2026-12-04 | Added `Order`, `OrderItem`, `OrderStatusHistory`, `ReturnRequest`, `ReturnItem`, `Promotion`, `SizeChart`, `TaxConfiguration`, `Invoice` | **Applied** |

---

## 6. Seed Data & Retention Rules

- **Seed script:** `prisma/seed.ts` (run via `npm run db:seed`), guarded by `assertSafeNonProductionSeed()` so it refuses to run when `NODE_ENV === 'production'`.
- **Seeded baseline:** Development staff logins (`admin@outfitsense.local`, `manager@outfitsense.local`, `support@outfitsense.local`), 4 categories, 3 collections, 6 sizes (`XS`–`XXL`), 4 colours, `TaxConfiguration` (`gstEnabled: false`), and clearly labelled `[DEV FIXTURE]` sample products, customer, order `OS-DEV-1001`, size-exchange request, and inactive promo `DEVWELCOME10`.
