import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext';
import { ProductImagesSection } from '../components/catalogue/ProductImagesSection';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';
import { LoadingState } from '../components/ui/LoadingState';
import { StatusAlert } from '../components/ui/StatusAlert';
import { formatInr, slugify } from '../lib/format';
import { validateHexCode, validateProductPricing, validateSku, validateSlug } from '../lib/validators';
import {
  createCustomSizeOrColour,
  createVariant,
  deleteProduct,
  deleteProductImage,
  fetchCatalogueLookups,
  fetchProductById,
  reorderProductImages,
  saveProduct,
  updateProductImageOrder,
  updateVariant,
  uploadProductImage,
} from '../services/catalogueService';

export function ProductEditorPage() {
  const { id } = useParams();
  const isNew = !id || id === 'new';
  const navigate = useNavigate();
  const { adminProfile, hasPermission } = useAuth();
  const canWrite = hasPermission('catalogue.write');

  const [lookups, setLookups] = useState({
    categories: [],
    collections: [],
    sizes: [],
    colours: [],
    fabrics: [],
    occasions: [],
    sizeCharts: [],
  });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [deletingProduct, setDeletingProduct] = useState(false);
  const [feedback, setFeedback] = useState({ tone: 'info', message: '' });

  // Product fields
  const [form, setForm] = useState({
    title: '',
    slug: '',
    sku: '',
    category_id: '',
    fabric_id: '',
    occasion_id: '',
    description: '',
    fabric_details: '',
    occasion_notes: '',
    care_instructions: '',
    hsn_code: '',
    mrp: '',
    selling_price: '',
    discount_price: '',
    status: 'draft',
    is_new_arrival: false,
    is_bestseller: false,
    seo_title: '',
    seo_description: '',
  });
  const [selectedCollections, setSelectedCollections] = useState([]);
  const [images, setImages] = useState([]);
  const [queuedImages, setQueuedImages] = useState([]);
  const [uploadProgress, setUploadProgress] = useState(null);
  const [variants, setVariants] = useState([]);
  const queuedUrlsRef = useRef([]);

  // Variant form
  const [varForm, setVarForm] = useState({
    size_id: '',
    colour_id: '',
    sku: '',
    mrp: '',
    selling_price: '',
    stock_quantity: '0',
    low_stock_threshold: '3',
    chest: '',
    waist: '',
    length: '',
  });
  const [customSizeCode, setCustomSizeCode] = useState('');
  const [customColourName, setCustomColourName] = useState('');
  const [customColourHex, setCustomColourHex] = useState('#C5A46D');

  useEffect(() => {
    queuedUrlsRef.current = queuedImages.map((q) => q.previewUrl);
  }, [queuedImages]);

  useEffect(() => {
    return () => {
      for (const url of queuedUrlsRef.current) {
        URL.revokeObjectURL(url);
      }
    };
  }, []);

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const l = await fetchCatalogueLookups();
      setLookups(l);

      if (!isNew) {
        const prod = await fetchProductById(id);
        setForm({
          title: prod.title || '',
          slug: prod.slug || '',
          sku: prod.sku || '',
          category_id: prod.category_id || '',
          fabric_id: prod.fabric_id || '',
          occasion_id: prod.occasion_id || '',
          description: prod.description || '',
          fabric_details: prod.fabric_details || '',
          occasion_notes: prod.occasion_notes || '',
          care_instructions: prod.care_instructions || '',
          hsn_code: prod.hsn_code || '',
          mrp: String(prod.mrp ?? ''),
          selling_price: String(prod.selling_price ?? ''),
          discount_price: prod.discount_price ? String(prod.discount_price) : '',
          status: prod.status || 'draft',
          is_new_arrival: Boolean(prod.is_new_arrival),
          is_bestseller: Boolean(prod.is_bestseller),
          seo_title: prod.seo_title || '',
          seo_description: prod.seo_description || '',
        });
        setSelectedCollections((prod.product_collections || []).map((pc) => pc.collection_id));
        setImages(
          [...(prod.product_images || [])].sort(
            (a, b) => (a.display_order ?? 0) - (b.display_order ?? 0),
          ),
        );
        setVariants(prod.product_variants || []);
      } else {
        setForm((prev) => ({
          ...prev,
          category_id: prev.category_id || l.categories[0]?.id || '',
        }));
      }
      setVarForm((prev) => ({
        ...prev,
        size_id: prev.size_id || l.sizes[0]?.id || '',
        colour_id: prev.colour_id || l.colours[0]?.id || '',
      }));
    } catch (err) {
      setFeedback({ tone: 'error', message: err.message || 'Failed to load product.' });
    } finally {
      setLoading(false);
    }
  }, [id, isNew]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  // Queued pre-save image handlers (for + Add Product)
  function handleQueueFiles(files) {
    setQueuedImages((prev) => {
      const hasPrimary = prev.some((item) => item.is_primary);
      const next = files.map((file, idx) => ({
        tempId: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}-${idx}`,
        file,
        previewUrl: URL.createObjectURL(file),
        alt_text: form.title.trim() ? `${form.title.trim()} photo` : file.name.replace(/\.[^.]+$/, ''),
        is_primary: !hasPrimary && idx === 0,
      }));
      return [...prev, ...next];
    });
  }

  function handleSetQueuedPrimary(tempId) {
    setQueuedImages((prev) =>
      prev.map((item) => ({ ...item, is_primary: item.tempId === tempId })),
    );
  }

  function handleReorderQueued(fromIdx, toIdx) {
    setQueuedImages((prev) => {
      if (toIdx < 0 || toIdx >= prev.length) return prev;
      const copy = [...prev];
      const [moved] = copy.splice(fromIdx, 1);
      copy.splice(toIdx, 0, moved);
      return copy;
    });
  }

  function handleRemoveQueued(tempId) {
    setQueuedImages((prev) => {
      const target = prev.find((i) => i.tempId === tempId);
      if (target) URL.revokeObjectURL(target.previewUrl);
      const remaining = prev.filter((i) => i.tempId !== tempId);
      if (remaining.length > 0 && !remaining.some((i) => i.is_primary)) {
        remaining[0] = { ...remaining[0], is_primary: true };
      }
      return remaining;
    });
  }

  function handleReplaceQueued(tempId, file) {
    setQueuedImages((prev) =>
      prev.map((item) => {
        if (item.tempId !== tempId) return item;
        URL.revokeObjectURL(item.previewUrl);
        return {
          ...item,
          file,
          previewUrl: URL.createObjectURL(file),
        };
      }),
    );
  }

  function handleUpdateQueuedAlt(tempId, altText) {
    setQueuedImages((prev) =>
      prev.map((item) => (item.tempId === tempId ? { ...item, alt_text: altText } : item)),
    );
  }

  // Saved image handlers (for existing products)
  async function handleUploadExistingFiles(files) {
    if (isNew) return;
    setFeedback({ tone: 'info', message: '' });
    const hasPrimary = images.some((i) => i.is_primary);

    try {
      for (let idx = 0; idx < files.length; idx += 1) {
        const file = files[idx];
        setUploadProgress({ current: idx + 1, total: files.length, fileName: file.name });
        await uploadProductImage({
          productId: id,
          file,
          altText: form.title.trim() || file.name.replace(/\.[^.]+$/, ''),
          displayOrder: images.length + idx,
          isPrimary: !hasPrimary && idx === 0,
        });
      }
      setFeedback({
        tone: 'success',
        message: `${files.length} image(s) uploaded to Supabase Storage.`,
      });
      await loadAll();
    } catch (err) {
      setFeedback({ tone: 'error', message: err.message || 'Image upload failed.' });
    } finally {
      setUploadProgress(null);
    }
  }

  async function handleSetSavedPrimary(img) {
    try {
      await updateProductImageOrder(img.id, img.display_order, true, id);
      setFeedback({ tone: 'success', message: 'Primary product image updated.' });
      await loadAll();
    } catch (err) {
      setFeedback({ tone: 'error', message: err.message || 'Could not set primary image.' });
    }
  }

  async function handleReorderSaved(fromIdx, toIdx) {
    if (toIdx < 0 || toIdx >= images.length) return;
    const reordered = [...images];
    const [moved] = reordered.splice(fromIdx, 1);
    reordered.splice(toIdx, 0, moved);
    setImages(reordered);

    try {
      await reorderProductImages(reordered, id);
      setFeedback({ tone: 'success', message: 'Image order saved.' });
      await loadAll();
    } catch (err) {
      setFeedback({ tone: 'error', message: err.message || 'Could not reorder images.' });
      await loadAll();
    }
  }

  async function handleReplaceSaved(img, file) {
    try {
      setUploadProgress({ current: 1, total: 1, fileName: file.name });
      await uploadProductImage({
        productId: id,
        file,
        altText: img.alt_text || form.title.trim(),
        colourId: img.colour_id || null,
        displayOrder: img.display_order,
        isPrimary: img.is_primary,
        replaceImage: img,
      });
      setFeedback({ tone: 'success', message: 'Product image replaced cleanly.' });
      await loadAll();
    } catch (err) {
      setFeedback({ tone: 'error', message: err.message || 'Could not replace image.' });
    } finally {
      setUploadProgress(null);
    }
  }

  async function handleDeleteSaved(img) {
    try {
      await deleteProductImage(img);
      const remaining = images.filter((i) => i.id !== img.id);
      if (img.is_primary && remaining.length > 0) {
        await updateProductImageOrder(remaining[0].id, 0, true, id);
      }
      setFeedback({ tone: 'success', message: 'Image removed from Storage and product.' });
      await loadAll();
    } catch (err) {
      setFeedback({ tone: 'error', message: err.message || 'Could not remove image.' });
    }
  }

  async function handleSaveProduct(e) {
    e.preventDefault();
    setFeedback({ tone: 'info', message: '' });

    const slugErr = validateSlug(form.slug);
    if (slugErr) return setFeedback({ tone: 'error', message: slugErr });
    const skuErr = validateSku(form.sku);
    if (skuErr) return setFeedback({ tone: 'error', message: skuErr });
    const priceErr = validateProductPricing({
      mrp: form.mrp,
      sellingPrice: form.selling_price,
      discountPrice: form.discount_price,
    });
    if (priceErr) return setFeedback({ tone: 'error', message: priceErr });

    setSaving(true);
    try {
      const payload = {
        title: form.title.trim(),
        slug: form.slug.trim(),
        sku: form.sku.trim(),
        category_id: form.category_id,
        fabric_id: form.fabric_id || null,
        occasion_id: form.occasion_id || null,
        description: form.description.trim(),
        fabric_details: form.fabric_details.trim() || null,
        occasion_notes: form.occasion_notes.trim() || null,
        care_instructions: form.care_instructions.trim() || null,
        hsn_code: form.hsn_code.trim() || null,
        mrp: Number(form.mrp),
        selling_price: Number(form.selling_price),
        discount_price: form.discount_price ? Number(form.discount_price) : null,
        status: form.status,
        is_new_arrival: form.is_new_arrival,
        is_bestseller: form.is_bestseller,
        seo_title: form.seo_title.trim() || null,
        seo_description: form.seo_description.trim() || null,
        updated_by: adminProfile?.id || null,
        ...(isNew ? { created_by: adminProfile?.id || null } : {}),
      };

      const saved = await saveProduct(payload, selectedCollections, isNew ? null : id);

      if (isNew && queuedImages.length > 0) {
        try {
          for (let idx = 0; idx < queuedImages.length; idx += 1) {
            const q = queuedImages[idx];
            setUploadProgress({
              current: idx + 1,
              total: queuedImages.length,
              fileName: q.file.name,
            });
            await uploadProductImage({
              productId: saved.id,
              file: q.file,
              altText: q.alt_text.trim() || saved.title,
              displayOrder: idx,
              isPrimary: q.is_primary,
            });
            URL.revokeObjectURL(q.previewUrl);
          }
          setQueuedImages([]);
        } finally {
          setUploadProgress(null);
        }
      }

      setFeedback({
        tone: 'success',
        message:
          isNew && queuedImages.length > 0
            ? 'Product and product images saved to Supabase.'
            : 'Product saved to Supabase.',
      });

      if (isNew) {
        navigate(`/admin/products/${saved.id}`, { replace: true });
      } else {
        loadAll();
      }
    } catch (err) {
      setFeedback({ tone: 'error', message: err.message || 'Could not save product.' });
    } finally {
      setSaving(false);
    }
  }

  async function handleAddVariant(e) {
    e.preventDefault();
    if (isNew) return;
    const skuErr = validateSku(varForm.sku);
    if (skuErr) return setFeedback({ tone: 'error', message: skuErr });

    try {
      const measurements =
        varForm.chest || varForm.waist || varForm.length
          ? { chest: varForm.chest, waist: varForm.waist, length: varForm.length }
          : null;

      await createVariant({
        product_id: id,
        size_id: varForm.size_id,
        colour_id: varForm.colour_id,
        sku: varForm.sku.trim(),
        mrp: varForm.mrp ? Number(varForm.mrp) : null,
        selling_price: varForm.selling_price ? Number(varForm.selling_price) : null,
        stock_quantity: Math.max(0, Number(varForm.stock_quantity) || 0),
        low_stock_threshold: Math.max(0, Number(varForm.low_stock_threshold) || 3),
        garment_measurements: measurements,
        status: 'active',
      });
      setVarForm((p) => ({ ...p, sku: '', stock_quantity: '0', chest: '', waist: '', length: '' }));
      setFeedback({ tone: 'success', message: 'Variant created.' });
      loadAll();
    } catch (err) {
      setFeedback({ tone: 'error', message: err.message || 'Failed to add variant.' });
    }
  }

  async function handleAddCustomSize() {
    if (!customSizeCode.trim()) return;
    try {
      const created = await createCustomSizeOrColour('size', {
        code: customSizeCode.trim().toUpperCase(),
        label: customSizeCode.trim(),
        is_custom: true,
        display_order: lookups.sizes.length + 1,
      });
      setCustomSizeCode('');
      await loadAll();
      setVarForm((p) => ({ ...p, size_id: created.id }));
    } catch (err) {
      setFeedback({ tone: 'error', message: err.message });
    }
  }

  async function handleAddCustomColour() {
    const hexErr = validateHexCode(customColourHex);
    if (hexErr) return setFeedback({ tone: 'error', message: hexErr });
    if (!customColourName.trim()) return;
    try {
      const created = await createCustomSizeOrColour('colour', {
        name: customColourName.trim(),
        hex_code: customColourHex || null,
        display_order: lookups.colours.length + 1,
      });
      setCustomColourName('');
      await loadAll();
      setVarForm((p) => ({ ...p, colour_id: created.id }));
    } catch (err) {
      setFeedback({ tone: 'error', message: err.message });
    }
  }

  async function confirmDeleteCurrentProduct() {
    setDeletingProduct(true);
    try {
      await deleteProduct({ id, title: form.title, sku: form.sku });
      navigate('/admin/products', { replace: true });
    } catch (err) {
      setDeleteDialogOpen(false);
      setFeedback({ tone: 'error', message: err.message || 'Could not delete product.' });
    } finally {
      setDeletingProduct(false);
    }
  }

  if (loading) return <LoadingState label="Loading product editor..." />;

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <Link to="/admin/products" className="text-xs font-semibold underline">
            ← Back to Products
          </Link>
          <h1 className="mt-2 font-display text-3xl font-semibold">
            {isNew ? 'Add New Product' : form.title}
          </h1>
        </div>
        {!isNew && canWrite && (
          <button
            type="button"
            onClick={() => setDeleteDialogOpen(true)}
            className="inline-flex min-h-10 items-center rounded-full border border-[var(--os-error)] px-4 text-xs font-semibold text-[var(--os-error)] hover:bg-[#fdf3f2]"
          >
            Delete Product
          </button>
        )}
      </div>

      <StatusAlert
        tone={feedback.tone}
        message={feedback.message}
        onDismiss={() => setFeedback({ tone: 'info', message: '' })}
      />

      <form onSubmit={handleSaveProduct} className="space-y-6">
        <div className="space-y-5 rounded-[var(--radius-card)] border border-[var(--os-sand-200)] bg-[var(--os-white)] p-6 shadow-[var(--shadow-card)]">
          <h2 className="font-display text-2xl font-semibold">Core Details, Pricing & SEO</h2>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <div>
              <label className="block text-xs font-semibold uppercase">Title</label>
              <input
                disabled={!canWrite}
                required
                value={form.title}
                onChange={(e) =>
                  setForm((p) => ({
                    ...p,
                    title: e.target.value,
                    slug: isNew ? slugify(e.target.value) : p.slug,
                  }))
                }
                className="mt-1 min-h-10 w-full rounded-[var(--radius-control)] border border-[var(--os-sand-200)] px-3 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold uppercase">Slug</label>
              <input
                disabled={!canWrite}
                required
                value={form.slug}
                onChange={(e) => setForm((p) => ({ ...p, slug: slugify(e.target.value) }))}
                className="mt-1 min-h-10 w-full rounded-[var(--radius-control)] border border-[var(--os-sand-200)] px-3 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold uppercase">Base SKU</label>
              <input
                disabled={!canWrite}
                required
                value={form.sku}
                onChange={(e) => setForm((p) => ({ ...p, sku: e.target.value }))}
                placeholder="OS-ETH-001"
                className="mt-1 min-h-10 w-full rounded-[var(--radius-control)] border border-[var(--os-sand-200)] px-3 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold uppercase">
                Category / Subcategory
              </label>
              <select
                disabled={!canWrite}
                value={form.category_id}
                onChange={(e) => setForm((p) => ({ ...p, category_id: e.target.value }))}
                className="mt-1 min-h-10 w-full rounded-[var(--radius-control)] border border-[var(--os-sand-200)] px-3 text-sm"
              >
                {lookups.categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.parent_id ? `↳ ${c.name}` : c.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold uppercase">Fabric</label>
              <select
                disabled={!canWrite}
                value={form.fabric_id}
                onChange={(e) => setForm((p) => ({ ...p, fabric_id: e.target.value }))}
                className="mt-1 min-h-10 w-full rounded-[var(--radius-control)] border border-[var(--os-sand-200)] px-3 text-sm"
              >
                <option value="">Select fabric (optional)</option>
                {lookups.fabrics.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold uppercase">Occasion</label>
              <select
                disabled={!canWrite}
                value={form.occasion_id}
                onChange={(e) => setForm((p) => ({ ...p, occasion_id: e.target.value }))}
                className="mt-1 min-h-10 w-full rounded-[var(--radius-control)] border border-[var(--os-sand-200)] px-3 text-sm"
              >
                <option value="">Select occasion (optional)</option>
                {lookups.occasions.map((o) => (
                  <option key={o.id} value={o.id}>
                    {o.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold uppercase">MRP (INR ₹)</label>
              <input
                type="number"
                step="0.01"
                min="1"
                required
                disabled={!canWrite}
                value={form.mrp}
                onChange={(e) => setForm((p) => ({ ...p, mrp: e.target.value }))}
                className="mt-1 min-h-10 w-full rounded-[var(--radius-control)] border border-[var(--os-sand-200)] px-3 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold uppercase">Selling Price (INR ₹)</label>
              <input
                type="number"
                step="0.01"
                min="1"
                required
                disabled={!canWrite}
                value={form.selling_price}
                onChange={(e) => setForm((p) => ({ ...p, selling_price: e.target.value }))}
                className="mt-1 min-h-10 w-full rounded-[var(--radius-control)] border border-[var(--os-sand-200)] px-3 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold uppercase">
                Discount Price (INR ₹, opt)
              </label>
              <input
                type="number"
                step="0.01"
                min="1"
                disabled={!canWrite}
                value={form.discount_price}
                onChange={(e) => setForm((p) => ({ ...p, discount_price: e.target.value }))}
                className="mt-1 min-h-10 w-full rounded-[var(--radius-control)] border border-[var(--os-sand-200)] px-3 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold uppercase">Status</label>
              <select
                disabled={!canWrite}
                value={form.status}
                onChange={(e) => setForm((p) => ({ ...p, status: e.target.value }))}
                className="mt-1 min-h-10 w-full rounded-[var(--radius-control)] border border-[var(--os-sand-200)] px-3 text-sm"
              >
                <option value="draft">Draft</option>
                <option value="active">Active</option>
                <option value="archived">Archived</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold uppercase">HSN Code (if supplied)</label>
              <input
                disabled={!canWrite}
                value={form.hsn_code}
                onChange={(e) => setForm((p) => ({ ...p, hsn_code: e.target.value }))}
                className="mt-1 min-h-10 w-full rounded-[var(--radius-control)] border border-[var(--os-sand-200)] px-3 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold uppercase">Care Instructions</label>
              <input
                disabled={!canWrite}
                value={form.care_instructions}
                onChange={(e) => setForm((p) => ({ ...p, care_instructions: e.target.value }))}
                className="mt-1 min-h-10 w-full rounded-[var(--radius-control)] border border-[var(--os-sand-200)] px-3 text-sm"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold uppercase">Description</label>
            <textarea
              rows={3}
              required
              disabled={!canWrite}
              value={form.description}
              onChange={(e) => setForm((p) => ({ ...p, description: e.target.value }))}
              className="mt-1 w-full rounded-[var(--radius-control)] border border-[var(--os-sand-200)] px-3 py-2 text-sm"
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-semibold uppercase">SEO Title</label>
              <input
                disabled={!canWrite}
                value={form.seo_title}
                onChange={(e) => setForm((p) => ({ ...p, seo_title: e.target.value }))}
                className="mt-1 min-h-10 w-full rounded-[var(--radius-control)] border border-[var(--os-sand-200)] px-3 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold uppercase">SEO Meta Description</label>
              <input
                disabled={!canWrite}
                value={form.seo_description}
                onChange={(e) => setForm((p) => ({ ...p, seo_description: e.target.value }))}
                className="mt-1 min-h-10 w-full rounded-[var(--radius-control)] border border-[var(--os-sand-200)] px-3 text-sm"
              />
            </div>
          </div>

          <div className="flex flex-wrap gap-5 pt-1 text-sm">
            <label className="inline-flex items-center gap-2 font-medium">
              <input
                type="checkbox"
                disabled={!canWrite}
                checked={form.is_new_arrival}
                onChange={(e) => setForm((p) => ({ ...p, is_new_arrival: e.target.checked }))}
              />
              New Arrival Flag
            </label>
            <label className="inline-flex items-center gap-2 font-medium">
              <input
                type="checkbox"
                disabled={!canWrite}
                checked={form.is_bestseller}
                onChange={(e) => setForm((p) => ({ ...p, is_bestseller: e.target.checked }))}
              />
              Bestseller Flag
            </label>
            {lookups.collections.map((c) => (
              <label key={c.id} className="inline-flex items-center gap-2">
                <input
                  type="checkbox"
                  disabled={!canWrite}
                  checked={selectedCollections.includes(c.id)}
                  onChange={(e) =>
                    setSelectedCollections((prev) =>
                      e.target.checked ? [...prev, c.id] : prev.filter((cid) => cid !== c.id),
                    )
                  }
                />
                {c.name}
              </label>
            ))}
          </div>
        </div>

        {/* Product Images Section (available immediately on + Add Product and Edit Product) */}
        <ProductImagesSection
          isNew={isNew}
          canWrite={canWrite}
          productTitle={form.title}
          selectedCategory={lookups.categories.find((c) => c.id === form.category_id) || null}
          savedImages={images}
          queuedImages={queuedImages}
          onQueueFiles={handleQueueFiles}
          onSetQueuedPrimary={handleSetQueuedPrimary}
          onReorderQueued={handleReorderQueued}
          onRemoveQueued={handleRemoveQueued}
          onReplaceQueued={handleReplaceQueued}
          onUpdateQueuedAlt={handleUpdateQueuedAlt}
          onUploadExistingFiles={handleUploadExistingFiles}
          onSetSavedPrimary={handleSetSavedPrimary}
          onReorderSaved={handleReorderSaved}
          onReplaceSaved={handleReplaceSaved}
          onDeleteSaved={handleDeleteSaved}
          uploadProgress={uploadProgress}
        />

        {canWrite && (
          <div className="flex items-center gap-4">
            <button
              type="submit"
              disabled={saving || Boolean(uploadProgress)}
              className="min-h-11 rounded-full bg-[var(--os-charcoal-900)] px-6 text-sm font-semibold text-[var(--os-ivory-50)] hover:bg-[var(--os-charcoal-700)] disabled:opacity-60"
            >
              {saving
                ? uploadProgress
                  ? `Uploading Image ${uploadProgress.current}/${uploadProgress.total}...`
                  : 'Saving...'
                : isNew
                  ? 'Create Product'
                  : 'Save Changes'}
            </button>
          </div>
        )}
      </form>

      {!isNew && (
        <section className="space-y-5 rounded-[var(--radius-card)] border border-[var(--os-sand-200)] bg-[var(--os-white)] p-6 shadow-[var(--shadow-card)]">
          <h2 className="font-display text-2xl font-semibold">
            Sellable Variants ({variants.length})
          </h2>

          {variants.length > 0 && (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[640px] text-left text-sm">
                <thead>
                  <tr className="border-b border-[var(--os-sand-200)] text-xs uppercase text-[var(--os-stone-600)]">
                    <th className="py-2 pr-4">SKU</th>
                    <th className="py-2 pr-4">Size</th>
                    <th className="py-2 pr-4">Colour</th>
                    <th className="py-2 pr-4">Price</th>
                    <th className="py-2 pr-4">Stock</th>
                    <th className="py-2">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--os-sand-200)]">
                  {variants.map((v) => (
                    <tr key={v.id}>
                      <td className="py-2.5 pr-4 font-mono text-xs font-semibold">{v.sku}</td>
                      <td className="py-2.5 pr-4">{v.size?.code}</td>
                      <td className="py-2.5 pr-4">
                        <span className="inline-flex items-center gap-1.5">
                          {v.colour?.hex_code && (
                            <span
                              className="h-3 w-3 rounded-full border border-black/15"
                              style={{ backgroundColor: v.colour.hex_code }}
                            />
                          )}
                          {v.colour?.name}
                        </span>
                      </td>
                      <td className="py-2.5 pr-4">
                        {formatInr(v.selling_price || form.discount_price || form.selling_price)}
                      </td>
                      <td className="py-2.5 pr-4">{v.stock_quantity}</td>
                      <td className="py-2.5">
                        {canWrite ? (
                          <button
                            type="button"
                            onClick={() =>
                              updateVariant(v.id, {
                                status: v.status === 'active' ? 'inactive' : 'active',
                              }).then(loadAll)
                            }
                            className="text-xs font-semibold underline"
                          >
                            {v.status}
                          </button>
                        ) : (
                          v.status
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {canWrite && (
            <div className="space-y-4 border-t border-[var(--os-sand-200)] pt-4">
              <form onSubmit={handleAddVariant} className="grid gap-3 sm:grid-cols-6">
                <input
                  required
                  value={varForm.sku}
                  onChange={(e) => setVarForm((p) => ({ ...p, sku: e.target.value }))}
                  placeholder="Variant SKU"
                  className="min-h-10 rounded-[var(--radius-control)] border border-[var(--os-sand-200)] px-3 text-sm sm:col-span-2"
                />
                <select
                  value={varForm.size_id}
                  onChange={(e) => setVarForm((p) => ({ ...p, size_id: e.target.value }))}
                  className="min-h-10 rounded-[var(--radius-control)] border border-[var(--os-sand-200)] px-3 text-sm"
                >
                  {lookups.sizes.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.code}
                    </option>
                  ))}
                </select>
                <select
                  value={varForm.colour_id}
                  onChange={(e) => setVarForm((p) => ({ ...p, colour_id: e.target.value }))}
                  className="min-h-10 rounded-[var(--radius-control)] border border-[var(--os-sand-200)] px-3 text-sm"
                >
                  {lookups.colours.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
                <input
                  type="number"
                  min="0"
                  value={varForm.stock_quantity}
                  onChange={(e) => setVarForm((p) => ({ ...p, stock_quantity: e.target.value }))}
                  placeholder="Stock"
                  className="min-h-10 rounded-[var(--radius-control)] border border-[var(--os-sand-200)] px-3 text-sm"
                />
                <button
                  type="submit"
                  className="min-h-10 rounded-full bg-[var(--os-charcoal-900)] px-4 text-xs font-semibold text-[var(--os-ivory-50)]"
                >
                  + Add Variant
                </button>
              </form>

              <div className="flex flex-wrap gap-4 text-xs">
                <div className="flex items-center gap-2">
                  <input
                    value={customSizeCode}
                    onChange={(e) => setCustomSizeCode(e.target.value)}
                    placeholder="Custom size (e.g. 3XL)"
                    className="min-h-9 rounded border border-[var(--os-sand-200)] px-2.5"
                  />
                  <button
                    type="button"
                    onClick={handleAddCustomSize}
                    className="font-semibold underline"
                  >
                    + Size
                  </button>
                </div>
                <div className="flex items-center gap-2">
                  <input
                    value={customColourName}
                    onChange={(e) => setCustomColourName(e.target.value)}
                    placeholder="New colour name"
                    className="min-h-9 rounded border border-[var(--os-sand-200)] px-2.5"
                  />
                  <input
                    value={customColourHex}
                    onChange={(e) => setCustomColourHex(e.target.value)}
                    placeholder="#RRGGBB"
                    className="min-h-9 w-24 rounded border border-[var(--os-sand-200)] px-2"
                  />
                  <button
                    type="button"
                    onClick={handleAddCustomColour}
                    className="font-semibold underline"
                  >
                    + Colour
                  </button>
                </div>
              </div>
            </div>
          )}
        </section>
      )}

      <ConfirmDialog
        open={deleteDialogOpen}
        title="Delete Product Permanently?"
        message={`Permanently delete "${form.title}" (${form.sku}), its variants, and all Storage photos. Products with historical orders or stock movements cannot be deleted and must be archived instead.`}
        confirmLabel="Delete Permanently"
        tone="danger"
        busy={deletingProduct}
        onConfirm={confirmDeleteCurrentProduct}
        onCancel={() => !deletingProduct && setDeleteDialogOpen(false)}
      />
    </div>
  );
}
