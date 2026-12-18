import { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ChevronLeft,
  ChevronRight,
  Heart,
  ScanBarcode,
  Search,
  Sparkles,
  Wand2,
  X,
} from 'lucide-react';
import type { OwnedCard } from '../types/tcg';
import { isHitTier, RARITY_META } from '../utils/rarity';
import { CardTile } from './CardTile';

interface BinderViewProps {
  ownedList: OwnedCard[];
  uniqueCount: number;
  totalCount: number;
  hitsCount: number;
  favoriteIds: string[];
  buddyCardId: string | null;
  extraDuplicateCount: number;
  onSelectCard: (entry: OwnedCard) => void;
  onOpenFusion: () => void;
  onGoToScanner: () => void;
}

type SortMode = 'newest' | 'rarity' | 'name';

const POKEMON_TYPES = [
  { id: 'Fire', dot: 'bg-orange-500' },
  { id: 'Water', dot: 'bg-sky-400' },
  { id: 'Grass', dot: 'bg-emerald-400' },
  { id: 'Lightning', dot: 'bg-yellow-400' },
  { id: 'Psychic', dot: 'bg-fuchsia-400' },
  { id: 'Fighting', dot: 'bg-amber-600' },
  { id: 'Darkness', dot: 'bg-slate-400' },
  { id: 'Metal', dot: 'bg-zinc-300' },
  { id: 'Dragon', dot: 'bg-indigo-400' },
  { id: 'Colorless', dot: 'bg-stone-300' },
  { id: 'Fairy', dot: 'bg-pink-400' },
];

const CARDS_PER_PAGE = 9;

