'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { formatInrFromPaise } from '@/lib/format';
import { StatusMessage } from './StatusMessage';

interface PromoRow {
  id: string;
  code: string;
  title: string;
  discountType: 'PERCENT' | 'FIXED_PAISE';
  value: number;
  minOrderPaise: number;
  maxDiscountPaise: number | null;
  usageLimit: number | null;
  usedCount: number;
  isActive: boolean;
}

export function PromotionsManager({
  promotions,
  canWrite,
}: {
  promotions: PromoRow[];
  canWrite: boolean;
}) {
  const router = useRouter();
  const [code, setCode] = useState('');
  const [title, setTitle] = useState('');
  const [discountType, setDiscountType] = useState<'PERCENT' | 'FIXED_PAISE'>('PERCENT');
  const [valueInput, setValueInput] = useState('10');
  const [minOrderInr, setMinOrderInr] = useState('0');
  const [maxDiscountInr, setMaxDiscountInr] = useState('');
  const [usageLimit, setUsageLimit] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ tone: 'error' | 'success'; text: string } | null>(
    null,
  );

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setFeedback(null);

    const rawVal = Number(valueInput);
    const parsedValue =
      discountType === 'FIXED_PAISE' ? Math.round(rawVal * 100) : Math.round(rawVal);

    if (!code.trim() || !title.trim() || !Number.isFinite(parsedValue) || parsedValue <= 0) {
      setFeedback({ tone: 'error', text: 'Enter a valid promo code, title, and discount value.' });
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch('/api/admin/promotions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          code: code.trim().toUpperCase(),
          title: title.trim(),
          discountType,
          value: parsedValue,
          minOrderPaise: Math.round((Number(minOrderInr) || 0) * 100),
          maxDiscountPaise: maxDiscountInr.trim() ? Math.round(Number(maxDiscountInr) * 100) : null,
          usageLimit: usageLimit.trim() ? Number(usageLimit) : null,
          isActive: false,
        }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setFeedback({ tone: 'error', text: data.error ?? 'Failed to create promo code.' });
        return;
      }
      setFeedback({ tone: 'success', text: 'Promo code created (inactive by default).' });
      setCode('');
      setTitle('');
      router.refresh();
    } catch {
      setFeedback({ tone: 'error', text: 'Network error while creating promo code.' });
    } finally {
      setSubmitting(false);
    }
  }

  async function handleToggle(promo: PromoRow) {
    setFeedback(null);
    const res = await fetch(`/api/admin/promotions/${promo.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ isActive: !promo.isActive }),
    });
    if (res.ok) {
      setFeedback({
        tone: 'success',
        text: `Promo ${promo.code} ${!promo.isActive ? 'activated' : 'paused'}.`,
      });
      router.refresh();
    } else {
      setFeedback({ tone: 'error', text: 'Failed to update promo status.' });
    }
  }

  async function handleDelete(id: string) {
    setFeedback(null);
    const res = await fetch(`/api/admin/promotions/${id}`, { method: 'DELETE' });
    if (res.ok) {
      setConfirmDeleteId(null);
      setFeedback({ tone: 'success', text: 'Promo code deleted.' });
      router.refresh();
    } else {
      setFeedback({ tone: 'error', text: 'Failed to delete promo code.' });
    }
  }

  return (
    <div className="space-y-8">
      <div>
        <p className="text-xs font-semibold uppercase tracking-widest text-[var(--os-champagne-700)]">
          Discounts & Campaigns
        </p>
        <h1 className="mt-1 font-display text-3xl font-semibold">Promo Codes & Discounts</h1>
      </div>

      {feedback && <StatusMessage tone={feedback.tone} message={feedback.text} />}

      {canWrite && (
        <form
          onSubmit={handleCreate}
          className="grid gap-4 rounded-[var(--radius-card)] border border-[var(--os-sand-200)] bg-[var(--os-white)] p-6 shadow-[var(--shadow-card)] sm:grid-cols-4"
        >
          <div>
            <label htmlFor="promo-code" className="block text-xs font-semibold uppercase">
              Code
            </label>
            <input
              id="promo-code"
              value={code}
              onChange={(e) => setCode(e.target.value.toUpperCase())}
              placeholder="FESTIVE15"
              required
              className="mt-1 min-h-10 w-full rounded-[var(--radius-control)] border border-[var(--os-sand-200)] px-3 text-sm"
            />
          </div>
          <div className="sm:col-span-2">
            <label htmlFor="promo-title" className="block text-xs font-semibold uppercase">
              Campaign Title
            </label>
            <input
              id="promo-title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Festive Edit 15% Off"
              required
              className="mt-1 min-h-10 w-full rounded-[var(--radius-control)] border border-[var(--os-sand-200)] px-3 text-sm"
            />
          </div>
          <div>
            <label htmlFor="promo-type" className="block text-xs font-semibold uppercase">
              Type
            </label>
            <select
              id="promo-type"
              value={discountType}
              onChange={(e) => setDiscountType(e.target.value as 'PERCENT' | 'FIXED_PAISE')}
              className="mt-1 min-h-10 w-full rounded-[var(--radius-control)] border border-[var(--os-sand-200)] px-3 text-sm"
            >
              <option value="PERCENT">Percentage (%)</option>
              <option value="FIXED_PAISE">Fixed Amount (INR ₹)</option>
            </select>
          </div>
          <div>
            <label htmlFor="promo-val" className="block text-xs font-semibold uppercase">
              {discountType === 'PERCENT' ? 'Percent (%)' : 'Amount (INR ₹)'}
            </label>
            <input
              id="promo-val"
              type="number"
              min="1"
              value={valueInput}
              onChange={(e) => setValueInput(e.target.value)}
              className="mt-1 min-h-10 w-full rounded-[var(--radius-control)] border border-[var(--os-sand-200)] px-3 text-sm"
            />
          </div>
          <div>
            <label htmlFor="promo-min" className="block text-xs font-semibold uppercase">
              Min Order (INR ₹)
            </label>
            <input
              id="promo-min"
              type="number"
              min="0"
              value={minOrderInr}
              onChange={(e) => setMinOrderInr(e.target.value)}
              className="mt-1 min-h-10 w-full rounded-[var(--radius-control)] border border-[var(--os-sand-200)] px-3 text-sm"
            />
          </div>
          <div>
            <label htmlFor="promo-cap" className="block text-xs font-semibold uppercase">
              Max Discount (₹, opt)
            </label>
            <input
              id="promo-cap"
              type="number"
              min="1"
              value={maxDiscountInr}
              onChange={(e) => setMaxDiscountInr(e.target.value)}
              className="mt-1 min-h-10 w-full rounded-[var(--radius-control)] border border-[var(--os-sand-200)] px-3 text-sm"
            />
          </div>
          <div>
            <label htmlFor="promo-limit" className="block text-xs font-semibold uppercase">
              Usage Limit (opt)
            </label>
            <input
              id="promo-limit"
              type="number"
              min="1"
              value={usageLimit}
              onChange={(e) => setUsageLimit(e.target.value)}
              className="mt-1 min-h-10 w-full rounded-[var(--radius-control)] border border-[var(--os-sand-200)] px-3 text-sm"
            />
          </div>
          <div className="sm:col-span-4">
            <button
              type="submit"
              disabled={submitting}
              className="min-h-11 rounded-full bg-[var(--os-charcoal-900)] px-6 text-sm font-semibold text-[var(--os-ivory-50)]"
            >
              {submitting ? 'Creating...' : 'Create Promo Code'}
            </button>
          </div>
        </form>
      )}

      <section className="rounded-[var(--radius-card)] border border-[var(--os-sand-200)] bg-[var(--os-white)] p-6 shadow-[var(--shadow-card)]">
        <h2 className="font-display text-2xl font-semibold">Configured Promotions</h2>
        {promotions.length === 0 ? (
          <p className="mt-3 text-sm text-[var(--os-stone-600)]">No promo codes created yet.</p>
        ) : (
          <div className="mt-4 overflow-x-auto">
            <table className="w-full min-w-[640px] text-left text-sm">
              <thead>
                <tr className="border-b border-[var(--os-sand-200)] text-xs uppercase text-[var(--os-stone-600)]">
                  <th className="py-2.5 pr-4">Code</th>
                  <th className="py-2.5 pr-4">Title</th>
                  <th className="py-2.5 pr-4">Discount</th>
                  <th className="py-2.5 pr-4">Min Order</th>
                  <th className="py-2.5 pr-4">Usage</th>
                  <th className="py-2.5 pr-4">Status</th>
                  {canWrite && <th className="py-2.5 text-right">Actions</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--os-sand-200)]">
                {promotions.map((p) => (
                  <tr key={p.id}>
                    <td className="py-3 pr-4 font-mono text-xs font-semibold">{p.code}</td>
                    <td className="py-3 pr-4">{p.title}</td>
                    <td className="py-3 pr-4">
                      {p.discountType === 'PERCENT' ? `${p.value}%` : formatInrFromPaise(p.value)}
                    </td>
                    <td className="py-3 pr-4">{formatInrFromPaise(p.minOrderPaise)}</td>
                    <td className="py-3 pr-4">
                      {p.usedCount} / {p.usageLimit ?? '∞'}
                    </td>
                    <td className="py-3 pr-4">
                      <span className="rounded-full bg-[var(--os-beige-100)] px-2.5 py-0.5 text-xs font-semibold">
                        {p.isActive ? 'ACTIVE' : 'PAUSED'}
                      </span>
                    </td>
                    {canWrite && (
                      <td className="space-x-3 py-3 text-right text-xs font-semibold">
                        <button
                          type="button"
                          onClick={() => void handleToggle(p)}
                          className="underline"
                        >
                          {p.isActive ? 'Pause' : 'Activate'}
                        </button>
                        {confirmDeleteId === p.id ? (
                          <>
                            <button
                              type="button"
                              onClick={() => void handleDelete(p.id)}
                              className="text-[var(--os-error)] underline"
                            >
                              Confirm Delete
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(null)}
                              className="underline"
                            >
                              Cancel
                            </button>
                          </>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(p.id)}
                            className="text-[var(--os-error)] underline"
                          >
                            Delete
                          </button>
                        )}
                      </td>
                    )}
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
