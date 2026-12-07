export function LoadingState({ label = 'Loading data...' }) {
  return (
    <div
      role="status"
      aria-live="polite"
      className="flex items-center justify-center gap-3 rounded-[var(--radius-card)] border border-[var(--os-sand-200)] bg-[var(--os-white)] p-10 text-sm text-[var(--os-stone-600)]"
    >
      <span className="h-4 w-4 animate-spin rounded-full border-2 border-[var(--os-champagne-500)] border-t-[var(--os-charcoal-900)]" />
      <span>{label}</span>
    </div>
  );
}
