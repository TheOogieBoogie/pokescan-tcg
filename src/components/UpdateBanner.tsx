import { AnimatePresence, motion } from 'framer-motion';
import { RefreshCw, Sparkles, X } from 'lucide-react';

interface UpdateBannerProps {
  visible: boolean;
  onUpdate: () => void;
  onDismiss: () => void;
}

export function UpdateBanner({ visible, onUpdate, onDismiss }: UpdateBannerProps) {
  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          initial={{ y: -60, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={{ y: -60, opacity: 0 }}
          className="mx-auto mt-2 w-full max-w-lg px-4"
        >
          <div className="flex items-center justify-between gap-3 rounded-2xl border border-emerald-400/40 bg-gradient-to-r from-emerald-950/95 via-teal-950/95 to-slate-900/95 px-3.5 py-2.5 shadow-lg shadow-emerald-950/50 backdrop-blur-md">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-emerald-400/20 text-emerald-300">
                <Sparkles className="h-4 w-4" />
              </div>
              <div className="min-w-0">
                <p className="truncate text-xs font-bold text-emerald-100">
                  New PokéScan Update Ready!
                </p>
                <p className="truncate text-[11px] text-emerald-300/80">
                  Your cards & binder stay completely safe.
                </p>
              </div>
            </div>

            <div className="flex shrink-0 items-center gap-1.5">
              <button
                type="button"
                onClick={onUpdate}
                className="flex items-center gap-1.5 rounded-xl bg-emerald-400 px-3 py-1.5 text-xs font-extrabold text-slate-950 shadow transition active:scale-95 hover:bg-emerald-300"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                Update
              </button>
              <button
                type="button"
                onClick={onDismiss}
                aria-label="Dismiss update banner"
                className="rounded-lg p-1 text-emerald-300/70 transition hover:bg-emerald-800/40 hover:text-emerald-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
