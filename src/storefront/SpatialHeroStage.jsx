import { ArrowUpRight, Rotate3d, Sparkles } from 'lucide-react';
import { useState } from 'react';
import { SpatialSpotlightReel } from './SpatialSpotlightReel';

const HERO_MODES = {
  'new-in': {
    eyebrow: 'NEW IN • SEASON EDIT',
    headline: 'Change of season, calm your wardrobe.',
    caption:
      'Spatial editorial silhouettes crafted for sunlit coastal afternoons and warm festive evenings.',
    ctaLabel: 'Explore New In 3D',
  },
  collections: {
    eyebrow: 'ATELIER • COLLECTIONS',
    headline: 'Tactile weaves in three-dimensional motion.',
    caption:
      'Drag and inspect every fold, pleat, and tailored collar in interactive 360° studio depth.',
    ctaLabel: 'Enter 3D Carousel',
  },
  explore: {
    eyebrow: 'UDUPI • BESPOKE ARCHIVE',
    headline: 'Effortless forms from Mulmul to Chanderi.',
    caption:
      'Discover modern women’s dresses curated in Warm Ivory, Soft Beige, Charcoal, Rosewood & Emerald.',
    ctaLabel: 'Browse All Pieces',
  },
};

const SPATIAL_TILES = [
  { label: 'Anarkalis', slug: 'anarkalis', badge: 'Festive Silk', img: '/ref-catalog/royal-navy-pearl-zari-anarkali-suit/1-front.jpg' },
  { label: 'Sarees', slug: 'sarees', badge: 'Handloom Drape', img: '/ref-catalog/crimson-mirror-bandhani-silk-saree/1-front.png' },
  { label: 'Co-ord Sets', slug: 'co-ord-sets', badge: 'Resort Linen', img: '/ref-catalog/warm-ivory-botanical-linen-coord-set/1-front.jpg' },
  { label: 'Maxi Dresses', slug: 'maxi', badge: 'Fluid Length', img: '/ai-catalog/warm-ivory-linen-tiered-maxi-dress/1-front.jpg' },
  { label: "Men's Shirts", slug: 'mens-shirts', badge: 'Tailored Linen', img: '/ref-catalog/mens-sage-slate-tailored-linen-shirt/1-front.jpg' },
  { label: "Men's Kurtas", slug: 'mens-kurtas', badge: 'Heritage Festive', img: '/ref-catalog/mens-navy-botanical-sleeve-kurta-set/1-front.jpg' },
  { label: "Men's Hoodies", slug: 'mens-hoodies', badge: 'Heavyweight Fleece', img: '/ref-catalog/mens-midnight-navy-signature-hoodie/1-front.jpg' },
  { label: '360° Studio', slug: 'orbit-first', badge: 'Interactive', img: '/ai-catalog/rosewood-wrap-belt-midi-dress/2-side.jpg' },
];

