import type { FulfillmentStatus } from '@/generated/prisma/client';
import type { AuthenticatedStaffUser } from '@/server/auth/session';
import { canTransitionFulfillmentStatus } from '@/server/domain/orders';
import { getDb } from '@/server/repositories/db';
import { recordAuditLog } from './audit';
import { DomainError } from './errors';

export async function updateOrderFulfillmentStatus(params: {
  orderId: string;
  nextStatus: FulfillmentStatus;
  courierName?: string;
  trackingNumber?: string;
  note?: string;
  releaseStockOnCancel?: boolean;
  actor: AuthenticatedStaffUser;
}) {
  return getDb().$transaction(async (tx) => {
    const order = await tx.order.findUnique({
      where: { id: params.orderId },
      include: { items: true },
    });

    if (!order) {
      throw new DomainError('Order not found.', 404);
    }

    if (!canTransitionFulfillmentStatus(order.fulfillmentStatus, params.nextStatus)) {
      throw new DomainError(
        `Invalid order transition from ${order.fulfillmentStatus} to ${params.nextStatus}.`,
        409,
      );
    }

    const updatedOrder = await tx.order.update({
      where: { id: order.id },
      data: {
        fulfillmentStatus: params.nextStatus,
        courierName: params.courierName !== undefined ? params.courierName || null : undefined,
        trackingNumber:
          params.trackingNumber !== undefined ? params.trackingNumber || null : undefined,
      },
    });

    if (order.fulfillmentStatus !== params.nextStatus) {
      await tx.orderStatusHistory.create({
        data: {
          orderId: order.id,
          fromStatus: order.fulfillmentStatus,
          toStatus: params.nextStatus,
          note: params.note || null,
          actorUserId: params.actor.id,
        },
      });
    }

    // Release stock when transitioning to CANCELLED if requested and not already cancelled
    if (
      params.nextStatus === 'CANCELLED' &&
      order.fulfillmentStatus !== 'CANCELLED' &&
      params.releaseStockOnCancel
    ) {
      for (const item of order.items) {
        const inv = await tx.inventoryItem.findUnique({
          where: { variantId: item.variantId },
        });
        if (inv) {
          await tx.inventoryItem.update({
            where: { variantId: item.variantId },
            data: { onHand: inv.onHand + item.quantity },
          });
          await tx.inventoryMovement.create({
            data: {
              variantId: item.variantId,
              delta: item.quantity,
              reason: 'ORDER_RELEASE',
              referenceType: 'Order',
              referenceId: order.id,
              actorUserId: params.actor.id,
              note: `Released on cancellation of ${order.orderNumber}`,
            },
          });
        }
      }
    }

    await recordAuditLog(
      {
        actorUserId: params.actor.id,
        actorRole: params.actor.role,
        action: 'ORDER_STATUS_UPDATED',
        targetType: 'Order',
        targetId: order.id,
        metadata: {
          orderNumber: order.orderNumber,
          fromStatus: order.fulfillmentStatus,
          toStatus: params.nextStatus,
          courierName: params.courierName ?? null,
          trackingNumber: params.trackingNumber ?? null,
        },
      },
      tx,
    );

    return updatedOrder;
  });
}
