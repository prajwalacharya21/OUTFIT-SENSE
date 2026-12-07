export function EmptyState({ title, description, action = null }) {
  return (
    <div className="rounded-[var(--radius-card)] border border-dashed border-[var(--os-sand-200)] bg-[var(--os-ivory-50)] p-10 text-center">
      <h3 className="font-display text-2xl font-semibold text-[var(--os-charcoal-900)]">{title}</h3>
      {description && (
        <p className="mx-auto mt-2 max-w-md text-sm text-[var(--os-stone-600)]">{description}</p>
      )}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}
