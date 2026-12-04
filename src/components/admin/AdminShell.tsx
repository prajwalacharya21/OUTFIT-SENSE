'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  Boxes,
  FileSpreadsheet,
  History,
  LayoutDashboard,
  LogOut,
  Menu,
  PackageCheck,
  Percent,
  RotateCcw,
  Shirt,
  Users,
  UserCog,
  X,
} from 'lucide-react';
import type { Permission } from '@/server/auth/roles';
import type { AuthenticatedStaffUser } from '@/server/auth/session';

interface NavItem {
  href: string;
  label: string;
  permission?: Permission;
  icon:
    | 'dashboard'
    | 'catalogue'
    | 'inventory'
    | 'orders'
    | 'returns'
    | 'customers'
    | 'promotions'
    | 'invoices'
    | 'staff'
    | 'audit';
}

const NAV_ITEMS: NavItem[] = [
  { href: '/admin', label: 'Dashboard', icon: 'dashboard' },
  { href: '/admin/catalogue', label: 'Catalogue', permission: 'catalogue:read', icon: 'catalogue' },
  { href: '/admin/inventory', label: 'Inventory', permission: 'inventory:read', icon: 'inventory' },
  { href: '/admin/orders', label: 'Orders', permission: 'orders:read', icon: 'orders' },
  {
    href: '/admin/returns',
    label: 'Returns & Exchanges',
    permission: 'returns:read',
    icon: 'returns',
  },
  {
    href: '/admin/customers',
    label: 'Customers',
    permission: 'customers:read_ops',
    icon: 'customers',
  },
  {
    href: '/admin/promotions',
    label: 'Promotions',
    permission: 'promotions:read',
    icon: 'promotions',
  },
  {
    href: '/admin/invoices',
    label: 'GST & Invoices',
    permission: 'invoices:read',
    icon: 'invoices',
  },
  { href: '/admin/staff', label: 'Staff & Roles', permission: 'staff:manage', icon: 'staff' },
  { href: '/admin/audit', label: 'Audit Logs', permission: 'audit:read', icon: 'audit' },
];

function NavIcon({ icon }: { icon: NavItem['icon'] }) {
  const cls = 'h-4 w-4 shrink-0';
  switch (icon) {
    case 'dashboard':
      return <LayoutDashboard className={cls} aria-hidden="true" />;
    case 'catalogue':
      return <Shirt className={cls} aria-hidden="true" />;
    case 'inventory':
      return <Boxes className={cls} aria-hidden="true" />;
    case 'orders':
      return <PackageCheck className={cls} aria-hidden="true" />;
    case 'returns':
      return <RotateCcw className={cls} aria-hidden="true" />;
    case 'customers':
      return <Users className={cls} aria-hidden="true" />;
    case 'promotions':
      return <Percent className={cls} aria-hidden="true" />;
    case 'invoices':
      return <FileSpreadsheet className={cls} aria-hidden="true" />;
    case 'staff':
      return <UserCog className={cls} aria-hidden="true" />;
    case 'audit':
      return <History className={cls} aria-hidden="true" />;
  }
}

export function AdminShell({
  user,
  permissions,
  children,
}: {
  user: AuthenticatedStaffUser;
  permissions: readonly Permission[];
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);

  const visibleItems = NAV_ITEMS.filter(
    (item) => !item.permission || permissions.includes(item.permission),
  );

  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        setMobileMenuOpen(false);
      }
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  async function handleLogout() {
    setSigningOut(true);
    try {
      await fetch('/api/auth/logout', { method: 'POST' });
      router.push('/admin/login');
      router.refresh();
    } finally {
      setSigningOut(false);
    }
  }

  return (
    <div className="min-h-dvh bg-[var(--os-ivory-50)] text-[var(--os-charcoal-900)]">
      <header className="sticky top-0 z-40 border-b border-[var(--os-sand-200)] bg-[var(--os-charcoal-900)] text-[var(--os-ivory-50)]">
        <div className="mx-auto flex max-w-[1440px] items-center justify-between gap-4 px-4 py-3 sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            <button
              type="button"
              aria-label={mobileMenuOpen ? 'Close admin navigation' : 'Open admin navigation'}
              aria-expanded={mobileMenuOpen}
              onClick={() => setMobileMenuOpen((v) => !v)}
              className="inline-flex h-11 w-11 items-center justify-center rounded-full border border-white/20 lg:hidden"
            >
              {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
            <Link href="/admin" className="font-display text-xl font-semibold tracking-wider">
              OUTFIT SENSE
            </Link>
            <span className="hidden rounded-full border border-[var(--os-champagne-500)] px-2.5 py-0.5 text-xs font-medium text-[var(--os-champagne-500)] sm:inline-block">
              Admin Operations
            </span>
          </div>

          <div className="flex items-center gap-3">
            <div className="hidden text-right sm:block">
              <p className="text-xs font-semibold">{user.fullName}</p>
              <p className="text-[11px] text-[var(--os-champagne-500)]">{user.role}</p>
            </div>
            <Link
              href="/"
              className="hidden rounded-full border border-white/25 px-3.5 py-1.5 text-xs font-medium hover:bg-white/10 md:inline-flex"
            >
              Storefront
            </Link>
            <button
              type="button"
              onClick={handleLogout}
              disabled={signingOut}
              className="inline-flex min-h-10 items-center gap-1.5 rounded-full bg-white/10 px-3.5 py-1.5 text-xs font-semibold hover:bg-white/20 disabled:opacity-60"
            >
              <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{signingOut ? 'Signing out...' : 'Sign out'}</span>
            </button>
          </div>
        </div>
      </header>

      <div className="mx-auto grid max-w-[1440px] lg:grid-cols-[240px_1fr]">
        {/* Desktop Sidebar */}
        <aside className="hidden border-r border-[var(--os-sand-200)] bg-[var(--os-beige-100)] p-4 lg:block">
          <nav aria-label="Admin sections" className="space-y-1">
            {visibleItems.map((item) => {
              const active =
                item.href === '/admin' ? pathname === '/admin' : pathname.startsWith(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`flex min-h-11 items-center gap-2.5 rounded-xl px-3.5 py-2 text-sm font-medium transition-colors ${
                    active
                      ? 'bg-[var(--os-charcoal-900)] text-[var(--os-ivory-50)]'
                      : 'text-[var(--os-charcoal-700)] hover:bg-[var(--os-ivory-50)]'
                  }`}
                >
                  <NavIcon icon={item.icon} />
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </nav>
        </aside>

        {/* Mobile Drawer */}
        {mobileMenuOpen && (
          <div className="border-b border-[var(--os-sand-200)] bg-[var(--os-beige-100)] p-4 lg:hidden">
            <nav aria-label="Mobile admin sections" className="grid gap-1 sm:grid-cols-2">
              {visibleItems.map((item) => {
                const active =
                  item.href === '/admin' ? pathname === '/admin' : pathname.startsWith(item.href);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setMobileMenuOpen(false)}
                    className={`flex min-h-11 items-center gap-2.5 rounded-xl px-3.5 py-2 text-sm font-medium ${
                      active
                        ? 'bg-[var(--os-charcoal-900)] text-[var(--os-ivory-50)]'
                        : 'text-[var(--os-charcoal-700)] hover:bg-[var(--os-ivory-50)]'
                    }`}
                  >
                    <NavIcon icon={item.icon} />
                    <span>{item.label}</span>
                  </Link>
                );
              })}
            </nav>
          </div>
        )}

        <main id="main-content" className="min-w-0 p-4 sm:p-6 lg:p-8">
          {children}
        </main>
      </div>
    </div>
  );
}
