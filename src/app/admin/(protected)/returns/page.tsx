import { AccessDeniedCard } from '@/components/admin/AccessDeniedCard';
import { ReturnsManager } from '@/components/admin/ReturnsManager';
import { hasStaffPermission } from '@/server/auth/roles';
import { requireStaffPage } from '@/server/auth/session';
import { getDb } from '@/server/repositories/db';

export const dynamic = 'force-dynamic';

export default async function AdminReturnsPage() {
  const auth = await requireStaffPage('returns:read');
  if (!auth.authorized) {
    return <AccessDeniedCard requiredPermission="returns:read" userRole={auth.user.role} />;
  }

  const returns = await getDb().returnRequest.findMany({
    orderBy: { createdAt: 'desc' },
    include: {
      order: { select: { id: true, orderNumber: true, customerName: true } },
      items: {
        include: {
          orderItem: {
            select: { productNameSnapshot: true, skuSnapshot: true, sizeSnapshot: true },
          },
          exchangeTargetVariant: {
            select: {
              sku: true,
              size: { select: { code: true } },
              colour: { select: { name: true } },
            },
          },
        },
      },
    },
  });

  return (
    <ReturnsManager
      returns={returns.map((r) => ({ ...r, createdAt: r.createdAt.toISOString() }))}
      canManage={hasStaffPermission(auth.user.role, 'returns:manage')}
    />
  );
}
