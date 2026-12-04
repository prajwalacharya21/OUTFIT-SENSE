import { NextResponse } from 'next/server';
import { inventoryAdjustmentSchema } from '@/contracts/admin';
import { requireStaffApi } from '@/server/auth/session';
import { handleApiError } from '@/server/http/api-handler';
import { getDb } from '@/server/repositories/db';
import { adjustVariantInventory } from '@/server/services/inventory';

export async function GET() {
  const auth = await requireStaffApi('inventory:read');
  if (!auth.ok) return auth.response;

  const db = getDb();
  const [variants, movements] = await Promise.all([
    db.productVariant.findMany({
      orderBy: [{ product: { name: 'asc' } }, { sku: 'asc' }],
      include: {
        product: { select: { id: true, name: true, status: true } },
        size: true,
        colour: true,
        inventory: true,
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

  return NextResponse.json({ variants, movements });
}

export async function POST(request: Request) {
  const auth = await requireStaffApi('inventory:write');
  if (!auth.ok) return auth.response;

  try {
    const input = inventoryAdjustmentSchema.parse(await request.json());
    const result = await adjustVariantInventory({
      variantId: input.variantId,
      delta: input.delta,
      reason: input.reason,
      note: input.note,
      actor: auth.user,
    });
    return NextResponse.json(result);
  } catch (error) {
    return handleApiError(error);
  }
}
