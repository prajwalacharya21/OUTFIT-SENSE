import { NavLink } from 'react-router-dom';
import {
  Boxes,
  FileSpreadsheet,
  FolderTree,
  Globe,
  History,
  Image,
  LayoutDashboard,
  PackageCheck,
  Percent,
  Shirt,
  Sparkles,
  Truck,
  UserCog,
  Users,
} from 'lucide-react';

const ADMIN_NAV_ITEMS = [
  { to: '/admin', label: 'Dashboard', permission: 'dashboard.read', icon: LayoutDashboard },
  { to: '/admin/products', label: 'Products', permission: 'catalogue.read', icon: Shirt },
  { to: '/admin/categories', label: 'Categories', permission: 'catalogue.read', icon: FolderTree },
  { to: '/admin/inventory', label: 'Inventory', permission: 'inventory.read', icon: Boxes },
  { to: '/admin/orders', label: 'Orders', permission: 'orders.read', icon: PackageCheck },
  { to: '/admin/customers', label: 'Customers', permission: 'customers.read', icon: Users },
  { to: '/admin/coupons', label: 'Coupons & Promos', permission: 'promotions.read', icon: Percent },
  { to: '/admin/tax-invoices', label: 'GST & Invoices', permission: 'invoices.read', icon: FileSpreadsheet },
  { to: '/admin/banners', label: 'Banners', permission: 'banners.read', icon: Image },
  { to: '/admin/brand', label: 'Brand Profile', permission: null, icon: Sparkles },
  { to: '/admin/shipping', label: 'Shipping Settings', permission: null, icon: Truck },
  { to: '/admin/settings', label: 'Website Settings', permission: null, icon: Globe },
  { to: '/admin/staff', label: 'Staff & Roles', permission: 'staff.manage', icon: UserCog },
  { to: '/admin/activity', label: 'Activity & Alerts', permission: 'audit.read', icon: History },
];

export function Sidebar({ hasPermission, onNavigate }) {
  const visibleItems = ADMIN_NAV_ITEMS.filter(
    (item) => !item.permission || hasPermission(item.permission),
  );

  return (
    <nav aria-label="Admin navigation" className="space-y-1">
      {visibleItems.map((item) => {
        const Icon = item.icon;
        return (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.to === '/admin'}
            onClick={onNavigate}
            className={({ isActive }) =>
              `flex min-h-10 items-center gap-2.5 rounded-xl px-3.5 py-2 text-sm font-medium transition-colors ${
                isActive
                  ? 'bg-[var(--os-charcoal-900)] text-[var(--os-ivory-50)]'
                  : 'text-[var(--os-charcoal-700)] hover:bg-[var(--os-ivory-50)]'
              }`
            }
          >
            <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{item.label}</span>
          </NavLink>
        );
      })}
    </nav>
  );
}
