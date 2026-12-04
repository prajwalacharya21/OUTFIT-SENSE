import { NextResponse } from 'next/server';
import { productVariantInputSchema } from '@/contracts/admin';
import { requireStaffApi } from '@/server/auth/session';
import { handleApiError } from '@/server/http/api-handler';
import { getDb } from '@/server/repositories/db';
import { recordAuditLog } from '@/server/services/audit';

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const auth = await requireStaffApi('catalogue:write');
  if (!auth.ok) return auth.response;

  try {
    const { id: productId } = await context.params;
    const input = productVariantInputSchema.parse(await request.json());

    const variant = await getDb().$transaction(async (tx) => {
      const created = await tx.productVariant.create({
        data: {
          productId,
          sku: input.sku,
          sizeId: input.sizeId,
          colourId: input.colourId,
          priceOverridePaise: input.priceOverridePaise ?? null,
          isActive: input.isActive,
          inventory: {
            create: {
              onHand: input.initialOnHand,
              reserved: 0,
              lowStockThreshold: input.lowStockThreshold,
            },
          },
          movements:
            input.initialOnHand > 0
              ? {
                  create: {
                    delta: input.initialOnHand,
                    reason: 'INITIAL_STOCK',
                    referenceType: 'ProductVariant',
                    actorUserId: auth.user.id,
                    note: 'Initial variant stock on creation',
                  },
                }
              : undefined,
        },
        include: { size: true, colour: true, inventory: true },
      });

      await recordAuditLog(
        {
          actorUserId: auth.user.id,
          actorRole: auth.user.role,
          action: 'VARIANT_CREATED',
          targetType: 'ProductVariant',
          targetId: created.id,
          metadata: { productId, sku: created.sku, initialOnHand: input.initialOnHand },
        },
        tx,
      );

      return created;
    });

    return NextResponse.json({ variant }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
