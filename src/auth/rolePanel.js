/**
 * Resolves the role-appropriate Admin/Staff panel route and label.
 * Returns null for guests and regular customers (no adminProfile).
 */
export function getRolePanelTarget(adminProfile) {
  if (!adminProfile) {
    return null;
  }

  const roleCode = String(adminProfile.role_code || '').toLowerCase();
  const roleName = String(adminProfile.role_name || '').trim();
  const permissions = Array.isArray(adminProfile.permissions) ? adminProfile.permissions : [];

  const hasPerm = (code) => roleCode === 'super_admin' || permissions.includes(code);

  let to = '/admin';
  if (!hasPerm('dashboard.read')) {
    if (hasPerm('orders.read')) to = '/admin/orders';
    else if (hasPerm('catalogue.read')) to = '/admin/products';
    else if (hasPerm('inventory.read')) to = '/admin/inventory';
    else if (hasPerm('customers.read')) to = '/admin/customers';
  }

  let label = 'Staff Panel';
  if (roleCode === 'super_admin') {
    label = 'Super Admin';
  } else if (roleName) {
    label = /panel|admin/i.test(roleName) ? roleName : `${roleName} Panel`;
  }

  return {
    to,
    label,
    title: `Open ${roleName || 'Staff'} Panel`,
  };
}
