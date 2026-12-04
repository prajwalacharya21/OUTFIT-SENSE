'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { formatInrFromPaise } from '@/lib/format';
import { StatusMessage } from './StatusMessage';

interface ProductDetailProps {
  product: {
    id: string;
    categoryId: string;
    name: string;
    slug: string;
    description: string;
    fabric: string | null;
    careInstructions: string | null;
    occasionTags: string[];
    basePricePaise: number;
    discountPricePaise: number | null;
    status: 'DRAFT' | 'ACTIVE' | 'ARCHIVED';
    seoTitle: string | null;
    seoDescription: string | null;
    collections: Array<{ collectionId: string }>;
    images: Array<{
      id: string;
      url: string;
      altText: string;
      isPrimary: boolean;
      colour: { name: string } | null;
    }>;
    variants: Array<{
      id: string;
      sku: string;
      size: { code: string; label: string };
      colour: { name: string };
      priceOverridePaise: number | null;
      isActive: boolean;
      inventory: { onHand: number; reserved: number } | null;
    }>;
  };
  categories: Array<{ id: string; name: string }>;
  collections: Array<{ id: string; name: string }>;
  sizes: Array<{ id: string; code: string; label: string }>;
  colours: Array<{ id: string; name: string }>;
  canWrite: boolean;
}

