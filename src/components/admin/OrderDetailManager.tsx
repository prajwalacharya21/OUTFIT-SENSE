'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import type { FulfillmentStatus } from '@/generated/prisma/client';
import { formatInrFromPaise } from '@/lib/format';
import { ALLOWED_FULFILLMENT_TRANSITIONS } from '@/server/domain/orders';
import { StatusMessage } from './StatusMessage';

interface OrderDetailProps {
  order: {
    id: string;
    orderNumber: string;
    customerName: string;
    customerEmail: string;
    customerPhone: string;
    paymentMethod: string;
    paymentStatus: string;
    fulfillmentStatus: FulfillmentStatus;
    subtotalPaise: number;
    discountPaise: number;
    shippingPaise: number;
    taxPaise: number;
    totalPaise: number;
    courierName: string | null;
    trackingNumber: string | null;
    giftWrapSelected: boolean;
    giftMessage: string | null;
    placedAt: string;
    shippingAddressSnapshot: Record<string, unknown>;
    items: Array<{
      id: string;
      productNameSnapshot: string;
      skuSnapshot: string;
      sizeSnapshot: string;
      colourSnapshot: string;
      quantity: number;
      lineTotalPaise: number;
    }>;
    statusHistory: Array<{
      id: string;
      fromStatus: string | null;
      toStatus: string;
      note: string | null;
      createdAt: string;
      actor: { email: string; role: string } | null;
    }>;
  };
  canFulfill: boolean;
  canCancel: boolean;
}

