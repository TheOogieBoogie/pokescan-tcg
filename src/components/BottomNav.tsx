import { BookOpen, ScanBarcode, Sparkles, Trophy } from 'lucide-react';

export type ActiveTab = 'scan' | 'binder' | 'play';

interface BottomNavProps {
  activeTab: ActiveTab;
  onSelectTab: (tab: ActiveTab) => void;
  hasPendingPack: boolean;
  uniqueCount: number;
  playAlertCount: number;
  fusionReady: boolean;
}

export function BottomNav({
  activeTab,
  onSelectTab,
  hasPendingPack,
  uniqueCount,
  playAlertCount,
  fusionReady,
}: BottomNavProps) {
  return (
    <nav
      aria-label="Main navigation"
      className="fixed bottom-0 left-0 right-0 z-30 border-t border-slate-800/90 bg-slate-950/92 backdrop-blur-xl pb-[env(safe-area-inset-bottom)]"
    >
      <div className="mx-auto grid h-16 max-w-lg grid-cols-3 gap-2 px-3 py-2">
        <button
          type="button"
          onClick={() => onSelectTab('scan')}
          className={`relative flex items-center justify-center gap-1.5 rounded-2xl font-display text-sm font-semibold transition active:scale-[0.98] ${
            activeTab === 'scan'
              ? 'bg-gradient-to-r from-red-500/20 via-amber-500/20 to-orange-500/20 text-amber-300 ring-1 ring-amber-400/40'
              : 'text-slate-400 hover:bg-slate-900 hover:text-slate-200'
          }`}
        >
          <ScanBarcode className="h-4 w-4" />
          <span>Scan</span>
          {hasPendingPack && (
            <span className="absolute -top-1 right-2 flex items-center gap-0.5 rounded-full bg-amber-400 px-1.5 py-0.5 text-[9px] font-black text-slate-950 shadow-md shadow-amber-400/40 animate-pulse">
              <Sparkles className="h-2.5 w-2.5" />1
            </span>
          )}
        </button>

        <button
          type="button"
          onClick={() => onSelectTab('binder')}
          className={`relative flex items-center justify-center gap-1.5 rounded-2xl font-display text-sm font-semibold transition active:scale-[0.98] ${
            activeTab === 'binder'
              ? 'bg-gradient-to-r from-indigo-500/25 via-sky-500/20 to-purple-500/25 text-sky-300 ring-1 ring-sky-400/40'
              : 'text-slate-400 hover:bg-slate-900 hover:text-slate-200'
          }`}
        >
          <BookOpen className="h-4 w-4" />
          <span>Binder</span>
          {uniqueCount > 0 && (
            <span className="rounded-full border border-slate-700 bg-slate-800 px-1.5 py-0.5 text-[10px] font-bold text-slate-200">
              {uniqueCount}
            </span>
          )}
          {fusionReady && activeTab !== 'binder' && (
            <span
              aria-hidden="true"
              className="absolute right-2.5 top-2 h-2 w-2 rounded-full bg-fuchsia-400 shadow-[0_0_8px_rgba(232,121,249,0.9)]"
            />
          )}
        </button>

        <button
          type="button"
          onClick={() => onSelectTab('play')}
          className={`relative flex items-center justify-center gap-1.5 rounded-2xl font-display text-sm font-semibold transition active:scale-[0.98] ${
            activeTab === 'play'
              ? 'bg-gradient-to-r from-emerald-500/20 via-amber-500/20 to-fuchsia-500/20 text-amber-200 ring-1 ring-amber-400/40'
              : 'text-slate-400 hover:bg-slate-900 hover:text-slate-200'
          }`}
        >
          <Trophy className="h-4 w-4" />
          <span>Play</span>
          {playAlertCount > 0 && (
            <span className="flex h-4 min-w-4 items-center justify-center rounded-full bg-amber-400 px-1 text-[10px] font-black text-slate-950 shadow-md shadow-amber-400/40 animate-pulse">
              {playAlertCount}
            </span>
          )}
        </button>
      </div>
    </nav>
  );
}
