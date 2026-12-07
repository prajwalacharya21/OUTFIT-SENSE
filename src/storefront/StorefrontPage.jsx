import { Heart, MapPin, Rotate3d, ShieldCheck, ShoppingBag, Sparkles } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useOptionalAuth } from '../auth/AuthContext';
import { getRolePanelTarget } from '../auth/rolePanel';
import { formatInr } from '../lib/format';
import { fetchStorefrontCatalogue } from '../services/storefrontService';
import { BagDrawer } from './BagDrawer';
import { MensSection } from './MensSection';
import { OrbitViewerModal } from './OrbitViewerModal';
import { SpatialHeroStage } from './SpatialHeroStage';
import { SpatialProductCarousel } from './SpatialProductCarousel';
import { StorefrontNavbar } from './StorefrontNavbar';
import { useStorefrontState } from './useStorefrontState';

export function StorefrontPage() {
  const auth = useOptionalAuth();
  const panelTarget = getRolePanelTarget(auth?.adminProfile);
  const [catalogue, setCatalogue] = useState(null);
  const [loading, setLoading] = useState(true);
  const [activeMode, setActiveMode] = useState('collections');
  const [selectedCategorySlug, setSelectedCategorySlug] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [wishlistOnly, setWishlistOnly] = useState(false);

  const [bagOpen, setBagOpen] = useState(false);
  const [orbitProduct, setOrbitProduct] = useState(null);

  const {
    wishlistIds,
    bagItems,
    totalBagUnits,
    toggleWishlist: handleToggleWishlist,
    addToBag: handleAddToBag,
    updateBagQuantity: handleUpdateBagQty,
    removeBagItem: handleRemoveBagItem,
  } = useStorefrontState();

  useEffect(() => {
    let active = true;
    fetchStorefrontCatalogue()
      .then((data) => {
        if (active) setCatalogue(data);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const allProducts = useMemo(() => catalogue?.products || [], [catalogue]);
  const categorySlugById = useMemo(
    () => new Map((catalogue?.categories || []).map((c) => [c.id, c.slug])),
    [catalogue],
  );

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return allProducts.filter((prod) => {
      if (wishlistOnly && !wishlistIds.includes(prod.id)) return false;
      if (activeMode === 'new-in' && !prod.is_new_arrival) {
        if (allProducts.some((p) => p.is_new_arrival)) return false;
      }
      if (selectedCategorySlug) {
        const slug = prod.category?.slug || '';
        const parentSlug = prod.category?.parent_id
          ? categorySlugById.get(prod.category.parent_id) || ''
          : '';
        if (slug !== selectedCategorySlug && parentSlug !== selectedCategorySlug) return false;
      }
      if (q) {
        const hay = `${prod.title} ${prod.description || ''} ${prod.fabric?.name || ''} ${prod.category?.name || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [allProducts, categorySlugById, wishlistOnly, wishlistIds, activeMode, selectedCategorySlug, searchQuery]);

  function handleSelectMode(modeId) {
    setActiveMode(modeId);
    setWishlistOnly(false);
    const targetId = modeId === 'mens' ? 'mens-section' : 'spatial-carousel';
    document.getElementById(targetId)?.scrollIntoView({ behavior: 'smooth' });
  }

  return (
    <div className="min-h-dvh bg-[var(--os-ivory-50)] text-[var(--os-charcoal-900)]">
      <StorefrontNavbar
        activeMode={activeMode}
        onSelectMode={handleSelectMode}
        bagCount={totalBagUnits}
        wishlistCount={wishlistIds.length}
        wishlistOnly={wishlistOnly}
        onFilterWishlistOnly={() => {
          setWishlistOnly((v) => !v);
          document.getElementById('spatial-carousel')?.scrollIntoView({ behavior: 'smooth' });
        }}
        onOpenBag={() => setBagOpen(true)}
      />

      <main>
        <SpatialHeroStage
          activeMode={activeMode}
          onSelectMode={handleSelectMode}
          onPickCategory={(slug) => {
            setWishlistOnly(false);
            setSelectedCategorySlug(slug);
          }}
          onOpenFeaturedOrbit={(prod) => setOrbitProduct(prod)}
          featuredProduct={allProducts[0] || null}
          showcaseProducts={allProducts}
        />

        {loading ? (
          <div className="mx-auto max-w-[1380px] px-4 py-16 text-center text-sm text-[var(--os-stone-600)]">
            Preparing 3D spatial wardrobe...
          </div>
        ) : (
          <SpatialProductCarousel
            products={filteredProducts}
            selectedCategorySlug={selectedCategorySlug}
            onSelectCategorySlug={(slug) => {
              setWishlistOnly(false);
              setSelectedCategorySlug(slug);
            }}
            searchQuery={searchQuery}
            onSearchChange={setSearchQuery}
            wishlistIds={wishlistIds}
            onToggleWishlist={handleToggleWishlist}
            onAddToBag={handleAddToBag}
            onOpenOrbit={(prod) => setOrbitProduct(prod)}
          />
        )}

        <MensSection
          products={allProducts}
          onSelectCategorySlug={(slug) => {
            setWishlistOnly(false);
            setSelectedCategorySlug(slug);
          }}
          onOpenOrbit={(prod) => setOrbitProduct(prod)}
          onAddToBag={(prod, sz) => {
            handleAddToBag(prod, sz);
            setBagOpen(true);
          }}
        />

        {/* Editorial Collection Lookbook Grid */}
        <section
          aria-labelledby="lookbook-grid-heading"
          className="mx-auto max-w-[1380px] px-4 py-10 sm:px-6"
        >
          <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[var(--os-sand-200)] pb-4">
            <div>
              <p className="text-xs font-semibold uppercase tracking-widest text-[var(--os-champagne-700)]">
                OUTFIT SENSE Editorial Catalogue
              </p>
              <h2 id="lookbook-grid-heading" className="mt-1 font-display text-3xl font-semibold">
                All Featured Silhouettes
              </h2>
            </div>
            {catalogue?.source === 'ai-showcase' && (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--os-champagne-500)]/60 bg-[var(--os-beige-100)] px-3 py-1 text-[11px] font-semibold text-[var(--os-champagne-700)]">
                <Sparkles className="h-3 w-3" aria-hidden="true" />
                3D AI Boutique Preview • Publish active items in Admin to go live
              </span>
            )}
          </div>

          <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {filteredProducts.map((prod) => {
              const primaryImg = prod.images?.[0]?.public_url;
              const secondaryImg = prod.images?.[1]?.public_url;
              const wishlisted = wishlistIds.includes(prod.id);
              const defaultSize = prod.variants?.[0]?.size?.code || 'M';

              return (
                <article
                  key={prod.id}
                  className="group flex flex-col overflow-hidden rounded-[1.5rem] border border-[var(--os-sand-200)] bg-[var(--os-white)] p-3.5 shadow-[var(--shadow-card)] transition-transform duration-300 hover:-translate-y-1"
                >
                  <div className="relative aspect-[3/4] overflow-hidden rounded-2xl bg-[var(--os-beige-100)]">
                    <Link to={`/product/${prod.id}`} className="block h-full w-full">
                      {primaryImg && (
                        <img
                          src={primaryImg}
                          alt={prod.title}
                          className={`h-full w-full object-cover object-top transition-opacity duration-500 ${
                            secondaryImg ? 'group-hover:opacity-0' : ''
                          }`}
                        />
                      )}
                      {secondaryImg && (
                        <img
                          src={secondaryImg}
                          alt={`${prod.title} alternate angle`}
                          className="absolute inset-0 h-full w-full object-cover object-top opacity-0 transition-opacity duration-500 group-hover:opacity-100"
                        />
                      )}
                    </Link>

                    <button
                      type="button"
                      onClick={() => handleToggleWishlist(prod.id)}
                      aria-label={wishlisted ? 'Remove from wishlist' : 'Save to wishlist'}
                      className="absolute right-3 top-3 inline-flex h-9 w-9 items-center justify-center rounded-full bg-[var(--os-white)]/85 backdrop-blur"
                    >
                      <Heart
                        className={`h-4 w-4 ${wishlisted ? 'fill-[var(--os-error)] text-[var(--os-error)]' : ''}`}
                      />
                    </button>

                    <button
                      type="button"
                      onClick={() => setOrbitProduct(prod)}
                      className="os-glass-surface absolute bottom-3 left-3 inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold text-[var(--os-charcoal-900)]"
                    >
                      <Rotate3d className="h-3.5 w-3.5 text-[var(--os-champagne-700)]" aria-hidden="true" />
                      Inspect 360° ({prod.images?.length || 1} views)
                    </button>
                  </div>

                  <div className="mt-4 flex flex-1 flex-col justify-between px-1">
                    <Link to={`/product/${prod.id}`} className="block">
                      <div className="flex items-center justify-between gap-2 text-[11px] font-semibold uppercase tracking-wider text-[var(--os-champagne-700)]">
                        <span>{prod.category?.name || 'Atelier Dress'}</span>
                        <span>{prod.fabric?.name || ''}</span>
                      </div>
                      <h3 className="mt-1 font-display text-xl font-semibold text-[var(--os-charcoal-900)] group-hover:underline">
                        {prod.title}
                      </h3>
                      <p className="mt-1 line-clamp-2 text-xs text-[var(--os-stone-600)]">
                        {prod.description}
                      </p>
                    </Link>

                    <div className="mt-4 flex items-center justify-between gap-3 border-t border-[var(--os-sand-200)] pt-3">
                      <div>
                        <p className="text-base font-bold text-[var(--os-charcoal-900)]">
                          {formatInr(prod.discount_price || prod.selling_price)}
                        </p>
                        {prod.mrp > (prod.discount_price || prod.selling_price) && (
                          <p className="text-[11px] text-[var(--os-stone-600)] line-through">
                            MRP {formatInr(prod.mrp)}
                          </p>
                        )}
                      </div>

                      <button
                        type="button"
                        onClick={() => {
                          handleAddToBag(prod, defaultSize);
                          setBagOpen(true);
                        }}
                        className="inline-flex min-h-9 items-center gap-1.5 rounded-full bg-[var(--os-charcoal-900)] px-4 text-xs font-semibold text-[var(--os-ivory-50)] hover:bg-[var(--os-charcoal-700)]"
                      >
                        <ShoppingBag className="h-3.5 w-3.5" aria-hidden="true" />
                        Add ({defaultSize})
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        </section>

        {/* Boutique Assurances & Atelier Strip */}
        <section className="mx-auto max-w-[1380px] px-4 py-10 sm:px-6">
          <div className="grid gap-4 rounded-[2rem] border border-[var(--os-sand-200)] bg-[var(--os-beige-100)] p-6 sm:grid-cols-3 sm:p-8">
            <div className="flex items-start gap-3">
              <MapPin className="mt-0.5 h-5 w-5 shrink-0 text-[var(--os-champagne-700)]" />
              <div>
                <h3 className="font-display text-xl font-semibold">Crafted in Udupi, Karnataka</h3>
                <p className="mt-1 text-xs text-[var(--os-stone-600)]">
                  Single-brand direct-to-consumer silhouettes inspired by coastal ease and handloom elegance.
                </p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <Rotate3d className="mt-0.5 h-5 w-5 shrink-0 text-[var(--os-champagne-700)]" />
              <div>
                <h3 className="font-display text-xl font-semibold">360° Spatial Fabric Inspection</h3>
                <p className="mt-1 text-xs text-[var(--os-stone-600)]">
                  Inspect front, three-quarter movement, and back finishes before choosing your exact size.
                </p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-[var(--os-champagne-700)]" />
              <div>
                <h3 className="font-display text-xl font-semibold">7-Day Size Exchange</h3>
                <p className="mt-1 text-xs text-[var(--os-stone-600)]">
                  Prepaid pan-India dispatch with effortless fit exchanges across standard sizes XS–XXL.
                </p>
              </div>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-[var(--os-sand-200)] bg-[var(--os-white)] px-4 py-8 text-xs text-[var(--os-stone-600)] sm:px-6">
        <div className="mx-auto flex max-w-[1380px] flex-wrap items-center justify-between gap-4">
          <p className="font-display text-lg font-semibold text-[var(--os-charcoal-900)]">
            OUTFIT SENSE • Women’s Atelier
          </p>
          <div className="flex items-center gap-4">
            <a href="#top" className="hover:text-[var(--os-charcoal-900)] hover:underline">
              Back to 3D Stage
            </a>
            {panelTarget && (
              <Link to={panelTarget.to} className="font-semibold text-[var(--os-charcoal-900)] underline">
                {panelTarget.label} →
              </Link>
            )}
          </div>
        </div>
      </footer>

      <OrbitViewerModal
        product={orbitProduct}
        wishlisted={orbitProduct ? wishlistIds.includes(orbitProduct.id) : false}
        onToggleWishlist={handleToggleWishlist}
        onAddToBag={handleAddToBag}
        onClose={() => setOrbitProduct(null)}
      />

      <BagDrawer
        open={bagOpen}
        items={bagItems}
        onUpdateQuantity={handleUpdateBagQty}
        onRemoveItem={handleRemoveBagItem}
        onClose={() => setBagOpen(false)}
      />
    </div>
  );
}
