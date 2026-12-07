import { ArrowUpRight, Rotate3d, Shirt, ShoppingBag } from 'lucide-react';
import { Link } from 'react-router-dom';
import { formatInr } from '../lib/format';

const MENS_DEPARTMENT_CARDS = [
  {
    slug: 'mens-t-shirts',
    name: "Men's T-Shirts",
    subtitle: 'Heavyweight Combed & Supima Crewnecks',
    fitNote: 'Relaxed & Classic Fit • XS–XXL',
  },
  {
    slug: 'mens-hoodies',
    name: "Men's Hoodies & Sweatshirts",
    subtitle: 'Loopback Cotton Fleece Pullovers',
    fitNote: 'Drop-Shoulder Silhouette • S–XXL',
  },
  {
    slug: 'mens-shirts',
    name: "Men's Shirts",
    subtitle: 'Breathable Coastal Linen & Structured Oxford',
    fitNote: 'Tailored Collar • All Seasons',
  },
  {
    slug: 'mens-kurtas',
    name: "Men's Ethnic Kurtas",
    subtitle: 'Chanderi Silk & Mulmul Festive Edits',
    fitNote: 'Udupi Heritage Craft • S–XXL',
  },
  {
    slug: 'mens-trousers',
    name: "Men's Trousers & Chinos",
    subtitle: 'Pleated Wide-Leg & Straight Tailoring',
    fitNote: 'Cotton Twill & Linen Blend',
  },
];

const MENS_SLUGS = new Set(MENS_DEPARTMENT_CARDS.map((c) => c.slug));

export function MensSection({
  products,
  onSelectCategorySlug,
  onOpenOrbit,
  onAddToBag,
}) {
  const mensProducts = (products || []).filter((p) => {
    const slug = p.category?.slug || '';
    return MENS_SLUGS.has(slug) || slug === 'mens-wear';
  });

  function countForSlug(slug) {
    return mensProducts.filter((p) => p.category?.slug === slug).length;
  }

  return (
    <section
      id="mens-section"
      aria-labelledby="mens-section-heading"
      className="mx-auto max-w-[1380px] px-4 py-12 sm:px-6"
    >
      <div className="os-glass-surface rounded-[2.25rem] p-6 sm:p-10">
        <div className="border-b border-[var(--os-sand-200)] pb-5">
          <p className="text-xs font-semibold uppercase tracking-widest text-[var(--os-champagne-700)]">
            OUTFIT SENSE • Men’s Atelier
          </p>
          <h2 id="mens-section-heading" className="mt-1 font-display text-3xl font-semibold sm:text-4xl">
            The Men’s Section
          </h2>
          <p className="mt-1.5 max-w-2xl text-sm text-[var(--os-stone-600)]">
            Explore structured menswear essentials from Supima crewnecks and fleece hoodies to coastal linen shirts and festive Chanderi kurtas.
          </p>
        </div>

        {/* 3D Glass Category Wall for Men's Subcategories */}
        <div className="os-perspective-stage mt-7 grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
          {MENS_DEPARTMENT_CARDS.map((card) => {
            const count = countForSlug(card.slug);
            return (
              <button
                key={card.slug}
                type="button"
                onClick={() => {
                  onSelectCategorySlug(card.slug);
                  document.getElementById('spatial-carousel')?.scrollIntoView({ behavior: 'smooth' });
                }}
                className="os-glass-tile group flex flex-col justify-between rounded-2xl p-4 text-left"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-[var(--os-sand-200)] bg-[var(--os-ivory-50)] text-[var(--os-champagne-700)] transition-colors group-hover:bg-[var(--os-charcoal-900)] group-hover:text-[var(--os-ivory-50)]">
                      <Shirt className="h-5 w-5" aria-hidden="true" />
                    </span>
                    <span className="rounded-full bg-[var(--os-beige-100)] px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-[var(--os-stone-600)]">
                      {count} {count === 1 ? 'item' : 'items'}
                    </span>
                  </div>

                  <h3 className="mt-4 font-display text-xl font-semibold text-[var(--os-charcoal-900)]">
                    {card.name}
                  </h3>
                  <p className="mt-1 text-xs leading-relaxed text-[var(--os-stone-600)]">
                    {card.subtitle}
                  </p>
                </div>

                <div className="mt-4 flex items-center justify-between border-t border-[var(--os-sand-200)]/80 pt-2.5 text-[11px] font-semibold text-[var(--os-champagne-700)]">
                  <span>{card.fitNote}</span>
                  <ArrowUpRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" aria-hidden="true" />
                </div>
              </button>
            );
          })}
        </div>

        {/* Live Men's Products Grid */}
        {mensProducts.length > 0 && (
          <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {mensProducts.map((prod) => {
              const primaryImg = prod.images?.[0]?.public_url;
              const defaultSize = prod.variants?.[0]?.size?.code || 'L';

              return (
                <article
                  key={prod.id}
                  className="flex flex-col overflow-hidden rounded-2xl border border-[var(--os-sand-200)] bg-[var(--os-white)] p-3 shadow-[var(--shadow-card)]"
                >
                  <div className="relative aspect-[3/4] overflow-hidden rounded-xl bg-[var(--os-beige-100)]">
                    <Link to={`/product/${prod.id}`} className="block h-full w-full">
                      {primaryImg ? (
                        <img
                          src={primaryImg}
                          alt={prod.title}
                          className="h-full w-full object-cover object-top"
                        />
                      ) : (
                        <div className="flex h-full w-full items-center justify-center text-[var(--os-stone-600)]">
                          <Shirt className="h-10 w-10" aria-hidden="true" />
                        </div>
                      )}
                    </Link>
                    <button
                      type="button"
                      onClick={() => onOpenOrbit(prod)}
                      className="os-glass-surface absolute bottom-3 left-3 inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold text-[var(--os-charcoal-900)]"
                    >
                      <Rotate3d className="h-3.5 w-3.5 text-[var(--os-champagne-700)]" aria-hidden="true" />
                      360° Orbit
                    </button>
                  </div>

                  <div className="mt-3 flex items-center justify-between gap-2 px-1">
                    <Link to={`/product/${prod.id}`} className="min-w-0 hover:underline">
                      <p className="truncate font-display text-lg font-semibold">{prod.title}</p>
                      <p className="text-sm font-bold">{formatInr(prod.discount_price || prod.selling_price)}</p>
                    </Link>
                    <button
                      type="button"
                      onClick={() => onAddToBag(prod, defaultSize)}
                      className="inline-flex min-h-9 shrink-0 items-center gap-1.5 rounded-full bg-[var(--os-charcoal-900)] px-3.5 text-xs font-semibold text-[var(--os-ivory-50)]"
                    >
                      <ShoppingBag className="h-3.5 w-3.5" aria-hidden="true" />
                      Add ({defaultSize})
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}
