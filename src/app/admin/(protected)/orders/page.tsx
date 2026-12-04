import Link from 'next/link';
import { AccessDeniedCard } from '@/components/admin/AccessDeniedCard';
import { formatInrFromPaise } from '@/lib/format';
import { requireStaffPage } from '@/server/auth/session';
import { getDb } from '@/server/repositories/db';

export const dynamic = 'force-dynamic';

const STATUS_TABS = [
  'ALL',
  'PENDING',
  'CONFIRMED',
  'PACKING',
  'DISPATCHED',
  'DELIVERED',
  'CANCELLED',
] as const;

export default async function AdminOrdersPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string; q?: string }>;
}) {
  const auth = await requireStaffPage('orders:read');
  if (!auth.authorized) {
    return <AccessDeniedCard requiredPermission="orders:read" userRole={auth.user.role} />;
  }

  const { status = 'ALL', q = '' } = await searchParams;
  const query = q.trim();

  const orders = await getDb().order.findMany({
    where: {
      ...(status !== 'ALL' ? { fulfillmentStatus: status as never } : {}),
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
    include: { items: true },
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-widest text-[var(--os-champagne-700)]">
            Order Operations
          </p>
          <h1 className="mt-1 font-display text-3xl font-semibold">Orders ({orders.length})</h1>
        </div>

        <form method="GET" className="flex gap-2">
          <input type="hidden" name="status" value={status} />
          <input
            type="search"
            name="q"
            defaultValue={query}
            aria-label="Search orders"
            placeholder="Order #, customer name, or email"
            className="min-h-10 w-64 rounded-full border border-[var(--os-sand-200)] bg-[var(--os-white)] px-4 text-sm"
          />
          <button
            type="submit"
            className="min-h-10 rounded-full bg-[var(--os-charcoal-900)] px-4 text-xs font-semibold text-[var(--os-ivory-50)]"
          >
            Search
          </button>
        </form>
      </div>

      <div className="flex flex-wrap gap-2">
        {STATUS_TABS.map((tab) => (
          <Link
            key={tab}
            href={`/admin/orders?status=${tab}${query ? `&q=${encodeURIComponent(query)}` : ''}`}
            className={`inline-flex min-h-9 items-center rounded-full border px-3.5 text-xs font-semibold ${
              status === tab
                ? 'border-[var(--os-charcoal-900)] bg-[var(--os-charcoal-900)] text-[var(--os-ivory-50)]'
                : 'border-[var(--os-sand-200)] bg-[var(--os-white)] text-[var(--os-charcoal-700)]'
            }`}
          >
            {tab}
          </Link>
        ))}
      </div>

      <section className="rounded-[var(--radius-card)] border border-[var(--os-sand-200)] bg-[var(--os-white)] p-6 shadow-[var(--shadow-card)]">
        {orders.length === 0 ? (
          <p className="text-sm text-[var(--os-stone-600)]">No orders match your filter.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[700px] text-left text-sm">
              <thead>
                <tr className="border-b border-[var(--os-sand-200)] text-xs uppercase text-[var(--os-stone-600)]">
                  <th className="py-3 pr-4">Order #</th>
                  <th className="py-3 pr-4">Customer</th>
                  <th className="py-3 pr-4">Items</th>
                  <th className="py-3 pr-4">Total</th>
                  <th className="py-3 pr-4">Payment</th>
                  <th className="py-3 pr-4">Fulfilment</th>
                  <th className="py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--os-sand-200)]">
                {orders.map((order) => (
                  <tr key={order.id}>
                    <td className="py-3.5 pr-4 font-mono text-xs font-semibold">
                      {order.orderNumber}
                    </td>
                    <td className="py-3.5 pr-4">
                      <p className="font-medium">{order.customerName}</p>
                      <p className="text-xs text-[var(--os-stone-600)]">{order.customerEmail}</p>
                    </td>
                    <td className="py-3.5 pr-4">{order.items.length} line(s)</td>
                    <td className="py-3.5 pr-4 font-semibold">
                      {formatInrFromPaise(order.totalPaise)}
                    </td>
                    <td className="py-3.5 pr-4 text-xs font-semibold">
                      {order.paymentMethod} • {order.paymentStatus}
                    </td>
                    <td className="py-3.5 pr-4">
                      <span className="rounded-full border border-[var(--os-sand-200)] bg-[var(--os-beige-100)] px-2.5 py-0.5 text-xs font-semibold">
                        {order.fulfillmentStatus}
                      </span>
                    </td>
                    <td className="py-3.5 text-right">
                      <Link
                        href={`/admin/orders/${order.id}`}
                        className="font-semibold underline underline-offset-4"
                      >
                        Manage
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