export function SpatialHeroStage({
  activeMode,
  onSelectMode,
  onPickCategory,
  onOpenFeaturedOrbit,
  featuredProduct,
  showcaseProducts = [],
}) {
  const [tilt, setTilt] = useState({ x: 0, y: 0 });
  const copy = HERO_MODES[activeMode] || HERO_MODES.collections;

  function handlePointerMove(e) {
    const rect = e.currentTarget.getBoundingClientRect();
    const normX = (e.clientX - rect.left) / rect.width - 0.5;
    const normY = (e.clientY - rect.top) / rect.height - 0.5;
    setTilt({
      x: Math.max(-5, Math.min(5, -normY * 7)),
      y: Math.max(-6, Math.min(6, normX * 8)),
    });
  }

  function handlePointerLeave() {
    setTilt({ x: 0, y: 0 });
  }

  return (
    <section
      id="top"
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
      className="os-perspective-stage relative mx-auto max-w-[1380px] px-4 pb-12 pt-8 sm:px-6 lg:pt-12"
    >
      {/* Spatial Atelier Architectural Backdrop Glow */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-6 top-4 -z-10 h-[540px] rounded-[2.5rem] border border-[var(--os-sand-200)] bg-[radial-gradient(circle_at_28%_30%,rgba(197,164,109,0.22),transparent_55%),radial-gradient(circle_at_78%_70%,rgba(229,221,208,0.65),transparent_55%),linear-gradient(160deg,#FAF7F2_0%,#EDE3D4_100%)] shadow-[var(--shadow-soft)]"
      />

      <div
        className="os-preserve-3d grid items-center gap-6 transition-transform duration-300 ease-out lg:grid-cols-12 lg:gap-8"
        style={{
          transform: `rotateX(${tilt.x * 0.4}deg) rotateY(${tilt.y * 0.4}deg)`,
        }}
      >
        {/* Left Angled Editorial Feature Panel (mirrors MODEL.mp4 00:00) */}
        <div
          className="os-glass-surface os-preserve-3d relative overflow-hidden rounded-[2rem] p-5 sm:p-7 lg:col-span-6"
          style={{
            transform: `rotateY(${Math.max(2, 5 + tilt.y * 0.35)}deg)`,
          }}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--os-ivory-50)]/90 px-3 py-1 text-[11px] font-semibold uppercase tracking-widest text-[var(--os-champagne-700)]">
              <Sparkles className="h-3 w-3" aria-hidden="true" />
              {copy.eyebrow}
            </span>
            {featuredProduct && (
              <button
                type="button"
                onClick={() => onOpenFeaturedOrbit(featuredProduct)}
                className="inline-flex items-center gap-1.5 rounded-full border border-[var(--os-champagne-500)] bg-[var(--os-white)]/85 px-3 py-1 text-xs font-semibold text-[var(--os-charcoal-900)] transition-transform hover:scale-105"
              >
                <Rotate3d className="h-3.5 w-3.5 text-[var(--os-champagne-700)]" aria-hidden="true" />
                360° Preview
              </button>
            )}
          </div>

          <div className="mt-5 grid items-center gap-6 sm:grid-cols-12">
            <div className="sm:col-span-7">
              <h1 className="font-display text-4xl font-semibold leading-[1.05] text-[var(--os-charcoal-900)] sm:text-5xl">
                {copy.headline}
              </h1>
              <p className="mt-4 text-sm leading-relaxed text-[var(--os-stone-600)]">{copy.caption}</p>

              <div className="mt-6 flex flex-wrap gap-2.5">
                <a
                  href="#spatial-carousel"
                  className="inline-flex min-h-11 items-center gap-2 rounded-full bg-[var(--os-charcoal-900)] px-5 text-sm font-semibold text-[var(--os-ivory-50)] transition-transform hover:-translate-y-0.5 hover:bg-[var(--os-charcoal-700)]"
                >
                  {copy.ctaLabel}
                  <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
                </a>
                <button
                  type="button"
                  onClick={() =>
                    onSelectMode(activeMode === 'collections' ? 'new-in' : 'collections')
                  }
                  className="inline-flex min-h-11 items-center rounded-full border border-[var(--os-sand-200)] bg-[var(--os-white)]/80 px-4 text-xs font-semibold uppercase tracking-wider text-[var(--os-charcoal-900)] hover:border-[var(--os-champagne-500)]"
                >
                  Switch Edit
                </button>
              </div>
            </div>

            <div className="sm:col-span-5">
              <SpatialSpotlightReel
                featuredProduct={featuredProduct}
                showcaseProducts={showcaseProducts}
                onOpenOrbit={onOpenFeaturedOrbit}
              />
            </div>
          </div>
        </div>

        {/* Right Angled 3D Category Tile Wall (2x4 glass matrix from MODEL.mp4 00:00-00:01) */}
        <div
          className="os-preserve-3d lg:col-span-6"
          style={{
            transform: `rotateY(${Math.min(-2, -5 + tilt.y * 0.35)}deg)`,
          }}
        >
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 sm:gap-3.5">
            {SPATIAL_TILES.map((tile) => (
              <button
                key={tile.label}
                type="button"
                onClick={() => {
                  if (tile.slug === 'orbit-first' && featuredProduct) {
                    onOpenFeaturedOrbit(featuredProduct);
                  } else {
                    onPickCategory(tile.slug === 'all' ? '' : tile.slug);
                    document.getElementById('spatial-carousel')?.scrollIntoView({ behavior: 'smooth' });
                  }
                }}
                className="os-glass-tile group relative flex flex-col overflow-hidden rounded-2xl p-2 text-left"
              >
                <div className="relative aspect-[4/5] w-full overflow-hidden rounded-xl bg-[var(--os-beige-100)]">
                  <img
                    src={tile.img}
                    alt={tile.label}
                    className="h-full w-full object-cover object-top transition-transform duration-500 group-hover:scale-105"
                  />
                  <span className="absolute right-1.5 top-1.5 inline-flex h-6 w-6 items-center justify-center rounded-full bg-[var(--os-white)]/85 text-[var(--os-charcoal-900)] shadow-sm transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5">
                    {tile.slug === 'orbit-first' ? (
                      <Rotate3d className="h-3.5 w-3.5 text-[var(--os-champagne-700)]" aria-hidden="true" />
                    ) : (
                      <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                    )}
                  </span>
                </div>
                <p className="mt-2 truncate px-1 text-xs font-semibold text-[var(--os-charcoal-900)]">
                  {tile.label}
                </p>
                <p className="truncate px-1 pb-0.5 text-[10px] text-[var(--os-stone-600)]">
                  {tile.badge}
                </p>
              </button>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
