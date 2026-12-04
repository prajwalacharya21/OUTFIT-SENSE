'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import type { ReturnStatus } from '@/generated/prisma/client';
import { ALLOWED_RETURN_TRANSITIONS } from '@/server/domain/orders';
import { StatusMessage } from './StatusMessage';

interface ReturnRow {
  id: string;
  type: 'RETURN' | 'SIZE_EXCHANGE';
  status: ReturnStatus;
  reason: string;
  customerNotes: string | null;
  staffNotes: string | null;
  createdAt: string;
  order: { id: string; orderNumber: string; customerName: string };
  items: Array<{
    id: string;
    quantity: number;
    restocked: boolean;
    orderItem: { productNameSnapshot: string; skuSnapshot: string; sizeSnapshot: string };
    exchangeTargetVariant: {
      sku: string;
      size: { code: string };
      colour: { name: string };
    } | null;
  }>;
}

export function ReturnsManager({
  returns,
  canManage,
}: {
  returns: ReturnRow[];
  canManage: boolean;
}) {
  const router = useRouter();
  const [feedback, setFeedback] = useState<{ tone: 'error' | 'success'; text: string } | null>(
    null,
  );
  const [busyId, setBusyId] = useState<string | null>(null);

  async function handleAction(
    req: ReturnRow,
    status: ReturnStatus,
    options: {
      restockReturnedItems?: boolean;
      dispatchExchangeVariant?: boolean;
      staffNotes?: string;
    },
  ) {
    setFeedback(null);
    setBusyId(req.id);
    try {
      const res = await fetch(`/api/admin/returns/${req.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          status,
          staffNotes: options.staffNotes ?? req.staffNotes ?? '',
          restockReturnedItems: Boolean(options.restockReturnedItems),
          dispatchExchangeVariant: Boolean(options.dispatchExchangeVariant),
        }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setFeedback({ tone: 'error', text: data.error ?? 'Could not update return request.' });
        return;
      }
      setFeedback({
        tone: 'success',
        text: `Updated ${req.order.orderNumber} return/exchange to ${status}.`,
      });
      router.refresh();
    } catch {
      setFeedback({ tone: 'error', text: 'Network error while updating return request.' });
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs font-semibold uppercase tracking-widest text-[var(--os-champagne-700)]">
          Post-Purchase Operations
        </p>
        <h1 className="mt-1 font-display text-3xl font-semibold">Returns & 7-Day Size Exchanges</h1>
      </div>

      {feedback && <StatusMessage tone={feedback.tone} message={feedback.text} />}

      {returns.length === 0 ? (
        <div className="rounded-[var(--radius-card)] border border-[var(--os-sand-200)] bg-[var(--os-white)] p-6 text-sm text-[var(--os-stone-600)]">
          No return or size-exchange requests exist yet.
        </div>
      ) : (
        <div className="space-y-4">
          {returns.map((req) => {
            const nextStatuses = ALLOWED_RETURN_TRANSITIONS[req.status];
            return (
              <article
                key={req.id}
                className="rounded-[var(--radius-card)] border border-[var(--os-sand-200)] bg-[var(--os-white)] p-6 shadow-[var(--shadow-card)]"
              >
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wider text-[var(--os-champagne-700)]">
                      {req.type} • {req.order.orderNumber}
                    </p>
                    <h2 className="mt-1 font-display text-xl font-semibold">
                      {req.order.customerName}
                    </h2>
                    <p className="mt-1 text-sm text-[var(--os-charcoal-700)]">
                      <strong>Reason:</strong> {req.reason}
                    </p>
                    {req.customerNotes && (
                      <p className="text-xs text-[var(--os-stone-600)]">{req.customerNotes}</p>
                    )}
                  </div>
                  <span className="rounded-full bg-[var(--os-beige-100)] px-3 py-1 text-xs font-semibold">
                    {req.status}
                  </span>
                </div>

                <ul className="mt-4 space-y-2 border-t border-[var(--os-sand-200)] pt-4 text-xs">
                  {req.items.map((item) => (
                    <li key={item.id}>
                      <strong>{item.orderItem.productNameSnapshot}</strong> (SKU{' '}
                      {item.orderItem.skuSnapshot}, Size {item.orderItem.sizeSnapshot}) ×{' '}
                      {item.quantity}
                      {item.exchangeTargetVariant && (
                        <span>
                          {' '}
                          → Replacement SKU: <strong>{item.exchangeTargetVariant.sku}</strong> (
                          {item.exchangeTargetVariant.size.code} /{' '}
                          {item.exchangeTargetVariant.colour.name})
                        </span>
                      )}
                      {item.restocked && (
                        <span className="ml-2 rounded-full bg-[#f1f8f4] px-2 py-0.5 text-[var(--os-success)]">
                          Restocked
                        </span>
                      )}
                    </li>
                  ))}
                </ul>

                {canManage && nextStatuses.length > 0 && (
                  <div className="mt-4 flex flex-wrap gap-2 border-t border-[var(--os-sand-200)] pt-4">
                    {nextStatuses.map((statusOption) => (
                      <button
                        key={statusOption}
                        type="button"
                        disabled={busyId === req.id}
                        onClick={() =>
                          void handleAction(req, statusOption, {
                            restockReturnedItems: statusOption === 'RECEIVED',
                            dispatchExchangeVariant: statusOption === 'EXCHANGE_DISPATCHED',
                          })
                        }
                        className="min-h-9 rounded-full border border-[var(--os-charcoal-900)] px-3.5 text-xs font-semibold hover:bg-[var(--os-charcoal-900)] hover:text-[var(--os-ivory-50)] disabled:opacity-60"
                      >
                        {statusOption === 'RECEIVED'
                          ? 'Mark RECEIVED & Restock'
                          : statusOption === 'EXCHANGE_DISPATCHED'
                            ? 'Dispatch Exchange Replacement'
                            : `Set ${statusOption}`}
                      </button>
                    ))}
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
