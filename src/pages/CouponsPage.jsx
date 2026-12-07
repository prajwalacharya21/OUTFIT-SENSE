import { useCallback, useEffect, useState } from 'react';
import { useAuth } from '../auth/AuthContext';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';
import { LoadingState } from '../components/ui/LoadingState';
import { StatusAlert } from '../components/ui/StatusAlert';
import { formatInr } from '../lib/format';
import { validateCoupon } from '../lib/validators';
import { deleteCoupon, fetchCoupons, saveCoupon } from '../services/businessService';

export function CouponsPage() {
  const { adminProfile, hasPermission } = useAuth();
  const canWrite = hasPermission('promotions.write');

  const [coupons, setCoupons] = useState([]);
  const [loading, setLoading] = useState(true);
  const [feedback, setFeedback] = useState({ tone: 'info', message: '' });
  const [deleteTarget, setDeleteTarget] = useState(null);

  const [form, setForm] = useState({
    code: '',
    title: '',
    discount_type: 'percentage',
    discount_value: '10',
    min_order_amount: '0',
    max_discount_amount: '',
    usage_limit: '',
    per_customer_limit: '',
    starts_at: '',
    expires_at: '',
    is_active: false,
  });

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      setCoupons(await fetchCoupons());
    } catch (err) {
      setFeedback({ tone: 'error', message: err.message });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  async function handleCreate(e) {
    e.preventDefault();
    const err = validateCoupon({
      code: form.code,
      discountType: form.discount_type,
      discountValue: form.discount_value,
      startsAt: form.starts_at,
      expiresAt: form.expires_at,
    });
    if (err) return setFeedback({ tone: 'error', message: err });

    try {
      await saveCoupon({
        code: form.code.trim().toUpperCase(),
        title: form.title.trim(),
        discount_type: form.discount_type,
        discount_value: Number(form.discount_value),
        min_order_amount: Number(form.min_order_amount) || 0,
        max_discount_amount: form.max_discount_amount ? Number(form.max_discount_amount) : null,
        usage_limit: form.usage_limit ? Number(form.usage_limit) : null,
        per_customer_limit: form.per_customer_limit ? Number(form.per_customer_limit) : null,
        starts_at: form.starts_at || null,
        expires_at: form.expires_at || null,
        is_active: form.is_active,
        created_by: adminProfile?.id || null,
      });
      setForm((p) => ({ ...p, code: '', title: '' }));
      setFeedback({ tone: 'success', message: 'Coupon saved (checkout redemption deferred to Phase 2+).' });
      loadData();
    } catch (saveErr) {
      setFeedback({ tone: 'error', message: saveErr.message });
    }
  }

  if (loading) return <LoadingState label="Loading coupons..." />;

  return (
    <div className="space-y-8">
      <div>
        <p className="text-xs font-semibold uppercase tracking-widest text-[var(--os-champagne-700)]">
          Promotions (Checkout Redemption Deferred)
        </p>
        <h1 className="mt-1 font-display text-3xl font-semibold">Coupons & Promotions</h1>
      </div>

      <StatusAlert
        tone={feedback.tone}
        message={feedback.message}
        onDismiss={() => setFeedback({ tone: 'info', message: '' })}
      />

      {canWrite && (
        <form
          onSubmit={handleCreate}
          className="grid gap-4 rounded-[var(--radius-card)] border border-[var(--os-sand-200)] bg-[var(--os-white)] p-6 shadow-[var(--shadow-card)] sm:grid-cols-4"
        >
          <input
            required
            value={form.code}
            onChange={(e) => setForm((p) => ({ ...p, code: e.target.value.toUpperCase() }))}
            placeholder="CODE (e.g. FESTIVE15)"
            className="min-h-10 rounded-[var(--radius-control)] border border-[var(--os-sand-200)] px-3 text-sm"
          />
          <input
            required
            value={form.title}
            onChange={(e) => setForm((p) => ({ ...p, title: e.target.value }))}
            placeholder="Campaign Title"
            className="min-h-10 rounded-[var(--radius-control)] border border-[var(--os-sand-200)] px-3 text-sm sm:col-span-2"
          />
          <select
            value={form.discount_type}
            onChange={(e) => setForm((p) => ({ ...p, discount_type: e.target.value }))}
            className="min-h-10 rounded-[var(--radius-control)] border border-[var(--os-sand-200)] px-3 text-sm"
          >
            <option value="percentage">Percentage (%)</option>
            <option value="fixed">Fixed INR (₹)</option>
          </select>
          <input
            type="number"
            step="0.01"
            min="1"
            required
            value={form.discount_value}
            onChange={(e) => setForm((p) => ({ ...p, discount_value: e.target.value }))}
            placeholder="Value"
            className="min-h-10 rounded-[var(--radius-control)] border border-[var(--os-sand-200)] px-3 text-sm"
          />
          <input
            type="number"
            step="0.01"
            min="0"
            value={form.min_order_amount}
            onChange={(e) => setForm((p) => ({ ...p, min_order_amount: e.target.value }))}
            placeholder="Min order ₹"
            className="min-h-10 rounded-[var(--radius-control)] border border-[var(--os-sand-200)] px-3 text-sm"
          />
          <input
            type="number"
            step="0.01"
            min="1"
            value={form.max_discount_amount}
            onChange={(e) => setForm((p) => ({ ...p, max_discount_amount: e.target.value }))}
            placeholder="Max discount ₹ (opt)"
            className="min-h-10 rounded-[var(--radius-control)] border border-[var(--os-sand-200)] px-3 text-sm"
          />
          <input
            type="number"
            min="1"
            value={form.usage_limit}
            onChange={(e) => setForm((p) => ({ ...p, usage_limit: e.target.value }))}
            placeholder="Total usage limit (opt)"
            className="min-h-10 rounded-[var(--radius-control)] border border-[var(--os-sand-200)] px-3 text-sm"
          />
          <div className="sm:col-span-4">
            <button
              type="submit"
              className="min-h-10 rounded-full bg-[var(--os-charcoal-900)] px-5 text-xs font-semibold text-[var(--os-ivory-50)]"
            >
              Create Coupon
            </button>
          </div>
        </form>
      )}

      <section className="rounded-[var(--radius-card)] border border-[var(--os-sand-200)] bg-[var(--os-white)] p-6 shadow-[var(--shadow-card)]">
        {coupons.length === 0 ? (
          <p className="text-sm text-[var(--os-stone-600)]">No coupons configured yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[600px] text-left text-sm">
              <thead>
                <tr className="border-b border-[var(--os-sand-200)] text-xs uppercase text-[var(--os-stone-600)]">
                  <th className="py-2 pr-4">Code</th>
                  <th className="py-2 pr-4">Title</th>
                  <th className="py-2 pr-4">Discount</th>
                  <th className="py-2 pr-4">Min Order</th>
                  <th className="py-2 pr-4">Status</th>
                  {canWrite && <th className="py-2 text-right">Actions</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--os-sand-200)]">
                {coupons.map((c) => (
                  <tr key={c.id}>
                    <td className="py-3 pr-4 font-mono text-xs font-semibold">{c.code}</td>
                    <td className="py-3 pr-4">{c.title}</td>
                    <td className="py-3 pr-4">
                      {c.discount_type === 'percentage'
                        ? `${c.discount_value}%`
                        : formatInr(c.discount_value)}
                    </td>
                    <td className="py-3 pr-4">{formatInr(c.min_order_amount)}</td>
                    <td className="py-3 pr-4 text-xs font-semibold">
                      {c.is_active ? 'Active' : 'Inactive'}
                    </td>
                    {canWrite && (
                      <td className="space-x-3 py-3 text-right text-xs font-semibold">
                        <button
                          type="button"
                          onClick={() =>
                            saveCoupon({ is_active: !c.is_active }, [], [], c.id).then(loadData)
                          }
                          className="underline"
                        >
                          {c.is_active ? 'Deactivate' : 'Activate'}
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(c)}
                          className="text-[var(--os-error)] underline"
                        >
                          Delete
                        </button>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Coupon?"
        message={`Delete coupon "${deleteTarget?.code}"? This cannot be undone.`}
        confirmLabel="Delete Coupon"
        onConfirm={() =>
          deleteCoupon(deleteTarget.id, deleteTarget.code).then(() => {
            setDeleteTarget(null);
            loadData();
          })
        }
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
