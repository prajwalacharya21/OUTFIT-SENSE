import { notFound } from 'next/navigation';
import { AccessDeniedCard } from '@/components/admin/AccessDeniedCard';
import { OrderDetailManager } from '@/components/admin/OrderDetailManager';
import { hasStaffPermission } from '@/server/auth/roles';
import { requireStaffPage } from '@/server/auth/session';
import { getDb } from '@/server/repositories/db';

export const dynamic = 'force-dynamic';

export default async function AdminOrderDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const auth = await requireStaffPage('orders:read');
  if (!auth.authorized) {
    return <AccessDeniedCard requiredPermission="orders:read" userRole={auth.user.role} />;
  }

  const { id } = await params;
  const order = await getDb().order.findUnique({
    where: { id },
    include: {
      items: true,
      statusHistory: {
        orderBy: { createdAt: 'desc' },
        include: { actor: { select: { email: true, role: true } } },
      },
    },
  });

  if (!order) {
    notFound();
  }

  return (
    <OrderDetailManager
      order={{
        ...order,
        placedAt: order.placedAt.toISOString(),
        shippingAddressSnapshot: (order.shippingAddressSnapshot ?? {}) as Record<string, unknown>,
        statusHistory: order.statusHistory.map((h) => ({
          ...h,
          createdAt: h.createdAt.toISOString(),
        })),
      }}
      canFulfill={hasStaffPermission(auth.user.role, 'orders:fulfill')}
      canCancel={hasStaffPermission(auth.user.role, 'orders:cancel')}
    />
  );
}
