import { AccessDeniedCard } from '@/components/admin/AccessDeniedCard';
import { CatalogueManager } from '@/components/admin/CatalogueManager';
import { hasStaffPermission } from '@/server/auth/roles';
import { requireStaffPage } from '@/server/auth/session';
import { getDb } from '@/server/repositories/db';

export const dynamic = 'force-dynamic';

export default async function AdminCataloguePage() {
  const auth = await requireStaffPage('catalogue:read');
  if (!auth.authorized) {
    return <AccessDeniedCard requiredPermission="catalogue:read" userRole={auth.user.role} />;
  }

  const db = getDb();
  const [categories, collections, products] = await Promise.all([
    db.category.findMany({
      orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
      include: { _count: { select: { products: true } } },
    }),
    db.collection.findMany({
      orderBy: { name: 'asc' },
      include: { _count: { select: { products: true } } },
    }),
    db.product.findMany({
      orderBy: { updatedAt: 'desc' },
      include: {
        category: { select: { name: true } },
        variants: { select: { id: true, inventory: { select: { onHand: true, reserved: true } } } },
      },
    }),
  ]);

  return (
    <CatalogueManager
      categories={categories}
      collections={collections}
      products={products}
      canWrite={hasStaffPermission(auth.user.role, 'catalogue:write')}
    />
  );
}
