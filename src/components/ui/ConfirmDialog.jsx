import { Modal } from './Modal';

export function ConfirmDialog({
  open,
  title,
  message,
  confirmLabel = 'Confirm',
  tone = 'danger',
  busy = false,
  onConfirm,
  onCancel,
}) {
  return (
    <Modal open={open} title={title} onClose={onCancel} maxWidth="max-w-md">
      <p className="text-sm leading-relaxed text-[var(--os-charcoal-700)]">{message}</p>
      <div className="mt-6 flex flex-wrap justify-end gap-3">
        <button
          type="button"
          disabled={busy}
          onClick={onCancel}
          className="min-h-10 rounded-full border border-[var(--os-sand-200)] px-4 text-xs font-semibold hover:bg-[var(--os-beige-100)]"
        >
          Cancel
        </button>
        <button
          type="button"
          disabled={busy}
          onClick={onConfirm}
          className={`min-h-10 rounded-full px-5 text-xs font-semibold text-white disabled:opacity-60 ${
            tone === 'danger' ? 'bg-[var(--os-error)]' : 'bg-[var(--os-charcoal-900)]'
          }`}
        >
          {busy ? 'Processing...' : confirmLabel}
        </button>
      </div>
    </Modal>
  );
}
