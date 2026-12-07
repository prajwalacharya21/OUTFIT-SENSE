import {
  Heart,
  Pause,
  Play,
  Rotate3d,
  Share2,
  ShoppingBag,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { formatInr } from '../lib/format';

function getSectorLabel(deg, totalAngles) {
  if (totalAngles <= 1) return 'Studio Front';
  if (deg < 90 || deg >= 300) return 'Front Silhouette';
  if (deg >= 90 && deg < 210) return 'Three-Quarter Movement';
  return 'Back & Seams View';
}

export function OrbitViewerModal({
  product,
  wishlisted,
  onToggleWishlist,
  onAddToBag,
  onClose,
}) {
  const [angleDeg, setAngleDeg] = useState(0);
  const [pitchDeg, setPitchDeg] = useState(0);
  const [autoOrbit, setAutoOrbit] = useState(true);
  const [zoomed, setZoomed] = useState(false);
  const [selectedSize, setSelectedSize] = useState(
    () => product?.variants?.[0]?.size?.code || 'M',
  );
  const [shareNote, setShareNote] = useState('');
  const [addedConfirm, setAddedConfirm] = useState(false);

  const draggingRef = useRef(false);
  const lastPointRef = useRef({ x: 0, y: 0 });

  useEffect(() => {
    if (!product) return undefined;
    function onKeyDown(e) {
      if (e.key === 'Escape') onClose();
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [product, onClose]);

  useEffect(() => {
    if (!product || !autoOrbit) return undefined;
    let rafId;
    let lastTs = performance.now();

    function tick(now) {
      const dt = Math.min(50, now - lastTs);
      lastTs = now;
      if (!draggingRef.current) {
        setAngleDeg((prev) => (prev + dt * 0.032) % 360);
      }
      rafId = window.requestAnimationFrame(tick);
    }

    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [product, autoOrbit]);

  if (!product) return null;

  const images = product.images?.length
    ? product.images
    : [{ public_url: '/ai-catalog/warm-ivory-linen-tiered-maxi-dress/1-front.jpg', alt_text: product.title }];

  const normalizedAngle = ((angleDeg % 360) + 360) % 360;
  const activeImgIdx =
    images.length === 1
      ? 0
      : Math.floor((normalizedAngle / 360) * images.length) % images.length;
  const currentImg = images[activeImgIdx] || images[0];

  // Subtle realistic 3D card sway synced with sector transitions (never flips upside down/backwards)
  const sectorSpan = 360 / images.length;
  const sectorProgress = (normalizedAngle % sectorSpan) / sectorSpan - 0.5;
  const visualRotateY = sectorProgress * 22;

  function handlePointerDown(e) {
    draggingRef.current = true;
    setAutoOrbit(false);
    lastPointRef.current = { x: e.clientX, y: e.clientY };
  }

  function handlePointerMove(e) {
    if (!draggingRef.current) return;
    const dx = e.clientX - lastPointRef.current.x;
    const dy = e.clientY - lastPointRef.current.y;
    lastPointRef.current = { x: e.clientX, y: e.clientY };

    setAngleDeg((prev) => (prev + dx * 0.8 + 360) % 360);
    setPitchDeg((prev) => Math.max(-10, Math.min(10, prev - dy * 0.25)));
  }

  function handlePointerUp() {
    draggingRef.current = false;
    setPitchDeg(0);
  }

  async function handleShare() {
    const shareUrl = `${window.location.origin}/?piece=${encodeURIComponent(product.slug)}`;
    try {
      if (navigator.clipboard) {
        await navigator.clipboard.writeText(shareUrl);
        setShareNote('Link copied');
      } else {
        setShareNote('Share ready');
      }
    } catch {
      setShareNote('Ready');
    }
    window.setTimeout(() => setShareNote(''), 1800);
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`360 degree interactive viewer for ${product.title}`}
      className="fixed inset-0 z-50 flex flex-col justify-between bg-[radial-gradient(circle_at_50%_35%,#FAF7F2_0%,#E6DBCA_62%,#D7C7B0_100%)] px-4 py-5 sm:px-8"
    >
      {/* Top Bar */}
      <div className="mx-auto flex w-full max-w-5xl items-center justify-between gap-4">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-widest text-[var(--os-champagne-700)]">
            OUTFIT SENSE • 360° Spatial Atelier
          </p>
          <h2 className="font-display text-2xl font-semibold text-[var(--os-charcoal-900)] sm:text-3xl">
            {product.title}
          </h2>
        </div>

        <div className="flex items-center gap-3">
          <div className="hidden text-right sm:block">
            <p className="text-sm font-bold text-[var(--os-charcoal-900)]">
              {formatInr(product.discount_price || product.selling_price)}
            </p>
            <p className="text-[11px] text-[var(--os-stone-600)]">
              {Math.round(normalizedAngle)}° • {getSectorLabel(normalizedAngle, images.length)}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close 360 degree viewer"
            className="os-glass-surface inline-flex h-11 w-11 items-center justify-center rounded-full text-[var(--os-charcoal-900)] hover:scale-105"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* Central Drag-to-Orbit 3D Stage (matches MODEL.mp4 00:06-00:09) */}
      <div
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        onPointerLeave={handlePointerUp}
        className="os-perspective-stage relative mx-auto my-2 flex w-full max-w-4xl flex-1 cursor-grab select-none items-center justify-center active:cursor-grabbing"
      >
        {/* 3D Perspective Orbital Ellipse Ring */}
        <div
          aria-hidden="true"
          className="os-orbit-ring pointer-events-none absolute h-[280px] w-[320px] rounded-full border-2 border-[var(--os-champagne-500)]/65 shadow-[0_0_40px_rgba(197,164,109,0.35)] sm:h-[360px] sm:w-[460px]"
        />

        {/* Degree pill marker along ring */}
        <div className="os-glass-surface pointer-events-none absolute bottom-6 z-20 inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-semibold text-[var(--os-charcoal-900)]">
          <Rotate3d className="h-3.5 w-3.5 text-[var(--os-champagne-700)]" aria-hidden="true" />
          <span>Drag to rotate • {Math.round(normalizedAngle)}°</span>
        </div>

        {/* Floating Garment Viewport */}
        <div
          className="os-preserve-3d relative z-10 flex h-[370px] w-[265px] items-center justify-center overflow-hidden rounded-[2rem] border border-[var(--os-white)]/80 bg-[var(--os-ivory-50)] shadow-[0_32px_64px_-20px_rgba(31,31,35,0.28)] transition-transform duration-150 ease-out sm:h-[460px] sm:w-[335px]"
          style={{
            transform: `rotateY(${visualRotateY}deg) rotateX(${pitchDeg}deg) scale(${zoomed ? 1.18 : 1})`,
          }}
        >
          <img
            src={currentImg.public_url}
            alt={currentImg.alt_text || product.title}
            draggable={false}
            className="h-full w-full object-cover object-top"
          />
        </div>
      </div>

      {/* Angle Scrubber + Thumbnail Sectors */}
      <div className="mx-auto flex w-full max-w-3xl flex-col items-center gap-3">
        <div className="flex w-full max-w-md items-center gap-3">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-[var(--os-stone-600)]">
            0°
          </span>
          <input
            type="range"
            min={0}
            max={359}
            value={Math.round(normalizedAngle)}
            onChange={(e) => {
              setAutoOrbit(false);
              setAngleDeg(Number(e.target.value));
            }}
            aria-label="360 degree rotation angle"
            className="h-1.5 flex-1 cursor-pointer accent-[var(--os-charcoal-900)]"
          />
          <span className="text-[11px] font-semibold uppercase tracking-wider text-[var(--os-stone-600)]">
            360°
          </span>
        </div>

        {/* Bottom Floating Pill Toolbar (mirrors MODEL.mp4 00:06-00:10) */}
        <div className="os-glass-surface flex flex-wrap items-center justify-center gap-2 rounded-full px-4 py-2 sm:gap-3">
          <button
            type="button"
            onClick={() => setAutoOrbit((v) => !v)}
            className="inline-flex h-9 items-center gap-1.5 rounded-full bg-[var(--os-white)]/80 px-3 text-xs font-semibold text-[var(--os-charcoal-900)] hover:bg-[var(--os-white)]"
          >
            {autoOrbit ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
            <span>{autoOrbit ? 'Pause Orbit' : 'Auto Orbit'}</span>
          </button>

          <button
            type="button"
            onClick={() => setZoomed((z) => !z)}
            aria-label={zoomed ? 'Zoom out garment' : 'Zoom in garment'}
            className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-[var(--os-white)]/80 text-[var(--os-charcoal-900)] hover:bg-[var(--os-white)]"
          >
            {zoomed ? <ZoomOut className="h-4 w-4" /> : <ZoomIn className="h-4 w-4" />}
          </button>

          <button
            type="button"
            onClick={() => onToggleWishlist(product.id)}
            aria-label={wishlisted ? 'Remove from wishlist' : 'Save to wishlist'}
            className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-[var(--os-white)]/80 text-[var(--os-charcoal-900)] hover:bg-[var(--os-white)]"
          >
            <Heart
              className={`h-4 w-4 ${wishlisted ? 'fill-[var(--os-error)] text-[var(--os-error)]' : ''}`}
            />
          </button>

          <button
            type="button"
            onClick={handleShare}
            aria-label="Share garment link"
            className="inline-flex h-9 items-center gap-1 rounded-full bg-[var(--os-white)]/80 px-3 text-xs font-semibold text-[var(--os-charcoal-900)] hover:bg-[var(--os-white)]"
          >
            <Share2 className="h-3.5 w-3.5" />
            {shareNote && <span>{shareNote}</span>}
          </button>

          <div className="flex items-center gap-1 pl-1">
            {(product.variants?.length
              ? product.variants.map((v) => v.size?.code).filter(Boolean)
              : ['S', 'M', 'L']
            ).map((sz) => (
              <button
                key={sz}
                type="button"
                onClick={() => setSelectedSize(sz)}
                className={`h-8 min-w-8 rounded-full px-2 text-xs font-semibold ${
                  selectedSize === sz
                    ? 'bg-[var(--os-charcoal-900)] text-[var(--os-ivory-50)]'
                    : 'bg-[var(--os-white)]/70 text-[var(--os-charcoal-700)]'
                }`}
              >
                {sz}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => {
              onAddToBag(product, selectedSize);
              setAddedConfirm(true);
              window.setTimeout(() => setAddedConfirm(false), 1500);
            }}
            className="inline-flex h-9 items-center gap-1.5 rounded-full bg-[var(--os-charcoal-900)] px-4 text-xs font-semibold text-[var(--os-ivory-50)] hover:bg-[var(--os-charcoal-700)]"
          >
            <ShoppingBag className="h-3.5 w-3.5" />
            <span>{addedConfirm ? 'Added ✓' : 'Add to Bag'}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
