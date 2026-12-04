import type { Metadata } from 'next';
import Link from 'next/link';

export const metadata: Metadata = {
  title: 'Catalogue',
};

export default function ProductsPage() {
  return (
    <div className="mx-auto max-w-[1440px] px-4 py-12 sm:px-6 lg:px-10">
      <p className="text-xs font-semibold uppercase tracking-widest text-[var(--os-champagne-700)]">
        Storefront Route Boundary
      </p>
      <h1 className="mt-2 font-display text-4xl font-semibold">Product Catalogue</h1>
      <p className="mt-3 max-w-2xl text-sm leading-relaxed text-[var(--os-stone-600)]">
        Product discovery, variant selection, interactive size guide, wishlist, and cart workflows
        will be built in Phase 3 following Admin product & variant management (Phase 2).
      </p>
      <Link
        href="/"
        className="mt-6 inline-flex min-h-11 items-center rounded-full border border-[var(--os-charcoal-900)] px-5 py-2.5 text-sm font-semibold hover:bg-[var(--os-beige-100)]"
      >
        Back to Storefront Home
      </Link>
    </div>
  );
}
