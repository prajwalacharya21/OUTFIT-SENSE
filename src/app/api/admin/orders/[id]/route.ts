import { NextResponse } from 'next/server';
import { orderStatusUpdateSchema } from '@/contracts/admin';
import { hasStaffPermission } from '@/server/auth/roles';
import { requireStaffApi } from '@/server/auth/session';
import { handleApiError } from '@/server/http/api-handler';
import { getDb } from '@/server/repositories/db';
import { updateOrderFulfillmentStatus } from '@/server/services/orders';

export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  const auth = await requireStaffApi('orders:read');
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  const order = await getDb().order.findUnique({
    where: { id },
    include: {
      items: true,
      statusHistory: {
        orderBy: { createdAt: 'desc' },
        include: { actor: { select: { email: true, role: true } } },
      },
      returns: { include: { items: true } },
      invoice: true,
    },
  });

  if (!order) {
    return NextResponse.json({ error: 'Order not found.' }, { status: 404 });
  }

  return NextResponse.json({ order });
}

export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  const auth = await requireStaffApi('orders:fulfill');
  if (!auth.ok) return auth.response;

  try {
    const { id } = await context.params;
    const input = orderStatusUpdateSchema.parse(await request.json());

    if (
      input.fulfillmentStatus === 'CANCELLED' &&
      !hasStaffPermission(auth.user.role, 'orders:cancel')
    ) {
      return NextResponse.json(
        { error: "Forbidden: missing permission 'orders:cancel'." },
        { status: 403 },
      );
    }

    const order = await updateOrderFulfillmentStatus({
      orderId: id,
      nextStatus: input.fulfillmentStatus,
      courierName: input.courierName,
      trackingNumber: input.trackingNumber,
      note: input.note,
      releaseStockOnCancel: input.releaseStockOnCancel,
      actor: auth.user,
    });

    return NextResponse.json({ order });
  } catch (error) {
    return handleApiError(error);
  }
}
