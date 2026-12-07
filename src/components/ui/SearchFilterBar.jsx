export function SearchFilterBar({
  searchValue,
  onSearchChange,
  searchPlaceholder = 'Search...',
  filters = null,
  actions = null,
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-[var(--radius-card)] border border-[var(--os-sand-200)] bg-[var(--os-white)] p-4 shadow-[var(--shadow-card)]">
      <div className="flex flex-1 flex-wrap items-center gap-3">
        <input
          type="search"
          aria-label={searchPlaceholder}
          value={searchValue}
          onChange={(e) => onSearchChange(e.target.value)}
          placeholder={searchPlaceholder}
          className="min-h-10 min-w-[220px] flex-1 rounded-full border border-[var(--os-sand-200)] bg-[var(--os-ivory-50)] px-4 text-sm"
        />
        {filters}
      </div>
      {actions && <div className="flex items-center gap-2">{actions}</div>}
    </div>
  );
}
