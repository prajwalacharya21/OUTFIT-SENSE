import { NextResponse } from 'next/server';
import { requireStaffApi } from '@/server/auth/session';
import { getDb } from '@/server/repositories/db';

export async function GET(request: Request) {
  const auth = await requireStaffApi('orders:read');
  if (!auth.ok) return auth.response;

  const { searchParams } = new URL(request.url);
  const status = searchParams.get('status')?.trim();
  const query = searchParams.get('q')?.trim();

  const orders = await getDb().order.findMany({
    where: {
      ...(status && status !== 'ALL' ? { fulfillmentStatus: status as never } : {}),
      ...(query
        ? {
            OR: [
              { orderNumber: { contains: query, mode: 'insensitive' } },
              { customerName: { contains: query, mode: 'insensitive' } },
              { customerEmail: { contains: query, mode: 'insensitive' } },
            ],
          }
        : {}),
    },
    orderBy: { placedAt: 'desc' },
    include: {
      items: true,
      _count: { select: { returns: true } },
    },
  });

  return NextResponse.json({ orders });
}
