import { useCallback, useEffect, useState } from 'react';
import { useAuth } from '../auth/AuthContext';
import { ImageUploadField } from '../components/ui/ImageUploadField';
import { LoadingState } from '../components/ui/LoadingState';
import { StatusAlert } from '../components/ui/StatusAlert';
import { fetchSingletonSetting, updateSingletonSetting } from '../services/businessService';
import { uploadStorageImage } from '../services/storageService';

export function BrandSettingsPage() {
  const { adminProfile, hasPermission } = useAuth();
  const canManage = hasPermission('settings.manage');

  const [brand, setBrand] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState({ tone: 'info', message: '' });

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      setBrand(await fetchSingletonSetting('brand_profile'));
    } catch (err) {
      setFeedback({ tone: 'error', message: err.message });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  async function handleAssetUpload(kind, file) {
    try {
      const up = await uploadStorageImage({
        bucket: 'brand-assets',
        folder: kind,
        file,
        replacePath: kind === 'logo' ? brand.logo_storage_path : brand.favicon_storage_path,
      });
      setBrand((p) =>
        kind === 'logo'
          ? { ...p, logo_url: up.publicUrl, logo_storage_path: up.storagePath }
          : { ...p, favicon_url: up.publicUrl, favicon_storage_path: up.storagePath },
      );
      setFeedback({ tone: 'success', message: `${kind} uploaded. Save Brand Profile to persist.` });
    } catch (err) {
      setFeedback({ tone: 'error', message: err.message });
    }
  }

  async function handleSave(e) {
    e.preventDefault();
    setSaving(true);
    try {
      await updateSingletonSetting(
        'brand_profile',
        {
          brand_name: brand.brand_name.trim(),
          tagline: brand.tagline || null,
          description: brand.description || null,
          logo_url: brand.logo_url || null,
          logo_storage_path: brand.logo_storage_path || null,
          favicon_url: brand.favicon_url || null,
          favicon_storage_path: brand.favicon_storage_path || null,
          support_email: brand.support_email || null,
          support_phone: brand.support_phone || null,
          whatsapp_number: brand.whatsapp_number || null,
          social_links: brand.social_links || {},
          updated_by: adminProfile?.id || null,
        },
        'brand_profile.updated',
      );
      setFeedback({ tone: 'success', message: 'Single-brand profile updated.' });
      loadData();
    } catch (err) {
      setFeedback({ tone: 'error', message: err.message });
    } finally {
      setSaving(false);
    }
  }

  if (loading || !brand) return <LoadingState label="Loading brand profile..." />;

  const social = brand.social_links || {};

  return (
    <div className="space-y-8">
      <div>
        <p className="text-xs font-semibold uppercase tracking-widest text-[var(--os-champagne-700)]">
          Single-Brand Identity
        </p>
        <h1 className="mt-1 font-display text-3xl font-semibold">OUTFIT SENSE Brand Profile</h1>
      </div>

      <StatusAlert
        tone={feedback.tone}
        message={feedback.message}
        onDismiss={() => setFeedback({ tone: 'info', message: '' })}
      />

      <form
        onSubmit={handleSave}
        className="space-y-5 rounded-[var(--radius-card)] border border-[var(--os-sand-200)] bg-[var(--os-white)] p-6 shadow-[var(--shadow-card)]"
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="block text-xs font-semibold uppercase">Brand Name</label>
            <input
              disabled={!canManage}
              value={brand.brand_name}
              onChange={(e) => setBrand((p) => ({ ...p, brand_name: e.target.value }))}
              className="mt-1 min-h-10 w-full rounded-[var(--radius-control)] border border-[var(--os-sand-200)] px-3 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold uppercase">Tagline</label>
            <input
              disabled={!canManage}
              value={brand.tagline || ''}
              onChange={(e) => setBrand((p) => ({ ...p, tagline: e.target.value }))}
              className="mt-1 min-h-10 w-full rounded-[var(--radius-control)] border border-[var(--os-sand-200)] px-3 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold uppercase">Support Email</label>
            <input
              type="email"
              disabled={!canManage}
              value={brand.support_email || ''}
              onChange={(e) => setBrand((p) => ({ ...p, support_email: e.target.value }))}
              className="mt-1 min-h-10 w-full rounded-[var(--radius-control)] border border-[var(--os-sand-200)] px-3 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold uppercase">Support Phone / WhatsApp</label>
            <input
              disabled={!canManage}
              value={brand.support_phone || ''}
              onChange={(e) => setBrand((p) => ({ ...p, support_phone: e.target.value }))}
              className="mt-1 min-h-10 w-full rounded-[var(--radius-control)] border border-[var(--os-sand-200)] px-3 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold uppercase">Instagram URL</label>
            <input
              disabled={!canManage}
              value={social.instagram || ''}
              onChange={(e) =>
                setBrand((p) => ({
                  ...p,
                  social_links: { ...social, instagram: e.target.value },
                }))
              }
              className="mt-1 min-h-10 w-full rounded-[var(--radius-control)] border border-[var(--os-sand-200)] px-3 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold uppercase">Facebook / Pinterest URL</label>
            <input
              disabled={!canManage}
              value={social.facebook || ''}
              onChange={(e) =>
                setBrand((p) => ({
                  ...p,
                  social_links: { ...social, facebook: e.target.value },
                }))
              }
              className="mt-1 min-h-10 w-full rounded-[var(--radius-control)] border border-[var(--os-sand-200)] px-3 text-sm"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold uppercase">Brand Description</label>
          <textarea
            rows={3}
            disabled={!canManage}
            value={brand.description || ''}
            onChange={(e) => setBrand((p) => ({ ...p, description: e.target.value }))}
            className="mt-1 w-full rounded-[var(--radius-control)] border border-[var(--os-sand-200)] px-3 py-2 text-sm"
          />
        </div>

        <div className="grid gap-6 sm:grid-cols-2">
          <ImageUploadField
            label="Brand Logo (clean SVG/PNG)"
            currentUrl={brand.logo_url}
            disabled={!canManage}
            onFileSelected={(f) => handleAssetUpload('logo', f)}
          />
          <ImageUploadField
            label="Favicon"
            currentUrl={brand.favicon_url}
            disabled={!canManage}
            onFileSelected={(f) => handleAssetUpload('favicon', f)}
          />
        </div>

        {canManage && (
          <button
            type="submit"
            disabled={saving}
            className="min-h-10 rounded-full bg-[var(--os-charcoal-900)] px-6 text-xs font-semibold text-[var(--os-ivory-50)]"
          >
            {saving ? 'Saving...' : 'Save Brand Profile'}
          </button>
        )}
      </form>
    </div>
  );
}
