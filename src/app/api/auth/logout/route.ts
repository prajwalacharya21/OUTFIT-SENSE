import { NextResponse } from 'next/server';
import { destroyCurrentSession, getCurrentStaffUser } from '@/server/auth/session';
import { recordAuditLog } from '@/server/services/audit';

export async function POST() {
  const user = await getCurrentStaffUser();
  if (user) {
    await recordAuditLog({
      actorUserId: user.id,
      actorRole: user.role,
      action: 'STAFF_LOGOUT',
      targetType: 'User',
      targetId: user.id,
    });
  }
  await destroyCurrentSession();
  return NextResponse.json({ ok: true });
}
