import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { LoginForm } from '@/components/admin/LoginForm';
import { getCurrentStaffUser } from '@/server/auth/session';

export const metadata: Metadata = {
  title: 'Admin Sign In',
  robots: { index: false, follow: false },
};

export default async function AdminLoginPage() {
  const existing = await getCurrentStaffUser();
  if (existing) {
    redirect('/admin');
  }

  return (
    <div className="flex min-h-dvh items-center justify-center bg-[var(--os-beige-100)] px-4 py-12">
      <div className="w-full max-w-md rounded-[var(--radius-glass)] border border-[var(--os-sand-200)] bg-[var(--os-white)] p-7 shadow-[var(--shadow-soft)] sm:p-9">
        <p className="text-xs font-semibold uppercase tracking-widest text-[var(--os-champagne-700)]">
          OUTFIT SENSE Operations
        </p>
        <h1 className="mt-2 font-display text-3xl font-semibold text-[var(--os-charcoal-900)]">
          Admin & Staff Sign In
        </h1>
        <p className="mt-2 text-sm text-[var(--os-stone-600)]">
          Sign in with an authorized Super Admin, Store Manager, or Fulfillment Staff account.
        </p>

        <LoginForm />

        <div className="mt-6 border-t border-[var(--os-sand-200)] pt-4 text-center">
          <Link href="/" className="text-xs font-medium text-[var(--os-stone-600)] hover:underline">
            Return to OUTFIT SENSE Storefront
          </Link>
        </div>
      </div>
    </div>
  );
}
