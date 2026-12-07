import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import * as businessService from '../services/businessService';
import { OrderDetailPage } from './OrderDetailPage';

const authMock = vi.hoisted(() => ({
  adminProfile: { id: 'adm-1', role_code: 'super_admin' },
  hasPermission: () => true,
}));

vi.mock('../auth/AuthContext', () => ({
  useAuth: () => authMock,
}));

const BASE_ORDER = {
  id: 'ord-admin-1',
  order_number: 'OS-ORD-20261205-ADM01',
  order_status: 'confirmed',
  payment_status: 'paid',
  payment_method_label: 'UPI (Razorpay)',
  customer_name_snapshot: 'Aarav Rao',
  customer_email_snapshot: 'vip@outfitsense.in',
  customer_phone_snapshot: '9876543210',
  shipping_address_snapshot: {
    recipient_name: 'Aarav Rao',
    phone: '9876543210',
    line1: '18 Heritage Lane',
    city: 'Udupi',
    state: 'Karnataka',
    pin_code: '576101',
  },
  subtotal_amount: 5000,
  discount_amount: 500,
  shipping_amount: 0,
  tax_amount: 0,
  total_amount: 4500,
  order_items: [],
  order_status_history: [],
};

const BASE_EXTRAS = {
  payments: [
    {
      id: 'pay-adm-1',
      gateway: 'razorpay',
      method: 'upi',
      gateway_order_id: 'order_AdminRzp01',
      gateway_payment_id: 'pay_AdminRzp01',
      gateway_signature_verified: true,
      amount: 4500,
      refunded_amount: 0,
      verified_at: '2026-12-05T10:00:00Z',
      created_at: '2026-12-05T09:58:00Z',
      status: 'paid',
    },
  ],
  refunds: [],
  returnRequests: [],
};

describe('OrderDetailPage Razorpay Payment & Refund RBAC', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    vi.spyOn(businessService, 'fetchOrderById').mockResolvedValue(BASE_ORDER);
    vi.spyOn(businessService, 'fetchOrderCheckoutExtras').mockResolvedValue(BASE_EXTRAS);
  });

  it('displays full Razorpay metadata and lets Super Admin initiate partial/full refunds', async () => {
    authMock.adminProfile = { id: 'adm-super', role_code: 'super_admin' };
    authMock.hasPermission = () => true;

    const refundSpy = vi
      .spyOn(businessService, 'initiateRazorpayRefundAdmin')
      .mockResolvedValue({
        refunded: true,
        payment_status: 'partially_refunded',
      });

    render(
      <MemoryRouter initialEntries={['/admin/orders/ord-admin-1']}>
        <Routes>
          <Route path="/admin/orders/:id" element={<OrderDetailPage />} />
        </Routes>
      </MemoryRouter>,
    );

    await waitFor(() => {
      expect(screen.getByText('order_AdminRzp01')).toBeInTheDocument();
    });
    expect(screen.getByText('pay_AdminRzp01')).toBeInTheDocument();
    expect(screen.getByText(/Signature Verified/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/Payment Status/i)).toBeInTheDocument();

    fireEvent.click(screen.getByLabelText(/Partial Refund/i));
    fireEvent.change(screen.getByPlaceholderText(/Amount <= 4500/i), {
      target: { value: '1500' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Initiate Razorpay Refund/i }));

    await waitFor(() => {
      expect(refundSpy).toHaveBeenCalledWith({
        orderId: 'ord-admin-1',
        amount: 1500,
        reason: 'Customer return / refund approved',
      });
    });
  });

  it('keeps Razorpay refunds and payment status strictly read-only for non-super-admin staff', async () => {
    authMock.adminProfile = { id: 'adm-staff', role_code: 'fulfillment_support' };
    authMock.hasPermission = (perm) => perm === 'orders.write' || perm === 'orders.read';

    render(
      <MemoryRouter initialEntries={['/admin/orders/ord-admin-1']}>
        <Routes>
          <Route path="/admin/orders/:id" element={<OrderDetailPage />} />
        </Routes>
      </MemoryRouter>,
    );

    await waitFor(() => {
      expect(screen.getByText('order_AdminRzp01')).toBeInTheDocument();
    });

    expect(screen.getByText(/Read-Only \(Refunds restricted to Super Admin\)/i)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Initiate Razorpay Refund/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('combobox', { name: /Payment Status/i })).not.toBeInTheDocument();
    expect(
      screen.getByText(/Read-only for staff\. Only Super Admin or Razorpay webhooks may update payment status\./i),
    ).toBeInTheDocument();
  });
});
