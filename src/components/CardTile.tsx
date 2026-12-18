import { useState } from 'react';
import { Heart, Star } from 'lucide-react';
import type { PokemonCard } from '../types/tcg';
import { RARITY_META } from '../utils/rarity';

interface CardTileProps {
  card: PokemonCard;
  size?: 'sm' | 'md' | 'lg';
  count?: number;
  isNew?: boolean;
  isFavorite?: boolean;
  isBuddy?: boolean;
  showHolo?: boolean;
  className?: string;
}

export function CardTile({
  card,
  size = 'md',
  count,
  isNew = false,
  isFavorite = false,
  isBuddy = false,
  showHolo = true,
  className = '',
}: CardTileProps) {
  const [imgError, setImgError] = useState(false);
  const [loaded, setLoaded] = useState(false);

  const meta = RARITY_META[card.rarityTier];
  const imgSrc = size === 'lg' ? card.images.large || card.images.small : card.images.small;

  const holoClass =
    showHolo && meta.holoStyle === 'gold'
      ? 'holo-gold'
      : showHolo && meta.holoStyle === 'prism'
        ? 'holo-prism'
        : showHolo && meta.holoStyle === 'holo'
          ? 'holo-sheen'
          : '';

  return (
    <div
      className={`relative aspect-[2.5/3.5] w-full overflow-hidden rounded-[9%] bg-slate-900 shadow-lg ring-1 ring-white/15 select-none ${className}`}
    >
      {!loaded && !imgError && (
        <div className="absolute inset-0 animate-pulse bg-gradient-to-br from-slate-800 via-slate-700/70 to-slate-800" />
      )}

      {!imgError ? (
        <img
          src={imgSrc}
          alt={`${card.name} — ${card.rarity}`}
          loading="lazy"
          draggable={false}
          onLoad={() => setLoaded(true)}
          onError={() => setImgError(true)}
          className={`h-full w-full object-cover transition-opacity duration-300 ${
            loaded ? 'opacity-100' : 'opacity-0'
          }`}
        />
      ) : (
        <div className="flex h-full w-full flex-col items-center justify-between bg-gradient-to-br from-slate-800 via-indigo-950 to-slate-900 p-2.5 text-center">
          <span className="w-full truncate rounded bg-white/10 px-1.5 py-0.5 text-[10px] font-bold text-amber-300">
            {card.set.name}
          </span>
          <div className="flex flex-col items-center gap-1">
            <div className="h-10 w-10 rounded-full border-2 border-amber-300/60 bg-red-500/30 flex items-center justify-center text-lg">
              ⚡
            </div>
            <p className="font-display text-xs font-bold leading-tight text-white">
              {card.name}
            </p>
            {card.hp && (
              <span className="text-[10px] font-semibold text-sky-300">HP {card.hp}</span>
            )}
          </div>
          <span className="rounded-full bg-black/40 px-2 py-0.5 text-[9px] font-bold text-slate-200">
            {card.rarity}
          </span>
        </div>
      )}

      {/* Holographic rainbow CSS sheen */}
      {holoClass && (
        <div className={`pointer-events-none absolute inset-0 ${holoClass} opacity-75`} />
      )}

      {/* NEW! badge */}
      {isNew && (
        <div className="pointer-events-none absolute left-1.5 top-1.5 z-10 rounded-full bg-gradient-to-r from-amber-400 to-yellow-300 px-2 py-0.5 text-[10px] font-black tracking-wide text-slate-950 shadow-md shadow-amber-500/40">
          NEW!
        </div>
      )}

      {/* Buddy / Favorite subtle indicators */}
      {(isFavorite || isBuddy) && (
        <div className="pointer-events-none absolute right-1.5 top-1.5 z-10 flex items-center gap-1">
          {isBuddy && (
            <span className="flex h-5 w-5 items-center justify-center rounded-full bg-amber-400 text-slate-950 shadow-md shadow-amber-500/40">
              <Star className="h-3 w-3 fill-slate-950" />
            </span>
          )}
          {isFavorite && (
            <span className="flex h-5 w-5 items-center justify-center rounded-full bg-slate-950/85 text-rose-400 ring-1 ring-rose-400/50 shadow">
              <Heart className="h-3 w-3 fill-rose-400" />
            </span>
          )}
        </div>
      )}

      {/* Duplicate count badge */}
      {count !== undefined && count > 1 && (
        <div className="pointer-events-none absolute bottom-1.5 right-1.5 z-10 rounded-full border border-white/25 bg-slate-950/90 px-1.5 py-0.5 text-[11px] font-extrabold text-amber-300 shadow">
          ×{count}
        </div>
      )}
    </div>
  );
}
