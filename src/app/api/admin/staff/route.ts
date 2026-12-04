import { NextResponse } from 'next/server';
import { staffCreateSchema } from '@/contracts/admin';
import { hashPassword } from '@/server/auth/password';
import { requireStaffApi } from '@/server/auth/session';
import { handleApiError } from '@/server/http/api-handler';
import { getDb } from '@/server/repositories/db';
import { recordAuditLog } from '@/server/services/audit';

export async function GET() {
  const auth = await requireStaffApi('staff:manage');
  if (!auth.ok) return auth.response;

  const staff = await getDb().user.findMany({
    where: { role: { not: 'CUSTOMER' } },
    orderBy: { createdAt: 'asc' },
    select: {
      id: true,
      email: true,
      role: true,
      isActive: true,
      createdAt: true,
      staffProfile: {
        select: { fullName: true, employeeCode: true, isActive: true },
      },
    },
  });

  return NextResponse.json({ staff });
}

export async function POST(request: Request) {
  const auth = await requireStaffApi('staff:manage');
  if (!auth.ok) return auth.response;

  try {
    const input = staffCreateSchema.parse(await request.json());
    const passwordHash = await hashPassword(input.password);

    const created = await getDb().$transaction(async (tx) => {
      const user = await tx.user.create({
        data: {
          email: input.email.toLowerCase(),
          passwordHash,
          role: input.role,
          isActive: true,
          staffProfile: {
            create: {
              fullName: input.fullName,
              employeeCode: input.employeeCode,
              isActive: true,
            },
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

      await recordAuditLog(
        {
          actorUserId: auth.user.id,
          actorRole: auth.user.role,
          action: 'STAFF_CREATED',
          targetType: 'User',
          targetId: user.id,
          metadata: { email: user.email, role: user.role, employeeCode: input.employeeCode },
        },
        tx,
      );

      return user;
    });

    return NextResponse.json({ staffMember: created }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
