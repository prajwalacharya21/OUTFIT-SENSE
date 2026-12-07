import { Download, LogOut, Package, Search, Truck } from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { formatDateTime, formatInr } from '../lib/format';
import {
  downloadOrderInvoice,
  fetchMyOrders,
  getCustomerSession,
  signOutCustomer,
} from '../services/checkoutService';
import { StorefrontNavbar } from './StorefrontNavbar';
import { useStorefrontState } from './useStorefrontState';

const STATUS_BADGE_LABELS = {
  pending: 'Order Placed',
  confirmed: 'Confirmed',
  packing: 'Packed',
  dispatched: 'Shipped',
  out_for_delivery: 'Out for Delivery',
  delivered: 'Delivered',
  cancelled: 'Cancelled',
  return_requested: 'Return Requested',
  returned: 'Returned',
};

export function MyOrdersPage() {
  const navigate = useNavigate();
  const { wishlistIds, totalBagUnits } = useStorefrontState();

  const [session, setSession] = useState({ user: null, customer: null });
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [error, setError] = useState('');

  const loadOrders = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const sess = await getCustomerSession();
      setSession(sess);
      const list = await fetchMyOrders();
      setOrders(list);
    } catch (err) {
      setError(err.message || 'Unable to load your orders.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadOrders();
  }, [loadOrders]);

  const filteredOrders = useMemo(() => {
    const q = search.trim().toLowerCase();
    return orders.filter((order) => {
      if (statusFilter && order.order_status !== statusFilter) return false;
      if (!q) return true;
      const itemTitles = (order.items || []).map((i) => i.product_title_snapshot).join(' ');
      return `${order.order_number} ${itemTitles}`.toLowerCase().includes(q);
    });
  }, [orders, search, statusFilter]);

  async function handleSignOut() {
    await signOutCustomer();
    setSession({ user: null, customer: null });
    setOrders([]);
  }

  return (
    <div className="min-h-dvh bg-[var(--os-ivory-50)] text-[var(--os-charcoal-900)]">
      <StorefrontNavbar
        activeMode="collections"
        onSelectMode={(mode) => navigate(mode === 'mens' ? '/#mens-section' : '/#spatial-carousel')}
        bagCount={totalBagUnits}
        wishlistCount={wishlistIds.length}
        wishlistOnly={false}
        onFilterWishlistOnly={() => navigate('/')}
        onOpenBag={() => navigate('/cart')}
      />

      <main className="mx-auto max-w-[1200px] space-y-6 px-4 py-8 sm:px-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-[var(--os-champagne-700)]">
              OUTFIT SENSE • Customer Account
            </p>
            <h1 className="mt-1 font-display text-3xl font-semibold sm:text-4xl">My Orders</h1>
            {session.user && (
              <p className="mt-1 text-xs text-[var(--os-stone-600)]">
                Signed in as <strong>{session.customer?.full_name || session.user.email}</strong>
              </p>
            )}
          </div>

          <div className="flex items-center gap-2.5">
            <Link
              to="/"
              className="inline-flex min-h-10 items-center rounded-full border border-[var(--os-sand-200)] bg-[var(--os-white)] px-4 text-xs font-semibold uppercase tracking-wider"
            >
              Shop Storefront
            </Link>
            {session.user && (
              <button
                type="button"
                onClick={handleSignOut}
                className="inline-flex min-h-10 items-center gap-1.5 rounded-full border border-[var(--os-sand-200)] bg-[var(--os-white)] px-4 text-xs font-semibold uppercase tracking-wider hover:border-[var(--os-error)] hover:text-[var(--os-error)]"
              >
                <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                Sign Out
              </button>
            )}
          </div>
        </div>

        {loading ? (
          <div className="rounded-[2rem] border border-[var(--os-sand-200)] bg-[var(--os-white)] p-12 text-center text-sm text-[var(--os-stone-600)]">
            Loading your order history...
          </div>
        ) : !session.user && orders.length === 0 ? (
          <section className="rounded-[2rem] border border-[var(--os-sand-200)] bg-[var(--os-white)] p-10 text-center shadow-[var(--shadow-card)]">
            <Package className="mx-auto h-10 w-10 text-[var(--os-champagne-700)]" aria-hidden="true" />
            <h2 className="mt-3 font-display text-2xl font-semibold">Sign in to view your orders</h2>
            <p className="mt-2 text-xs text-[var(--os-stone-600)]">
              Track live shipments, download invoices, cancel orders, or submit returns from your OUTFIT SENSE account.
            </p>
            <Link
              to="/account/login?redirect=%2Faccount%2Forders"
              className="mt-5 inline-flex min-h-11 items-center rounded-full bg-[var(--os-charcoal-900)] px-6 text-xs font-semibold uppercase tracking-wider text-[var(--os-ivory-50)]"
            >
              Sign In / Register
            </Link>
          </section>
        ) : (
          <>
            {error && (
              <div role="alert" className="rounded-2xl border border-[var(--os-error)] bg-[#fdf3f2] p-4 text-xs font-semibold text-[var(--os-error)]">
                {error}
              </div>
            )}

            <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-[var(--os-sand-200)] bg-[var(--os-white)] p-4">
              <div className="relative min-w-[220px] flex-1">
                <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[var(--os-stone-600)]" aria-hidden="true" />
                <input
                  type="search"
                  aria-label="Search orders"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search by Order ID or garment name..."
                  className="min-h-10 w-full rounded-full border border-[var(--os-sand-200)] bg-[var(--os-ivory-50)] pr-4 pl-10 text-xs focus:border-[var(--os-charcoal-900)] focus:outline-none"
                />
              </div>
              <select
                aria-label="Filter orders by status"
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="min-h-10 rounded-full border border-[var(--os-sand-200)] bg-[var(--os-ivory-50)] px-4 text-xs font-semibold"
              >
                <option value="">All Statuses</option>
                {Object.entries(STATUS_BADGE_LABELS).map(([k, label]) => (
                  <option key={k} value={k}>
                    {label}
                  </option>
                ))}
              </select>
            </div>

            {filteredOrders.length === 0 ? (
              <div className="rounded-[2rem] border border-[var(--os-sand-200)] bg-[var(--os-white)] p-12 text-center">
                <Package className="mx-auto h-10 w-10 text-[var(--os-sand-200)]" aria-hidden="true" />
                <h2 className="mt-3 font-display text-2xl font-semibold">No matching orders found</h2>
                <p className="mt-1 text-xs text-[var(--os-stone-600)]">
                  Explore our latest collections to place your first OUTFIT SENSE order.
                </p>
                <Link
                  to="/"
                  className="mt-5 inline-flex min-h-10 items-center rounded-full bg-[var(--os-charcoal-900)] px-6 text-xs font-semibold uppercase tracking-wider text-[var(--os-ivory-50)]"
                >
                  Explore Collections
                </Link>
              </div>
            ) : (
              <div className="space-y-4">
                {filteredOrders.map((order) => {
                  const firstItem = order.items?.[0];
                  const itemCount = (order.items || []).reduce((s, i) => s + Number(i.quantity || 1), 0);

                  return (
                    <article
                      key={order.id}
                      className="rounded-[1.5rem] border border-[var(--os-sand-200)] bg-[var(--os-white)] p-5 shadow-[var(--shadow-card)]"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--os-sand-200)] pb-3 text-xs">
                        <div>
                          <span className="font-bold text-[var(--os-charcoal-900)]">{order.order_number}</span>
                          <span className="mx-2 text-[var(--os-sand-200)]">•</span>
                          <span className="text-[var(--os-stone-600)]">Placed {formatDateTime(order.placed_at)}</span>
                        </div>
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="rounded-full bg-[var(--os-beige-100)] px-3 py-1 font-bold uppercase text-[var(--os-charcoal-900)]">
                            {STATUS_BADGE_LABELS[order.order_status] || order.order_status}
                          </span>
                          <span className="rounded-full border border-[var(--os-sand-200)] px-3 py-1 font-semibold uppercase text-[var(--os-stone-600)]">
                            Payment: {order.payment_status}
                          </span>
                        </div>
                      </div>

                      <div className="mt-4 flex flex-wrap items-center justify-between gap-4">
                        <div className="flex items-center gap-4">
                          {firstItem?.image_url_snapshot && (
                            <img
                              src={firstItem.image_url_snapshot}
                              alt={firstItem.product_title_snapshot}
                              className="h-20 w-16 shrink-0 rounded-xl border border-[var(--os-sand-200)] object-cover object-top"
                            />
                          )}
                          <div>
                            <p className="font-display text-xl font-semibold">
                              {firstItem?.product_title_snapshot || 'OUTFIT SENSE Order'}
                              {(order.items?.length || 0) > 1 ? ` + ${order.items.length - 1} more` : ''}
                            </p>
                            <p className="mt-0.5 text-xs text-[var(--os-stone-600)]">
                              {itemCount} {itemCount === 1 ? 'item' : 'items'} • {order.payment_method_label}
                            </p>
                            <p className="mt-1 text-base font-bold">{formatInr(order.total_amount)}</p>
                          </div>
                        </div>

                        <div className="flex flex-wrap gap-2">
                          <Link
                            to={`/account/orders/${order.id}`}
                            className="inline-flex min-h-10 items-center gap-1.5 rounded-full bg-[var(--os-charcoal-900)] px-5 text-xs font-semibold uppercase tracking-wider text-[var(--os-ivory-50)] hover:bg-[var(--os-charcoal-700)]"
                          >
                            <Truck className="h-3.5 w-3.5" aria-hidden="true" />
                            Track & Details
                          </Link>
                          <button
                            type="button"
                            onClick={() => downloadOrderInvoice(order)}
                            className="inline-flex min-h-10 items-center gap-1.5 rounded-full border border-[var(--os-sand-200)] px-4 text-xs font-semibold uppercase tracking-wider hover:border-[var(--os-charcoal-900)]"
                          >
                            <Download className="h-3.5 w-3.5" aria-hidden="true" />
                            Invoice
                          </button>
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </>
        )}
      </main>
    </div>
  );
}
