import Link from 'next/link';
import { ShieldAlert } from 'lucide-react';

export function AccessDeniedCard({
  requiredPermission,
  userRole,
}: {
  requiredPermission: string;
  userRole: string;
}) {
  return (
    <section
      aria-labelledby="access-denied-heading"
      className="mx-auto max-w-xl rounded-[var(--radius-card)] border border-[var(--os-sand-200)] bg-[var(--os-white)] p-8 shadow-[var(--shadow-card)]"
    >
      <div className="flex items-center gap-3 text-[var(--os-error)]">
        <ShieldAlert className="h-6 w-6" aria-hidden="true" />
        <p className="text-xs font-semibold uppercase tracking-widest">403 — Access Denied</p>
      </div>
      <h1 id="access-denied-heading" className="mt-3 font-display text-3xl font-semibold">
        Insufficient Permissions
      </h1>
      <p className="mt-3 text-sm leading-relaxed text-[var(--os-stone-600)]">
        Your current role (<strong>{userRole}</strong>) does not include the required server
        permission (<code>{requiredPermission}</code>) to view or modify this area.
      </p>
      <Link
        href="/admin"
        className="mt-6 inline-flex min-h-11 items-center rounded-full bg-[var(--os-charcoal-900)] px-5 py-2.5 text-sm font-semibold text-[var(--os-ivory-50)] hover:bg-[var(--os-charcoal-700)]"
      >
        Return to Admin Overview
      </Link>
    </section>
  );
}
