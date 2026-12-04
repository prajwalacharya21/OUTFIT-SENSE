'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { formatInrFromPaise } from '@/lib/format';
import { StatusMessage } from './StatusMessage';

interface CategoryItem {
  id: string;
  name: string;
  slug: string;
  _count: { products: number };
}

interface CollectionItem {
  id: string;
  name: string;
  slug: string;
  _count: { products: number };
}

interface ProductItem {
  id: string;
  name: string;
  slug: string;
  fabric: string | null;
  basePricePaise: number;
  discountPricePaise: number | null;
  status: 'DRAFT' | 'ACTIVE' | 'ARCHIVED';
  category: { name: string };
  variants: Array<{ id: string; inventory: { onHand: number; reserved: number } | null }>;
}

export function CatalogueManager({
  categories,
  collections,
  products,
  canWrite,
}: {
  categories: CategoryItem[];
  collections: CollectionItem[];
  products: ProductItem[];
  canWrite: boolean;
}) {
  const router = useRouter();
  const [search, setSearch] = useState('');
  const [statusMessage, setStatusMessage] = useState<{
    tone: 'error' | 'success';
    text: string;
  } | null>(null);

  // Create Product Form State
  const [showCreateProduct, setShowCreateProduct] = useState(false);
  const [name, setName] = useState('');
  const [slug, setSlug] = useState('');
  const [categoryId, setCategoryId] = useState(categories[0]?.id ?? '');
  const [description, setDescription] = useState('');
  const [fabric, setFabric] = useState('');
  const [occasionInput, setOccasionInput] = useState('');
  const [priceInr, setPriceInr] = useState('');
  const [selectedCollections, setSelectedCollections] = useState<string[]>([]);
  const [submitting, setSubmitting] = useState(false);

  // Create Category State
  const [catName, setCatName] = useState('');
  const [catSlug, setCatSlug] = useState('');
  const [catSubmitting, setCatSubmitting] = useState(false);

  const filteredProducts = products.filter((p) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      p.name.toLowerCase().includes(q) ||
      p.slug.toLowerCase().includes(q) ||
      (p.fabric?.toLowerCase().includes(q) ?? false) ||
      p.category.name.toLowerCase().includes(q)
    );
  });

  function autoSlug(value: string) {
    return value
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9\s-]/g, '')
      .replace(/\s+/g, '-')
      .replace(/-+/g, '-');
  }

  async function handleCreateProduct(e: React.FormEvent) {
    e.preventDefault();
    setStatusMessage(null);

    const parsedInr = Number(priceInr);
    if (
      !name.trim() ||
      !slug.trim() ||
      !categoryId ||
      !description.trim() ||
      !Number.isFinite(parsedInr) ||
      parsedInr <= 0
    ) {
      setStatusMessage({
        tone: 'error',
        text: 'Please provide product name, slug, category, description, and a positive price in INR.',
      });
      return;
    }

    setSubmitting(true);
    try {
      const occasionTags = occasionInput
        .split(',')
        .map((t) => t.trim())
        .filter(Boolean);

      const res = await fetch('/api/admin/products', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: name.trim(),
          slug: slug.trim(),
          categoryId,
          description: description.trim(),
          fabric: fabric.trim(),
          occasionTags,
          basePricePaise: Math.round(parsedInr * 100),
          status: 'DRAFT',
          collectionIds: selectedCollections,
        }),
      });
      const data = (await res.json()) as { error?: string; product?: { id: string } };
      if (!res.ok) {
        setStatusMessage({ tone: 'error', text: data.error ?? 'Failed to create product.' });
        return;
      }
      setStatusMessage({ tone: 'success', text: 'Product created as DRAFT. Opening editor...' });
      setShowCreateProduct(false);
      setName('');
      setSlug('');
      setDescription('');
      setFabric('');
      setOccasionInput('');
      setPriceInr('');
      setSelectedCollections([]);
      if (data.product?.id) {
        router.push(`/admin/catalogue/${data.product.id}`);
      } else {
        router.refresh();
      }
    } catch {
      setStatusMessage({ tone: 'error', text: 'Network error while creating product.' });
    } finally {
      setSubmitting(false);
    }
  }

  async function handleCreateCategory(e: React.FormEvent) {
    e.preventDefault();
    setStatusMessage(null);
    if (!catName.trim() || !catSlug.trim()) {
      setStatusMessage({ tone: 'error', text: 'Category name and slug are required.' });
      return;
    }
    setCatSubmitting(true);
    try {
      const res = await fetch('/api/admin/categories', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: catName.trim(), slug: catSlug.trim() }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setStatusMessage({ tone: 'error', text: data.error ?? 'Failed to add category.' });
        return;
      }
      setStatusMessage({ tone: 'success', text: `Category "${catName.trim()}" created.` });
      setCatName('');
      setCatSlug('');
      router.refresh();
    } catch {
      setStatusMessage({ tone: 'error', text: 'Network error while creating category.' });
    } finally {
      setCatSubmitting(false);
    }
  }

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-widest text-[var(--os-champagne-700)]">
            Merchandising
          </p>
          <h1 className="mt-1 font-display text-3xl font-semibold">
            Catalogue, Categories & Collections
          </h1>
        </div>
        {canWrite && (
          <button
            type="button"
            onClick={() => setShowCreateProduct((v) => !v)}
            className="inline-flex min-h-11 items-center rounded-full bg-[var(--os-charcoal-900)] px-5 py-2.5 text-sm font-semibold text-[var(--os-ivory-50)] hover:bg-[var(--os-charcoal-700)]"
          >
            {showCreateProduct ? 'Cancel New Product' : '+ New Product'}
          </button>
        )}
      </div>

      {statusMessage && <StatusMessage tone={statusMessage.tone} message={statusMessage.text} />}

      {showCreateProduct && canWrite && (
        <form
          onSubmit={handleCreateProduct}
          className="space-y-4 rounded-[var(--radius-card)] border border-[var(--os-sand-200)] bg-[var(--os-white)] p-6 shadow-[var(--shadow-card)]"
        >
          <h2 className="font-display text-2xl font-semibold">Create Product</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="prod-name" className="block text-xs font-semibold uppercase">
                Product Name
              </label>
              <input
                id="prod-name"
                value={name}
                onChange={(e) => {
                  setName(e.target.value);
                  if (!slug) setSlug(autoSlug(e.target.value));
                }}
                required
                className="mt-1 min-h-11 w-full rounded-[var(--radius-control)] border border-[var(--os-sand-200)] px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label htmlFor="prod-slug" className="block text-xs font-semibold uppercase">
                URL Slug
              </label>
              <input
                id="prod-slug"
                value={slug}
                onChange={(e) => setSlug(autoSlug(e.target.value))}
                required
                className="mt-1 min-h-11 w-full rounded-[var(--radius-control)] border border-[var(--os-sand-200)] px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label htmlFor="prod-cat" className="block text-xs font-semibold uppercase">
                Category
              </label>
              <select
                id="prod-cat"
                value={categoryId}
                onChange={(e) => setCategoryId(e.target.value)}
                className="mt-1 min-h-11 w-full rounded-[var(--radius-control)] border border-[var(--os-sand-200)] px-3 py-2 text-sm"
              >
                {categories.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="prod-price" className="block text-xs font-semibold uppercase">
                Base Price (INR ₹)
              </label>
              <input
                id="prod-price"
                type="number"
                min="1"
                step="1"
                value={priceInr}
                onChange={(e) => setPriceInr(e.target.value)}
                required
                placeholder="2499"
                className="mt-1 min-h-11 w-full rounded-[var(--radius-control)] border border-[var(--os-sand-200)] px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label htmlFor="prod-fabric" className="block text-xs font-semibold uppercase">
                Fabric Details
              </label>
              <input
                id="prod-fabric"
                value={fabric}
                onChange={(e) => setFabric(e.target.value)}
                placeholder="e.g., Mulmul Cotton, Chanderi Silk"
                className="mt-1 min-h-11 w-full rounded-[var(--radius-control)] border border-[var(--os-sand-200)] px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label htmlFor="prod-occasions" className="block text-xs font-semibold uppercase">
                Occasion Tags (comma-separated)
              </label>
              <input
                id="prod-occasions"
                value={occasionInput}
                onChange={(e) => setOccasionInput(e.target.value)}
                placeholder="Festive, Everyday, Party"
                className="mt-1 min-h-11 w-full rounded-[var(--radius-control)] border border-[var(--os-sand-200)] px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div>
            <label htmlFor="prod-desc" className="block text-xs font-semibold uppercase">
              Description
            </label>
            <textarea
              id="prod-desc"
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              required
              className="mt-1 w-full rounded-[var(--radius-control)] border border-[var(--os-sand-200)] px-3 py-2 text-sm"
            />
          </div>

          <div>
            <span className="block text-xs font-semibold uppercase">Collections</span>
            <div className="mt-2 flex flex-wrap gap-3">
              {collections.map((col) => (
                <label key={col.id} className="inline-flex items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    checked={selectedCollections.includes(col.id)}
                    onChange={(e) =>
                      setSelectedCollections((prev) =>
                        e.target.checked ? [...prev, col.id] : prev.filter((id) => id !== col.id),
                      )
                    }
                  />
                  {col.name}
                </label>
              ))}
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="inline-flex min-h-11 items-center rounded-full bg-[var(--os-charcoal-900)] px-6 py-2.5 text-sm font-semibold text-[var(--os-ivory-50)] disabled:opacity-60"
          >
            {submitting ? 'Saving...' : 'Create Product Draft'}
          </button>
        </form>
      )}

      {/* Products Table */}
      <section className="rounded-[var(--radius-card)] border border-[var(--os-sand-200)] bg-[var(--os-white)] p-6 shadow-[var(--shadow-card)]">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <h2 className="font-display text-2xl font-semibold">
            Products ({filteredProducts.length})
          </h2>
          <input
            type="search"
            aria-label="Filter products"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by name, slug, fabric, or category..."
            className="min-h-10 w-full max-w-xs rounded-full border border-[var(--os-sand-200)] bg-[var(--os-ivory-50)] px-4 text-sm"
          />
        </div>

        {filteredProducts.length === 0 ? (
          <p className="mt-6 text-sm text-[var(--os-stone-600)]">
            No products match your filter criteria.
          </p>
        ) : (
          <div className="mt-4 overflow-x-auto">
            <table className="w-full min-w-[680px] text-left text-sm">
              <thead>
                <tr className="border-b border-[var(--os-sand-200)] text-xs uppercase text-[var(--os-stone-600)]">
                  <th className="py-3 pr-4">Product</th>
                  <th className="py-3 pr-4">Category</th>
                  <th className="py-3 pr-4">Price</th>
                  <th className="py-3 pr-4">Variants / Stock</th>
                  <th className="py-3 pr-4">Status</th>
                  <th className="py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--os-sand-200)]">
                {filteredProducts.map((product) => {
                  const totalAvailable = product.variants.reduce(
                    (sum, v) => sum + ((v.inventory?.onHand ?? 0) - (v.inventory?.reserved ?? 0)),
                    0,
                  );
                  return (
                    <tr key={product.id}>
                      <td className="py-3.5 pr-4">
                        <p className="font-semibold text-[var(--os-charcoal-900)]">
                          {product.name}
                        </p>
                        <p className="text-xs text-[var(--os-stone-600)]">
                          /{product.slug}
                          {product.fabric ? ` • ${product.fabric}` : ''}
                        </p>
                      </td>
                      <td className="py-3.5 pr-4">{product.category.name}</td>
                      <td className="py-3.5 pr-4">
                        {formatInrFromPaise(product.discountPricePaise ?? product.basePricePaise)}
                        {product.discountPricePaise ? (
                          <span className="ml-1.5 text-xs text-[var(--os-stone-600)] line-through">
                            {formatInrFromPaise(product.basePricePaise)}
                          </span>
                        ) : null}
                      </td>
                      <td className="py-3.5 pr-4">
                        {product.variants.length} variants ({totalAvailable} avail)
                      </td>
                      <td className="py-3.5 pr-4">
                        <span className="rounded-full border border-[var(--os-sand-200)] bg-[var(--os-beige-100)] px-2.5 py-0.5 text-xs font-semibold">
                          {product.status}
                        </span>
                      </td>
                      <td className="py-3.5 text-right">
                        <Link
                          href={`/admin/catalogue/${product.id}`}
                          className="font-semibold text-[var(--os-charcoal-900)] underline underline-offset-4"
                        >
                          Manage
                        </Link>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Categories & Collections Summary */}
      <div className="grid gap-6 lg:grid-cols-2">
        <section className="rounded-[var(--radius-card)] border border-[var(--os-sand-200)] bg-[var(--os-white)] p-6 shadow-[var(--shadow-card)]">
          <h2 className="font-display text-2xl font-semibold">Categories</h2>
          <ul className="mt-4 divide-y divide-[var(--os-sand-200)] text-sm">
            {categories.map((c) => (
              <li key={c.id} className="flex items-center justify-between py-2.5">
                <span>
                  <strong>{c.name}</strong>{' '}
                  <span className="text-xs text-[var(--os-stone-600)]">(/{c.slug})</span>
                </span>
                <span className="text-xs text-[var(--os-stone-600)]">
                  {c._count.products} product(s)
                </span>
              </li>
            ))}
          </ul>

          {canWrite && (
            <form
              onSubmit={handleCreateCategory}
              className="mt-5 flex flex-wrap gap-2 border-t border-[var(--os-sand-200)] pt-4"
            >
              <input
                aria-label="New category name"
                value={catName}
                onChange={(e) => {
                  setCatName(e.target.value);
                  setCatSlug(autoSlug(e.target.value));
                }}
                placeholder="New category name"
                className="min-h-10 flex-1 rounded-[var(--radius-control)] border border-[var(--os-sand-200)] px-3 text-sm"
              />
              <input
                aria-label="New category slug"
                value={catSlug}
                onChange={(e) => setCatSlug(autoSlug(e.target.value))}
                placeholder="slug"
                className="min-h-10 w-36 rounded-[var(--radius-control)] border border-[var(--os-sand-200)] px-3 text-sm"
              />
              <button
                type="submit"
                disabled={catSubmitting}
                className="min-h-10 rounded-full bg-[var(--os-charcoal-900)] px-4 text-xs font-semibold text-[var(--os-ivory-50)]"
              >
                {catSubmitting ? 'Adding...' : 'Add Category'}
              </button>
            </form>
          )}
        </section>

        <section className="rounded-[var(--radius-card)] border border-[var(--os-sand-200)] bg-[var(--os-white)] p-6 shadow-[var(--shadow-card)]">
          <h2 className="font-display text-2xl font-semibold">Collections</h2>
          <ul className="mt-4 divide-y divide-[var(--os-sand-200)] text-sm">
            {collections.map((c) => (
              <li key={c.id} className="flex items-center justify-between py-2.5">
                <span>
                  <strong>{c.name}</strong>{' '}
                  <span className="text-xs text-[var(--os-stone-600)]">(/{c.slug})</span>
                </span>
                <span className="text-xs text-[var(--os-stone-600)]">
                  {c._count.products} product(s)
                </span>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </div>
  );
}
