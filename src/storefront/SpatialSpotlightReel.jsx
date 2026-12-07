import { ChevronLeft, ChevronRight, Pause, Play, Rotate3d } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';

const REEL_SCENES = [
  { id: 'editorial', label: '01 Editorial', durationMs: 3200 },
  { id: 'rack', label: '02 3D Rack', durationMs: 3200 },
  { id: 'orbit', label: '03 360° Spin', durationMs: 4200 },
];

const CURATED_PARALLAX_SHOWCASE = [
  {
    id: 'spotlight-ivory-maxi',
    slug: 'warm-ivory-linen-tiered-maxi-dress',
    title: 'Warm Ivory Linen Tiered Maxi Dress',
    tag: 'Maxi Dress',
    sizes: 'XS–XXL',
    frames: [
      '/ai-catalog/warm-ivory-linen-tiered-maxi-dress/1-front.jpg',
      '/ai-catalog/warm-ivory-linen-tiered-maxi-dress/2-side.jpg',
      '/ai-catalog/warm-ivory-linen-tiered-maxi-dress/3-back.jpg',
    ],
  },
  {
    id: 'spotlight-navy-hoodie',
    slug: 'mens-midnight-navy-signature-hoodie',
    title: 'Midnight Navy Signature Hoodie',
    tag: "Men's Hoodie",
    sizes: 'S–XXL',
    frames: ['/ref-catalog/mens-midnight-navy-signature-hoodie/1-front.jpg'],
  },
  {
    id: 'spotlight-rosewood-midi',
    slug: 'rosewood-wrap-belt-midi-dress',
    title: 'Rosewood Wrap Belt Midi Dress',
    tag: 'Midi Dress',
    sizes: 'XS–XL',
    frames: [
      '/ai-catalog/rosewood-wrap-belt-midi-dress/1-front.jpg',
      '/ai-catalog/rosewood-wrap-belt-midi-dress/2-side.jpg',
      '/ai-catalog/rosewood-wrap-belt-midi-dress/3-back.jpg',
    ],
  },
  {
    id: 'spotlight-burgundy-hoodie',
    slug: 'mens-burgundy-heavyweight-fleece-hoodie',
    title: 'Burgundy Heavyweight Fleece Hoodie',
    tag: "Men's Hoodie",
    sizes: 'S–XXL',
    frames: ['/ref-catalog/mens-burgundy-heavyweight-fleece-hoodie/1-front.jpg'],
  },
  {
    id: 'spotlight-emerald-maxi',
    slug: 'emerald-breeze-pleated-maxi-dress',
    title: 'Emerald Breeze Pleated Maxi Dress',
    tag: 'Maxi Dress',
    sizes: 'XS–XL',
    frames: [
      '/ai-catalog/emerald-breeze-pleated-maxi-dress/1-front.jpg',
      '/ai-catalog/emerald-breeze-pleated-maxi-dress/2-side.jpg',
    ],
  },
  {
    id: 'spotlight-ivory-hoodie',
    slug: 'mens-arctic-ivory-nordic-hoodie-set',
    title: 'Arctic Ivory Nordic Hoodie Set',
    tag: "Men's Hoodie",
    sizes: 'S–XXL',
    frames: ['/ref-catalog/mens-arctic-ivory-nordic-hoodie-set/1-front.jpg'],
  },
  {
    id: 'spotlight-navy-anarkali',
    slug: 'royal-navy-pearl-zari-anarkali-suit',
    title: 'Royal Navy Pearl Zari Anarkali Suit',
    tag: 'Festive Dress',
    sizes: 'XS–XXL',
    frames: ['/ref-catalog/royal-navy-pearl-zari-anarkali-suit/1-front.jpg'],
  },
];

