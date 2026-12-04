import Link from 'next/link';
import { Search, ShoppingBag, User } from 'lucide-react';

const PRIMARY_NAV = [
  { href: '/collections?category=casual-wear', label: 'Casual Wear' },
  { href: '/collections?category=ethnic-festive', label: 'Ethnic & Festive' },
  { href: '/collections?category=indo-western', label: 'Indo-Western' },
  { href: '/collections?category=party-occasion', label: 'Party & Occasion' },
  { href: '/collections', label: 'Collections' },
] as const;

export default function StorefrontLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <div className="flex min-h-dvh flex-col bg-[var(--os-ivory-50)] text-[var(--os-charcoal-900)]">
      <div className="border-b border-[var(--os-sand-200)] bg-[var(--os-charcoal-900)] px-4 py-2 text-center text-xs tracking-wide text-[var(--os-ivory-50)]">
        OUTFIT SENSE • Udupi, Karnataka • Phase 1 Storefront Foundation
      </div>

      <header className="sticky top-0 z-40 border-b border-[var(--os-sand-200)] bg-[var(--os-glass-light)] backdrop-blur-md">
        <div className="mx-auto flex max-w-[1440px] items-center justify-between gap-4 px-4 py-3 sm:px-6 lg:px-10">
          <Link
            href="/"
            className="font-display text-2xl font-semibold tracking-[0.08em] text-[var(--os-charcoal-900)]"
          >
            OUTFIT SENSE
          </Link>

          <nav aria-label="Primary collections" className="hidden items-center gap-2 lg:flex">
            {PRIMARY_NAV.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className="rounded-full border border-transparent px-3.5 py-2 text-sm font-medium text-[var(--os-charcoal-700)] transition-colors duration-150 hover:border-[var(--os-champagne-500)] hover:bg-[var(--os-beige-100)] hover:text-[var(--os-charcoal-900)]"
              >
                {item.label}
              </Link>
            ))}
          </nav>

          <div className="flex items-center gap-2">
            <Link
              href="/products"
              aria-label="Browse catalogue"
              className="inline-flex h-11 min-w-11 items-center justify-center rounded-full border border-[var(--os-sand-200)] bg-[var(--os-white)] px-3 text-sm font-medium text-[var(--os-charcoal-900)] hover:border-[var(--os-champagne-500)]"
            >
              <Search className="h-4 w-4" aria-hidden="true" />
              <span className="ml-2 hidden sm:inline">Explore</span>
            </Link>
            <Link
              href="/admin"
              aria-label="Admin portal"
              className="inline-flex h-11 w-11 items-center justify-center rounded-full border border-[var(--os-sand-200)] bg-[var(--os-white)] text-[var(--os-charcoal-900)] hover:border-[var(--os-champagne-500)]"
            >
              <User className="h-4 w-4" aria-hidden="true" />
            </Link>
            <Link
              href="/products"
              aria-label="Shopping bag"
              className="inline-flex h-11 w-11 items-center justify-center rounded-full bg-[var(--os-charcoal-900)] text-[var(--os-ivory-50)] hover:bg-[var(--os-charcoal-700)]"
            >
              <ShoppingBag className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>
        </div>
      </header>

      <main id="main-content" className="flex-1">
        {children}
      </main>

      <footer className="border-t border-[var(--os-sand-200)] bg-[var(--os-beige-100)]">
        <div className="mx-auto grid max-w-[1440px] gap-8 px-4 py-12 sm:grid-cols-2 sm:px-6 lg:grid-cols-4 lg:px-10">
          <div>
            <p className="font-display text-xl font-semibold tracking-wider">OUTFIT SENSE</p>
            <p className="mt-2 text-sm leading-relaxed text-[var(--os-stone-600)]">
              Curated and in-house women’s fashion based in Udupi, Karnataka. Everyday comfort and
              occasion elegance.
            </p>
          </div>
          <div>
            <h2 className="text-xs font-semibold uppercase tracking-widest text-[var(--os-stone-600)]">
              Categories
            </h2>
            <ul className="mt-3 space-y-2 text-sm">
              {PRIMARY_NAV.map((item) => (
                <li key={item.href}>
                  <Link href={item.href} className="hover:underline">
                    {item.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
          <div>
            <h2 className="text-xs font-semibold uppercase tracking-widest text-[var(--os-stone-600)]">
              Operations Portals
            </h2>
            <ul className="mt-3 space-y-2 text-sm">
              <li>
                <Link href="/admin" className="hover:underline">
                  Admin Panel (Phase 2)
                </Link>
              </li>
              <li>
                <Link href="/staff" className="hover:underline">
                  Staff Workspace (Phase 4)
                </Link>
              </li>
            </ul>
          </div>
          <div>
            <h2 className="text-xs font-semibold uppercase tracking-widest text-[var(--os-stone-600)]">
              Policies & Launch Status
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-[var(--os-stone-600)]">
              Shipping regions, courier partners, GST invoicing, and return/exchange policies are
              being finalized before launch.
            </p>
          </div>
        </div>
      </footer>
    </div>
  );
}
