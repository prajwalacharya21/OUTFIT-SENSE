import { NextResponse } from 'next/server';
import { z } from 'zod';
import { requireStaffApi } from '@/server/auth/session';
import { handleApiError } from '@/server/http/api-handler';
import { getDb } from '@/server/repositories/db';
import { recordAuditLog } from '@/server/services/audit';

const toggleSchema = z.object({
  isActive: z.boolean(),
});

export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  const auth = await requireStaffApi('promotions:write');
  if (!auth.ok) return auth.response;

  try {
    const { id } = await context.params;
    const { isActive } = toggleSchema.parse(await request.json());
    const promotion = await getDb().promotion.update({
      where: { id },
      data: { isActive },
    });

    await recordAuditLog({
      actorUserId: auth.user.id,
      actorRole: auth.user.role,
      action: 'PROMOTION_TOGGLED',
      targetType: 'Promotion',
      targetId: id,
      metadata: { code: promotion.code, isActive },
    });

    return NextResponse.json({ promotion });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function DELETE(_request: Request, context: { params: Promise<{ id: string }> }) {
  const auth = await requireStaffApi('promotions:write');
  if (!auth.ok) return auth.response;

  try {
    const { id } = await context.params;
    const deleted = await getDb().promotion.delete({ where: { id } });

    await recordAuditLog({
      actorUserId: auth.user.id,
      actorRole: auth.user.role,
      action: 'PROMOTION_DELETED',
      targetType: 'Promotion',
      targetId: id,
      metadata: { code: deleted.code },
    });

    return NextResponse.json({ ok: true });
  } catch (error) {
    return handleApiError(error);
  }
}
