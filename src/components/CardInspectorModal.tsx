import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Calendar,
  Compass,
  Heart,
  Layers,
  ScanBarcode,
  Sparkles,
  Star,
  X,
} from 'lucide-react';
import { PACK_THEMES } from '../data/packThemes';
import type { OwnedCard, PullRecord } from '../types/tcg';
import { RARITY_META } from '../utils/rarity';

interface CardInspectorModalProps {
  entry: OwnedCard | null;
  isFavorite: boolean;
  isBuddy: boolean;
  onToggleFavorite: (cardId: string) => void;
  onToggleBuddy: (cardId: string) => void;
  onClose: () => void;
}

function formatPullSource(pull: PullRecord): string {
  if (pull.packSource === 'mission') return '🏆 Daily Mission Reward';
  if (pull.packSource === 'fusion') return '✨ Duplicate Fusion';
  if (pull.packSource === 'quiz') return '🧠 Quiz Streak Bonus';
  if (pull.itemLabel) return `${pull.itemLabel} · #${pull.barcode}`;
  return `#${pull.barcode}`;
}

interface TiltState {
  rx: number;
  ry: number;
  px: number;
  py: number;
  active: boolean;
}

const DEFAULT_TILT: TiltState = {
  rx: 0,
  ry: 0,
  px: 50,
  py: 50,
  active: false,
};

