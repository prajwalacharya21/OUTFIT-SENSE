import { render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import * as AuthModule from '../../auth/AuthContext';
import { ProtectedRoute } from '../../auth/ProtectedRoute';
import { Sidebar } from '../layout/Sidebar';
import { DataTable } from './DataTable';

describe('Admin UI & RBAC components', () => {
  it('redirects unauthenticated users to /admin/login', () => {
    vi.spyOn(AuthModule, 'useAuth').mockReturnValue({
      loading: false,
      session: null,
      adminProfile: null,
      hasPermission: () => false,
    });

    render(
      <MemoryRouter initialEntries={['/admin/products']}>
        <Routes>
          <Route path="/admin/login" element={<div>Login Screen</div>} />
          <Route
            path="/admin/products"
            element={
              <ProtectedRoute requiredPermission="catalogue.read">
                <div>Protected Products</div>
              </ProtectedRoute>
            }
          />
        </Routes>
      </MemoryRouter>,
    );

    expect(screen.getByText('Login Screen')).toBeInTheDocument();
  });

  it('shows 403 Permission Required when signed-in staff lack required permission', () => {
    vi.spyOn(AuthModule, 'useAuth').mockReturnValue({
      loading: false,
      session: { user: { id: 'u1' } },
      adminProfile: { role_name: 'Fulfillment / Support Staff' },
      hasPermission: (perm) => perm === 'orders.read',
    });

    render(
      <MemoryRouter>
        <ProtectedRoute requiredPermission="staff.manage">
          <div>Staff Page</div>
        </ProtectedRoute>
      </MemoryRouter>,
    );

    expect(screen.getByRole('heading', { name: /Permission Required/i })).toBeInTheDocument();
    expect(screen.queryByText('Staff Page')).not.toBeInTheDocument();
  });

  it('filters Sidebar navigation links by permission', () => {
    render(
      <MemoryRouter>
        <Sidebar hasPermission={(perm) => perm === 'orders.read' || perm === 'dashboard.read'} />
      </MemoryRouter>,
    );

    expect(screen.getByText('Dashboard')).toBeInTheDocument();
    expect(screen.getByText('Orders')).toBeInTheDocument();
    expect(screen.queryByText('Staff & Roles')).not.toBeInTheDocument();
    expect(screen.queryByText('Coupons & Promos')).not.toBeInTheDocument();
  });

  it('renders empty state cleanly in DataTable', () => {
    render(
      <DataTable
        columns={[{ key: 'name', header: 'Name', render: (r) => r.name }]}
        rows={[]}
        emptyTitle="Nothing here yet"
      />,
    );

    expect(screen.getByText('Nothing here yet')).toBeInTheDocument();
  });
});
