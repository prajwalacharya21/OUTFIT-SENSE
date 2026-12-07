import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { StorefrontNavbar } from '../storefront/StorefrontNavbar';
import { useOptionalAuth } from './AuthContext';
import { getRolePanelTarget } from './rolePanel';

vi.mock('./AuthContext', () => ({
  useOptionalAuth: vi.fn(),
}));

describe('Role-based Admin Panel visibility', () => {
  it('hides Admin button from regular customers and guests', () => {
    useOptionalAuth.mockReturnValue({ adminProfile: null });

    expect(getRolePanelTarget(null)).toBeNull();

    render(
      <MemoryRouter>
        <StorefrontNavbar
          activeMode="collections"
          onSelectMode={vi.fn()}
          bagCount={0}
          wishlistCount={0}
          onOpenBag={vi.fn()}
          onFilterWishlistOnly={vi.fn()}
          wishlistOnly={false}
        />
      </MemoryRouter>,
    );

    expect(screen.queryByRole('link', { name: /admin|panel/i })).not.toBeInTheDocument();
  });

  it('shows Super Admin button linking to /admin for super_admin role', () => {
    useOptionalAuth.mockReturnValue({
      adminProfile: {
        role_code: 'super_admin',
        role_name: 'Super Admin',
        permissions: [],
      },
    });

    render(
      <MemoryRouter>
        <StorefrontNavbar
          activeMode="collections"
          onSelectMode={vi.fn()}
          bagCount={0}
          wishlistCount={0}
          onOpenBag={vi.fn()}
          onFilterWishlistOnly={vi.fn()}
          wishlistOnly={false}
        />
      </MemoryRouter>,
    );

    const link = screen.getByRole('link', { name: /Super Admin/i });
    expect(link).toHaveAttribute('href', '/admin');
  });

  it('routes non-dashboard staff roles to their permitted panel section', () => {
    expect(
      getRolePanelTarget({
        role_code: 'orders_manager',
        role_name: 'Orders Manager',
        permissions: ['orders.read'],
      }),
    ).toEqual({
      to: '/admin/orders',
      label: 'Orders Manager Panel',
      title: 'Open Orders Manager Panel',
    });

    expect(
      getRolePanelTarget({
        role_code: 'catalog_editor',
        role_name: 'Catalog Editor',
        permissions: ['catalogue.read'],
      }),
    ).toEqual({
      to: '/admin/products',
      label: 'Catalog Editor Panel',
      title: 'Open Catalog Editor Panel',
    });
  });
});
