import Link from 'next/link';
import { AlertTriangle, ArrowRight, Boxes, PackageCheck, RotateCcw } from 'lucide-react';
import { formatInrFromPaise } from '@/lib/format';
import { hasStaffPermission } from '@/server/auth/roles';
import { requireStaffPage } from '@/server/auth/session';
import { getDb } from '@/server/repositories/db';

export const dynamic = 'force-dynamic';

export default async function AdminDashboardPage({
  searchParams,
}: {
  searchParams: Promise<{ range?: string }>;
}) {
  const auth = await requireStaffPage();
  const { range = '30d' } = await searchParams;
  const db = getDb();

  const canReadAnalytics = hasStaffPermission(auth.user.role, 'analytics:read');
  const now = new Date();
  const since =
    range === '7d'
      ? new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000)
      : range === '30d'
        ? new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000)
        : null;

  const orderFilter = since ? { placedAt: { gte: since } } : undefined;

  const [orders, pendingFulfillmentCount, openReturnCount, activePromoCount, inventoryRows] =
    await Promise.all([
      db.order.findMany({
        where: orderFilter,
        select: {
          id: true,
          orderNumber: true,
          customerName: true,
          totalPaise: true,
          paymentStatus: true,
          fulfillmentStatus: true,
          placedAt: true,
        },
        orderBy: { placedAt: 'desc' },
      }),
      db.order.count({
        where: { fulfillmentStatus: { in: ['PENDING', 'CONFIRMED', 'PACKING'] } },
      }),
      db.returnRequest.count({
        where: { status: { in: ['REQUESTED', 'APPROVED', 'PICKUP_SCHEDULED', 'RECEIVED'] } },
      }),
      db.promotion.count({ where: { isActive: true } }),
      db.inventoryItem.findMany({
        include: {
          variant: {
            include: {
              product: { select: { id: true, name: true } },
              size: { select: { code: true } },
              colour: { select: { name: true } },
            },
          },
        },
        orderBy: { onHand: 'asc' },
      }),
    ]);

  const nonCancelledOrders = orders.filter((o) => o.fulfillmentStatus !== 'CANCELLED');
  const grossRevenuePaise = nonCancelledOrders.reduce((acc, o) => acc + o.totalPaise, 0);
  const averageOrderPaise =
    nonCancelledOrders.length > 0 ? Math.round(grossRevenuePaise / nonCancelledOrders.length) : 0;
  const lowStockItems = inventoryRows.filter(
    (row) => row.onHand - row.reserved <= row.lowStockThreshold,
  );

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-widest text-[var(--os-champagne-700)]">
            Operational Overview
          </p>
          <h1 className="mt-1 font-display text-3xl font-semibold">Admin Dashboard</h1>
        </div>

        <div className="flex items-center gap-2" role="group" aria-label="Analytics date range">
          {[
            { key: '7d', label: 'Last 7 days' },
            { key: '30d', label: 'Last 30 days' },
            { key: 'all', label: 'All time' },
          ].map((opt) => (
            <Link
              key={opt.key}
              href={`/admin?range=${opt.key}`}
              className={`inline-flex min-h-10 items-center rounded-full border px-3.5 py-1.5 text-xs font-semibold ${
                range === opt.key
                  ? 'border-[var(--os-charcoal-900)] bg-[var(--os-charcoal-900)] text-[var(--os-ivory-50)]'
                  : 'border-[var(--os-sand-200)] bg-[var(--os-white)] text-[var(--os-charcoal-700)] hover:border-[var(--os-champagne-500)]'
              }`}
            >
              {opt.label}
            </Link>
          ))}
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {canReadAnalytics ? (
          <>
            <div className="rounded-[var(--radius-card)] border border-[var(--os-sand-200)] bg-[var(--os-white)] p-5 shadow-[var(--shadow-card)]">
              <p className="text-xs font-semibold uppercase tracking-wider text-[var(--os-stone-600)]">
                Gross Sales ({range})
              </p>
              <p className="mt-2 font-display text-3xl font-semibold">
                {formatInrFromPaise(grossRevenuePaise)}
              </p>
              <p className="mt-1 text-xs text-[var(--os-stone-600)]">
                {nonCancelledOrders.length} active order(s) • AOV{' '}
                {formatInrFromPaise(averageOrderPaise)}
              </p>
            </div>

            <div className="rounded-[var(--radius-card)] border border-[var(--os-sand-200)] bg-[var(--os-white)] p-5 shadow-[var(--shadow-card)]">
              <p className="text-xs font-semibold uppercase tracking-wider text-[var(--os-stone-600)]">
                Active Promotions
              </p>
              <p className="mt-2 font-display text-3xl font-semibold">{activePromoCount}</p>
              <Link
                href="/admin/promotions"
                className="mt-1 inline-flex items-center gap-1 text-xs font-semibold text-[var(--os-champagne-700)] hover:underline"
              >
                Manage promo codes <ArrowRight className="h-3 w-3" />
              </Link>
            </div>
          </>
        ) : null}

        <div className="rounded-[var(--radius-card)] border border-[var(--os-sand-200)] bg-[var(--os-white)] p-5 shadow-[var(--shadow-card)]">
          <div className="flex items-center justify-between">
            <p className="text-xs font-semibold uppercase tracking-wider text-[var(--os-stone-600)]">
              Pending Fulfilment
            </p>
            <PackageCheck className="h-4 w-4 text-[var(--os-champagne-700)]" aria-hidden="true" />
          </div>
          <p className="mt-2 font-display text-3xl font-semibold">{pendingFulfillmentCount}</p>
          <Link
            href="/admin/orders"
            className="mt-1 inline-flex items-center gap-1 text-xs font-semibold text-[var(--os-champagne-700)] hover:underline"
          >
            Open order queue <ArrowRight className="h-3 w-3" />
          </Link>
        </div>

        <div className="rounded-[var(--radius-card)] border border-[var(--os-sand-200)] bg-[var(--os-white)] p-5 shadow-[var(--shadow-card)]">
          <div className="flex items-center justify-between">
            <p className="text-xs font-semibold uppercase tracking-wider text-[var(--os-stone-600)]">
              Open Returns & Exchanges
            </p>
            <RotateCcw className="h-4 w-4 text-[var(--os-champagne-700)]" aria-hidden="true" />
          </div>
          <p className="mt-2 font-display text-3xl font-semibold">{openReturnCount}</p>
          <Link
            href="/admin/returns"
            className="mt-1 inline-flex items-center gap-1 text-xs font-semibold text-[var(--os-champagne-700)] hover:underline"
          >
            Review requests <ArrowRight className="h-3 w-3" />
          </Link>
        </div>
      </div>

      {/* Low Stock & Recent Orders */}
      <div className="grid gap-6 lg:grid-cols-2">
        <section className="rounded-[var(--radius-card)] border border-[var(--os-sand-200)] bg-[var(--os-white)] p-6 shadow-[var(--shadow-card)]">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 text-[var(--os-warning)]" aria-hidden="true" />
              <h2 className="font-display text-2xl font-semibold">Low-Stock Variant Alerts</h2>
            </div>
            <Link
              href="/admin/inventory"
              className="text-xs font-semibold text-[var(--os-charcoal-900)] underline"
            >
              Manage inventory
            </Link>
          </div>

          {lowStockItems.length === 0 ? (
            <p className="mt-4 text-sm text-[var(--os-stone-600)]">
              All tracked variants are currently above their low-stock threshold.
            </p>
          ) : (
            <div className="mt-4 divide-y divide-[var(--os-sand-200)]">
              {lowStockItems.map((item) => (
                <div
                  key={item.variantId}
                  className="flex items-center justify-between py-3 text-sm"
                >
                  <div>
                    <p className="font-semibold text-[var(--os-charcoal-900)]">
                      {item.variant.product.name}
                    </p>
                    <p className="text-xs text-[var(--os-stone-600)]">
                      SKU: {item.variant.sku} • {item.variant.size.code} /{' '}
                      {item.variant.colour.name}
                    </p>
                  </div>
                  <span className="inline-flex items-center gap-1 rounded-full bg-[#fdf7ed] px-3 py-1 text-xs font-semibold text-[var(--os-warning)]">
                    <Boxes className="h-3 w-3" aria-hidden="true" />
                    {item.onHand - item.reserved} left
                  </span>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="rounded-[var(--radius-card)] border border-[var(--os-sand-200)] bg-[var(--os-white)] p-6 shadow-[var(--shadow-card)]">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-2xl font-semibold">Recent Orders</h2>
            <Link
              href="/admin/orders"
              className="text-xs font-semibold text-[var(--os-charcoal-900)] underline"
            >
              View all orders
            </Link>
          </div>

          {orders.length === 0 ? (
            <p className="mt-4 text-sm text-[var(--os-stone-600)]">
              No orders found for this date window.
            </p>
          ) : (
            <div className="mt-4 divide-y divide-[var(--os-sand-200)]">
              {orders.slice(0, 6).map((order) => (
                <Link
                  key={order.id}
                  href={`/admin/orders/${order.id}`}
                  className="flex items-center justify-between py-3 text-sm hover:bg-[var(--os-ivory-50)]"
                >
                  <div>
                    <p className="font-semibold">{order.orderNumber}</p>
                    <p className="text-xs text-[var(--os-stone-600)]">
                      {order.customerName} • {order.fulfillmentStatus}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="font-semibold">{formatInrFromPaise(order.totalPaise)}</p>
                    <p className="text-xs text-[var(--os-stone-600)]">{order.paymentStatus}</p>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
