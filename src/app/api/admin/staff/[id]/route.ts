import { NextResponse } from 'next/server';
import { staffUpdateSchema } from '@/contracts/admin';
import { requireStaffApi } from '@/server/auth/session';
import { handleApiError } from '@/server/http/api-handler';
import { getDb } from '@/server/repositories/db';
import { recordAuditLog } from '@/server/services/audit';

export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  const auth = await requireStaffApi('staff:manage');
  if (!auth.ok) return auth.response;

  try {
    const { id } = await context.params;
    const input = staffUpdateSchema.parse(await request.json());

    // Safeguard: prevent locking out oneself as Super Admin
    if (id === auth.user.id && (!input.isActive || input.role !== 'SUPER_ADMIN')) {
      return NextResponse.json(
        { error: 'You cannot deactivate or demote your own active Super Admin account.' },
        { status: 409 },
      );
    }

    const updated = await getDb().$transaction(async (tx) => {
      const user = await tx.user.update({
        where: { id },
        data: {
          role: input.role,
          isActive: input.isActive,
          staffProfile: {
            update: { isActive: input.isActive },
          },
        },
        select: {
          id: true,
          email: true,
          role: true,
          isActive: true,
          staffProfile: { select: { fullName: true, employeeCode: true } },
        },
      });

      if (!input.isActive) {
        await tx.session.deleteMany({ where: { userId: id } });
      }

      await recordAuditLog(
        {
          actorUserId: auth.user.id,
          actorRole: auth.user.role,
          action: 'STAFF_UPDATED',
          targetType: 'User',
          targetId: id,
          metadata: { role: input.role, isActive: input.isActive },
        },
        tx,
      );

      return user;
    });

    return NextResponse.json({ staffMember: updated });
  } catch (error) {
    return handleApiError(error);
  }
}
