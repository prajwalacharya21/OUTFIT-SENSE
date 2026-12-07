import { useCallback, useEffect, useState } from 'react';
import { useAuth } from '../auth/AuthContext';
import { LoadingState } from '../components/ui/LoadingState';
import { StatusAlert } from '../components/ui/StatusAlert';
import { formatDateTime } from '../lib/format';
import { adjustVariantStock, fetchInventoryOverview } from '../services/inventoryService';

export function InventoryPage() {
  const { hasPermission } = useAuth();
  const canWrite = hasPermission('inventory.write');

  const [variants, setVariants] = useState([]);
  const [movements, setMovements] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedVariantId, setSelectedVariantId] = useState('');
  const [delta, setDelta] = useState('5');
  const [reason, setReason] = useState('restock');
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState({ tone: 'info', message: '' });

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetchInventoryOverview();
      setVariants(res.variants);
      setMovements(res.movements);
      if (res.variants[0] && !selectedVariantId) {
        setSelectedVariantId(res.variants[0].id);
      }
    } catch (err) {
      setFeedback({ tone: 'error', message: err.message });
    } finally {
      setLoading(false);
    }
  }, [selectedVariantId]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  async function handleAdjust(e) {
    e.preventDefault();
    const numDelta = Number(delta);
    if (!selectedVariantId || !Number.isInteger(numDelta) || numDelta === 0 || !notes.trim()) {
      setFeedback({
        tone: 'error',
        message: 'Select a variant, enter a non-zero integer delta, and provide adjustment notes.',
      });
      return;
    }

    setSubmitting(true);
    try {
      await adjustVariantStock({
        variantId: selectedVariantId,
        delta: numDelta,
        reason,
        notes: notes.trim(),
      });
      setNotes('');
      setFeedback({ tone: 'success', message: 'Stock adjusted atomically via database RPC.' });
      loadData();
    } catch (err) {
      setFeedback({ tone: 'error', message: err.message || 'Stock adjustment failed.' });
    } finally {
      setSubmitting(false);
    }
  }

  if (loading) return <LoadingState label="Loading variant inventory..." />;

  return (
    <div className="space-y-8">
      <div>
        <p className="text-xs font-semibold uppercase tracking-widest text-[var(--os-champagne-700)]">
          Concurrency-Safe Stock Ledger
        </p>
        <h1 className="mt-1 font-display text-3xl font-semibold">Inventory Management</h1>
      </div>

      <StatusAlert
        tone={feedback.tone}
        message={feedback.message}
        onDismiss={() => setFeedback({ tone: 'info', message: '' })}
      />

      {canWrite && variants.length > 0 && (
        <form
          onSubmit={handleAdjust}
          className="grid gap-4 rounded-[var(--radius-card)] border border-[var(--os-sand-200)] bg-[var(--os-white)] p-6 shadow-[var(--shadow-card)] sm:grid-cols-4"
        >
          <select
            aria-label="Variant SKU"
            value={selectedVariantId}
            onChange={(e) => setSelectedVariantId(e.target.value)}
            className="min-h-10 rounded-[var(--radius-control)] border border-[var(--os-sand-200)] px-3 text-sm sm:col-span-2"
          >
            {variants.map((v) => (
              <option key={v.id} value={v.id}>
                {v.sku} — {v.product?.title} ({v.size?.code} / {v.colour?.name})
              </option>
            ))}
          </select>
          <select
            aria-label="Adjustment reason"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            className="min-h-10 rounded-[var(--radius-control)] border border-[var(--os-sand-200)] px-3 text-sm"
          >
            <option value="restock">Restock (+)</option>
            <option value="manual_correction">Manual Correction (+/-)</option>
            <option value="damage_writeoff">Damage Write-off (-)</option>
            <option value="return_restock">Return Restock (+)</option>
          </select>
          <input
            aria-label="Quantity delta"
            type="number"
            value={delta}
            onChange={(e) => setDelta(e.target.value)}
            className="min-h-10 rounded-[var(--radius-control)] border border-[var(--os-sand-200)] px-3 text-sm"
          />
          <input
            required
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Reason notes (required for audit trail)"
            className="min-h-10 rounded-[var(--radius-control)] border border-[var(--os-sand-200)] px-3 text-sm sm:col-span-3"
          />
          <button
            type="submit"
            disabled={submitting}
            className="min-h-10 rounded-full bg-[var(--os-charcoal-900)] px-5 text-xs font-semibold text-[var(--os-ivory-50)]"
          >
            {submitting ? 'Updating...' : 'Apply Adjustment'}
          </button>
        </form>
      )}

      <section className="rounded-[var(--radius-card)] border border-[var(--os-sand-200)] bg-[var(--os-white)] p-6 shadow-[var(--shadow-card)]">
        <h2 className="font-display text-2xl font-semibold">Variant Stock Levels</h2>
        <div className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[600px] text-left text-sm">
            <thead>
              <tr className="border-b border-[var(--os-sand-200)] text-xs uppercase text-[var(--os-stone-600)]">
                <th className="py-2 pr-4">SKU</th>
                <th className="py-2 pr-4">Product</th>
                <th className="py-2 pr-4">Variant</th>
                <th className="py-2 pr-4">Stock</th>
                <th className="py-2">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--os-sand-200)]">
              {variants.map((v) => (
                <tr key={v.id}>
                  <td className="py-2.5 pr-4 font-mono text-xs font-semibold">{v.sku}</td>
                  <td className="py-2.5 pr-4">{v.product?.title}</td>
                  <td className="py-2.5 pr-4">
                    {v.size?.code} / {v.colour?.name}
                  </td>
                  <td className="py-2.5 pr-4 font-semibold">{v.stock_quantity}</td>
                  <td className="py-2.5 text-xs font-semibold">
                    {v.stock_quantity === 0 ? (
                      <span className="text-[var(--os-error)]">Out of Stock</span>
                    ) : v.stock_quantity <= v.low_stock_threshold ? (
                      <span className="text-[var(--os-warning)]">Low Stock</span>
                    ) : (
                      <span className="text-[var(--os-success)]">In Stock</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="rounded-[var(--radius-card)] border border-[var(--os-sand-200)] bg-[var(--os-white)] p-6 shadow-[var(--shadow-card)]">
        <h2 className="font-display text-2xl font-semibold">Stock Movement History</h2>
        <div className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[640px] text-left text-xs">
            <thead>
              <tr className="border-b border-[var(--os-sand-200)] uppercase text-[var(--os-stone-600)]">
                <th className="py-2 pr-4">Time</th>
                <th className="py-2 pr-4">SKU</th>
                <th className="py-2 pr-4">Delta</th>
                <th className="py-2 pr-4">Prev → New</th>
                <th className="py-2 pr-4">Reason</th>
                <th className="py-2">Notes</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--os-sand-200)]">
              {movements.map((m) => (
                <tr key={m.id}>
                  <td className="py-2 pr-4">{formatDateTime(m.created_at)}</td>
                  <td className="py-2 pr-4 font-mono font-semibold">{m.variant?.sku}</td>
                  <td className="py-2 pr-4 font-semibold">
                    {m.quantity_delta > 0 ? `+${m.quantity_delta}` : m.quantity_delta}
                  </td>
                  <td className="py-2 pr-4">
                    {m.previous_quantity} → {m.new_quantity}
                  </td>
                  <td className="py-2 pr-4">{m.reason}</td>
                  <td className="py-2 text-[var(--os-stone-600)]">{m.notes}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
