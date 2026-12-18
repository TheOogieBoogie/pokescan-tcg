import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Html5Qrcode,
  Html5QrcodeScannerState,
  Html5QrcodeSupportedFormats,
} from 'html5-qrcode';
import { AnimatePresence, motion } from 'framer-motion';
import {
  AlertTriangle,
  Camera,
  ChevronRight,
  Flashlight,
  FlashlightOff,
  Flame,
  Gift,
  Keyboard,
  RefreshCw,
  ShieldAlert,
  Sparkles,
  Star,
  X,
} from 'lucide-react';
import type {
  BoosterPack,
  DailyProgressState,
  OwnedCard,
  PoolHydrationProgress,
} from '../types/tcg';
import { unlockAudio } from '../utils/sound';
import { BoosterPackArt } from './BoosterPackArt';

export const QUICK_ITEM_TAGS = [
  '🥣 Cereal',
  '🍪 Snack',
  '🧸 Toy',
  '🥤 Drink',
  '📚 Book',
];

interface ScannerViewProps {
  paused: boolean;
  pendingPack: BoosterPack | null;
  poolCardCount: number;
  poolSource: 'api' | 'fallback';
  poolSyncing: boolean;
  poolProgress: PoolHydrationProgress;
  dailyProgress: DailyProgressState;
  buddyCard: OwnedCard | null;
  onBarcodeDetected: (barcode: string, itemLabel?: string) => void;
  onOpenPendingPack: () => void;
  onOpenPlayTab: () => void;
  onClaimMissionReward: (missionId: string) => void;
  onInspectBuddy: (entry: OwnedCard) => void;
}

const SUPPORTED_FORMATS = [
  Html5QrcodeSupportedFormats.UPC_A,
  Html5QrcodeSupportedFormats.UPC_E,
  Html5QrcodeSupportedFormats.EAN_13,
  Html5QrcodeSupportedFormats.EAN_8,
  Html5QrcodeSupportedFormats.CODE_128,
];

const READER_ELEMENT_ID = 'pokescan-qr-reader';
const DEBOUNCE_MS = 2500;

type CameraStatus = 'starting' | 'active' | 'error';

interface CameraErrorInfo {
  title: string;
  message: string;
  isHttpsIssue: boolean;
}

function classifyCameraError(err: unknown): CameraErrorInfo {
  const isSecure =
    typeof window !== 'undefined' &&
    (window.isSecureContext ||
      window.location.hostname === 'localhost' ||
      window.location.hostname === '127.0.0.1');

  if (!isSecure) {
    return {
      title: 'HTTPS Required for Camera',
      message:
        'Mobile browsers block live camera access over plain HTTP. Deploy over HTTPS (or open on localhost) to scan with your camera—or tap "Type Barcode" below!',
      isHttpsIssue: true,
    };
  }

  const msg = err instanceof Error ? err.message : String(err || '');
  const lower = msg.toLowerCase();

  if (
    lower.includes('permission') ||
    lower.includes('notallowed') ||
    lower.includes('denied')
  ) {
    return {
      title: 'Camera Permission Blocked',
      message:
        'Allow camera access in your browser settings to scan barcodes, or use "Type Barcode" below. Note: mobile browsers also require HTTPS.',
      isHttpsIssue: false,
    };
  }

  if (
    lower.includes('notfound') ||
    lower.includes('no camera') ||
    lower.includes('requested device')
  ) {
    return {
      title: 'No Rear Camera Detected',
      message:
        'We could not find a camera on this device. You can still type any product barcode below or use Simulate Scan in Parent Tools!',
      isHttpsIssue: false,
    };
  }

  return {
    title: 'Camera Unavailable',
    message:
      'Could not start the rear camera. Make sure no other app is using it and that the page is loaded over HTTPS—or tap "Type Barcode" below.',
    isHttpsIssue: false,
  };
}

