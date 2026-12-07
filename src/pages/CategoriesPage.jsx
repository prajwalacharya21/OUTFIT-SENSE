import { useCallback, useEffect, useState } from 'react';
import { useAuth } from '../auth/AuthContext';
import { ImageUploadField } from '../components/ui/ImageUploadField';
import { LoadingState } from '../components/ui/LoadingState';
import { StatusAlert } from '../components/ui/StatusAlert';
import { slugify } from '../lib/format';
import { validateSlug } from '../lib/validators';
import { fetchCatalogueLookups, saveCategory } from '../services/catalogueService';
import { uploadStorageImage } from '../services/storageService';

export function CategoriesPage() {
  const { hasPermission } = useAuth();
  const canWrite = hasPermission('catalogue.write');

  const [categories, setCategories] = useState([]);
  const [collections, setCollections] = useState([]);
  const [loading, setLoading] = useState(true);
  const [feedback, setFeedback] = useState({ tone: 'info', message: '' });

  const [name, setName] = useState('');
  const [slug, setSlug] = useState('');
  const [parentId, setParentId] = useState('');
  const [displayOrder, setDisplayOrder] = useState('0');
  const [imageUrl, setImageUrl] = useState('');
  const [imagePath, setImagePath] = useState('');
  const [saving, setSaving] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const l = await fetchCatalogueLookups();
      setCategories(l.categories);
      setCollections(l.collections);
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
    const err = validateSlug(slug);
    if (err) return setFeedback({ tone: 'error', message: err });
    setSaving(true);
    try {
      await saveCategory({
        name: name.trim(),
        slug: slug.trim(),
        parent_id: parentId || null,
        display_order: Number(displayOrder) || 0,
        image_url: imageUrl || null,
        image_storage_path: imagePath || null,
        is_active: true,
      });
      setName('');
      setSlug('');
      setParentId('');
      setImageUrl('');
      setImagePath('');
      setFeedback({ tone: 'success', message: 'Category created.' });
      loadData();
    } catch (saveErr) {
      setFeedback({ tone: 'error', message: saveErr.message });
    } finally {
      setSaving(false);
    }
  }

  async function handleImageUpload(file) {
    try {
      const up = await uploadStorageImage({
        bucket: 'product-media',
        folder: 'categories',
        file,
        replacePath: imagePath || null,
      });
      setImageUrl(up.publicUrl);
      setImagePath(up.storagePath);
    } catch (err) {
      setFeedback({ tone: 'error', message: err.message });
    }
  }

  if (loading) return <LoadingState label="Loading categories..." />;

  const roots = categories.filter((c) => !c.parent_id);

  return (
    <div className="space-y-8">
      <div>
        <p className="text-xs font-semibold uppercase tracking-widest text-[var(--os-champagne-700)]">
          Taxonomy & Collections
        </p>
        <h1 className="mt-1 font-display text-3xl font-semibold">
          Categories, Subcategories & Collections
        </h1>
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
          <h2 className="font-display text-2xl font-semibold">Add Category or Subcategory</h2>
          <div className="grid gap-4 sm:grid-cols-4">
            <input
              required
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                setSlug(slugify(e.target.value));
              }}
              placeholder="Category Name"
              className="min-h-10 rounded-[var(--radius-control)] border border-[var(--os-sand-200)] px-3 text-sm"
            />
            <input
              required
              value={slug}
              onChange={(e) => setSlug(slugify(e.target.value))}
              placeholder="slug"
              className="min-h-10 rounded-[var(--radius-control)] border border-[var(--os-sand-200)] px-3 text-sm"
            />
            <select
              value={parentId}
              onChange={(e) => setParentId(e.target.value)}
              className="min-h-10 rounded-[var(--radius-control)] border border-[var(--os-sand-200)] px-3 text-sm"
            >
              <option value="">Top-Level Category</option>
              {roots.map((r) => (
                <option key={r.id} value={r.id}>
                  Subcategory of {r.name}
                </option>
              ))}
            </select>
            <input
              type="number"
              min="0"
              value={displayOrder}
              onChange={(e) => setDisplayOrder(e.target.value)}
              placeholder="Order"
              className="min-h-10 rounded-[var(--radius-control)] border border-[var(--os-sand-200)] px-3 text-sm"
            />
          </div>
          <ImageUploadField
            label="Category Thumbnail (optional)"
            currentUrl={imageUrl}
            onFileSelected={handleImageUpload}
          />
          <button
            type="submit"
            disabled={saving}
            className="min-h-10 rounded-full bg-[var(--os-charcoal-900)] px-5 text-xs font-semibold text-[var(--os-ivory-50)]"
          >
            {saving ? 'Saving...' : 'Save Category'}
          </button>
        </form>
      )}

      <div className="grid gap-6 lg:grid-cols-2">
        <section className="rounded-[var(--radius-card)] border border-[var(--os-sand-200)] bg-[var(--os-white)] p-6 shadow-[var(--shadow-card)]">
          <h2 className="font-display text-2xl font-semibold">Category Tree</h2>
          <div className="mt-4 space-y-4">
            {roots.map((root) => {
              const children = categories.filter((c) => c.parent_id === root.id);
              return (
                <div key={root.id} className="rounded-xl border border-[var(--os-sand-200)] p-4">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold">
                      {root.name}{' '}
                      <span className="text-xs text-[var(--os-stone-600)]">(/{root.slug})</span>
                    </span>
                    {canWrite && (
                      <button
                        type="button"
                        onClick={() =>
                          saveCategory({ is_active: !root.is_active }, root.id).then(loadData)
                        }
                        className="text-xs font-semibold underline"
                      >
                        {root.is_active ? 'Active' : 'Inactive'}
                      </button>
                    )}
                  </div>
                  {children.length > 0 && (
                    <ul className="mt-2 space-y-1 pl-4 text-xs text-[var(--os-charcoal-700)]">
                      {children.map((sub) => (
                        <li key={sub.id} className="flex items-center justify-between">
                          <span>↳ {sub.name}</span>
                          {canWrite && (
                            <button
                              type="button"
                              onClick={() =>
                                saveCategory({ is_active: !sub.is_active }, sub.id).then(loadData)
                              }
                              className="underline"
                            >
                              {sub.is_active ? 'Active' : 'Inactive'}
                            </button>
                          )}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              );
            })}
          </div>
        </section>

        <section className="rounded-[var(--radius-card)] border border-[var(--os-sand-200)] bg-[var(--os-white)] p-6 shadow-[var(--shadow-card)]">
          <h2 className="font-display text-2xl font-semibold">Collections</h2>
          <ul className="mt-4 divide-y divide-[var(--os-sand-200)] text-sm">
            {collections.map((col) => (
              <li key={col.id} className="flex items-center justify-between py-3">
                <span>
                  <strong>{col.name}</strong>{' '}
                  <span className="text-xs text-[var(--os-stone-600)]">(/{col.slug})</span>
                </span>
                <span className="text-xs font-semibold">
                  {col.is_active ? 'Active' : 'Inactive'}
                </span>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </div>
  );
}
