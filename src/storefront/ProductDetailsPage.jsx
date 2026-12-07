import {
  ArrowDown,
  Check,
  Heart,
  MapPin,
  Minus,
  Plus,
  Rotate3d,
  Ruler,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Star,
  Truck,
  X,
  Zap,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useOptionalAuth } from '../auth/AuthContext';
import { getRolePanelTarget } from '../auth/rolePanel';
import { formatInr } from '../lib/format';
import { fetchStorefrontProductDetail } from '../services/storefrontService';
import { BagDrawer } from './BagDrawer';
import { OrbitViewerModal } from './OrbitViewerModal';
import { StorefrontNavbar } from './StorefrontNavbar';
import { setBuyNowItem, useStorefrontState } from './useStorefrontState';

const STANDARD_SIZE_GUIDE = [
  { size: 'XS', bust: '32"', waist: '25"', hip: '35"', shoulder: '13.5"' },
  { size: 'S', bust: '34"', waist: '27"', hip: '37"', shoulder: '14"' },
  { size: 'M', bust: '36"', waist: '29"', hip: '39"', shoulder: '14.5"' },
  { size: 'L', bust: '38"', waist: '31"', hip: '41"', shoulder: '15"' },
  { size: 'XL', bust: '40"', waist: '33"', hip: '43"', shoulder: '15.5"' },
  { size: 'XXL', bust: '42"', waist: '35"', hip: '45"', shoulder: '16"' },
];

const DESCRIPTION_TABS = [
  { id: 'details', label: 'Details' },
  { id: 'materials', label: 'Materials & Fabric' },
  { id: 'fit', label: 'Size & Fit' },
  { id: 'shipping', label: 'Shipping & Returns' },
];

