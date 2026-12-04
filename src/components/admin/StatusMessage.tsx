interface StatusMessageProps {
  tone: 'error' | 'success' | 'info' | 'warning';
  message: string;
}

const TONE_CLASSES: Record<StatusMessageProps['tone'], string> = {
  error: 'border-[var(--os-error)] bg-[#fdf3f2] text-[var(--os-error)]',
  success: 'border-[var(--os-success)] bg-[#f1f8f4] text-[var(--os-success)]',
  warning: 'border-[var(--os-warning)] bg-[#fdf7ed] text-[var(--os-warning)]',
  info: 'border-[var(--os-info)] bg-[#f2f7fb] text-[var(--os-info)]',
};

export function StatusMessage({ tone, message }: StatusMessageProps) {
  return (
    <div
      role={tone === 'error' ? 'alert' : 'status'}
      className={`rounded-xl border px-4 py-3 text-sm font-medium ${TONE_CLASSES[tone]}`}
    >
      {message}
    </div>
  );
}
