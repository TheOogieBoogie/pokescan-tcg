import { useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  CheckCircle2,
  Database,
  Download,
  ExternalLink,
  KeyRound,
  RefreshCw,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Trash2,
  Upload,
  Volume2,
  VolumeX,
  Wand2,
  X,
} from 'lucide-react';
import type { AppUpdateState } from '../hooks/useAppUpdate';
import { isNativeCapacitorApp } from '../services/pwaUpdate';
import { createSaveBackup, validateAndParseSave } from '../services/storage';
import type {
  AppSettings,
  DailyProgressState,
  OwnedCard,
  PlayerExtras,
  PoolHydrationProgress,
  SaveBackup,
  ScannedBarcodeRecord,
} from '../types/tcg';

interface ParentToolsModalProps {
  open: boolean;
  settings: AppSettings;
  poolCardCount: number;
  poolSource: 'api' | 'fallback';
  poolSyncing: boolean;
  poolProgress: PoolHydrationProgress;
  collection: Record<string, OwnedCard>;
  scannedBarcodes: Record<string, ScannedBarcodeRecord>;
  extras: PlayerExtras;
  dailyProgress: DailyProgressState;
  appUpdate: AppUpdateState;
  onClose: () => void;
  onSimulateScan: () => void;
  onUpdateSettings: (patch: Partial<AppSettings>) => void;
  onRefreshPools: () => Promise<unknown>;
  onImportBackup: (backup: SaveBackup) => Promise<void>;
  onResetCollection: () => Promise<void>;
  onToast: (message: string) => void;
}

