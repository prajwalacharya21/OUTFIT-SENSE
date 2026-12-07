export function StatusAlert({ tone = 'info', message, onDismiss }) {
  if (!message) return null;

  const toneStyles = {
    error: 'border-[var(--os-error)] bg-[#fdf3f2] text-[var(--os-error)]',
    success: 'border-[var(--os-success)] bg-[#f1f8f4] text-[var(--os-success)]',
    warning: 'border-[var(--os-warning)] bg-[#fdf7ed] text-[var(--os-warning)]',
    info: 'border-[var(--os-info)] bg-[#f2f7fb] text-[var(--os-info)]',
  };

  return (
    <div
      role={tone === 'error' ? 'alert' : 'status'}
      className={`flex items-start justify-between gap-3 rounded-xl border px-4 py-3 text-sm font-medium ${toneStyles[tone]}`}
    >
      <span>{message}</span>
      {onDismiss && (
        <button
          type="button"
          onClick={onDismiss}
          className="shrink-0 text-xs font-semibold underline"
        >
          Dismiss
        </button>
      )}
    </div>
  );
}
