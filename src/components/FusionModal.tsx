import { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Minus, Plus, Sparkles, Wand2, X } from 'lucide-react';
import type { OwnedCard } from '../types/tcg';
import { RARITY_META } from '../utils/rarity';
import { CardTile } from './CardTile';

interface FusionModalProps {
  open: boolean;
  ownedList: OwnedCard[];
  onFuse: (cardIds: string[]) => void;
  onClose: () => void;
}

const FUSION_COST = 5;

export function FusionModal({
  open,
  ownedList,
  onFuse,
  onClose,
}: FusionModalProps) {
  const [selectedCounts, setSelectedCounts] = useState<Record<string, number>>({});

  // Only cards with extra copies (count > 1), sorted lowest rarity first so commons/uncommons are easiest to trade up
  const duplicateEntries = useMemo(() => {
    return ownedList
      .filter((item) => item.count > 1)
      .sort((a, b) => {
        const rankDiff =
          RARITY_META[a.card.rarityTier].rank - RARITY_META[b.card.rarityTier].rank;
        if (rankDiff !== 0) return rankDiff;
        return b.count - a.count;
      });
  }, [ownedList]);

  const totalExtraAvailable = useMemo(
    () => duplicateEntries.reduce((sum, item) => sum + (item.count - 1), 0),
    [duplicateEntries]
  );

  const selectedTotal = useMemo(
    () => Object.values(selectedCounts).reduce((sum, n) => sum + n, 0),
    [selectedCounts]
  );

  const adjustCard = (cardId: string, maxExtra: number, delta: number) => {
    setSelectedCounts((prev) => {
      const current = prev[cardId] ?? 0;
      const totalWithoutCurrent =
        Object.values(prev).reduce((s, n) => s + n, 0) - current;
      const maxAllowed = Math.min(maxExtra, FUSION_COST - totalWithoutCurrent);
      const next = Math.max(0, Math.min(maxAllowed, current + delta));
      const copy = { ...prev };
      if (next === 0) {
        delete copy[cardId];
      } else {
        copy[cardId] = next;
      }
      return copy;
    });
  };

  const handleAutoPick = () => {
    const next: Record<string, number> = {};
    let remaining = FUSION_COST;
    for (const entry of duplicateEntries) {
      if (remaining <= 0) break;
      const available = entry.count - 1;
      const take = Math.min(available, remaining);
      if (take > 0) {
        next[entry.card.id] = take;
        remaining -= take;
      }
    }
    setSelectedCounts(next);
  };

  const handleConfirmFuse = () => {
    if (selectedTotal !== FUSION_COST) return;
    const flatIds: string[] = [];
    for (const [id, qty] of Object.entries(selectedCounts)) {
      for (let i = 0; i < qty; i++) {
        flatIds.push(id);
      }
    }
    setSelectedCounts({});
    onFuse(flatIds);
  };

  const handleClose = () => {
    setSelectedCounts({});
    onClose();
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={handleClose}
          className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/85 p-3 backdrop-blur-md sm:items-center"
        >
          <motion.div
            initial={{ y: 40, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 30, opacity: 0 }}
            onClick={(e) => e.stopPropagation()}
            className="flex max-h-[88dvh] w-full max-w-md flex-col overflow-hidden rounded-3xl border border-fuchsia-400/35 bg-slate-900 shadow-2xl"
          >
            {/* Header */}
            <div className="flex items-center justify-between border-b border-slate-800 px-5 py-4">
              <div className="flex items-center gap-2.5">
                <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-gradient-to-br from-fuchsia-500/30 to-amber-400/25 text-fuchsia-300 ring-1 ring-fuchsia-400/40">
                  <Wand2 className="h-5 w-5" />
                </div>
                <div>
                  <h2 className="font-display text-lg font-bold text-white">
                    Duplicate Trade-Up
                  </h2>
                  <p className="text-[11px] text-slate-400">
                    Fuse 5 extra copies → 1 Boosted Mystery Pack!
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={handleClose}
                aria-label="Close Fusion"
                className="rounded-full bg-slate-800 p-1.5 text-slate-400 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Selection Summary & Auto-Pick */}
            <div className="flex items-center justify-between gap-2 border-b border-slate-800/80 bg-slate-950/50 px-5 py-3">
              <div>
                <p className="text-xs font-bold text-white">
                  Selected: <span className="text-fuchsia-300">{selectedTotal}</span> /{' '}
                  {FUSION_COST}
                </p>
                <p className="text-[10px] text-slate-400">
                  You always keep at least 1 copy of every card.
                </p>
              </div>
              {totalExtraAvailable >= FUSION_COST && (
                <button
                  type="button"
                  onClick={handleAutoPick}
                  className="shrink-0 rounded-xl border border-fuchsia-400/40 bg-fuchsia-500/15 px-3 py-1.5 text-[11px] font-extrabold text-fuchsia-200 transition active:scale-95 hover:bg-fuchsia-500/25"
                >
                  Auto-Pick 5
                </button>
              )}
            </div>

            {/* Duplicate Cards Grid */}
            <div className="flex-1 overflow-y-auto px-5 py-4">
              {totalExtraAvailable < FUSION_COST ? (
                <div className="rounded-2xl border border-slate-800 bg-slate-950/60 p-6 text-center">
                  <Sparkles className="mx-auto mb-2 h-8 w-8 text-fuchsia-400/70" />
                  <p className="font-display text-base font-bold text-white">
                    {totalExtraAvailable} / {FUSION_COST} Extra Duplicates
                  </p>
                  <p className="mt-1 text-xs text-slate-400">
                    Keep scanning barcodes! Once you have 5 extra duplicate copies, you can fuse them here for a boosted Bonus Pack.
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-3 gap-2.5">
                  {duplicateEntries.map((entry) => {
                    const maxExtra = entry.count - 1;
                    const picked = selectedCounts[entry.card.id] ?? 0;
                    const canAddMore = picked < maxExtra && selectedTotal < FUSION_COST;

                    return (
                      <div
                        key={entry.card.id}
                        className={`flex flex-col rounded-2xl border p-1.5 transition ${
                          picked > 0
                            ? 'border-fuchsia-400/80 bg-fuchsia-500/15'
                            : 'border-slate-800 bg-slate-950/60'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() =>
                            adjustCard(entry.card.id, maxExtra, canAddMore ? 1 : -picked)
                          }
                          className="relative w-full text-left"
                        >
                          <CardTile card={entry.card} size="sm" showHolo={false} />
                          <span className="absolute left-1 top-1 rounded-full bg-slate-950/85 px-1.5 py-0.5 text-[9px] font-extrabold text-slate-200">
                            +{maxExtra} extra
                          </span>
                        </button>

                        <p className="mt-1 truncate text-center text-[10px] font-bold text-slate-200">
                          {entry.card.name}
                        </p>

                        <div className="mt-1 flex items-center justify-between gap-1 rounded-xl bg-slate-900 px-1.5 py-1">
                          <button
                            type="button"
                            disabled={picked === 0}
                            onClick={() => adjustCard(entry.card.id, maxExtra, -1)}
                            aria-label={`Remove ${entry.card.name}`}
                            className="flex h-5 w-5 items-center justify-center rounded-md bg-slate-800 text-slate-300 disabled:opacity-30"
                          >
                            <Minus className="h-3 w-3" />
                          </button>
                          <span className="text-[11px] font-black text-fuchsia-300">
                            {picked}
                          </span>
                          <button
                            type="button"
                            disabled={!canAddMore}
                            onClick={() => adjustCard(entry.card.id, maxExtra, 1)}
                            aria-label={`Add ${entry.card.name}`}
                            className="flex h-5 w-5 items-center justify-center rounded-md bg-slate-800 text-slate-300 disabled:opacity-30"
                          >
                            <Plus className="h-3 w-3" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Footer Action */}
            <div className="border-t border-slate-800 bg-slate-950/70 p-4">
              <button
                type="button"
                disabled={selectedTotal !== FUSION_COST}
                onClick={handleConfirmFuse}
                className="flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-fuchsia-500 via-purple-500 to-amber-400 py-3.5 font-display text-base font-bold text-white shadow-xl shadow-fuchsia-500/20 transition active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-40"
              >
                <Sparkles className="h-5 w-5" />
                {selectedTotal === FUSION_COST
                  ? 'Fuse 5 Cards → Mystery Pack!'
                  : `Pick ${FUSION_COST - selectedTotal} More Duplicate${FUSION_COST - selectedTotal === 1 ? '' : 's'}`}
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
