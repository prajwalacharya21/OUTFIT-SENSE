import { ChevronLeft, ChevronRight, Heart, Rotate3d, Search, ShoppingBag, SlidersHorizontal, Star } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { formatInr } from '../lib/format';
import { getProductRatingSummary, saveQuickStarRating } from './productRatings';

const CATEGORY_PILLS = [
  { slug: '', label: 'All Silhouettes' },
  { slug: 'anarkalis', label: 'Anarkalis' },
  { slug: 'kurtis', label: 'Kurtis' },
  { slug: 'lehengas', label: 'Lehengas' },
  { slug: 'sarees', label: 'Sarees' },
  { slug: 'maxi', label: 'Maxi' },
  { slug: 'midi', label: 'Midi' },
  { slug: 'mini', label: 'Mini' },
  { slug: 'boys-hoodies', label: 'Boys Hoodies' },
  { slug: 'mens-wear', label: "Men's Wear" },
  { slug: 'mens-t-shirts', label: "Men's T-Shirts" },
  { slug: 'mens-hoodies', label: "Men's Hoodies" },
  { slug: 'mens-shirts', label: "Men's Shirts" },
  { slug: 'mens-kurtas', label: "Men's Kurtas" },
  { slug: 'mens-trousers', label: "Men's Trousers" },
  { slug: 'co-ord-sets', label: 'Co-ord Sets' },
  { slug: 'evening-gowns', label: 'Evening Gowns' },
];

