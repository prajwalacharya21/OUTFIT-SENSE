import { useCallback, useEffect, useState } from 'react';
import { ImageOff, Sparkles } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';
import { DataTable } from '../components/ui/DataTable';
import { SearchFilterBar } from '../components/ui/SearchFilterBar';
import { StatusAlert } from '../components/ui/StatusAlert';
import { AI_DEMO_PLAN_SUMMARY } from '../data/aiCatalogManifest';
import { formatInr } from '../lib/format';
import { importAiDemoProducts } from '../services/aiCatalogImporter';
import {
  archiveProduct,
  deleteProduct,
  fetchCatalogueLookups,
  fetchProducts,
  publishAllDraftProducts,
} from '../services/catalogueService';

export function ProductsPage() {
  const { hasPermission, adminProfile } = useAuth();
  const canWrite = hasPermission('catalogue.write');

  const [rows, setRows] = useState([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [feedback, setFeedback] = useState({ tone: 'info', message: '' });
  const [archiveTarget, setArchiveTarget] = useState(null);
  const [archiving, setArchiving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [demoDialogOpen, setDemoDialogOpen] = useState(false);
  const [importingDemo, setImportingDemo] = useState(false);
  const [importProgress, setImportProgress] = useState(null);
  const [publishingDrafts, setPublishingDrafts] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [prodRes, lookups] = await Promise.all([
        fetchProducts({ page, pageSize: 20, search, status: statusFilter, categoryId: categoryFilter }),
        fetchCatalogueLookups(),
      ]);
      setRows(prodRes.rows);
      setTotal(prodRes.total);
      setCategories(lookups.categories);
    } catch (err) {
      setFeedback({ tone: 'error', message: err.message || 'Failed to load products.' });
    } finally {
      setLoading(false);
    }
  }, [page, search, statusFilter, categoryFilter]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  async function confirmArchive() {
    if (!archiveTarget) return;
    setArchiving(true);
    try {
      const nextStatus = archiveTarget.status === 'archived' ? 'draft' : 'archived';
      await archiveProduct(archiveTarget.id, nextStatus);
      setFeedback({
        tone: 'success',
        message: `Product "${archiveTarget.title}" set to ${nextStatus}.`,
      });
      setArchiveTarget(null);
      loadData();
    } catch (err) {
      setFeedback({ tone: 'error', message: err.message || 'Could not update product status.' });
    } finally {
      setArchiving(false);
    }
  }

  async function confirmDeleteProduct() {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await deleteProduct(deleteTarget);
      setFeedback({
        tone: 'success',
        message: `Product "${deleteTarget.title}" permanently deleted.`,
      });
      setDeleteTarget(null);
      loadData();
    } catch (err) {
      setFeedback({ tone: 'error', message: err.message || 'Could not delete product.' });
      setDeleteTarget(null);
    } finally {
      setDeleting(false);
    }
  }

  async function confirmImportAiDemo() {
    setImportingDemo(true);
    setImportProgress({
      currentProduct: 0,
      totalProducts: AI_DEMO_PLAN_SUMMARY.readyProducts,
      title: 'Starting AI Demo import...',
      step: 'Checking existing SKUs & categories...',
    });
    try {
      const summary = await importAiDemoProducts({
        adminProfileId: adminProfile?.id || null,
        onProgress: setImportProgress,
      });
      setDemoDialogOpen(false);
      if (summary.errors.length > 0 && summary.createdProducts === 0) {
        setFeedback({
          tone: 'error',
          message: `AI demo import failed: ${summary.errors[0]}`,
        });
      } else {
        const parts = [
          `${summary.createdProducts} product(s) created`,
          `${summary.uploadedImages} AI image(s) uploaded`,
          `${summary.createdVariants} variant(s) added`,
        ];
        if (summary.skippedProducts > 0) parts.push(`${summary.skippedProducts} existing skipped`);
        if (summary.errors.length > 0) parts.push(`${summary.errors.length} error(s)`);
        setFeedback({
          tone: summary.errors.length > 0 ? 'warning' : 'success',
          message: `AI Demo Import: ${parts.join(', ')}.`,
        });
      }
      await loadData();
    } catch (err) {
      setFeedback({ tone: 'error', message: err.message || 'Could not import AI demo products.' });
    } finally {
      setImportingDemo(false);
      setImportProgress(null);
    }
  }

  async function handlePublishDrafts() {
    setPublishingDrafts(true);
    try {
      const count = await publishAllDraftProducts();
      setFeedback({
        tone: count > 0 ? 'success' : 'info',
        message:
          count > 0
            ? `Published ${count} draft product(s) to ACTIVE for the live storefront & Razorpay checkout.`
            : 'All products are already published or archived (0 drafts remaining).',
      });
      await loadData();
    } catch (err) {
      setFeedback({ tone: 'error', message: err.message || 'Could not publish draft products.' });
    } finally {
      setPublishingDrafts(false);
    }
  }

  const columns = [
    {
      key: 'title',
      header: 'Product',
      render: (row) => {
        const sortedImgs = [...(row.product_images || [])].sort((a, b) => {
          if (a.is_primary !== b.is_primary) return a.is_primary ? -1 : 1;
          return (a.display_order ?? 0) - (b.display_order ?? 0);
        });
        const thumb = sortedImgs[0];

        return (
          <div className="flex items-center gap-3">
            {thumb?.public_url ? (
              <img
                src={thumb.public_url}
                alt={row.title}
                className="h-12 w-10 rounded-lg border border-[var(--os-sand-200)] object-cover"
              />
            ) : (
              <div
                aria-label="No product image"
                className="flex h-12 w-10 items-center justify-center rounded-lg border border-[var(--os-sand-200)] bg-[var(--os-beige-100)] text-[var(--os-stone-600)]"
              >
                <ImageOff className="h-4 w-4" aria-hidden="true" />
              </div>
            )}
            <div>
              <p className="font-semibold text-[var(--os-charcoal-900)]">{row.title}</p>
              <p className="text-xs text-[var(--os-stone-600)]">
                SKU: {row.sku} • /{row.slug}
              </p>
            </div>
          </div>
        );
      },
    },
    {
      key: 'category',
      header: 'Category',
      render: (row) => row.category?.name || '—',
    },
    {
      key: 'pricing',
      header: 'Pricing (INR)',
      render: (row) => (
        <div>
          <p className="font-semibold">{formatInr(row.discount_price || row.selling_price)}</p>
          <p className="text-xs text-[var(--os-stone-600)]">MRP: {formatInr(row.mrp)}</p>
        </div>
      ),
    },
    {
      key: 'variants',
      header: 'Variants / Stock',
      render: (row) => {
        const list = row.product_variants || [];
        const totalStock = list.reduce((s, v) => s + (v.stock_quantity || 0), 0);
        return `${list.length} variant(s) • ${totalStock} units`;
      },
    },
    {
      key: 'status',
      header: 'Status',
      render: (row) => (
        <span className="rounded-full border border-[var(--os-sand-200)] bg-[var(--os-beige-100)] px-2.5 py-0.5 text-xs font-semibold uppercase">
          {row.status}
        </span>
      ),
    },
    {
      key: 'actions',
      header: 'Actions',
      className: 'text-right',
      render: (row) => (
        <div className="flex justify-end gap-3 text-xs font-semibold">
          <Link to={`/admin/products/${row.id}`} className="underline">
            {canWrite ? 'Edit' : 'View'}
          </Link>
          {canWrite && (
            <>
              <button
                type="button"
                onClick={() => setArchiveTarget(row)}
                className="text-[var(--os-stone-600)] underline hover:text-[var(--os-charcoal-900)]"
              >
                {row.status === 'archived' ? 'Restore Draft' : 'Archive'}
              </button>
              <button
                type="button"
                onClick={() => setDeleteTarget(row)}
                className="text-[var(--os-error)] underline"
              >
                Delete
              </button>
            </>
          )}
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-widest text-[var(--os-champagne-700)]">
            Catalogue Management
          </p>
          <h1 className="mt-1 font-display text-3xl font-semibold">Products</h1>
        </div>
        {canWrite && (
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={handlePublishDrafts}
              disabled={publishingDrafts || importingDemo}
              className="inline-flex min-h-11 items-center rounded-full border border-[var(--os-success)] bg-[#f1f8f4] px-4 text-sm font-semibold text-[var(--os-success)] hover:bg-[#e3f2e9] disabled:opacity-60"
            >
              {publishingDrafts ? 'Publishing...' : 'Publish All Drafts'}
            </button>
            <button
              type="button"
              onClick={() => setDemoDialogOpen(true)}
              disabled={importingDemo}
              className="inline-flex min-h-11 items-center gap-2 rounded-full border border-[var(--os-champagne-700)] bg-[var(--os-beige-100)] px-4 text-sm font-semibold text-[var(--os-charcoal-900)] hover:bg-[var(--os-sand-200)] disabled:opacity-60"
            >
              <Sparkles className="h-4 w-4 text-[var(--os-champagne-700)]" aria-hidden="true" />
              Import Studio Catalogue ({AI_DEMO_PLAN_SUMMARY.readyProducts} Products • {AI_DEMO_PLAN_SUMMARY.readyImages} Images)
            </button>
            <Link
              to="/admin/products/new"
              className="inline-flex min-h-11 items-center rounded-full bg-[var(--os-charcoal-900)] px-5 text-sm font-semibold text-[var(--os-ivory-50)] hover:bg-[var(--os-charcoal-700)]"
            >
              + Add Product
            </Link>
          </div>
        )}
      </div>

      {importProgress && (
        <div
          role="status"
          className="rounded-2xl border border-[var(--os-champagne-700)] bg-[var(--os-beige-100)] px-4 py-3 text-sm text-[var(--os-charcoal-900)]"
        >
          <p className="font-semibold">
            Importing AI Demo Products ({importProgress.currentProduct}/{importProgress.totalProducts}): {importProgress.title}
          </p>
          <p className="mt-0.5 text-xs text-[var(--os-stone-600)]">{importProgress.step}</p>
        </div>
      )}

      <StatusAlert
        tone={feedback.tone}
        message={feedback.message}
        onDismiss={() => setFeedback({ tone: 'info', message: '' })}
      />

      <SearchFilterBar
        searchValue={search}
        onSearchChange={(val) => {
          setPage(1);
          setSearch(val);
        }}
        searchPlaceholder="Search by product title, SKU, or slug..."
        filters={
          <>
            <select
              aria-label="Filter by status"
              value={statusFilter}
              onChange={(e) => {
                setPage(1);
                setStatusFilter(e.target.value);
              }}
              className="min-h-10 rounded-full border border-[var(--os-sand-200)] bg-[var(--os-ivory-50)] px-3 text-xs font-semibold"
            >
              <option value="">All Statuses</option>
              <option value="draft">Draft</option>
              <option value="active">Active</option>
              <option value="archived">Archived</option>
            </select>
            <select
              aria-label="Filter by category"
              value={categoryFilter}
              onChange={(e) => {
                setPage(1);
                setCategoryFilter(e.target.value);
              }}
              className="min-h-10 rounded-full border border-[var(--os-sand-200)] bg-[var(--os-ivory-50)] px-3 text-xs font-semibold"
            >
              <option value="">All Categories</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </>
        }
      />

      <DataTable
        columns={columns}
        rows={rows}
        loading={loading}
        page={page}
        pageSize={20}
        total={total}
        onPageChange={setPage}
        emptyTitle="No products yet"
        emptyDescription="Add your first OUTFIT SENSE garment with variants and Supabase Storage photography."
      />

      <ConfirmDialog
        open={Boolean(archiveTarget)}
        title={archiveTarget?.status === 'archived' ? 'Restore Product to Draft?' : 'Archive Product?'}
        message={`This preserves all historical order references for "${archiveTarget?.title}" while updating its catalogue status.`}
        confirmLabel={archiveTarget?.status === 'archived' ? 'Restore Draft' : 'Archive Product'}
        tone={archiveTarget?.status === 'archived' ? 'neutral' : 'danger'}
        busy={archiving}
        onConfirm={confirmArchive}
        onCancel={() => setArchiveTarget(null)}
      />

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Product Permanently?"
        message={`Permanently remove "${deleteTarget?.title}" (${deleteTarget?.sku}), its variants, and all Storage photos. Products linked to orders or stock history cannot be deleted and must be archived instead.`}
        confirmLabel="Delete Permanently"
        tone="danger"
        busy={deleting}
        onConfirm={confirmDeleteProduct}
        onCancel={() => !deleting && setDeleteTarget(null)}
      />

      <ConfirmDialog
        open={demoDialogOpen}
        title="Import Studio Product Catalogue?"
        message={`Creates up to ${AI_DEMO_PLAN_SUMMARY.readyProducts} curated garments (Women's, Men's & Boys categories) with variants and uploads ${AI_DEMO_PLAN_SUMMARY.readyImages} images to Supabase Storage (product-media) via your signed-in Admin session. Any SKUs already imported are skipped safely.`}
        confirmLabel="Import Studio Catalogue"
        tone="neutral"
        busy={importingDemo}
        onConfirm={confirmImportAiDemo}
        onCancel={() => !importingDemo && setDemoDialogOpen(false)}
      />
    </div>
  );
}
