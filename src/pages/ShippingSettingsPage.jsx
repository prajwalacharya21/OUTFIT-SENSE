import { useCallback, useEffect, useState } from 'react';
import { useAuth } from '../auth/AuthContext';
import { LoadingState } from '../components/ui/LoadingState';
import { StatusAlert } from '../components/ui/StatusAlert';
import { fetchSingletonSetting, updateSingletonSetting } from '../services/businessService';

export function ShippingSettingsPage() {
  const { adminProfile, hasPermission } = useAuth();
  const canManage = hasPermission('settings.manage');

  const [shipping, setShipping] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState({ tone: 'info', message: '' });

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      setShipping(await fetchSingletonSetting('shipping_settings'));
    } catch (err) {
      setFeedback({ tone: 'error', message: err.message });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  async function handleSave(e) {
    e.preventDefault();
    setSaving(true);
    try {
      await updateSingletonSetting(
        'shipping_settings',
        {
          dispatch_location: shipping.dispatch_location || null,
          return_address: shipping.return_address || null,
          serviceable_regions_mode: shipping.serviceable_regions_mode,
          serviceable_regions_notes: shipping.serviceable_regions_notes || null,
          standard_shipping_charge: Number(shipping.standard_shipping_charge) || 0,
          free_shipping_threshold:
            shipping.free_shipping_threshold === '' || shipping.free_shipping_threshold === null
              ? null
              : Number(shipping.free_shipping_threshold),
          dispatch_notes: shipping.dispatch_notes || null,
          is_configured: shipping.serviceable_regions_mode !== 'unconfigured',
          updated_by: adminProfile?.id || null,
        },
        'shipping_settings.updated',
      );
      setFeedback({ tone: 'success', message: 'Shipping configuration saved.' });
      loadData();
    } catch (err) {
      setFeedback({ tone: 'error', message: err.message });
    } finally {
      setSaving(false);
    }
  }

  if (loading || !shipping) return <LoadingState label="Loading shipping settings..." />;

  return (
    <div className="space-y-8">
      <div>
        <p className="text-xs font-semibold uppercase tracking-widest text-[var(--os-champagne-700)]">
          Logistics Configuration (No Courier APIs Connected)
        </p>
        <h1 className="mt-1 font-display text-3xl font-semibold">Shipping Settings</h1>
      </div>

      {!shipping.is_configured && (
        <StatusAlert
          tone="warning"
          message="Delivery coverage and courier partners are currently UNCONFIGURED. Do not advertise pan-India shipping until serviceable regions and courier rates are confirmed."
        />
      )}

      <StatusAlert
        tone={feedback.tone}
        message={feedback.message}
        onDismiss={() => setFeedback({ tone: 'info', message: '' })}
      />

      <form
        onSubmit={handleSave}
        className="space-y-4 rounded-[var(--radius-card)] border border-[var(--os-sand-200)] bg-[var(--os-white)] p-6 shadow-[var(--shadow-card)]"
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="block text-xs font-semibold uppercase">Dispatch Location</label>
            <input
              disabled={!canManage}
              value={shipping.dispatch_location || ''}
              onChange={(e) => setShipping((p) => ({ ...p, dispatch_location: e.target.value }))}
              className="mt-1 min-h-10 w-full rounded-[var(--radius-control)] border border-[var(--os-sand-200)] px-3 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold uppercase">Serviceable Coverage Mode</label>
            <select
              disabled={!canManage}
              value={shipping.serviceable_regions_mode}
              onChange={(e) =>
                setShipping((p) => ({ ...p, serviceable_regions_mode: e.target.value }))
              }
              className="mt-1 min-h-10 w-full rounded-[var(--radius-control)] border border-[var(--os-sand-200)] px-3 text-sm"
            >
              <option value="unconfigured">Unconfigured (Pending Courier)</option>
              <option value="selected_regions">Selected Regions / Pin Codes Only</option>
              <option value="all_india">All India (Confirmed)</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold uppercase">
              Standard Shipping Charge (INR ₹)
            </label>
            <input
              type="number"
              step="0.01"
              min="0"
              disabled={!canManage}
              value={shipping.standard_shipping_charge ?? 0}
              onChange={(e) =>
                setShipping((p) => ({ ...p, standard_shipping_charge: e.target.value }))
              }
              className="mt-1 min-h-10 w-full rounded-[var(--radius-control)] border border-[var(--os-sand-200)] px-3 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold uppercase">
              Free Shipping Threshold (INR ₹, optional)
            </label>
            <input
              type="number"
              step="0.01"
              min="0"
              disabled={!canManage}
              value={shipping.free_shipping_threshold ?? ''}
              onChange={(e) =>
                setShipping((p) => ({ ...p, free_shipping_threshold: e.target.value }))
              }
              className="mt-1 min-h-10 w-full rounded-[var(--radius-control)] border border-[var(--os-sand-200)] px-3 text-sm"
            />
          </div>
        </div>
        <div>
          <label className="block text-xs font-semibold uppercase">Return Address</label>
          <textarea
            rows={2}
            disabled={!canManage}
            value={shipping.return_address || ''}
            onChange={(e) => setShipping((p) => ({ ...p, return_address: e.target.value }))}
            className="mt-1 w-full rounded-[var(--radius-control)] border border-[var(--os-sand-200)] px-3 py-2 text-sm"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold uppercase">
            Serviceable Regions & Dispatch Notes
          </label>
          <textarea
            rows={2}
            disabled={!canManage}
            value={shipping.serviceable_regions_notes || ''}
            onChange={(e) =>
              setShipping((p) => ({ ...p, serviceable_regions_notes: e.target.value }))
            }
            className="mt-1 w-full rounded-[var(--radius-control)] border border-[var(--os-sand-200)] px-3 py-2 text-sm"
          />
        </div>

        {canManage && (
          <button
            type="submit"
            disabled={saving}
            className="min-h-10 rounded-full bg-[var(--os-charcoal-900)] px-6 text-xs font-semibold text-[var(--os-ivory-50)]"
          >
            {saving ? 'Saving...' : 'Save Shipping Settings'}
          </button>
        )}
      </form>
    </div>
  );
}
