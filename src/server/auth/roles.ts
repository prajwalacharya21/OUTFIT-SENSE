/**
 * OUTFIT SENSE — Server-Side Role & Permission Matrix (Baseline Contract)
 *
 * Roles defined in REF/PROJECT_OVERVIEW (2).md §9:
 * - SUPER_ADMIN: Full administrative access
 * - STORE_MANAGER: Inventory, orders, and discounts
 * - FULFILLMENT_SUPPORT: Order packing, shipping updates, and customer returns
 *
 * Authorization MUST be enforced in server handlers and API routes;
 * hiding UI controls is never considered access control.
 */

export const STAFF_ROLES = ['SUPER_ADMIN', 'STORE_MANAGER', 'FULFILLMENT_SUPPORT'] as const;
export type StaffRole = (typeof STAFF_ROLES)[number];

export const ACCOUNT_TYPES = ['CUSTOMER', ...STAFF_ROLES] as const;
export type AccountRole = (typeof ACCOUNT_TYPES)[number];

export const PERMISSIONS = [
  'analytics:read',
  'catalogue:read',
  'catalogue:write',
  'inventory:read',
  'inventory:write',
  'orders:read',
  'orders:fulfill',
  'orders:cancel',
  'returns:read',
  'returns:manage',
  'customers:read_ops',
  'customers:read_full',
  'promotions:read',
  'promotions:write',
  'invoices:read',
  'invoices:manage',
  'staff:manage',
  'settings:manage',
  'audit:read',
] as const;

export type Permission = (typeof PERMISSIONS)[number];

const ROLE_PERMISSION_MATRIX: Record<StaffRole, readonly Permission[]> = {
  SUPER_ADMIN: PERMISSIONS,
  STORE_MANAGER: [
    'analytics:read',
    'catalogue:read',
    'catalogue:write',
    'inventory:read',
    'inventory:write',
    'orders:read',
    'orders:fulfill',
    'orders:cancel',
    'returns:read',
    'returns:manage',
    'customers:read_ops',
    'promotions:read',
    'promotions:write',
    'invoices:read',
  ],
  FULFILLMENT_SUPPORT: [
    'inventory:read',
    'orders:read',
    'orders:fulfill',
    'returns:read',
    'returns:manage',
    'customers:read_ops',
  ],
};

export function hasStaffPermission(role: AccountRole, permission: Permission): boolean {
  if (role === 'CUSTOMER') {
    return false;
  }
  return ROLE_PERMISSION_MATRIX[role].includes(permission);
}

export function getPermissionsForStaffRole(role: StaffRole): readonly Permission[] {
  return ROLE_PERMISSION_MATRIX[role];
}
