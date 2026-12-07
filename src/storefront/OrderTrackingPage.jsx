import {
  AlertTriangle,
  ArrowLeft,
  Check,
  Download,
  MapPin,
  RotateCcw,
  Truck,
  XCircle,
} from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { formatDateTime, formatInr } from '../lib/format';
import {
  downloadOrderInvoice,
  fetchMyOrderDetail,
  mapOrderStatusStepIndex,
  ORDER_TRACKING_STEPS,
  requestCustomerOrderCancel,
  submitCustomerReturnRequest,
} from '../services/checkoutService';
import { StorefrontNavbar } from './StorefrontNavbar';
import { useStorefrontState } from './useStorefrontState';

export function OrderTrackingTimeline({ orderStatus }) {
  const isCancelled = orderStatus === 'cancelled';
  const activeIndex = mapOrderStatusStepIndex(orderStatus);

  if (isCancelled) {
    return (
      <div className="rounded-2xl border border-[var(--os-error)] bg-[#fdf3f2] p-4 text-xs text-[var(--os-error)]">
        <div className="flex items-center gap-2 font-bold uppercase tracking-wider">
          <XCircle className="h-4 w-4" aria-hidden="true" />
          Order Cancelled
        </div>
        <p className="mt-1 text-[var(--os-charcoal-900)]">
          This order has been cancelled. Any prepaid online amount will be refunded via your original payment method.
        </p>
      </div>
    );
  }

  return (
    <ol aria-label="Order tracking timeline" className="grid gap-3 sm:grid-cols-6">
      {ORDER_TRACKING_STEPS.map((step, idx) => {
        const done = idx <= activeIndex;
        const current = idx === activeIndex;

        return (
          <li
            key={step.key}
            className={`relative rounded-2xl border p-3 transition-colors ${
              done
                ? 'border-[var(--os-success)] bg-[#f1f8f4]'
                : 'border-[var(--os-sand-200)] bg-[var(--os-ivory-50)]'
            }`}
          >
            <div className="flex items-center gap-2">
              <span
                className={`inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[11px] font-bold ${
                  done
                    ? 'bg-[var(--os-success)] text-[var(--os-white)]'
                    : 'border border-[var(--os-sand-200)] bg-[var(--os-white)] text-[var(--os-stone-600)]'
                }`}
              >
                {done ? <Check className="h-3.5 w-3.5" aria-hidden="true" /> : idx + 1}
              </span>
              <span className={`text-xs font-bold ${current ? 'text-[var(--os-charcoal-900)]' : ''}`}>
                {step.label}
              </span>
            </div>
            <p className="mt-1.5 text-[11px] leading-snug text-[var(--os-stone-600)]">{step.subtitle}</p>
          </li>
        );
      })}
    </ol>
  );
}

