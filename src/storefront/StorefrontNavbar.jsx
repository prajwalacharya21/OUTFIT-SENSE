import { Heart, Lock, Moon, Package, ShoppingBag, Sparkles, Sun, User } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useOptionalAuth } from '../auth/AuthContext';
import { getRolePanelTarget } from '../auth/rolePanel';
import { useTheme } from '../lib/useTheme';

const NAV_MODES = [
  { id: 'new-in', label: 'New In' },
  { id: 'collections', label: 'Collections' },
  { id: 'mens', label: "Men's" },
  { id: 'explore', label: 'Explore' },
];

export function StorefrontNavbar({
  activeMode,
  onSelectMode,
  bagCount,
  wishlistCount,
  onOpenBag,
  onFilterWishlistOnly,
  wishlistOnly,
}) {
  const { isDark, toggleTheme } = useTheme();
  const auth = useOptionalAuth();
  const panelTarget = getRolePanelTarget(auth?.adminProfile);

  return (
    <header className="sticky top-0 z-40 px-3 pt-3 sm:px-6">
      <div className="os-glass-surface mx-auto flex max-w-[1380px] items-center justify-between gap-3 rounded-full px-4 py-2.5 sm:px-6">
        <Link to="/" className="flex items-center gap-2.5">
          <span className="font-display text-lg font-semibold tracking-wider text-[var(--os-charcoal-900)] sm:text-xl">
            OUTFIT SENSE
          </span>
          <span className="hidden rounded-full border border-[var(--os-champagne-500)]/60 bg-[var(--os-ivory-50)]/70 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-widest text-[var(--os-champagne-700)] md:inline-flex">
            Udupi • Atelier
          </span>
        </Link>

        <nav
          aria-label="Storefront showcase modes"
          className="hidden items-center gap-1 rounded-full border border-[var(--os-sand-200)] bg-[var(--os-ivory-50)]/80 p-1 sm:flex"
        >
          {NAV_MODES.map((mode) => {
            const active = activeMode === mode.id;
            return (
              <button
                key={mode.id}
                type="button"
                onClick={() => onSelectMode(mode.id)}
                className={`min-h-8 rounded-full px-3.5 text-xs font-semibold uppercase tracking-wider transition-all ${
                  active
                    ? 'bg-[var(--os-charcoal-900)] text-[var(--os-ivory-50)] shadow-sm'
                    : 'text-[var(--os-stone-600)] hover:text-[var(--os-charcoal-900)]'
                }`}
              >
                {mode.label}
              </button>
            );
          })}
        </nav>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onFilterWishlistOnly}
            aria-pressed={wishlistOnly}
            aria-label={`Saved wishlist (${wishlistCount})`}
            className={`relative inline-flex h-9 items-center gap-1.5 rounded-full border px-3 text-xs font-semibold transition-colors ${
              wishlistOnly
                ? 'border-[var(--os-charcoal-900)] bg-[var(--os-charcoal-900)] text-[var(--os-ivory-50)]'
                : 'border-[var(--os-sand-200)] bg-[var(--os-white)]/80 text-[var(--os-charcoal-900)] hover:border-[var(--os-champagne-500)]'
            }`}
          >
            <Heart className={`h-3.5 w-3.5 ${wishlistCount > 0 ? 'fill-current' : ''}`} aria-hidden="true" />
            <span className="hidden md:inline">Saved</span>
            {wishlistCount > 0 && (
              <span className="inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-[var(--os-champagne-500)] px-1 text-[10px] font-bold text-[var(--os-charcoal-900)]">
                {wishlistCount}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={onOpenBag}
            aria-label={`Shopping bag (${bagCount} items)`}
            className="inline-flex h-9 items-center gap-1.5 rounded-full bg-[var(--os-charcoal-900)] px-3.5 text-xs font-semibold text-[var(--os-ivory-50)] transition-colors hover:bg-[var(--os-charcoal-700)]"
          >
            <ShoppingBag className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Bag</span>
            <span className="inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-[var(--os-champagne-500)] px-1 text-[10px] font-bold text-[var(--os-charcoal-900)]">
              {bagCount}
            </span>
          </button>

          <Link
            to="/account"
            title="Customer Account"
            aria-label="Customer Account"
            className="inline-flex h-9 items-center gap-1 rounded-full border border-[var(--os-sand-200)] bg-[var(--os-white)]/70 px-3 text-xs font-semibold text-[var(--os-charcoal-900)] transition-colors hover:border-[var(--os-charcoal-900)]"
          >
            <User className="h-3.5 w-3.5 text-[var(--os-champagne-700)]" aria-hidden="true" />
            <span className="hidden md:inline">Account</span>
          </Link>

          <Link
            to="/account/orders"
            title="My Orders & Tracking"
            className="inline-flex h-9 items-center gap-1 rounded-full border border-[var(--os-sand-200)] bg-[var(--os-white)]/70 px-3 text-xs font-semibold text-[var(--os-charcoal-900)] transition-colors hover:border-[var(--os-charcoal-900)]"
          >
            <Package className="h-3.5 w-3.5 text-[var(--os-champagne-700)]" aria-hidden="true" />
            <span className="hidden sm:inline">Orders</span>
          </Link>

          {panelTarget && (
            <Link
              to={panelTarget.to}
              title={panelTarget.title}
              className="inline-flex h-9 items-center gap-1 rounded-full border border-[var(--os-champagne-500)]/60 bg-[var(--os-white)]/80 px-3 text-xs font-semibold text-[var(--os-charcoal-900)] transition-colors hover:border-[var(--os-charcoal-900)]"
            >
              <Lock className="h-3 w-3 text-[var(--os-champagne-700)]" aria-hidden="true" />
              <span className="hidden sm:inline">{panelTarget.label}</span>
            </Link>
          )}

          <button
            type="button"
            onClick={toggleTheme}
            aria-pressed={isDark}
            aria-label={isDark ? 'Switch to Day theme' : 'Switch to Dark theme'}
            title={isDark ? 'Switch to Day theme' : 'Switch to Dark theme'}
            className="inline-flex h-9 items-center gap-1.5 rounded-full border border-[var(--os-sand-200)] bg-[var(--os-white)]/80 px-3 text-xs font-semibold text-[var(--os-charcoal-900)] transition-colors hover:border-[var(--os-champagne-500)]"
          >
            {isDark ? (
              <Sun className="h-3.5 w-3.5 text-[var(--os-champagne-500)]" aria-hidden="true" />
            ) : (
              <Moon className="h-3.5 w-3.5 text-[var(--os-champagne-700)]" aria-hidden="true" />
            )}
            <span className="hidden sm:inline">{isDark ? 'Day' : 'Dark'}</span>
          </button>
        </div>
      </div>

      {/* Mobile mode pill */}
      <div className="mx-auto mt-2 flex max-w-fit items-center gap-1 rounded-full border border-[var(--os-sand-200)] bg-[var(--os-white)]/80 p-1 backdrop-blur sm:hidden">
        <Sparkles className="ml-2 h-3.5 w-3.5 text-[var(--os-champagne-700)]" aria-hidden="true" />
        {NAV_MODES.map((mode) => (
          <button
            key={mode.id}
            type="button"
            onClick={() => onSelectMode(mode.id)}
            className={`rounded-full px-3 py-1 text-[11px] font-semibold uppercase tracking-wider ${
              activeMode === mode.id
                ? 'bg-[var(--os-charcoal-900)] text-[var(--os-ivory-50)]'
                : 'text-[var(--os-stone-600)]'
            }`}
          >
            {mode.label}
          </button>
        ))}
      </div>
    </header>
  );
}
