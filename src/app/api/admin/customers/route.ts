import { NextResponse } from 'next/server';
import { hasStaffPermission } from '@/server/auth/roles';
import { requireStaffApi } from '@/server/auth/session';
import { maskEmail, maskPhone } from '@/server/domain/orders';
import { getDb } from '@/server/repositories/db';

export async function GET() {
  const auth = await requireStaffApi('customers:read_ops');
  if (!auth.ok) return auth.response;

  const canReadFull = hasStaffPermission(auth.user.role, 'customers:read_full');

  const customers = await getDb().customerProfile.findMany({
    orderBy: { createdAt: 'desc' },
    include: {
      user: { select: { email: true, phone: true, createdAt: true } },
      addresses: {
        where: { isDefault: true },
        take: 1,
        select: { city: true, state: true, pinCode: true },
      },
      _count: { select: { orders: true } },
    },
  });

  const formatted = customers.map((c) => ({
    id: c.id,
    fullName: c.fullName,
    email: canReadFull ? c.user.email : maskEmail(c.user.email),
    phone: c.user.phone ? (canReadFull ? c.user.phone : maskPhone(c.user.phone)) : null,
    defaultLocation: c.addresses[0]
      ? `${c.addresses[0].city}, ${c.addresses[0].state} (${c.addresses[0].pinCode})`
      : 'No saved address',
    orderCount: c._count.orders,
    joinedAt: c.user.createdAt,
    piiLevel: canReadFull ? 'full' : 'masked',
  }));

  return NextResponse.json({ customers: formatted });
}