export function BinderView({
  ownedList,
  uniqueCount,
  totalCount,
  hitsCount,
  favoriteIds,
  buddyCardId,
  extraDuplicateCount,
  onSelectCard,
  onOpenFusion,
  onGoToScanner,
}: BinderViewProps) {
  const [filter, setFilter] = useState<string>('all');
  const [search, setSearch] = useState('');
  const [sortMode, setSortMode] = useState<SortMode>('newest');
  const [page, setPage] = useState(0);
  const [pageDir, setPageDir] = useState(1);

  const favoriteSet = useMemo(() => new Set(favoriteIds), [favoriteIds]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return ownedList
      .filter((entry) => {
        if (filter === 'hits' && !isHitTier(entry.card.rarityTier)) {
          return false;
        }
        if (filter === 'favorites' && !favoriteSet.has(entry.card.id)) {
          return false;
        }
        if (filter !== 'all' && filter !== 'hits' && filter !== 'favorites') {
          const types = entry.card.types || [];
          if (!types.includes(filter)) return false;
        }
        if (q) {
          const hay = [
            entry.card.name,
            entry.card.set.name,
            entry.card.rarity,
            ...(entry.card.types || []),
          ]
            .join(' ')
            .toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => {
        if (sortMode === 'rarity') {
          const diff =
            RARITY_META[b.card.rarityTier].rank - RARITY_META[a.card.rarityTier].rank;
          if (diff !== 0) return diff;
          return a.card.name.localeCompare(b.card.name);
        }
        if (sortMode === 'name') {
          return a.card.name.localeCompare(b.card.name);
        }
        // newest first
        return b.firstPulledAt.localeCompare(a.firstPulledAt);
      });
  }, [ownedList, filter, search, sortMode, favoriteSet]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / CARDS_PER_PAGE));

  useEffect(() => {
    if (page >= totalPages) {
      setPage(Math.max(0, totalPages - 1));
    }
  }, [page, totalPages]);

  const goToPage = (nextPage: number) => {
    const clamped = Math.max(0, Math.min(totalPages - 1, nextPage));
    if (clamped === page) return;
    setPageDir(clamped > page ? 1 : -1);
    setPage(clamped);
  };

  const pageCards = filtered.slice(
    page * CARDS_PER_PAGE,
    page * CARDS_PER_PAGE + CARDS_PER_PAGE
  );

  // Fill remaining slots up to 9 so the binder page always looks like a real 3x3 sleeve sheet
  const slots: Array<OwnedCard | null> = [...pageCards];
  while (slots.length < CARDS_PER_PAGE) {
    slots.push(null);
  }

  return (
    <div className="mx-auto flex w-full max-w-lg flex-col gap-3.5 px-4 pb-[calc(6.75rem+env(safe-area-inset-bottom))] pt-3">
      {/* Stats Banner */}
      <div className="grid grid-cols-3 gap-2">
        <div className="rounded-2xl border border-slate-800 bg-slate-900/80 px-3 py-2.5 text-center">
          <p className="font-display text-xl font-bold text-white">{uniqueCount}</p>
          <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
            Unique Cards
          </p>
        </div>
        <div className="rounded-2xl border border-slate-800 bg-slate-900/80 px-3 py-2.5 text-center">
          <p className="font-display text-xl font-bold text-sky-300">{totalCount}</p>
          <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
            Total Pulled
          </p>
        </div>
        <div className="rounded-2xl border border-amber-500/25 bg-amber-500/10 px-3 py-2.5 text-center">
          <p className="font-display text-xl font-bold text-amber-300">{hitsCount}</p>
          <p className="text-[10px] font-semibold uppercase tracking-wider text-amber-200/80">
            Holo & Hits
          </p>
        </div>
      </div>

      {/* Duplicate Trade-Up / Fusion Banner */}
      {extraDuplicateCount > 0 && (
        <button
          type="button"
          onClick={onOpenFusion}
          className={`flex w-full items-center justify-between gap-3 rounded-2xl border px-3.5 py-2.5 text-left transition active:scale-[0.99] ${
            extraDuplicateCount >= 5
              ? 'border-fuchsia-400/55 bg-gradient-to-r from-fuchsia-500/20 via-purple-500/20 to-amber-500/20 shadow-lg shadow-fuchsia-500/10'
              : 'border-slate-800 bg-slate-900/75 hover:border-slate-700'
          }`}
        >
          <div className="flex items-center gap-2.5">
            <div
              className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
                extraDuplicateCount >= 5
                  ? 'bg-fuchsia-400/25 text-fuchsia-200'
                  : 'bg-slate-800 text-slate-400'
              }`}
            >
              <Wand2 className="h-4 w-4" />
            </div>
            <div>
              <p className="text-xs font-extrabold text-white">
                {extraDuplicateCount >= 5
                  ? 'Duplicate Trade-Up Ready!'
                  : `Duplicate Trade-Up (${extraDuplicateCount}/5 extras)`}
              </p>
              <p className="text-[11px] text-slate-400">
                {extraDuplicateCount >= 5
                  ? `Fuse 5 of your ${extraDuplicateCount} extra copies into a Bonus Pack`
                  : 'Collect 5 extra duplicates to forge a Bonus Mystery Pack'}
              </p>
            </div>
          </div>
          {extraDuplicateCount >= 5 && (
            <span className="shrink-0 rounded-xl bg-gradient-to-r from-fuchsia-400 to-amber-300 px-3 py-1.5 text-[11px] font-black text-slate-950 shadow">
              Fuse!
            </span>
          )}
        </button>
      )}

      {/* Search & Sort Row */}
      <div className="flex items-center gap-2">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
          <input
            type="text"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(0);
            }}
            placeholder="Search Pokémon, set, rarity..."
            className="w-full rounded-2xl border border-slate-800 bg-slate-900/90 py-2.5 pl-9 pr-8 text-xs font-medium text-white placeholder:text-slate-500 focus:border-sky-400/60 focus:outline-none"
          />
          {search && (
            <button
              type="button"
              onClick={() => setSearch('')}
              aria-label="Clear search"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-500 hover:text-white"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>

        <select
          aria-label="Sort cards"
          value={sortMode}
          onChange={(e) => {
            setSortMode(e.target.value as SortMode);
            setPage(0);
          }}
          className="rounded-2xl border border-slate-800 bg-slate-900/90 px-3 py-2.5 text-xs font-bold text-slate-200 focus:border-sky-400/60 focus:outline-none"
        >
          <option value="newest">Newest</option>
          <option value="rarity">Rarity</option>
          <option value="name">A–Z</option>
        </select>
      </div>

      {/* Horizontal Filter Pills */}
      <div className="no-scrollbar -mx-4 flex items-center gap-1.5 overflow-x-auto px-4 pb-0.5">
        <button
          type="button"
          onClick={() => {
            setFilter('all');
            setPage(0);
          }}
          className={`shrink-0 rounded-full border px-3 py-1.5 text-xs font-bold transition ${
            filter === 'all'
              ? 'border-sky-400/60 bg-sky-500/20 text-sky-200'
              : 'border-slate-800 bg-slate-900/80 text-slate-400 hover:text-slate-200'
          }`}
        >
          All ({uniqueCount})
        </button>

        <button
          type="button"
          onClick={() => {
            setFilter('favorites');
            setPage(0);
          }}
          className={`flex shrink-0 items-center gap-1 rounded-full border px-3 py-1.5 text-xs font-bold transition ${
            filter === 'favorites'
              ? 'border-rose-400/70 bg-rose-500/20 text-rose-200'
              : 'border-slate-800 bg-slate-900/80 text-slate-400 hover:text-slate-200'
          }`}
        >
          <Heart className="h-3 w-3 fill-rose-400 text-rose-400" />
          Favorites ({favoriteIds.length})
        </button>

        <button
          type="button"
          onClick={() => {
            setFilter('hits');
            setPage(0);
          }}
          className={`flex shrink-0 items-center gap-1 rounded-full border px-3 py-1.5 text-xs font-bold transition ${
            filter === 'hits'
              ? 'border-amber-400/70 bg-amber-400/20 text-amber-200'
              : 'border-slate-800 bg-slate-900/80 text-slate-400 hover:text-slate-200'
          }`}
        >
          <Sparkles className="h-3 w-3 text-amber-400" />
          Hits / Ultra Rares
        </button>

        {POKEMON_TYPES.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => {
              setFilter(t.id);
              setPage(0);
            }}
            className={`flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-bold transition ${
              filter === t.id
                ? 'border-white/40 bg-slate-800 text-white'
                : 'border-slate-800 bg-slate-900/80 text-slate-400 hover:text-slate-200'
            }`}
          >
            <span className={`h-2 w-2 rounded-full ${t.dot}`} />
            {t.id}
          </button>
        ))}
      </div>

      {/* Empty Binder State */}
      {ownedList.length === 0 ? (
        <div className="mt-2 flex flex-col items-center rounded-3xl border border-slate-800 bg-slate-900/70 px-6 py-12 text-center">
          <div className="mb-3 flex h-16 w-16 items-center justify-center rounded-2xl bg-slate-800 text-amber-400 shadow-inner">
            <ScanBarcode className="h-8 w-8" />
          </div>
          <h3 className="font-display text-lg font-bold text-white">
            Your Binder Is Empty!
          </h3>
          <p className="mt-1.5 max-w-xs text-xs leading-relaxed text-slate-400">
            Scan any retail barcode with your camera (or use Simulate Scan in Parent Tools) to rip open your first 5-card booster pack.
          </p>
          <button
            type="button"
            onClick={onGoToScanner}
            className="mt-5 rounded-2xl bg-gradient-to-r from-amber-400 to-orange-400 px-5 py-3 font-display text-sm font-bold text-slate-950 shadow-lg shadow-amber-500/20 transition active:scale-95"
          >
            Go Scan a Barcode
          </button>
        </div>
      ) : filtered.length === 0 ? (
        <div className="rounded-3xl border border-slate-800 bg-slate-900/70 px-6 py-10 text-center">
          <p className="font-display text-base font-bold text-white">No Matching Cards</p>
          <p className="mt-1 text-xs text-slate-400">
            Try clearing your search or picking a different Pokémon type.
          </p>
          <button
            type="button"
            onClick={() => {
              setFilter('all');
              setSearch('');
            }}
            className="mt-3 rounded-xl border border-slate-700 bg-slate-800 px-4 py-2 text-xs font-bold text-slate-200"
          >
            Reset Filters
          </button>
        </div>
      ) : (
        /* Classic Dark-Slate 3x3 Binder Page */
        <div className="space-y-3">
          <div className="relative overflow-hidden rounded-3xl border border-slate-700/70 bg-gradient-to-b from-slate-900 via-slate-900 to-slate-950 p-3 shadow-2xl shadow-black/70">
            {/* Subtle binder spine holes along top */}
            <div className="mb-2.5 flex items-center justify-between px-1">
              <div className="flex items-center gap-2">
                <span className="h-2.5 w-2.5 rounded-full border border-slate-600 bg-slate-950 shadow-inner" />
                <span className="h-2.5 w-2.5 rounded-full border border-slate-600 bg-slate-950 shadow-inner" />
                <span className="h-2.5 w-2.5 rounded-full border border-slate-600 bg-slate-950 shadow-inner" />
              </div>
              <span className="text-[11px] font-bold text-slate-400">
                Page {page + 1} of {totalPages}
              </span>
            </div>

            <AnimatePresence mode="wait" initial={false}>
              <motion.div
                key={`page-${page}-${filter}-${sortMode}-${search}`}
                drag={totalPages > 1 ? 'x' : false}
                dragConstraints={{ left: 0, right: 0 }}
                dragElastic={0.22}
                onDragEnd={(_e, info) => {
                  if (info.offset.x < -55 && page < totalPages - 1) {
                    goToPage(page + 1);
                  } else if (info.offset.x > 55 && page > 0) {
                    goToPage(page - 1);
                  }
                }}
                initial={{ x: pageDir * 36, opacity: 0 }}
                animate={{ x: 0, opacity: 1 }}
                exit={{ x: pageDir * -36, opacity: 0 }}
                transition={{ duration: 0.2 }}
                className="grid grid-cols-3 gap-2.5"
              >
                {slots.map((entry, idx) =>
                  entry ? (
                    <button
                      key={entry.card.id}
                      type="button"
                      onClick={() => onSelectCard(entry)}
                      className="binder-pocket group relative rounded-xl border border-slate-700/60 p-1.5 transition active:scale-95 hover:border-amber-400/50"
                    >
                      <CardTile
                        card={entry.card}
                        size="sm"
                        count={entry.count}
                        isFavorite={favoriteSet.has(entry.card.id)}
                        isBuddy={buddyCardId === entry.card.id}
                        showHolo
                      />
                    </button>
                  ) : (
                    <div
                      key={`empty-${idx}`}
                      className="binder-pocket flex aspect-[2.5/3.5] items-center justify-center rounded-xl border border-dashed border-slate-800/90 p-1.5 opacity-45"
                    >
                      <div className="h-5 w-5 rounded-full border border-slate-700/70" />
                    </div>
                  )
                )}
              </motion.div>
            </AnimatePresence>
          </div>

          {/* Page Flipper Controls */}
          {totalPages > 1 && (
            <div className="flex items-center justify-between px-1">
              <button
                type="button"
                disabled={page === 0}
                onClick={() => goToPage(page - 1)}
                className="flex items-center gap-1 rounded-xl border border-slate-800 bg-slate-900 px-3.5 py-2 text-xs font-bold text-slate-200 transition active:scale-95 disabled:opacity-35"
              >
                <ChevronLeft className="h-4 w-4" />
                Prev Page
              </button>

              <span className="text-xs font-semibold text-slate-400">
                Swipe or tap to flip
              </span>

              <button
                type="button"
                disabled={page >= totalPages - 1}
                onClick={() => goToPage(page + 1)}
                className="flex items-center gap-1 rounded-xl border border-slate-800 bg-slate-900 px-3.5 py-2 text-xs font-bold text-slate-200 transition active:scale-95 disabled:opacity-35"
              >
                Next Page
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
