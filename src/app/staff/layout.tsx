import type { Metadata } from 'next';
import Link from 'next/link';

export const metadata: Metadata = {
  title: 'Staff Operations Workspace',
  robots: { index: false, follow: false },
};

export default function StaffLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-dvh bg-[var(--os-ivory-50)] text-[var(--os-charcoal-900)]">
      <header className="border-b border-[var(--os-sand-200)] bg-[var(--os-atelier-navy)] text-[var(--os-ivory-50)]">
        <div className="mx-auto flex max-w-[1440px] items-center justify-between px-4 py-3.5 sm:px-6 lg:px-10">
          <div className="flex items-center gap-3">
            <span className="font-display text-xl font-semibold tracking-wider">OUTFIT SENSE</span>
            <span className="rounded-full border border-[var(--os-champagne-500)] px-2.5 py-0.5 text-xs font-medium text-[var(--os-champagne-500)]">
              Staff Boundary
            </span>
          </div>
          <Link href="/" className="text-sm underline underline-offset-4">
            Storefront
          </Link>
        </div>
      </header>
      <main id="main-content" className="mx-auto max-w-[1440px] px-4 py-10 sm:px-6 lg:px-10">
        {children}
      </main>
    </div>
  );
}
