import { useEffect, useRef, useState } from 'react';
import { Flame, Settings, Volume2, VolumeX } from 'lucide-react';
import { unlockAudio } from '../utils/sound';

interface HeaderProps {
  muted: boolean;
  onToggleMute: () => void;
  onOpenParentTools: () => void;
  luckyMode: boolean;
  streak: number;
}

const HOLD_DURATION_MS = 1400;

export function Header({
  muted,
  onToggleMute,
  onOpenParentTools,
  luckyMode,
  streak,
}: HeaderProps) {
  const [holdProgress, setHoldProgress] = useState(0);
  const [showHint, setShowHint] = useState(false);

  const rafRef = useRef<number | null>(null);
  const startTimeRef = useRef<number | null>(null);
  const triggeredRef = useRef(false);
  const hintTimerRef = useRef<number | null>(null);

  const cancelHold = (wasTap = false) => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    const elapsed = startTimeRef.current ? performance.now() - startTimeRef.current : 0;
    startTimeRef.current = null;
    setHoldProgress(0);

    if (wasTap && !triggeredRef.current && elapsed < HOLD_DURATION_MS) {
      setShowHint(true);
      if (hintTimerRef.current) window.clearTimeout(hintTimerRef.current);
      hintTimerRef.current = window.setTimeout(() => setShowHint(false), 2200);
    }
  };

  useEffect(() => {
    return () => {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
      if (hintTimerRef.current) window.clearTimeout(hintTimerRef.current);
    };
  }, []);

  const handlePointerDown = () => {
    unlockAudio();
    triggeredRef.current = false;
    startTimeRef.current = performance.now();

    const tick = () => {
      if (startTimeRef.current === null) return;
      const elapsed = performance.now() - startTimeRef.current;
      const progress = Math.min(1, elapsed / HOLD_DURATION_MS);
      setHoldProgress(progress);

      if (progress >= 1) {
        triggeredRef.current = true;
        cancelHold(false);
        setShowHint(false);
        onOpenParentTools();
        return;
      }
      rafRef.current = requestAnimationFrame(tick);
    };
    rafRef.current = requestAnimationFrame(tick);
  };

  const ringRadius = 17;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const dashOffset = ringCircumference * (1 - holdProgress);

  return (
    <header className="sticky top-0 z-30 border-b border-slate-800/80 bg-slate-950/85 backdrop-blur-xl pt-[env(safe-area-inset-top)]">
      <div className="mx-auto flex h-14 max-w-lg items-center justify-between px-4">
        {/* Brand Logo */}
        <div className="flex items-center gap-2.5">
          <div className="relative flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-red-500 via-amber-400 to-indigo-500 p-0.5 shadow-lg shadow-amber-500/20">
            <div className="flex h-full w-full items-center justify-center rounded-[10px] bg-slate-950">
              <svg viewBox="0 0 32 32" className="h-6 w-6" aria-hidden="true">
                <circle cx="16" cy="16" r="14" fill="#0f172a" />
                <path d="M3 16 A13 13 0 0 1 29 16 Z" fill="#ef4444" />
                <path d="M3 16 A13 13 0 0 0 29 16 Z" fill="#f8fafc" />
                <rect x="2" y="14" width="28" height="4" fill="#0f172a" />
                <circle cx="16" cy="16" r="5" fill="#0f172a" />
                <circle cx="16" cy="16" r="2.8" fill="#38bdf8" />
              </svg>
            </div>
          </div>
          <div className="leading-tight">
            <div className="flex items-center gap-1.5">
              <h1 className="font-display text-lg font-bold tracking-tight text-white">
                PokéScan <span className="text-amber-400">TCG</span>
              </h1>
              {luckyMode && (
                <span className="rounded-full bg-amber-400/15 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-amber-300 border border-amber-400/30">
                  Kid Mode
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Controls */}
        <div className="relative flex items-center gap-2">
          {streak > 0 && (
            <div
              title={`${streak}-day scan streak`}
              className="flex items-center gap-1 rounded-full border border-orange-400/35 bg-orange-500/15 px-2.5 py-1 text-xs font-extrabold text-orange-300"
            >
              <Flame className="h-3.5 w-3.5 fill-orange-400 text-orange-400" />
              <span>{streak}</span>
            </div>
          )}

          <button
            type="button"
            onClick={() => {
              unlockAudio();
              onToggleMute();
            }}
            aria-label={muted ? 'Unmute sound effects' : 'Mute sound effects'}
            className="flex h-10 w-10 items-center justify-center rounded-full border border-slate-700/80 bg-slate-900/90 text-slate-300 transition active:scale-95 hover:border-slate-600 hover:text-white"
          >
            {muted ? <VolumeX className="h-4 w-4 text-slate-500" /> : <Volume2 className="h-4 w-4 text-sky-400" />}
          </button>

          {/* Hold-to-Open Parent Tools Gear */}
          <button
            type="button"
            onPointerDown={handlePointerDown}
            onPointerUp={() => cancelHold(true)}
            onPointerLeave={() => cancelHold(false)}
            onPointerCancel={() => cancelHold(false)}
            onContextMenu={(e) => e.preventDefault()}
            aria-label="Hold to open Parent Tools"
            title="Hold 1.5s for Parent Tools"
            className="relative flex h-10 w-10 select-none items-center justify-center rounded-full border border-slate-700/80 bg-slate-900/90 text-slate-300 transition active:scale-95 hover:border-slate-600 hover:text-white"
            style={{ touchAction: 'none' }}
          >
            <svg
              className="pointer-events-none absolute inset-0 h-full w-full -rotate-90"
              viewBox="0 0 40 40"
            >
              <circle
                cx="20"
                cy="20"
                r={ringRadius}
                fill="none"
                stroke="rgba(250, 204, 21, 0.95)"
                strokeWidth="3"
                strokeLinecap="round"
                strokeDasharray={ringCircumference}
                strokeDashoffset={dashOffset}
                opacity={holdProgress > 0 ? 1 : 0}
              />
            </svg>
            <Settings
              className={`h-4 w-4 transition-transform duration-150 ${
                holdProgress > 0 ? 'rotate-90 text-amber-300' : ''
              }`}
            />
          </button>

          {showHint && (
            <div className="pointer-events-none absolute right-0 top-12 z-40 whitespace-nowrap rounded-xl border border-amber-400/40 bg-slate-900/95 px-3 py-1.5 text-xs font-semibold text-amber-200 shadow-xl">
              Hold gear for Parent Tools
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
