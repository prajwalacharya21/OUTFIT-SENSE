import { NextResponse } from 'next/server';
import { promotionInputSchema } from '@/contracts/admin';
import { requireStaffApi } from '@/server/auth/session';
import { handleApiError } from '@/server/http/api-handler';
import { getDb } from '@/server/repositories/db';
import { recordAuditLog } from '@/server/services/audit';

export async function GET() {
  const auth = await requireStaffApi('promotions:read');
  if (!auth.ok) return auth.response;

  const promotions = await getDb().promotion.findMany({
    orderBy: { createdAt: 'desc' },
  });
  return NextResponse.json({ promotions });
}

export async function POST(request: Request) {
  const auth = await requireStaffApi('promotions:write');
  if (!auth.ok) return auth.response;

  try {
    const input = promotionInputSchema.parse(await request.json());
    const promotion = await getDb().promotion.create({
      data: {
        code: input.code,
        title: input.title,
        description: input.description || null,
        discountType: input.discountType,
        value: input.value,
        minOrderPaise: input.minOrderPaise,
        maxDiscountPaise: input.maxDiscountPaise ?? null,
        usageLimit: input.usageLimit ?? null,
        isActive: input.isActive,
      },
    });

    await recordAuditLog({
      actorUserId: auth.user.id,
      actorRole: auth.user.role,
      action: 'PROMOTION_CREATED',
      targetType: 'Promotion',
      targetId: promotion.id,
      metadata: {
        code: promotion.code,
        discountType: promotion.discountType,
        value: promotion.value,
      },
    });

    return NextResponse.json({ promotion }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
