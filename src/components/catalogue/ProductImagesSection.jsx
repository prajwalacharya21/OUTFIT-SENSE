import { useMemo, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, ImagePlus, Sparkles, Star, Trash2, Upload } from 'lucide-react';
import { AI_DEMO_CATALOG_PRODUCTS } from '../../data/aiCatalogManifest';
import { validateImageFile } from '../../lib/validators';
import { StatusAlert } from '../ui/StatusAlert';

export function ProductImagesSection({
  isNew,
  canWrite,
  productTitle,
  selectedCategory = null,
  savedImages = [],
  queuedImages = [],
  onQueueFiles,
  onSetQueuedPrimary,
  onReorderQueued,
  onRemoveQueued,
  onReplaceQueued,
  onUpdateQueuedAlt,
  onUploadExistingFiles,
  onSetSavedPrimary,
  onReorderSaved,
  onReplaceSaved,
  onDeleteSaved,
  uploadProgress = null,
}) {
  const fileInputRef = useRef(null);
  const [isDragging, setIsDragging] = useState(false);
  const [localError, setLocalError] = useState('');
  const [galleryOpen, setGalleryOpen] = useState(false);
  const [showAllSubcats, setShowAllSubcats] = useState(false);
  const [loadingAssetKey, setLoadingAssetKey] = useState('');

  const allAiStudioAssets = useMemo(
    () =>
      AI_DEMO_CATALOG_PRODUCTS.flatMap((prod) =>
        prod.images.map((img, idx) => ({
          key: `${prod.slug}-${img.file}`,
          categorySlug: prod.categorySlug,
          productTitle: prod.title.replace(' [AI Demo]', ''),
          fileName: img.file,
          url: img.url || `/ai-catalog/${prod.slug}/${img.file}`,
          alt: img.alt,
          isFront: idx === 0,
        })),
      ),
    [],
  );

  const visibleAiAssets = useMemo(() => {
    if (showAllSubcats || !selectedCategory?.slug) {
      return allAiStudioAssets;
    }
    return allAiStudioAssets.filter((a) => a.categorySlug === selectedCategory.slug);
  }, [allAiStudioAssets, selectedCategory, showAllSubcats]);

  async function handleSelectAiStudioAsset(asset) {
    if (!canWrite) return;
    setLocalError('');
    setLoadingAssetKey(asset.key);
    try {
      const res = await fetch(asset.url);
      if (!res.ok) throw new Error(`Failed to fetch studio image (${res.status})`);
      const ct = res.headers?.get?.('content-type') || '';
      if (ct.includes('text/html')) {
        throw new Error('Studio image file was not found on disk.');
      }
      const blob = await res.blob();
      const mime = blob.type && blob.type.startsWith('image/') ? blob.type : 'image/jpeg';
      const file = new File([blob], `${asset.categorySlug}-${asset.fileName}`, { type: mime });
      processFiles([file]);
    } catch (err) {
      setLocalError(err.message || 'Could not load AI studio image.');
    } finally {
      setLoadingAssetKey('');
    }
  }

  function processFiles(fileList) {
    setLocalError('');
    const files = Array.from(fileList || []);
    if (files.length === 0) return;

    const validFiles = [];
    const errors = [];
    for (const file of files) {
      const err = validateImageFile(file);
      if (err) {
        errors.push(`${file.name}: ${err}`);
      } else {
        validFiles.push(file);
      }
    }

    if (errors.length > 0) {
      setLocalError(errors.join(' '));
    }

    if (validFiles.length > 0) {
      if (isNew) {
        onQueueFiles(validFiles);
      } else {
        onUploadExistingFiles(validFiles);
      }
    }
  }

  function handleDrop(e) {
    e.preventDefault();
    setIsDragging(false);
    if (!canWrite) return;
    processFiles(e.dataTransfer.files);
  }

  const items = isNew ? queuedImages : savedImages;

  return (
    <section className="space-y-4 rounded-[var(--radius-card)] border border-[var(--os-sand-200)] bg-[var(--os-white)] p-6 shadow-[var(--shadow-card)]">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="font-display text-2xl font-semibold">Product Images</h2>
          <p className="text-xs text-[var(--os-stone-600)]">
            Supports JPG, JPEG, PNG, and WEBP (max 5 MB each). Stored securely in Supabase Storage.
          </p>
        </div>
        <span className="rounded-full bg-[var(--os-beige-100)] px-3 py-1 text-xs font-semibold text-[var(--os-charcoal-700)]">
          {items.length} image(s)
        </span>
      </div>

      {localError && (
        <StatusAlert tone="error" message={localError} onDismiss={() => setLocalError('')} />
      )}

      {/* Upload Progress Indicator */}
      {uploadProgress && (
        <div
          role="status"
          aria-live="polite"
          className="space-y-2 rounded-xl border border-[var(--os-champagne-500)] bg-[var(--os-ivory-50)] p-4"
        >
          <div className="flex items-center justify-between text-xs font-semibold">
            <span>
              Uploading {uploadProgress.current} of {uploadProgress.total}: {uploadProgress.fileName}
            </span>
            <span>{Math.round((uploadProgress.current / uploadProgress.total) * 100)}%</span>
          </div>
          <div className="h-2 w-full overflow-hidden rounded-full bg-[var(--os-sand-200)]">
            <div
              className="h-full bg-[var(--os-charcoal-900)] transition-all duration-200"
              style={{
                width: `${Math.round((uploadProgress.current / uploadProgress.total) * 100)}%`,
              }}
            />
          </div>
        </div>
      )}

      {/* Drag-and-Drop Upload Zone */}
      {canWrite && (
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setIsDragging(true);
          }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={handleDrop}
          className={`flex flex-col items-center justify-center rounded-2xl border-2 border-dashed p-6 text-center transition-colors ${
            isDragging
              ? 'border-[var(--os-charcoal-900)] bg-[var(--os-beige-100)]'
              : 'border-[var(--os-sand-200)] bg-[var(--os-ivory-50)]'
          }`}
        >
          <ImagePlus className="h-8 w-8 text-[var(--os-champagne-700)]" aria-hidden="true" />
          <p className="mt-2 text-sm font-semibold text-[var(--os-charcoal-900)]">
            Drag and drop dress photos here, or browse multiple files
          </p>
          <p className="mt-1 text-xs text-[var(--os-stone-600)]">
            {isNew
              ? 'Previews appear immediately below and upload automatically when you create the product.'
              : 'Selected photos upload directly to Supabase Storage.'}
          </p>
          <input
            ref={fileInputRef}
            type="file"
            multiple
            accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
            onChange={(e) => {
              processFiles(e.target.files);
              e.target.value = '';
            }}
            className="sr-only"
          />
          <div className="mt-4 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              disabled={Boolean(uploadProgress)}
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex min-h-10 items-center gap-2 rounded-full bg-[var(--os-charcoal-900)] px-5 text-xs font-semibold text-[var(--os-ivory-50)] hover:bg-[var(--os-charcoal-700)] disabled:opacity-60"
            >
              <Upload className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{items.length > 0 ? 'Upload Additional Images' : 'Select Product Images'}</span>
            </button>
            <button
              type="button"
              disabled={Boolean(uploadProgress)}
              onClick={() => setGalleryOpen((o) => !o)}
              className="inline-flex min-h-10 items-center gap-2 rounded-full border border-[var(--os-champagne-700)] bg-[var(--os-beige-100)] px-4 text-xs font-semibold text-[var(--os-charcoal-900)] hover:bg-[var(--os-sand-200)] disabled:opacity-60"
            >
              <Sparkles className="h-3.5 w-3.5 text-[var(--os-champagne-700)]" aria-hidden="true" />
              <span>{galleryOpen ? 'Hide AI Studio Gallery' : 'Browse AI Studio Gallery'}</span>
            </button>
          </div>
        </div>
      )}

      {/* Subcategory-Mapped AI Studio Gallery Picker */}
      {canWrite && galleryOpen && (
        <div className="space-y-3 rounded-2xl border border-[var(--os-sand-200)] bg-[var(--os-beige-100)]/60 p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-[var(--os-champagne-700)]">
                AI Studio Fashion Photography ({allAiStudioAssets.length} Verified Assets)
              </p>
              <p className="text-xs text-[var(--os-stone-600)]">
                {selectedCategory?.name && !showAllSubcats
                  ? `Filtered to category: ${selectedCategory.name}`
                  : 'Showing all available studio assets across Women’s, Men’s & Boys categories'}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowAllSubcats((v) => !v)}
              className="rounded-full border border-[var(--os-sand-200)] bg-[var(--os-white)] px-3 py-1 text-xs font-semibold underline"
            >
              {showAllSubcats ? 'Filter to Selected Category' : 'Show All Ready Subcategories'}
            </button>
          </div>

          {visibleAiAssets.length === 0 ? (
            <p className="rounded-xl border border-[var(--os-sand-200)] bg-[var(--os-white)] p-4 text-xs text-[var(--os-stone-600)]">
              No AI studio assets generated for <strong>{selectedCategory?.name || 'this category'}</strong> yet (image generation quota resets at 2026-12-04T10:54:25Z / ~4:24 PM IST). Upload your own images above or click{' '}
              <button
                type="button"
                onClick={() => setShowAllSubcats(true)}
                className="font-semibold text-[var(--os-charcoal-900)] underline"
              >
                Show All Ready Subcategories
              </button>
              .
            </p>
          ) : (
            <div className="grid gap-3 sm:grid-cols-3 lg:grid-cols-5">
              {visibleAiAssets.map((asset) => (
                <div
                  key={asset.key}
                  className="flex flex-col justify-between overflow-hidden rounded-xl border border-[var(--os-sand-200)] bg-[var(--os-white)] p-2"
                >
                  <div>
                    <div className="relative aspect-square overflow-hidden rounded-lg bg-[var(--os-ivory-50)]">
                      <img
                        src={asset.url}
                        alt={asset.alt}
                        className="h-full w-full object-cover object-top"
                      />
                      <span className="absolute left-1.5 top-1.5 rounded-full bg-[var(--os-charcoal-900)]/80 px-2 py-0.5 text-[10px] font-semibold uppercase text-white">
                        {asset.categorySlug}
                      </span>
                    </div>
                    <p className="mt-1.5 truncate text-[11px] font-semibold text-[var(--os-charcoal-900)]">
                      {asset.productTitle}
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={Boolean(loadingAssetKey) || Boolean(uploadProgress)}
                    onClick={() => handleSelectAiStudioAsset(asset)}
                    className="mt-2 min-h-8 w-full rounded-full bg-[var(--os-charcoal-900)] px-2 text-[11px] font-semibold text-[var(--os-ivory-50)] hover:bg-[var(--os-charcoal-700)] disabled:opacity-50"
                  >
                    {loadingAssetKey === asset.key ? 'Adding...' : 'Use Image'}
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Image Grid (Previews + Reorder + Primary + Replace + Remove) */}
      {items.length === 0 ? (
        <div className="rounded-xl border border-[var(--os-sand-200)] bg-[var(--os-ivory-50)] p-6 text-center text-sm text-[var(--os-stone-600)]">
          No product images added yet. Upload one or more photos and choose a primary thumbnail.
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {items.map((img, idx) => {
            const src = isNew ? img.previewUrl : img.public_url;
            const isPrimary = Boolean(img.is_primary);
            const itemKey = isNew ? img.tempId : img.id;

            return (
              <div
                key={itemKey}
                className={`flex flex-col justify-between rounded-xl border p-3 transition-colors ${
                  isPrimary
                    ? 'border-[var(--os-champagne-500)] bg-[var(--os-beige-100)]'
                    : 'border-[var(--os-sand-200)] bg-[var(--os-ivory-50)]'
                }`}
              >
                <div>
                  <div className="relative overflow-hidden rounded-lg border border-[var(--os-sand-200)] bg-white">
                    <img
                      src={src}
                      alt={img.alt_text || productTitle || `Product image ${idx + 1}`}
                      className="h-48 w-full object-cover"
                    />
                    <span className="absolute left-2 top-2 rounded-full bg-[var(--os-charcoal-900)]/85 px-2.5 py-0.5 text-[11px] font-semibold text-white">
                      #{idx + 1}
                    </span>
                    {isPrimary && (
                      <span className="absolute right-2 top-2 inline-flex items-center gap-1 rounded-full bg-[var(--os-champagne-500)] px-2.5 py-0.5 text-[11px] font-bold text-[var(--os-charcoal-900)]">
                        <Star className="h-3 w-3 fill-current" aria-hidden="true" />
                        Primary
                      </span>
                    )}
                  </div>

                  {isNew ? (
                    <input
                      aria-label={`Alt text for image ${idx + 1}`}
                      value={img.alt_text}
                      onChange={(e) => onUpdateQueuedAlt(img.tempId, e.target.value)}
                      placeholder="Image alt text"
                      className="mt-2.5 min-h-9 w-full rounded-[var(--radius-control)] border border-[var(--os-sand-200)] bg-white px-2.5 text-xs"
                    />
                  ) : (
                    <p className="mt-2 truncate text-xs text-[var(--os-stone-600)]">
                      {img.alt_text}
                    </p>
                  )}
                </div>

                {canWrite && (
                  <div className="mt-3 space-y-2 border-t border-[var(--os-sand-200)] pt-2.5 text-xs font-semibold">
                    <div className="flex items-center justify-between gap-2">
                      <button
                        type="button"
                        disabled={isPrimary || Boolean(uploadProgress)}
                        onClick={() =>
                          isNew ? onSetQueuedPrimary(img.tempId) : onSetSavedPrimary(img)
                        }
                        className="underline disabled:cursor-default disabled:no-underline disabled:opacity-50"
                      >
                        {isPrimary ? 'Primary Image' : 'Set Primary'}
                      </button>

                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          aria-label="Move image earlier"
                          disabled={idx === 0 || Boolean(uploadProgress)}
                          onClick={() =>
                            isNew
                              ? onReorderQueued(idx, idx - 1)
                              : onReorderSaved(idx, idx - 1)
                          }
                          className="inline-flex h-7 w-7 items-center justify-center rounded border border-[var(--os-sand-200)] bg-white disabled:opacity-35"
                        >
                          <ArrowLeft className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          aria-label="Move image later"
                          disabled={idx === items.length - 1 || Boolean(uploadProgress)}
                          onClick={() =>
                            isNew
                              ? onReorderQueued(idx, idx + 1)
                              : onReorderSaved(idx, idx + 1)
                          }
                          className="inline-flex h-7 w-7 items-center justify-center rounded border border-[var(--os-sand-200)] bg-white disabled:opacity-35"
                        >
                          <ArrowRight className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-2">
                      <label className="cursor-pointer underline">
                        Replace
                        <input
                          type="file"
                          accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
                          disabled={Boolean(uploadProgress)}
                          className="sr-only"
                          onChange={(e) => {
                            const file = e.target.files?.[0];
                            e.target.value = '';
                            if (!file) return;
                            const err = validateImageFile(file);
                            if (err) {
                              setLocalError(`${file.name}: ${err}`);
                              return;
                            }
                            if (isNew) {
                              onReplaceQueued(img.tempId, file);
                            } else {
                              onReplaceSaved(img, file);
                            }
                          }}
                        />
                      </label>

                      <button
                        type="button"
                        disabled={Boolean(uploadProgress)}
                        onClick={() =>
                          isNew ? onRemoveQueued(img.tempId) : onDeleteSaved(img)
                        }
                        className="inline-flex items-center gap-1 text-[var(--os-error)] underline disabled:opacity-50"
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        Remove
                      </button>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
