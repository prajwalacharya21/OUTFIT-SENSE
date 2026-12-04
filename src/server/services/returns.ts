import type { ReturnStatus } from '@/generated/prisma/client';
import type { AuthenticatedStaffUser } from '@/server/auth/session';
import { canTransitionReturnStatus } from '@/server/domain/orders';
import { getDb } from '@/server/repositories/db';
import { recordAuditLog } from './audit';
import { DomainError } from './errors';

export async function processReturnRequestAction(params: {
  returnRequestId: string;
  nextStatus: ReturnStatus;
  staffNotes?: string;
  restockReturnedItems: boolean;
  dispatchExchangeVariant: boolean;
  actor: AuthenticatedStaffUser;
}) {
  return getDb().$transaction(async (tx) => {
    const req = await tx.returnRequest.findUnique({
      where: { id: params.returnRequestId },
      include: {
        order: true,
        items: {
          include: {
            orderItem: true,
            exchangeTargetVariant: { include: { inventory: true } },
          },
        },
      },
    });

    if (!req) {
      throw new DomainError('Return/exchange request not found.', 404);
    }

    if (!canTransitionReturnStatus(req.status, params.nextStatus)) {
      throw new DomainError(
        `Invalid return transition from ${req.status} to ${params.nextStatus}.`,
        409,
      );
    }

    if (params.restockReturnedItems) {
      for (const item of req.items) {
        if (!item.restocked) {
          const inv = await tx.inventoryItem.findUnique({
            where: { variantId: item.orderItem.variantId },
          });
          if (inv) {
            await tx.inventoryItem.update({
              where: { variantId: item.orderItem.variantId },
              data: { onHand: inv.onHand + item.quantity },
            });
            await tx.inventoryMovement.create({
              data: {
                variantId: item.orderItem.variantId,
                delta: item.quantity,
                reason: 'RETURN_RESTOCK',
                referenceType: 'ReturnRequest',
                referenceId: req.id,
                actorUserId: params.actor.id,
                note: `Restocked from ${req.type} on ${req.order.orderNumber}`,
              },
            });
          }
          await tx.returnItem.update({
            where: { id: item.id },
            data: { restocked: true },
          });
        }
      }
    }

    if (params.dispatchExchangeVariant) {
      if (req.type !== 'SIZE_EXCHANGE') {
        throw new DomainError('Exchange dispatch is only valid for SIZE_EXCHANGE requests.', 400);
      }
      for (const item of req.items) {
        if (!item.exchangeTargetVariantId || !item.exchangeTargetVariant) {
          throw new DomainError('Replacement variant is missing for size exchange item.', 400);
        }
        const targetInv = item.exchangeTargetVariant.inventory;
        const available = (targetInv?.onHand ?? 0) - (targetInv?.reserved ?? 0);
        if (available < item.quantity) {
          throw new DomainError(
            `Insufficient available stock for replacement SKU ${item.exchangeTargetVariant.sku} (available: ${available}).`,
            409,
          );
        }

        await tx.inventoryItem.update({
          where: { variantId: item.exchangeTargetVariantId },
          data: { onHand: (targetInv?.onHand ?? 0) - item.quantity },
        });
        await tx.inventoryMovement.create({
          data: {
            variantId: item.exchangeTargetVariantId,
            delta: -item.quantity,
            reason: 'EXCHANGE_OUT',
            referenceType: 'ReturnRequest',
            referenceId: req.id,
            actorUserId: params.actor.id,
            note: `Size exchange dispatched for ${req.order.orderNumber}`,
          },
        });
      }
    }

    const updated = await tx.returnRequest.update({
      where: { id: req.id },
      data: {
        status: params.nextStatus,
        staffNotes: params.staffNotes !== undefined ? params.staffNotes || null : req.staffNotes,
        reviewedByUserId: params.actor.id,
        reviewedAt: new Date(),
      },
    });

    await recordAuditLog(
      {
        actorUserId: params.actor.id,
        actorRole: params.actor.role,
        action: 'RETURN_REQUEST_UPDATED',
        targetType: 'ReturnRequest',
        targetId: req.id,
        metadata: {
          orderNumber: req.order.orderNumber,
          fromStatus: req.status,
          toStatus: params.nextStatus,
          restockReturnedItems: params.restockReturnedItems,
          dispatchExchangeVariant: params.dispatchExchangeVariant,
        },
      },
      tx,
    );

    return updated;
  });
}
