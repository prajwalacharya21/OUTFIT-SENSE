import {
  AlertCircle,
  Calendar,
  CheckCircle2,
  Download,
  MapPin,
  Package,
  RefreshCw,
  Truck,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { formatDateTime, formatInr } from '../lib/format';
import { downloadOrderInvoice, fetchMyOrderDetail } from '../services/checkoutService';
import { CheckoutStepper } from './CheckoutStepper';
import { StorefrontNavbar } from './StorefrontNavbar';
import { useStorefrontState } from './useStorefrontState';

export function OrderConfirmationPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { wishlistIds, totalBagUnits } = useStorefrontState();

  const [order, setOrder] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    setLoading(true);
    fetchMyOrderDetail(id)
      .then((res) => {
        if (active) setOrder(res);
      })
      .catch((err) => {
        if (active) setError(err.message || 'Unable to load order confirmation.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [id]);

  const addr = order?.shipping_address_snapshot || {};
  const latestPayment = order?.payments?.[0] || null;
  const isCodOrder =
    latestPayment?.gateway === 'cod' ||
    String(order?.payment_method_label || '').toLowerCase().includes('cash on delivery');
  const isPaidOrder = ['paid', 'partially_refunded', 'refunded'].includes(
    String(order?.payment_status || ''),
  );
  const isOnlineUnpaid = Boolean(order) && !isCodOrder && !isPaidOrder;

  const expectedDeliveryText = order?.expected_delivery_date
    ? new Date(order.expected_delivery_date).toLocaleDateString('en-IN', {
        weekday: 'short',
        day: 'numeric',
        month: 'short',
        year: 'numeric',
      })
    : 'Estimated within 4–6 business days';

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

      <main className="mx-auto max-w-[1160px] space-y-6 px-4 py-8 sm:px-6">
        <CheckoutStepper currentStep={5} />

        {loading ? (
          <div className="rounded-[2rem] border border-[var(--os-sand-200)] bg-[var(--os-white)] p-12 text-center text-sm text-[var(--os-stone-600)]">
            Loading your order confirmation...
          </div>
        ) : error || !order ? (
          <div className="rounded-[2rem] border border-[var(--os-sand-200)] bg-[var(--os-white)] p-10 text-center">
            <p className="font-display text-2xl font-semibold text-[var(--os-error)]">Order Confirmation Unavailable</p>
            <p className="mt-2 text-xs text-[var(--os-stone-600)]">{error || 'Please sign in to view your order.'}</p>
            <div className="mt-5 flex justify-center gap-3">
              <Link
                to="/account/orders"
                className="inline-flex min-h-10 items-center rounded-full bg-[var(--os-charcoal-900)] px-5 text-xs font-semibold uppercase text-[var(--os-ivory-50)]"
              >
                Go to My Orders
              </Link>
              <Link
                to="/"
                className="inline-flex min-h-10 items-center rounded-full border border-[var(--os-sand-200)] px-5 text-xs font-semibold uppercase"
              >
                Continue Shopping
              </Link>
            </div>
          </div>
        ) : (
          <div className="space-y-6">
            <section className="rounded-[2rem] border border-[var(--os-sand-200)] bg-[var(--os-white)] p-7 shadow-[var(--shadow-card)] sm:p-9">
              <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[var(--os-sand-200)] pb-6">
                <div className="flex items-start gap-4">
                  <div
                    className={`inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-full ${
                      isOnlineUnpaid
                        ? 'bg-[#fdf3f2] text-[var(--os-error)]'
                        : 'bg-[#f1f8f4] text-[var(--os-success)]'
                    }`}
                  >
                    {isOnlineUnpaid ? (
                      <AlertCircle className="h-7 w-7" aria-hidden="true" />
                    ) : (
                      <CheckCircle2 className="h-7 w-7" aria-hidden="true" />
                    )}
                  </div>
                  <div>
                    <p
                      className={`text-[11px] font-bold uppercase tracking-[0.22em] ${
                        isOnlineUnpaid ? 'text-[var(--os-error)]' : 'text-[var(--os-success)]'
                      }`}
                    >
                      {isOnlineUnpaid
                        ? 'Payment Pending Verification'
                        : isPaidOrder
                          ? 'Payment Successful • Order Confirmed'
                          : 'Order Placed Successfully'}
                    </p>
                    <h1 className="mt-1 font-display text-3xl font-semibold sm:text-4xl">
                      Thank you, {addr.recipient_name || order.customer_name_snapshot}!
                    </h1>
                    <p className="mt-1 text-xs text-[var(--os-stone-600)]">
                      Order ID: <strong className="text-[var(--os-charcoal-900)]">{order.order_number}</strong> • Placed on{' '}
                      {formatDateTime(order.placed_at)}
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap gap-2.5">
                  {isOnlineUnpaid && (
                    <Link
                      to={`/payment-failed/${order.id}`}
                      className="inline-flex min-h-11 items-center gap-2 rounded-full bg-[var(--os-error)] px-5 text-xs font-semibold uppercase tracking-wider text-white"
                    >
                      <RefreshCw className="h-4 w-4" aria-hidden="true" />
                      Retry Payment
                    </Link>
                  )}
                  <Link
                    to={`/account/orders/${order.id}`}
                    className="inline-flex min-h-11 items-center gap-2 rounded-full bg-[var(--os-charcoal-900)] px-5 text-xs font-semibold uppercase tracking-wider text-[var(--os-ivory-50)] hover:bg-[var(--os-charcoal-700)]"
                  >
                    <Truck className="h-4 w-4" aria-hidden="true" />
                    View Order & Track
                  </Link>
                  <button
                    type="button"
                    onClick={() => downloadOrderInvoice(order)}
                    className="inline-flex min-h-11 items-center gap-2 rounded-full border border-[var(--os-sand-200)] px-5 text-xs font-semibold uppercase tracking-wider hover:border-[var(--os-charcoal-900)]"
                  >
                    <Download className="h-4 w-4" aria-hidden="true" />
                    Invoice
                  </button>
                  <Link
                    to="/"
                    className="inline-flex min-h-11 items-center rounded-full border border-[var(--os-champagne-500)] bg-[var(--os-ivory-50)] px-5 text-xs font-semibold uppercase tracking-wider hover:bg-[var(--os-beige-100)]"
                  >
                    Continue Shopping
                  </Link>
                </div>
              </div>

              <div className="mt-6 grid gap-5 sm:grid-cols-3">
                <div className="rounded-2xl border border-[var(--os-sand-200)] bg-[var(--os-ivory-50)] p-4 text-xs">
                  <div className="flex items-center gap-2 font-bold uppercase tracking-wider text-[var(--os-champagne-700)]">
                    <MapPin className="h-4 w-4" aria-hidden="true" />
                    Delivery Address
                  </div>
                  <p className="mt-2 font-semibold text-[var(--os-charcoal-900)]">{addr.recipient_name}</p>
                  <p className="mt-0.5 text-[var(--os-stone-600)]">
                    {addr.line1}
                    {addr.line2 ? `, ${addr.line2}` : ''}
                  </p>
                  <p className="text-[var(--os-stone-600)]">
                    {addr.city}, {addr.state} – {addr.pin_code}
                  </p>
                  <p className="mt-1 font-semibold">Mobile: {addr.phone}</p>
                </div>

                <div className="rounded-2xl border border-[var(--os-sand-200)] bg-[var(--os-ivory-50)] p-4 text-xs">
                  <div className="flex items-center gap-2 font-bold uppercase tracking-wider text-[var(--os-champagne-700)]">
                    <Calendar className="h-4 w-4" aria-hidden="true" />
                    Delivery & Schedule
                  </div>
                  <p className="mt-2 font-semibold text-[var(--os-charcoal-900)]">Expected Delivery</p>
                  <p className="mt-0.5 text-sm font-bold text-[var(--os-charcoal-900)]">{expectedDeliveryText}</p>
                  <p className="mt-1 text-[var(--os-stone-600)]">
                    Order Status: <strong className="uppercase">{order.order_status?.replace(/_/g, ' ')}</strong>
                  </p>
                </div>

                <div className="rounded-2xl border border-[var(--os-sand-200)] bg-[var(--os-ivory-50)] p-4 text-xs">
                  <div className="flex items-center gap-2 font-bold uppercase tracking-wider text-[var(--os-champagne-700)]">
                    <Package className="h-4 w-4" aria-hidden="true" />
                    Payment & Total
                  </div>
                  <p className="mt-2 font-semibold">{order.payment_method_label}</p>
                  <p className="mt-0.5 text-[var(--os-stone-600)]">
                    Payment Status:{' '}
                    <span className="font-bold uppercase text-[var(--os-charcoal-900)]">{order.payment_status}</span>
                  </p>
                  <p className="mt-2 text-lg font-bold text-[var(--os-charcoal-900)]">
                    {isPaidOrder ? 'Paid Amount: ' : 'Total Payable: '}
                    {formatInr(latestPayment?.amount ?? order.total_amount)}
                  </p>
                  {latestPayment?.gateway === 'razorpay' && (
                    <div className="mt-2 space-y-1 border-t border-[var(--os-sand-200)] pt-2 text-[11px] text-[var(--os-stone-600)]">
                      {latestPayment.gateway_payment_id && (
                        <p className="font-mono">
                          Payment ID:{' '}
                          <strong className="text-[var(--os-charcoal-900)]">
                            {latestPayment.gateway_payment_id}
                          </strong>
                        </p>
                      )}
                      {latestPayment.gateway_order_id && (
                        <p className="font-mono">
                          Razorpay Order ID:{' '}
                          <strong className="text-[var(--os-charcoal-900)]">
                            {latestPayment.gateway_order_id}
                          </strong>
                        </p>
                      )}
                      {latestPayment.verified_at && (
                        <p>
                          Payment Date:{' '}
                          <strong className="text-[var(--os-charcoal-900)]">
                            {formatDateTime(latestPayment.verified_at)}
                          </strong>
                        </p>
                      )}
                    </div>
                  )}
                </div>
              </div>

              {/* Purchased Items */}
              <div className="mt-6 border-t border-[var(--os-sand-200)] pt-5">
                <h2 className="font-display text-2xl font-semibold">Purchased Garments</h2>
                <ul className="mt-3 divide-y divide-[var(--os-sand-200)]">
                  {(order.items || []).map((item) => (
                    <li key={item.id} className="flex items-center justify-between gap-4 py-3.5 text-sm">
                      <div className="flex items-center gap-3.5">
                        {item.image_url_snapshot && (
                          <img
                            src={item.image_url_snapshot}
                            alt={item.product_title_snapshot}
                            className="h-16 w-14 shrink-0 rounded-xl border border-[var(--os-sand-200)] object-cover object-top"
                          />
                        )}
                        <div>
                          <p className="font-semibold">{item.product_title_snapshot}</p>
                          <p className="text-xs text-[var(--os-stone-600)]">
                            {item.variant_snapshot} • Qty: {item.quantity}
                          </p>
                        </div>
                      </div>
                      <span className="font-bold">{formatInr(item.line_total)}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </section>
          </div>
        )}
      </main>
    </div>
  );
}
