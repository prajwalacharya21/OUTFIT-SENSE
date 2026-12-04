import { describe, expect, it } from 'vitest';
import { getPermissionsForStaffRole, hasStaffPermission } from './roles';

describe('server RBAC role permission matrix', () => {
  it('denies all operational permissions to CUSTOMER', () => {
    expect(hasStaffPermission('CUSTOMER', 'orders:read')).toBe(false);
    expect(hasStaffPermission('CUSTOMER', 'catalogue:write')).toBe(false);
  });

  it('restricts staff management and settings to SUPER_ADMIN', () => {
    expect(hasStaffPermission('SUPER_ADMIN', 'staff:manage')).toBe(true);
    expect(hasStaffPermission('STORE_MANAGER', 'staff:manage')).toBe(false);
    expect(hasStaffPermission('FULFILLMENT_SUPPORT', 'staff:manage')).toBe(false);
  });

  it('restricts FULFILLMENT_SUPPORT to packing, shipping, and returns operations', () => {
    const perms = getPermissionsForStaffRole('FULFILLMENT_SUPPORT');
    expect(perms).toContain('orders:fulfill');
    expect(perms).toContain('returns:manage');
    expect(perms).not.toContain('promotions:write');
    expect(perms).not.toContain('catalogue:write');
    expect(perms).not.toContain('customers:read_full');
  });
});
