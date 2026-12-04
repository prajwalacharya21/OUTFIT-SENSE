import type { AuthenticatedStaffUser } from '@/server/auth/session';
import { getDb } from '@/server/repositories/db';
import { recordAuditLog } from './audit';
import { DomainError } from './errors';

export async function adjustVariantInventory(params: {
  variantId: string;
  delta: number;
  reason: 'RESTOCK' | 'ADJUSTMENT';
  note: string;
  actor: AuthenticatedStaffUser;
}) {
  if (params.delta === 0) {
    throw new DomainError('Stock adjustment delta cannot be zero.');
  }

  return getDb().$transaction(async (tx) => {
    const variant = await tx.productVariant.findUnique({
      where: { id: params.variantId },
      include: { inventory: true, product: true },
    });

    if (!variant) {
      throw new DomainError('Product variant not found.', 404);
    }

    const currentOnHand = variant.inventory?.onHand ?? 0;
    const currentReserved = variant.inventory?.reserved ?? 0;
    const nextOnHand = currentOnHand + params.delta;

    if (nextOnHand < 0) {
      throw new DomainError(
        `Adjustment would make on-hand stock negative (current: ${currentOnHand}, delta: ${params.delta}).`,
        409,
      );
    }

    if (nextOnHand < currentReserved) {
      throw new DomainError(
        `On-hand stock (${nextOnHand}) cannot drop below reserved units (${currentReserved}).`,
        409,
      );
    }

    const updatedInventory = await tx.inventoryItem.upsert({
      where: { variantId: variant.id },
      update: { onHand: nextOnHand },
      create: {
        variantId: variant.id,
        onHand: nextOnHand,
        reserved: 0,
        lowStockThreshold: 3,
      },
    });

    const movement = await tx.inventoryMovement.create({
      data: {
        variantId: variant.id,
        delta: params.delta,
        reason: params.reason,
        referenceType: 'MANUAL_ADMIN',
        actorUserId: params.actor.id,
        note: params.note,
      },
    });

    await recordAuditLog(
      {
        actorUserId: params.actor.id,
        actorRole: params.actor.role,
        action: 'INVENTORY_ADJUSTED',
        targetType: 'ProductVariant',
        targetId: variant.id,
        metadata: {
          sku: variant.sku,
          previousOnHand: currentOnHand,
          nextOnHand,
          delta: params.delta,
          reason: params.reason,
          note: params.note,
        },
      },
      tx,
    );

    return { inventory: updatedInventory, movement };
  });
}
