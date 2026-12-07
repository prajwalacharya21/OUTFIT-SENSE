import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import * as businessService from '../services/businessService';
import * as checkoutService from '../services/checkoutService';
import { getAllLocalOrders } from '../lib/localCheckoutBridge';
import { CartPage } from './CartPage';
import { CheckoutPage } from './CheckoutPage';
import { CustomerAuthPage } from './CustomerAuthPage';
import { OrderConfirmationPage } from './OrderConfirmationPage';
import { OrderTrackingPage, OrderTrackingTimeline } from './OrderTrackingPage';
import { PaymentFailedPage } from './PaymentFailedPage';
import { ProductDetailsPage } from './ProductDetailsPage';

const pdpMocks = vi.hoisted(() => ({
  fetchStorefrontProductDetail: vi.fn(),
}));

vi.mock('../services/storefrontService', async () => {
  const actual = await vi.importActual('../services/storefrontService');
  return {
    ...actual,
    fetchStorefrontProductDetail: pdpMocks.fetchStorefrontProductDetail,
  };
});

function setupStorage() {
  const localMap = new Map();
  const sessionMap = new Map();
  vi.stubGlobal('localStorage', {
    getItem: (k) => (localMap.has(k) ? localMap.get(k) : null),
    setItem: (k, v) => localMap.set(k, String(v)),
    removeItem: (k) => localMap.delete(k),
    clear: () => localMap.clear(),
  });
  vi.stubGlobal('sessionStorage', {
    getItem: (k) => (sessionMap.has(k) ? sessionMap.get(k) : null),
    setItem: (k, v) => sessionMap.set(k, String(v)),
    removeItem: (k) => sessionMap.delete(k),
    clear: () => sessionMap.clear(),
  });
  window.scrollTo = vi.fn();
}

