import { Check } from 'lucide-react';

const CHECKOUT_STEPS = [
  { step: 1, label: 'Cart' },
  { step: 2, label: 'Address' },
  { step: 3, label: 'Order Summary' },
  { step: 4, label: 'Payment' },
  { step: 5, label: 'Confirmation' },
];

export function CheckoutStepper({ currentStep = 1, onStepSelect = null }) {
  return (
    <nav aria-label="Checkout progress" className="rounded-2xl border border-[var(--os-sand-200)] bg-[var(--os-white)] px-4 py-3 sm:px-6">
      <ol className="flex flex-wrap items-center justify-between gap-2">
        {CHECKOUT_STEPS.map((item, idx) => {
          const isCompleted = item.step < currentStep;
          const isCurrent = item.step === currentStep;
          const clickable =
            typeof onStepSelect === 'function' &&
            item.step >= 2 &&
            item.step <= 4 &&
            currentStep < 5;

          const pill = (
            <div className="flex items-center gap-2">
              <span
                className={`inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-bold transition-colors ${
                  isCompleted
                    ? 'bg-[var(--os-success)] text-[var(--os-white)]'
                    : isCurrent
                      ? 'bg-[var(--os-charcoal-900)] text-[var(--os-ivory-50)]'
                      : 'border border-[var(--os-sand-200)] bg-[var(--os-ivory-50)] text-[var(--os-stone-600)]'
                }`}
              >
                {isCompleted ? <Check className="h-3.5 w-3.5" aria-hidden="true" /> : item.step}
              </span>
              <span
                className={`text-xs font-semibold tracking-wide ${
                  isCurrent
                    ? 'text-[var(--os-charcoal-900)]'
                    : isCompleted
                      ? 'text-[var(--os-charcoal-900)]'
                      : 'text-[var(--os-stone-600)]'
                }`}
              >
                {item.label}
              </span>
            </div>
          );

          return (
            <li key={item.step} className="flex items-center gap-2 sm:gap-3">
              {clickable ? (
                <button
                  type="button"
                  onClick={() => onStepSelect(item.step)}
                  className="rounded-full pr-2 text-left transition-opacity hover:opacity-80"
                >
                  {pill}
                </button>
              ) : (
                pill
              )}
              {idx < CHECKOUT_STEPS.length - 1 && (
                <span className="hidden h-px w-6 bg-[var(--os-sand-200)] md:inline-block lg:w-10" aria-hidden="true" />
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
