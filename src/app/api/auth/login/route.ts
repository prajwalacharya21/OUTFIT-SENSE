import { NextResponse } from 'next/server';
import { loginSchema } from '@/contracts/admin';
import { verifyPassword } from '@/server/auth/password';
import { createStaffSession } from '@/server/auth/session';
import { handleApiError } from '@/server/http/api-handler';
import { getDb } from '@/server/repositories/db';
import { recordAuditLog } from '@/server/services/audit';

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { email, password } = loginSchema.parse(body);
    const normalizedEmail = email.toLowerCase();

    const user = await getDb().user.findUnique({
      where: { email: normalizedEmail },
      include: { staffProfile: true },
    });

    if (!user || user.role === 'CUSTOMER' || !user.isActive) {
      return NextResponse.json({ error: 'Invalid email or password.' }, { status: 401 });
    }

    if (user.staffProfile && !user.staffProfile.isActive) {
      return NextResponse.json(
        { error: 'Your staff account is currently deactivated.' },
        { status: 403 },
      );
    }

    const valid = await verifyPassword(password, user.passwordHash);
    if (!valid) {
      return NextResponse.json({ error: 'Invalid email or password.' }, { status: 401 });
    }

    await createStaffSession(user.id);

    await recordAuditLog({
      actorUserId: user.id,
      actorRole: user.role,
      action: 'STAFF_LOGIN',
      targetType: 'User',
      targetId: user.id,
    });

    return NextResponse.json({
      user: {
        id: user.id,
        email: user.email,
        role: user.role,
        fullName: user.staffProfile?.fullName ?? user.email,
      },
    });
  } catch (error) {
    return handleApiError(error);
  }
}
