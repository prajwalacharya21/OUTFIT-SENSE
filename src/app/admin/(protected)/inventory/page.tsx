import { AccessDeniedCard } from '@/components/admin/AccessDeniedCard';
import { InventoryManager } from '@/components/admin/InventoryManager';
import { hasStaffPermission } from '@/server/auth/roles';
import { requireStaffPage } from '@/server/auth/session';
import { getDb } from '@/server/repositories/db';

export const dynamic = 'force-dynamic';

export default async function AdminInventoryPage() {
  const auth = await requireStaffPage('inventory:read');
  if (!auth.authorized) {
    return <AccessDeniedCard requiredPermission="inventory:read" userRole={auth.user.role} />;
  }

  const db = getDb();
  const [variants, movements] = await Promise.all([
    db.productVariant.findMany({
      orderBy: [{ product: { name: 'asc' } }, { sku: 'asc' }],
      include: {
        product: { select: { name: true, status: true } },
        size: { select: { code: true } },
        colour: { select: { name: true } },
        inventory: { select: { onHand: true, reserved: true, lowStockThreshold: true } },
      },
    }),
    db.inventoryMovement.findMany({
      orderBy: { createdAt: 'desc' },
      take: 40,
      include: {
        variant: { select: { sku: true, product: { select: { name: true } } } },
        actor: { select: { email: true } },
      },
    }),
  ]);

  return (
    <InventoryManager
      variants={variants}
      movements={movements.map((m) => ({
        ...m,
        createdAt: m.createdAt.toISOString(),
      }))}
      canWrite={hasStaffPermission(auth.user.role, 'inventory:write')}
    />
  );
}