export function OrderDetailManager({ order, canFulfill, canCancel }: OrderDetailProps) {
  const router = useRouter();
  const allowedNext = ALLOWED_FULFILLMENT_TRANSITIONS[order.fulfillmentStatus].filter(
    (s) => s !== 'CANCELLED' || canCancel,
  );
  const statusOptions: FulfillmentStatus[] = [order.fulfillmentStatus, ...allowedNext];

  const [nextStatus, setNextStatus] = useState<FulfillmentStatus>(order.fulfillmentStatus);
  const [courierName, setCourierName] = useState(order.courierName ?? '');
  const [trackingNumber, setTrackingNumber] = useState(order.trackingNumber ?? '');
  const [note, setNote] = useState('');
  const [releaseStockOnCancel, setReleaseStockOnCancel] = useState(true);
  const [confirmCancel, setConfirmCancel] = useState(false);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{ tone: 'error' | 'success'; text: string } | null>(
    null,
  );

  async function submitUpdate() {
    setFeedback(null);
    setSaving(true);
    try {
      const res = await fetch(`/api/admin/orders/${order.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fulfillmentStatus: nextStatus,
          courierName: courierName.trim(),
          trackingNumber: trackingNumber.trim(),
          note: note.trim(),
          releaseStockOnCancel,
        }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setFeedback({ tone: 'error', text: data.error ?? 'Failed to update order.' });
        return;
      }
      setFeedback({ tone: 'success', text: 'Order updated and logged in status history.' });
      setConfirmCancel(false);
      setNote('');
      router.refresh();
    } catch {
      setFeedback({ tone: 'error', text: 'Network error while updating order.' });
    } finally {
      setSaving(false);
    }
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (nextStatus === 'CANCELLED' && order.fulfillmentStatus !== 'CANCELLED' && !confirmCancel) {
      setConfirmCancel(true);
      return;
    }
    void submitUpdate();
  }

  const addr = order.shippingAddressSnapshot;

  return (
    <div className="space-y-8">
      <div>
        <Link href="/admin/orders" className="text-xs font-semibold underline">
          ← Back to Orders
        </Link>
        <div className="mt-2 flex flex-wrap items-center justify-between gap-4">
          <h1 className="font-display text-3xl font-semibold">Order {order.orderNumber}</h1>
          <div className="flex gap-2 text-xs font-semibold">
            <span className="rounded-full border border-[var(--os-sand-200)] bg-[var(--os-white)] px-3 py-1">
              Payment: {order.paymentMethod} ({order.paymentStatus})
            </span>
            <span className="rounded-full bg-[var(--os-charcoal-900)] px-3 py-1 text-[var(--os-ivory-50)]">
              Fulfilment: {order.fulfillmentStatus}
            </span>
          </div>
        </div>
      </div>

      {feedback && <StatusMessage tone={feedback.tone} message={feedback.text} />}

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <section className="rounded-[var(--radius-card)] border border-[var(--os-sand-200)] bg-[var(--os-white)] p-6 shadow-[var(--shadow-card)]">
            <h2 className="font-display text-2xl font-semibold">Line Items</h2>
            <div className="mt-4 divide-y divide-[var(--os-sand-200)] text-sm">
              {order.items.map((item) => (
                <div key={item.id} className="flex items-center justify-between py-3">
                  <div>
                    <p className="font-semibold">{item.productNameSnapshot}</p>
                    <p className="text-xs text-[var(--os-stone-600)]">
                      SKU: {item.skuSnapshot} • Size {item.sizeSnapshot} • {item.colourSnapshot} ×{' '}
                      {item.quantity}
                    </p>
                  </div>
                  <p className="font-semibold">{formatInrFromPaise(item.lineTotalPaise)}</p>
                </div>
              ))}
            </div>
            <dl className="mt-4 space-y-1.5 border-t border-[var(--os-sand-200)] pt-4 text-sm">
              <div className="flex justify-between">
                <dt className="text-[var(--os-stone-600)]">Subtotal</dt>
                <dd>{formatInrFromPaise(order.subtotalPaise)}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-[var(--os-stone-600)]">Discount</dt>
                <dd>-{formatInrFromPaise(order.discountPaise)}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-[var(--os-stone-600)]">Shipping</dt>
                <dd>{formatInrFromPaise(order.shippingPaise)}</dd>
              </div>
              <div className="flex justify-between border-t border-[var(--os-sand-200)] pt-2 font-semibold">
                <dt>Total</dt>
                <dd>{formatInrFromPaise(order.totalPaise)}</dd>
              </div>
            </dl>
          </section>

          {canFulfill && (
            <form
              onSubmit={handleSubmit}
              className="space-y-4 rounded-[var(--radius-card)] border border-[var(--os-sand-200)] bg-[var(--os-white)] p-6 shadow-[var(--shadow-card)]"
            >
              <h2 className="font-display text-2xl font-semibold">Update Fulfilment & Tracking</h2>
              <div className="grid gap-4 sm:grid-cols-3">
                <div>
                  <label htmlFor="ord-status" className="block text-xs font-semibold uppercase">
                    Fulfilment Status
                  </label>
                  <select
                    id="ord-status"
                    value={nextStatus}
                    onChange={(e) => {
                      setNextStatus(e.target.value as FulfillmentStatus);
                      setConfirmCancel(false);
                    }}
                    className="mt-1 min-h-10 w-full rounded-[var(--radius-control)] border border-[var(--os-sand-200)] px-3 text-sm"
                  >
                    {statusOptions.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="ord-courier" className="block text-xs font-semibold uppercase">
                    Courier Provider
                  </label>
                  <input
                    id="ord-courier"
                    value={courierName}
                    onChange={(e) => setCourierName(e.target.value)}
                    placeholder="Pending provider selection"
                    className="mt-1 min-h-10 w-full rounded-[var(--radius-control)] border border-[var(--os-sand-200)] px-3 text-sm"
                  />
                </div>
                <div>
                  <label htmlFor="ord-awb" className="block text-xs font-semibold uppercase">
                    Tracking / AWB Number
                  </label>
                  <input
                    id="ord-awb"
                    value={trackingNumber}
                    onChange={(e) => setTrackingNumber(e.target.value)}
                    className="mt-1 min-h-10 w-full rounded-[var(--radius-control)] border border-[var(--os-sand-200)] px-3 text-sm"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="ord-note" className="block text-xs font-semibold uppercase">
                  Status Note
                </label>
                <input
                  id="ord-note"
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="Optional operational note"
                  className="mt-1 min-h-10 w-full rounded-[var(--radius-control)] border border-[var(--os-sand-200)] px-3 text-sm"
                />
              </div>

              {nextStatus === 'CANCELLED' && order.fulfillmentStatus !== 'CANCELLED' && (
                <label className="inline-flex items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    checked={releaseStockOnCancel}
                    onChange={(e) => setReleaseStockOnCancel(e.target.checked)}
                  />
                  Restore ordered item quantities back to variant inventory (`ORDER_RELEASE`)
                </label>
              )}

              {confirmCancel ? (
                <div className="flex flex-wrap items-center gap-3 rounded-xl border border-[var(--os-error)] bg-[#fdf3f2] p-4">
                  <span className="text-sm font-semibold text-[var(--os-error)]">
                    Confirm cancelling order {order.orderNumber}? This cannot be undone.
                  </span>
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => void submitUpdate()}
                    className="rounded-full bg-[var(--os-error)] px-4 py-2 text-xs font-semibold text-white"
                  >
                    {saving ? 'Cancelling...' : 'Confirm Cancellation'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmCancel(false)}
                    className="text-xs font-semibold underline"
                  >
                    Keep Order
                  </button>
                </div>
              ) : (
                <button
                  type="submit"
                  disabled={saving}
                  className="min-h-11 rounded-full bg-[var(--os-charcoal-900)] px-6 py-2.5 text-sm font-semibold text-[var(--os-ivory-50)] disabled:opacity-60"
                >
                  {saving ? 'Saving...' : 'Save Order Update'}
                </button>
              )}
            </form>
          )}
        </div>

        <div className="space-y-6">
          <section className="rounded-[var(--radius-card)] border border-[var(--os-sand-200)] bg-[var(--os-white)] p-6 shadow-[var(--shadow-card)]">
            <h2 className="font-display text-xl font-semibold">Customer & Shipping</h2>
            <p className="mt-3 text-sm font-semibold">{order.customerName}</p>
            <p className="text-xs text-[var(--os-stone-600)]">{order.customerEmail}</p>
            <p className="text-xs text-[var(--os-stone-600)]">{order.customerPhone}</p>
            <p className="mt-3 text-xs leading-relaxed text-[var(--os-charcoal-700)]">
              {String(addr.line1 ?? '')}, {String(addr.city ?? '')}, {String(addr.state ?? '')} —{' '}
              {String(addr.pinCode ?? '')}
            </p>
            {order.giftWrapSelected && (
              <div className="mt-4 rounded-xl bg-[var(--os-beige-100)] p-3 text-xs">
                <p className="font-semibold">Gift Wrap Requested</p>
                <p className="mt-1">{order.giftMessage ?? 'No custom message'}</p>
              </div>
            )}
          </section>

          <section className="rounded-[var(--radius-card)] border border-[var(--os-sand-200)] bg-[var(--os-white)] p-6 shadow-[var(--shadow-card)]">
            <h2 className="font-display text-xl font-semibold">Status History</h2>
            <ul className="mt-4 space-y-3 text-xs">
              {order.statusHistory.map((h) => (
                <li key={h.id} className="border-l-2 border-[var(--os-champagne-500)] pl-3">
                  <p className="font-semibold">
                    {h.fromStatus ? `${h.fromStatus} → ${h.toStatus}` : h.toStatus}
                  </p>
                  {h.note && <p className="text-[var(--os-stone-600)]">{h.note}</p>}
                  <p className="text-[11px] text-[var(--os-stone-600)]">
                    {new Date(h.createdAt).toLocaleString('en-IN')} • {h.actor?.email ?? 'System'}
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
