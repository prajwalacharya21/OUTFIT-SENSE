export default function StaffHomePage() {
  return (
    <section className="max-w-2xl rounded-[var(--radius-card)] border border-[var(--os-sand-200)] bg-[var(--os-white)] p-6 shadow-[var(--shadow-card)] sm:p-8">
      <p className="text-xs font-semibold uppercase tracking-widest text-[var(--os-champagne-700)]">
        Phase 4 Target
      </p>
      <h1 className="mt-2 font-display text-3xl font-semibold">Staff Fulfilment Workspace</h1>
      <p className="mt-3 text-sm leading-relaxed text-[var(--os-stone-600)]">
        Dedicated role-limited route boundary for <strong>Fulfillment / Support Staff</strong>{' '}
        (order packing, shipping updates, and return/exchange tasks) with server-enforced least
        privilege and action attribution.
      </p>
    </section>
  );
}
