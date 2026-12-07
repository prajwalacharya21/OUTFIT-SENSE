import {
  AlertCircle,
  ArrowLeft,
  CreditCard,
  Loader2,
  RefreshCw,
  ShieldCheck,
} from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { formatDateTime, formatInr } from '../lib/format';
import { markLocalOrderSandboxPaid } from '../lib/localCheckoutBridge';
import {
  createRazorpayGatewayOrder,
  fetchMyOrderDetail,
  getCustomerSession,
  loadRazorpayCheckoutScript,
  recordRazorpayPaymentFailure,
  verifyRazorpayGatewayPayment,
} from '../services/checkoutService';
import { CheckoutStepper } from './CheckoutStepper';
import { StorefrontNavbar } from './StorefrontNavbar';
import { useStorefrontState } from './useStorefrontState';

export function PaymentFailedPage() {
  const { id } = useParams();
  const location = useLocation();
  const navigate = useNavigate();
  const { wishlistIds, totalBagUnits, clearCart } = useStorefrontState();

  const [order, setOrder] = useState(null);
  const [loading, setLoading] = useState(true);
  const [retrying, setRetrying] = useState(false);
  const [error, setError] = useState('');
  const [retryFeedback, setRetryFeedback] = useState('');
  const [sandboxPromptOpen, setSandboxPromptOpen] = useState(false);

  const loadOrder = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await fetchMyOrderDetail(id);
      setOrder(data);
    } catch (err) {
      setError(err.message || 'Unable to load payment details for this order.');
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    loadOrder();
  }, [loadOrder]);

  const latestPayment = order?.payments?.[0] || null;
  const displayReason =
    retryFeedback ||
    location.state?.reason ||
    latestPayment?.failure_reason ||
    'The online payment was cancelled or declined before verification completed.';

  async function handleRetryPayment() {
    if (retrying || !order) return;
    if (order.payment_status === 'paid') {
      navigate(`/order-confirmation/${order.id}`, { replace: true });
      return;
    }

    setRetrying(true);
    setRetryFeedback('');

    try {
      const session = await getCustomerSession().catch(() => ({}));
      const gatewayOrder = await createRazorpayGatewayOrder(order.id);
      const RazorpayConstructor = await loadRazorpayCheckoutScript();

      await new Promise((resolve, reject) => {
        const rzp = new RazorpayConstructor({
          key: gatewayOrder.key_id,
          amount: gatewayOrder.amount_paise,
          currency: gatewayOrder.currency || 'INR',
          name: 'OUTFIT SENSE',
          description: `Retry Payment • Order ${order.order_number}`,
          order_id: gatewayOrder.razorpay_order_id,
          prefill: {
            name:
              order.shipping_address_snapshot?.recipient_name ||
              order.customer_name_snapshot ||
              '',
            email: session?.user?.email || order.customer_email_snapshot || '',
            contact:
              order.shipping_address_snapshot?.phone ||
              order.customer_phone_snapshot ||
              '',
          },
          theme: { color: '#1F1F23' },
          modal: {
            ondismiss: async () => {
              const reason = 'Payment window was closed before completing verification.';
              await recordRazorpayPaymentFailure({
                orderId: order.id,
                status: 'cancelled',
                reason,
              });
              reject(new Error(reason));
            },
          },
          handler: async (response) => {
            try {
              await verifyRazorpayGatewayPayment({
                orderId: order.id,
                razorpayOrderId: response.razorpay_order_id,
                razorpayPaymentId: response.razorpay_payment_id,
                razorpaySignature: response.razorpay_signature,
              });
              resolve(order);
            } catch (verifyErr) {
              reject(verifyErr);
            }
          },
        });

        rzp.on('payment.failed', async (failureRes) => {
          const desc = failureRes?.error?.description || 'Payment failed at Razorpay gateway.';
          await recordRazorpayPaymentFailure({
            orderId: order.id,
            status: 'failed',
            reason: desc,
            razorpayPaymentId: failureRes?.error?.metadata?.payment_id || null,
          });
          reject(new Error(desc));
        });

        rzp.open();
      });

      clearCart();
      navigate(`/order-confirmation/${order.id}`, { replace: true });
    } catch (gwErr) {
      if (String(order.id || '').startsWith('local-ord-')) {
        setSandboxPromptOpen(true);
      } else {
        setRetryFeedback(gwErr.message || 'Unable to complete payment retry.');
        await loadOrder();
      }
    } finally {
      setRetrying(false);
    }
  }

  function handleSandboxSuccess() {
    if (!order) return;
    markLocalOrderSandboxPaid({
      orderId: order.id,
      method: latestPayment?.method || 'upi',
    });
    setSandboxPromptOpen(false);
    clearCart();
    navigate(`/order-confirmation/${order.id}`, { replace: true });
  }

  return (
    <div className="min-h-dvh bg-[var(--os-ivory-50)] text-[var(--os-charcoal-900)]">
      <StorefrontNavbar
        activeMode="collections"
        onSelectMode={(mode) => navigate(mode === 'mens' ? '/#mens-section' : '/#spatial-carousel')}
        bagCount={totalBagUnits}
        wishlistCount={wishlistIds.length}
        wishlistOnly={false}
        onFilterWishlistOnly={() => navigate('/')}
        onOpenBag={() => navigate('/cart')}
      />

      <main className="mx-auto max-w-[960px] space-y-6 px-4 py-8 sm:px-6">
        <CheckoutStepper currentStep={4} />

        {loading ? (
          <div className="rounded-[2rem] border border-[var(--os-sand-200)] bg-[var(--os-white)] p-12 text-center text-sm text-[var(--os-stone-600)]">
            Checking payment status...
          </div>
        ) : error || !order ? (
          <div className="rounded-[2rem] border border-[var(--os-sand-200)] bg-[var(--os-white)] p-10 text-center">
            <h1 className="font-display text-2xl font-semibold text-[var(--os-error)]">
              Order Reference Unavailable
            </h1>
            <p className="mt-2 text-xs text-[var(--os-stone-600)]">{error || 'Order not found.'}</p>
            <div className="mt-5 flex justify-center gap-3">
              <Link
                to="/account/orders"
                className="inline-flex min-h-10 items-center rounded-full bg-[var(--os-charcoal-900)] px-5 text-xs font-semibold uppercase text-[var(--os-ivory-50)]"
              >
                Return to Orders
              </Link>
              <Link
                to="/"
                className="inline-flex min-h-10 items-center rounded-full border border-[var(--os-sand-200)] px-5 text-xs font-semibold uppercase"
              >
                Continue Shopping
              </Link>
            </div>
          </div>
        ) : (
          <section className="space-y-6 rounded-[2rem] border border-[var(--os-sand-200)] bg-[var(--os-white)] p-7 shadow-[var(--shadow-card)] sm:p-9">
            <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[var(--os-sand-200)] pb-6">
              <div className="flex items-start gap-4">
                <div className="inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-[#fdf3f2] text-[var(--os-error)]">
                  <AlertCircle className="h-7 w-7" aria-hidden="true" />
                </div>
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-[0.22em] text-[var(--os-error)]">
                    Payment Not Completed
                  </p>
                  <h1 className="mt-1 font-display text-3xl font-semibold sm:text-4xl">
                    Payment {order.payment_status === 'cancelled' ? 'Cancelled' : 'Failed'}
                  </h1>
                  <p className="mt-1 text-xs text-[var(--os-stone-600)]">
                    Order Reference:{' '}
                    <strong className="text-[var(--os-charcoal-900)]">{order.order_number}</strong> • Created{' '}
                    {formatDateTime(order.placed_at)}
                  </p>
                </div>
              </div>

              <span className="rounded-full bg-[#fdf3f2] px-3.5 py-1 text-xs font-bold uppercase tracking-wider text-[var(--os-error)]">
                {order.payment_status}
              </span>
            </div>

            <div className="rounded-2xl border border-[var(--os-error)]/30 bg-[#fdf3f2] p-4 text-xs text-[var(--os-error)]">
              <p className="font-bold uppercase tracking-wider">Gateway Message</p>
              <p className="mt-1 font-medium text-[var(--os-charcoal-900)]">{displayReason}</p>
              {latestPayment?.gateway_order_id && (
                <p className="mt-2 font-mono text-[11px] text-[var(--os-stone-600)]">
                  Razorpay Order Ref: {latestPayment.gateway_order_id}
                </p>
              )}
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="rounded-2xl border border-[var(--os-sand-200)] bg-[var(--os-ivory-50)] p-4 text-xs">
                <p className="font-bold uppercase tracking-wider text-[var(--os-champagne-700)]">
                  Order Reference
                </p>
                <p className="mt-1.5 text-sm font-bold text-[var(--os-charcoal-900)]">
                  {order.order_number}
                </p>
                <p className="mt-0.5 text-[var(--os-stone-600)]">
                  Payment Method: {order.payment_method_label}
                </p>
              </div>
              <div className="rounded-2xl border border-[var(--os-sand-200)] bg-[var(--os-ivory-50)] p-4 text-xs">
                <p className="font-bold uppercase tracking-wider text-[var(--os-champagne-700)]">
                  Amount Payable
                </p>
                <p className="mt-1.5 text-lg font-bold text-[var(--os-charcoal-900)]">
                  {formatInr(order.total_amount)}
                </p>
                <p className="mt-0.5 text-[var(--os-stone-600)]">
                  No amount has been captured for this failed attempt.
                </p>
              </div>
            </div>

            <div className="flex items-start gap-2.5 rounded-2xl border border-[var(--os-sand-200)] bg-[var(--os-ivory-50)] p-3.5 text-xs text-[var(--os-stone-600)]">
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[var(--os-champagne-700)]" aria-hidden="true" />
              <span>
                Your selected garments are preserved on this order. Retry payment securely via Razorpay or review your orders anytime.
              </span>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
              <div className="flex flex-wrap gap-2.5">
                <Link
                  to="/account/orders"
                  className="inline-flex min-h-11 items-center gap-2 rounded-full border border-[var(--os-sand-200)] px-5 text-xs font-semibold uppercase tracking-wider hover:border-[var(--os-charcoal-900)]"
                >
                  <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                  Return to Orders
                </Link>
                <Link
                  to="/cart"
                  className="inline-flex min-h-11 items-center rounded-full border border-[var(--os-sand-200)] px-5 text-xs font-semibold uppercase tracking-wider hover:border-[var(--os-charcoal-900)]"
                >
                  Back to Bag
                </Link>
              </div>

              <button
                type="button"
                disabled={retrying || order.payment_status === 'paid'}
                onClick={handleRetryPayment}
                className="inline-flex min-h-12 items-center gap-2 rounded-full bg-[var(--os-charcoal-900)] px-7 text-xs font-semibold uppercase tracking-wider text-[var(--os-ivory-50)] hover:bg-[var(--os-charcoal-700)] disabled:opacity-50"
              >
                {retrying ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                    Opening Razorpay...
                  </>
                ) : (
                  <>
                    <RefreshCw className="h-4 w-4" aria-hidden="true" />
                    Retry Payment ({formatInr(order.total_amount)})
                  </>
                )}
              </button>
            </div>
          </section>
        )}
      </main>

      {sandboxPromptOpen && order && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 backdrop-blur-xs">
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Test Sandbox Payment Retry"
            className="w-full max-w-md space-y-4 rounded-[2rem] border border-[var(--os-sand-200)] bg-[var(--os-white)] p-7 shadow-2xl"
          >
            <p className="text-[11px] font-bold uppercase tracking-[0.22em] text-[var(--os-champagne-700)]">
              Razorpay Test Sandbox Mode
            </p>
            <h2 className="font-display text-2xl font-semibold">Retry Sandbox Payment</h2>
            <p className="text-xs text-[var(--os-stone-600)]">
              Order <strong>{order.order_number}</strong> • Payable:{' '}
              <strong>{formatInr(order.total_amount)}</strong>
            </p>
            <div className="flex gap-2.5 pt-2">
              <button
                type="button"
                onClick={handleSandboxSuccess}
                className="inline-flex min-h-11 flex-1 items-center justify-center gap-2 rounded-full bg-[var(--os-charcoal-900)] px-5 text-xs font-semibold uppercase tracking-wider text-[var(--os-ivory-50)]"
              >
                <CreditCard className="h-4 w-4" aria-hidden="true" />
                Authorize Test Payment
              </button>
              <button
                type="button"
                onClick={() => setSandboxPromptOpen(false)}
                className="min-h-11 rounded-full border border-[var(--os-sand-200)] px-4 text-xs font-semibold uppercase"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
