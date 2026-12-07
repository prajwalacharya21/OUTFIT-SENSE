import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider } from './auth/AuthContext';
import { ProtectedRoute } from './auth/ProtectedRoute';
import { AdminLayout } from './components/layout/AdminLayout';
import { ActivityLogsPage } from './pages/ActivityLogsPage';
import { BannersPage } from './pages/BannersPage';
import { BrandSettingsPage } from './pages/BrandSettingsPage';
import { CategoriesPage } from './pages/CategoriesPage';
import { CouponsPage } from './pages/CouponsPage';
import { CustomersPage } from './pages/CustomersPage';
import { DashboardPage } from './pages/DashboardPage';
import { InventoryPage } from './pages/InventoryPage';
import { LoginPage } from './pages/LoginPage';
import { OrderDetailPage } from './pages/OrderDetailPage';
import { OrdersPage } from './pages/OrdersPage';
import { ProductEditorPage } from './pages/ProductEditorPage';
import { ProductsPage } from './pages/ProductsPage';
import { ShippingSettingsPage } from './pages/ShippingSettingsPage';
import { StaffRolesPage } from './pages/StaffRolesPage';
import { StoreSettingsPage } from './pages/StoreSettingsPage';
import { TaxInvoicesPage } from './pages/TaxInvoicesPage';
import { CartPage } from './storefront/CartPage';
import { CheckoutPage } from './storefront/CheckoutPage';
import { CustomerAuthPage } from './storefront/CustomerAuthPage';
import { MyOrdersPage } from './storefront/MyOrdersPage';
import { OrderConfirmationPage } from './storefront/OrderConfirmationPage';
import { OrderTrackingPage } from './storefront/OrderTrackingPage';
import { PaymentFailedPage } from './storefront/PaymentFailedPage';
import { ProductDetailsPage } from './storefront/ProductDetailsPage';
import { StorefrontPage } from './storefront/StorefrontPage';

export function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          {/* Main Customer Website (Storefront, PDP, Cart, Checkout, Orders) */}
          <Route path="/" element={<StorefrontPage />} />
          <Route path="/product/:id" element={<ProductDetailsPage />} />
          <Route path="/cart" element={<CartPage />} />
          <Route path="/checkout" element={<CheckoutPage />} />
          <Route path="/order-confirmation/:id" element={<OrderConfirmationPage />} />
          <Route path="/payment-failed/:id" element={<PaymentFailedPage />} />
          <Route path="/account" element={<CustomerAuthPage />} />
          <Route path="/account/login" element={<CustomerAuthPage />} />
          <Route path="/account/reset-password" element={<CustomerAuthPage />} />
          <Route path="/account/orders" element={<MyOrdersPage />} />
          <Route path="/account/orders/:id" element={<OrderTrackingPage />} />

          {/* Admin Auth Routes */}
          <Route path="/admin/login" element={<LoginPage />} />
          <Route path="/login" element={<Navigate to="/admin/login" replace />} />

          {/* Existing Protected Admin Operations Panel (/admin/*) */}
          <Route
            path="/admin"
            element={
              <ProtectedRoute>
                <AdminLayout />
              </ProtectedRoute>
            }
          >
            <Route
              index
              element={
                <ProtectedRoute requiredPermission="dashboard.read">
                  <DashboardPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="products"
              element={
                <ProtectedRoute requiredPermission="catalogue.read">
                  <ProductsPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="products/:id"
              element={
                <ProtectedRoute requiredPermission="catalogue.read">
                  <ProductEditorPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="categories"
              element={
                <ProtectedRoute requiredPermission="catalogue.read">
                  <CategoriesPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="inventory"
              element={
                <ProtectedRoute requiredPermission="inventory.read">
                  <InventoryPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="orders"
              element={
                <ProtectedRoute requiredPermission="orders.read">
                  <OrdersPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="orders/:id"
              element={
                <ProtectedRoute requiredPermission="orders.read">
                  <OrderDetailPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="customers"
              element={
                <ProtectedRoute requiredPermission="customers.read">
                  <CustomersPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="coupons"
              element={
                <ProtectedRoute requiredPermission="promotions.read">
                  <CouponsPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="tax-invoices"
              element={
                <ProtectedRoute requiredPermission="invoices.read">
                  <TaxInvoicesPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="banners"
              element={
                <ProtectedRoute requiredPermission="banners.read">
                  <BannersPage />
                </ProtectedRoute>
              }
            />
            <Route path="brand" element={<BrandSettingsPage />} />
            <Route path="shipping" element={<ShippingSettingsPage />} />
            <Route path="settings" element={<StoreSettingsPage />} />
            <Route
              path="staff"
              element={
                <ProtectedRoute requiredPermission="staff.manage">
                  <StaffRolesPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="activity"
              element={
                <ProtectedRoute requiredPermission="audit.read">
                  <ActivityLogsPage />
                </ProtectedRoute>
              }
            />
          </Route>

          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}

export default App;
