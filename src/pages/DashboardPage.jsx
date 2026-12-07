import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertTriangle, Boxes, PackageCheck, Shirt } from 'lucide-react';
import { EmptyState } from '../components/ui/EmptyState';
import { LoadingState } from '../components/ui/LoadingState';
import { StatusAlert } from '../components/ui/StatusAlert';
import { formatDateTime, formatInr } from '../lib/format';
import { fetchDashboardMetrics } from '../services/businessService';

export function DashboardPage() {
  const [metrics, setMetrics] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    fetchDashboardMetrics()
      .then((data) => {
        if (active) setMetrics(data);
      })
      .catch((err) => {
        if (active) setError(err.message || 'Failed to load dashboard metrics.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  if (loading) return <LoadingState label="Loading OUTFIT SENSE dashboard..." />;

  return (
    <div className="space-y-8">
      <div>
        <p className="text-xs font-semibold uppercase tracking-widest text-[var(--os-champagne-700)]">
          Real-Time Operations
        </p>
        <h1 className="mt-1 font-display text-3xl font-semibold">Admin Dashboard</h1>
      </div>

      <StatusAlert tone="error" message={error} />

      {metrics && (
        <>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <div className="rounded-[var(--radius-card)] border border-[var(--os-sand-200)] bg-[var(--os-white)] p-5 shadow-[var(--shadow-card)]">
              <div className="flex items-center justify-between">
                <p className="text-xs font-semibold uppercase tracking-wider text-[var(--os-stone-600)]">
                  Total Orders
                </p>
                <PackageCheck className="h-4 w-4 text-[var(--os-champagne-700)]" />
              </div>
              <p className="mt-2 font-display text-3xl font-semibold">{metrics.totalOrders}</p>
              <p className="mt-1 text-xs text-[var(--os-stone-600)]">
                Sales summary: {formatInr(metrics.totalSales)}
              </p>
            </div>

            <div className="rounded-[var(--radius-card)] border border-[var(--os-sand-200)] bg-[var(--os-white)] p-5 shadow-[var(--shadow-card)]">
              <div className="flex items-center justify-between">
                <p className="text-xs font-semibold uppercase tracking-wider text-[var(--os-stone-600)]">
                  Catalogue Products
                </p>
                <Shirt className="h-4 w-4 text-[var(--os-champagne-700)]" />
              </div>
              <p className="mt-2 font-display text-3xl font-semibold">{metrics.totalProducts}</p>
              <p className="mt-1 text-xs text-[var(--os-stone-600)]">
                {metrics.activeProducts} active
              </p>
            </div>

            <div className="rounded-[var(--radius-card)] border border-[var(--os-sand-200)] bg-[var(--os-white)] p-5 shadow-[var(--shadow-card)]">
              <div className="flex items-center justify-between">
                <p className="text-xs font-semibold uppercase tracking-wider text-[var(--os-stone-600)]">
                  Low-Stock Variants
                </p>
                <AlertTriangle className="h-4 w-4 text-[var(--os-warning)]" />
              </div>
              <p className="mt-2 font-display text-3xl font-semibold">
                {metrics.lowStockVariants.length}
              </p>
              <Link to="/admin/inventory" className="mt-1 inline-block text-xs font-semibold underline">
                Review stock levels
              </Link>
            </div>

            <div className="rounded-[var(--radius-card)] border border-[var(--os-sand-200)] bg-[var(--os-white)] p-5 shadow-[var(--shadow-card)]">
              <div className="flex items-center justify-between">
                <p className="text-xs font-semibold uppercase tracking-wider text-[var(--os-stone-600)]">
                  Out-of-Stock Variants
                </p>
                <Boxes className="h-4 w-4 text-[var(--os-error)]" />
              </div>
              <p className="mt-2 font-display text-3xl font-semibold">
                {metrics.outOfStockVariants.length}
              </p>
              <Link to="/admin/inventory" className="mt-1 inline-block text-xs font-semibold underline">
                Restock variants
              </Link>
            </div>
          </div>

          <div className="grid gap-6 lg:grid-cols-2">
            <section className="rounded-[var(--radius-card)] border border-[var(--os-sand-200)] bg-[var(--os-white)] p-6 shadow-[var(--shadow-card)]">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-2xl font-semibold">Recent Orders</h2>
                <Link to="/admin/orders" className="text-xs font-semibold underline">
                  All orders
                </Link>
              </div>
              {metrics.recentOrders.length === 0 ? (
                <div className="mt-4">
                  <EmptyState
                    title="No orders yet"
                    description="Customer orders will appear here once checkout is enabled in a future phase."
                  />
                </div>
              ) : (
                <ul className="mt-4 divide-y divide-[var(--os-sand-200)] text-sm">
                  {metrics.recentOrders.map((o) => (
                    <li key={o.id} className="flex items-center justify-between py-3">
                      <Link to={`/admin/orders/${o.id}`} className="hover:underline">
                        <span className="font-mono text-xs font-semibold">{o.order_number}</span>
                        <span className="ml-2 text-xs text-[var(--os-stone-600)]">
                          {o.customer_name_snapshot}
                        </span>
                      </Link>
                      <span className="font-semibold">{formatInr(o.total_amount)}</span>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <section className="rounded-[var(--radius-card)] border border-[var(--os-sand-200)] bg-[var(--os-white)] p-6 shadow-[var(--shadow-card)]">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-2xl font-semibold">Recent Admin Activity</h2>
                <Link to="/admin/activity" className="text-xs font-semibold underline">
                  Full log
                </Link>
              </div>
              {metrics.recentLogs.length === 0 ? (
                <div className="mt-4">
                  <EmptyState
                    title="No admin activity logged"
                    description="Product, inventory, order, and configuration actions are recorded here."
                  />
                </div>
              ) : (
                <ul className="mt-4 divide-y divide-[var(--os-sand-200)] text-xs">
                  {metrics.recentLogs.map((log) => (
                    <li key={log.id} className="flex items-center justify-between py-2.5">
                      <span>
                        <strong className="font-mono">{log.action}</strong> on {log.entity_type}
                      </span>
                      <span className="text-[var(--os-stone-600)]">
                        {formatDateTime(log.created_at)}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>
        </>
      )}
    </div>
  );
}
