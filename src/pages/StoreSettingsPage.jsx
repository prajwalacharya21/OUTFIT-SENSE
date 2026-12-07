import { useCallback, useEffect, useState } from 'react';
import { useAuth } from '../auth/AuthContext';
import { LoadingState } from '../components/ui/LoadingState';
import { StatusAlert } from '../components/ui/StatusAlert';
import { fetchSingletonSetting, updateSingletonSetting } from '../services/businessService';

export function StoreSettingsPage() {
  const { adminProfile, hasPermission } = useAuth();
  const canManage = hasPermission('settings.manage');

  const [settings, setSettings] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState({ tone: 'info', message: '' });

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      setSettings(await fetchSingletonSetting('store_settings'));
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
        'store_settings',
        {
          store_name: settings.store_name.trim(),
          support_email: settings.support_email || null,
          support_phone: settings.support_phone || null,
          whatsapp_contact: settings.whatsapp_contact || null,
          store_address: settings.store_address || null,
          default_seo_title: settings.default_seo_title || null,
          default_seo_description: settings.default_seo_description || null,
          announcement_text: settings.announcement_text || null,
          announcement_active: Boolean(settings.announcement_active),
          updated_by: adminProfile?.id || null,
        },
        'store_settings.updated',
      );
      setFeedback({ tone: 'success', message: 'Website settings saved.' });
      loadData();
    } catch (err) {
      setFeedback({ tone: 'error', message: err.message });
    } finally {
      setSaving(false);
    }
  }

  if (loading || !settings) return <LoadingState label="Loading website settings..." />;

  return (
    <div className="space-y-8">
      <div>
        <p className="text-xs font-semibold uppercase tracking-widest text-[var(--os-champagne-700)]">
          Global Store Configuration
        </p>
        <h1 className="mt-1 font-display text-3xl font-semibold">Website Settings</h1>
      </div>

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
            <label className="block text-xs font-semibold uppercase">Store Name</label>
            <input
              disabled={!canManage}
              value={settings.store_name}
              onChange={(e) => setSettings((p) => ({ ...p, store_name: e.target.value }))}
              className="mt-1 min-h-10 w-full rounded-[var(--radius-control)] border border-[var(--os-sand-200)] px-3 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold uppercase">Currency</label>
            <input
              disabled
              value={`${settings.currency_code} (${settings.currency_symbol})`}
              className="mt-1 min-h-10 w-full rounded-[var(--radius-control)] border border-[var(--os-sand-200)] bg-[var(--os-beige-100)] px-3 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold uppercase">Support Email</label>
            <input
              type="email"
              disabled={!canManage}
              value={settings.support_email || ''}
              onChange={(e) => setSettings((p) => ({ ...p, support_email: e.target.value }))}
              className="mt-1 min-h-10 w-full rounded-[var(--radius-control)] border border-[var(--os-sand-200)] px-3 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold uppercase">Phone Number</label>
            <input
              disabled={!canManage}
              value={settings.support_phone || ''}
              onChange={(e) => setSettings((p) => ({ ...p, support_phone: e.target.value }))}
              className="mt-1 min-h-10 w-full rounded-[var(--radius-control)] border border-[var(--os-sand-200)] px-3 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold uppercase">WhatsApp Contact</label>
            <input
              disabled={!canManage}
              value={settings.whatsapp_contact || ''}
              onChange={(e) => setSettings((p) => ({ ...p, whatsapp_contact: e.target.value }))}
              className="mt-1 min-h-10 w-full rounded-[var(--radius-control)] border border-[var(--os-sand-200)] px-3 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold uppercase">Store Address</label>
            <input
              disabled={!canManage}
              value={settings.store_address || ''}
              onChange={(e) => setSettings((p) => ({ ...p, store_address: e.target.value }))}
              className="mt-1 min-h-10 w-full rounded-[var(--radius-control)] border border-[var(--os-sand-200)] px-3 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold uppercase">Default SEO Title</label>
            <input
              disabled={!canManage}
              value={settings.default_seo_title || ''}
              onChange={(e) => setSettings((p) => ({ ...p, default_seo_title: e.target.value }))}
              className="mt-1 min-h-10 w-full rounded-[var(--radius-control)] border border-[var(--os-sand-200)] px-3 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold uppercase">Default SEO Description</label>
            <input
              disabled={!canManage}
              value={settings.default_seo_description || ''}
              onChange={(e) =>
                setSettings((p) => ({ ...p, default_seo_description: e.target.value }))
              }
              className="mt-1 min-h-10 w-full rounded-[var(--radius-control)] border border-[var(--os-sand-200)] px-3 text-sm"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="block text-xs font-semibold uppercase">Announcement Bar Text</label>
            <input
              disabled={!canManage}
              value={settings.announcement_text || ''}
              onChange={(e) => setSettings((p) => ({ ...p, announcement_text: e.target.value }))}
              className="mt-1 min-h-10 w-full rounded-[var(--radius-control)] border border-[var(--os-sand-200)] px-3 text-sm"
            />
            <label className="mt-2 inline-flex items-center gap-2 text-xs font-medium">
              <input
                type="checkbox"
                disabled={!canManage}
                checked={Boolean(settings.announcement_active)}
                onChange={(e) =>
                  setSettings((p) => ({ ...p, announcement_active: e.target.checked }))
                }
              />
              Show announcement bar when storefront launches
            </label>
          </div>
        </div>

        {canManage && (
          <button
            type="submit"
            disabled={saving}
            className="min-h-10 rounded-full bg-[var(--os-charcoal-900)] px-6 text-xs font-semibold text-[var(--os-ivory-50)]"
          >
            {saving ? 'Saving...' : 'Save Website Settings'}
          </button>
        )}
      </form>
    </div>
  );
}
