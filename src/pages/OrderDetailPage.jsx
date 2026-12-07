import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext';
import { LoadingState } from '../components/ui/LoadingState';
import { StatusAlert } from '../components/ui/StatusAlert';
import { formatDateTime, formatInr } from '../lib/format';
import {
  fetchOrderById,
  fetchOrderCheckoutExtras,
  initiateRazorpayRefundAdmin,
  resolveOrderCancellationAdmin,
  updateOrderAdmin,
  updateReturnRequestAdmin,
} from '../services/businessService';

export function OrderDetailPage() {
  const { id } = useParams();
  const { adminProfile, hasPermission } = useAuth();
  const canWrite = hasPermission('orders.write');
  const isSuperAdmin = adminProfile?.role_code === 'super_admin';

  const [order, setOrder] = useState(null);
  const [payments, setPayments] = useState([]);
  const [refunds, setRefunds] = useState([]);
  const [returnRequests, setReturnRequests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [orderStatus, setOrderStatus] = useState('pending');
  const [paymentStatus, setPaymentStatus] = useState('unpaid');
  const [adminNotes, setAdminNotes] = useState('');
  const [historyNote, setHistoryNote] = useState('');
  const [refundMode, setRefundMode] = useState('full');
  const [refundAmount, setRefundAmount] = useState('');
  const [refundReason, setRefundReason] = useState('Customer return / refund approved');
  const [refundSubmitting, setRefundSubmitting] = useState(false);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState({ tone: 'info', message: '' });

  const loadOrder = useCallback(async () => {
    setLoading(true);
    try {
      const data = await fetchOrderById(id);
      setOrder(data);
      setOrderStatus(data.order_status);
      setPaymentStatus(data.payment_status);
      setAdminNotes(data.admin_notes || '');
      try {
        const extras = await fetchOrderCheckoutExtras(id);
        setPayments(extras.payments || []);
        setRefunds(extras.refunds || []);
        setReturnRequests(extras.returnRequests || []);
      } catch {
        // Tables optional before migration is executed
      }
    } catch (err) {
      setFeedback({ tone: 'error', message: err.message || 'Order not found.' });
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    loadOrder();
  }, [loadOrder]);

  async function handleSave(e) {
    e.preventDefault();
    setSaving(true);
    try {
      if (orderStatus === 'cancelled' && order.order_status !== 'cancelled') {
        await resolveOrderCancellationAdmin({
          order,
          decision: 'approve',
          adminNotes,
          actorId: adminProfile?.id,
        });
      } else {
        await updateOrderAdmin({
          orderId: order.id,
          previousStatus: order.order_status,
          orderStatus,
          paymentStatus: isSuperAdmin ? paymentStatus : order.payment_status,
          adminNotes,
          note: historyNote,
          actorId: adminProfile?.id,
        });
      }
      setHistoryNote('');
      setFeedback({ tone: 'success', message: 'Order updated and status history recorded.' });
      loadOrder();
    } catch (err) {
      setFeedback({ tone: 'error', message: err.message });
    } finally {
      setSaving(false);
    }
  }

  async function handleCancellationDecision(decision) {
    setSaving(true);
    try {
      await resolveOrderCancellationAdmin({
        order,
        decision,
        adminNotes,
        actorId: adminProfile?.id,
      });
      setFeedback({
        tone: 'success',
        message:
          decision === 'approve'
            ? 'Cancellation approved and inventory restocked where deducted.'
            : 'Cancellation request rejected.',
      });
      loadOrder();
    } catch (err) {
      setFeedback({ tone: 'error', message: err.message });
    } finally {
      setSaving(false);
    }
  }

  async function handleUpdateReturnStatus(reqRow, nextStatus) {
    setSaving(true);
    try {
      await updateReturnRequestAdmin({
        returnRequestId: reqRow.id,
        orderId: order.id,
        previousOrderStatus: order.order_status,
        paymentStatus: order.payment_status,
        status: nextStatus,
        adminNotes,
        actorId: adminProfile?.id,
      });
      setFeedback({ tone: 'success', message: `Return request updated to "${nextStatus}".` });
      loadOrder();
    } catch (err) {
      setFeedback({ tone: 'error', message: err.message });
    } finally {
      setSaving(false);
    }
  }

  async function handleIssueRefund(e) {
    e.preventDefault();
    if (!isSuperAdmin || refundSubmitting || !order) return;
    const primaryRazorpayPayment = payments.find(
      (p) => p.gateway === 'razorpay' && p.gateway_payment_id,
    );
    const remaining = primaryRazorpayPayment
      ? Math.max(
          0,
          Number(primaryRazorpayPayment.amount || 0) -
            Number(primaryRazorpayPayment.refunded_amount || 0),
        )
      : 0;
    if (remaining <= 0) {
      setFeedback({ tone: 'error', message: 'No refundable balance remains for this payment.' });
      return;
    }

    const parsedAmount = refundMode === 'partial' ? Number(refundAmount) : remaining;
    if (!Number.isFinite(parsedAmount) || parsedAmount <= 0 || parsedAmount > remaining) {
      setFeedback({
        tone: 'error',
        message: `Enter a valid refund amount between ₹1 and ${formatInr(remaining)}.`,
      });
      return;
    }

    setRefundSubmitting(true);
    try {
      await initiateRazorpayRefundAdmin({
        orderId: order.id,
        amount: refundMode === 'partial' ? parsedAmount : null,
        reason: refundReason,
      });
      setRefundAmount('');
      setFeedback({
        tone: 'success',
        message: `Razorpay ${refundMode} refund (${formatInr(parsedAmount)}) initiated successfully.`,
      });
      await loadOrder();
    } catch (err) {
      setFeedback({ tone: 'error', message: err.message || 'Unable to process refund.' });
    } finally {
      setRefundSubmitting(false);
    }
  }

  if (loading) return <LoadingState label="Loading order details..." />;
  if (!order) return <StatusAlert tone="error" message={feedback.message || 'Order not found.'} />;

  const addr = order.shipping_address_snapshot || {};

  return (
    <div className="space-y-8">
      <div>
        <Link to="/admin/orders" className="text-xs font-semibold underline">
          ← Back to Orders
        </Link>
        <h1 className="mt-2 font-display text-3xl font-semibold">Order {order.order_number}</h1>
      </div>

      <StatusAlert
        tone={feedback.tone}
        message={feedback.message}
        onDismiss={() => setFeedback({ tone: 'info', message: '' })}
      />

      {order.cancellation_status === 'requested' && (
        <section className="rounded-[var(--radius-card)] border border-[var(--os-error)] bg-[#fdf3f2] p-5">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-[var(--os-error)]">
                Customer Cancellation Requested
              </p>
              <p className="mt-1 text-sm font-semibold text-[var(--os-charcoal-900)]">
                Reason: “{order.cancel_reason || 'Requested by customer'}”
              </p>
            </div>
            {canWrite && (
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => handleCancellationDecision('approve')}
                  className="min-h-9 rounded-full bg-[var(--os-error)] px-4 text-xs font-semibold uppercase text-[var(--os-white)] disabled:opacity-50"
                >
                  Approve Cancel & Restock
                </button>
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => handleCancellationDecision('reject')}
                  className="min-h-9 rounded-full border border-[var(--os-charcoal-900)] bg-[var(--os-white)] px-4 text-xs font-semibold uppercase disabled:opacity-50"
                >
                  Reject Cancellation
                </button>
              </div>
            )}
          </div>
        </section>
      )}

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          {payments.length > 0 && (
            <section className="rounded-[var(--radius-card)] border border-[var(--os-sand-200)] bg-[var(--os-white)] p-6 shadow-[var(--shadow-card)]">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="font-display text-2xl font-semibold">Payment Gateway & Refund Details</h2>
                {!isSuperAdmin && (
                  <span className="rounded-full bg-[var(--os-ivory-50)] px-3 py-1 text-[11px] font-semibold text-[var(--os-stone-600)]">
                    Read-Only (Refunds restricted to Super Admin)
                  </span>
                )}
              </div>
              <div className="mt-4 space-y-3 text-xs">
                {payments.map((pay) => {
                  const refundedTotal = Number(pay.refunded_amount || 0);
                  const remainingRefundable = Math.max(0, Number(pay.amount || 0) - refundedTotal);
                  const canRefundThis =
                    isSuperAdmin &&
                    pay.gateway === 'razorpay' &&
                    Boolean(pay.gateway_payment_id) &&
                    ['paid', 'partially_refunded'].includes(pay.status) &&
                    remainingRefundable > 0;

                  return (
                    <div
                      key={pay.id}
                      className="space-y-2.5 rounded-xl border border-[var(--os-sand-200)] bg-[var(--os-ivory-50)] p-4"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-bold uppercase text-[var(--os-charcoal-900)]">
                          {pay.gateway} • {pay.method?.replace(/_/g, ' ')}
                        </span>
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-bold">{formatInr(pay.amount)}</span>
                          <span className="rounded-full border border-[var(--os-sand-200)] bg-[var(--os-white)] px-2.5 py-0.5 font-bold uppercase">
                            {pay.status?.replace(/_/g, ' ')}
                            {pay.gateway_signature_verified ? ' • Signature Verified' : ''}
                          </span>
                        </div>
                      </div>

                      <div className="grid gap-1.5 text-[11px] text-[var(--os-stone-600)] sm:grid-cols-2">
                        <p className="font-mono">
                          Razorpay Order ID:{' '}
                          <strong className="text-[var(--os-charcoal-900)]">
                            {pay.gateway_order_id || '—'}
                          </strong>
                        </p>
                        <p className="font-mono">
                          Razorpay Payment ID:{' '}
                          <strong className="text-[var(--os-charcoal-900)]">
                            {pay.gateway_payment_id || '—'}
                          </strong>
                        </p>
                        <p>
                          Payment Date:{' '}
                          <strong className="text-[var(--os-charcoal-900)]">
                            {formatDateTime(pay.verified_at || pay.updated_at || pay.created_at)}
                          </strong>
                        </p>
                        <p>
                          Refunded Amount:{' '}
                          <strong className="text-[var(--os-charcoal-900)]">
                            {formatInr(refundedTotal)}
                          </strong>
                        </p>
                      </div>

                      {pay.failure_reason && (
                        <p className="rounded-lg bg-[#fdf3f2] px-3 py-1.5 text-[11px] font-medium text-[var(--os-error)]">
                          Gateway Note: {pay.failure_reason}
                        </p>
                      )}

                      {canRefundThis && (
                        <form
                          onSubmit={handleIssueRefund}
                          className="mt-2 space-y-2.5 border-t border-[var(--os-sand-200)] pt-3"
                        >
                          <p className="font-bold uppercase tracking-wider text-[var(--os-champagne-700)]">
                            Issue Razorpay Refund (Max {formatInr(remainingRefundable)})
                          </p>
                          <div className="flex flex-wrap gap-3">
                            <label className="flex items-center gap-1.5 font-semibold">
                              <input
                                type="radio"
                                name="refundMode"
                                checked={refundMode === 'full'}
                                onChange={() => setRefundMode('full')}
                              />
                              Full Remaining ({formatInr(remainingRefundable)})
                            </label>
                            <label className="flex items-center gap-1.5 font-semibold">
                              <input
                                type="radio"
                                name="refundMode"
                                checked={refundMode === 'partial'}
                                onChange={() => setRefundMode('partial')}
                              />
                              Partial Refund
                            </label>
                          </div>
                          <div className="grid gap-2 sm:grid-cols-3">
                            {refundMode === 'partial' && (
                              <input
                                type="number"
                                step="0.01"
                                min="1"
                                max={remainingRefundable}
                                value={refundAmount}
                                onChange={(e) => setRefundAmount(e.target.value)}
                                placeholder={`Amount <= ${remainingRefundable}`}
                                className="min-h-9 rounded-[var(--radius-control)] border border-[var(--os-sand-200)] bg-[var(--os-white)] px-3 text-xs"
                              />
                            )}
                            <input
                              type="text"
                              value={refundReason}
                              onChange={(e) => setRefundReason(e.target.value)}
                              placeholder="Reason recorded on Razorpay & audit log"
                              className={`min-h-9 rounded-[var(--radius-control)] border border-[var(--os-sand-200)] bg-[var(--os-white)] px-3 text-xs ${
                                refundMode === 'partial' ? 'sm:col-span-2' : 'sm:col-span-3'
                              }`}
                            />
                          </div>
                          <button
                            type="submit"
                            disabled={refundSubmitting}
                            className="inline-flex min-h-9 items-center rounded-full bg-[var(--os-charcoal-900)] px-4 text-xs font-semibold uppercase tracking-wider text-[var(--os-ivory-50)] hover:bg-[var(--os-charcoal-700)] disabled:opacity-50"
                          >
                            {refundSubmitting ? 'Processing Refund...' : 'Initiate Razorpay Refund'}
                          </button>
                        </form>
                      )}
                    </div>
                  );
                })}
              </div>

              {refunds.length > 0 && (
                <div className="mt-4 border-t border-[var(--os-sand-200)] pt-4">
                  <p className="text-xs font-bold uppercase tracking-wider text-[var(--os-champagne-700)]">
                    Refund Transactions ({refunds.length})
                  </p>
                  <div className="mt-2 space-y-2 text-xs">
                    {refunds.map((refRow) => (
                      <div
                        key={refRow.id}
                        className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--os-sand-200)] bg-[var(--os-white)] px-3.5 py-2"
                      >
                        <div>
                          <span className="font-mono font-semibold">
                            {refRow.gateway_refund_id || 'Pending ID'}
                          </span>
                          <span className="ml-2 uppercase text-[var(--os-stone-600)]">
                            ({refRow.refund_type})
                          </span>
                          {refRow.reason && (
                            <p className="text-[11px] text-[var(--os-stone-600)]">{refRow.reason}</p>
                          )}
                        </div>
                        <div className="text-right">
                          <span className="font-bold">{formatInr(refRow.amount)}</span>
                          <span className="ml-2 rounded-full bg-[var(--os-ivory-50)] px-2 py-0.5 text-[10px] font-bold uppercase">
                            {refRow.status}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </section>
          )}

          {returnRequests.length > 0 && (
            <section className="rounded-[var(--radius-card)] border border-[var(--os-sand-200)] bg-[var(--os-white)] p-6 shadow-[var(--shadow-card)]">
              <h2 className="font-display text-2xl font-semibold">Return & Replacement Requests</h2>
              <div className="mt-3 space-y-3 text-xs">
                {returnRequests.map((reqRow) => (
                  <div
                    key={reqRow.id}
                    className="rounded-xl border border-[var(--os-sand-200)] bg-[var(--os-ivory-50)] p-4"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-bold uppercase">
                        {reqRow.request_type} Request • Status: {reqRow.status.replace(/_/g, ' ')}
                      </span>
                      <span className="text-[var(--os-stone-600)]">{formatDateTime(reqRow.created_at)}</span>
                    </div>
                    <p className="mt-1 font-semibold">Reason: {reqRow.reason}</p>
                    {reqRow.notes && <p className="mt-0.5 text-[var(--os-stone-600)]">{reqRow.notes}</p>}
                    {canWrite && (
                      <div className="mt-3 flex flex-wrap gap-2">
                        {['approved', 'pickup_scheduled', 'completed', 'rejected'].map((st) => (
                          <button
                            key={st}
                            type="button"
                            disabled={saving || reqRow.status === st}
                            onClick={() => handleUpdateReturnStatus(reqRow, st)}
                            className="rounded-full border border-[var(--os-sand-200)] bg-[var(--os-white)] px-3 py-1 font-semibold uppercase hover:border-[var(--os-charcoal-900)] disabled:opacity-40"
                          >
                            {st.replace(/_/g, ' ')}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </section>
          )}
          <section className="rounded-[var(--radius-card)] border border-[var(--os-sand-200)] bg-[var(--os-white)] p-6 shadow-[var(--shadow-card)]">
            <h2 className="font-display text-2xl font-semibold">Historical Line Item Snapshots</h2>
            <div className="mt-4 divide-y divide-[var(--os-sand-200)] text-sm">
              {(order.order_items || []).map((item) => (
                <div key={item.id} className="flex items-center justify-between py-3">
                  <div>
                    <p className="font-semibold">{item.product_title_snapshot}</p>
                    <p className="text-xs text-[var(--os-stone-600)]">
                      SKU: {item.sku_snapshot} • {item.variant_snapshot} × {item.quantity}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="font-semibold">{formatInr(item.line_total)}</p>
                    <p className="text-xs text-[var(--os-stone-600)]">
                      Unit: {formatInr(item.unit_price)}
                    </p>
                  </div>
                </div>
              ))}
            </div>
            <dl className="mt-4 space-y-1.5 border-t border-[var(--os-sand-200)] pt-4 text-sm">
              <div className="flex justify-between">
                <dt>Subtotal</dt>
                <dd>{formatInr(order.subtotal_amount)}</dd>
              </div>
              <div className="flex justify-between">
                <dt>Discount {order.coupon_code_snapshot ? `(${order.coupon_code_snapshot})` : ''}</dt>
                <dd>-{formatInr(order.discount_amount)}</dd>
              </div>
              <div className="flex justify-between">
                <dt>Shipping</dt>
                <dd>{formatInr(order.shipping_amount)}</dd>
              </div>
              <div className="flex justify-between">
                <dt>Tax</dt>
                <dd>{formatInr(order.tax_amount)}</dd>
              </div>
              <div className="flex justify-between border-t border-[var(--os-sand-200)] pt-2 font-semibold">
                <dt>Grand Total</dt>
                <dd>{formatInr(order.total_amount)}</dd>
              </div>
            </dl>
          </section>

          {canWrite && (
            <form
              onSubmit={handleSave}
              className="space-y-4 rounded-[var(--radius-card)] border border-[var(--os-sand-200)] bg-[var(--os-white)] p-6 shadow-[var(--shadow-card)]"
            >
              <h2 className="font-display text-2xl font-semibold">
                Update Order & Payment Status (Kept Separate)
              </h2>
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-semibold uppercase">Order Status</label>
                  <select
                    value={orderStatus}
                    onChange={(e) => setOrderStatus(e.target.value)}
                    className="mt-1 min-h-10 w-full rounded-[var(--radius-control)] border border-[var(--os-sand-200)] px-3 text-sm"
                  >
                    {[
                      'pending',
                      'confirmed',
                      'packing',
                      'dispatched',
                      'out_for_delivery',
                      'delivered',
                      'cancelled',
                      'return_requested',
                      'returned',
                    ].map((s) => (
                      <option key={s} value={s}>
                        {s.replace(/_/g, ' ')}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold uppercase">Payment Status</label>
                  {isSuperAdmin ? (
                    <select
                      aria-label="Payment Status"
                      value={paymentStatus}
                      onChange={(e) => setPaymentStatus(e.target.value)}
                      className="mt-1 min-h-10 w-full rounded-[var(--radius-control)] border border-[var(--os-sand-200)] px-3 text-sm"
                    >
                      {[
                        'unpaid',
                        'pending',
                        'processing',
                        'authorized',
                        'paid',
                        'failed',
                        'cancelled',
                        'partially_refunded',
                        'refunded',
                      ].map((s) => (
                        <option key={s} value={s}>
                          {s.replace(/_/g, ' ')}
                        </option>
                      ))}
                    </select>
                  ) : (
                    <div className="mt-1 rounded-[var(--radius-control)] border border-[var(--os-sand-200)] bg-[var(--os-ivory-50)] px-3 py-2 text-sm">
                      <span className="font-semibold uppercase">
                        {order.payment_status?.replace(/_/g, ' ')}
                      </span>
                      <p className="mt-0.5 text-[11px] text-[var(--os-stone-600)]">
                        Read-only for staff. Only Super Admin or Razorpay webhooks may update payment status.
                      </p>
                    </div>
                  )}
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold uppercase">Status History Note</label>
                <input
                  value={historyNote}
                  onChange={(e) => setHistoryNote(e.target.value)}
                  placeholder="Optional note recorded in order_status_history"
                  className="mt-1 min-h-10 w-full rounded-[var(--radius-control)] border border-[var(--os-sand-200)] px-3 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold uppercase">Admin Internal Notes</label>
                <textarea
                  rows={2}
                  value={adminNotes}
                  onChange={(e) => setAdminNotes(e.target.value)}
                  className="mt-1 w-full rounded-[var(--radius-control)] border border-[var(--os-sand-200)] px-3 py-2 text-sm"
                />
              </div>
              <button
                type="submit"
                disabled={saving}
                className="min-h-10 rounded-full bg-[var(--os-charcoal-900)] px-6 text-xs font-semibold text-[var(--os-ivory-50)]"
              >
                {saving ? 'Saving...' : 'Save Order Update'}
              </button>
            </form>
          )}
        </div>

        <div className="space-y-6">
          <section className="rounded-[var(--radius-card)] border border-[var(--os-sand-200)] bg-[var(--os-white)] p-6 shadow-[var(--shadow-card)]">
            <h2 className="font-display text-xl font-semibold">Shipping Snapshot</h2>
            <p className="mt-3 text-sm font-semibold">{order.customer_name_snapshot}</p>
            <p className="text-xs text-[var(--os-stone-600)]">{order.customer_email_snapshot}</p>
            <p className="text-xs text-[var(--os-stone-600)]">{order.customer_phone_snapshot}</p>
            <p className="mt-3 text-xs leading-relaxed">
              {addr.line1 || '—'}, {addr.city || ''}, {addr.state || ''} {addr.pin_code || ''}
            </p>
            <div className="mt-4 border-t border-[var(--os-sand-200)] pt-3 text-xs">
              <strong>Invoice:</strong>{' '}
              {order.invoices?.[0]?.invoice_number || 'No invoice prepared yet'}
            </div>
          </section>

          <section className="rounded-[var(--radius-card)] border border-[var(--os-sand-200)] bg-[var(--os-white)] p-6 shadow-[var(--shadow-card)]">
            <h2 className="font-display text-xl font-semibold">Status History</h2>
            <ul className="mt-3 space-y-3 text-xs">
              {(order.order_status_history || []).map((h) => (
                <li key={h.id} className="border-l-2 border-[var(--os-champagne-500)] pl-3">
                  <p className="font-semibold">
                    {h.previous_status ? `${h.previous_status} → ${h.new_status}` : h.new_status}
                  </p>
                  {h.note && <p className="text-[var(--os-stone-600)]">{h.note}</p>}
                  <p className="text-[11px] text-[var(--os-stone-600)]">
                    {formatDateTime(h.created_at)} • {h.actor?.email || 'System'}
                  </p>
                </li>
              ))}
            </ul>
          </section>
        </div>
      </div>
    </div>
  );
}