describe('OUTFIT SENSE Flipkart-style Cart, Buy Now, Checkout & Order Tracking', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    setupStorage();
  });

  it('supports Quantity selection & isolated Buy Now on ProductDetailsPage without altering Bag', async () => {
    const existingCartItem = {
      productId: 'other-dress-1',
      title: 'Other Bag Dress',
      sizeCode: 'S',
      unitPrice: 2200,
      mrp: 2500,
      quantity: 1,
    };
    window.localStorage.setItem('os_bag', JSON.stringify([existingCartItem]));

    pdpMocks.fetchStorefrontProductDetail.mockResolvedValue({
      product: {
        id: '11111111-1111-4111-8111-111111111111',
        title: 'Udupi Linen Overshirt',
        slug: 'udupi-linen-overshirt',
        mrp: 3500,
        selling_price: 2990,
        discount_price: 2490,
        description: 'Relaxed overshirt.',
        images: [{ id: 'i1', public_url: '/ai-catalog/demo.jpg', is_primary: true }],
        variants: [
          {
            id: '22222222-2222-4222-8222-222222222222',
            stock_quantity: 8,
            size: { code: 'M', label: 'M', display_order: 2 },
            colour: { id: 'c1', name: 'Warm Ivory', hex_code: '#FAF7F2' },
          },
        ],
      },
      related: [],
    });

    vi.spyOn(checkoutService, 'getCustomerSession').mockResolvedValue({ user: null, customer: null });

    render(
      <MemoryRouter initialEntries={['/product/udupi-linen-overshirt']}>
        <Routes>
          <Route path="/product/:id" element={<ProductDetailsPage />} />
          <Route path="/checkout" element={<CheckoutPage />} />
        </Routes>
      </MemoryRouter>,
    );

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: 'Udupi Linen Overshirt' })).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: 'Increase quantity' }));
    expect(screen.getByTestId('pdp-quantity')).toHaveTextContent('2');

    fireEvent.click(screen.getByRole('button', { name: /Buy Now/i }));

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /Express Buy Now Checkout/i })).toBeInTheDocument();
    });

    const buyNowStored = JSON.parse(window.sessionStorage.getItem('os_buy_now_item'));
    expect(buyNowStored.productId).toBe('11111111-1111-4111-8111-111111111111');
    expect(buyNowStored.quantity).toBe(2);

    const bagAfter = JSON.parse(window.localStorage.getItem('os_bag'));
    expect(bagAfter).toHaveLength(1);
    expect(bagAfter[0].productId).toBe('other-dress-1');
  });

  it('supports Cart quantity update, Save for Later, Move to Cart, and Price Details calculation', async () => {
    window.localStorage.setItem(
      'os_bag',
      JSON.stringify([
        {
          productId: 'prod-a',
          slug: 'emerald-maxi',
          title: 'Emerald Breeze Maxi',
          sizeCode: 'M',
          colourName: 'Emerald',
          unitPrice: 2000,
          mrp: 2500,
          quantity: 1,
          imageUrl: '/demo.jpg',
        },
      ]),
    );

    vi.spyOn(checkoutService, 'fetchActiveCoupons').mockResolvedValue([]);

    render(
      <MemoryRouter initialEntries={['/cart']}>
        <Routes>
          <Route path="/cart" element={<CartPage />} />
        </Routes>
      </MemoryRouter>,
    );

    await waitFor(() => {
      expect(screen.getByText('Emerald Breeze Maxi')).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: /Increase quantity of Emerald Breeze Maxi/i }));
    await waitFor(() => {
      expect(screen.getByText(/Your Shopping Cart \(2 items\)/i)).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: /Save for Later/i }));
    await waitFor(() => {
      expect(screen.getByText(/Your shopping cart is empty/i)).toBeInTheDocument();
      expect(screen.getByText(/Saved for Later \(1\)/i)).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: /Move to Cart/i }));
    await waitFor(() => {
      expect(screen.getByText(/Your Shopping Cart \(2 items\)/i)).toBeInTheDocument();
    });
  });

  it('validates delivery address, walks Address -> Order Summary -> COD Payment, and handles online retry UI', async () => {
    const productUuid = '11111111-1111-4111-8111-111111111111';
    const variantUuid = '22222222-2222-4222-8222-222222222222';
    window.localStorage.setItem(
      'os_bag',
      JSON.stringify([
        {
          productId: productUuid,
          variantId: variantUuid,
          title: 'Silk Kurta Set',
          sizeCode: 'L',
          colourName: 'Ivory',
          unitPrice: 3200,
          mrp: 4000,
          quantity: 1,
        },
      ]),
    );

    vi.spyOn(checkoutService, 'getCustomerSession').mockResolvedValue({
      user: { id: 'u1', email: 'buyer@outfitsense.in' },
      customer: { id: 'c1', full_name: 'Meera Shetty', phone: '9876543210' },
    });
    vi.spyOn(checkoutService, 'fetchCustomerAddresses').mockResolvedValue([
      {
        id: 'addr-1',
        recipient_name: 'Meera Shetty',
        phone: '9876543210',
        line1: '12 Palm Grove',
        line2: 'Manipal',
        city: 'Udupi',
        state: 'Karnataka',
        pin_code: '576104',
        address_type: 'home',
        is_default: true,
      },
    ]);
    vi.spyOn(checkoutService, 'calculateCheckoutQuote').mockResolvedValue({
      subtotal: 4000,
      productDiscount: 800,
      couponDiscount: 0,
      shippingFee: 0,
      totalAmount: 3200,
      appliedCoupon: null,
      codEligible: true,
      couponError: null,
    });
    const placeSpy = vi.spyOn(checkoutService, 'placeCustomerOrder').mockResolvedValue({
      id: 'ord-999',
      order_number: 'OS-ORD-TEST-01',
    });
    vi.spyOn(checkoutService, 'createRazorpayGatewayOrder').mockRejectedValue(
      new Error('Razorpay Sandbox secret not configured'),
    );

    render(
      <MemoryRouter initialEntries={['/checkout']}>
        <Routes>
          <Route path="/checkout" element={<CheckoutPage />} />
          <Route path="/order-confirmation/:id" element={<div>Confirmed Page</div>} />
        </Routes>
      </MemoryRouter>,
    );

    await waitFor(() => {
      expect(screen.getByText('Meera Shetty')).toBeInTheDocument();
    });

    // Step 2 -> Step 3
    fireEvent.click(screen.getByRole('button', { name: /Deliver Here & Review Summary/i }));
    expect(screen.getByRole('heading', { name: /Order Summary/i })).toBeInTheDocument();

    // Step 3 -> Step 4 (3 payment options: Razorpay, COD, disabled Stripe)
    fireEvent.click(screen.getByRole('button', { name: /Continue to Payment/i }));
    expect(screen.getByRole('heading', { name: /Payment Selection/i })).toBeInTheDocument();
    expect(screen.getByRole('radio', { name: /Stripe/i })).toBeDisabled();

    // Attempt UPI -> triggers gateway failure & retry + switch-to-COD UI
    fireEvent.click(screen.getByRole('button', { name: /Pay Now/i }));
    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent(/Razorpay Sandbox secret not configured/i);
    });
    expect(screen.getByRole('button', { name: /Retry Payment/i })).toBeInTheDocument();

    // Switch to COD and place order cleanly
    fireEvent.click(screen.getByRole('button', { name: /Switch to Cash on Delivery/i }));
    fireEvent.click(screen.getByRole('button', { name: /Place COD Order/i }));

    await waitFor(() => {
      expect(placeSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          addressId: 'addr-1',
          paymentMethod: 'cod',
          clearCart: true,
        }),
      );
      expect(screen.getByText('Confirmed Page')).toBeInTheDocument();
    });
  });

  it('renders Flipkart-style 6-step tracking timeline & allows cancellation/return requests', async () => {
    render(<OrderTrackingTimeline orderStatus="out_for_delivery" />);
    expect(screen.getByText('Order Placed')).toBeInTheDocument();
    expect(screen.getByText('Confirmed')).toBeInTheDocument();
    expect(screen.getByText('Packed')).toBeInTheDocument();
    expect(screen.getByText('Shipped')).toBeInTheDocument();
    expect(screen.getByText('Out for Delivery')).toBeInTheDocument();
    expect(screen.getByText('Delivered')).toBeInTheDocument();

    vi.spyOn(checkoutService, 'fetchMyOrderDetail').mockResolvedValue({
      id: 'ord-55',
      order_number: 'OS-ORD-2026-055',
      placed_at: '2026-12-01T10:00:00Z',
      order_status: 'delivered',
      payment_status: 'paid',
      payment_method_label: 'UPI',
      cancellation_status: 'none',
      subtotal_amount: 3000,
      discount_amount: 500,
      shipping_amount: 0,
      total_amount: 2500,
      shipping_address_snapshot: {
        recipient_name: 'Kavya Nair',
        phone: '9876543210',
        line1: '21 Beach Road',
        city: 'Udupi',
        state: 'Karnataka',
        pin_code: '576101',
      },
      items: [
        {
          id: 'item-1',
          product_title_snapshot: 'Cotton Anarkali',
          variant_snapshot: 'M • Ivory',
          sku_snapshot: 'OS-ANR-01',
          quantity: 1,
          line_total: 2500,
        },
      ],
      status_history: [],
    });
    const returnSpy = vi.spyOn(checkoutService, 'submitCustomerReturnRequest').mockResolvedValue({ id: 'ret-1' });

    render(
      <MemoryRouter initialEntries={['/account/orders/ord-55']}>
        <Routes>
          <Route path="/account/orders/:id" element={<OrderTrackingPage />} />
        </Routes>
      </MemoryRouter>,
    );

    await waitFor(() => {
      expect(screen.getByRole('button', { name: /Return \/ Replace/i })).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: /Return \/ Replace/i }));
    fireEvent.click(screen.getByRole('button', { name: /Submit Request/i }));

    await waitFor(() => {
      expect(returnSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          orderId: 'ord-55',
          requestType: 'replace',
          reason: 'Size fit issue',
        }),
      );
    });
  });

  it('auto-advances to Order Summary after saving delivery address and syncs placed COD order to Admin', async () => {
    window.localStorage.setItem(
      'os_bag',
      JSON.stringify([
        {
          productId: 'demo-prod-12',
          title: 'Soft Beige Midi Dress',
          sizeCode: 'M',
          colourName: 'Beige',
          unitPrice: 2290,
          mrp: 3290,
          quantity: 1,
        },
      ]),
    );

    vi.spyOn(checkoutService, 'getCustomerSession').mockResolvedValue({
      user: { id: 'user-prajwal', email: 'prajwal@example.com' },
      customer: null,
    });
    vi.spyOn(checkoutService, 'fetchCustomerAddresses').mockResolvedValue([]);
    vi.spyOn(checkoutService, 'saveCustomerAddress').mockImplementation(async (addr) => ({
      id: 'local-addr-1',
      recipient_name: addr.fullName,
      phone: addr.mobile,
      line1: addr.houseNo,
      line2: addr.street,
      city: addr.city,
      state: addr.state,
      pin_code: addr.pinCode,
      address_type: addr.addressType,
      is_default: true,
    }));

    render(
      <MemoryRouter initialEntries={['/checkout']}>
        <Routes>
          <Route path="/checkout" element={<CheckoutPage />} />
          <Route path="/order-confirmation/:id" element={<div data-testid="conf-screen">Confirmed</div>} />
        </Routes>
      </MemoryRouter>,
    );

    await waitFor(() => {
      expect(screen.getByText('Add New Delivery Address')).toBeInTheDocument();
    });

    fireEvent.change(screen.getByLabelText(/Full Name/i), { target: { value: 'Prajwal Acharya' } });
    fireEvent.change(screen.getByLabelText(/Mobile Number/i), { target: { value: '9876543210' } });
    fireEvent.change(screen.getByLabelText(/House \/ Flat Number/i), { target: { value: '123' } });
    fireEvent.change(screen.getByLabelText(/Street \/ Area/i), { target: { value: 'Car Street' } });
    fireEvent.change(screen.getByLabelText(/PIN Code/i), { target: { value: '576101' } });
    fireEvent.change(screen.getByLabelText(/City/i), { target: { value: 'Udupi' } });
    fireEvent.change(screen.getByLabelText(/State/i), { target: { value: 'Karnataka' } });

    vi.spyOn(checkoutService, 'fetchCustomerAddresses').mockResolvedValue([
      {
        id: 'local-addr-1',
        recipient_name: 'Prajwal Acharya',
        phone: '9876543210',
        line1: '123',
        line2: 'Car Street',
        city: 'Udupi',
        state: 'Karnataka',
        pin_code: '576101',
        address_type: 'home',
        is_default: true,
      },
    ]);

    fireEvent.click(screen.getByRole('button', { name: /Save & Use This Address/i }));

    // Automatically advances straight to Order Summary (Step 3)
    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /Order Summary/i })).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: /Continue to Payment/i }));
    expect(screen.getByRole('heading', { name: /Payment Selection/i })).toBeInTheDocument();

    fireEvent.click(screen.getByLabelText(/Cash on Delivery/i));
    fireEvent.click(screen.getByRole('button', { name: /Place COD Order/i }));

    await waitFor(() => {
      expect(screen.getByTestId('conf-screen')).toBeInTheDocument();
    });

    const localOrders = getAllLocalOrders();
    expect(localOrders).toHaveLength(1);
    expect(localOrders[0].customer_name_snapshot).toBe('Prajwal Acharya');

    const adminOrder = await businessService.fetchOrderById(localOrders[0].id);
    expect(adminOrder.order_number).toBe(localOrders[0].order_number);

    await businessService.updateOrderAdmin({
      orderId: localOrders[0].id,
      previousStatus: 'confirmed',
      orderStatus: 'out_for_delivery',
      paymentStatus: 'pending',
      adminNotes: 'Out with Udupi courier',
    });

    const refreshed = await businessService.fetchOrderById(localOrders[0].id);
    expect(refreshed.order_status).toBe('out_for_delivery');
  });

  it('supports Buy Now Order Summary, UPI Test Sandbox authorization, and renders real OrderConfirmationPage', async () => {
    window.sessionStorage.setItem(
      'os_buy_now_item',
      JSON.stringify({
        productId: 'demo-prod-19',
        title: 'Anarkali Ivory Silk Suit',
        sizeCode: 'L',
        colourName: 'Ivory',
        unitPrice: 2790,
        mrp: 3790,
        quantity: 1,
      }),
    );

    vi.spyOn(checkoutService, 'getCustomerSession').mockResolvedValue({
      user: { id: 'user-prajwal', email: 'prajwal@example.com' },
      customer: null,
    });
    vi.spyOn(checkoutService, 'fetchCustomerAddresses').mockResolvedValue([]);
    vi.spyOn(checkoutService, 'saveCustomerAddress').mockImplementation(async (addr) => ({
      id: 'local-addr-2',
      recipient_name: addr.fullName,
      phone: addr.mobile,
      line1: addr.houseNo,
      line2: addr.street,
      city: addr.city,
      state: addr.state,
      pin_code: addr.pinCode,
      address_type: addr.addressType,
      is_default: true,
    }));
    vi.spyOn(checkoutService, 'createRazorpayGatewayOrder').mockRejectedValue(
      new Error('Edge Function unavailable'),
    );

    render(
      <MemoryRouter initialEntries={['/checkout?mode=buy-now']}>
        <Routes>
          <Route path="/checkout" element={<CheckoutPage />} />
          <Route path="/order-confirmation/:id" element={<OrderConfirmationPage />} />
        </Routes>
      </MemoryRouter>,
    );

    await waitFor(() => {
      expect(screen.getByText('Add New Delivery Address')).toBeInTheDocument();
    });

    // Clicking Step 3 before saving address surfaces clear guidance
    fireEvent.click(screen.getByRole('button', { name: /3 Order Summary/i }));
    expect(screen.getByRole('alert')).toHaveTextContent(/Save & Use This Address/i);

    fireEvent.change(screen.getByLabelText(/Full Name/i), { target: { value: 'Prajwal Acharya' } });
    fireEvent.change(screen.getByLabelText(/Mobile Number/i), { target: { value: '9876543210' } });
    fireEvent.change(screen.getByLabelText(/House \/ Flat Number/i), { target: { value: 'Flat 402' } });
    fireEvent.change(screen.getByLabelText(/Street \/ Area/i), { target: { value: 'Car Street' } });
    fireEvent.change(screen.getByLabelText(/PIN Code/i), { target: { value: '576101' } });
    fireEvent.change(screen.getByLabelText(/City/i), { target: { value: 'Udupi' } });
    fireEvent.change(screen.getByLabelText(/State/i), { target: { value: 'Karnataka' } });

    vi.spyOn(checkoutService, 'fetchCustomerAddresses').mockResolvedValue([
      {
        id: 'local-addr-2',
        recipient_name: 'Prajwal Acharya',
        phone: '9876543210',
        line1: 'Flat 402',
        line2: 'Car Street',
        city: 'Udupi',
        state: 'Karnataka',
        pin_code: '576101',
        address_type: 'home',
        is_default: true,
      },
    ]);

    fireEvent.click(screen.getByRole('button', { name: /Save & Use This Address/i }));

    // Step 3: Order Summary
    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /Order Summary/i })).toBeInTheDocument();
    });
    expect(screen.getByText('Anarkali Ivory Silk Suit')).toBeInTheDocument();

    // Step 4: Payment -> UPI -> Authorize Test Sandbox Payment
    fireEvent.click(screen.getByRole('button', { name: /Continue to Payment/i }));
    fireEvent.click(screen.getByRole('button', { name: /Pay Now/i }));

    await waitFor(() => {
      expect(
        screen.getByRole('dialog', { name: /Test Sandbox Payment Confirmation/i }),
      ).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: /Authorize Test Payment/i }));

    // Step 5: Real OrderConfirmationPage renders cleanly with Payment Successful banner
    await waitFor(() => {
      expect(screen.getByText(/Payment Successful/i)).toBeInTheDocument();
    });
    expect(screen.getByText(/Anarkali Ivory Silk Suit/i)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /View Order & Track/i })).toBeInTheDocument();
  });

  it('completes Razorpay Checkout popup verification, prevents double-click duplicate orders, and displays Payment ID confirmation', async () => {
    window.localStorage.setItem(
      'os_bag',
      JSON.stringify([
        {
          productId: '11111111-1111-4111-8111-111111111111',
          variantId: '22222222-2222-4222-8222-222222222222',
          title: 'Regal Velvet Bandhgala',
          sizeCode: 'M',
          colourName: 'Midnight',
          unitPrice: 4500,
          mrp: 5000,
          quantity: 1,
        },
      ]),
    );

    vi.spyOn(checkoutService, 'getCustomerSession').mockResolvedValue({
      user: { id: 'u-rzp-1', email: 'vip@outfitsense.in' },
      customer: { id: 'c-rzp-1', full_name: 'Aarav Rao', phone: '9876543210' },
    });
    vi.spyOn(checkoutService, 'fetchCustomerAddresses').mockResolvedValue([
      {
        id: 'addr-rzp-1',
        recipient_name: 'Aarav Rao',
        phone: '9876543210',
        line1: '18 Heritage Lane',
        line2: '',
        city: 'Udupi',
        state: 'Karnataka',
        pin_code: '576101',
        address_type: 'home',
        is_default: true,
      },
    ]);
    vi.spyOn(checkoutService, 'calculateCheckoutQuote').mockResolvedValue({
      subtotal: 5000,
      productDiscount: 500,
      couponDiscount: 0,
      shippingFee: 0,
      totalAmount: 4500,
      appliedCoupon: null,
      codEligible: true,
      couponError: null,
    });

    const placeOrderSpy = vi.spyOn(checkoutService, 'placeCustomerOrder').mockResolvedValue({
      id: 'ord-rzp-real-1',
      order_number: 'OS-ORD-20261205-RZP01',
      total_amount: 4500,
    });
    const createGwSpy = vi.spyOn(checkoutService, 'createRazorpayGatewayOrder').mockResolvedValue({
      key_id: 'rzp_test_key_demo',
      razorpay_order_id: 'order_RzpTest001',
      amount_paise: 450000,
      currency: 'INR',
    });
    const verifyGwSpy = vi.spyOn(checkoutService, 'verifyRazorpayGatewayPayment').mockResolvedValue({
      verified: true,
      order: { id: 'ord-rzp-real-1', payment_status: 'paid' },
    });

    class FakeRazorpay {
      constructor(opts) {
        this.opts = opts;
      }
      on() {}
      open() {
        this.opts.handler({
          razorpay_order_id: 'order_RzpTest001',
          razorpay_payment_id: 'pay_RzpTest999',
          razorpay_signature: 'sig_verified_hex',
        });
      }
    }
    vi.spyOn(checkoutService, 'loadRazorpayCheckoutScript').mockResolvedValue(FakeRazorpay);
    vi.spyOn(checkoutService, 'fetchMyOrderDetail').mockResolvedValue({
      id: 'ord-rzp-real-1',
      order_number: 'OS-ORD-20261205-RZP01',
      customer_name_snapshot: 'Aarav Rao',
      placed_at: '2026-12-05T10:15:00Z',
      payment_method_label: 'UPI (Razorpay)',
      payment_status: 'paid',
      order_status: 'confirmed',
      total_amount: 4500,
      shipping_address_snapshot: {
        recipient_name: 'Aarav Rao',
        phone: '9876543210',
        line1: '18 Heritage Lane',
        city: 'Udupi',
        state: 'Karnataka',
        pin_code: '576101',
      },
      payments: [
        {
          id: 'p-1',
          gateway: 'razorpay',
          method: 'upi',
          gateway_order_id: 'order_RzpTest001',
          gateway_payment_id: 'pay_RzpTest999',
          gateway_signature_verified: true,
          amount: 4500,
          verified_at: '2026-12-05T10:15:30Z',
          status: 'paid',
        },
      ],
      items: [
        {
          id: 'oi-rzp-1',
          product_title_snapshot: 'Regal Velvet Bandhgala',
          variant_snapshot: 'M • Midnight',
          quantity: 1,
          line_total: 4500,
        },
      ],
    });

    render(
      <MemoryRouter initialEntries={['/checkout']}>
        <Routes>
          <Route path="/checkout" element={<CheckoutPage />} />
          <Route path="/order-confirmation/:id" element={<OrderConfirmationPage />} />
        </Routes>
      </MemoryRouter>,
    );

    await waitFor(() => {
      expect(screen.getByText('Aarav Rao')).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: /Deliver Here & Review Summary/i }));
    fireEvent.click(screen.getByRole('button', { name: /Continue to Payment/i }));

    // Rapid double click on Pay Now must only fire once (duplicate-submit guard)
    const payBtn = screen.getByRole('button', { name: /Pay Now/i });
    fireEvent.click(payBtn);
    fireEvent.click(payBtn);

    await waitFor(() => {
      expect(screen.getByText(/Payment Successful/i)).toBeInTheDocument();
    });

    expect(placeOrderSpy).toHaveBeenCalledTimes(1);
    expect(createGwSpy).toHaveBeenCalledTimes(1);
    expect(verifyGwSpy).toHaveBeenCalledWith({
      orderId: 'ord-rzp-real-1',
      razorpayOrderId: 'order_RzpTest001',
      razorpayPaymentId: 'pay_RzpTest999',
      razorpaySignature: 'sig_verified_hex',
    });
    expect(screen.getByText('pay_RzpTest999')).toBeInTheDocument();
    expect(screen.getByText('order_RzpTest001')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Continue Shopping/i })).toBeInTheDocument();
  });

  it('routes failed/cancelled Razorpay payment to /payment-failed/:id and completes Retry Payment', async () => {
    window.localStorage.setItem(
      'os_bag',
      JSON.stringify([
        {
          productId: '11111111-1111-4111-8111-111111111111',
          variantId: '22222222-2222-4222-8222-222222222222',
          title: 'Cashmere Trench Coat',
          sizeCode: 'L',
          colourName: 'Camel',
          unitPrice: 7200,
          mrp: 8000,
          quantity: 1,
        },
      ]),
    );

    vi.spyOn(checkoutService, 'getCustomerSession').mockResolvedValue({
      user: { id: 'u-fail-1', email: 'retry@outfitsense.in' },
      customer: { id: 'c-fail-1', full_name: 'Neha Bhat', phone: '9876543210' },
    });
    vi.spyOn(checkoutService, 'fetchCustomerAddresses').mockResolvedValue([
      {
        id: 'addr-fail-1',
        recipient_name: 'Neha Bhat',
        phone: '9876543210',
        line1: '42 Bejai Cross',
        line2: '',
        city: 'Mangaluru',
        state: 'Karnataka',
        pin_code: '575004',
        address_type: 'home',
        is_default: true,
      },
    ]);
    vi.spyOn(checkoutService, 'calculateCheckoutQuote').mockResolvedValue({
      subtotal: 8000,
      productDiscount: 800,
      couponDiscount: 0,
      shippingFee: 0,
      totalAmount: 7200,
      appliedCoupon: null,
      codEligible: true,
      couponError: null,
    });
    vi.spyOn(checkoutService, 'placeCustomerOrder').mockResolvedValue({
      id: 'ord-fail-1',
      order_number: 'OS-ORD-20261205-FAIL1',
      total_amount: 7200,
    });
    vi.spyOn(checkoutService, 'createRazorpayGatewayOrder').mockResolvedValue({
      key_id: 'rzp_test_key_demo',
      razorpay_order_id: 'order_Retry001',
      amount_paise: 720000,
      currency: 'INR',
    });
    const failRecordSpy = vi
      .spyOn(checkoutService, 'recordRazorpayPaymentFailure')
      .mockResolvedValue({ recorded: true, payment_status: 'failed' });
    const verifyRetrySpy = vi
      .spyOn(checkoutService, 'verifyRazorpayGatewayPayment')
      .mockResolvedValue({ verified: true });

    let attemptCount = 0;
    class FailingThenPassingRazorpay {
      constructor(opts) {
        this.opts = opts;
        this.handlers = {};
      }
      on(eventName, cb) {
        this.handlers[eventName] = cb;
      }
      open() {
        attemptCount += 1;
        if (attemptCount === 1) {
          this.handlers['payment.failed']?.({
            error: {
              description: 'Bank declined UPI collect request.',
              metadata: { payment_id: 'pay_Failed001' },
            },
          });
        } else {
          this.opts.handler({
            razorpay_order_id: 'order_Retry001',
            razorpay_payment_id: 'pay_SuccessRetry002',
            razorpay_signature: 'sig_retry_ok',
          });
        }
      }
    }
    vi.spyOn(checkoutService, 'loadRazorpayCheckoutScript').mockResolvedValue(
      FailingThenPassingRazorpay,
    );
    vi.spyOn(checkoutService, 'fetchMyOrderDetail')
      .mockResolvedValueOnce({
        id: 'ord-fail-1',
        order_number: 'OS-ORD-20261205-FAIL1',
        placed_at: '2026-12-05T10:20:00Z',
        payment_method_label: 'UPI',
        payment_status: 'failed',
        order_status: 'pending',
        total_amount: 7200,
        payments: [
          {
            id: 'pay-f-1',
            gateway: 'razorpay',
            method: 'upi',
            gateway_order_id: 'order_Retry001',
            failure_reason: 'Bank declined UPI collect request.',
            status: 'failed',
          },
        ],
      })
      .mockResolvedValueOnce({
        id: 'ord-fail-1',
        order_number: 'OS-ORD-20261205-FAIL1',
        customer_name_snapshot: 'Neha Bhat',
        placed_at: '2026-12-05T10:20:00Z',
        payment_method_label: 'UPI (Razorpay)',
        payment_status: 'paid',
        order_status: 'confirmed',
        total_amount: 7200,
        shipping_address_snapshot: {
          recipient_name: 'Neha Bhat',
          phone: '9876543210',
          line1: '42 Bejai Cross',
          city: 'Mangaluru',
          state: 'Karnataka',
          pin_code: '575004',
        },
        payments: [
          {
            id: 'pay-f-1',
            gateway: 'razorpay',
            method: 'upi',
            gateway_order_id: 'order_Retry001',
            gateway_payment_id: 'pay_SuccessRetry002',
            gateway_signature_verified: true,
            amount: 7200,
            verified_at: '2026-12-05T10:22:00Z',
            status: 'paid',
          },
        ],
        items: [],
      });

    render(
      <MemoryRouter initialEntries={['/checkout']}>
        <Routes>
          <Route path="/checkout" element={<CheckoutPage />} />
          <Route path="/payment-failed/:id" element={<PaymentFailedPage />} />
          <Route path="/order-confirmation/:id" element={<OrderConfirmationPage />} />
        </Routes>
      </MemoryRouter>,
    );

    await waitFor(() => {
      expect(screen.getByText('Neha Bhat')).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: /Deliver Here & Review Summary/i }));
    fireEvent.click(screen.getByRole('button', { name: /Continue to Payment/i }));
    fireEvent.click(screen.getByRole('button', { name: /Pay Now/i }));

    // Redirected to /payment-failed/:id showing gateway reason & Retry button
    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /Payment Failed/i })).toBeInTheDocument();
    });
    expect(failRecordSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        orderId: 'ord-fail-1',
        status: 'failed',
        reason: 'Bank declined UPI collect request.',
      }),
    );
    expect(screen.getByText(/Bank declined UPI collect request\./i)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Return to Orders/i })).toBeInTheDocument();

    // Retry payment from failed page -> completes & redirects to confirmation
    fireEvent.click(screen.getByRole('button', { name: /Retry Payment/i }));
    await waitFor(() => {
      expect(screen.getByText(/Payment Successful/i)).toBeInTheDocument();
    });
    expect(verifyRetrySpy).toHaveBeenCalledWith({
      orderId: 'ord-fail-1',
      razorpayOrderId: 'order_Retry001',
      razorpayPaymentId: 'pay_SuccessRetry002',
      razorpaySignature: 'sig_retry_ok',
    });
    expect(screen.getByText('pay_SuccessRetry002')).toBeInTheDocument();
  });

  it('renders clean Customer Sign In / Create Account / Forgot Password card and Guest Checkout flow', async () => {
    vi.spyOn(checkoutService, 'getCustomerSession').mockResolvedValue({
      user: null,
      customer: null,
    });

    render(
      <MemoryRouter initialEntries={['/account']}>
        <Routes>
          <Route path="/account" element={<CustomerAuthPage />} />
        </Routes>
      </MemoryRouter>,
    );

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /Customer Sign In/i })).toBeInTheDocument();
    });
    expect(
      screen.getByText(/Guest checkout is also available without creating an account/i),
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Create Account' })).toBeInTheDocument();

    const googleSpy = vi
      .spyOn(checkoutService, 'signInWithGoogle')
      .mockResolvedValue({ url: 'https://accounts.google.com/o/oauth2/auth' });
    fireEvent.click(screen.getByRole('button', { name: /Continue with Google/i }));
    await waitFor(() => {
      expect(googleSpy).toHaveBeenCalledWith('/account/orders');
    });

    fireEvent.click(screen.getByRole('button', { name: /Forgot your password\?/i }));
    expect(screen.getByRole('heading', { name: /Forgot Your Password\?/i })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Continue with Google/i })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Send Reset Link/i })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Back to Sign In/i }));
    expect(screen.getByRole('heading', { name: /Customer Sign In/i })).toBeInTheDocument();
  });

  it('offers Continue with Google directly inside Checkout sign-in gate', async () => {
    window.localStorage.setItem(
      'os_bag',
      JSON.stringify([
        {
          productId: '11111111-1111-4111-8111-111111111111',
          variantId: '22222222-2222-4222-8222-222222222222',
          title: 'Silk Kurta Set',
          sizeCode: 'L',
          colourName: 'Ivory',
          unitPrice: 3200,
          mrp: 4000,
          quantity: 1,
        },
      ]),
    );
    vi.spyOn(checkoutService, 'getCustomerSession').mockResolvedValue({
      user: null,
      customer: null,
    });
    const googleSpy = vi
      .spyOn(checkoutService, 'signInWithGoogle')
      .mockResolvedValue({ url: 'https://accounts.google.com/o/oauth2/auth' });

    render(
      <MemoryRouter initialEntries={['/checkout']}>
        <Routes>
          <Route path="/checkout" element={<CheckoutPage />} />
        </Routes>
      </MemoryRouter>,
    );

    await waitFor(() => {
      expect(screen.getByRole('button', { name: /Continue with Google/i })).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: /Continue with Google/i }));
    await waitFor(() => {
      expect(googleSpy).toHaveBeenCalledWith('/checkout');
    });
  });
});
