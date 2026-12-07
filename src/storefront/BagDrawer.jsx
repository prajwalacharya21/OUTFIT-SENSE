import { ArrowRight, Minus, Plus, ShoppingBag, Trash2, X } from 'lucide-react';
import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { formatInr } from '../lib/format';

export function BagDrawer({ open, items, onUpdateQuantity, onRemoveItem, onClose }) {
  useEffect(() => {
    if (!open) return undefined;
    function onKeyDown(e) {
      if (e.key === 'Escape') onClose();
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const subtotal = items.reduce(
    (sum, item) => sum + Number(item.unitPrice || 0) * Number(item.quantity || 1),
    0,
  );

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/40 backdrop-blur-xs">
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Shopping Bag"
        className="flex h-full w-full max-w-md flex-col border-l border-[var(--os-sand-200)] bg-[var(--os-ivory-50)] shadow-2xl"
      >
        <div className="flex items-center justify-between border-b border-[var(--os-sand-200)] px-6 py-4">
          <div className="flex items-center gap-2">
            <ShoppingBag className="h-4 w-4 text-[var(--os-champagne-700)]" aria-hidden="true" />
            <h2 className="font-display text-2xl font-semibold">Your Bag ({items.length})</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close shopping bag"
            className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-[var(--os-sand-200)] hover:bg-[var(--os-beige-100)]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-4">
          {items.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center text-center">
              <ShoppingBag className="h-10 w-10 text-[var(--os-sand-200)]" aria-hidden="true" />
              <p className="mt-3 font-display text-xl font-semibold">Your shopping bag is empty</p>
              <p className="mt-1 text-xs text-[var(--os-stone-600)]">
                Select a size in the 3D carousel or 360° orbit viewer to add garments.
              </p>
            </div>
          ) : (
            <ul className="space-y-4">
              {items.map((item) => (
                <li
                  key={`${item.productId}-${item.sizeCode}-${item.colourName || ''}`}
                  className="flex gap-3 rounded-2xl border border-[var(--os-sand-200)] bg-[var(--os-white)] p-3"
                >
                  <img
                    src={item.imageUrl}
                    alt={item.title}
                    className="h-24 w-20 shrink-0 rounded-xl border border-[var(--os-sand-200)] object-cover object-top"
                  />
                  <div className="flex min-w-0 flex-1 flex-col justify-between">
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <p className="truncate font-display text-base font-semibold text-[var(--os-charcoal-900)]">
                          {item.title}
                        </p>
                        <button
                          type="button"
                          onClick={() => onRemoveItem(item.productId, item.sizeCode, item.colourName)}
                          aria-label={`Remove ${item.title}`}
                          className="text-[var(--os-stone-600)] hover:text-[var(--os-error)]"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                      <p className="mt-0.5 text-xs text-[var(--os-stone-600)]">
                        Size: <span className="font-semibold text-[var(--os-charcoal-900)]">{item.sizeCode}</span>
                        {item.colourName ? ` • ${item.colourName}` : ''}
                      </p>
                    </div>

                    <div className="mt-2 flex items-center justify-between">
                      <div className="inline-flex items-center rounded-full border border-[var(--os-sand-200)] bg-[var(--os-ivory-50)]">
                        <button
                          type="button"
                          aria-label="Decrease quantity"
                          onClick={() => onUpdateQuantity(item.productId, item.sizeCode, -1, item.colourName)}
                          className="inline-flex h-7 w-7 items-center justify-center"
                        >
                          <Minus className="h-3 w-3" />
                        </button>
                        <span className="px-2 text-xs font-semibold">{item.quantity}</span>
                        <button
                          type="button"
                          aria-label="Increase quantity"
                          onClick={() => onUpdateQuantity(item.productId, item.sizeCode, 1, item.colourName)}
                          className="inline-flex h-7 w-7 items-center justify-center"
                        >
                          <Plus className="h-3 w-3" />
                        </button>
                      </div>
                      <span className="text-sm font-bold text-[var(--os-charcoal-900)]">
                        {formatInr(item.unitPrice * item.quantity)}
                      </span>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="border-t border-[var(--os-sand-200)] bg-[var(--os-white)] px-6 py-5">
          <div className="flex items-baseline justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-[var(--os-stone-600)]">
              Estimated Subtotal
            </span>
            <span className="font-display text-2xl font-semibold">{formatInr(subtotal)}</span>
          </div>
          <p className="mt-1 text-[11px] text-[var(--os-stone-600)]">
            Coupons, delivery charges & payment options calculated at cart & checkout.
          </p>
          <div className="mt-4 flex flex-col gap-2.5">
            {items.length > 0 ? (
              <div className="grid grid-cols-2 gap-2.5">
                <Link
                  to="/cart"
                  onClick={onClose}
                  className="inline-flex min-h-11 items-center justify-center rounded-full border border-[var(--os-charcoal-900)] px-4 text-xs font-semibold uppercase tracking-wider text-[var(--os-charcoal-900)] hover:bg-[var(--os-beige-100)]"
                >
                  View Cart
                </Link>
                <Link
                  to="/checkout"
                  onClick={onClose}
                  className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-full bg-[var(--os-charcoal-900)] px-4 text-xs font-semibold uppercase tracking-wider text-[var(--os-ivory-50)] hover:bg-[var(--os-charcoal-700)]"
                >
                  Checkout
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Link>
              </div>
            ) : (
              <button
                type="button"
                onClick={onClose}
                className="min-h-11 w-full rounded-full bg-[var(--os-charcoal-900)] px-5 text-xs font-semibold uppercase tracking-wider text-[var(--os-ivory-50)] hover:bg-[var(--os-charcoal-700)]"
              >
                Continue Browsing Atelier
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