export function OrderTrackingPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { wishlistIds, totalBagUnits } = useStorefrontState();

  const [order, setOrder] = useState(null);
  const [loading, setLoading] = useState(true);
  const [feedback, setFeedback] = useState({ tone: '', text: '' });

  const [cancelOpen, setCancelOpen] = useState(false);
  const [cancelReason, setCancelReason] = useState('Ordered by mistake / Size change needed');
  const [submittingCancel, setSubmittingCancel] = useState(false);

  const [returnOpen, setReturnOpen] = useState(false);
  const [returnType, setReturnType] = useState('replace');
  const [returnReason, setReturnReason] = useState('Size fit issue');
  const [returnNotes, setReturnNotes] = useState('');
  const [submittingReturn, setSubmittingReturn] = useState(false);

  const loadOrder = useCallback(async () => {
    setLoading(true);
    try {
      const data = await fetchMyOrderDetail(id);
      setOrder(data);
    } catch (err) {
      setFeedback({ tone: 'error', text: err.message || 'Unable to load order tracking details.' });
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    loadOrder();
  }, [loadOrder]);

  async function handleCancelSubmit(e) {
    e.preventDefault();
    setSubmittingCancel(true);
    setFeedback({ tone: '', text: '' });
    try {
      await requestCustomerOrderCancel({ orderId: order.id, reason: cancelReason });
      setCancelOpen(false);
      setFeedback({
        tone: 'success',
        text: 'Cancellation request submitted for Admin review.',
      });
      loadOrder();
    } catch (err) {
      setFeedback({ tone: 'error', text: err.message });
    } finally {
      setSubmittingCancel(false);
    }
  }

  async function handleReturnSubmit(e) {
    e.preventDefault();
    setSubmittingReturn(true);
    setFeedback({ tone: '', text: '' });
    try {
      await submitCustomerReturnRequest({
        orderId: order.id,
        requestType: returnType,
        reason: returnReason,
        notes: returnNotes,
      });
      setReturnOpen(false);
      setReturnNotes('');
      setFeedback({
        tone: 'success',
        text: `${returnType === 'replace' ? 'Replacement' : 'Return'} request recorded.`,
      });
      loadOrder();
    } catch (err) {
      setFeedback({ tone: 'error', text: err.message });
    } finally {
      setSubmittingReturn(false);
    }
  }

  const canRequestCancel =
    order &&
    ['pending', 'confirmed', 'packing'].includes(order.order_status) &&
    order.cancellation_status === 'none';

  const canRequestReturn = order && order.order_status === 'delivered';
  const addr = order?.shipping_address_snapshot || {};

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
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Link to="/account/orders" className="inline-flex items-center gap-1.5 text-xs font-semibold underline">
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            Back to My Orders
          </Link>
          {order && (
            <button
              type="button"
              onClick={() => downloadOrderInvoice(order)}
              className="inline-flex min-h-10 items-center gap-1.5 rounded-full border border-[var(--os-sand-200)] bg-[var(--os-white)] px-4 text-xs font-semibold uppercase tracking-wider hover:border-[var(--os-charcoal-900)]"
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              Download Invoice
            </button>
          )}
        </div>

        {feedback.text && (
          <div
            role={feedback.tone === 'error' ? 'alert' : 'status'}
            className={`rounded-2xl border px-4 py-3 text-xs font-semibold ${
              feedback.tone === 'error'
                ? 'border-[var(--os-error)] bg-[#fdf3f2] text-[var(--os-error)]'
                : 'border-[var(--os-success)] bg-[#f1f8f4] text-[var(--os-success)]'
            }`}
          >
            {feedback.text}
          </div>
        )}

        {loading ? (
          <div className="rounded-[2rem] border border-[var(--os-sand-200)] bg-[var(--os-white)] p-12 text-center text-sm text-[var(--os-stone-600)]">
            Loading tracking timeline...
          </div>
        ) : !order ? (
          <div className="rounded-[2rem] border border-[var(--os-sand-200)] bg-[var(--os-white)] p-10 text-center">
            <p className="font-display text-2xl font-semibold">Order Not Found</p>
            <Link to="/account/orders" className="mt-4 inline-block text-xs font-semibold underline">
              Return to My Orders
            </Link>
          </div>
        ) : (
          <div className="space-y-6">
            {/* Tracking Header + Timeline */}
            <section className="space-y-5 rounded-[2rem] border border-[var(--os-sand-200)] bg-[var(--os-white)] p-6 shadow-[var(--shadow-card)] sm:p-8">
              <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[var(--os-sand-200)] pb-4">
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-[0.22em] text-[var(--os-champagne-700)]">
                    Live Order Tracking
                  </p>
                  <h1 className="mt-1 font-display text-3xl font-semibold">{order.order_number}</h1>
                  <p className="mt-1 text-xs text-[var(--os-stone-600)]">
                    Placed {formatDateTime(order.placed_at)} • Payment: {order.payment_method_label} (
                    <strong className="uppercase">{order.payment_status?.replace(/_/g, ' ')}</strong>)
                  </p>
                  {order.payments?.[0]?.gateway_payment_id && (
                    <p className="mt-0.5 font-mono text-[11px] text-[var(--os-stone-600)]">
                      Razorpay Payment ID: {order.payments[0].gateway_payment_id}
                    </p>
                  )}
                </div>

                <div className="flex flex-wrap gap-2">
                  {order.payments?.[0]?.gateway === 'razorpay' &&
                    ['pending', 'failed', 'cancelled', 'unpaid'].includes(order.payment_status) && (
                      <Link
                        to={`/payment-failed/${order.id}`}
                        className="inline-flex min-h-10 items-center gap-1.5 rounded-full bg-[var(--os-charcoal-900)] px-4 text-xs font-semibold uppercase text-[var(--os-ivory-50)] hover:bg-[var(--os-charcoal-700)]"
                      >
                        Retry Payment
                      </Link>
                    )}
                  {canRequestCancel && (
                    <button
                      type="button"
                      onClick={() => setCancelOpen(true)}
                      className="inline-flex min-h-10 items-center gap-1.5 rounded-full border border-[var(--os-error)] px-4 text-xs font-semibold uppercase text-[var(--os-error)] hover:bg-[#fdf3f2]"
                    >
                      <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
                      Cancel Order
                    </button>
                  )}
                  {canRequestReturn && (
                    <button
                      type="button"
                      onClick={() => setReturnOpen(true)}
                      className="inline-flex min-h-10 items-center gap-1.5 rounded-full border border-[var(--os-charcoal-900)] px-4 text-xs font-semibold uppercase hover:bg-[var(--os-beige-100)]"
                    >
                      <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                      Return / Replace
                    </button>
                  )}
                </div>
              </div>

              {order.cancellation_status === 'requested' && (
                <div className="rounded-2xl border border-[var(--os-champagne-500)] bg-[var(--os-beige-100)] p-3.5 text-xs font-semibold">
                  Cancellation Request Pending Admin Review — Reason: “{order.cancel_reason}”
                </div>
              )}

              <OrderTrackingTimeline orderStatus={order.order_status} />
            </section>

            {/* Cancel Modal */}
            {cancelOpen && (
              <form
                onSubmit={handleCancelSubmit}
                className="space-y-4 rounded-[1.5rem] border border-[var(--os-error)] bg-[var(--os-white)] p-6 shadow-[var(--shadow-card)]"
              >
                <h2 className="font-display text-2xl font-semibold">Request Order Cancellation</h2>
                <div>
                  <label htmlFor="cancel-reason" className="block text-xs font-semibold uppercase">Reason</label>
                  <select
                    id="cancel-reason"
                    value={cancelReason}
                    onChange={(e) => setCancelReason(e.target.value)}
                    className="mt-1 min-h-10 w-full rounded-xl border border-[var(--os-sand-200)] bg-[var(--os-ivory-50)] px-3 text-sm"
                  >
                    <option value="Ordered by mistake / Size change needed">Ordered by mistake / Size change needed</option>
                    <option value="Expected delivery date is too late">Expected delivery date is too late</option>
                    <option value="Want to change delivery address or payment mode">Want to change delivery address or payment mode</option>
                    <option value="Found another garment preference">Found another garment preference</option>
                  </select>
                </div>
                <div className="flex gap-2">
                  <button
                    type="submit"
                    disabled={submittingCancel}
                    className="min-h-10 rounded-full bg-[var(--os-error)] px-5 text-xs font-semibold uppercase text-[var(--os-white)]"
                  >
                    {submittingCancel ? 'Submitting...' : 'Submit Cancellation'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setCancelOpen(false)}
                    className="min-h-10 rounded-full border border-[var(--os-sand-200)] px-5 text-xs font-semibold uppercase"
                  >
                    Keep Order
                  </button>
                </div>
              </form>
            )}

            {/* Return / Replace Modal */}
            {returnOpen && (
              <form
                onSubmit={handleReturnSubmit}
                className="space-y-4 rounded-[1.5rem] border border-[var(--os-charcoal-900)] bg-[var(--os-white)] p-6 shadow-[var(--shadow-card)]"
              >
                <h2 className="font-display text-2xl font-semibold">Request Return or Replacement</h2>
                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label htmlFor="return-type" className="block text-xs font-semibold uppercase">Request Type</label>
                    <select
                      id="return-type"
                      value={returnType}
                      onChange={(e) => setReturnType(e.target.value)}
                      className="mt-1 min-h-10 w-full rounded-xl border border-[var(--os-sand-200)] bg-[var(--os-ivory-50)] px-3 text-sm"
                    >
                      <option value="replace">Size / Product Replacement</option>
                      <option value="return">Return for Refund</option>
                    </select>
                  </div>
                  <div>
                    <label htmlFor="return-reason" className="block text-xs font-semibold uppercase">Reason</label>
                    <select
                      id="return-reason"
                      value={returnReason}
                      onChange={(e) => setReturnReason(e.target.value)}
                      className="mt-1 min-h-10 w-full rounded-xl border border-[var(--os-sand-200)] bg-[var(--os-ivory-50)] px-3 text-sm"
                    >
                      <option value="Size fit issue">Size fit issue</option>
                      <option value="Received damaged or defective item">Received damaged or defective item</option>
                      <option value="Wrong colour or item delivered">Wrong colour or item delivered</option>
                      <option value="Quality did not meet expectations">Quality did not meet expectations</option>
                    </select>
                  </div>
                </div>
                <div>
                  <label htmlFor="return-notes" className="block text-xs font-semibold uppercase">Additional Notes</label>
                  <textarea
                    id="return-notes"
                    rows={2}
                    value={returnNotes}
                    onChange={(e) => setReturnNotes(e.target.value)}
                    placeholder="Mention requested replacement size or issue details..."
                    className="mt-1 w-full rounded-xl border border-[var(--os-sand-200)] bg-[var(--os-ivory-50)] p-3 text-sm"
                  />
                </div>
                <div className="flex gap-2">
                  <button
                    type="submit"
                    disabled={submittingReturn}
                    className="min-h-10 rounded-full bg-[var(--os-charcoal-900)] px-5 text-xs font-semibold uppercase text-[var(--os-ivory-50)]"
                  >
                    {submittingReturn ? 'Submitting...' : 'Submit Request'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setReturnOpen(false)}
                    className="min-h-10 rounded-full border border-[var(--os-sand-200)] px-5 text-xs font-semibold uppercase"
                  >
                    Cancel
                  </button>
                </div>
              </form>
            )}

            <div className="grid gap-6 lg:grid-cols-3">
              <div className="space-y-6 lg:col-span-2">
                <section className="rounded-[1.5rem] border border-[var(--os-sand-200)] bg-[var(--os-white)] p-6 shadow-[var(--shadow-card)]">
                  <h2 className="font-display text-2xl font-semibold">Items in This Order</h2>
                  <ul className="mt-4 divide-y divide-[var(--os-sand-200)]">
                    {(order.items || []).map((item) => (
                      <li key={item.id} className="flex items-center justify-between gap-4 py-3 text-sm">
                        <div className="flex items-center gap-3">
                          {item.image_url_snapshot && (
                            <img
                              src={item.image_url_snapshot}
                              alt={item.product_title_snapshot}
                              className="h-16 w-14 rounded-xl border border-[var(--os-sand-200)] object-cover object-top"
                            />
                          )}
                          <div>
                            <p className="font-semibold">{item.product_title_snapshot}</p>
                            <p className="text-xs text-[var(--os-stone-600)]">
                              {item.variant_snapshot} • Qty: {item.quantity} • SKU: {item.sku_snapshot}
                            </p>
                          </div>
                        </div>
                        <span className="font-bold">{formatInr(item.line_total)}</span>
                      </li>
                    ))}
                  </ul>
                </section>

                <section className="rounded-[1.5rem] border border-[var(--os-sand-200)] bg-[var(--os-white)] p-6 shadow-[var(--shadow-card)]">
                  <div className="flex items-center gap-2">
                    <Truck className="h-4 w-4 text-[var(--os-champagne-700)]" aria-hidden="true" />
                    <h2 className="font-display text-2xl font-semibold">Tracking Activity Log</h2>
                  </div>
                  <ul className="mt-4 space-y-2.5 text-xs">
                    {[...(order.status_history || [])]
                      .sort((a, b) => new Date(b.created_at) - new Date(a.created_at))
                      .map((h) => (
                        <li key={h.id} className="rounded-xl border border-[var(--os-sand-200)] bg-[var(--os-ivory-50)] p-3">
                          <div className="flex flex-wrap items-center justify-between gap-2 font-semibold">
                            <span className="uppercase">{h.new_status?.replace(/_/g, ' ')}</span>
                            <span className="text-[var(--os-stone-600)]">{formatDateTime(h.created_at)}</span>
                          </div>
                          {h.note && <p className="mt-1 text-[var(--os-stone-600)]">{h.note}</p>}
                        </li>
                      ))}
                  </ul>
                </section>
              </div>

              <aside className="space-y-6">
                <section className="rounded-[1.5rem] border border-[var(--os-sand-200)] bg-[var(--os-white)] p-6 shadow-[var(--shadow-card)] text-xs">
                  <div className="flex items-center gap-2 font-bold uppercase tracking-wider text-[var(--os-champagne-700)]">
                    <MapPin className="h-4 w-4" aria-hidden="true" />
                    Shipping Snapshot
                  </div>
                  <p className="mt-2 text-sm font-semibold">{addr.recipient_name || order.customer_name_snapshot}</p>
                  <p className="mt-1 text-[var(--os-stone-600)]">{addr.line1}</p>
                  {addr.line2 && <p className="text-[var(--os-stone-600)]">{addr.line2}</p>}
                  <p className="text-[var(--os-stone-600)]">
                    {addr.city}, {addr.state} – {addr.pin_code}
                  </p>
                  <p className="mt-1 font-semibold">Phone: {addr.phone || order.customer_phone_snapshot}</p>
                </section>

                <section className="rounded-[1.5rem] border border-[var(--os-sand-200)] bg-[var(--os-white)] p-6 shadow-[var(--shadow-card)] text-sm">
                  <h2 className="border-b border-[var(--os-sand-200)] pb-2 font-display text-xl font-semibold">
                    Payment Summary
                  </h2>
                  <dl className="mt-3 space-y-2 text-xs">
                    <div className="flex justify-between">
                      <dt className="text-[var(--os-stone-600)]">Subtotal</dt>
                      <dd>{formatInr(order.subtotal_amount)}</dd>
                    </div>
                    <div className="flex justify-between text-[var(--os-success)]">
                      <dt>Discount</dt>
                      <dd>−{formatInr(order.discount_amount || 0)}</dd>
                    </div>
                    <div className="flex justify-between">
                      <dt className="text-[var(--os-stone-600)]">Delivery</dt>
                      <dd>{Number(order.shipping_amount || 0) === 0 ? 'FREE' : formatInr(order.shipping_amount)}</dd>
                    </div>
                    <div className="flex justify-between border-t border-[var(--os-sand-200)] pt-2 text-base font-bold">
                      <dt>Total</dt>
                      <dd>{formatInr(order.total_amount)}</dd>
                    </div>
                  </dl>
                </section>
              </aside>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
