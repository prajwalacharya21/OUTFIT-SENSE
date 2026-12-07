import { Bell, LogOut, Menu, X } from 'lucide-react';
import { Link } from 'react-router-dom';

export function Header({
  adminProfile,
  mobileMenuOpen,
  onToggleMobileMenu,
  onSignOut,
  signingOut,
  unreadCount = 0,
}) {
  return (
    <header className="sticky top-0 z-40 border-b border-[var(--os-sand-200)] bg-[var(--os-charcoal-900)] text-[var(--os-ivory-50)]">
      <div className="mx-auto flex max-w-[1440px] items-center justify-between gap-4 px-4 py-3 sm:px-6 lg:px-8">
        <div className="flex items-center gap-3">
          <button
            type="button"
            aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={mobileMenuOpen}
            onClick={onToggleMobileMenu}
            className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-white/20 lg:hidden"
          >
            {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
          <Link to="/admin" className="font-display text-xl font-semibold tracking-wider">
            OUTFIT SENSE
          </Link>
          <span className="hidden rounded-full border border-[var(--os-champagne-500)] px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wider text-[var(--os-champagne-500)] sm:inline-block">
            Admin Panel
          </span>
        </div>

        <div className="flex items-center gap-3">
          <Link
            to="/"
            className="hidden rounded-full border border-white/20 px-3 py-1.5 text-xs font-semibold hover:bg-white/10 sm:inline-flex"
          >
            Storefront ↗
          </Link>
          <Link
            to="/admin/activity"
            aria-label="Activity and notifications"
            className="relative inline-flex h-10 w-10 items-center justify-center rounded-full border border-white/15 hover:bg-white/10"
          >
            <Bell className="h-4 w-4" aria-hidden="true" />
            {unreadCount > 0 && (
              <span className="absolute -right-1 -top-1 inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-[var(--os-champagne-500)] px-1 text-[10px] font-bold text-[var(--os-charcoal-900)]">
                {unreadCount}
              </span>
            )}
          </Link>

          <div className="hidden text-right sm:block">
            <p className="text-xs font-semibold">{adminProfile?.full_name}</p>
            <p className="text-[11px] text-[var(--os-champagne-500)]">{adminProfile?.role_name}</p>
          </div>

          <button
            type="button"
            onClick={onSignOut}
            disabled={signingOut}
            className="inline-flex min-h-10 items-center gap-1.5 rounded-full bg-white/10 px-3.5 text-xs font-semibold hover:bg-white/20 disabled:opacity-60"
          >
            <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{signingOut ? 'Signing out...' : 'Sign out'}</span>
          </button>
        </div>
      </div>
    </header>
  );
}