export function SpatialProductCarousel({
  products,
  selectedCategorySlug,
  onSelectCategorySlug,
  searchQuery,
  onSearchChange,
  wishlistIds,
  onToggleWishlist,
  onAddToBag,
  onOpenOrbit,
}) {
  const [activeIndex, setActiveIndex] = useState(0);
  const [selectedSizeByProduct, setSelectedSizeByProduct] = useState({});
  const [addedProductId, setAddedProductId] = useState(null);
  const [ratingsByProduct, setRatingsByProduct] = useState({});
  const [hoverStar, setHoverStar] = useState(0);

  function getRatingInfo(productId) {
    return ratingsByProduct[productId] || getProductRatingSummary(productId);
  }

  function handleRateProduct(productId, stars) {
    const summary = saveQuickStarRating(productId, stars);
    setRatingsByProduct((prev) => ({
      ...prev,
      [productId]: summary,
    }));
  }

  const safeIndex = products.length > 0 ? Math.min(activeIndex, products.length - 1) : 0;
  const activeProduct = products[safeIndex] || null;

  function stepCarousel(delta) {
    if (products.length <= 1) return;
    setActiveIndex((prev) => (prev + delta + products.length) % products.length);
  }

  function getChosenSize(product) {
    if (!product) return 'M';
    const preferred = selectedSizeByProduct[product.id];
    if (preferred) return preferred;
    const firstVariant = product.variants?.[0]?.size?.code;
    return firstVariant || 'M';
  }

  function handleAdd(product) {
    const sizeCode = getChosenSize(product);
    onAddToBag(product, sizeCode);
    setAddedProductId(product.id);
    window.setTimeout(() => {
      setAddedProductId((curr) => (curr === product.id ? null : curr));
    }, 1500);
  }

  return (
    <section
      id="spatial-carousel"
      aria-labelledby="spatial-carousel-heading"
      className="mx-auto max-w-[1380px] px-4 py-10 sm:px-6"
    >
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-widest text-[var(--os-champagne-700)]">
            3D Depth Showcase • Drag or Rotate 360°
          </p>
          <h2 id="spatial-carousel-heading" className="mt-1 font-display text-3xl font-semibold sm:text-4xl">
            Curated Boutique Rack
          </h2>
        </div>

        <div className="flex items-center gap-2">
          <div className="relative">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--os-stone-600)]"
              aria-hidden="true"
            />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => {
                setActiveIndex(0);
                onSearchChange(e.target.value);
              }}
              placeholder="Search dress, fabric..."
              aria-label="Search boutique garments"
              className="min-h-10 w-48 rounded-full border border-[var(--os-sand-200)] bg-[var(--os-white)]/85 pl-9 pr-3 text-xs font-medium focus:border-[var(--os-champagne-500)] sm:w-56"
            />
          </div>
          <span className="hidden items-center gap-1 rounded-full border border-[var(--os-sand-200)] bg-[var(--os-beige-100)] px-3 py-2 text-xs font-semibold text-[var(--os-stone-600)] md:inline-flex">
            <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
            {products.length} {products.length === 1 ? 'Piece' : 'Pieces'}
          </span>
        </div>
      </div>

      {/* Category Pills Row (matches MODEL.mp4 00:02 top pill strip) */}
      <div className="mt-5 flex flex-wrap gap-2" role="tablist" aria-label="Filter showcase by category">
        {CATEGORY_PILLS.map((pill) => {
          const active = selectedCategorySlug === pill.slug;
          return (
            <button
              key={pill.slug || 'all'}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => {
                setActiveIndex(0);
                onSelectCategorySlug(pill.slug);
              }}
              className={`min-h-9 rounded-full border px-4 text-xs font-semibold transition-all ${
                active
                  ? 'border-[var(--os-charcoal-900)] bg-[var(--os-charcoal-900)] text-[var(--os-ivory-50)] shadow-sm'
                  : 'border-[var(--os-sand-200)] bg-[var(--os-white)]/75 text-[var(--os-stone-600)] hover:border-[var(--os-champagne-500)] hover:text-[var(--os-charcoal-900)]'
              }`}
            >
              {pill.label}
            </button>
          );
        })}
      </div>

      {/* 3D Perspective Card Carousel */}
      {products.length === 0 ? (
        <div className="os-glass-surface mt-8 rounded-[2rem] p-12 text-center">
          <p className="font-display text-2xl font-semibold">No matching silhouettes found</p>
          <p className="mt-2 text-sm text-[var(--os-stone-600)]">
            Clear your search or category filter to view the full OUTFIT SENSE collection.
          </p>
          <button
            type="button"
            onClick={() => {
              onSelectCategorySlug('');
              onSearchChange('');
            }}
            className="mt-5 inline-flex min-h-10 items-center rounded-full bg-[var(--os-charcoal-900)] px-5 text-xs font-semibold text-[var(--os-ivory-50)]"
          >
            Reset Filters
          </button>
        </div>
      ) : (
        <div
          className="os-perspective-stage relative mt-6 overflow-hidden rounded-[2.25rem] border border-[var(--os-sand-200)] bg-[radial-gradient(circle_at_50%_40%,rgba(255,255,255,0.85),rgba(242,234,224,0.8))] px-3 py-10 shadow-[var(--shadow-soft)] sm:px-8"
          tabIndex={0}
          onKeyDown={(e) => {
            if (e.key === 'ArrowLeft') stepCarousel(-1);
            if (e.key === 'ArrowRight') stepCarousel(1);
          }}
        >
          {/* Left / Right Spatial Nav Arrows */}
          {products.length > 1 && (
            <>
              <button
                type="button"
                aria-label="Previous garment"
                onClick={() => stepCarousel(-1)}
                className="os-glass-surface absolute left-3 top-1/2 z-30 inline-flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full text-[var(--os-charcoal-900)] transition-transform hover:scale-105 sm:left-6"
              >
                <ChevronLeft className="h-5 w-5" aria-hidden="true" />
              </button>
              <button
                type="button"
                aria-label="Next garment"
                onClick={() => stepCarousel(1)}
                className="os-glass-surface absolute right-3 top-1/2 z-30 inline-flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full text-[var(--os-charcoal-900)] transition-transform hover:scale-105 sm:right-6"
              >
                <ChevronRight className="h-5 w-5" aria-hidden="true" />
              </button>
            </>
          )}

          {/* 3D Depth Stack Stage */}
          <div className="os-preserve-3d relative mx-auto flex h-[540px] max-w-[980px] items-center justify-center sm:h-[580px]">
            {products.map((prod, idx) => {
              let offset = idx - safeIndex;
              if (products.length > 3) {
                if (offset > products.length / 2) offset -= products.length;
                if (offset < -products.length / 2) offset += products.length;
              }
              const absOffset = Math.abs(offset);
              if (absOffset > 2) return null;

              const isCenter = offset === 0;
              const translateX = offset * 215;
              const translateZ = -absOffset * 125;
              const rotateY = offset * -17;
              const scale = isCenter ? 1 : absOffset === 1 ? 0.84 : 0.7;
              const opacity = isCenter ? 1 : absOffset === 1 ? 0.78 : 0.42;
              const zIndex = 30 - absOffset * 10;

              const primaryImg = prod.images?.[0]?.public_url;
              const wishlisted = wishlistIds.includes(prod.id);

              return (
                <article
                  key={prod.id}
                  onClick={() => {
                    if (!isCenter) setActiveIndex(idx);
                  }}
                  style={{
                    transform: `translate3d(${translateX}px, 0, ${translateZ}px) rotateY(${rotateY}deg) scale(${scale})`,
                    opacity,
                    zIndex,
                  }}
                  className={`os-glass-surface absolute w-[280px] rounded-[1.75rem] p-3.5 transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] sm:w-[325px] ${
                    isCenter ? 'cursor-default ring-1 ring-[var(--os-champagne-500)]/60' : 'cursor-pointer hover:opacity-95'
                  }`}
                >
                  <div className="relative aspect-[3/4] overflow-hidden rounded-[1.25rem] bg-[var(--os-beige-100)]">
                    {primaryImg && (
                      <img
                        src={primaryImg}
                        alt={prod.title}
                        className="h-full w-full object-cover object-top"
                      />
                    )}

                    {/* Top badges */}
                    <div className="absolute left-2.5 top-2.5 flex flex-wrap gap-1.5">
                      {prod.category?.name && (
                        <span className="rounded-full bg-[var(--os-white)]/85 px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-[var(--os-charcoal-900)] backdrop-blur">
                          {prod.category.name}
                        </span>
                      )}
                    </div>

                    {/* Wishlist heart button */}
                    <button
                      type="button"
                      aria-label={wishlisted ? `Remove ${prod.title} from wishlist` : `Save ${prod.title} to wishlist`}
                      onClick={(e) => {
                        e.stopPropagation();
                        onToggleWishlist(prod.id);
                      }}
                      className="absolute right-2.5 top-2.5 inline-flex h-9 w-9 items-center justify-center rounded-full bg-[var(--os-white)]/85 text-[var(--os-charcoal-900)] backdrop-blur transition-transform hover:scale-105"
                    >
                      <Heart
                        className={`h-4 w-4 ${wishlisted ? 'fill-[var(--os-error)] text-[var(--os-error)]' : ''}`}
                        aria-hidden="true"
                      />
                    </button>

                    {/* Iconic MODEL.mp4 360° sphere trigger on center card */}
                    {isCenter && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onOpenOrbit(prod);
                        }}
                        aria-label={`Open 360 degree view for ${prod.title}`}
                        className="os-glass-surface absolute bottom-3 left-1/2 flex -translate-x-1/2 items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold text-[var(--os-charcoal-900)] shadow-lg transition-transform hover:scale-105"
                      >
                        <Rotate3d className="h-4 w-4 text-[var(--os-champagne-700)]" aria-hidden="true" />
                        <span>360° Orbit</span>
                      </button>
                    )}
                  </div>

                  {/* Card details */}
                  <div className="mt-3 px-1">
                    <div className="flex items-baseline justify-between gap-2">
                      {isCenter ? (
                        <Link
                          to={`/product/${prod.id}`}
                          className="truncate font-display text-lg font-semibold text-[var(--os-charcoal-900)] hover:underline"
                        >
                          {prod.title}
                        </Link>
                      ) : (
                        <h3 className="truncate font-display text-lg font-semibold text-[var(--os-charcoal-900)]">
                          {prod.title}
                        </h3>
                      )}
                      {isCenter && (
                        <Link
                          to={`/product/${prod.id}`}
                          className="shrink-0 text-[11px] font-semibold uppercase tracking-wider text-[var(--os-champagne-700)] underline"
                        >
                          View
                        </Link>
                      )}
                    </div>
                    <div className="mt-1 flex items-baseline justify-between gap-2">
                      <div className="flex items-baseline gap-2">
                        <span className="text-sm font-bold text-[var(--os-charcoal-900)]">
                          {formatInr(prod.discount_price || prod.selling_price)}
                        </span>
                        {prod.mrp > (prod.discount_price || prod.selling_price) && (
                          <span className="text-xs text-[var(--os-stone-600)] line-through">
                            {formatInr(prod.mrp)}
                          </span>
                        )}
                      </div>
                      {prod.fabric?.name && (
                        <span className="text-[11px] text-[var(--os-stone-600)]">{prod.fabric.name}</span>
                      )}
                    </div>

                    {(() => {
                      const ratingInfo = getRatingInfo(prod.id);
                      const displayStars = isCenter && hoverStar > 0 ? hoverStar : ratingInfo.userRating || Math.round(ratingInfo.avgRating);
                      return (
                        <div className="mt-2 flex items-center justify-between gap-2 border-t border-[var(--os-sand-200)]/70 pt-2">
                          <div
                            className="flex items-center gap-0.5"
                            role={isCenter ? 'group' : undefined}
                            aria-label={isCenter ? `Rate ${prod.title}` : undefined}
                            onMouseLeave={() => isCenter && setHoverStar(0)}
                          >
                            {[1, 2, 3, 4, 5].map((starNum) => {
                              const filled = starNum <= displayStars;
                              return isCenter ? (
                                <button
                                  key={starNum}
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    handleRateProduct(prod.id, starNum);
                                  }}
                                  onMouseEnter={() => setHoverStar(starNum)}
                                  aria-label={`Rate ${prod.title} ${starNum} ${starNum === 1 ? 'star' : 'stars'}`}
                                  aria-pressed={ratingInfo.userRating === starNum}
                                  className="rounded p-0.5 text-[var(--os-champagne-700)] transition-transform hover:scale-110"
                                >
                                  <Star
                                    className={`h-3.5 w-3.5 ${filled ? 'fill-current' : ''}`}
                                    aria-hidden="true"
                                  />
                                </button>
                              ) : (
                                <Star
                                  key={starNum}
                                  className={`h-3 w-3 text-[var(--os-champagne-700)] ${filled ? 'fill-current' : 'opacity-40'}`}
                                  aria-hidden="true"
                                />
                              );
                            })}
                          </div>
                          <span className="text-[11px] font-medium text-[var(--os-stone-600)]">
                            {ratingInfo.count > 0
                              ? `${ratingInfo.avgRating} (${ratingInfo.count})`
                              : isCenter
                                ? 'Tap to rate'
                                : 'No ratings'}
                          </span>
                        </div>
                      );
                    })()}
                  </div>
                </article>
              );
            })}
          </div>

          {/* Active Card Controls Strip (Size pills + Swatch + Add to Bag — mirrors MODEL.mp4 00:03) */}
          {activeProduct && (
            <div className="mx-auto mt-2 flex max-w-2xl flex-wrap items-center justify-between gap-4 rounded-full border border-[var(--os-sand-200)] bg-[var(--os-white)]/90 px-4 py-2.5 shadow-sm backdrop-blur">
              <div className="flex flex-wrap items-center gap-2">
                {activeProduct.variants?.[0]?.colour && (
                  <span
                    title={activeProduct.variants[0].colour.name}
                    className="inline-flex h-6 w-6 rounded-full border border-[var(--os-charcoal-700)]/30 shadow-inner"
                    style={{
                      backgroundColor: activeProduct.variants[0].colour.hex_code || '#FAF7F2',
                    }}
                  />
                )}
                <span className="text-[11px] font-semibold uppercase tracking-wider text-[var(--os-stone-600)]">
                  Size
                </span>
                <div className="flex flex-wrap gap-1">
                  {(activeProduct.variants?.length
                    ? activeProduct.variants.map((v) => v.size?.code).filter(Boolean)
                    : ['S', 'M', 'L']
                  ).map((sizeCode) => {
                    const chosen = getChosenSize(activeProduct) === sizeCode;
                    return (
                      <button
                        key={sizeCode}
                        type="button"
                        onClick={() =>
                          setSelectedSizeByProduct((prev) => ({
                            ...prev,
                            [activeProduct.id]: sizeCode,
                          }))
                        }
                        className={`min-h-7 min-w-8 rounded-full px-2.5 text-xs font-semibold transition-colors ${
                          chosen
                            ? 'bg-[var(--os-charcoal-900)] text-[var(--os-ivory-50)]'
                            : 'bg-[var(--os-beige-100)] text-[var(--os-charcoal-700)] hover:bg-[var(--os-sand-200)]'
                        }`}
                      >
                        {sizeCode}
                      </button>
                    );
                  })}
                </div>
              </div>

              <button
                type="button"
                onClick={() => handleAdd(activeProduct)}
                className="inline-flex min-h-10 items-center gap-2 rounded-full bg-[var(--os-charcoal-900)] px-5 text-xs font-semibold uppercase tracking-wider text-[var(--os-ivory-50)] transition-colors hover:bg-[var(--os-charcoal-700)]"
              >
                <ShoppingBag className="h-3.5 w-3.5" aria-hidden="true" />
                {addedProductId === activeProduct.id ? 'Added to Bag ✓' : 'Add to Bag'}
              </button>
            </div>
          )}

          {/* Dot Navigation */}
          {products.length > 1 && (
            <div className="mt-5 flex justify-center gap-1.5">
              {products.map((prod, idx) => (
                <button
                  key={prod.id}
                  type="button"
                  aria-label={`Focus ${prod.title}`}
                  onClick={() => setActiveIndex(idx)}
                  className={`h-2 rounded-full transition-all ${
                    idx === safeIndex
                      ? 'w-7 bg-[var(--os-charcoal-900)]'
                      : 'w-2 bg-[var(--os-sand-200)] hover:bg-[var(--os-champagne-500)]'
                  }`}
                />
              ))}
            </div>
          )}
        </div>
      )}
    </section>
  );
}
