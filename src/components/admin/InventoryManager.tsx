'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { StatusMessage } from './StatusMessage';

interface VariantStockRow {
  id: string;
  sku: string;
  product: { name: string; status: string };
  size: { code: string };
  colour: { name: string };
  inventory: { onHand: number; reserved: number; lowStockThreshold: number } | null;
}

interface MovementRow {
  id: string;
  delta: number;
  reason: string;
  note: string | null;
  createdAt: string;
  variant: { sku: string; product: { name: string } };
  actor: { email: string } | null;
}

export function InventoryManager({
  variants,
  movements,
  canWrite,
}: {
  variants: VariantStockRow[];
  movements: MovementRow[];
  canWrite: boolean;
}) {
  const router = useRouter();
  const [selectedVariantId, setSelectedVariantId] = useState(variants[0]?.id ?? '');
  const [delta, setDelta] = useState('5');
  const [reason, setReason] = useState<'RESTOCK' | 'ADJUSTMENT'>('RESTOCK');
  const [note, setNote] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{ tone: 'error' | 'success'; text: string } | null>(
    null,
  );

  async function handleAdjust(e: React.FormEvent) {
    e.preventDefault();
    setFeedback(null);
    const numDelta = Number(delta);
    if (!selectedVariantId || !Number.isInteger(numDelta) || numDelta === 0 || !note.trim()) {
      setFeedback({
        tone: 'error',
        text: 'Select a variant, enter a non-zero integer stock delta, and provide a reason note.',
      });
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch('/api/admin/inventory', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          variantId: selectedVariantId,
          delta: numDelta,
          reason,
          note: note.trim(),
        }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setFeedback({ tone: 'error', text: data.error ?? 'Stock adjustment failed.' });
        return;
      }
      setFeedback({ tone: 'success', text: 'Inventory updated and movement recorded.' });
      setNote('');
      router.refresh();
    } catch {
      setFeedback({ tone: 'error', text: 'Network error while updating inventory.' });
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-8">
      <div>
        <p className="text-xs font-semibold uppercase tracking-widest text-[var(--os-champagne-700)]">
          Real-Time Stock Ledger
        </p>
        <h1 className="mt-1 font-display text-3xl font-semibold">Variant Inventory & Movements</h1>
      </div>

      {feedback && <StatusMessage tone={feedback.tone} message={feedback.text} />}

      {canWrite && variants.length > 0 && (
        <form
          onSubmit={handleAdjust}
          className="grid gap-4 rounded-[var(--radius-card)] border border-[var(--os-sand-200)] bg-[var(--os-white)] p-6 shadow-[var(--shadow-card)] sm:grid-cols-5"
        >
          <div className="sm:col-span-2">
            <label htmlFor="inv-variant" className="block text-xs font-semibold uppercase">
              Variant SKU
            </label>
            <select
              id="inv-variant"
              value={selectedVariantId}
              onChange={(e) => setSelectedVariantId(e.target.value)}
              className="mt-1 min-h-10 w-full rounded-[var(--radius-control)] border border-[var(--os-sand-200)] px-3 text-sm"
            >
              {variants.map((v) => (
                <option key={v.id} value={v.id}>
                  {v.sku} — {v.product.name} ({v.size.code}/{v.colour.name})
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="inv-reason" className="block text-xs font-semibold uppercase">
              Reason
            </label>
            <select
              id="inv-reason"
              value={reason}
              onChange={(e) => setReason(e.target.value as 'RESTOCK' | 'ADJUSTMENT')}
              className="mt-1 min-h-10 w-full rounded-[var(--radius-control)] border border-[var(--os-sand-200)] px-3 text-sm"
            >
              <option value="RESTOCK">RESTOCK</option>
              <option value="ADJUSTMENT">ADJUSTMENT</option>
            </select>
          </div>
          <div>
            <label htmlFor="inv-delta" className="block text-xs font-semibold uppercase">
              Delta (+/-)
            </label>
            <input
              id="inv-delta"
              type="number"
              value={delta}
              onChange={(e) => setDelta(e.target.value)}
              className="mt-1 min-h-10 w-full rounded-[var(--radius-control)] border border-[var(--os-sand-200)] px-3 text-sm"
            />
          </div>
          <div className="flex flex-col justify-end">
            <button
              type="submit"
              disabled={submitting}
              className="min-h-10 rounded-full bg-[var(--os-charcoal-900)] px-4 text-xs font-semibold text-[var(--os-ivory-50)] disabled:opacity-60"
            >
              {submitting ? 'Applying...' : 'Apply Adjustment'}
            </button>
          </div>
          <div className="sm:col-span-5">
            <label htmlFor="inv-note" className="block text-xs font-semibold uppercase">
              Audit Note
            </label>
            <input
              id="inv-note"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="e.g., Received supplier batch #14 or damaged unit write-off"
              required
              className="mt-1 min-h-10 w-full rounded-[var(--radius-control)] border border-[var(--os-sand-200)] px-3 text-sm"
            />
          </div>
        </form>
      )}

      {/* Current Stock Table */}
      <section className="rounded-[var(--radius-card)] border border-[var(--os-sand-200)] bg-[var(--os-white)] p-6 shadow-[var(--shadow-card)]">
        <h2 className="font-display text-2xl font-semibold">Variant Stock Levels</h2>
        {variants.length === 0 ? (
          <p className="mt-3 text-sm text-[var(--os-stone-600)]">No product variants exist yet.</p>
        ) : (
          <div className="mt-4 overflow-x-auto">
            <table className="w-full min-w-[620px] text-left text-sm">
              <thead>
                <tr className="border-b border-[var(--os-sand-200)] text-xs uppercase text-[var(--os-stone-600)]">
                  <th className="py-2.5 pr-4">SKU</th>
                  <th className="py-2.5 pr-4">Product</th>
                  <th className="py-2.5 pr-4">Size / Colour</th>
                  <th className="py-2.5 pr-4">On Hand</th>
                  <th className="py-2.5 pr-4">Reserved</th>
                  <th className="py-2.5">Available</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--os-sand-200)]">
                {variants.map((v) => {
                  const onHand = v.inventory?.onHand ?? 0;
                  const reserved = v.inventory?.reserved ?? 0;
                  const available = onHand - reserved;
                  const threshold = v.inventory?.lowStockThreshold ?? 3;
                  return (
                    <tr key={v.id}>
                      <td className="py-3 pr-4 font-mono text-xs font-semibold">{v.sku}</td>
                      <td className="py-3 pr-4">{v.product.name}</td>
                      <td className="py-3 pr-4">
                        {v.size.code} / {v.colour.name}
                      </td>
                      <td className="py-3 pr-4">{onHand}</td>
                      <td className="py-3 pr-4">{reserved}</td>
                      <td className="py-3 font-semibold">
                        {available}{' '}
                        {available <= threshold && (
                          <span className="ml-1 rounded-full bg-[#fdf7ed] px-2 py-0.5 text-[11px] text-[var(--os-warning)]">
                            Low
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Stock Movement Ledger */}
      <section className="rounded-[var(--radius-card)] border border-[var(--os-sand-200)] bg-[var(--os-white)] p-6 shadow-[var(--shadow-card)]">
        <h2 className="font-display text-2xl font-semibold">Recent Stock Movements</h2>
        {movements.length === 0 ? (
          <p className="mt-3 text-sm text-[var(--os-stone-600)]">No inventory movements logged.</p>
        ) : (
          <div className="mt-4 overflow-x-auto">
            <table className="w-full min-w-[640px] text-left text-sm">
              <thead>
                <tr className="border-b border-[var(--os-sand-200)] text-xs uppercase text-[var(--os-stone-600)]">
                  <th className="py-2.5 pr-4">Time</th>
                  <th className="py-2.5 pr-4">SKU</th>
                  <th className="py-2.5 pr-4">Reason</th>
                  <th className="py-2.5 pr-4">Delta</th>
                  <th className="py-2.5 pr-4">Actor</th>
                  <th className="py-2.5">Note</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--os-sand-200)]">
                {movements.map((m) => (
                  <tr key={m.id}>
                    <td className="py-2.5 pr-4 text-xs text-[var(--os-stone-600)]">
                      {new Date(m.createdAt).toLocaleString('en-IN')}
                    </td>
                    <td className="py-2.5 pr-4 font-mono text-xs">{m.variant.sku}</td>
                    <td className="py-2.5 pr-4 text-xs font-semibold">{m.reason}</td>
                    <td className="py-2.5 pr-4 font-semibold">
                      {m.delta > 0 ? `+${m.delta}` : m.delta}
                    </td>
                    <td className="py-2.5 pr-4 text-xs">{m.actor?.email ?? 'System'}</td>
                    <td className="py-2.5 text-xs text-[var(--os-stone-600)]">{m.note ?? '—'}</td>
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