export function ScannerView({
  paused,
  pendingPack,
  poolCardCount,
  poolSource,
  poolSyncing,
  poolProgress,
  dailyProgress,
  buddyCard,
  onBarcodeDetected,
  onOpenPendingPack,
  onOpenPlayTab,
  onClaimMissionReward,
  onInspectBuddy,
}: ScannerViewProps) {
  const [cameraStatus, setCameraStatus] = useState<CameraStatus>('starting');
  const [cameraError, setCameraError] = useState<CameraErrorInfo | null>(null);
  const [retryTick, setRetryTick] = useState(0);
  const [torchSupported, setTorchSupported] = useState(false);
  const [torchOn, setTorchOn] = useState(false);
  const [manualOpen, setManualOpen] = useState(false);
  const [manualCode, setManualCode] = useState('');
  const [manualLabel, setManualLabel] = useState('');
  const [manualError, setManualError] = useState('');

  const scannerRef = useRef<Html5Qrcode | null>(null);
  const lastScanRef = useRef<{ code: string; at: number }>({ code: '', at: 0 });
  const pausedRef = useRef(paused);
  pausedRef.current = paused;

  const callbackRef = useRef(onBarcodeDetected);
  callbackRef.current = onBarcodeDetected;

  const setTorchState = useCallback(async (nextOn: boolean) => {
    const scanner = scannerRef.current;
    if (!scanner) return;
    try {
      const caps = scanner.getRunningTrackCameraCapabilities();
      const torch = caps.torchFeature();
      if (torch.isSupported()) {
        await torch.apply(nextOn);
        setTorchOn(nextOn);
      }
    } catch {
      setTorchOn(false);
    }
  }, []);

  // Turn torch off automatically when scanner is paused (modal opened)
  useEffect(() => {
    if (paused && torchOn) {
      void setTorchState(false);
    }
  }, [paused, torchOn, setTorchState]);

  const handleDecoded = useCallback((decodedText: string) => {
    if (pausedRef.current) return;
    const normalized = decodedText.trim();
    if (!normalized) return;

    const now = Date.now();
    if (
      lastScanRef.current.code === normalized &&
      now - lastScanRef.current.at < DEBOUNCE_MS
    ) {
      return;
    }

    lastScanRef.current = { code: normalized, at: now };
    unlockAudio();
    callbackRef.current(normalized);
  }, []);

  useEffect(() => {
    let cancelled = false;
    let instance: Html5Qrcode | null = null;

    const stopSafely = async (scanner: Html5Qrcode | null) => {
      if (!scanner) return;
      try {
        const caps = scanner.getRunningTrackCameraCapabilities();
        const torch = caps.torchFeature();
        if (torch.isSupported() && torch.value()) {
          await torch.apply(false);
        }
      } catch {
        // Ignore torch reset errors
      }
      try {
        const state = scanner.getState();
        if (
          state === Html5QrcodeScannerState.SCANNING ||
          state === Html5QrcodeScannerState.PAUSED
        ) {
          await scanner.stop();
        }
      } catch {
        // Ignore stop race conditions
      }
      try {
        scanner.clear();
      } catch {
        // Ignore clear errors if DOM already detached
      }
    };

    const startScanner = async () => {
      setCameraStatus('starting');
      setCameraError(null);
      setTorchSupported(false);
      setTorchOn(false);

      // Quick HTTPS check before invoking mediaDevices
      if (
        typeof window !== 'undefined' &&
        !window.isSecureContext &&
        window.location.hostname !== 'localhost' &&
        window.location.hostname !== '127.0.0.1'
      ) {
        setCameraError(classifyCameraError(new Error('insecure context')));
        setCameraStatus('error');
        return;
      }

      const container = document.getElementById(READER_ELEMENT_ID);
      if (!container) return;

      try {
        instance = new Html5Qrcode(READER_ELEMENT_ID, {
          formatsToSupport: SUPPORTED_FORMATS,
          verbose: false,
        });
        scannerRef.current = instance;

        const config = {
          fps: 12,
          qrbox: (viewfinderWidth: number, viewfinderHeight: number) => ({
            width: Math.min(Math.floor(viewfinderWidth * 0.82), 300),
            height: Math.min(Math.floor(viewfinderHeight * 0.42), 160),
          }),
          aspectRatio: 1.0,
        };

        await instance.start(
          { facingMode: 'environment' },
          config,
          (decodedText) => handleDecoded(decodedText),
          () => {
            // Frame scan miss — expected every frame until barcode is framed
          }
        );

        if (cancelled) {
          await stopSafely(instance);
          return;
        }

        // Check flashlight / torch capability safely
        try {
          const caps = instance.getRunningTrackCameraCapabilities();
          const torch = caps.torchFeature();
          if (torch && torch.isSupported()) {
            setTorchSupported(true);
          }
        } catch {
          setTorchSupported(false);
        }

        setCameraStatus('active');
      } catch (err) {
        if (cancelled) return;
        await stopSafely(instance);
        setCameraError(classifyCameraError(err));
        setCameraStatus('error');
      }
    };

    void startScanner();

    return () => {
      cancelled = true;
      const toStop = scannerRef.current || instance;
      scannerRef.current = null;
      void stopSafely(toStop);
    };
  }, [retryTick, handleDecoded]);

  const handleManualSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = manualCode.trim().replace(/\s+/g, '');
    if (cleaned.length < 4) {
      setManualError('Enter at least 4 characters or digits from a barcode.');
      return;
    }
    unlockAudio();
    setManualError('');
    const label = manualLabel.trim() || undefined;
    setManualCode('');
    setManualLabel('');
    setManualOpen(false);
    onBarcodeDetected(cleaned, label);
  };

  // Pick the most actionable daily mission to feature in the companion strip
  const claimableMission = dailyProgress.missions.find(
    (m) => !m.claimed && m.progress >= m.target
  );
  const nextActiveMission =
    claimableMission ??
    dailyProgress.missions.find((m) => !m.claimed) ??
    dailyProgress.missions[0];

  const hydrationPct =
    poolProgress.target > 0
      ? Math.min(100, Math.round((poolProgress.loaded / poolProgress.target) * 100))
      : 100;

  return (
    <div className="mx-auto flex w-full max-w-lg flex-col gap-3.5 px-4 pb-[calc(6.75rem+env(safe-area-inset-bottom))] pt-3">
      {/* Unopened Pending Pack Banner */}
      {pendingPack && (
        <motion.button
          type="button"
          initial={{ scale: 0.96, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          whileTap={{ scale: 0.98 }}
          onClick={() => {
            unlockAudio();
            onOpenPendingPack();
          }}
          className="flex w-full items-center justify-between gap-3 rounded-2xl border border-amber-400/50 bg-gradient-to-r from-amber-500/20 via-orange-500/20 to-red-500/20 p-3 text-left shadow-lg shadow-amber-500/15"
        >
          <div className="flex items-center gap-3">
            <BoosterPackArt themeId={pendingPack.theme} compact />
            <div>
              <div className="inline-flex items-center gap-1 rounded-full bg-amber-400 px-2 py-0.5 text-[10px] font-black uppercase tracking-wide text-slate-950">
                <Sparkles className="h-3 w-3" />
                Pack Ready!
              </div>
              <p className="mt-1 font-display text-base font-bold text-white">
                Tap to Rip Open Your Pack
              </p>
              <p className="text-[11px] text-amber-200/80">
                {pendingPack.itemLabel
                  ? pendingPack.itemLabel
                  : `From barcode #${pendingPack.barcode}`}
              </p>
            </div>
          </div>
          <span className="shrink-0 rounded-xl bg-amber-400 px-3 py-2 text-xs font-extrabold text-slate-950 shadow">
            Open
          </span>
        </motion.button>
      )}

      {/* Headline */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="font-display text-xl font-bold text-white">
            Scan Any Barcode
          </h2>
          <p className="text-xs text-slate-400">
            Point at a cereal box, toy, or snack barcode to earn a 5-card pack!
          </p>
        </div>
      </div>

      {/* Full-Width Camera Viewfinder */}
      <div className="relative aspect-[4/4.4] w-full overflow-hidden rounded-3xl border border-slate-700/80 bg-slate-900 shadow-2xl shadow-black/60">
        {/* Live html5-qrcode mount target */}
        <div id={READER_ELEMENT_ID} className="h-full w-full" />

        {/* Clean Centered Yellow Targeting Reticle Overlay (white html5-qrcode overlay hidden via CSS) */}
        {cameraStatus !== 'error' && (
          <div className="pointer-events-none absolute inset-0">
            {/* Subtle edge vignette */}
            <div
              className="absolute inset-0"
              style={{
                background:
                  'radial-gradient(ellipse at center, transparent 42%, rgba(2, 6, 23, 0.62) 100%)',
              }}
            />

            {/* Dead-center reticle frame aligned with qrbox (max 300x160) */}
            <div className="absolute left-1/2 top-1/2 h-40 w-[82%] max-w-[300px] -translate-x-1/2 -translate-y-1/2 rounded-2xl">
              {/* 4 Corner Brackets */}
              <span className="absolute left-0 top-0 h-7 w-7 rounded-tl-xl border-l-4 border-t-4 border-amber-400 shadow-[0_0_12px_rgba(250,204,21,0.75)]" />
              <span className="absolute right-0 top-0 h-7 w-7 rounded-tr-xl border-r-4 border-t-4 border-amber-400 shadow-[0_0_12px_rgba(250,204,21,0.75)]" />
              <span className="absolute bottom-0 left-0 h-7 w-7 rounded-bl-xl border-b-4 border-l-4 border-amber-400 shadow-[0_0_12px_rgba(250,204,21,0.75)]" />
              <span className="absolute bottom-0 right-0 h-7 w-7 rounded-br-xl border-b-4 border-r-4 border-amber-400 shadow-[0_0_12px_rgba(250,204,21,0.75)]" />

              {/* Animated scanning laser beam */}
              {cameraStatus === 'active' && !paused && (
                <div className="animate-scan-beam absolute left-3 right-3 top-1/2 h-0.5 rounded-full bg-gradient-to-r from-transparent via-amber-300 to-transparent shadow-[0_0_14px_3px_rgba(250,204,21,0.8)]" />
              )}
            </div>

            {/* Hint pill anchored below reticle without shifting the reticle */}
            <div className="absolute left-1/2 top-[calc(50%+5.75rem)] -translate-x-1/2 whitespace-nowrap rounded-full border border-white/15 bg-slate-950/80 px-3.5 py-1 text-xs font-semibold text-slate-200 backdrop-blur-md">
              {cameraStatus === 'starting'
                ? 'Starting rear camera...'
                : paused
                  ? 'Scanner paused'
                  : 'Align barcode inside the yellow box'}
            </div>
          </div>
        )}

        {/* Camera Error State */}
        {cameraStatus === 'error' && cameraError && (
          <div className="absolute inset-0 flex flex-col items-center justify-center bg-slate-900/95 p-6 text-center">
            <div className="mb-3 flex h-14 w-14 items-center justify-center rounded-2xl border border-amber-400/30 bg-amber-400/15 text-amber-300">
              {cameraError.isHttpsIssue ? (
                <ShieldAlert className="h-7 w-7" />
              ) : (
                <AlertTriangle className="h-7 w-7" />
              )}
            </div>
            <h3 className="font-display text-lg font-bold text-white">
              {cameraError.title}
            </h3>
            <p className="mt-1.5 max-w-xs text-xs leading-relaxed text-slate-300">
              {cameraError.message}
            </p>
            <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
              <button
                type="button"
                onClick={() => setManualOpen(true)}
                className="flex items-center gap-1.5 rounded-2xl bg-gradient-to-r from-amber-400 to-orange-400 px-4 py-2.5 text-xs font-extrabold text-slate-950 shadow-lg transition active:scale-95"
              >
                <Keyboard className="h-4 w-4" />
                Type Barcode
              </button>
              <button
                type="button"
                onClick={() => setRetryTick((t) => t + 1)}
                className="flex items-center gap-1.5 rounded-2xl border border-slate-700 bg-slate-800 px-4 py-2.5 text-xs font-bold text-slate-200 transition active:scale-95 hover:bg-slate-700"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                Retry Camera
              </button>
            </div>
          </div>
        )}

        {/* Flashlight / Torch Toggle (only shown when rear camera supports torch) */}
        {cameraStatus === 'active' && torchSupported && (
          <button
            type="button"
            onClick={() => {
              unlockAudio();
              void setTorchState(!torchOn);
            }}
            aria-label={torchOn ? 'Turn flashlight off' : 'Turn flashlight on'}
            className={`absolute bottom-3.5 left-3.5 z-10 flex h-10 w-10 items-center justify-center rounded-full border shadow-lg backdrop-blur-md transition active:scale-95 ${
              torchOn
                ? 'border-amber-300/80 bg-amber-400/90 text-slate-950 shadow-amber-400/40'
                : 'border-white/20 bg-slate-950/80 text-white hover:border-amber-400/50'
            }`}
          >
            {torchOn ? (
              <Flashlight className="h-4 w-4" />
            ) : (
              <FlashlightOff className="h-4 w-4" />
            )}
          </button>
        )}

        {/* Small floating "Type Barcode" fallback button on active viewfinder */}
        {cameraStatus !== 'error' && (
          <button
            type="button"
            onClick={() => {
              unlockAudio();
              setManualOpen(true);
            }}
            className="absolute bottom-3.5 right-3.5 z-10 flex items-center gap-1.5 rounded-full border border-white/20 bg-slate-950/80 px-3.5 py-2 text-xs font-bold text-white shadow-lg backdrop-blur-md transition active:scale-95 hover:border-amber-400/50 hover:text-amber-200"
          >
            <Keyboard className="h-3.5 w-3.5 text-amber-400" />
            Type Barcode
          </button>
        )}

        {/* Camera Active Status Pill */}
        {cameraStatus === 'active' && (
          <div className="absolute left-3.5 top-3.5 z-10 flex items-center gap-1.5 rounded-full border border-emerald-400/30 bg-slate-950/75 px-2.5 py-1 text-[11px] font-semibold text-emerald-300 backdrop-blur-md">
            <span className="h-2 w-2 rounded-full bg-emerald-400 animate-pulse" />
            <Camera className="h-3 w-3" />
            Live
          </div>
        )}
      </div>

      {/* Card Pool & Formats Status Strip (with background hydration progress) */}
      <div className="rounded-2xl border border-slate-800 bg-slate-900/75 px-3.5 py-2.5 text-[11px] text-slate-400">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span
              className={`h-2 w-2 shrink-0 rounded-full ${
                poolSyncing
                  ? 'bg-amber-400 animate-pulse'
                  : poolSource === 'api'
                    ? 'bg-emerald-400'
                    : 'bg-sky-400'
              }`}
            />
            <span>
              {poolSyncing
                ? `Caching Pokémon cards (${poolProgress.loaded} / ${poolProgress.target})...`
                : poolSource === 'api'
                  ? `${poolCardCount} live Pokémon cards ready`
                  : `${poolCardCount} starter cards ready (syncing...)`}
            </span>
          </div>
          <span className="shrink-0 font-mono text-[10px] text-slate-500">
            UPC · EAN · 128
          </span>
        </div>
        {poolSyncing && (
          <div className="mt-2 h-1 w-full overflow-hidden rounded-full bg-slate-800">
            <div
              className="h-full rounded-full bg-gradient-to-r from-amber-400 to-emerald-400 transition-all duration-300"
              style={{ width: `${Math.max(8, hydrationPct)}%` }}
            />
          </div>
        )}
      </div>

      {/* Companion Buddy & Daily Goal Strip (purposefully fills tall phone screens) */}
      <div className="flex items-center gap-2.5 rounded-2xl border border-slate-800/90 bg-slate-900/80 p-3">
        {/* Left: Buddy Pokémon portrait or Streak icon */}
        {buddyCard ? (
          <button
            type="button"
            onClick={() => onInspectBuddy(buddyCard)}
            className="group relative flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-amber-400/50 bg-slate-950 shadow-md transition active:scale-95"
            title={`Buddy: ${buddyCard.card.name}`}
          >
            <img
              src={buddyCard.card.images.small}
              alt={buddyCard.card.name}
              className="h-full w-full object-cover object-top"
            />
            <span className="absolute bottom-0.5 right-0.5 flex h-4 w-4 items-center justify-center rounded-full bg-amber-400 text-slate-950 shadow">
              <Star className="h-2.5 w-2.5 fill-slate-950" />
            </span>
          </button>
        ) : (
          <button
            type="button"
            onClick={onOpenPlayTab}
            className="flex h-12 w-12 shrink-0 flex-col items-center justify-center rounded-xl border border-orange-400/30 bg-orange-500/10 text-orange-300 transition active:scale-95"
          >
            <Flame className="h-5 w-5 fill-orange-400/80 text-orange-400" />
            <span className="text-[10px] font-black leading-none">
              {dailyProgress.streak}d
            </span>
          </button>
        )}

        {/* Middle/Right: Active daily mission or instant Claim button */}
        <div className="min-w-0 flex-1">
          {claimableMission ? (
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <p className="text-[10px] font-extrabold uppercase tracking-wider text-amber-300">
                  Daily Mission Complete!
                </p>
                <p className="truncate text-xs font-bold text-white">
                  {claimableMission.title}
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  unlockAudio();
                  onClaimMissionReward(claimableMission.id);
                }}
                className="flex shrink-0 items-center gap-1 rounded-xl bg-gradient-to-r from-amber-400 to-yellow-300 px-3 py-2 text-[11px] font-black text-slate-950 shadow-md shadow-amber-500/25 transition active:scale-95"
              >
                <Gift className="h-3.5 w-3.5" />
                Claim
              </button>
            </div>
          ) : nextActiveMission ? (
            <button
              type="button"
              onClick={onOpenPlayTab}
              className="flex w-full items-center justify-between gap-2 text-left"
            >
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-2">
                  <p className="truncate text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    {buddyCard
                      ? `Buddy: ${buddyCard.card.name}`
                      : "Today's Mission"}
                  </p>
                  <span className="text-[10px] font-bold text-amber-300">
                    {nextActiveMission.progress}/{nextActiveMission.target}
                  </span>
                </div>
                <p className="mt-0.5 truncate text-xs font-bold text-slate-100">
                  {nextActiveMission.title}
                </p>
                <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-amber-400 to-orange-400 transition-all duration-300"
                    style={{
                      width: `${Math.min(
                        100,
                        Math.round(
                          (nextActiveMission.progress / nextActiveMission.target) * 100
                        )
                      )}%`,
                    }}
                  />
                </div>
              </div>
              <ChevronRight className="h-4 w-4 shrink-0 text-slate-500" />
            </button>
          ) : null}
        </div>
      </div>

      {/* Type Barcode Modal */}
      <AnimatePresence>
        {manualOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/80 p-4 backdrop-blur-sm sm:items-center"
            onClick={() => setManualOpen(false)}
          >
            <motion.div
              initial={{ y: 40, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: 30, opacity: 0 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-sm rounded-3xl border border-slate-700/80 bg-slate-900 p-5 shadow-2xl"
            >
              <div className="flex items-center justify-between">
                <h3 className="font-display text-lg font-bold text-white">
                  Type a Barcode
                </h3>
                <button
                  type="button"
                  onClick={() => setManualOpen(false)}
                  aria-label="Close"
                  className="rounded-full bg-slate-800 p-1.5 text-slate-400 hover:text-white"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <p className="mt-1 text-xs text-slate-400">
                Type the numbers printed underneath any retail barcode to claim its booster pack!
              </p>

              <form onSubmit={handleManualSubmit} className="mt-4 space-y-3">
                <input
                  type="text"
                  inputMode="numeric"
                  autoFocus
                  value={manualCode}
                  onChange={(e) => {
                    setManualCode(e.target.value);
                    if (manualError) setManualError('');
                  }}
                  placeholder="e.g. 038000138416"
                  className="w-full rounded-2xl border border-slate-700 bg-slate-950 px-4 py-3.5 text-center font-mono text-lg font-bold tracking-widest text-white placeholder:text-slate-600 focus:border-amber-400 focus:outline-none"
                />

                {/* Optional quick item tag */}
                <div>
                  <p className="mb-1.5 text-[11px] font-semibold text-slate-400">
                    What did you scan? (optional)
                  </p>
                  <div className="no-scrollbar flex items-center gap-1.5 overflow-x-auto pb-1">
                    {QUICK_ITEM_TAGS.map((tag) => (
                      <button
                        key={tag}
                        type="button"
                        onClick={() =>
                          setManualLabel((prev) => (prev === tag ? '' : tag))
                        }
                        className={`shrink-0 rounded-full border px-2.5 py-1 text-[11px] font-bold transition ${
                          manualLabel === tag
                            ? 'border-amber-400 bg-amber-400/20 text-amber-200'
                            : 'border-slate-700 bg-slate-950 text-slate-300 hover:border-slate-500'
                        }`}
                      >
                        {tag}
                      </button>
                    ))}
                  </div>
                </div>

                {manualError && (
                  <p className="text-center text-xs font-medium text-rose-400">
                    {manualError}
                  </p>
                )}
                <button
                  type="submit"
                  className="w-full rounded-2xl bg-gradient-to-r from-amber-400 to-orange-400 py-3.5 font-display text-base font-bold text-slate-950 shadow-lg shadow-amber-500/25 transition active:scale-[0.98]"
                >
                  Generate Booster Pack
                </button>
              </form>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
