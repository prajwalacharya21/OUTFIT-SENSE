import { NextResponse } from 'next/server';
import { requireStaffApi } from '@/server/auth/session';
import { getDb } from '@/server/repositories/db';

export async function GET() {
  const auth = await requireStaffApi('returns:read');
  if (!auth.ok) return auth.response;

  const returns = await getDb().returnRequest.findMany({
    orderBy: { createdAt: 'desc' },
    include: {
      order: { select: { id: true, orderNumber: true, customerName: true, totalPaise: true } },
      reviewedBy: { select: { email: true, role: true } },
      items: {
        include: {
          orderItem: true,
          exchangeTargetVariant: {
            include: { size: true, colour: true, inventory: true },
          },
        },
      },
    },
  });

  return NextResponse.json({ returns });
}