export function ProductDetailManager({
  product,
  categories,
  collections,
  sizes,
  colours,
  canWrite,
}: ProductDetailProps) {
  const router = useRouter();
  const [feedback, setFeedback] = useState<{ tone: 'error' | 'success'; text: string } | null>(
    null,
  );

  // Product edit state
  const [name, setName] = useState(product.name);
  const [slug, setSlug] = useState(product.slug);
  const [categoryId, setCategoryId] = useState(product.categoryId);
  const [description, setDescription] = useState(product.description);
  const [fabric, setFabric] = useState(product.fabric ?? '');
  const [careInstructions, setCareInstructions] = useState(product.careInstructions ?? '');
  const [occasionInput, setOccasionInput] = useState(product.occasionTags.join(', '));
  const [baseInr, setBaseInr] = useState(String(product.basePricePaise / 100));
  const [discountInr, setDiscountInr] = useState(
    product.discountPricePaise ? String(product.discountPricePaise / 100) : '',
  );
  const [status, setStatus] = useState(product.status);
  const [seoTitle, setSeoTitle] = useState(product.seoTitle ?? '');
  const [seoDescription, setSeoDescription] = useState(product.seoDescription ?? '');
  const [collectionIds, setCollectionIds] = useState<string[]>(
    product.collections.map((c) => c.collectionId),
  );
  const [savingProduct, setSavingProduct] = useState(false);

  // New variant state
  const [sku, setSku] = useState('');
  const [sizeId, setSizeId] = useState(sizes[0]?.id ?? '');
  const [colourId, setColourId] = useState(colours[0]?.id ?? '');
  const [initialStock, setInitialStock] = useState('0');
  const [addingVariant, setAddingVariant] = useState(false);

  // New image state
  const [imgUrl, setImgUrl] = useState('');
  const [imgAlt, setImgAlt] = useState('');
  const [imgPrimary, setImgPrimary] = useState(false);
  const [addingImage, setAddingImage] = useState(false);

  // Delete confirmation state
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);

  async function handleSaveProduct(e: React.FormEvent) {
    e.preventDefault();
    setFeedback(null);
    setSavingProduct(true);
    try {
      const res = await fetch(`/api/admin/products/${product.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          categoryId,
          name: name.trim(),
          slug: slug.trim(),
          description: description.trim(),
          fabric: fabric.trim(),
          careInstructions: careInstructions.trim(),
          occasionTags: occasionInput
            .split(',')
            .map((t) => t.trim())
            .filter(Boolean),
          basePricePaise: Math.round(Number(baseInr) * 100),
          discountPricePaise: discountInr.trim() ? Math.round(Number(discountInr) * 100) : null,
          status,
          seoTitle: seoTitle.trim(),
          seoDescription: seoDescription.trim(),
          collectionIds,
        }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setFeedback({ tone: 'error', text: data.error ?? 'Failed to save product.' });
        return;
      }
      setFeedback({ tone: 'success', text: 'Product updated successfully.' });
      router.refresh();
    } catch {
      setFeedback({ tone: 'error', text: 'Network error while updating product.' });
    } finally {
      setSavingProduct(false);
    }
  }

  async function handleAddVariant(e: React.FormEvent) {
    e.preventDefault();
    setFeedback(null);
    setAddingVariant(true);
    try {
      const res = await fetch(`/api/admin/products/${product.id}/variants`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          sku: sku.trim(),
          sizeId,
          colourId,
          initialOnHand: Number(initialStock) || 0,
        }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setFeedback({ tone: 'error', text: data.error ?? 'Could not add variant.' });
        return;
      }
      setSku('');
      setInitialStock('0');
      setFeedback({ tone: 'success', text: 'Variant added with initial stock.' });
      router.refresh();
    } catch {
      setFeedback({ tone: 'error', text: 'Network error while adding variant.' });
    } finally {
      setAddingVariant(false);
    }
  }

  async function handleAddImage(e: React.FormEvent) {
    e.preventDefault();
    setFeedback(null);
    setAddingImage(true);
    try {
      const res = await fetch(`/api/admin/products/${product.id}/images`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          url: imgUrl.trim(),
          altText: imgAlt.trim(),
          isPrimary: imgPrimary,
        }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setFeedback({ tone: 'error', text: data.error ?? 'Could not add product image.' });
        return;
      }
      setImgUrl('');
      setImgAlt('');
      setImgPrimary(false);
      setFeedback({ tone: 'success', text: 'Product image recorded.' });
      router.refresh();
    } catch {
      setFeedback({ tone: 'error', text: 'Network error while adding image.' });
    } finally {
      setAddingImage(false);
    }
  }

  async function handleDeleteImage(imageId: string) {
    setFeedback(null);
    const res = await fetch(`/api/admin/products/${product.id}/images?imageId=${imageId}`, {
      method: 'DELETE',
    });
    if (res.ok) {
      setFeedback({ tone: 'success', text: 'Image removed.' });
      router.refresh();
    } else {
      setFeedback({ tone: 'error', text: 'Could not remove image.' });
    }
  }

  async function handleDeleteProduct() {
    setDeleting(true);
    setFeedback(null);
    try {
      const res = await fetch(`/api/admin/products/${product.id}`, { method: 'DELETE' });
      const data = (await res.json()) as { archivedOnly?: boolean; error?: string };
      if (!res.ok) {
        setFeedback({ tone: 'error', text: data.error ?? 'Could not delete product.' });
        return;
      }
      if (data.archivedOnly) {
        setFeedback({
          tone: 'success',
          text: 'Product has existing order history and was safely ARCHIVED instead of deleted.',
        });
        setConfirmDelete(false);
        router.refresh();
      } else {
        router.push('/admin/catalogue');
        router.refresh();
      }
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <Link href="/admin/catalogue" className="text-xs font-semibold underline">
            ← Back to Catalogue
          </Link>
          <h1 className="mt-2 font-display text-3xl font-semibold">{product.name}</h1>
        </div>

        {canWrite && (
          <div>
            {!confirmDelete ? (
              <button
                type="button"
                onClick={() => setConfirmDelete(true)}
                className="min-h-10 rounded-full border border-[var(--os-error)] px-4 py-2 text-xs font-semibold text-[var(--os-error)] hover:bg-[#fdf3f2]"
              >
                Delete / Archive Product
              </button>
            ) : (
              <div className="flex items-center gap-2 rounded-full border border-[var(--os-error)] bg-[#fdf3f2] px-4 py-1.5">
                <span className="text-xs font-semibold text-[var(--os-error)]">Confirm?</span>
                <button
                  type="button"
                  disabled={deleting}
                  onClick={handleDeleteProduct}
                  className="rounded-full bg-[var(--os-error)] px-3 py-1 text-xs font-semibold text-white"
                >
                  {deleting ? 'Processing...' : 'Yes, Proceed'}
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmDelete(false)}
                  className="text-xs font-semibold underline"
                >
                  Cancel
                </button>
              </div>
            )}
          </div>
        )}
      </div>

      {feedback && <StatusMessage tone={feedback.tone} message={feedback.text} />}

      {/* Product Core Form */}
      <form
        onSubmit={handleSaveProduct}
        className="space-y-4 rounded-[var(--radius-card)] border border-[var(--os-sand-200)] bg-[var(--os-white)] p-6 shadow-[var(--shadow-card)]"
      >
        <h2 className="font-display text-2xl font-semibold">Product Details & Merchandising</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="edit-name" className="block text-xs font-semibold uppercase">
              Name
            </label>
            <input
              id="edit-name"
              disabled={!canWrite}
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="mt-1 min-h-11 w-full rounded-[var(--radius-control)] border border-[var(--os-sand-200)] px-3 text-sm"
            />
          </div>
          <div>
            <label htmlFor="edit-slug" className="block text-xs font-semibold uppercase">
              Slug
            </label>
            <input
              id="edit-slug"
              disabled={!canWrite}
              value={slug}
              onChange={(e) => setSlug(e.target.value)}
              className="mt-1 min-h-11 w-full rounded-[var(--radius-control)] border border-[var(--os-sand-200)] px-3 text-sm"
            />
          </div>
          <div>
            <label htmlFor="edit-cat" className="block text-xs font-semibold uppercase">
              Category
            </label>
            <select
              id="edit-cat"
              disabled={!canWrite}
              value={categoryId}
              onChange={(e) => setCategoryId(e.target.value)}
              className="mt-1 min-h-11 w-full rounded-[var(--radius-control)] border border-[var(--os-sand-200)] px-3 text-sm"
            >
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="edit-status" className="block text-xs font-semibold uppercase">
              Status
            </label>
            <select
              id="edit-status"
              disabled={!canWrite}
              value={status}
              onChange={(e) => setStatus(e.target.value as 'DRAFT' | 'ACTIVE' | 'ARCHIVED')}
              className="mt-1 min-h-11 w-full rounded-[var(--radius-control)] border border-[var(--os-sand-200)] px-3 text-sm"
            >
              <option value="DRAFT">DRAFT</option>
              <option value="ACTIVE">ACTIVE</option>
              <option value="ARCHIVED">ARCHIVED</option>
            </select>
          </div>
          <div>
            <label htmlFor="edit-base" className="block text-xs font-semibold uppercase">
              Base Price (INR ₹)
            </label>
            <input
              id="edit-base"
              type="number"
              disabled={!canWrite}
              value={baseInr}
              onChange={(e) => setBaseInr(e.target.value)}
              className="mt-1 min-h-11 w-full rounded-[var(--radius-control)] border border-[var(--os-sand-200)] px-3 text-sm"
            />
          </div>
          <div>
            <label htmlFor="edit-disc" className="block text-xs font-semibold uppercase">
              Discount Price (INR ₹, optional)
            </label>
            <input
              id="edit-disc"
              type="number"
              disabled={!canWrite}
              value={discountInr}
              onChange={(e) => setDiscountInr(e.target.value)}
              className="mt-1 min-h-11 w-full rounded-[var(--radius-control)] border border-[var(--os-sand-200)] px-3 text-sm"
            />
          </div>
          <div>
            <label htmlFor="edit-fabric" className="block text-xs font-semibold uppercase">
              Fabric
            </label>
            <input
              id="edit-fabric"
              disabled={!canWrite}
              value={fabric}
              onChange={(e) => setFabric(e.target.value)}
              className="mt-1 min-h-11 w-full rounded-[var(--radius-control)] border border-[var(--os-sand-200)] px-3 text-sm"
            />
          </div>
          <div>
            <label htmlFor="edit-care" className="block text-xs font-semibold uppercase">
              Care Instructions
            </label>
            <input
              id="edit-care"
              disabled={!canWrite}
              value={careInstructions}
              onChange={(e) => setCareInstructions(e.target.value)}
              className="mt-1 min-h-11 w-full rounded-[var(--radius-control)] border border-[var(--os-sand-200)] px-3 text-sm"
            />
          </div>
          <div className="sm:col-span-2">
            <label htmlFor="edit-occasions" className="block text-xs font-semibold uppercase">
              Occasion Tags (comma-separated)
            </label>
            <input
              id="edit-occasions"
              disabled={!canWrite}
              value={occasionInput}
              onChange={(e) => setOccasionInput(e.target.value)}
              className="mt-1 min-h-11 w-full rounded-[var(--radius-control)] border border-[var(--os-sand-200)] px-3 text-sm"
            />
          </div>
          <div className="sm:col-span-2">
            <label htmlFor="edit-desc" className="block text-xs font-semibold uppercase">
              Description
            </label>
            <textarea
              id="edit-desc"
              rows={3}
              disabled={!canWrite}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="mt-1 w-full rounded-[var(--radius-control)] border border-[var(--os-sand-200)] px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label htmlFor="edit-seo-title" className="block text-xs font-semibold uppercase">
              SEO Title
            </label>
            <input
              id="edit-seo-title"
              disabled={!canWrite}
              value={seoTitle}
              onChange={(e) => setSeoTitle(e.target.value)}
              className="mt-1 min-h-11 w-full rounded-[var(--radius-control)] border border-[var(--os-sand-200)] px-3 text-sm"
            />
          </div>
          <div>
            <label htmlFor="edit-seo-desc" className="block text-xs font-semibold uppercase">
              SEO Meta Description
            </label>
            <input
              id="edit-seo-desc"
              disabled={!canWrite}
              value={seoDescription}
              onChange={(e) => setSeoDescription(e.target.value)}
              className="mt-1 min-h-11 w-full rounded-[var(--radius-control)] border border-[var(--os-sand-200)] px-3 text-sm"
            />
          </div>
        </div>

        <div className="flex flex-wrap gap-3 pt-1">
          {collections.map((col) => (
            <label key={col.id} className="inline-flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                disabled={!canWrite}
                checked={collectionIds.includes(col.id)}
                onChange={(e) =>
                  setCollectionIds((prev) =>
                    e.target.checked ? [...prev, col.id] : prev.filter((id) => id !== col.id),
                  )
                }
              />
              {col.name}
            </label>
          ))}
        </div>

        {canWrite && (
          <button
            type="submit"
            disabled={savingProduct}
            className="inline-flex min-h-11 items-center rounded-full bg-[var(--os-charcoal-900)] px-6 py-2.5 text-sm font-semibold text-[var(--os-ivory-50)] disabled:opacity-60"
          >
            {savingProduct ? 'Saving...' : 'Save Product Changes'}
          </button>
        )}
      </form>

      {/* Variants Section */}
      <section className="rounded-[var(--radius-card)] border border-[var(--os-sand-200)] bg-[var(--os-white)] p-6 shadow-[var(--shadow-card)]">
        <h2 className="font-display text-2xl font-semibold">
          Size & Colour Variants ({product.variants.length})
        </h2>

        {product.variants.length === 0 ? (
          <p className="mt-3 text-sm text-[var(--os-stone-600)]">
            No variants added yet. Add at least one Size × Colour SKU below.
          </p>
        ) : (
          <div className="mt-4 overflow-x-auto">
            <table className="w-full min-w-[540px] text-left text-sm">
              <thead>
                <tr className="border-b border-[var(--os-sand-200)] text-xs uppercase text-[var(--os-stone-600)]">
                  <th className="py-2.5 pr-4">SKU</th>
                  <th className="py-2.5 pr-4">Size</th>
                  <th className="py-2.5 pr-4">Colour</th>
                  <th className="py-2.5 pr-4">Effective Price</th>
                  <th className="py-2.5 pr-4">On Hand / Reserved</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--os-sand-200)]">
                {product.variants.map((v) => (
                  <tr key={v.id}>
                    <td className="py-3 pr-4 font-mono text-xs font-semibold">{v.sku}</td>
                    <td className="py-3 pr-4">{v.size.code}</td>
                    <td className="py-3 pr-4">{v.colour.name}</td>
                    <td className="py-3 pr-4">
                      {formatInrFromPaise(
                        v.priceOverridePaise ??
                          product.discountPricePaise ??
                          product.basePricePaise,
                      )}
                    </td>
                    <td className="py-3 pr-4">
                      {v.inventory?.onHand ?? 0} on hand / {v.inventory?.reserved ?? 0} reserved
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {canWrite && (
          <form
            onSubmit={handleAddVariant}
            className="mt-5 grid gap-3 border-t border-[var(--os-sand-200)] pt-5 sm:grid-cols-5"
          >
            <input
              aria-label="Variant SKU"
              value={sku}
              onChange={(e) => setSku(e.target.value)}
              placeholder="SKU (e.g. OS-DR-S-IVR)"
              required
              className="min-h-10 rounded-[var(--radius-control)] border border-[var(--os-sand-200)] px-3 text-sm sm:col-span-2"
            />
            <select
              aria-label="Variant size"
              value={sizeId}
              onChange={(e) => setSizeId(e.target.value)}
              className="min-h-10 rounded-[var(--radius-control)] border border-[var(--os-sand-200)] px-3 text-sm"
            >
              {sizes.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.code} ({s.label})
                </option>
              ))}
            </select>
            <select
              aria-label="Variant colour"
              value={colourId}
              onChange={(e) => setColourId(e.target.value)}
              className="min-h-10 rounded-[var(--radius-control)] border border-[var(--os-sand-200)] px-3 text-sm"
            >
              {colours.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
            <div className="flex gap-2">
              <input
                aria-label="Initial stock"
                type="number"
                min="0"
                value={initialStock}
                onChange={(e) => setInitialStock(e.target.value)}
                className="min-h-10 w-20 rounded-[var(--radius-control)] border border-[var(--os-sand-200)] px-2 text-sm"
              />
              <button
                type="submit"
                disabled={addingVariant}
                className="min-h-10 flex-1 rounded-full bg-[var(--os-charcoal-900)] px-4 text-xs font-semibold text-[var(--os-ivory-50)]"
              >
                {addingVariant ? 'Adding...' : 'Add Variant'}
              </button>
            </div>
          </form>
        )}
      </section>

      {/* Product & Lookbook Images */}
      <section className="rounded-[var(--radius-card)] border border-[var(--os-sand-200)] bg-[var(--os-white)] p-6 shadow-[var(--shadow-card)]">
        <h2 className="font-display text-2xl font-semibold">
          Product & Lookbook Images ({product.images.length})
        </h2>

        {product.images.length === 0 ? (
          <p className="mt-3 text-sm text-[var(--os-stone-600)]">
            No images linked yet. Add high-resolution product or lookbook image URLs with accessible
            alt text.
          </p>
        ) : (
          <ul className="mt-4 divide-y divide-[var(--os-sand-200)] text-sm">
            {product.images.map((img) => (
              <li key={img.id} className="flex flex-wrap items-center justify-between gap-2 py-3">
                <div>
                  <p className="font-medium">
                    {img.altText}{' '}
                    {img.isPrimary ? (
                      <span className="ml-2 rounded-full bg-[var(--os-beige-100)] px-2 py-0.5 text-xs font-semibold">
                        Primary
                      </span>
                    ) : null}
                  </p>
                  <p className="text-xs text-[var(--os-stone-600)]">{img.url}</p>
                </div>
                {canWrite && (
                  <button
                    type="button"
                    onClick={() => handleDeleteImage(img.id)}
                    className="text-xs font-semibold text-[var(--os-error)] underline"
                  >
                    Remove
                  </button>
                )}
              </li>
            ))}
          </ul>
        )}

        {canWrite && (
          <form
            onSubmit={handleAddImage}
            className="mt-5 grid gap-3 border-t border-[var(--os-sand-200)] pt-5 sm:grid-cols-4"
          >
            <input
              aria-label="Image URL"
              value={imgUrl}
              onChange={(e) => setImgUrl(e.target.value)}
              placeholder="https://... or /images/..."
              required
              className="min-h-10 rounded-[var(--radius-control)] border border-[var(--os-sand-200)] px-3 text-sm sm:col-span-2"
            />
            <input
              aria-label="Image alt text"
              value={imgAlt}
              onChange={(e) => setImgAlt(e.target.value)}
              placeholder="Accessible alt description"
              required
              className="min-h-10 rounded-[var(--radius-control)] border border-[var(--os-sand-200)] px-3 text-sm"
            />
            <div className="flex items-center gap-2">
              <label className="inline-flex items-center gap-1.5 text-xs">
                <input
                  type="checkbox"
                  checked={imgPrimary}
                  onChange={(e) => setImgPrimary(e.target.checked)}
                />
                Primary
              </label>
              <button
                type="submit"
                disabled={addingImage}
                className="min-h-10 flex-1 rounded-full bg-[var(--os-charcoal-900)] px-4 text-xs font-semibold text-[var(--os-ivory-50)]"
              >
                {addingImage ? 'Saving...' : 'Add Image'}
              </button>
            </div>
          </form>
        )}
      </section>
    </div>
  );
}
