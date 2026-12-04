import Link from 'next/link';
import { ArrowRight, ShieldCheck, Sparkles } from 'lucide-react';

const PLANNED_CATEGORIES = [
  {
    slug: 'casual-wear',
    title: 'Casual Wear',
    subcategories: 'Maxi, Midi, Mini & Sundresses',
  },
  {
    slug: 'ethnic-festive',
    title: 'Ethnic & Festive Wear',
    subcategories: 'Anarkalis, Kurtis, Lehengas & Sarees',
  },
  {
    slug: 'indo-western',
    title: 'Indo-Western',
    subcategories: 'Co-ord Sets, Jumpsuits & Tunics',
  },
  {
    slug: 'party-occasion',
    title: 'Party & Occasion Wear',
    subcategories: 'Evening Gowns & Cocktail Dresses',
  },
] as const;

export default function HomePage() {
  return (
    <div>
      {/* Editorial Hero Section */}
      <section className="border-b border-[var(--os-sand-200)] bg-[var(--os-beige-100)]">
        <div className="mx-auto grid max-w-[1440px] gap-10 px-4 py-14 sm:px-6 lg:grid-cols-12 lg:items-center lg:px-10 lg:py-20">
          <div className="lg:col-span-7">
            <p className="inline-flex items-center gap-2 rounded-full border border-[var(--os-champagne-500)] bg-[var(--os-ivory-50)] px-3.5 py-1.5 text-xs font-semibold uppercase tracking-widest text-[var(--os-champagne-700)]">
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              Modern Editorial Fashion Boutique
            </p>
            <h1 className="mt-5 font-display text-4xl font-semibold leading-[1.08] tracking-tight text-[var(--os-charcoal-900)] sm:text-5xl lg:text-6xl">
              Effortless silhouettes crafted for everyday poise and festive grace.
            </h1>
            <p className="mt-5 max-w-2xl text-base leading-relaxed text-[var(--os-stone-600)] sm:text-lg">
              OUTFIT SENSE is a single-brand women’s fashion store based in Udupi, Karnataka.
              Currently in Phase 1 architectural setup—awaiting final brand photography, SKU
              catalogue, and delivery configuration.
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-4">
              <Link
                href="/collections"
                className="inline-flex min-h-12 items-center gap-2 rounded-full bg-[var(--os-charcoal-900)] px-6 py-3 text-sm font-semibold text-[var(--os-ivory-50)] transition-colors duration-150 hover:bg-[var(--os-charcoal-700)]"
              >
                Explore Collections
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
              <Link
                href="/products"
                className="inline-flex min-h-12 items-center rounded-full border border-[var(--os-charcoal-900)] bg-transparent px-6 py-3 text-sm font-semibold text-[var(--os-charcoal-900)] transition-colors duration-150 hover:bg-[var(--os-ivory-50)]"
              >
                Catalogue Architecture
              </Link>
            </div>
          </div>

          <div className="lg:col-span-5">
            <div className="rounded-[var(--radius-glass)] border border-[var(--os-glass-border)] bg-[var(--os-glass-light)] p-6 shadow-[var(--shadow-soft)] sm:p-8">
              <p className="text-xs font-semibold uppercase tracking-widest text-[var(--os-champagne-700)]">
                Phase 1 Foundation Active
              </p>
              <h2 className="mt-2 font-display text-2xl font-semibold text-[var(--os-charcoal-900)]">
                Provisional Palette & Route Boundaries
              </h2>
              <p className="mt-3 text-sm leading-relaxed text-[var(--os-stone-600)]">
                Warm Ivory, Soft Beige, Charcoal, and Champagne Gold tokens are active as
                provisional CSS variables. Storefront, Admin, and Staff routes are cleanly isolated.
              </p>
              <dl className="mt-6 grid grid-cols-2 gap-3 text-xs">
                <div className="rounded-xl border border-[var(--os-sand-200)] bg-[var(--os-white)] p-3">
                  <dt className="text-[var(--os-stone-600)]">Storefront</dt>
                  <dd className="mt-1 font-semibold text-[var(--os-charcoal-900)]">
                    Phase 3 Target
                  </dd>
                </div>
                <div className="rounded-xl border border-[var(--os-sand-200)] bg-[var(--os-white)] p-3">
                  <dt className="text-[var(--os-stone-600)]">Admin Panel</dt>
                  <dd className="mt-1 font-semibold text-[var(--os-charcoal-900)]">
                    Phase 2 Target
                  </dd>
                </div>
                <div className="rounded-xl border border-[var(--os-sand-200)] bg-[var(--os-white)] p-3">
                  <dt className="text-[var(--os-stone-600)]">Staff Panel</dt>
                  <dd className="mt-1 font-semibold text-[var(--os-charcoal-900)]">
                    Phase 4 Target
                  </dd>
                </div>
                <div className="rounded-xl border border-[var(--os-sand-200)] bg-[var(--os-white)] p-3">
                  <dt className="text-[var(--os-stone-600)]">Payments & GST</dt>
                  <dd className="mt-1 font-semibold text-[var(--os-charcoal-900)]">
                    Phase 5 Target
                  </dd>
                </div>
              </dl>
            </div>
          </div>
        </div>
      </section>

      {/* Planned Category Structure */}
      <section className="mx-auto max-w-[1440px] px-4 py-14 sm:px-6 lg:px-10 lg:py-20">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-widest text-[var(--os-champagne-700)]">
              Defined Categories
            </p>
            <h2 className="mt-2 font-display text-3xl font-semibold text-[var(--os-charcoal-900)] sm:text-4xl">
              Curated Wardrobe Architecture
            </h2>
          </div>
          <Link
            href="/collections"
            className="text-sm font-semibold text-[var(--os-charcoal-900)] underline underline-offset-4"
          >
            View all collection routes
          </Link>
        </div>

        <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {PLANNED_CATEGORIES.map((category) => (
            <Link
              key={category.slug}
              href={`/collections?category=${category.slug}`}
              className="group flex flex-col justify-between rounded-[var(--radius-card)] border border-[var(--os-sand-200)] bg-[var(--os-white)] p-6 shadow-[var(--shadow-card)] transition-colors duration-150 hover:border-[var(--os-champagne-500)]"
            >
              <div>
                <p className="text-xs font-semibold uppercase tracking-widest text-[var(--os-stone-600)]">
                  Category
                </p>
                <h3 className="mt-2 font-display text-2xl font-semibold text-[var(--os-charcoal-900)]">
                  {category.title}
                </h3>
                <p className="mt-2 text-sm text-[var(--os-stone-600)]">{category.subcategories}</p>
              </div>
              <span className="mt-6 inline-flex items-center gap-1.5 text-sm font-semibold text-[var(--os-charcoal-900)]">
                Browse route
                <ArrowRight
                  className="h-4 w-4 transition-transform duration-150 group-hover:translate-x-1"
                  aria-hidden="true"
                />
              </span>
            </Link>
          ))}
        </div>

        <div className="mt-12 flex items-start gap-3 rounded-[var(--radius-card)] border border-[var(--os-sand-200)] bg-[var(--os-beige-100)] p-5">
          <ShieldCheck
            className="mt-0.5 h-5 w-5 shrink-0 text-[var(--os-champagne-700)]"
            aria-hidden="true"
          />
          <p className="text-sm leading-relaxed text-[var(--os-charcoal-700)]">
            <strong>Truthfulness Guard:</strong> No placeholder product prices, stock counts,
            reviews, delivery promises, or GST details are published on this storefront prior to
            Admin catalogue setup (Phase 2) and confirmed business configuration (Phase 5).
          </p>
        </div>
      </section>
    </div>
  );
}
