import { PACK_THEMES } from '../data/packThemes';
import type { PackThemeId } from '../types/tcg';

interface BoosterPackArtProps {
  themeId: PackThemeId;
  compact?: boolean;
  className?: string;
}

export function BoosterPackArt({
  themeId,
  compact = false,
  className = '',
}: BoosterPackArtProps) {
  const theme = PACK_THEMES[themeId];

  return (
    <div
      className={`relative overflow-hidden rounded-2xl border border-white/25 shadow-2xl select-none ${
        compact ? 'h-16 w-12 rounded-lg' : 'aspect-[2.45/3.9] w-full max-w-[270px]'
      } ${className}`}
      style={{
        background: theme.gradient,
        boxShadow: `0 22px 48px -12px ${theme.borderGlow}, inset 0 1px 0 rgba(255,255,255,0.45)`,
      }}
    >
      {/* Top foil crimp ridges */}
      <div
        className={`w-full border-b border-black/30 bg-black/25 ${compact ? 'h-1.5' : 'h-6'}`}
        style={{
          backgroundImage:
            'repeating-linear-gradient(90deg, rgba(255,255,255,0.22) 0px, rgba(255,255,255,0.22) 2px, transparent 2px, transparent 6px)',
        }}
      />

      {/* Metallic highlight overlay */}
      <div
        className="pointer-events-none absolute inset-0"
        style={{ background: theme.foilHighlight }}
      />
      <div className="pointer-events-none absolute inset-0 holo-sheen opacity-35" />

      {/* Inner artwork */}
      {compact ? (
        <div className="flex h-[calc(100%-12px)] items-center justify-center">
          <div className="h-5 w-5 rounded-full border-2 border-slate-950 bg-gradient-to-b from-red-500 from-50% to-white to-50%" />
        </div>
      ) : (
        <div className="relative z-10 flex h-[calc(100%-48px)] flex-col items-center justify-between px-4 py-5 text-center">
          <div className="space-y-1">
            <span className="inline-block rounded-full border border-white/30 bg-slate-950/45 px-2.5 py-0.5 text-[10px] font-extrabold tracking-[0.18em] text-white/95 backdrop-blur-sm">
              {theme.subtitle}
            </span>
            <h3 className="font-display text-2xl font-bold tracking-tight text-white drop-shadow-[0_2px_6px_rgba(0,0,0,0.65)]">
              POKÉSCAN
            </h3>
          </div>

          {/* Central Pokéball Foil Crest */}
          <div className="relative flex items-center justify-center">
            <div
              className="absolute h-32 w-32 rounded-full blur-2xl opacity-70"
              style={{ backgroundColor: theme.accentHex }}
            />
            <svg viewBox="0 0 120 120" className="relative h-28 w-28 drop-shadow-[0_10px_20px_rgba(0,0,0,0.45)]">
              <circle cx="60" cy="60" r="54" fill="#0f172a" />
              <path d="M12 60 A48 48 0 0 1 108 60 Z" fill="#ef4444" />
              <path d="M12 60 A48 48 0 0 0 108 60 Z" fill="#f8fafc" />
              <rect x="10" y="54" width="100" height="12" fill="#0f172a" />
              <circle cx="60" cy="60" r="19" fill="#0f172a" />
              <circle cx="60" cy="60" r="12" fill="#ffffff" />
              <circle cx="60" cy="60" r="6" fill={theme.accentHex} />
              <ellipse
                cx="42"
                cy="34"
                rx="12"
                ry="6"
                transform="rotate(-24 42 34)"
                fill="#ffffff"
                opacity="0.45"
              />
            </svg>
          </div>

          {/* Bottom title & foil badge */}
          <div className="space-y-1.5">
            <p className="font-display text-lg font-bold text-white drop-shadow">
              {theme.name}
            </p>
            <div className="inline-flex items-center gap-1.5 rounded-full border border-white/30 bg-slate-950/60 px-3 py-1 text-[11px] font-extrabold tracking-wider text-amber-200">
              <span>5 ADDITIONAL CARDS</span>
            </div>
          </div>
        </div>
      )}

      {/* Bottom foil crimp ridges */}
      <div
        className={`absolute bottom-0 left-0 right-0 border-t border-black/30 bg-black/25 ${
          compact ? 'h-1.5' : 'h-6'
        }`}
        style={{
          backgroundImage:
            'repeating-linear-gradient(90deg, rgba(255,255,255,0.22) 0px, rgba(255,255,255,0.22) 2px, transparent 2px, transparent 6px)',
        }}
      />
    </div>
  );
}
