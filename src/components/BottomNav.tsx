import { BookOpen, ScanBarcode, Sparkles } from 'lucide-react';

export type ActiveTab = 'scan' | 'binder';

interface BottomNavProps {
  activeTab: ActiveTab;
  onSelectTab: (tab: ActiveTab) => void;
  hasPendingPack: boolean;
  uniqueCount: number;
}

export function BottomNav({
  activeTab,
  onSelectTab,
  hasPendingPack,
  uniqueCount,
}: BottomNavProps) {
  return (
    <nav
      aria-label="Main navigation"
      className="fixed bottom-0 left-0 right-0 z-30 border-t border-slate-800/90 bg-slate-950/90 backdrop-blur-xl pb-[env(safe-area-inset-bottom)]"
    >
      <div className="mx-auto grid h-16 max-w-lg grid-cols-2 gap-2 px-4 py-2">
        <button
          type="button"
          onClick={() => onSelectTab('scan')}
          className={`relative flex items-center justify-center gap-2 rounded-2xl font-display text-base font-semibold transition active:scale-[0.98] ${
            activeTab === 'scan'
              ? 'bg-gradient-to-r from-red-500/20 via-amber-500/20 to-orange-500/20 text-amber-300 ring-1 ring-amber-400/40'
              : 'text-slate-400 hover:bg-slate-900 hover:text-slate-200'
          }`}
        >
          <ScanBarcode className="h-5 w-5" />
          <span>Scan</span>
          {hasPendingPack && (
            <span className="absolute right-3 top-1.5 flex items-center gap-1 rounded-full bg-amber-400 px-2 py-0.5 text-[10px] font-extrabold text-slate-950 shadow-md shadow-amber-400/40 animate-pulse">
              <Sparkles className="h-2.5 w-2.5" />1 Pack
            </span>
          )}
        </button>

        <button
          type="button"
          onClick={() => onSelectTab('binder')}
          className={`relative flex items-center justify-center gap-2 rounded-2xl font-display text-base font-semibold transition active:scale-[0.98] ${
            activeTab === 'binder'
              ? 'bg-gradient-to-r from-indigo-500/25 via-sky-500/20 to-purple-500/25 text-sky-300 ring-1 ring-sky-400/40'
              : 'text-slate-400 hover:bg-slate-900 hover:text-slate-200'
          }`}
        >
          <BookOpen className="h-5 w-5" />
          <span>Binder</span>
          {uniqueCount > 0 && (
            <span className="rounded-full bg-slate-800 px-2 py-0.5 text-[11px] font-bold text-slate-200 border border-slate-700">
              {uniqueCount}
            </span>
          )}
        </button>
      </div>
    </nav>
  );
}