export function SpatialSpotlightReel({
  featuredProduct,
  showcaseProducts = [],
  onOpenOrbit,
}) {
  const [outfitIdx, setOutfitIdx] = useState(0);
  const [sceneIndex, setSceneIndex] = useState(0);
  const [orbitFrameIdx, setOrbitFrameIdx] = useState(0);
  const [playing, setPlaying] = useState(true);

  const stageRef = useRef(null);
  const pointerTargetRef = useRef({ x: 0, y: 0, active: false });
  const currentRef = useRef({ x: 0, y: 0 });

  // Merge curated 7-item Dress + Hoodie showcase with live product objects when available
  const playlist = useMemo(() => {
    const allLive = showcaseProducts || [];
    return CURATED_PARALLAX_SHOWCASE.map((slot, idx) => {
      const matched =
        allLive.find(
          (p) =>
            p.slug === slot.slug ||
            p.title?.toLowerCase().includes(slot.title.split(' ').slice(0, 2).join(' ').toLowerCase()),
        ) || (idx === 0 ? featuredProduct : null);

      const liveImgs = (matched?.images || []).map((i) => i.public_url).filter(Boolean);
      const frames = liveImgs.length > 0 ? liveImgs : slot.frames;

      return {
        ...slot,
        title: matched?.title || slot.title,
        tag: matched?.category?.name || slot.tag,
        frames,
        product: matched || {
          id: slot.id,
          slug: slot.slug,
          title: slot.title,
          selling_price: 2990,
          images: frames.map((public_url, i) => ({
            id: `${slot.id}-img-${i}`,
            public_url,
            is_primary: i === 0,
          })),
          variants: [
            { id: `${slot.id}-s`, stock_quantity: 8, size: { code: 'S' } },
            { id: `${slot.id}-m`, stock_quantity: 12, size: { code: 'M' } },
            { id: `${slot.id}-l`, stock_quantity: 10, size: { code: 'L' } },
          ],
        },
      };
    });
  }, [showcaseProducts, featuredProduct]);

  const activeOutfit = playlist[outfitIdx % playlist.length];
  const prevOutfit = playlist[(outfitIdx - 1 + playlist.length) % playlist.length];
  const nextOutfit = playlist[(outfitIdx + 1) % playlist.length];
  const orbitFrames = activeOutfit.frames;

  // Choreographed loop across scenes and through all 7 Dresses + Hoodies
  useEffect(() => {
    if (!playing) return undefined;
    const currentDuration = REEL_SCENES[sceneIndex]?.durationMs || 3200;
    const timer = window.setTimeout(() => {
      if (sceneIndex === REEL_SCENES.length - 1) {
        setSceneIndex(0);
        setOutfitIdx((prev) => (prev + 1) % playlist.length);
      } else {
        setSceneIndex((prev) => prev + 1);
      }
    }, currentDuration);
    return () => window.clearTimeout(timer);
  }, [playing, sceneIndex, playlist.length]);

  useEffect(() => {
    if (!playing || sceneIndex !== 2 || orbitFrames.length <= 1) {
      setOrbitFrameIdx(0);
      return undefined;
    }
    const interval = window.setInterval(() => {
      setOrbitFrameIdx((prev) => (prev + 1) % orbitFrames.length);
    }, Math.max(950, Math.floor(4000 / orbitFrames.length)));
    return () => window.clearInterval(interval);
  }, [playing, sceneIndex, orbitFrames.length]);

  // Smooth spring-damped 60fps 3D Parallax loop via CSS custom properties
  useEffect(() => {
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    if (prefersReduced) return undefined;

    let rafId;
    const startTs = performance.now();

    function step(now) {
      const t = (now - startTs) / 1000;
      const target = pointerTargetRef.current.active
        ? pointerTargetRef.current
        : playing
          ? {
              x: Math.sin(t * 0.85) * 0.56,
              y: Math.cos(t * 0.65) * 0.38,
            }
          : { x: 0, y: 0 };

      currentRef.current.x += (target.x - currentRef.current.x) * 0.065;
      currentRef.current.y += (target.y - currentRef.current.y) * 0.065;

      const px = currentRef.current.x;
      const py = currentRef.current.y;

      if (stageRef.current) {
        stageRef.current.style.setProperty('--os-px', px.toFixed(4));
        stageRef.current.style.setProperty('--os-py', py.toFixed(4));
        stageRef.current.style.setProperty('--os-rx', (-py * 8.5).toFixed(3));
        stageRef.current.style.setProperty('--os-ry', (px * 10.5).toFixed(3));
      }

      rafId = window.requestAnimationFrame(step);
    }

    rafId = window.requestAnimationFrame(step);
    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, [playing]);

  function handlePointerMove(e) {
    const rect = e.currentTarget.getBoundingClientRect();
    const normX = Math.max(-1, Math.min(1, ((e.clientX - rect.left) / rect.width - 0.5) * 2));
    const normY = Math.max(-1, Math.min(1, ((e.clientY - rect.top) / rect.height - 0.5) * 2));
    pointerTargetRef.current = { x: normX, y: normY, active: true };
  }

  function handlePointerLeave() {
    pointerTargetRef.current = { x: 0, y: 0, active: false };
  }

  function handleSelectOutfit(nextIndex) {
    setOutfitIdx((nextIndex + playlist.length) % playlist.length);
    setOrbitFrameIdx(0);
  }

  const scene = REEL_SCENES[sceneIndex];
  const playStyle = { animationPlayState: playing ? 'running' : 'paused' };

  return (
    <div
      ref={stageRef}
      role="region"
      aria-label="OUTFIT SENSE 3D spatial fashion reel"
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
      onClick={() => {
        if (onOpenOrbit) onOpenOrbit(activeOutfit.product);
      }}
      className="os-parallax-stage group relative aspect-[3/4] cursor-pointer overflow-hidden rounded-2xl border border-[var(--os-champagne-500)]/50 bg-[#27201b] shadow-2xl"
      style={{
        '--os-px': 0,
        '--os-py': 0,
        '--os-rx': 0,
        '--os-ry': 0,
        perspective: '1100px',
        transformStyle: 'preserve-3d',
        ...playStyle,
      }}
    >
      {/* LAYER 1 (BACK PLANE, -36px Z): Warm architectural luxury dressing wardrobe */}
      <div
        aria-hidden="true"
        className="os-parallax-back pointer-events-none absolute -inset-4 bg-[radial-gradient(circle_at_50%_22%,rgba(232,216,192,0.52),rgba(60,46,36,0.92)_62%,#1d1814_100%)]"
      >
        <div className="h-full w-full bg-[linear-gradient(90deg,rgba(197,164,109,0.1)_1px,transparent_1px),linear-gradient(180deg,rgba(255,255,255,0.08)_0%,transparent_48%,rgba(0,0,0,0.55)_100%)] bg-[length:30px_100%,100%_100%]" />
      </div>

      {/* LAYER 2 (MID-BACK PLANE, -12px Z): Floating warm studio spotlight halo */}
      <div
        aria-hidden="true"
        className="os-parallax-mid pointer-events-none absolute inset-x-4 top-8 h-52 rounded-full bg-[radial-gradient(circle,rgba(250,247,242,0.34),transparent_70%)] blur-xl"
      />

      {/* LAYER 3 (SUBJECT PLANE, +28px Z): 3-Scene MODEL.mp4 Choreographed Showcase */}
      <div className="os-parallax-hero os-preserve-3d absolute inset-0">
        {/* SCENE 1: Editorial Zoom Portrait (MODEL.mp4 00:00) */}
        <div
          className={`absolute inset-0 transition-all duration-1000 ease-[cubic-bezier(0.22,1,0.36,1)] ${
            sceneIndex === 0 ? 'scale-100 opacity-100' : 'pointer-events-none scale-105 opacity-0'
          }`}
        >
          <img
            key={`editorial-${activeOutfit.id}-${sceneIndex === 0 ? 'active' : 'idle'}`}
            src={orbitFrames[0]}
            alt={activeOutfit.title}
            className="os-reel-editorial-zoom h-full w-full object-cover object-top"
            style={playStyle}
          />
          <div
            aria-hidden="true"
            className="os-reel-sheen pointer-events-none absolute inset-y-0 left-0 w-1/2 bg-gradient-to-r from-transparent via-white/25 to-transparent"
            style={playStyle}
          />
        </div>

        {/* SCENE 2: Floating 3D Spatial Rack Cards (Dresses + Hoodies gliding in 3D space) */}
        <div
          className={`os-preserve-3d absolute inset-0 flex items-center justify-center px-3 transition-all duration-1000 ease-[cubic-bezier(0.22,1,0.36,1)] ${
            sceneIndex === 1 ? 'scale-100 opacity-100' : 'pointer-events-none scale-95 opacity-0'
          }`}
        >
          {/* Left gliding glass card (previous dress/hoodie) */}
          <div
            key={`rack-l-${activeOutfit.id}-${sceneIndex === 1 ? 'active' : 'idle'}`}
            className="os-reel-rack-left os-glass-surface absolute h-[58%] w-[46%] overflow-hidden rounded-xl p-1.5"
            style={playStyle}
          >
            <img
              src={prevOutfit.frames[0]}
              alt={prevOutfit.title}
              className="h-full w-full rounded-lg object-cover object-top"
            />
          </div>

          {/* Right gliding glass card (next dress/hoodie) */}
          <div
            key={`rack-r-${activeOutfit.id}-${sceneIndex === 1 ? 'active' : 'idle'}`}
            className="os-reel-rack-right os-glass-surface absolute h-[58%] w-[46%] overflow-hidden rounded-xl p-1.5"
            style={playStyle}
          >
            <img
              src={nextOutfit.frames[0]}
              alt={nextOutfit.title}
              className="h-full w-full rounded-lg object-cover object-top"
            />
          </div>

          {/* Center spotlight glass card */}
          <div
            key={`rack-c-${activeOutfit.id}-${sceneIndex === 1 ? 'active' : 'idle'}`}
            className="os-reel-rack-center os-glass-surface relative z-10 flex h-[68%] w-[60%] flex-col overflow-hidden rounded-2xl p-2 shadow-2xl"
            style={playStyle}
          >
            <div className="relative flex-1 overflow-hidden rounded-xl bg-[var(--os-beige-100)]">
              <img
                src={activeOutfit.frames[0]}
                alt={activeOutfit.title}
                className="h-full w-full object-cover object-top"
              />
              <span className="absolute right-2 bottom-2 inline-flex items-center gap-1 rounded-full bg-[var(--os-charcoal-900)]/85 px-2 py-0.5 text-[9px] font-bold uppercase tracking-wider text-[var(--os-ivory-50)]">
                <Rotate3d className="h-2.5 w-2.5 text-[var(--os-champagne-500)]" aria-hidden="true" />
                360°
              </span>
            </div>
            <div className="mt-1.5 flex items-center justify-between px-1">
              <span className="truncate text-[10px] font-semibold text-[var(--os-charcoal-900)]">
                {activeOutfit.title}
              </span>
              <span className="text-[9px] font-bold text-[var(--os-champagne-700)]">{activeOutfit.sizes}</span>
            </div>
          </div>
        </div>

        {/* SCENE 3: 360° Studio Orbit Spin with Elliptical Gold Ring (MODEL.mp4 00:05 - 00:09) */}
        <div
          className={`os-preserve-3d absolute inset-0 flex flex-col items-center justify-center pt-5 pb-12 transition-all duration-1000 ease-[cubic-bezier(0.22,1,0.36,1)] ${
            sceneIndex === 2 ? 'scale-100 opacity-100' : 'pointer-events-none scale-95 opacity-0'
          }`}
        >
          <div
            className="os-reel-orbit-spin relative h-[74%] w-[78%] overflow-hidden rounded-2xl border border-[var(--os-champagne-500)]/55 bg-[var(--os-beige-100)] shadow-2xl"
            style={playStyle}
          >
            {orbitFrames.map((src, idx) => (
              <img
                key={`${activeOutfit.id}-${src}-${idx}`}
                src={src}
                alt={`${activeOutfit.title} angle ${idx + 1}`}
                className={`absolute inset-0 h-full w-full object-cover object-top transition-opacity duration-1000 ease-out ${
                  idx === orbitFrameIdx ? 'opacity-100' : 'opacity-0'
                }`}
              />
            ))}
            <span className="absolute top-2.5 left-2.5 inline-flex items-center gap-1 rounded-full bg-black/60 px-2.5 py-0.5 text-[9px] font-semibold uppercase tracking-widest text-white backdrop-blur">
              <Rotate3d className="h-3 w-3 text-[var(--os-champagne-500)]" aria-hidden="true" />
              {orbitFrames.length > 1
                ? orbitFrameIdx === 0
                  ? 'Front'
                  : orbitFrameIdx === 1
                    ? '3/4 Side'
                    : 'Back Fit'
                : '3D Studio'}
            </span>
          </div>

          {/* Glowing 3D Elliptical 360° Orbit Ring underneath garment */}
          <svg
            aria-hidden="true"
            viewBox="0 0 260 56"
            className="os-orbit-ring -mt-4 h-10 w-[86%] drop-shadow-[0_0_10px_rgba(197,164,109,0.85)]"
            style={playStyle}
          >
            <ellipse
              cx="130"
              cy="28"
              rx="116"
              ry="18"
              fill="none"
              stroke="#C5A46D"
              strokeWidth="2"
              strokeDasharray="6 4"
              opacity="0.95"
            />
            <circle
              cx={130 + Math.cos((orbitFrameIdx / Math.max(1, orbitFrames.length)) * Math.PI * 2) * 116}
              cy={28 + Math.sin((orbitFrameIdx / Math.max(1, orbitFrames.length)) * Math.PI * 2) * 18}
              r="5"
              fill="#FAF7F2"
              stroke="#C5A46D"
              strokeWidth="2"
            />
          </svg>
        </div>
      </div>

      {/* LAYER 4 (FOREGROUND SPECULAR GLARE + HUD, +48px Z) */}
      <div
        aria-hidden="true"
        className="os-parallax-glare pointer-events-none absolute inset-0 z-10"
      />

      {/* Top Reel HUD: Active Scene Pill + Play/Pause Button */}
      <div className="os-parallax-hud absolute inset-x-0 top-0 z-20 flex items-center justify-between gap-2 p-2.5">
        <div className="flex items-center gap-1.5">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-black/55 px-2.5 py-1 text-[9px] font-semibold uppercase tracking-widest text-[var(--os-ivory-50)] backdrop-blur-md">
            <span
              className={`h-1.5 w-1.5 rounded-full bg-[var(--os-champagne-500)] ${
                playing ? 'animate-pulse' : ''
              }`}
            />
            {scene.label}
          </span>
          <span className="rounded-full bg-black/45 px-2 py-1 text-[9px] font-semibold tracking-wider text-white/90 backdrop-blur-md">
            {outfitIdx + 1}/{playlist.length}
          </span>
        </div>

        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            setPlaying((p) => !p);
          }}
          aria-label={playing ? 'Pause spotlight animation' : 'Play spotlight animation'}
          className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-black/55 text-[var(--os-ivory-50)] backdrop-blur-md transition-transform hover:scale-105"
        >
          {playing ? <Pause className="h-3.5 w-3.5" aria-hidden="true" /> : <Play className="h-3.5 w-3.5" aria-hidden="true" />}
        </button>
      </div>

      {/* Mid Left/Right Outfit Switcher Arrows */}
      <button
        type="button"
        aria-label="Previous spotlight garment"
        onClick={(e) => {
          e.stopPropagation();
          handleSelectOutfit(outfitIdx - 1);
        }}
        className="os-parallax-hud absolute top-1/2 left-2 z-20 inline-flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-full bg-black/45 text-white opacity-80 backdrop-blur transition-opacity hover:bg-black/70 group-hover:opacity-100"
      >
        <ChevronLeft className="h-4 w-4" aria-hidden="true" />
      </button>
      <button
        type="button"
        aria-label="Next spotlight garment"
        onClick={(e) => {
          e.stopPropagation();
          handleSelectOutfit(outfitIdx + 1);
        }}
        className="os-parallax-hud absolute top-1/2 right-2 z-20 inline-flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-full bg-black/45 text-white opacity-80 backdrop-blur transition-opacity hover:bg-black/70 group-hover:opacity-100"
      >
        <ChevronRight className="h-4 w-4" aria-hidden="true" />
      </button>

      {/* Bottom Editorial Caption + 7-Garment Selector + Scene Selector */}
      <div className="os-parallax-hud absolute inset-x-0 bottom-0 z-20 bg-gradient-to-t from-black/85 via-black/50 to-transparent p-3 text-white">
        <div className="flex items-end justify-between gap-2">
          <div className="min-w-0">
            <p className="text-[10px] font-semibold uppercase tracking-widest text-[var(--os-champagne-500)]">
              Atelier Spotlight • {activeOutfit.tag}
            </p>
            <p className="truncate font-display text-base font-semibold">{activeOutfit.title}</p>
          </div>
          <div className="flex shrink-0 items-center gap-1" role="tablist" aria-label="Reel scenes">
            {REEL_SCENES.map((s, idx) => (
              <button
                key={s.id}
                type="button"
                role="tab"
                aria-selected={sceneIndex === idx}
                aria-label={`Jump to ${s.label}`}
                onClick={(e) => {
                  e.stopPropagation();
                  setSceneIndex(idx);
                }}
                className={`h-1.5 rounded-full transition-all ${
                  sceneIndex === idx
                    ? 'w-4 bg-[var(--os-champagne-500)]'
                    : 'w-1.5 bg-white/45 hover:bg-white/75'
                }`}
              />
            ))}
          </div>
        </div>

        {/* 7-Dress & Hoodie Quick Selector Dots */}
        <div className="mt-2 flex items-center gap-1.5">
          {playlist.map((item, idx) => (
            <button
              key={item.id}
              type="button"
              aria-label={`Spotlight ${item.title}`}
              onClick={(e) => {
                e.stopPropagation();
                handleSelectOutfit(idx);
              }}
              className={`h-1 flex-1 rounded-full transition-all ${
                idx === outfitIdx
                  ? 'bg-[var(--os-champagne-500)]'
                  : 'bg-white/30 hover:bg-white/60'
              }`}
            />
          ))}
        </div>
      </div>
    </div>
  );
}
