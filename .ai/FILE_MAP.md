# Workspace File Map

**Last verified:** 2026-12-04  
**Rule:** Only list files and folders actually verified on disk. Update whenever files are created, moved, renamed, or deleted.

---

## Current Root Structure (`d:\PROJECT`)

```
d:\PROJECT\
├── .ai/                         # Persistent AI project memory (14 files)
├── .env                         # Gitignored local development environment variables
├── .env.example                 # Safe environment variable template (no real secrets)
├── .gitignore                   # Git exclusions (.env*, node_modules, .next, generated Prisma)
├── .prettierignore / .prettierrc
├── eslint.config.mjs
├── next.config.ts
├── package.json / package-lock.json
├── postcss.config.mjs
├── prisma/
│   ├── migrations/
│   │   ├── migration_lock.toml
│   │   ├── 20261203182851_init_foundation/migration.sql
│   │   └── 20261204020819_phase2_admin_operations/migration.sql
│   ├── schema.prisma
│   └── seed.ts
├── prisma7.config.ts
├── REF/                         # User-supplied reference materials
├── src/
│   ├── app/
│   │   ├── (storefront)/
│   │   │   ├── collections/page.tsx
│   │   │   ├── layout.tsx
│   │   │   ├── page.tsx
│   │   │   └── products/page.tsx
│   │   ├── admin/
│   │   │   ├── (protected)/
│   │   │   │   ├── audit/page.tsx
│   │   │   │   ├── catalogue/[id]/page.tsx
│   │   │   │   ├── catalogue/page.tsx
│   │   │   │   ├── customers/page.tsx
│   │   │   │   ├── inventory/page.tsx
│   │   │   │   ├── invoices/page.tsx
│   │   │   │   ├── layout.tsx
│   │   │   │   ├── orders/[id]/page.tsx
│   │   │   │   ├── orders/page.tsx
│   │   │   │   ├── page.tsx
│   │   │   │   ├── promotions/page.tsx
│   │   │   │   ├── returns/page.tsx
│   │   │   │   └── staff/page.tsx
│   │   │   └── login/page.tsx
│   │   ├── api/
│   │   │   ├── admin/
│   │   │   │   ├── categories/route.ts
│   │   │   │   ├── collections/route.ts
│   │   │   │   ├── customers/route.ts
│   │   │   │   ├── inventory/route.ts
│   │   │   │   ├── orders/[id]/route.ts
│   │   │   │   ├── orders/route.ts
│   │   │   │   ├── products/[id]/images/route.ts
│   │   │   │   ├── products/[id]/route.ts
│   │   │   │   ├── products/[id]/variants/route.ts
│   │   │   │   ├── products/route.ts
│   │   │   │   ├── promotions/[id]/route.ts
│   │   │   │   ├── promotions/route.ts
│   │   │   │   ├── returns/[id]/route.ts
│   │   │   │   ├── returns/route.ts
│   │   │   │   ├── staff/[id]/route.ts
│   │   │   │   ├── staff/route.ts
│   │   │   │   └── tax-config/route.ts
│   │   │   ├── auth/
│   │   │   │   ├── login/route.ts
│   │   │   │   ├── logout/route.ts
│   │   │   │   └── me/route.ts
│   │   │   └── health/route.ts
│   │   ├── staff/
│   │   │   ├── layout.tsx
│   │   │   └── page.tsx
│   │   ├── globals.css
│   │   └── layout.tsx
│   ├── components/admin/
│   │   ├── AccessDeniedCard.tsx
│   │   ├── AdminShell.tsx
│   │   ├── CatalogueManager.tsx
│   │   ├── InventoryManager.tsx
│   │   ├── LoginForm.tsx
│   │   ├── OrderDetailManager.tsx
│   │   ├── ProductDetailManager.tsx
│   │   ├── PromotionsManager.tsx
│   │   ├── ReturnsManager.tsx
│   │   ├── StaffManager.tsx
│   │   ├── StatusMessage.tsx
│   │   └── TaxConfigManager.tsx
│   ├── contracts/
│   │   └── admin.ts
│   ├── generated/prisma/
│   ├── lib/
│   │   ├── env.test.ts / env.ts
│   │   └── format.test.ts / format.ts
│   ├── server/
│   │   ├── auth/
│   │   │   ├── password.test.ts / password.ts
│   │   │   ├── roles.test.ts / roles.ts
│   │   │   └── session.ts
│   │   ├── domain/
│   │   │   └── orders.test.ts / orders.ts
│   │   ├── http/
│   │   │   └── api-handler.ts
│   │   ├── repositories/
│   │   │   └── db.ts
│   │   └── services/
│   │       ├── audit.ts
│   │       ├── errors.ts
│   │       ├── inventory.ts
│   │       ├── orders.ts
│   │       └── returns.ts
│   └── styles/
│       └── tokens.css
├── tsconfig.json
└── vitest.config.mts
```