function readProductReviews(productId) {
  try {
    const raw = window.localStorage.getItem(`os_reviews_${productId}`);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

export function ProductDetailsPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const auth = useOptionalAuth();
  const panelTarget = getRolePanelTarget(auth?.adminProfile);
  const thumbListRef = useRef(null);

  const [product, setProduct] = useState(null);
  const [related, setRelated] = useState([]);
  const [loading, setLoading] = useState(true);

  const [activeImgIdx, setActiveImgIdx] = useState(0);
  const [zoomActive, setZoomActive] = useState(false);
  const [zoomOrigin, setZoomOrigin] = useState('50% 35%');
  const [selectedColourId, setSelectedColourId] = useState('');
  const [selectedSizeCode, setSelectedSizeCode] = useState('');
  const [quantity, setQuantity] = useState(1);
  const [activeTab, setActiveTab] = useState('details');
  const [sizeGuideOpen, setSizeGuideOpen] = useState(false);
  const [cartNotice, setCartNotice] = useState({ tone: '', text: '' });
  const [bagOpen, setBagOpen] = useState(false);
  const [orbitProduct, setOrbitProduct] = useState(null);

  const [reviews, setReviews] = useState([]);
  const [reviewFormOpen, setReviewFormOpen] = useState(false);
  const [reviewAuthor, setReviewAuthor] = useState('');
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewComment, setReviewComment] = useState('');

  const {
    wishlistIds,
    bagItems,
    totalBagUnits,
    toggleWishlist,
    addToBag,
    updateBagQuantity,
    removeBagItem,
  } = useStorefrontState();

  useEffect(() => {
    let active = true;
    setLoading(true);
    setCartNotice({ tone: '', text: '' });
    setZoomActive(false);
    setActiveImgIdx(0);
    setQuantity(1);
    setActiveTab('details');
    window.scrollTo?.({ top: 0, behavior: 'smooth' });

    fetchStorefrontProductDetail(id)
      .then((res) => {
        if (!active) return;
        setProduct(res.product);
        setRelated(res.related || []);
        setReviews(res.product ? readProductReviews(res.product.id) : []);

        const vars = res.product?.variants || [];
        const firstColour = vars[0]?.colour?.id || '';
        const firstAvailableSize =
          vars.find((v) => v.stock_quantity > 0)?.size?.code || vars[0]?.size?.code || '';
        setSelectedColourId(firstColour);
        setSelectedSizeCode(firstAvailableSize);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [id]);

  // Unique colours on active variants
  const availableColours = useMemo(() => {
    const map = new Map();
    for (const v of product?.variants || []) {
      if (v.colour?.id && !map.has(v.colour.id)) {
        map.set(v.colour.id, v.colour);
      }
    }
    return Array.from(map.values());
  }, [product]);

  // Sizes available for selected colour (or all active variants if no colour filter)
  const sizeOptions = useMemo(() => {
    const vars = product?.variants || [];
    const filtered = selectedColourId
      ? vars.filter((v) => v.colour?.id === selectedColourId)
      : vars;
    const map = new Map();
    for (const v of filtered.length > 0 ? filtered : vars) {
      if (v.size?.code && !map.has(v.size.code)) {
        map.set(v.size.code, {
          code: v.size.code,
          label: v.size.label || v.size.code,
          stock: Number(v.stock_quantity || 0),
          variant: v,
        });
      }
    }
    return Array.from(map.values());
  }, [product, selectedColourId]);

  // Match active variant cleanly
  const selectedVariant = useMemo(() => {
    const vars = product?.variants || [];
    return (
      vars.find(
        (v) =>
          (!selectedColourId || v.colour?.id === selectedColourId) &&
          (!selectedSizeCode || v.size?.code === selectedSizeCode),
      ) ||
      sizeOptions.find((s) => s.code === selectedSizeCode)?.variant ||
      null
    );
  }, [product, selectedColourId, selectedSizeCode, sizeOptions]);

  const galleryImages = useMemo(() => {
    const imgs = product?.images || [];
    if (!selectedColourId) return imgs;
    const matching = imgs.filter((img) => img.colour_id === selectedColourId);
    const others = imgs.filter((img) => img.colour_id !== selectedColourId);
    return matching.length > 0 ? [...matching, ...others] : imgs;
  }, [product, selectedColourId]);

  const activeImage =
    galleryImages[Math.min(activeImgIdx, Math.max(0, galleryImages.length - 1))] || null;
  const featureDetailImage = galleryImages[galleryImages.length - 1] || activeImage;

  const activeColourObj =
    availableColours.find((c) => c.id === selectedColourId) || availableColours[0] || null;

  // Dynamic pricing (supports variant overrides)
  const effectiveMrp = Number(selectedVariant?.mrp || product?.mrp || 0);
  const effectiveSelling = Number(
    selectedVariant?.discount_price ||
      selectedVariant?.selling_price ||
      product?.discount_price ||
      product?.selling_price ||
      0,
  );
  const discountPct =
    effectiveMrp > effectiveSelling && effectiveMrp > 0
      ? Math.round(((effectiveMrp - effectiveSelling) / effectiveMrp) * 100)
      : 0;

  // Stock status
  const hasVariants = (product?.variants || []).length > 0;
  const totalProductStock = (product?.variants || []).reduce(
    (sum, v) => sum + Number(v.stock_quantity || 0),
    0,
  );
  const currentStock = selectedVariant
    ? Number(selectedVariant.stock_quantity || 0)
    : totalProductStock;

  // Average rating strictly from saved real reviews
  const avgRating = useMemo(() => {
    if (reviews.length === 0) return 0;
    const sum = reviews.reduce((s, r) => s + Number(r.rating || 5), 0);
    return Number((sum / reviews.length).toFixed(1));
  }, [reviews]);

  function handleSelectColour(colourId) {
    setSelectedColourId(colourId);
    setActiveImgIdx(0);
    setCartNotice({ tone: '', text: '' });

    // Ensure selected size stays valid for newly chosen colour
    const varsForColour = (product?.variants || []).filter((v) => v.colour?.id === colourId);
    if (varsForColour.length > 0) {
      const stillValid = varsForColour.some(
        (v) => v.size?.code === selectedSizeCode && v.stock_quantity > 0,
      );
      if (!stillValid) {
        const nextAvail =
          varsForColour.find((v) => v.stock_quantity > 0)?.size?.code ||
          varsForColour[0]?.size?.code ||
          '';
        setSelectedSizeCode(nextAvail);
      }
    }
  }

  function validateSelectionAndStock() {
    if (!product) return false;
    if (availableColours.length > 0 && !selectedColourId) {
      setCartNotice({ tone: 'error', text: 'Please select a colour before continuing.' });
      return false;
    }
    if (sizeOptions.length > 0 && !selectedSizeCode) {
      setCartNotice({ tone: 'error', text: 'Please select a size before continuing.' });
      return false;
    }
    if (hasVariants && currentStock <= 0) {
      setCartNotice({
        tone: 'error',
        text: 'The selected colour and size are currently out of stock. Choose another option.',
      });
      return false;
    }
    return true;
  }

  function handleAddToCart() {
    if (!validateSelectionAndStock()) return;

    const chosenSize = selectedSizeCode || 'Standard';
    addToBag(product, chosenSize, {
      imageUrl: activeImage?.public_url,
      unitPrice: effectiveSelling,
      mrp: effectiveMrp,
      colourName: activeColourObj?.name || '',
      variantId: selectedVariant?.id || null,
      stockQuantity: hasVariants ? currentStock : null,
      quantity,
    });

    setCartNotice({
      tone: 'success',
      text: `Added ${quantity > 1 ? `${quantity} × ` : ''}${product.title} (${chosenSize}${activeColourObj ? ` • ${activeColourObj.name}` : ''}) to your cart.`,
    });
  }

  function handleBuyNow() {
    if (!validateSelectionAndStock()) return;
    const chosenSize = selectedSizeCode || 'Standard';
    setBuyNowItem({
      productId: product.id,
      variantId: selectedVariant?.id || null,
      slug: product.slug || product.id,
      title: product.title,
      sizeCode: chosenSize,
      colourName: activeColourObj?.name || '',
      unitPrice: effectiveSelling,
      mrp: effectiveMrp,
      imageUrl: activeImage?.public_url || '',
      stockQuantity: hasVariants ? currentStock : null,
      quantity,
    });
    navigate('/checkout?mode=buy-now');
  }

  function handleImagePointerMove(e) {
    if (!zoomActive) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const x = Math.max(0, Math.min(100, ((e.clientX - rect.left) / rect.width) * 100));
    const y = Math.max(0, Math.min(100, ((e.clientY - rect.top) / rect.height) * 100));
    setZoomOrigin(`${x.toFixed(1)}% ${y.toFixed(1)}%`);
  }

  function handleReviewSubmit(e) {
    e.preventDefault();
    if (!product || !reviewAuthor.trim() || !reviewComment.trim()) return;
    const next = [
      {
        id: `rev-${Date.now()}`,
        author: reviewAuthor.trim(),
        rating: Number(reviewRating),
        comment: reviewComment.trim(),
        createdAt: new Date().toLocaleDateString('en-IN'),
      },
      ...reviews,
    ];
    setReviews(next);
    try {
      window.localStorage.setItem(`os_reviews_${product.id}`, JSON.stringify(next));
    } catch {
      // Ignore storage quota errors
    }
    setReviewAuthor('');
    setReviewComment('');
    setReviewFormOpen(false);
  }

  const wishlisted = product ? wishlistIds.includes(product.id) : false;

  return (
    <div className="min-h-dvh bg-[var(--os-ivory-50)] text-[var(--os-charcoal-900)]">
      <StorefrontNavbar
        activeMode="collections"
        onSelectMode={(modeId) => navigate(modeId === 'mens' ? '/#mens-section' : '/#spatial-carousel')}
        bagCount={totalBagUnits}
        wishlistCount={wishlistIds.length}
        wishlistOnly={false}
        onFilterWishlistOnly={() => navigate('/')}
        onOpenBag={() => setBagOpen(true)}
      />

      <main className="mx-auto max-w-[1380px] px-4 py-8 sm:px-6 lg:py-10">
        {loading ? (
          <div className="rounded-[2rem] border border-[var(--os-sand-200)] bg-[var(--os-white)] p-16 text-center text-sm text-[var(--os-stone-600)]">
            Loading product details...
          </div>
        ) : !product ? (
          <div className="rounded-[2rem] border border-[var(--os-sand-200)] bg-[var(--os-white)] p-14 text-center">
            <h1 className="font-display text-3xl font-semibold">Product Not Found</h1>
            <p className="mt-2 text-sm text-[var(--os-stone-600)]">
              This garment may have been archived or is unavailable right now.
            </p>
            <Link
              to="/"
              className="mt-6 inline-flex min-h-11 items-center rounded-full bg-[var(--os-charcoal-900)] px-6 text-xs font-semibold uppercase tracking-wider text-[var(--os-ivory-50)]"
            >
              Return to OUTFIT SENSE Store
            </Link>
          </div>
        ) : (
          <div className="space-y-14">
            {/* Breadcrumb Navigation */}
            <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-2 text-xs text-[var(--os-stone-600)]">
              <Link to="/" className="hover:text-[var(--os-charcoal-900)] hover:underline">
                Home
              </Link>
              <span aria-hidden="true">/</span>
              {product.category?.name && (
                <>
                  <Link
                    to={`/#spatial-carousel`}
                    className="hover:text-[var(--os-charcoal-900)] hover:underline"
                  >
                    {product.category.name}
                  </Link>
                  <span aria-hidden="true">/</span>
                </>
              )}
              <span className="font-semibold text-[var(--os-charcoal-900)]">{product.title}</span>
            </nav>

            {/* Primary 2-Column Gallery + Purchase Section (VELORA cadence adapted to OUTFIT SENSE) */}
            <section className="grid gap-8 lg:grid-cols-12 lg:gap-12">
              {/* Left Column: Vertical Thumbnails + Main Zoomable Image */}
              <div className="flex flex-col-reverse gap-4 sm:flex-row lg:col-span-7">
                {/* Vertical Thumbnails Strip */}
                <div className="flex flex-row items-center gap-3 sm:w-20 sm:flex-col">
                  <div
                    ref={thumbListRef}
                    className="flex flex-row gap-2.5 overflow-x-auto pb-1 sm:max-h-[540px] sm:flex-col sm:overflow-y-auto sm:pb-0"
                  >
                    {galleryImages.map((img, idx) => {
                      const active = idx === activeImgIdx;
                      return (
                        <button
                          key={img.id || `${img.public_url}-${idx}`}
                          type="button"
                          onClick={() => {
                            setActiveImgIdx(idx);
                            setZoomActive(false);
                          }}
                          aria-label={`View image ${idx + 1}: ${img.alt_text || product.title}`}
                          aria-pressed={active}
                          className={`relative h-20 w-16 shrink-0 overflow-hidden rounded-xl border transition-all sm:h-24 sm:w-20 ${
                            active
                              ? 'border-[var(--os-charcoal-900)] ring-2 ring-[var(--os-charcoal-900)]/20'
                              : 'border-[var(--os-sand-200)] opacity-80 hover:opacity-100'
                          }`}
                        >
                          <img
                            src={img.public_url}
                            alt={img.alt_text || `${product.title} view ${idx + 1}`}
                            className="h-full w-full object-cover object-top"
                          />
                        </button>
                      );
                    })}
                  </div>

                  {galleryImages.length > 3 && (
                    <button
                      type="button"
                      aria-label="Scroll thumbnails down"
                      onClick={() => thumbListRef.current?.scrollBy({ top: 140, left: 140, behavior: 'smooth' })}
                      className="hidden h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[var(--os-sand-200)] bg-[var(--os-white)] text-[var(--os-charcoal-900)] hover:border-[var(--os-champagne-500)] sm:inline-flex"
                    >
                      <ArrowDown className="h-4 w-4" aria-hidden="true" />
                    </button>
                  )}
                </div>

                {/* Large Main Product Image Stage */}
                <div
                  onMouseMove={handleImagePointerMove}
                  onMouseLeave={() => zoomActive && setZoomOrigin('50% 35%')}
                  onClick={() => setZoomActive((z) => !z)}
                  className={`relative aspect-[3/4] flex-1 overflow-hidden rounded-[1.75rem] border border-[var(--os-sand-200)] bg-[var(--os-white)] shadow-[var(--shadow-soft)] ${
                    zoomActive ? 'cursor-zoom-out' : 'cursor-zoom-in'
                  }`}
                >
                  {activeImage ? (
                    <img
                      data-testid="pdp-main-image"
                      src={activeImage.public_url}
                      alt={activeImage.alt_text || product.title}
                      style={{
                        transformOrigin: zoomOrigin,
                        transform: zoomActive ? 'scale(1.8)' : 'scale(1)',
                      }}
                      className="h-full w-full object-cover object-top transition-transform duration-300 ease-out"
                    />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center bg-[var(--os-beige-100)] text-sm text-[var(--os-stone-600)]">
                      No product image uploaded
                    </div>
                  )}

                  {/* Bottom controls: 360° Orbit + Interactive Zoom */}
                  <div
                    className="absolute bottom-4 left-4 right-4 flex items-center justify-between gap-2"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <button
                      type="button"
                      onClick={() => setOrbitProduct(product)}
                      className="os-glass-surface inline-flex min-h-10 items-center gap-1.5 rounded-full px-4 text-xs font-semibold text-[var(--os-charcoal-900)] shadow-md hover:scale-105"
                    >
                      <Rotate3d className="h-4 w-4 text-[var(--os-champagne-700)]" aria-hidden="true" />
                      360° Studio Orbit
                    </button>

                    <button
                      type="button"
                      onClick={() => setZoomActive((z) => !z)}
                      aria-label={zoomActive ? 'Zoom out image' : 'Zoom in image'}
                      aria-pressed={zoomActive}
                      className="os-glass-surface inline-flex h-10 w-10 items-center justify-center rounded-full text-[var(--os-charcoal-900)] shadow-md hover:scale-105"
                    >
                      {zoomActive ? <ZoomOut className="h-4 w-4" /> : <ZoomIn className="h-4 w-4" />}
                    </button>
                  </div>
                </div>
              </div>

              {/* Right Column: Dynamic Info, Pricing, Variants, Cart & Assurances */}
              <div className="space-y-6 lg:col-span-5">
                {/* Labels & Stock */}
                <div className="flex flex-wrap items-center gap-2">
                  {product.is_new_arrival && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-[var(--os-beige-100)] px-3 py-1 text-[11px] font-semibold uppercase tracking-wider text-[var(--os-charcoal-900)]">
                      <Sparkles className="h-3 w-3 text-[var(--os-champagne-700)]" aria-hidden="true" />
                      New Arrival
                    </span>
                  )}
                  {product.is_bestseller && (
                    <span className="inline-flex items-center rounded-full border border-[var(--os-champagne-500)] bg-[var(--os-white)] px-3 py-1 text-[11px] font-semibold uppercase tracking-wider text-[var(--os-champagne-700)]">
                      Bestseller
                    </span>
                  )}
                  <span
                    className={`rounded-full px-3 py-1 text-[11px] font-semibold ${
                      !hasVariants || currentStock > 3
                        ? 'bg-[#eef6f1] text-[var(--os-success)]'
                        : currentStock > 0
                          ? 'bg-[#fdf5e8] text-[var(--os-warning)]'
                          : 'bg-[#fdf1ef] text-[var(--os-error)]'
                    }`}
                  >
                    {!hasVariants
                      ? 'Made to Order'
                      : currentStock > 3
                        ? `In Stock (${currentStock} ready)`
                        : currentStock > 0
                          ? `Low Stock — Only ${currentStock} left`
                          : 'Out of Stock'}
                  </span>
                </div>

                {/* Title & Real Review Summary */}
                <div>
                  <h1 className="font-display text-3xl font-semibold leading-tight text-[var(--os-charcoal-900)] sm:text-4xl">
                    {product.title}
                  </h1>
                  <div className="mt-2.5 flex flex-wrap items-center gap-3 text-xs">
                    <div className="flex items-center gap-1 text-[var(--os-champagne-700)]" aria-label={`Rated ${avgRating} out of 5`}>
                      {[1, 2, 3, 4, 5].map((starNum) => (
                        <Star
                          key={starNum}
                          className={`h-4 w-4 ${
                            reviews.length > 0 && starNum <= Math.round(avgRating)
                              ? 'fill-current'
                              : 'text-[var(--os-sand-200)]'
                          }`}
                          aria-hidden="true"
                        />
                      ))}
                    </div>
                    <span className="font-semibold text-[var(--os-charcoal-900)]">
                      {reviews.length > 0
                        ? `${avgRating} (${reviews.length} customer ${reviews.length === 1 ? 'review' : 'reviews'})`
                        : 'No customer reviews yet'}
                    </span>
                    <button
                      type="button"
                      onClick={() => setReviewFormOpen((o) => !o)}
                      className="font-semibold text-[var(--os-champagne-700)] underline"
                    >
                      Write a Review
                    </button>
                  </div>
                </div>

                {/* Price, MRP, Discount Pill */}
                <div className="flex flex-wrap items-baseline gap-3">
                  <span className="text-3xl font-bold tracking-tight text-[var(--os-charcoal-900)]">
                    {formatInr(effectiveSelling)}
                  </span>
                  {effectiveMrp > effectiveSelling && (
                    <span className="text-base text-[var(--os-stone-600)] line-through">
                      {formatInr(effectiveMrp)}
                    </span>
                  )}
                  {discountPct > 0 && (
                    <span className="rounded-full bg-[var(--os-charcoal-900)] px-3 py-1 text-xs font-bold uppercase tracking-wider text-[var(--os-ivory-50)]">
                      {discountPct}% OFF
                    </span>
                  )}
                </div>

                {/* Short Description */}
                <p className="text-sm leading-relaxed text-[var(--os-stone-600)]">
                  {product.description}
                </p>

                {/* Colour Swatches */}
                {availableColours.length > 0 && (
                  <div className="space-y-2.5 border-t border-[var(--os-sand-200)] pt-5">
                    <p className="text-xs font-semibold uppercase tracking-wider text-[var(--os-stone-600)]">
                      Colour:{' '}
                      <span className="text-[var(--os-charcoal-900)]">
                        {activeColourObj?.name || 'Select colour'}
                      </span>
                    </p>
                    <div className="flex flex-wrap gap-2.5">
                      {availableColours.map((clr) => {
                        const selected = clr.id === selectedColourId;
                        return (
                          <button
                            key={clr.id}
                            type="button"
                            aria-label={`Select colour ${clr.name}`}
                            aria-pressed={selected}
                            onClick={() => handleSelectColour(clr.id)}
                            className={`inline-flex h-9 w-9 items-center justify-center rounded-full border transition-all ${
                              selected
                                ? 'border-[var(--os-charcoal-900)] ring-2 ring-[var(--os-charcoal-900)] ring-offset-2'
                                : 'border-[var(--os-sand-200)] hover:scale-105'
                            }`}
                            style={{ backgroundColor: clr.hex_code || '#FAF7F2' }}
                          />
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Size Selector & Size Guide Trigger */}
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between">
                    <p className="text-xs font-semibold uppercase tracking-wider text-[var(--os-stone-600)]">
                      Size:{' '}
                      <span className="text-[var(--os-charcoal-900)]">
                        {selectedSizeCode || 'Select size'}
                      </span>
                    </p>
                    <button
                      type="button"
                      onClick={() => setSizeGuideOpen(true)}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--os-charcoal-900)] underline"
                    >
                      <Ruler className="h-3.5 w-3.5 text-[var(--os-champagne-700)]" aria-hidden="true" />
                      Size Guide
                    </button>
                  </div>

                  {sizeOptions.length > 0 ? (
                    <div className="flex flex-wrap gap-2">
                      {sizeOptions.map((opt) => {
                        const selected = opt.code === selectedSizeCode;
                        const outOfStock = opt.stock <= 0;
                        return (
                          <button
                            key={opt.code}
                            type="button"
                            disabled={outOfStock}
                            aria-pressed={selected}
                            onClick={() => {
                              setSelectedSizeCode(opt.code);
                              setCartNotice({ tone: '', text: '' });
                            }}
                            className={`min-h-11 min-w-14 rounded-xl border px-3.5 text-xs font-semibold transition-all ${
                              selected
                                ? 'border-[var(--os-charcoal-900)] bg-[var(--os-charcoal-900)] text-[var(--os-ivory-50)]'
                                : outOfStock
                                  ? 'cursor-not-allowed border-[var(--os-sand-200)] bg-[var(--os-beige-100)] text-[var(--os-stone-600)]/50 line-through'
                                  : 'border-[var(--os-sand-200)] bg-[var(--os-white)] text-[var(--os-charcoal-900)] hover:border-[var(--os-charcoal-900)]'
                            }`}
                          >
                            {opt.code}
                          </button>
                        );
                      })}
                    </div>
                  ) : (
                    <p className="text-xs text-[var(--os-stone-600)]">
                      Standard atelier sizing (no separate variant sizes configured yet).
                    </p>
                  )}
                </div>

                {/* Quantity Selector */}
                <div className="flex items-center justify-between gap-4 border-t border-[var(--os-sand-200)] pt-4">
                  <div className="space-y-1">
                    <p className="text-xs font-semibold uppercase tracking-wider text-[var(--os-stone-600)]">
                      Quantity
                    </p>
                    <p className="text-[11px] text-[var(--os-stone-600)]">
                      {hasVariants
                        ? currentStock > 0
                          ? `${currentStock} in stock`
                          : 'Out of stock'
                        : 'Available'}
                    </p>
                  </div>
                  <div className="inline-flex items-center rounded-full border border-[var(--os-sand-200)] bg-[var(--os-white)]">
                    <button
                      type="button"
                      aria-label="Decrease quantity"
                      disabled={quantity <= 1}
                      onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                      className="inline-flex h-10 w-10 items-center justify-center rounded-l-full text-[var(--os-charcoal-900)] hover:bg-[var(--os-beige-100)] disabled:opacity-40"
                    >
                      <Minus className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                    <span className="min-w-9 text-center text-sm font-bold" data-testid="pdp-quantity">
                      {quantity}
                    </span>
                    <button
                      type="button"
                      aria-label="Increase quantity"
                      disabled={hasVariants && currentStock > 0 && quantity >= currentStock}
                      onClick={() =>
                        setQuantity((q) =>
                          hasVariants && currentStock > 0 ? Math.min(currentStock, q + 1) : q + 1,
                        )
                      }
                      className="inline-flex h-10 w-10 items-center justify-center rounded-r-full text-[var(--os-charcoal-900)] hover:bg-[var(--os-beige-100)] disabled:opacity-40"
                    >
                      <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </div>

                {/* Add to Cart + Buy Now + Wishlist Actions */}
                <div className="flex flex-wrap gap-3 pt-1">
                  <button
                    type="button"
                    onClick={handleAddToCart}
                    className="inline-flex min-h-12 flex-1 items-center justify-center gap-2 rounded-full bg-[var(--os-charcoal-900)] px-5 text-sm font-semibold text-[var(--os-ivory-50)] transition-colors hover:bg-[var(--os-charcoal-700)]"
                  >
                    <ShoppingBag className="h-4 w-4" aria-hidden="true" />
                    Add to Cart
                  </button>
                  <button
                    type="button"
                    onClick={handleBuyNow}
                    className="inline-flex min-h-12 flex-1 items-center justify-center gap-2 rounded-full border border-[var(--os-charcoal-900)] bg-[var(--os-champagne-500)] px-5 text-sm font-semibold text-[var(--os-charcoal-900)] transition-colors hover:bg-[var(--os-champagne-700)] hover:text-[var(--os-ivory-50)]"
                  >
                    <Zap className="h-4 w-4" aria-hidden="true" />
                    Buy Now
                  </button>
                  <button
                    type="button"
                    onClick={() => toggleWishlist(product.id)}
                    aria-label={wishlisted ? `Remove ${product.title} from wishlist` : `Save ${product.title} to wishlist`}
                    aria-pressed={wishlisted}
                    className="inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-full border border-[var(--os-sand-200)] bg-[var(--os-white)] text-[var(--os-charcoal-900)] transition-colors hover:border-[var(--os-charcoal-900)]"
                  >
                    <Heart
                      className={`h-5 w-5 ${wishlisted ? 'fill-[var(--os-error)] text-[var(--os-error)]' : ''}`}
                      aria-hidden="true"
                    />
                  </button>
                </div>

                {/* Cart Confirmation or Validation Message */}
                {cartNotice.text && (
                  <div
                    role={cartNotice.tone === 'error' ? 'alert' : 'status'}
                    className={`flex flex-wrap items-center justify-between gap-2 rounded-2xl border px-4 py-3 text-xs font-semibold ${
                      cartNotice.tone === 'error'
                        ? 'border-[var(--os-error)] bg-[#fdf3f2] text-[var(--os-error)]'
                        : 'border-[var(--os-success)] bg-[#f1f8f4] text-[var(--os-success)]'
                    }`}
                  >
                    <span>{cartNotice.text}</span>
                    {cartNotice.tone === 'success' && (
                      <button
                        type="button"
                        onClick={() => setBagOpen(true)}
                        className="underline"
                      >
                        View Bag ({totalBagUnits}) →
                      </button>
                    )}
                  </div>
                )}

                {/* 3 Service Assurances Strip */}
                <div className="grid grid-cols-3 gap-2 border-t border-[var(--os-sand-200)] pt-5 text-center sm:text-left">
                  <div className="flex flex-col items-center gap-1 sm:flex-row sm:items-start sm:gap-2">
                    <Truck className="h-4 w-4 shrink-0 text-[var(--os-champagne-700)]" aria-hidden="true" />
                    <div>
                      <p className="text-[11px] font-semibold">Pan-India Dispatch</p>
                      <p className="text-[10px] text-[var(--os-stone-600)]">Ships from Udupi</p>
                    </div>
                  </div>
                  <div className="flex flex-col items-center gap-1 sm:flex-row sm:items-start sm:gap-2">
                    <MapPin className="h-4 w-4 shrink-0 text-[var(--os-champagne-700)]" aria-hidden="true" />
                    <div>
                      <p className="text-[11px] font-semibold">7-Day Size Exchange</p>
                      <p className="text-[10px] text-[var(--os-stone-600)]">Easy fit guarantee</p>
                    </div>
                  </div>
                  <div className="flex flex-col items-center gap-1 sm:flex-row sm:items-start sm:gap-2">
                    <ShieldCheck className="h-4 w-4 shrink-0 text-[var(--os-champagne-700)]" aria-hidden="true" />
                    <div>
                      <p className="text-[11px] font-semibold">Atelier Quality</p>
                      <p className="text-[10px] text-[var(--os-stone-600)]">Hand-checked finish</p>
                    </div>
                  </div>
                </div>
              </div>
            </section>

            {/* Interactive Review Form + Real Reviews List (shown when user clicks Write a Review or reviews exist) */}
            {(reviewFormOpen || reviews.length > 0) && (
              <section className="rounded-[1.75rem] border border-[var(--os-sand-200)] bg-[var(--os-white)] p-6 shadow-[var(--shadow-card)]">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <h2 className="font-display text-2xl font-semibold">
                    Customer Reviews ({reviews.length})
                  </h2>
                  <button
                    type="button"
                    onClick={() => setReviewFormOpen((o) => !o)}
                    className="rounded-full border border-[var(--os-sand-200)] px-4 py-1.5 text-xs font-semibold hover:border-[var(--os-charcoal-900)]"
                  >
                    {reviewFormOpen ? 'Close Form' : '+ Add Review'}
                  </button>
                </div>

                {reviewFormOpen && (
                  <form onSubmit={handleReviewSubmit} className="mt-4 grid gap-3 sm:grid-cols-4">
                    <input
                      required
                      value={reviewAuthor}
                      onChange={(e) => setReviewAuthor(e.target.value)}
                      placeholder="Your Name"
                      className="min-h-10 rounded-xl border border-[var(--os-sand-200)] px-3 text-xs"
                    />
                    <select
                      aria-label="Star rating"
                      value={reviewRating}
                      onChange={(e) => setReviewRating(Number(e.target.value))}
                      className="min-h-10 rounded-xl border border-[var(--os-sand-200)] px-3 text-xs font-semibold"
                    >
                      <option value={5}>5 Stars — Loved It</option>
                      <option value={4}>4 Stars — Very Good</option>
                      <option value={3}>3 Stars — Good</option>
                      <option value={2}>2 Stars — Fair</option>
                      <option value={1}>1 Star — Needs Work</option>
                    </select>
                    <input
                      required
                      value={reviewComment}
                      onChange={(e) => setReviewComment(e.target.value)}
                      placeholder="Share fabric feel & fit feedback..."
                      className="min-h-10 rounded-xl border border-[var(--os-sand-200)] px-3 text-xs sm:col-span-2"
                    />
                    <button
                      type="submit"
                      className="min-h-10 rounded-full bg-[var(--os-charcoal-900)] px-5 text-xs font-semibold text-[var(--os-ivory-50)] sm:w-fit"
                    >
                      Submit Review
                    </button>
                  </form>
                )}

                {reviews.length > 0 && (
                  <ul className="mt-4 grid gap-3 sm:grid-cols-2">
                    {reviews.map((rev) => (
                      <li
                        key={rev.id}
                        className="rounded-xl border border-[var(--os-sand-200)] bg-[var(--os-ivory-50)] p-3.5 text-xs"
                      >
                        <div className="flex items-center justify-between">
                          <span className="font-semibold text-[var(--os-charcoal-900)]">{rev.author}</span>
                          <span className="text-[var(--os-champagne-700)]">{'★'.repeat(rev.rating)}</span>
                        </div>
                        <p className="mt-1.5 text-[var(--os-stone-600)]">{rev.comment}</p>
                        <p className="mt-1 text-[10px] text-[var(--os-stone-600)]">{rev.createdAt}</p>
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            )}

            {/* Tabbed Description + Feature Detail Image Split (exact VELORA mid-section structure) */}
            <section className="rounded-[2rem] border border-[var(--os-sand-200)] bg-[var(--os-white)] p-6 shadow-[var(--shadow-card)] sm:p-8">
              <div className="flex flex-wrap gap-6 border-b border-[var(--os-sand-200)]" role="tablist" aria-label="Product specification tabs">
                {DESCRIPTION_TABS.map((tab) => {
                  const active = activeTab === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => setActiveTab(tab.id)}
                      className={`border-b-2 pb-3 text-xs font-semibold uppercase tracking-wider transition-colors sm:text-sm ${
                        active
                          ? 'border-[var(--os-charcoal-900)] text-[var(--os-charcoal-900)]'
                          : 'border-transparent text-[var(--os-stone-600)] hover:text-[var(--os-charcoal-900)]'
                      }`}
                    >
                      {tab.label}
                    </button>
                  );
                })}
              </div>

              <div className="mt-6 grid items-center gap-8 lg:grid-cols-12">
                <div className="space-y-4 text-sm leading-relaxed text-[var(--os-stone-600)] lg:col-span-6">
                  {activeTab === 'details' && (
                    <>
                      <p className="text-[var(--os-charcoal-900)]">{product.description}</p>
                      <ul className="space-y-2.5 pt-2 text-xs">
                        {product.category?.name && (
                          <li className="flex items-center gap-2">
                            <Check className="h-4 w-4 text-[var(--os-champagne-700)]" />
                            <span>Category: <strong className="text-[var(--os-charcoal-900)]">{product.category.name}</strong></span>
                          </li>
                        )}
                        {product.occasion?.name && (
                          <li className="flex items-center gap-2">
                            <Check className="h-4 w-4 text-[var(--os-champagne-700)]" />
                            <span>Occasion: <strong className="text-[var(--os-charcoal-900)]">{product.occasion.name}</strong></span>
                          </li>
                        )}
                        {product.occasion_notes && (
                          <li className="flex items-center gap-2">
                            <Check className="h-4 w-4 text-[var(--os-champagne-700)]" />
                            <span>{product.occasion_notes}</span>
                          </li>
                        )}
                        <li className="flex items-center gap-2">
                          <Check className="h-4 w-4 text-[var(--os-champagne-700)]" />
                          <span>SKU: <span className="font-mono">{selectedVariant?.sku || product.sku}</span></span>
                        </li>
                      </ul>
                    </>
                  )}

                  {activeTab === 'materials' && (
                    <>
                      <p className="text-[var(--os-charcoal-900)]">
                        {product.fabric_details ||
                          product.fabric?.description ||
                          'Crafted in small batches with breathable atelier weaves tailored for Indian weather.'}
                      </p>
                      <ul className="space-y-2.5 pt-2 text-xs">
                        {product.fabric?.name && (
                          <li className="flex items-center gap-2">
                            <Check className="h-4 w-4 text-[var(--os-champagne-700)]" />
                            <span>Primary Fabric: <strong className="text-[var(--os-charcoal-900)]">{product.fabric.name}</strong></span>
                          </li>
                        )}
                        <li className="flex items-center gap-2">
                          <Check className="h-4 w-4 text-[var(--os-champagne-700)]" />
                          <span>
                            Washing & Care:{' '}
                            <strong className="text-[var(--os-charcoal-900)]">
                              {product.care_instructions ||
                                product.fabric?.care_guidance ||
                                'Gentle cold hand wash separately; steam lightly.'}
                            </strong>
                          </span>
                        </li>
                        {product.hsn_code && (
                          <li className="flex items-center gap-2">
                            <Check className="h-4 w-4 text-[var(--os-champagne-700)]" />
                            <span>HSN Code: {product.hsn_code}</span>
                          </li>
                        )}
                      </ul>
                    </>
                  )}

                  {activeTab === 'fit' && (
                    <>
                      <p className="text-[var(--os-charcoal-900)]">
                        True-to-size tailored atelier grading. Model stands 5&apos;7&quot; (170 cm) and wears size <strong>S/M</strong> in editorial studio previews.
                      </p>
                      {selectedVariant?.garment_measurements ? (
                        <div className="rounded-xl border border-[var(--os-sand-200)] bg-[var(--os-ivory-50)] p-4 text-xs">
                          <p className="font-semibold text-[var(--os-charcoal-900)]">
                            Selected Size ({selectedSizeCode}) Garment Measurements
                          </p>
                          <div className="mt-2 flex flex-wrap gap-4">
                            {Object.entries(selectedVariant.garment_measurements).map(([k, v]) => (
                              <span key={k} className="capitalize">
                                {k}: <strong>{String(v)}</strong>
                              </span>
                            ))}
                          </div>
                        </div>
                      ) : (
                        <p className="text-xs">
                          Use the <strong>Size Guide</strong> above to compare Bust, Waist, Hip, and Shoulder dimensions in inches.
                        </p>
                      )}
                    </>
                  )}

                  {activeTab === 'shipping' && (
                    <>
                      <p className="text-[var(--os-charcoal-900)]">
                        Dispatched directly from our OUTFIT SENSE atelier in Udupi, Karnataka within 24–48 business hours.
                      </p>
                      <ul className="space-y-2.5 pt-2 text-xs">
                        <li className="flex items-center gap-2">
                          <Check className="h-4 w-4 text-[var(--os-champagne-700)]" />
                          <span>Pan-India tracked courier delivery in 3–6 business days.</span>
                        </li>
                        <li className="flex items-center gap-2">
                          <Check className="h-4 w-4 text-[var(--os-champagne-700)]" />
                          <span>7-Day Size Exchange on unworn garments with original tags intact.</span>
                        </li>
                      </ul>
                    </>
                  )}
                </div>

                {/* Right Secondary Craft Detail Image */}
                <div className="lg:col-span-6">
                  {featureDetailImage && (
                    <div className="relative aspect-[16/10] overflow-hidden rounded-2xl border border-[var(--os-sand-200)] bg-[var(--os-beige-100)]">
                      <img
                        src={featureDetailImage.public_url}
                        alt={featureDetailImage.alt_text || `${product.title} fabric craft`}
                        className="h-full w-full object-cover object-center"
                      />
                      <div className="absolute bottom-3 left-3 rounded-full bg-[var(--os-charcoal-900)]/80 px-3.5 py-1 text-[11px] font-semibold uppercase tracking-widest text-[var(--os-ivory-50)] backdrop-blur">
                        OUTFIT SENSE • Fabric & Finish
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </section>

            {/* Bottom Section: You May Also Like (4 Related Products) */}
            {related.length > 0 && (
              <section aria-labelledby="you-may-also-like-heading" className="space-y-6">
                <div className="flex items-center justify-between">
                  <h2 id="you-may-also-like-heading" className="font-display text-3xl font-semibold">
                    You May Also Like
                  </h2>
                  <Link
                    to="/#spatial-carousel"
                    className="text-xs font-semibold uppercase tracking-wider text-[var(--os-charcoal-900)] underline"
                  >
                    View All →
                  </Link>
                </div>

                <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
                  {related.map((rel) => {
                    const relImg = rel.images?.[0]?.public_url;
                    const relWish = wishlistIds.includes(rel.id);

                    return (
                      <article
                        key={rel.id}
                        className="group relative flex flex-col overflow-hidden rounded-2xl border border-[var(--os-sand-200)] bg-[var(--os-white)] p-3 shadow-[var(--shadow-card)] transition-transform duration-300 hover:-translate-y-1"
                      >
                        <Link to={`/product/${rel.id}`} className="block">
                          <div className="relative aspect-[3/4] overflow-hidden rounded-xl bg-[var(--os-beige-100)]">
                            {relImg && (
                              <img
                                src={relImg}
                                alt={rel.title}
                                className="h-full w-full object-cover object-top transition-transform duration-500 group-hover:scale-105"
                              />
                            )}
                          </div>
                        </Link>

                        <button
                          type="button"
                          onClick={() => toggleWishlist(rel.id)}
                          aria-label={relWish ? `Remove ${rel.title} from wishlist` : `Save ${rel.title} to wishlist`}
                          className="absolute right-5 top-5 inline-flex h-8 w-8 items-center justify-center rounded-full bg-[var(--os-white)]/85 shadow-sm backdrop-blur"
                        >
                          <Heart
                            className={`h-4 w-4 ${relWish ? 'fill-[var(--os-error)] text-[var(--os-error)]' : ''}`}
                            aria-hidden="true"
                          />
                        </button>

                        <Link to={`/product/${rel.id}`} className="mt-3 block px-1">
                          <p className="truncate font-display text-lg font-semibold text-[var(--os-charcoal-900)] group-hover:underline">
                            {rel.title}
                          </p>
                          <p className="mt-0.5 text-sm font-bold text-[var(--os-charcoal-900)]">
                            {formatInr(rel.discount_price || rel.selling_price)}
                          </p>
                        </Link>
                      </article>
                    );
                  })}
                </div>
              </section>
            )}
          </div>
        )}
      </main>

      <footer className="mt-14 border-t border-[var(--os-sand-200)] bg-[var(--os-white)] px-4 py-8 text-xs text-[var(--os-stone-600)] sm:px-6">
        <div className="mx-auto flex max-w-[1380px] flex-wrap items-center justify-between gap-4">
          <p className="font-display text-lg font-semibold text-[var(--os-charcoal-900)]">
            OUTFIT SENSE • Atelier
          </p>
          <div className="flex items-center gap-4">
            <Link to="/" className="hover:text-[var(--os-charcoal-900)] hover:underline">
              Back to Main Storefront
            </Link>
            {panelTarget && (
              <Link to={panelTarget.to} className="font-semibold text-[var(--os-charcoal-900)] underline">
                {panelTarget.label} →
              </Link>
            )}
          </div>
        </div>
      </footer>

      {/* Size Guide Modal */}
      {sizeGuideOpen && product && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 backdrop-blur-xs">
          <div
            role="dialog"
            aria-modal="true"
            aria-label="OUTFIT SENSE Size Guide"
            className="w-full max-w-lg rounded-[1.5rem] border border-[var(--os-sand-200)] bg-[var(--os-white)] p-6 shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-[var(--os-sand-200)] pb-3">
              <h2 className="font-display text-2xl font-semibold">
                {product.size_chart?.name || 'OUTFIT SENSE Standard Size Guide'}
              </h2>
              <button
                type="button"
                aria-label="Close Size Guide"
                onClick={() => setSizeGuideOpen(false)}
                className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-[var(--os-sand-200)]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="mt-3 text-xs text-[var(--os-stone-600)]">
              {product.size_chart?.notes ||
                `Body measurements shown in ${product.size_chart?.unit || 'inches'}. Compare with a comfortable garment from your wardrobe.`}
            </p>
            <div className="mt-4 overflow-x-auto">
              <table className="w-full border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-[var(--os-sand-200)] bg-[var(--os-beige-100)]">
                    <th className="px-3 py-2 font-semibold">Size</th>
                    <th className="px-3 py-2 font-semibold">Bust / Chest</th>
                    <th className="px-3 py-2 font-semibold">Waist</th>
                    <th className="px-3 py-2 font-semibold">Hip</th>
                    <th className="px-3 py-2 font-semibold">Shoulder</th>
                  </tr>
                </thead>
                <tbody>
                  {(Array.isArray(product.size_chart?.measurements) &&
                  product.size_chart.measurements.length > 0
                    ? product.size_chart.measurements
                    : STANDARD_SIZE_GUIDE
                  ).map((row, idx) => (
                    <tr key={row.size || idx} className="border-b border-[var(--os-sand-200)]">
                      <td className="px-3 py-2 font-bold">{row.size || row.label}</td>
                      <td className="px-3 py-2">{row.bust || row.chest || '—'}</td>
                      <td className="px-3 py-2">{row.waist || '—'}</td>
                      <td className="px-3 py-2">{row.hip || '—'}</td>
                      <td className="px-3 py-2">{row.shoulder || '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      <OrbitViewerModal
        product={orbitProduct}
        wishlisted={orbitProduct ? wishlistIds.includes(orbitProduct.id) : false}
        onToggleWishlist={toggleWishlist}
        onAddToBag={addToBag}
        onClose={() => setOrbitProduct(null)}
      />

      <BagDrawer
        open={bagOpen}
        items={bagItems}
        onUpdateQuantity={updateBagQuantity}
        onRemoveItem={removeBagItem}
        onClose={() => setBagOpen(false)}
      />
    </div>
  );
}