export function CardInspectorModal({
  entry,
  isFavorite,
  isBuddy,
  onToggleFavorite,
  onToggleBuddy,
  onClose,
}: CardInspectorModalProps) {
  const [tilt, setTilt] = useState<TiltState>(DEFAULT_TILT);
  const [gyroEnabled, setGyroEnabled] = useState(false);
  const [imgError, setImgError] = useState(false);
  const cardRef = useRef<HTMLDivElement | null>(null);
  const draggingRef = useRef(false);

  useEffect(() => {
    setTilt(DEFAULT_TILT);
    setImgError(false);
  }, [entry?.card.id]);

  // Listen to DeviceOrientationEvent when supported (Android + iOS after permission)
  useEffect(() => {
    if (!entry) return;
    if (typeof window === 'undefined' || !('DeviceOrientationEvent' in window)) return;

    const handleOrientation = (e: DeviceOrientationEvent) => {
      if (draggingRef.current) return;
      if (e.beta === null || e.gamma === null) return;
      // Normalize natural phone viewing angle (~45deg beta)
      const normY = Math.max(-1, Math.min(1, (e.beta - 45) / 35));
      const normX = Math.max(-1, Math.min(1, e.gamma / 35));
      setTilt({
        rx: -normY * 16,
        ry: normX * 16,
        px: 50 + normX * 42,
        py: 50 + normY * 42,
        active: true,
      });
    };

    const needsExplicitPermission =
      typeof (DeviceOrientationEvent as unknown as { requestPermission?: () => Promise<string> })
        .requestPermission === 'function';

    if (!needsExplicitPermission || gyroEnabled) {
      window.addEventListener('deviceorientation', handleOrientation);
      return () => window.removeEventListener('deviceorientation', handleOrientation);
    }
  }, [entry, gyroEnabled]);

  const requestIosGyro = async () => {
    try {
      const req = (
        DeviceOrientationEvent as unknown as {
          requestPermission?: () => Promise<'granted' | 'denied'>;
        }
      ).requestPermission;
      if (typeof req === 'function') {
        const res = await req();
        if (res === 'granted') {
          setGyroEnabled(true);
        }
      }
    } catch {
      // Ignore if declined
    }
  };

  const updateTiltFromPointer = (clientX: number, clientY: number) => {
    const el = cardRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const x = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
    const y = Math.max(0, Math.min(1, (clientY - rect.top) / rect.height));
    const ry = (x - 0.5) * 34;
    const rx = (0.5 - y) * 34;
    setTilt({
      rx,
      ry,
      px: x * 100,
      py: y * 100,
      active: true,
    });
  };

  const supportsIosGyroButton =
    typeof window !== 'undefined' &&
    'DeviceOrientationEvent' in window &&
    typeof (DeviceOrientationEvent as unknown as { requestPermission?: () => Promise<string> })
      .requestPermission === 'function' &&
    !gyroEnabled;

  return (
    <AnimatePresence>
      {entry && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
          className="fixed inset-0 z-50 flex flex-col items-center justify-start overflow-y-auto bg-slate-950/92 px-4 pb-10 pt-[max(1.25rem,env(safe-area-inset-top))] backdrop-blur-xl"
        >
          <div
            className="w-full max-w-md"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Top Bar */}
            <div className="mb-4 flex items-center justify-between">
              <span
                className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-bold ${
                  RARITY_META[entry.card.rarityTier].badgeClass
                }`}
              >
                {RARITY_META[entry.card.rarityTier].isHit && (
                  <Sparkles className="h-3.5 w-3.5" />
                )}
                {entry.card.rarity}
              </span>

              <div className="flex items-center gap-2">
                {supportsIosGyroButton && (
                  <button
                    type="button"
                    onClick={requestIosGyro}
                    className="flex items-center gap-1 rounded-full border border-sky-400/40 bg-sky-500/15 px-3 py-1.5 text-[11px] font-bold text-sky-200"
                  >
                    <Compass className="h-3.5 w-3.5" />
                    Enable Tilt
                  </button>
                )}
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Close card inspector"
                  className="rounded-full border border-slate-700 bg-slate-900 p-2 text-slate-300 hover:text-white"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            {/* Interactive 3D Card Stage */}
            <div className="card-3d-stage mx-auto flex w-full max-w-[300px] flex-col items-center">
              <motion.div
                ref={cardRef}
                initial={{ scale: 0.85, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                exit={{ scale: 0.88, opacity: 0 }}
                transition={{ type: 'spring', stiffness: 320, damping: 26 }}
                onPointerDown={(e) => {
                  draggingRef.current = true;
                  e.currentTarget.setPointerCapture(e.pointerId);
                  updateTiltFromPointer(e.clientX, e.clientY);
                }}
                onPointerMove={(e) => {
                  if (draggingRef.current || e.pointerType === 'mouse') {
                    updateTiltFromPointer(e.clientX, e.clientY);
                  }
                }}
                onPointerUp={() => {
                  draggingRef.current = false;
                  setTilt(DEFAULT_TILT);
                }}
                onPointerLeave={() => {
                  if (!draggingRef.current) setTilt(DEFAULT_TILT);
                }}
                onPointerCancel={() => {
                  draggingRef.current = false;
                  setTilt(DEFAULT_TILT);
                }}
                style={
                  {
                    '--rx': `${tilt.rx.toFixed(2)}deg`,
                    '--ry': `${tilt.ry.toFixed(2)}deg`,
                    '--px': `${tilt.px.toFixed(1)}%`,
                    '--py': `${tilt.py.toFixed(1)}%`,
                    '--glare-opacity': tilt.active ? 0.65 : 0.16,
                    '--foil-opacity': tilt.active
                      ? RARITY_META[entry.card.rarityTier].isHit
                        ? 0.72
                        : 0.22
                      : RARITY_META[entry.card.rarityTier].isHit
                        ? 0.34
                        : 0,
                  } as React.CSSProperties
                }
                className="card-3d-surface relative aspect-[2.5/3.5] w-full cursor-grab overflow-hidden rounded-[9%] bg-slate-900 shadow-[0_28px_60px_-14px_rgba(0,0,0,0.85)] ring-1 ring-white/25 active:cursor-grabbing"
              >
                {!imgError ? (
                  <img
                    src={entry.card.images.large || entry.card.images.small}
                    alt={entry.card.name}
                    draggable={false}
                    onError={() => setImgError(true)}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <div className="flex h-full w-full flex-col items-center justify-center bg-slate-800 p-6 text-center">
                    <p className="font-display text-2xl font-bold text-white">
                      {entry.card.name}
                    </p>
                    <p className="mt-2 text-sm text-amber-300">{entry.card.rarity}</p>
                  </div>
                )}

                {/* Dynamic Holographic Foil Layer */}
                <div className="card-3d-holo-foil pointer-events-none absolute inset-0" />

                {/* Dynamic Specular Light Glare */}
                <div className="card-3d-glare pointer-events-none absolute inset-0" />
              </motion.div>

              <p className="mt-3 text-[11px] font-medium text-slate-400">
                Drag across the card to tilt &amp; see the foil shimmer
              </p>
            </div>

            {/* Metadata & Provenance Card */}
            <div className="mt-4 space-y-3 rounded-3xl border border-slate-800 bg-slate-900/90 p-4">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h2 className="font-display text-2xl font-bold text-white">
                    {entry.card.name}
                  </h2>
                  <p className="text-xs font-medium text-slate-400">
                    {entry.card.set.name} · #{entry.card.number}
                    {entry.card.set.printedTotal ? `/${entry.card.set.printedTotal}` : ''}
                    {entry.card.artist ? ` · Art by ${entry.card.artist}` : ''}
                  </p>
                </div>
                {entry.count > 1 && (
                  <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-amber-400/40 bg-amber-400/15 px-2.5 py-1 text-xs font-extrabold text-amber-300">
                    <Layers className="h-3.5 w-3.5" />×{entry.count}
                  </span>
                )}
              </div>

              {/* Type, HP & Favorite / Buddy Actions */}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-1.5">
                  {(entry.card.types || []).map((type) => (
                    <span
                      key={type}
                      className="rounded-full border border-slate-700 bg-slate-800 px-2.5 py-0.5 text-[11px] font-bold text-slate-200"
                    >
                      {type}
                    </span>
                  ))}
                  {entry.card.hp && (
                    <span className="rounded-full border border-rose-500/30 bg-rose-500/10 px-2.5 py-0.5 text-[11px] font-bold text-rose-300">
                      HP {entry.card.hp}
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => onToggleFavorite(entry.card.id)}
                    className={`flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-bold transition active:scale-95 ${
                      isFavorite
                        ? 'border-rose-400/60 bg-rose-500/20 text-rose-200'
                        : 'border-slate-700 bg-slate-800 text-slate-300 hover:border-rose-400/40'
                    }`}
                  >
                    <Heart
                      className={`h-3.5 w-3.5 ${
                        isFavorite ? 'fill-rose-400 text-rose-400' : ''
                      }`}
                    />
                    {isFavorite ? 'Favorited' : 'Favorite'}
                  </button>
                  <button
                    type="button"
                    onClick={() => onToggleBuddy(entry.card.id)}
                    className={`flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-bold transition active:scale-95 ${
                      isBuddy
                        ? 'border-amber-400/70 bg-amber-400/20 text-amber-200'
                        : 'border-slate-700 bg-slate-800 text-slate-300 hover:border-amber-400/40'
                    }`}
                  >
                    <Star
                      className={`h-3.5 w-3.5 ${
                        isBuddy ? 'fill-amber-400 text-amber-400' : ''
                      }`}
                    />
                    {isBuddy ? 'Buddy' : 'Set Buddy'}
                  </button>
                </div>
              </div>

              {/* Pull Provenance */}
              <div className="border-t border-slate-800 pt-3">
                <p className="mb-2 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                  Pulled From
                </p>
                <div className="space-y-1.5">
                  {entry.pulls.slice(0, 4).map((pull, idx) => (
                    <div
                      key={`${pull.barcode}-${pull.pulledAt}-${idx}`}
                      className="flex items-center justify-between gap-2 rounded-xl bg-slate-950/70 px-3 py-2 text-xs"
                    >
                      <div className="flex min-w-0 items-center gap-2 text-slate-300">
                        <ScanBarcode className="h-3.5 w-3.5 shrink-0 text-amber-400" />
                        <span className="truncate font-semibold">
                          {formatPullSource(pull)}
                        </span>
                        <span className="hidden shrink-0 text-[10px] text-slate-500 sm:inline">
                          ({PACK_THEMES[pull.packTheme]?.name || pull.packTheme})
                        </span>
                      </div>
                      <span className="inline-flex shrink-0 items-center gap-1 text-[11px] text-slate-400">
                        <Calendar className="h-3 w-3" />
                        {new Date(pull.pulledAt).toLocaleDateString()}
                      </span>
                    </div>
                  ))}
                  {entry.pulls.length > 4 && (
                    <p className="text-center text-[11px] text-slate-500">
                      +{entry.pulls.length - 4} more pulls
                    </p>
                  )}
                </div>
              </div>
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
