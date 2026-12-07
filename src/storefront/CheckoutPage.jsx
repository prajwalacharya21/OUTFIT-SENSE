import {
  AlertCircle,
  ArrowRight,
  Building2,
  CheckCircle2,
  CreditCard,
  Edit3,
  Home,
  Lock,
  MapPin,
  Minus,
  Plus,
  RefreshCw,
  ShieldCheck,
  Star,
  Trash2,
  Truck,
  Wallet,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { formatInr } from '../lib/format';
import { markLocalOrderSandboxPaid } from '../lib/localCheckoutBridge';
import { isSupabaseConfigured } from '../lib/supabase';
import { getDeliveryAddressErrors } from '../lib/validators';
import {
  calculateCheckoutQuote,
  createRazorpayGatewayOrder,
  deleteCustomerAddress,
  fetchCustomerAddresses,
  generateIdempotencyKey,
  getCustomerSession,
  loadRazorpayCheckoutScript,
  PAYMENT_METHOD_OPTIONS,
  placeCustomerOrder,
  recordRazorpayPaymentFailure,
  setDefaultCustomerAddress,
  saveCustomerAddress,
  signInWithGoogle,
  verifyRazorpayGatewayPayment,
} from '../services/checkoutService';
import { CheckoutStepper } from './CheckoutStepper';
import { GoogleSignInButton } from './GoogleSignInButton';
import { StorefrontNavbar } from './StorefrontNavbar';
import {
  clearBuyNowItem,
  getBuyNowItem,
  setBuyNowItem as persistBuyNowItem,
  useStorefrontState,
} from './useStorefrontState';

const EMPTY_ADDRESS = {
  id: null,
  fullName: '',
  mobile: '',
  houseNo: '',
  street: '',
  landmark: '',
  city: '',
  state: '',
  pinCode: '',
  addressType: 'home',
  isDefault: false,
};

const METHOD_ICONS = {
  upi: CreditCard,
  cod: Wallet,
  stripe: Building2,
};

export function CheckoutPage() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const isBuyNow = searchParams.get('mode') === 'buy-now';

  const {
    wishlistIds,
    bagItems,
    totalBagUnits,
    updateBagQuantity,
    clearCart,
  } = useStorefrontState();

  const [buyNowItemState, setBuyNowItemState] = useState(() => (isBuyNow ? getBuyNowItem() : null));
  const checkoutItems = useMemo(() => {
    if (isBuyNow) return buyNowItemState ? [buyNowItemState] : [];
    return bagItems;
  }, [isBuyNow, buyNowItemState, bagItems]);

  const [step, setStep] = useState(2);
  const [sessionLoading, setSessionLoading] = useState(true);
  const [customerSession, setCustomerSession] = useState({ user: null, customer: null });
  const [guestCheckout, setGuestCheckout] = useState(() => searchParams.get('guest') === '1');

  const [addresses, setAddresses] = useState([]);
  const [selectedAddressId, setSelectedAddressId] = useState('');
  const [addressFormOpen, setAddressFormOpen] = useState(false);
  const [addressDraft, setAddressDraft] = useState(EMPTY_ADDRESS);
  const [addressErrors, setAddressErrors] = useState({});
  const [addressFeedback, setAddressFeedback] = useState('');
  const [savingAddress, setSavingAddress] = useState(false);

  const [couponInput, setCouponInput] = useState(() => {
    try {
      return window.sessionStorage.getItem('os_checkout_coupon') || '';
    } catch {
      return '';
    }
  });
  const [appliedCouponCode, setAppliedCouponCode] = useState(() => {
    try {
      return window.sessionStorage.getItem('os_checkout_coupon') || '';
    } catch {
      return '';
    }
  });
  const [quote, setQuote] = useState({
    subtotal: 0,
    productDiscount: 0,
    couponDiscount: 0,
    shippingFee: 0,
    totalAmount: 0,
    appliedCoupon: null,
    codEligible: true,
    couponError: null,
  });

  const [paymentMethod, setPaymentMethod] = useState('upi');
  const [placingOrder, setPlacingOrder] = useState(false);
  const [paymentError, setPaymentError] = useState('');
  const [sandboxPromptOrder, setSandboxPromptOrder] = useState(null);
  const [googleSigningIn, setGoogleSigningIn] = useState(false);
  const submitLockRef = useRef(false);
  const pendingOnlineOrderRef = useRef(null);
  const idempotencyKeyRef = useRef(generateIdempotencyKey());

  const loadAccountAndAddresses = useCallback(async () => {
    setSessionLoading(true);
    try {
      const sess = await getCustomerSession();
      setCustomerSession(sess);
      if (sess.user || guestCheckout) {
        const list = await fetchCustomerAddresses();
        setAddresses(list);
        if (list.length > 0) {
          const def = list.find((a) => a.is_default) || list[0];
          setSelectedAddressId((prev) => (list.some((a) => a.id === prev) ? prev : def.id));
          setAddressFormOpen(false);
        } else {
          setAddressFormOpen(true);
          setAddressDraft((prev) => ({
            ...EMPTY_ADDRESS,
            fullName: sess.customer?.full_name || prev.fullName || '',
            mobile: sess.customer?.phone || prev.mobile || '',
            isDefault: true,
          }));
        }
      }
    } catch (err) {
      setAddressFeedback(err.message || 'Unable to load saved addresses.');
    } finally {
      setSessionLoading(false);
    }
  }, [guestCheckout]);

  useEffect(() => {
    loadAccountAndAddresses();
  }, [loadAccountAndAddresses]);

  const selectedAddress = useMemo(
    () => addresses.find((a) => a.id === selectedAddressId) || null,
    [addresses, selectedAddressId],
  );

  useEffect(() => {
    let active = true;
    calculateCheckoutQuote({
      items: checkoutItems,
      couponCode: appliedCouponCode,
      pinCode: selectedAddress?.pin_code || '',
    }).then((res) => {
      if (!active) return;
      setQuote(res);
      if (!res.codEligible && paymentMethod === 'cod') {
        setPaymentMethod('upi');
      }
    });
    return () => {
      active = false;
    };
  }, [checkoutItems, appliedCouponCode, selectedAddress, paymentMethod]);

  function handleBuyNowQtyChange(delta) {
    if (!buyNowItemState) return;
    const raw = Number(buyNowItemState.quantity || 1) + delta;
    if (raw < 1) return;
    const maxStock =
      buyNowItemState.stockQuantity != null && buyNowItemState.stockQuantity > 0
        ? Number(buyNowItemState.stockQuantity)
        : 99;
    const nextItem = { ...buyNowItemState, quantity: Math.min(raw, maxStock) };
    setBuyNowItemState(nextItem);
    persistBuyNowItem(nextItem);
  }

  function handleOpenEditAddress(addr) {
    setAddressDraft({
      id: addr.id,
      fullName: addr.recipient_name || '',
      mobile: addr.phone || '',
      houseNo: addr.line1 || '',
      street: addr.line2 || '',
      landmark: addr.landmark || '',
      city: addr.city || '',
      state: addr.state || '',
      pinCode: addr.pin_code || '',
      addressType: addr.address_type || 'home',
      isDefault: Boolean(addr.is_default),
    });
    setAddressErrors({});
    setAddressFeedback('');
    setAddressFormOpen(true);
  }

  async function handleSaveAddress(e) {
    e.preventDefault();
    const errs = getDeliveryAddressErrors(addressDraft);
    setAddressErrors(errs);
    if (Object.keys(errs).length > 0) {
      setAddressFeedback(Object.values(errs).join(' '));
      return;
    }

    setSavingAddress(true);
    setAddressFeedback('');
    try {
      const saved = await saveCustomerAddress(addressDraft);
      const updated = await fetchCustomerAddresses();
      setAddresses(updated);
      setSelectedAddressId(saved.id);
      setAddressFormOpen(false);
      setAddressDraft(EMPTY_ADDRESS);
      setStep(3);
    } catch (err) {
      setAddressFeedback(err.message || 'Could not save address.');
    } finally {
      setSavingAddress(false);
    }
  }

  function handleStepperSelect(targetStep) {
    if (targetStep === 2) {
      setStep(2);
      return;
    }
    if (!selectedAddressId) {
      setStep(2);
      setAddressFeedback('Please fill and click "Save & Use This Address" first (10-digit mobile number & House / Flat #) to unlock Order Summary & Payment.');
      return;
    }
    setPaymentError('');
    setStep(targetStep);
  }

  async function handleDeleteAddress(addressId) {
    try {
      await deleteCustomerAddress(addressId);
      const updated = await fetchCustomerAddresses();
      setAddresses(updated);
      if (selectedAddressId === addressId) {
        setSelectedAddressId(updated[0]?.id || '');
      }
      if (updated.length === 0) setAddressFormOpen(true);
    } catch (err) {
      setAddressFeedback(err.message || 'Could not delete address.');
    }
  }

  async function handleSetDefaultAddress(addressId) {
    try {
      await setDefaultCustomerAddress(addressId);
      const updated = await fetchCustomerAddresses();
      setAddresses(updated);
      setSelectedAddressId(addressId);
    } catch (err) {
      setAddressFeedback(err.message || 'Could not update default address.');
    }
  }

  function finalizeSuccessAndNavigate(orderId) {
    pendingOnlineOrderRef.current = null;
    try {
      window.sessionStorage.removeItem('os_checkout_coupon');
    } catch {
      // Ignore storage error
    }
    if (isBuyNow) {
      clearBuyNowItem();
    } else {
      clearCart();
    }
    navigate(`/order-confirmation/${orderId}`, { replace: true });
  }

  async function launchRazorpayForOrder(order) {
    const gatewayOrder = await createRazorpayGatewayOrder(order.id);
    const RazorpayConstructor = await loadRazorpayCheckoutScript();

    return new Promise((resolve, reject) => {
      let settled = false;
      const rzp = new RazorpayConstructor({
        key: gatewayOrder.key_id,
        amount: gatewayOrder.amount_paise,
        currency: gatewayOrder.currency || 'INR',
        name: 'OUTFIT SENSE',
        description: `Order ${order.order_number}`,
        order_id: gatewayOrder.razorpay_order_id,
        prefill: {
          name: selectedAddress?.recipient_name || customerSession.customer?.full_name || '',
          email: customerSession.user?.email || '',
          contact: selectedAddress?.phone || customerSession.customer?.phone || '',
        },
        theme: { color: '#1F1F23' },
        modal: {
          ondismiss: async () => {
            if (settled) return;
            settled = true;
            const reason =
              'Payment window was closed before completing verification. You can retry payment anytime.';
            await recordRazorpayPaymentFailure({
              orderId: order.id,
              status: 'cancelled',
              reason,
            });
            const err = new Error(reason);
            err.redirectToFailedPage = true;
            err.cancelled = true;
            reject(err);
          },
        },
        handler: async (response) => {
          if (settled) return;
          settled = true;
          try {
            await verifyRazorpayGatewayPayment({
              orderId: order.id,
              razorpayOrderId: response.razorpay_order_id,
              razorpayPaymentId: response.razorpay_payment_id,
              razorpaySignature: response.razorpay_signature,
            });
            resolve(order);
          } catch (verifyErr) {
            verifyErr.redirectToFailedPage = true;
            reject(verifyErr);
          }
        },
      });

      rzp.on('payment.failed', async (failureRes) => {
        if (settled) return;
        settled = true;
        const desc = failureRes?.error?.description || 'Payment failed at gateway.';
        await recordRazorpayPaymentFailure({
          orderId: order.id,
          status: 'failed',
          reason: desc,
          razorpayPaymentId: failureRes?.error?.metadata?.payment_id || null,
        });
        const err = new Error(desc);
        err.redirectToFailedPage = true;
        reject(err);
      });

      rzp.open();
    });
  }

  async function handleConfirmAndPay() {
    if (placingOrder || submitLockRef.current) return;
    if (!selectedAddressId) {
      setPaymentError('Please select a delivery address first.');
      setStep(2);
      return;
    }

    submitLockRef.current = true;
    setPlacingOrder(true);
    setPaymentError('');

    try {
      if (paymentMethod === 'cod') {
        const codIdempotencyKey = pendingOnlineOrderRef.current
          ? generateIdempotencyKey()
          : idempotencyKeyRef.current;

        const order = await placeCustomerOrder({
          items: checkoutItems,
          addressId: selectedAddressId,
          address: selectedAddress,
          paymentMethod: 'cod',
          couponCode: quote.appliedCoupon || '',
          idempotencyKey: codIdempotencyKey,
          clearCart: !isBuyNow,
        });
        finalizeSuccessAndNavigate(order.id);
        return;
      }

      const order =
        pendingOnlineOrderRef.current ||
        (await placeCustomerOrder({
          items: checkoutItems,
          addressId: selectedAddressId,
          address: selectedAddress,
          paymentMethod,
          couponCode: quote.appliedCoupon || '',
          idempotencyKey: idempotencyKeyRef.current,
          clearCart: !isBuyNow,
        }));

      if (!String(order.id || '').startsWith('local-ord-')) {
        pendingOnlineOrderRef.current = order;
      }
      try {
        await launchRazorpayForOrder(order);
        finalizeSuccessAndNavigate(order.id);
      } catch (gwErr) {
        if (String(order.id || '').startsWith('local-ord-')) {
          setSandboxPromptOrder(order);
          return;
        }
        if (gwErr?.redirectToFailedPage) {
          navigate(`/payment-failed/${order.id}`, {
            replace: true,
            state: {
              reason: gwErr.message,
              cancelled: Boolean(gwErr.cancelled),
            },
          });
          return;
        }
        throw gwErr;
      }
    } catch (err) {
      setPaymentError(err.message || 'Unable to complete order payment.');
    } finally {
      submitLockRef.current = false;
      setPlacingOrder(false);
    }
  }

  function handleAuthorizeSandboxPayment() {
    if (!sandboxPromptOrder) return;
    markLocalOrderSandboxPaid({
      orderId: sandboxPromptOrder.id,
      method: paymentMethod,
    });
    const completedId = sandboxPromptOrder.id;
    setSandboxPromptOrder(null);
    finalizeSuccessAndNavigate(completedId);
  }

  function handleRejectSandboxPayment() {
    setSandboxPromptOrder(null);
    setPaymentError(
      'Test Sandbox payment was declined or cancelled. You can retry payment or switch to Cash on Delivery.',
    );
  }

  const loginRedirectUrl = `/account/login?redirect=${encodeURIComponent(
    `/checkout${isBuyNow ? '?mode=buy-now' : ''}`,
  )}`;

  async function handleCheckoutGoogleSignIn() {
    if (googleSigningIn) return;
    setGoogleSigningIn(true);
    setAddressFeedback('');
    try {
      await signInWithGoogle(`/checkout${isBuyNow ? '?mode=buy-now' : ''}`);
    } catch (err) {
      setAddressFeedback(err.message || 'Unable to start Google Sign-In.');
      setGoogleSigningIn(false);
    }
  }

  const totalUnitsInCheckout = checkoutItems.reduce((sum, i) => sum + Number(i.quantity || 1), 0);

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

      <main className="mx-auto max-w-[1380px] space-y-6 px-4 py-8 sm:px-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-[var(--os-champagne-700)]">
              OUTFIT SENSE • Secure Checkout
            </p>
            <h1 className="mt-1 font-display text-3xl font-semibold sm:text-4xl">
              {isBuyNow ? 'Express Buy Now Checkout' : 'Checkout'}
            </h1>
          </div>
          {!isBuyNow && (
            <Link to="/cart" className="text-xs font-semibold underline">
              ← Back to Shopping Cart
            </Link>
          )}
        </div>

        <CheckoutStepper currentStep={step} onStepSelect={handleStepperSelect} />

        {isBuyNow && checkoutItems.length > 0 && (
          <div className="rounded-2xl border border-[var(--os-champagne-500)] bg-[var(--os-beige-100)] px-4 py-3 text-xs font-semibold text-[var(--os-charcoal-900)]">
            Direct Buy Now Checkout — Purchasing this selected garment only. Your existing shopping cart remains untouched.
          </div>
        )}

        {checkoutItems.length === 0 ? (
          <section className="rounded-[2rem] border border-[var(--os-sand-200)] bg-[var(--os-white)] p-12 text-center shadow-[var(--shadow-card)]">
            <h2 className="font-display text-2xl font-semibold">No items selected for checkout</h2>
            <p className="mt-2 text-xs text-[var(--os-stone-600)]">
              {isBuyNow
                ? 'Your Buy Now selection expired. Pick a garment from the product page to continue.'
                : 'Your shopping bag is currently empty.'}
            </p>
            <Link
              to="/"
              className="mt-6 inline-flex min-h-11 items-center rounded-full bg-[var(--os-charcoal-900)] px-6 text-xs font-semibold uppercase tracking-wider text-[var(--os-ivory-50)]"
            >
              Browse OUTFIT SENSE Collection
            </Link>
          </section>
        ) : sessionLoading ? (
          <div className="rounded-[2rem] border border-[var(--os-sand-200)] bg-[var(--os-white)] p-12 text-center text-sm text-[var(--os-stone-600)]">
            Verifying customer account & saved addresses...
          </div>
        ) : !customerSession.user && !guestCheckout ? (
          <section className="mx-auto max-w-xl rounded-[2rem] border border-[var(--os-sand-200)] bg-[var(--os-white)] p-8 text-center shadow-[var(--shadow-card)]">
            <Lock className="mx-auto h-10 w-10 text-[var(--os-champagne-700)]" aria-hidden="true" />
            <h2 className="mt-3 font-display text-2xl font-semibold">Sign in or Create Account to Place Order</h2>
            <p className="mt-2 text-xs text-[var(--os-stone-600)]">
              Sign in so we can save your delivery address, track your order timeline, and email order updates. Your {totalUnitsInCheckout}{' '}
              {totalUnitsInCheckout === 1 ? 'item' : 'items'} stay preserved automatically.
            </p>
            {!isSupabaseConfigured && (
              <p className="mt-3 rounded-xl bg-[var(--os-beige-100)] p-3 text-xs text-[var(--os-stone-600)]">
                Supabase credentials are not configured in <code>.env.local</code> yet.
              </p>
            )}
            {addressFeedback && (
              <div
                role="alert"
                className="mt-4 rounded-xl border border-[var(--os-error)] bg-[#fdf3f2] px-3.5 py-2.5 text-xs font-semibold text-[var(--os-error)]"
              >
                {addressFeedback}
              </div>
            )}
            <div className="mt-6 flex flex-wrap justify-center gap-3">
              <GoogleSignInButton
                onClick={handleCheckoutGoogleSignIn}
                disabled={!isSupabaseConfigured}
                loading={googleSigningIn}
              />
              <Link
                to={loginRedirectUrl}
                className="inline-flex min-h-11 items-center rounded-full bg-[var(--os-charcoal-900)] px-6 text-xs font-semibold uppercase tracking-wider text-[var(--os-ivory-50)] hover:bg-[var(--os-charcoal-700)]"
              >
                Sign In to Continue
              </Link>
              <Link
                to={`${loginRedirectUrl}&tab=register`}
                className="inline-flex min-h-11 items-center rounded-full border border-[var(--os-charcoal-900)] px-6 text-xs font-semibold uppercase tracking-wider hover:bg-[var(--os-beige-100)]"
              >
                New Customer? Register
              </Link>
              <button
                type="button"
                onClick={() => setGuestCheckout(true)}
                className="inline-flex min-h-11 items-center rounded-full border border-[var(--os-sand-200)] bg-[var(--os-ivory-50)] px-6 text-xs font-semibold uppercase tracking-wider text-[var(--os-charcoal-900)] hover:border-[var(--os-charcoal-900)]"
              >
                Continue as Guest →
              </button>
            </div>
          </section>
        ) : (
          <div className="grid gap-6 lg:grid-cols-12">
            {/* Main Step Content */}
            <div className="space-y-6 lg:col-span-8">
              {/* STEP 2: DELIVERY ADDRESS */}
              {step === 2 && (
                <section className="rounded-[2rem] border border-[var(--os-sand-200)] bg-[var(--os-white)] p-6 shadow-[var(--shadow-card)] sm:p-7">
                  <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--os-sand-200)] pb-4">
                    <div className="flex items-center gap-2">
                      <MapPin className="h-5 w-5 text-[var(--os-champagne-700)]" aria-hidden="true" />
                      <h2 className="font-display text-2xl font-semibold">Select Delivery Address</h2>
                    </div>
                    {!addressFormOpen && (
                      <button
                        type="button"
                        onClick={() => {
                          setAddressDraft({
                            ...EMPTY_ADDRESS,
                            fullName: customerSession.customer?.full_name || '',
                            mobile: customerSession.customer?.phone || '',
                          });
                          setAddressErrors({});
                          setAddressFormOpen(true);
                        }}
                        className="inline-flex min-h-9 items-center rounded-full border border-[var(--os-charcoal-900)] px-4 text-xs font-semibold uppercase tracking-wider hover:bg-[var(--os-beige-100)]"
                      >
                        + Add New Address
                      </button>
                    )}
                  </div>

                  {addressFeedback && (
                    <div role="alert" className="mt-4 rounded-xl border border-[var(--os-error)] bg-[#fdf3f2] px-4 py-2.5 text-xs font-semibold text-[var(--os-error)]">
                      {addressFeedback}
                    </div>
                  )}

                  {addresses.length > 0 && !addressFormOpen && (
                    <div className="mt-5 space-y-3">
                      {addresses.map((addr) => {
                        const isSelected = addr.id === selectedAddressId;
                        return (
                          <div
                            key={addr.id}
                            className={`rounded-2xl border p-4 transition-all ${
                              isSelected
                                ? 'border-[var(--os-charcoal-900)] bg-[var(--os-ivory-50)] ring-1 ring-[var(--os-charcoal-900)]'
                                : 'border-[var(--os-sand-200)] bg-[var(--os-white)]'
                            }`}
                          >
                            <div className="flex flex-wrap items-start justify-between gap-3">
                              <label className="flex flex-1 cursor-pointer items-start gap-3">
                                <input
                                  type="radio"
                                  name="delivery-address"
                                  checked={isSelected}
                                  onChange={() => setSelectedAddressId(addr.id)}
                                  className="mt-1 h-4 w-4 accent-[var(--os-charcoal-900)]"
                                />
                                <div className="space-y-1 text-sm">
                                  <div className="flex flex-wrap items-center gap-2">
                                    <span className="font-bold">{addr.recipient_name}</span>
                                    <span className="inline-flex items-center gap-1 rounded-full border border-[var(--os-sand-200)] bg-[var(--os-white)] px-2 py-0.5 text-[10px] font-bold uppercase">
                                      {addr.address_type === 'work' ? (
                                        <Building2 className="h-3 w-3" aria-hidden="true" />
                                      ) : (
                                        <Home className="h-3 w-3" aria-hidden="true" />
                                      )}
                                      {addr.address_type || 'Home'}
                                    </span>
                                    {addr.is_default && (
                                      <span className="inline-flex items-center gap-1 rounded-full bg-[var(--os-champagne-500)] px-2 py-0.5 text-[10px] font-bold uppercase text-[var(--os-charcoal-900)]">
                                        <Star className="h-2.5 w-2.5 fill-current" aria-hidden="true" />
                                        Default
                                      </span>
                                    )}
                                  </div>
                                  <p className="text-xs text-[var(--os-stone-600)]">
                                    {addr.line1}
                                    {addr.line2 ? `, ${addr.line2}` : ''}
                                    {addr.landmark ? ` (Landmark: ${addr.landmark})` : ''}
                                  </p>
                                  <p className="text-xs text-[var(--os-stone-600)]">
                                    {addr.city}, {addr.state} – <strong>{addr.pin_code}</strong> • Mobile: <strong>{addr.phone}</strong>
                                  </p>
                                </div>
                              </label>

                              <div className="flex items-center gap-2 text-xs font-semibold">
                                {!addr.is_default && (
                                  <button
                                    type="button"
                                    onClick={() => handleSetDefaultAddress(addr.id)}
                                    className="text-[var(--os-champagne-700)] underline"
                                  >
                                    Set Default
                                  </button>
                                )}
                                <button
                                  type="button"
                                  aria-label={`Edit address for ${addr.recipient_name}`}
                                  onClick={() => handleOpenEditAddress(addr)}
                                  className="inline-flex items-center gap-1 rounded-full border border-[var(--os-sand-200)] px-2.5 py-1 hover:border-[var(--os-charcoal-900)]"
                                >
                                  <Edit3 className="h-3 w-3" aria-hidden="true" />
                                  Edit
                                </button>
                                <button
                                  type="button"
                                  aria-label={`Delete address for ${addr.recipient_name}`}
                                  onClick={() => handleDeleteAddress(addr.id)}
                                  className="inline-flex items-center rounded-full border border-[var(--os-sand-200)] p-1.5 text-[var(--os-stone-600)] hover:text-[var(--os-error)]"
                                >
                                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                                </button>
                              </div>
                            </div>
                          </div>
                        );
                      })}

                      <div className="pt-3">
                        <button
                          type="button"
                          disabled={!selectedAddressId}
                          onClick={() => setStep(3)}
                          className="inline-flex min-h-12 items-center gap-2 rounded-full bg-[var(--os-charcoal-900)] px-7 text-xs font-semibold uppercase tracking-wider text-[var(--os-ivory-50)] hover:bg-[var(--os-charcoal-700)] disabled:opacity-50"
                        >
                          Deliver Here & Review Summary
                          <ArrowRight className="h-4 w-4" aria-hidden="true" />
                        </button>
                      </div>
                    </div>
                  )}

                  {addressFormOpen && (
                    <form onSubmit={handleSaveAddress} className="mt-5 space-y-4">
                      <h3 className="font-display text-xl font-semibold">
                        {addressDraft.id ? 'Edit Delivery Address' : 'Add New Delivery Address'}
                      </h3>
                      <div className="grid gap-4 sm:grid-cols-2">
                        <div>
                          <label htmlFor="addr-full-name" className="block text-xs font-semibold uppercase">Full Name *</label>
                          <input
                            id="addr-full-name"
                            type="text"
                            value={addressDraft.fullName}
                            onChange={(e) => setAddressDraft((d) => ({ ...d, fullName: e.target.value }))}
                            className="mt-1 min-h-10 w-full rounded-xl border border-[var(--os-sand-200)] bg-[var(--os-ivory-50)] px-3 text-sm"
                          />
                          {addressErrors.fullName && <p className="mt-1 text-xs text-[var(--os-error)]">{addressErrors.fullName}</p>}
                        </div>
                        <div>
                          <label htmlFor="addr-mobile" className="block text-xs font-semibold uppercase">Mobile Number *</label>
                          <input
                            id="addr-mobile"
                            type="tel"
                            value={addressDraft.mobile}
                            onChange={(e) => setAddressDraft((d) => ({ ...d, mobile: e.target.value }))}
                            placeholder="10-digit Indian mobile"
                            className="mt-1 min-h-10 w-full rounded-xl border border-[var(--os-sand-200)] bg-[var(--os-ivory-50)] px-3 text-sm"
                          />
                          {addressErrors.mobile && <p className="mt-1 text-xs text-[var(--os-error)]">{addressErrors.mobile}</p>}
                        </div>
                        <div>
                          <label htmlFor="addr-house" className="block text-xs font-semibold uppercase">House / Flat Number *</label>
                          <input
                            id="addr-house"
                            type="text"
                            value={addressDraft.houseNo}
                            onChange={(e) => setAddressDraft((d) => ({ ...d, houseNo: e.target.value }))}
                            placeholder="Flat 402, Sea Breeze"
                            className="mt-1 min-h-10 w-full rounded-xl border border-[var(--os-sand-200)] bg-[var(--os-ivory-50)] px-3 text-sm"
                          />
                          {addressErrors.houseNo && <p className="mt-1 text-xs text-[var(--os-error)]">{addressErrors.houseNo}</p>}
                        </div>
                        <div>
                          <label htmlFor="addr-street" className="block text-xs font-semibold uppercase">Street / Area *</label>
                          <input
                            id="addr-street"
                            type="text"
                            value={addressDraft.street}
                            onChange={(e) => setAddressDraft((d) => ({ ...d, street: e.target.value }))}
                            placeholder="Car Street, Brahmagiri"
                            className="mt-1 min-h-10 w-full rounded-xl border border-[var(--os-sand-200)] bg-[var(--os-ivory-50)] px-3 text-sm"
                          />
                          {addressErrors.street && <p className="mt-1 text-xs text-[var(--os-error)]">{addressErrors.street}</p>}
                        </div>
                        <div>
                          <label htmlFor="addr-landmark" className="block text-xs font-semibold uppercase">Landmark (Optional)</label>
                          <input
                            id="addr-landmark"
                            type="text"
                            value={addressDraft.landmark}
                            onChange={(e) => setAddressDraft((d) => ({ ...d, landmark: e.target.value }))}
                            placeholder="Near Temple Square"
                            className="mt-1 min-h-10 w-full rounded-xl border border-[var(--os-sand-200)] bg-[var(--os-ivory-50)] px-3 text-sm"
                          />
                        </div>
                        <div>
                          <label htmlFor="addr-pincode" className="block text-xs font-semibold uppercase">PIN Code *</label>
                          <input
                            id="addr-pincode"
                            type="text"
                            maxLength={6}
                            value={addressDraft.pinCode}
                            onChange={(e) => setAddressDraft((d) => ({ ...d, pinCode: e.target.value }))}
                            placeholder="576101"
                            className="mt-1 min-h-10 w-full rounded-xl border border-[var(--os-sand-200)] bg-[var(--os-ivory-50)] px-3 text-sm"
                          />
                          {addressErrors.pinCode && <p className="mt-1 text-xs text-[var(--os-error)]">{addressErrors.pinCode}</p>}
                        </div>
                        <div>
                          <label htmlFor="addr-city" className="block text-xs font-semibold uppercase">City *</label>
                          <input
                            id="addr-city"
                            type="text"
                            value={addressDraft.city}
                            onChange={(e) => setAddressDraft((d) => ({ ...d, city: e.target.value }))}
                            placeholder="Udupi"
                            className="mt-1 min-h-10 w-full rounded-xl border border-[var(--os-sand-200)] bg-[var(--os-ivory-50)] px-3 text-sm"
                          />
                          {addressErrors.city && <p className="mt-1 text-xs text-[var(--os-error)]">{addressErrors.city}</p>}
                        </div>
                        <div>
                          <label htmlFor="addr-state" className="block text-xs font-semibold uppercase">State *</label>
                          <input
                            id="addr-state"
                            type="text"
                            value={addressDraft.state}
                            onChange={(e) => setAddressDraft((d) => ({ ...d, state: e.target.value }))}
                            placeholder="Karnataka"
                            className="mt-1 min-h-10 w-full rounded-xl border border-[var(--os-sand-200)] bg-[var(--os-ivory-50)] px-3 text-sm"
                          />
                          {addressErrors.state && <p className="mt-1 text-xs text-[var(--os-error)]">{addressErrors.state}</p>}
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-4 border-t border-[var(--os-sand-200)] pt-4">
                        <div className="flex items-center gap-3 text-xs font-semibold">
                          <span>Address Type:</span>
                          {['home', 'work'].map((t) => (
                            <button
                              key={t}
                              type="button"
                              onClick={() => setAddressDraft((d) => ({ ...d, addressType: t }))}
                              className={`rounded-full px-3.5 py-1.5 uppercase ${
                                addressDraft.addressType === t
                                  ? 'bg-[var(--os-charcoal-900)] text-[var(--os-ivory-50)]'
                                  : 'border border-[var(--os-sand-200)]'
                              }`}
                            >
                              {t}
                            </button>
                          ))}
                        </div>

                        <label className="inline-flex items-center gap-2 text-xs font-semibold">
                          <input
                            type="checkbox"
                            checked={addressDraft.isDefault}
                            onChange={(e) => setAddressDraft((d) => ({ ...d, isDefault: e.target.checked }))}
                            className="h-4 w-4 accent-[var(--os-charcoal-900)]"
                          />
                          Make default address
                        </label>
                      </div>

                      <div className="flex flex-wrap gap-3 pt-2">
                        <button
                          type="submit"
                          disabled={savingAddress}
                          className="inline-flex min-h-11 items-center rounded-full bg-[var(--os-charcoal-900)] px-6 text-xs font-semibold uppercase tracking-wider text-[var(--os-ivory-50)] hover:bg-[var(--os-charcoal-700)] disabled:opacity-50"
                        >
                          {savingAddress ? 'Saving Address...' : 'Save & Use This Address'}
                        </button>
                        {addresses.length > 0 && (
                          <button
                            type="button"
                            onClick={() => setAddressFormOpen(false)}
                            className="inline-flex min-h-11 items-center rounded-full border border-[var(--os-sand-200)] px-5 text-xs font-semibold uppercase tracking-wider"
                          >
                            Cancel
                          </button>
                        )}
                      </div>
                    </form>
                  )}
                </section>
              )}

              {/* STEP 3: ORDER SUMMARY */}
              {step === 3 && (
                <section className="space-y-5 rounded-[2rem] border border-[var(--os-sand-200)] bg-[var(--os-white)] p-6 shadow-[var(--shadow-card)] sm:p-7">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--os-sand-200)] pb-4">
                    <h2 className="font-display text-2xl font-semibold">Order Summary</h2>
                    {!isBuyNow && (
                      <Link to="/cart" className="text-xs font-semibold underline">
                        Edit Cart
                      </Link>
                    )}
                  </div>

                  {selectedAddress && (
                    <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[var(--os-sand-200)] bg-[var(--os-ivory-50)] p-4 text-xs">
                      <div>
                        <p className="font-bold uppercase tracking-wider text-[var(--os-champagne-700)]">
                          Delivering To ({selectedAddress.address_type || 'Home'})
                        </p>
                        <p className="mt-1 text-sm font-semibold">
                          {selectedAddress.recipient_name} • {selectedAddress.phone}
                        </p>
                        <p className="text-[var(--os-stone-600)]">
                          {selectedAddress.line1}, {selectedAddress.line2}, {selectedAddress.city}, {selectedAddress.state} –{' '}
                          {selectedAddress.pin_code}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setStep(2)}
                        className="rounded-full border border-[var(--os-charcoal-900)] px-3.5 py-1.5 text-xs font-semibold uppercase"
                      >
                        Change
                      </button>
                    </div>
                  )}

                  <ul className="divide-y divide-[var(--os-sand-200)]">
                    {checkoutItems.map((item) => {
                      const sell = Number(item.unitPrice || 0);
                      const mrp = Math.max(sell, Number(item.mrp || sell));
                      return (
                        <li
                          key={`${item.productId}-${item.sizeCode}-${item.colourName || ''}`}
                          className="flex flex-wrap items-center gap-4 py-4"
                        >
                          {item.imageUrl && (
                            <img
                              src={item.imageUrl}
                              alt={item.title}
                              className="h-24 w-20 shrink-0 rounded-xl border border-[var(--os-sand-200)] object-cover object-top"
                            />
                          )}
                          <div className="min-w-0 flex-1">
                            <p className="font-display text-lg font-semibold">{item.title}</p>
                            <p className="text-xs text-[var(--os-stone-600)]">
                              Size: <strong>{item.sizeCode}</strong>
                              {item.colourName ? ` • Colour: ${item.colourName}` : ''}
                            </p>
                            <div className="mt-2 inline-flex items-center rounded-full border border-[var(--os-sand-200)] bg-[var(--os-ivory-50)]">
                              <button
                                type="button"
                                aria-label="Decrease quantity"
                                onClick={() =>
                                  isBuyNow
                                    ? handleBuyNowQtyChange(-1)
                                    : updateBagQuantity(item.productId, item.sizeCode, -1, item.colourName)
                                }
                                className="inline-flex h-7 w-7 items-center justify-center"
                              >
                                <Minus className="h-3 w-3" aria-hidden="true" />
                              </button>
                              <span className="px-2.5 text-xs font-bold">{item.quantity}</span>
                              <button
                                type="button"
                                aria-label="Increase quantity"
                                onClick={() =>
                                  isBuyNow
                                    ? handleBuyNowQtyChange(1)
                                    : updateBagQuantity(item.productId, item.sizeCode, 1, item.colourName)
                                }
                                className="inline-flex h-7 w-7 items-center justify-center"
                              >
                                <Plus className="h-3 w-3" aria-hidden="true" />
                              </button>
                            </div>
                          </div>
                          <div className="text-right">
                            <p className="text-base font-bold">{formatInr(sell * Number(item.quantity || 1))}</p>
                            {mrp > sell && (
                              <p className="text-xs text-[var(--os-stone-600)] line-through">
                                {formatInr(mrp * Number(item.quantity || 1))}
                              </p>
                            )}
                          </div>
                        </li>
                      );
                    })}
                  </ul>

                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      setAppliedCouponCode(couponInput.trim().toUpperCase());
                    }}
                    className="flex flex-wrap items-center gap-2 border-t border-[var(--os-sand-200)] pt-4"
                  >
                    <input
                      type="text"
                      aria-label="Promo coupon code"
                      value={couponInput}
                      onChange={(e) => setCouponInput(e.target.value.toUpperCase())}
                      placeholder="Have a coupon code?"
                      className="min-h-10 flex-1 rounded-xl border border-[var(--os-sand-200)] bg-[var(--os-ivory-50)] px-3 text-xs font-semibold uppercase"
                    />
                    <button
                      type="submit"
                      className="min-h-10 rounded-xl border border-[var(--os-charcoal-900)] px-4 text-xs font-semibold uppercase hover:bg-[var(--os-beige-100)]"
                    >
                      Apply Coupon
                    </button>
                    {quote.appliedCoupon && (
                      <span className="text-xs font-semibold text-[var(--os-success)]">
                        {quote.appliedCoupon} (−{formatInr(quote.couponDiscount)})
                      </span>
                    )}
                    {quote.couponError && (
                      <span className="w-full text-xs font-semibold text-[var(--os-error)]">
                        {quote.couponError}
                      </span>
                    )}
                  </form>

                  <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                    <button
                      type="button"
                      onClick={() => setStep(2)}
                      className="inline-flex min-h-11 items-center rounded-full border border-[var(--os-sand-200)] px-5 text-xs font-semibold uppercase tracking-wider"
                    >
                      ← Back to Address
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setPaymentError('');
                        setStep(4);
                      }}
                      className="inline-flex min-h-12 items-center gap-2 rounded-full bg-[var(--os-charcoal-900)] px-7 text-xs font-semibold uppercase tracking-wider text-[var(--os-ivory-50)] hover:bg-[var(--os-charcoal-700)]"
                    >
                      Continue to Payment
                      <ArrowRight className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>
                </section>
              )}

              {/* STEP 4: PAYMENT METHODS */}
              {step === 4 && (
                <section className="space-y-5 rounded-[2rem] border border-[var(--os-sand-200)] bg-[var(--os-white)] p-6 shadow-[var(--shadow-card)] sm:p-7">
                  <div className="border-b border-[var(--os-sand-200)] pb-4">
                    <h2 className="font-display text-2xl font-semibold">Payment Selection</h2>
                    <p className="mt-1 text-xs text-[var(--os-stone-600)]">
                      Choose your preferred payment method to complete your order.
                    </p>
                  </div>

                  <div className="space-y-3" role="radiogroup" aria-label="Payment Method">
                    {PAYMENT_METHOD_OPTIONS.map((opt) => {
                      const Icon = METHOD_ICONS[opt.id] || CreditCard;
                      const codBlocked = opt.id === 'cod' && !quote.codEligible;
                      const isOptionDisabled = Boolean(opt.disabled || codBlocked);
                      const selected = paymentMethod === opt.id && !isOptionDisabled;

                      return (
                        <label
                          key={opt.id}
                          className={`flex items-center gap-3.5 rounded-2xl border p-4 transition-all ${
                            isOptionDisabled
                              ? 'cursor-not-allowed border-[var(--os-sand-200)] bg-[var(--os-beige-100)]/45 opacity-60'
                              : selected
                                ? 'cursor-pointer border-[var(--os-charcoal-900)] bg-[var(--os-ivory-50)] ring-1 ring-[var(--os-charcoal-900)]'
                                : 'cursor-pointer border-[var(--os-sand-200)] hover:border-[var(--os-champagne-500)]'
                          }`}
                        >
                          <input
                            type="radio"
                            name="payment-method"
                            value={opt.id}
                            disabled={isOptionDisabled || placingOrder}
                            checked={selected}
                            onChange={() => {
                              if (isOptionDisabled) return;
                              setPaymentMethod(opt.id);
                              setPaymentError('');
                            }}
                            className="h-4 w-4 shrink-0 accent-[var(--os-charcoal-900)]"
                          />
                          <Icon className="h-5 w-5 shrink-0 text-[var(--os-champagne-700)]" aria-hidden="true" />
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <span className="text-sm font-bold">{opt.label}</span>
                              {opt.id === 'upi' && (
                                <span className="rounded-full bg-[var(--os-charcoal-900)] px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-[var(--os-ivory-50)]">
                                  {opt.badge}
                                </span>
                              )}
                              {opt.id === 'cod' && (
                                <span
                                  className={`rounded-full px-3 py-1 text-[10px] font-bold uppercase tracking-wider ${
                                    codBlocked
                                      ? 'bg-[#fdf3f2] text-[var(--os-error)]'
                                      : 'border border-[var(--os-sand-200)] bg-[var(--os-ivory-50)] text-[var(--os-stone-600)]'
                                  }`}
                                >
                                  {codBlocked ? 'Not Eligible (>₹25,000 or PIN)' : opt.badge}
                                </span>
                              )}
                              {opt.id === 'stripe' && (
                                <span className="rounded-full border border-[var(--os-sand-200)] bg-[var(--os-ivory-50)] px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-[var(--os-stone-600)]">
                                  {opt.badge}
                                </span>
                              )}
                            </div>
                            <p className="mt-0.5 text-xs text-[var(--os-stone-600)]">{opt.description}</p>
                          </div>
                        </label>
                      );
                    })}
                  </div>

                  <div className="flex items-start gap-2.5 rounded-2xl border border-[var(--os-sand-200)] bg-[var(--os-ivory-50)] p-3.5 text-xs text-[var(--os-stone-600)]">
                    <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[var(--os-champagne-700)]" aria-hidden="true" />
                    <span>
                      We never store card numbers, CVVs, or UPI PINs. Online transactions verify server-side via HMAC-SHA256 before stock deduction.
                    </span>
                  </div>

                  {paymentError && (
                    <div role="alert" className="space-y-3 rounded-2xl border border-[var(--os-error)] bg-[#fdf3f2] p-4 text-xs text-[var(--os-error)]">
                      <div className="flex items-start gap-2 font-semibold">
                        <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                        <span>{paymentError}</span>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          onClick={handleConfirmAndPay}
                          className="inline-flex items-center gap-1.5 rounded-full bg-[var(--os-charcoal-900)] px-4 py-1.5 text-[11px] font-semibold uppercase text-[var(--os-ivory-50)]"
                        >
                          <RefreshCw className="h-3 w-3" aria-hidden="true" />
                          Retry Payment
                        </button>
                        {quote.codEligible && paymentMethod !== 'cod' && (
                          <button
                            type="button"
                            onClick={() => {
                              setPaymentMethod('cod');
                              setPaymentError('');
                            }}
                            className="inline-flex items-center rounded-full border border-[var(--os-charcoal-900)] bg-[var(--os-white)] px-4 py-1.5 text-[11px] font-semibold uppercase text-[var(--os-charcoal-900)]"
                          >
                            Switch to Cash on Delivery
                          </button>
                        )}
                      </div>
                    </div>
                  )}

                  <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                    <button
                      type="button"
                      disabled={placingOrder}
                      onClick={() => setStep(3)}
                      className="inline-flex min-h-11 items-center rounded-full border border-[var(--os-sand-200)] px-5 text-xs font-semibold uppercase tracking-wider disabled:opacity-50"
                    >
                      ← Back to Summary
                    </button>
                    <button
                      type="button"
                      disabled={placingOrder}
                      onClick={handleConfirmAndPay}
                      className="inline-flex min-h-12 items-center gap-2 rounded-full bg-[var(--os-charcoal-900)] px-8 text-xs font-semibold uppercase tracking-wider text-[var(--os-ivory-50)] hover:bg-[var(--os-charcoal-700)] disabled:opacity-50"
                    >
                      <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                      {placingOrder
                        ? 'Processing Payment...'
                        : paymentMethod === 'cod'
                          ? `Place COD Order (${formatInr(quote.totalAmount)})`
                          : `Pay Now (${formatInr(quote.totalAmount)})`}
                    </button>
                  </div>
                </section>
              )}
            </div>

            {/* Right Sidebar: Live Price Details */}
            <aside className="lg:col-span-4">
              <div className="sticky top-24 rounded-[1.5rem] border border-[var(--os-sand-200)] bg-[var(--os-white)] p-5 shadow-[var(--shadow-card)]">
                <h2 className="border-b border-[var(--os-sand-200)] pb-3 font-display text-2xl font-semibold">
                  Price Summary
                </h2>
                <dl className="mt-4 space-y-2.5 text-sm">
                  <div className="flex justify-between">
                    <dt className="text-[var(--os-stone-600)]">
                      MRP ({totalUnitsInCheckout} {totalUnitsInCheckout === 1 ? 'item' : 'items'})
                    </dt>
                    <dd className="font-semibold">{formatInr(quote.subtotal)}</dd>
                  </div>
                  <div className="flex justify-between text-[var(--os-success)]">
                    <dt>Product Discount</dt>
                    <dd className="font-semibold">−{formatInr(quote.productDiscount)}</dd>
                  </div>
                  {quote.couponDiscount > 0 && (
                    <div className="flex justify-between text-[var(--os-success)]">
                      <dt>Coupon ({quote.appliedCoupon})</dt>
                      <dd className="font-semibold">−{formatInr(quote.couponDiscount)}</dd>
                    </div>
                  )}
                  <div className="flex justify-between">
                    <dt className="flex items-center gap-1 text-[var(--os-stone-600)]">
                      <Truck className="h-3.5 w-3.5" aria-hidden="true" />
                      Delivery
                    </dt>
                    <dd className="font-semibold">
                      {quote.shippingFee === 0 ? (
                        <span className="text-[var(--os-success)]">FREE</span>
                      ) : (
                        formatInr(quote.shippingFee)
                      )}
                    </dd>
                  </div>
                  <div className="flex justify-between border-t border-[var(--os-sand-200)] pt-3 text-base font-bold">
                    <dt>Total Payable</dt>
                    <dd>{formatInr(quote.totalAmount)}</dd>
                  </div>
                </dl>
              </div>
            </aside>
          </div>
        )}
      </main>

      {sandboxPromptOrder && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 backdrop-blur-xs">
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Test Sandbox Payment Confirmation"
            className="w-full max-w-md space-y-4 rounded-[2rem] border border-[var(--os-sand-200)] bg-[var(--os-white)] p-7 shadow-2xl"
          >
            <p className="text-[11px] font-bold uppercase tracking-[0.22em] text-[var(--os-champagne-700)]">
              Razorpay Test Sandbox Mode
            </p>
            <h2 className="font-display text-2xl font-semibold">
              Authorize {PAYMENT_METHOD_OPTIONS.find((m) => m.id === paymentMethod)?.label || 'Online'} Payment
            </h2>
            <p className="text-xs text-[var(--os-stone-600)]">
              Order <strong>{sandboxPromptOrder.order_number}</strong> • Payable:{' '}
              <strong>{formatInr(quote.totalAmount)}</strong>. No card numbers, CVVs, or UPI PINs are stored.
            </p>
            <div className="rounded-xl border border-[var(--os-champagne-500)]/50 bg-[var(--os-ivory-50)] px-3.5 py-2.5 text-[11px] text-[var(--os-stone-600)]">
              {!customerSession.user ? (
                <>
                  <strong>Why offline Sandbox opened:</strong> You are checking out as a{' '}
                  <strong>Guest</strong>. Sign in to your customer account to launch the official
                  Razorpay Test popup and record transactions in your Razorpay Dashboard.
                </>
              ) : (
                <>
                  <strong>Why offline Sandbox opened:</strong> This checkout used an offline preview
                  item or local address (`local-ord`). Refresh the storefront after publishing
                  products and select a saved account address for live Razorpay.
                  {sandboxPromptOrder._fallbackReason && (
                    <span className="mt-1 block font-mono text-[10px] text-[var(--os-charcoal-900)]">
                      Detail: {sandboxPromptOrder._fallbackReason}
                    </span>
                  )}
                </>
              )}
            </div>
            <div className="flex flex-wrap gap-2.5 pt-2">
              {!customerSession.user && (
                <Link
                  to={loginRedirectUrl}
                  className="inline-flex min-h-11 items-center justify-center rounded-full border border-[var(--os-charcoal-900)] px-4 text-xs font-semibold uppercase tracking-wider text-[var(--os-charcoal-900)] hover:bg-[var(--os-beige-100)]"
                >
                  Sign In for Live Razorpay
                </Link>
              )}
              <button
                type="button"
                onClick={handleAuthorizeSandboxPayment}
                className="min-h-11 flex-1 rounded-full bg-[var(--os-charcoal-900)] px-5 text-xs font-semibold uppercase tracking-wider text-[var(--os-ivory-50)] hover:bg-[var(--os-charcoal-700)]"
              >
                Authorize Test Payment
              </button>
              <button
                type="button"
                onClick={handleRejectSandboxPayment}
                className="min-h-11 rounded-full border border-[var(--os-error)] px-4 text-xs font-semibold uppercase text-[var(--os-error)]"
              >
                Simulate Failure
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
