import { useCallback, useEffect, useState } from 'react';
import { useAuth } from '../auth/AuthContext';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';
import { ImageUploadField } from '../components/ui/ImageUploadField';
import { LoadingState } from '../components/ui/LoadingState';
import { StatusAlert } from '../components/ui/StatusAlert';
import { deleteBanner, fetchBanners, saveBanner } from '../services/businessService';
import { removeStorageImage, uploadStorageImage } from '../services/storageService';

export function BannersPage() {
  const { adminProfile, hasPermission } = useAuth();
  const canWrite = hasPermission('banners.write');

  const [banners, setBanners] = useState([]);
  const [loading, setLoading] = useState(true);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [feedback, setFeedback] = useState({ tone: 'info', message: '' });

  const [form, setForm] = useState({
    title: '',
    subtitle: '',
    desktop_image_url: '',
    desktop_storage_path: '',
    mobile_image_url: '',
    mobile_storage_path: '',
    cta_text: '',
    cta_destination: '',
    display_order: '0',
    is_active: false,
  });

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      setBanners(await fetchBanners());
    } catch (err) {
      setFeedback({ tone: 'error', message: err.message });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  async function handleUpload(field, file) {
    try {
      const up = await uploadStorageImage({
        bucket: 'banners',
        folder: field,
        file,
        replacePath:
          field === 'desktop' ? form.desktop_storage_path || null : form.mobile_storage_path || null,
      });
      if (field === 'desktop') {
        setForm((p) => ({
          ...p,
          desktop_image_url: up.publicUrl,
          desktop_storage_path: up.storagePath,
        }));
      } else {
        setForm((p) => ({
          ...p,
          mobile_image_url: up.publicUrl,
          mobile_storage_path: up.storagePath,
        }));
      }
    } catch (err) {
      setFeedback({ tone: 'error', message: err.message });
    }
  }

  async function handleSave(e) {
    e.preventDefault();
    if (!form.title.trim() || !form.desktop_image_url) {
      return setFeedback({ tone: 'error', message: 'Banner title and desktop image are required.' });
    }
    try {
      await saveBanner({
        ...form,
        title: form.title.trim(),
        subtitle: form.subtitle.trim() || null,
        display_order: Number(form.display_order) || 0,
        created_by: adminProfile?.id || null,
      });
      setForm({
        title: '',
        subtitle: '',
        desktop_image_url: '',
        desktop_storage_path: '',
        mobile_image_url: '',
        mobile_storage_path: '',
        cta_text: '',
        cta_destination: '',
        display_order: '0',
        is_active: false,
      });
      setFeedback({ tone: 'success', message: 'Banner created.' });
      loadData();
    } catch (err) {
      setFeedback({ tone: 'error', message: err.message });
    }
  }

  async function confirmDelete() {
    if (!deleteTarget) return;
    try {
      if (deleteTarget.desktop_storage_path) {
        await removeStorageImage('banners', deleteTarget.desktop_storage_path).catch(() => {});
      }
      if (deleteTarget.mobile_storage_path) {
        await removeStorageImage('banners', deleteTarget.mobile_storage_path).catch(() => {});
      }
      await deleteBanner(deleteTarget.id, deleteTarget.title);
      setDeleteTarget(null);
      loadData();
    } catch (err) {
      setFeedback({ tone: 'error', message: err.message });
    }
  }

  if (loading) return <LoadingState label="Loading banners..." />;

  return (
    <div className="space-y-8">
      <div>
        <p className="text-xs font-semibold uppercase tracking-widest text-[var(--os-champagne-700)]">
          Admin Content Management
        </p>
        <h1 className="mt-1 font-display text-3xl font-semibold">Promotional Banners</h1>
      </div>

      <StatusAlert
        tone={feedback.tone}
        message={feedback.message}
        onDismiss={() => setFeedback({ tone: 'info', message: '' })}
      />

      {canWrite && (
        <form
          onSubmit={handleSave}
          className="space-y-4 rounded-[var(--radius-card)] border border-[var(--os-sand-200)] bg-[var(--os-white)] p-6 shadow-[var(--shadow-card)]"
        >
          <h2 className="font-display text-2xl font-semibold">Add Banner</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <input
              required
              value={form.title}
              onChange={(e) => setForm((p) => ({ ...p, title: e.target.value }))}
              placeholder="Banner Heading"
              className="min-h-10 rounded-[var(--radius-control)] border border-[var(--os-sand-200)] px-3 text-sm"
            />
            <input
              value={form.subtitle}
              onChange={(e) => setForm((p) => ({ ...p, subtitle: e.target.value }))}
              placeholder="Subtitle (optional)"
              className="min-h-10 rounded-[var(--radius-control)] border border-[var(--os-sand-200)] px-3 text-sm"
            />
            <input
              value={form.cta_text}
              onChange={(e) => setForm((p) => ({ ...p, cta_text: e.target.value }))}
              placeholder="CTA Button Text"
              className="min-h-10 rounded-[var(--radius-control)] border border-[var(--os-sand-200)] px-3 text-sm"
            />
            <input
              value={form.cta_destination}
              onChange={(e) => setForm((p) => ({ ...p, cta_destination: e.target.value }))}
              placeholder="Destination Path (e.g. /collections/festive)"
              className="min-h-10 rounded-[var(--radius-control)] border border-[var(--os-sand-200)] px-3 text-sm"
            />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <ImageUploadField
              label="Desktop Banner Image"
              currentUrl={form.desktop_image_url}
              onFileSelected={(f) => handleUpload('desktop', f)}
            />
            <ImageUploadField
              label="Mobile Banner Image (optional)"
              currentUrl={form.mobile_image_url}
              onFileSelected={(f) => handleUpload('mobile', f)}
            />
          </div>
          <button
            type="submit"
            className="min-h-10 rounded-full bg-[var(--os-charcoal-900)] px-5 text-xs font-semibold text-[var(--os-ivory-50)]"
          >
            Save Banner
          </button>
        </form>
      )}

      <section className="grid gap-4 sm:grid-cols-2">
        {banners.length === 0 ? (
          <p className="text-sm text-[var(--os-stone-600)]">No banners configured yet.</p>
        ) : (
          banners.map((b) => (
            <article
              key={b.id}
              className="rounded-[var(--radius-card)] border border-[var(--os-sand-200)] bg-[var(--os-white)] p-5 shadow-[var(--shadow-card)]"
            >
              <img
                src={b.desktop_image_url}
                alt={b.title}
                className="h-40 w-full rounded-lg object-cover"
              />
              <div className="mt-3 flex items-start justify-between gap-2">
                <div>
                  <h3 className="font-display text-xl font-semibold">{b.title}</h3>
                  {b.subtitle && <p className="text-xs text-[var(--os-stone-600)]">{b.subtitle}</p>}
                </div>
                <span className="rounded-full bg-[var(--os-beige-100)] px-2.5 py-0.5 text-xs font-semibold">
                  {b.is_active ? 'Active' : 'Inactive'}
                </span>
              </div>
              {canWrite && (
                <div className="mt-3 flex gap-4 text-xs font-semibold">
                  <button
                    type="button"
                    onClick={() => saveBanner({ is_active: !b.is_active }, b.id).then(loadData)}
                    className="underline"
                  >
                    {b.is_active ? 'Deactivate' : 'Activate'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeleteTarget(b)}
                    className="text-[var(--os-error)] underline"
                  >
                    Delete
                  </button>
                </div>
              )}
            </article>
          ))
        )}
      </section>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Banner?"
        message={`Delete "${deleteTarget?.title}" and remove its images from Supabase Storage?`}
        confirmLabel="Delete Banner"
        onConfirm={confirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
