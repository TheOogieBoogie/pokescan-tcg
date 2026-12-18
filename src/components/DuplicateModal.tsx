import { AnimatePresence, motion } from 'framer-motion';
import { BookOpen, Calendar, ScanBarcode, X } from 'lucide-react';
import type { ScannedBarcodeRecord } from '../types/tcg';
import { RARITY_META } from '../utils/rarity';
import { CardTile } from './CardTile';

interface DuplicateModalProps {
  record: ScannedBarcodeRecord | null;
  onClose: () => void;
  onViewInBinder: (cardId: string) => void;
}

export function DuplicateModal({
  record,
  onClose,
  onViewInBinder,
}: DuplicateModalProps) {
  return (
    <AnimatePresence>
      {record && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/85 p-4 backdrop-blur-md"
          onClick={onClose}
        >
          <motion.div
            initial={{ scale: 0.9, y: 20, opacity: 0 }}
            animate={{ scale: 1, y: 0, opacity: 1 }}
            exit={{ scale: 0.92, y: 12, opacity: 0 }}
            transition={{ type: 'spring', stiffness: 360, damping: 28 }}
            onClick={(e) => e.stopPropagation()}
            className="relative w-full max-w-sm overflow-hidden rounded-3xl border border-amber-400/30 bg-slate-900 p-5 text-center shadow-2xl"
          >
            <button
              type="button"
              onClick={onClose}
              aria-label="Close"
              className="absolute right-3.5 top-3.5 rounded-full bg-slate-800/80 p-1.5 text-slate-400 transition hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>

            <div className="mx-auto mb-2 inline-flex items-center gap-1.5 rounded-full border border-amber-400/40 bg-amber-400/15 px-3 py-1 text-xs font-bold text-amber-300">
              <ScanBarcode className="h-3.5 w-3.5" />
              Already Scanned!
            </div>

            <h2 className="font-display text-xl font-bold text-white">
              You already opened the pack from this item!
            </h2>
            <p className="mt-1 text-xs text-slate-400">
              Here&apos;s your rarest pull from that pack:
            </p>

            {/* Highest-rarity card from that original pack */}
            <div className="mx-auto my-4 w-44">
              <CardTile card={record.highestCard} size="md" showHolo />
            </div>

            <div className="space-y-1">
              <p className="font-display text-base font-bold text-white">
                {record.highestCard.name}
              </p>
              <div className="flex items-center justify-center gap-2">
                <span
                  className={`rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${
                    RARITY_META[record.highestCard.rarityTier].badgeClass
                  }`}
                >
                  {record.highestCard.rarity}
                </span>
                <span className="text-xs text-slate-400">
                  {record.highestCard.set.name}
                </span>
              </div>
              <div className="flex flex-wrap items-center justify-center gap-3 pt-1 text-[11px] text-slate-400">
                <span className="inline-flex items-center gap-1">
                  <Calendar className="h-3 w-3" />
                  {new Date(record.scannedAt).toLocaleDateString()}
                </span>
                {record.itemLabel && (
                  <span className="rounded-full border border-slate-700 bg-slate-800 px-2 py-0.5 font-semibold text-amber-200">
                    {record.itemLabel}
                  </span>
                )}
                <span className="font-mono text-slate-500">#{record.barcode}</span>
              </div>
            </div>

            <div className="mt-5 grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => onViewInBinder(record.highestCard.id)}
                className="flex items-center justify-center gap-1.5 rounded-2xl border border-sky-400/40 bg-sky-500/15 px-3 py-3 text-xs font-bold text-sky-200 transition active:scale-95 hover:bg-sky-500/25"
              >
                <BookOpen className="h-4 w-4" />
                View in Binder
              </button>
              <button
                type="button"
                onClick={onClose}
                className="rounded-2xl bg-gradient-to-r from-amber-400 to-orange-400 px-3 py-3 text-xs font-extrabold text-slate-950 shadow-lg shadow-amber-500/25 transition active:scale-95 hover:brightness-105"
              >
                Scan Another
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