export function ParentToolsModal({
  open,
  settings,
  poolCardCount,
  poolSource,
  poolSyncing,
  poolProgress,
  collection,
  scannedBarcodes,
  extras,
  dailyProgress,
  appUpdate,
  onClose,
  onSimulateScan,
  onUpdateSettings,
  onRefreshPools,
  onImportBackup,
  onResetCollection,
  onToast,
}: ParentToolsModalProps) {
  const [confirmReset, setConfirmReset] = useState(false);
  const [importError, setImportError] = useState('');
  const [updateCheckMsg, setUpdateCheckMsg] = useState('');
  const [showTokenBox, setShowTokenBox] = useState(false);
  const [tokenDraft, setTokenDraft] = useState(settings.githubToken);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const handleRefreshPool = async () => {
    await onRefreshPools();
    onToast('Fresh Pokémon card pool loaded from TCGdex!');
  };

  const handleExport = () => {
    const backup = createSaveBackup(
      collection,
      scannedBarcodes,
      settings,
      extras,
      dailyProgress
    );
    const blob = new Blob([JSON.stringify(backup, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    const dateStamp = new Date().toISOString().slice(0, 10);
    a.href = url;
    a.download = `pokescan-tcg-backup-${dateStamp}.json`;
    a.click();
    URL.revokeObjectURL(url);
    onToast('Binder backup downloaded!');
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setImportError('');
    try {
      const text = await file.text();
      const parsed = validateAndParseSave(text);
      await onImportBackup(parsed);
      const count = Object.keys(parsed.collection).length;
      onToast(`Restored ${count} unique cards to the binder!`);
      onClose();
    } catch (err) {
      setImportError(err instanceof Error ? err.message : 'Failed to import JSON file.');
    }
  };

  const handleCheckUpdates = async () => {
    setUpdateCheckMsg('');
    const found = await appUpdate.checkForUpdate();
    if (found) {
      setUpdateCheckMsg('Update ready! Tap "Download & Install" below.');
    } else if (!appUpdate.errorMessage) {
      setUpdateCheckMsg('You are on the latest version.');
    }
  };

  const handleSaveGithubToken = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = tokenDraft.trim();
    onUpdateSettings({ githubToken: cleaned });
    setUpdateCheckMsg('');
    onToast(cleaned ? 'GitHub token saved!' : 'GitHub token cleared.');
    const found = await appUpdate.checkForUpdate(cleaned);
    if (found) {
      setUpdateCheckMsg('Update ready! Tap "Download & Install" below.');
    }
  };

  const handleReset = async () => {
    await onResetCollection();
    setConfirmReset(false);
    onToast('Collection and scan history cleared.');
    onClose();
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
          className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/85 p-3 backdrop-blur-md sm:items-center"
        >
          <motion.div
            initial={{ y: 40, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 30, opacity: 0 }}
            onClick={(e) => e.stopPropagation()}
            className="max-h-[88dvh] w-full max-w-md overflow-y-auto rounded-3xl border border-slate-700/80 bg-slate-900 p-5 shadow-2xl"
          >
            {/* Header */}
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div className="flex items-center gap-2">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-400/15 text-amber-300">
                  <ShieldCheck className="h-5 w-5" />
                </div>
                <div>
                  <h2 className="font-display text-lg font-bold text-white">
                    Parent Tools
                  </h2>
                  <p className="text-[11px] text-slate-400">
                    Settings, testing, backups &amp; over-the-air updates
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close Parent Tools"
                className="rounded-full bg-slate-800 p-1.5 text-slate-400 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4 space-y-4">
              {/* 1. Simulate Scan */}
              <section className="rounded-2xl border border-amber-400/30 bg-amber-400/10 p-3.5">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <h3 className="text-sm font-bold text-amber-100">Simulate Scan</h3>
                    <p className="text-[11px] text-amber-200/75">
                      Generate a random barcode to test ripping a pack without a camera.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onSimulateScan();
                    }}
                    className="flex shrink-0 items-center gap-1.5 rounded-xl bg-amber-400 px-3.5 py-2.5 text-xs font-extrabold text-slate-950 shadow transition active:scale-95 hover:bg-amber-300"
                  >
                    <Wand2 className="h-3.5 w-3.5" />
                    Test Pack
                  </button>
                </div>
              </section>

              {/* 2. Lucky Mode Toggle */}
              <section className="rounded-2xl border border-slate-800 bg-slate-950/60 p-3.5">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Sparkles className="h-4 w-4 text-amber-400" />
                    <h3 className="text-sm font-bold text-white">Pack Pull Odds</h3>
                  </div>
                </div>
                <div className="mt-2.5 grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => onUpdateSettings({ luckyMode: true })}
                    className={`rounded-xl border px-3 py-2.5 text-left transition ${
                      settings.luckyMode
                        ? 'border-amber-400/70 bg-amber-400/15 text-amber-100'
                        : 'border-slate-800 bg-slate-900 text-slate-400'
                    }`}
                  >
                    <p className="text-xs font-extrabold">Kid Mode (Lucky)</p>
                    <p className="mt-0.5 text-[10px] opacity-80">
                      Guaranteed hit on Slot 5 (45% Holo, 30% EX/V, 18% Ultra, 7% Secret)
                    </p>
                  </button>
                  <button
                    type="button"
                    onClick={() => onUpdateSettings({ luckyMode: false })}
                    className={`rounded-xl border px-3 py-2.5 text-left transition ${
                      !settings.luckyMode
                        ? 'border-sky-400/70 bg-sky-500/15 text-sky-100'
                        : 'border-slate-800 bg-slate-900 text-slate-400'
                    }`}
                  >
                    <p className="text-xs font-extrabold">Classic Mode</p>
                    <p className="mt-0.5 text-[10px] opacity-80">
                      Standard TCG odds (60% Rare, 20% Holo, 12% EX/V, 6% Ultra, 2% Secret)
                    </p>
                  </button>
                </div>
              </section>

              {/* 3. Sound Effects & Haptics Toggles */}
              <section className="space-y-2.5 rounded-2xl border border-slate-800 bg-slate-950/60 p-3.5">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2.5">
                    {settings.muted ? (
                      <VolumeX className="h-4 w-4 text-slate-500" />
                    ) : (
                      <Volume2 className="h-4 w-4 text-sky-400" />
                    )}
                    <div>
                      <p className="text-xs font-bold text-white">Sound Effects &amp; Chimes</p>
                      <p className="text-[11px] text-slate-400">
                        {settings.muted ? 'Muted' : 'Enabled for pack rips & hits'}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onUpdateSettings({ muted: !settings.muted })}
                    className={`rounded-xl px-3 py-1.5 text-xs font-bold transition ${
                      settings.muted
                        ? 'bg-slate-800 text-slate-300'
                        : 'border border-sky-400/40 bg-sky-500/20 text-sky-300'
                    }`}
                  >
                    {settings.muted ? 'Unmute' : 'Mute'}
                  </button>
                </div>

                <div className="flex items-center justify-between border-t border-slate-800/80 pt-2.5">
                  <div className="flex items-center gap-2.5">
                    <Smartphone
                      className={`h-4 w-4 ${
                        settings.hapticsEnabled ? 'text-amber-400' : 'text-slate-500'
                      }`}
                    />
                    <div>
                      <p className="text-xs font-bold text-white">Haptic Vibration</p>
                      <p className="text-[11px] text-slate-400">
                        {settings.hapticsEnabled
                          ? 'Gentle rumble on scans, rips & hits'
                          : 'Off'}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateSettings({ hapticsEnabled: !settings.hapticsEnabled })
                    }
                    className={`rounded-xl px-3 py-1.5 text-xs font-bold transition ${
                      settings.hapticsEnabled
                        ? 'border border-amber-400/40 bg-amber-400/20 text-amber-200'
                        : 'bg-slate-800 text-slate-300'
                    }`}
                  >
                    {settings.hapticsEnabled ? 'On' : 'Off'}
                  </button>
                </div>
              </section>

              {/* 4. Card Database (TCGdex — Free & Open Source) */}
              <section className="rounded-2xl border border-slate-800 bg-slate-950/60 p-3.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    <Database className="h-4 w-4 text-indigo-400" />
                    <h3 className="text-xs font-bold text-white">
                      Card Database (TCGdex)
                    </h3>
                  </div>
                  <span className="text-[10px] font-semibold text-slate-400">
                    {poolSyncing
                      ? `${poolProgress.loaded} / ${poolProgress.target} syncing...`
                      : `${poolCardCount} cached (${poolSource === 'api' ? 'live' : 'starter'})`}
                  </span>
                </div>
                <p className="mt-1 text-[11px] text-slate-400">
                  Powered by TCGdex API v2 — 100% free &amp; open-source with no API key required. Tap refresh anytime to load a brand-new mix of Pokémon cards.
                </p>
                <button
                  type="button"
                  disabled={poolSyncing}
                  onClick={handleRefreshPool}
                  className="mt-2.5 flex w-full items-center justify-center gap-1.5 rounded-xl bg-indigo-500 py-2 text-xs font-bold text-white transition active:scale-95 disabled:opacity-50"
                >
                  <RefreshCw className={`h-3.5 w-3.5 ${poolSyncing ? 'animate-spin' : ''}`} />
                  {poolSyncing ? 'Refreshing Card Pool...' : 'Refresh Card Pool Now'}
                </button>
              </section>

              {/* 5. App Updates (GitHub Releases In-App Updater for Android APK / OTA for Web PWA) */}
              <section className="rounded-2xl border border-emerald-500/30 bg-emerald-950/25 p-3.5">
                {isNativeCapacitorApp() ? (
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <h3 className="text-xs font-bold text-emerald-100">
                          App Updates (GitHub Releases)
                        </h3>
                        <p className="font-mono text-[10px] text-emerald-300/80">
                          Installed: v{appUpdate.currentVersion}
                          {appUpdate.latestVersion
                            ? ` · Latest: v${appUpdate.latestVersion}`
                            : ''}
                        </p>
                      </div>
                      <button
                        type="button"
                        disabled={appUpdate.checking || appUpdate.downloading}
                        onClick={handleCheckUpdates}
                        className="flex items-center gap-1.5 rounded-xl border border-emerald-400/40 bg-emerald-500/15 px-3 py-1.5 text-xs font-bold text-emerald-200 transition active:scale-95 disabled:opacity-50"
                      >
                        <RefreshCw
                          className={`h-3.5 w-3.5 ${appUpdate.checking ? 'animate-spin' : ''}`}
                        />
                        Check
                      </button>
                    </div>

                    <p className="mt-1.5 text-[11px] text-slate-300">
                      Checks GitHub Releases for newer signed APKs and installs them in place without erasing her binder or scanned barcodes.
                    </p>

                    {updateCheckMsg && !appUpdate.errorMessage && (
                      <p className="mt-2 flex items-center gap-1 text-[11px] font-semibold text-emerald-300">
                        <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                        {updateCheckMsg}
                      </p>
                    )}

                    {appUpdate.permissionRequired && (
                      <p className="mt-2 rounded-xl border border-amber-400/40 bg-amber-400/10 p-2 text-[11px] font-semibold text-amber-200">
                        Enable &ldquo;Allow from this source&rdquo; in Android Settings, then tap Install again — the APK is already downloaded!
                      </p>
                    )}

                    {appUpdate.errorMessage && (
                      <p className="mt-2 text-[11px] font-medium text-amber-300">
                        {appUpdate.errorMessage}
                      </p>
                    )}

                    {appUpdate.downloading && (
                      <div className="mt-2.5 space-y-1">
                        <div className="flex justify-between text-[10px] font-bold text-emerald-200">
                          <span>Downloading PokeScan-TCG.apk...</span>
                          <span>{appUpdate.downloadPercent}%</span>
                        </div>
                        <div className="h-2 w-full overflow-hidden rounded-full bg-slate-900">
                          <div
                            className="h-full rounded-full bg-gradient-to-r from-emerald-400 to-amber-300 transition-all duration-150"
                            style={{ width: `${Math.max(4, appUpdate.downloadPercent)}%` }}
                          />
                        </div>
                      </div>
                    )}

                    {appUpdate.updateAvailable && (
                      <button
                        type="button"
                        disabled={appUpdate.downloading}
                        onClick={() => void appUpdate.applyUpdate()}
                        className="mt-2.5 flex w-full items-center justify-center gap-1.5 rounded-xl bg-emerald-400 py-2.5 text-xs font-extrabold text-slate-950 shadow transition active:scale-95 disabled:opacity-60"
                      >
                        <Download className="h-3.5 w-3.5" />
                        {appUpdate.downloading
                          ? `Downloading (${appUpdate.downloadPercent}%)...`
                          : appUpdate.permissionRequired
                            ? 'Install Downloaded APK'
                            : `Download & Install v${appUpdate.latestVersion ?? 'Latest'}`}
                      </button>
                    )}

                    <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 border-t border-emerald-500/20 pt-2.5">
                      <button
                        type="button"
                        onClick={() => setShowTokenBox((v) => !v)}
                        className="inline-flex items-center gap-1 text-[11px] font-bold text-slate-300 hover:text-white"
                      >
                        <KeyRound className="h-3 w-3 text-amber-400" />
                        {settings.githubToken
                          ? 'Private Repo Token (Saved)'
                          : 'Private Repo Token (Optional)'}
                      </button>
                      <button
                        type="button"
                        onClick={() => void appUpdate.openReleases()}
                        className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-300 hover:text-emerald-200"
                      >
                        <ExternalLink className="h-3 w-3" />
                        Open GitHub Releases
                      </button>
                    </div>

                    {(showTokenBox || appUpdate.authRequired) && (
                      <form
                        onSubmit={handleSaveGithubToken}
                        className="mt-2.5 space-y-2 rounded-xl border border-slate-800 bg-slate-950/70 p-2.5"
                      >
                        <p className="text-[10px] leading-relaxed text-slate-400">
                          Only needed if your GitHub repo is private. Paste a fine-grained token with <span className="font-semibold text-slate-200">Contents: Read-only</span> access. Stored only on this device.
                        </p>
                        <div className="flex gap-1.5">
                          <input
                            type="password"
                            value={tokenDraft}
                            onChange={(e) => setTokenDraft(e.target.value)}
                            placeholder="github_pat_..."
                            className="flex-1 rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 font-mono text-[11px] text-white placeholder:text-slate-600 focus:border-emerald-400 focus:outline-none"
                          />
                          <button
                            type="submit"
                            className="rounded-lg bg-emerald-500 px-3 py-1.5 text-[11px] font-extrabold text-slate-950"
                          >
                            Save
                          </button>
                        </div>
                      </form>
                    )}
                  </div>
                ) : (
                  <>
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <h3 className="text-xs font-bold text-emerald-100">
                          App Updates (Over-the-Air)
                        </h3>
                        <p className="font-mono text-[10px] text-emerald-300/80">
                          Installed: v{appUpdate.currentVersion}
                        </p>
                      </div>
                      <button
                        type="button"
                        disabled={appUpdate.checking}
                        onClick={handleCheckUpdates}
                        className="flex items-center gap-1.5 rounded-xl border border-emerald-400/40 bg-emerald-500/15 px-3 py-1.5 text-xs font-bold text-emerald-200 transition active:scale-95 disabled:opacity-50"
                      >
                        <RefreshCw
                          className={`h-3.5 w-3.5 ${appUpdate.checking ? 'animate-spin' : ''}`}
                        />
                        Check
                      </button>
                    </div>
                    <p className="mt-1.5 text-[11px] text-slate-300">
                      Updates install automatically in place without reinstalling from the home screen—her binder &amp; barcodes are never erased.
                    </p>
                    {updateCheckMsg && (
                      <p className="mt-1.5 flex items-center gap-1 text-[11px] font-semibold text-emerald-300">
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        {updateCheckMsg}
                      </p>
                    )}
                    {appUpdate.updateAvailable && (
                      <button
                        type="button"
                        onClick={appUpdate.applyUpdate}
                        className="mt-2.5 flex w-full items-center justify-center gap-1.5 rounded-xl bg-emerald-400 py-2.5 text-xs font-extrabold text-slate-950 shadow transition active:scale-95"
                      >
                        <RefreshCw className="h-3.5 w-3.5" />
                        Install Update Now
                      </button>
                    )}
                  </>
                )}
              </section>

              {/* 6. Export / Import Save (JSON) */}
              <section className="rounded-2xl border border-slate-800 bg-slate-950/60 p-3.5">
                <h3 className="text-xs font-bold text-white">Backup &amp; Transfer Binder</h3>
                <p className="mt-0.5 text-[11px] text-slate-400">
                  Export or restore her collection &amp; scanned barcode history as a JSON file.
                </p>
                <div className="mt-2.5 grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={handleExport}
                    className="flex items-center justify-center gap-1.5 rounded-xl border border-slate-700 bg-slate-900 py-2.5 text-xs font-bold text-slate-200 transition active:scale-95 hover:border-slate-500"
                  >
                    <Download className="h-3.5 w-3.5 text-sky-400" />
                    Export JSON
                  </button>
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="flex items-center justify-center gap-1.5 rounded-xl border border-slate-700 bg-slate-900 py-2.5 text-xs font-bold text-slate-200 transition active:scale-95 hover:border-slate-500"
                  >
                    <Upload className="h-3.5 w-3.5 text-amber-400" />
                    Import JSON
                  </button>
                </div>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="application/json,.json"
                  onChange={handleImportFile}
                  className="hidden"
                />
                {importError && (
                  <p className="mt-2 text-xs font-medium text-rose-400">{importError}</p>
                )}
              </section>

              {/* 7. Reset Collection (Protected) */}
              <section className="rounded-2xl border border-rose-500/30 bg-rose-950/20 p-3.5">
                {!confirmReset ? (
                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <h3 className="text-xs font-bold text-rose-200">Reset Collection</h3>
                      <p className="text-[11px] text-rose-300/70">
                        Clears all cards and scanned barcode history.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setConfirmReset(true)}
                      className="flex shrink-0 items-center gap-1 rounded-xl border border-rose-500/50 bg-rose-500/15 px-3 py-2 text-xs font-bold text-rose-200 transition active:scale-95 hover:bg-rose-500/25"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      Reset
                    </button>
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    <p className="text-xs font-bold text-rose-200">
                      Are you sure? This permanently erases all {Object.keys(collection).length} unique cards and {Object.keys(scannedBarcodes).length} scanned barcodes.
                    </p>
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => setConfirmReset(false)}
                        className="rounded-xl border border-slate-700 bg-slate-800 py-2 text-xs font-bold text-slate-200"
                      >
                        Cancel
                      </button>
                      <button
                        type="button"
                        onClick={handleReset}
                        className="rounded-xl bg-rose-600 py-2 text-xs font-extrabold text-white shadow"
                      >
                        Yes, Erase All
                      </button>
                    </div>
                  </div>
                )}
              </section>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
