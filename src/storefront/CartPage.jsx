import {
  ArrowRight,
  Bookmark,
  Check,
  Minus,
  Plus,
  ShieldCheck,
  ShoppingBag,
  Tag,
  Trash2,
  Truck,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { formatInr } from '../lib/format';
import { calculateCheckoutQuote, fetchActiveCoupons } from '../services/checkoutService';
import { CheckoutStepper } from './CheckoutStepper';
import { StorefrontNavbar } from './StorefrontNavbar';
import { useStorefrontState } from './useStorefrontState';

const COUPON_STORAGE_KEY = 'os_checkout_coupon';

function readStoredCoupon() {
  try {
    return window.sessionStorage.getItem(COUPON_STORAGE_KEY) || '';
  } catch {
    return '';
  }
}

function writeStoredCoupon(code) {
  try {
    if (code) window.sessionStorage.setItem(COUPON_STORAGE_KEY, code);
    else window.sessionStorage.removeItem(COUPON_STORAGE_KEY);
  } catch {
    // Ignore storage errors
  }
}

export function CartPage() {
  const navigate = useNavigate();
  const {
    wishlistIds,
    bagItems,
    savedForLaterItems,
    totalBagUnits,
    updateBagQuantity,
    removeBagItem,
    saveForLater,
    moveToCart,
    removeSavedForLaterItem,
  } = useStorefrontState();

  const [couponInput, setCouponInput] = useState(() => readStoredCoupon());
  const [appliedCode, setAppliedCode] = useState(() => readStoredCoupon());
  const [activeCoupons, setActiveCoupons] = useState([]);
  const [quote, setQuote] = useState({
    subtotal: 0,
    productDiscount: 0,
    couponDiscount: 0,
    shippingFee: 0,
    totalAmount: 0,
    appliedCoupon: null,
    couponError: null,
  });
  const [calculating, setCalculating] = useState(false);

  useEffect(() => {
    fetchActiveCoupons().then(setActiveCoupons);
  }, []);

  useEffect(() => {
    let active = true;
    setCalculating(true);
    calculateCheckoutQuote({ items: bagItems, couponCode: appliedCode })
      .then((res) => {
        if (!active) return;
        setQuote(res);
        if (appliedCode && !res.appliedCoupon) {
          writeStoredCoupon('');
        } else if (res.appliedCoupon) {
          writeStoredCoupon(res.appliedCoupon);
        }
      })
      .finally(() => {
        if (active) setCalculating(false);
      });
    return () => {
      active = false;
    };
  }, [bagItems, appliedCode]);

  function handleApplyCoupon(e) {
    e.preventDefault();
    const code = couponInput.trim().toUpperCase();
    setAppliedCode(code);
  }

  function handleClearCoupon() {
    setCouponInput('');
    setAppliedCode('');
    writeStoredCoupon('');
  }

  const totalSavings = Number(quote.productDiscount || 0) + Number(quote.couponDiscount || 0);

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
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-[var(--os-champagne-700)]">
              OUTFIT SENSE • Shopping Bag
            </p>
            <h1 className="mt-1 font-display text-3xl font-semibold sm:text-4xl">
              Your Shopping Cart ({totalBagUnits} {totalBagUnits === 1 ? 'item' : 'items'})
            </h1>
          </div>
          <Link
            to="/"
            className="inline-flex min-h-10 items-center rounded-full border border-[var(--os-sand-200)] bg-[var(--os-white)] px-5 text-xs font-semibold uppercase tracking-wider hover:border-[var(--os-charcoal-900)]"
          >
            Continue Shopping
          </Link>
        </div>

        <CheckoutStepper currentStep={1} />

        {bagItems.length === 0 ? (
          <section className="rounded-[2rem] border border-[var(--os-sand-200)] bg-[var(--os-white)] p-12 text-center shadow-[var(--shadow-card)]">
            <ShoppingBag className="mx-auto h-12 w-12 text-[var(--os-sand-200)]" aria-hidden="true" />
            <h2 className="mt-4 font-display text-2xl font-semibold">Your shopping cart is empty</h2>
            <p className="mx-auto mt-2 max-w-md text-xs text-[var(--os-stone-600)]">
              Explore our curated women’s & men’s collections to add garments, or move items back from Saved for Later below.
            </p>
            <Link
              to="/"
              className="mt-6 inline-flex min-h-11 items-center rounded-full bg-[var(--os-charcoal-900)] px-7 text-xs font-semibold uppercase tracking-wider text-[var(--os-ivory-50)] hover:bg-[var(--os-charcoal-700)]"
            >
              Continue Shopping
            </Link>
          </section>
        ) : (
          <div className="grid gap-6 lg:grid-cols-12">
            {/* Cart Items List */}
            <section className="space-y-4 lg:col-span-8">
              {bagItems.map((item) => {
                const sell = Number(item.unitPrice || 0);
                const mrp = Math.max(sell, Number(item.mrp || sell));
                const discountPct = mrp > sell ? Math.round(((mrp - sell) / mrp) * 100) : 0;
                const key = `${item.productId}-${item.sizeCode}-${item.colourName || ''}`;

                return (
                  <article
                    key={key}
                    className="flex flex-col gap-4 rounded-[1.5rem] border border-[var(--os-sand-200)] bg-[var(--os-white)] p-4 shadow-[var(--shadow-card)] sm:flex-row sm:p-5"
                  >
                    <Link
                      to={`/product/${item.slug || item.productId}`}
                      className="h-36 w-28 shrink-0 overflow-hidden rounded-2xl border border-[var(--os-sand-200)] bg-[var(--os-beige-100)]"
                    >
                      {item.imageUrl ? (
                        <img
                          src={item.imageUrl}
                          alt={item.title}
                          className="h-full w-full object-cover object-top"
                        />
                      ) : (
                        <div className="flex h-full items-center justify-center text-xs text-[var(--os-stone-600)]">
                          No image
                        </div>
                      )}
                    </Link>

                    <div className="flex min-w-0 flex-1 flex-col justify-between gap-3">
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div className="min-w-0">
                          <Link
                            to={`/product/${item.slug || item.productId}`}
                            className="font-display text-xl font-semibold text-[var(--os-charcoal-900)] hover:underline"
                          >
                            {item.title}
                          </Link>
                          <p className="mt-1 text-xs text-[var(--os-stone-600)]">
                            Size: <span className="font-semibold text-[var(--os-charcoal-900)]">{item.sizeCode}</span>
                            {item.colourName ? (
                              <>
                                {' • '}
                                Colour:{' '}
                                <span className="font-semibold text-[var(--os-charcoal-900)]">
                                  {item.colourName}
                                </span>
                              </>
                            ) : null}
                          </p>
                        </div>

                        <div className="text-right">
                          <p className="text-lg font-bold text-[var(--os-charcoal-900)]">
                            {formatInr(sell * Number(item.quantity || 1))}
                          </p>
                          <div className="flex items-center justify-end gap-1.5 text-xs">
                            {mrp > sell && (
                              <span className="text-[var(--os-stone-600)] line-through">
                                {formatInr(mrp * Number(item.quantity || 1))}
                              </span>
                            )}
                            {discountPct > 0 && (
                              <span className="rounded-full bg-[var(--os-charcoal-900)] px-2 py-0.5 text-[10px] font-bold text-[var(--os-ivory-50)]">
                                {discountPct}% OFF
                              </span>
                            )}
                          </div>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--os-sand-200)] pt-3">
                        <div className="inline-flex items-center rounded-full border border-[var(--os-sand-200)] bg-[var(--os-ivory-50)]">
                          <button
                            type="button"
                            aria-label={`Decrease quantity of ${item.title}`}
                            onClick={() => updateBagQuantity(item.productId, item.sizeCode, -1, item.colourName)}
                            className="inline-flex h-8 w-8 items-center justify-center rounded-l-full hover:bg-[var(--os-beige-100)]"
                          >
                            <Minus className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                          <span className="min-w-8 text-center text-xs font-bold">{item.quantity}</span>
                          <button
                            type="button"
                            aria-label={`Increase quantity of ${item.title}`}
                            disabled={
                              item.stockQuantity != null &&
                              item.stockQuantity > 0 &&
                              Number(item.quantity) >= Number(item.stockQuantity)
                            }
                            onClick={() => updateBagQuantity(item.productId, item.sizeCode, 1, item.colourName)}
                            className="inline-flex h-8 w-8 items-center justify-center rounded-r-full hover:bg-[var(--os-beige-100)] disabled:opacity-40"
                          >
                            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                        </div>

                        <div className="flex flex-wrap items-center gap-3 text-xs font-semibold">
                          <button
                            type="button"
                            onClick={() => saveForLater(item.productId, item.sizeCode, item.colourName)}
                            className="inline-flex items-center gap-1 text-[var(--os-charcoal-900)] hover:underline"
                          >
                            <Bookmark className="h-3.5 w-3.5 text-[var(--os-champagne-700)]" aria-hidden="true" />
                            Save for Later
                          </button>
                          <button
                            type="button"
                            onClick={() => removeBagItem(item.productId, item.sizeCode, item.colourName)}
                            className="inline-flex items-center gap-1 text-[var(--os-stone-600)] hover:text-[var(--os-error)]"
                          >
                            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                            Remove
                          </button>
                        </div>
                      </div>
                    </div>
                  </article>
                );
              })}
            </section>

            {/* Right Column: Coupons + Price Details */}
            <aside className="space-y-4 lg:col-span-4">
              {/* Coupon Card */}
              <div className="rounded-[1.5rem] border border-[var(--os-sand-200)] bg-[var(--os-white)] p-5 shadow-[var(--shadow-card)]">
                <div className="flex items-center gap-2">
                  <Tag className="h-4 w-4 text-[var(--os-champagne-700)]" aria-hidden="true" />
                  <h2 className="font-display text-xl font-semibold">Apply Coupon</h2>
                </div>
                <form onSubmit={handleApplyCoupon} className="mt-3 flex gap-2">
                  <input
                    type="text"
                    aria-label="Coupon code"
                    value={couponInput}
                    onChange={(e) => setCouponInput(e.target.value.toUpperCase())}
                    placeholder="Enter promo code"
                    className="min-h-10 flex-1 rounded-xl border border-[var(--os-sand-200)] bg-[var(--os-ivory-50)] px-3 text-xs font-semibold uppercase focus:border-[var(--os-charcoal-900)] focus:outline-none"
                  />
                  <button
                    type="submit"
                    className="min-h-10 rounded-xl bg-[var(--os-charcoal-900)] px-4 text-xs font-semibold uppercase tracking-wider text-[var(--os-ivory-50)] hover:bg-[var(--os-charcoal-700)]"
                  >
                    Apply
                  </button>
                </form>

                {quote.appliedCoupon && (
                  <div className="mt-3 flex items-center justify-between rounded-xl border border-[var(--os-success)] bg-[#f1f8f4] px-3 py-2 text-xs text-[var(--os-success)]">
                    <span className="inline-flex items-center gap-1.5 font-semibold">
                      <Check className="h-3.5 w-3.5" aria-hidden="true" />
                      {quote.appliedCoupon} applied (−{formatInr(quote.couponDiscount)})
                    </span>
                    <button type="button" onClick={handleClearCoupon} className="font-bold underline">
                      Remove
                    </button>
                  </div>
                )}

                {quote.couponError && (
                  <p role="alert" className="mt-2 text-xs font-semibold text-[var(--os-error)]">
                    {quote.couponError}
                  </p>
                )}

                {activeCoupons.length > 0 && (
                  <div className="mt-3 space-y-1.5 border-t border-[var(--os-sand-200)] pt-3">
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--os-stone-600)]">
                      Available Atelier Offers
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {activeCoupons.slice(0, 4).map((c) => (
                        <button
                          key={c.id}
                          type="button"
                          onClick={() => {
                            setCouponInput(c.code);
                            setAppliedCode(c.code);
                          }}
                          className="rounded-full border border-[var(--os-champagne-500)] bg-[var(--os-ivory-50)] px-2.5 py-1 text-[11px] font-semibold text-[var(--os-charcoal-900)] hover:bg-[var(--os-beige-100)]"
                        >
                          {c.code} •{' '}
                          {c.discount_type === 'percentage'
                            ? `${c.discount_value}% OFF`
                            : `${formatInr(c.discount_value)} OFF`}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {/* Price Details Card */}
              <div className="rounded-[1.5rem] border border-[var(--os-sand-200)] bg-[var(--os-white)] p-5 shadow-[var(--shadow-card)]">
                <h2 className="border-b border-[var(--os-sand-200)] pb-3 font-display text-2xl font-semibold">
                  Price Details
                </h2>

                <dl className="mt-4 space-y-2.5 text-sm">
                  <div className="flex justify-between">
                    <dt className="text-[var(--os-stone-600)]">Price ({totalBagUnits} items)</dt>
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
                      Delivery Charges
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
                    <dd>{calculating ? 'Updating...' : formatInr(quote.totalAmount)}</dd>
                  </div>
                </dl>

                {totalSavings > 0 && (
                  <p className="mt-3 rounded-xl bg-[#f1f8f4] px-3 py-2 text-xs font-semibold text-[var(--os-success)]">
                    You save {formatInr(totalSavings)} on this order.
                  </p>
                )}

                <div className="mt-5 flex flex-col gap-2.5">
                  <button
                    type="button"
                    onClick={() => navigate('/checkout')}
                    className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-full bg-[var(--os-charcoal-900)] px-6 text-xs font-semibold uppercase tracking-wider text-[var(--os-ivory-50)] hover:bg-[var(--os-charcoal-700)]"
                  >
                    Proceed to Checkout
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </button>
                  <Link
                    to="/"
                    className="inline-flex min-h-11 w-full items-center justify-center rounded-full border border-[var(--os-sand-200)] text-xs font-semibold uppercase tracking-wider hover:border-[var(--os-charcoal-900)]"
                  >
                    Continue Shopping
                  </Link>
                </div>

                <div className="mt-4 flex items-center gap-2 text-[11px] text-[var(--os-stone-600)]">
                  <ShieldCheck className="h-4 w-4 shrink-0 text-[var(--os-champagne-700)]" aria-hidden="true" />
                  <span>Authentic OUTFIT SENSE garments • Easy 7-day returns & size exchanges.</span>
                </div>
              </div>
            </aside>
          </div>
        )}

        {/* Saved for Later Section */}
        {savedForLaterItems.length > 0 && (
          <section className="rounded-[2rem] border border-[var(--os-sand-200)] bg-[var(--os-white)] p-6 shadow-[var(--shadow-card)]">
            <h2 className="font-display text-2xl font-semibold">
              Saved for Later ({savedForLaterItems.length})
            </h2>
            <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {savedForLaterItems.map((item) => (
                <article
                  key={`${item.productId}-${item.sizeCode}-${item.colourName || ''}`}
                  className="flex gap-3 rounded-2xl border border-[var(--os-sand-200)] bg-[var(--os-ivory-50)] p-3.5"
                >
                  {item.imageUrl && (
                    <img
                      src={item.imageUrl}
                      alt={item.title}
                      className="h-24 w-20 shrink-0 rounded-xl border border-[var(--os-sand-200)] object-cover object-top"
                    />
                  )}
                  <div className="flex min-w-0 flex-1 flex-col justify-between">
                    <div>
                      <p className="truncate font-display text-base font-semibold">{item.title}</p>
                      <p className="text-xs text-[var(--os-stone-600)]">
                        Size: {item.sizeCode}
                        {item.colourName ? ` • ${item.colourName}` : ''}
                      </p>
                      <p className="mt-1 text-sm font-bold">{formatInr(item.unitPrice)}</p>
                    </div>
                    <div className="mt-2 flex items-center gap-3 text-xs font-semibold">
                      <button
                        type="button"
                        onClick={() => moveToCart(item.productId, item.sizeCode, item.colourName)}
                        className="text-[var(--os-charcoal-900)] underline"
                      >
                        Move to Cart
                      </button>
                      <button
                        type="button"
                        onClick={() => removeSavedForLaterItem(item.productId, item.sizeCode, item.colourName)}
                        className="text-[var(--os-stone-600)] hover:text-[var(--os-error)]"
                      >
                        Remove
                      </button>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          </section>
        )}
      </main>
    </div>
  );
}
