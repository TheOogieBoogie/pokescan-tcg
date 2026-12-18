import { useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { BinderView } from './components/BinderView';
import { BottomNav, type ActiveTab } from './components/BottomNav';
import { CardInspectorModal } from './components/CardInspectorModal';
import { DuplicateModal } from './components/DuplicateModal';
import { Header } from './components/Header';
import { PackRipModal } from './components/PackRipModal';
import { ParentToolsModal } from './components/ParentToolsModal';
import { ScannerView } from './components/ScannerView';
import { UpdateBanner } from './components/UpdateBanner';
import { useAppUpdate } from './hooks/useAppUpdate';
import { useCollection } from './hooks/useCollection';
import type { BoosterPack, OwnedCard, ScannedBarcodeRecord } from './types/tcg';
import { generateSimulatedBarcode } from './utils/packGenerator';
import { playDuplicateSound, unlockAudio } from './utils/sound';

export function App() {
  const {
    collection,
    ownedList,
    scannedBarcodes,
    pendingPack,
    settings,
    cardPools,
    poolSyncing,
    poolCardCount,
    uniqueCount,
    totalCount,
    hitsCount,
    handleBarcodeScanned,
    commitOpenedPack,
    updateSettings,
    refreshPools,
    importBackup,
    resetCollection,
    hasEnvApiKey,
  } = useCollection();

  const appUpdate = useAppUpdate();

  const [activeTab, setActiveTab] = useState<ActiveTab>('scan');
  const [activePack, setActivePack] = useState<BoosterPack | null>(null);
  const [duplicateRecord, setDuplicateRecord] = useState<ScannedBarcodeRecord | null>(null);
  const [inspectedCard, setInspectedCard] = useState<OwnedCard | null>(null);
  const [parentToolsOpen, setParentToolsOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const toastTimerRef = useRef<number | null>(null);

  const showToast = useCallback((message: string) => {
    setToast(message);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 2800);
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    };
  }, []);

  const onBarcode = useCallback(
    (barcode: string) => {
      const outcome = handleBarcodeScanned(barcode);
      if (outcome.status === 'duplicate') {
        playDuplicateSound(settings.muted);
        setDuplicateRecord(outcome.record);
      } else {
        setActivePack(outcome.pack);
      }
    },
    [handleBarcodeScanned, settings.muted]
  );

  const handleSimulateScan = useCallback(() => {
    unlockAudio();
    const fakeCode = generateSimulatedBarcode();
    setActiveTab('scan');
    onBarcode(fakeCode);
  }, [onBarcode]);

  const handleViewCardFromDuplicate = useCallback(
    (cardId: string) => {
      setDuplicateRecord(null);
      setActiveTab('binder');
      const owned = collection[cardId];
      if (owned) {
        setInspectedCard(owned);
      }
    },
    [collection]
  );

  const scannerPaused = Boolean(
    activePack || duplicateRecord || parentToolsOpen || inspectedCard
  );

  return (
    <div className="min-h-dvh bg-[#090e1a] text-slate-100">
      <Header
        muted={settings.muted}
        luckyMode={settings.luckyMode}
        onToggleMute={() => updateSettings({ muted: !settings.muted })}
        onOpenParentTools={() => setParentToolsOpen(true)}
      />

      {/* Non-intrusive OTA update banner (suppressed while ripping a pack) */}
      <UpdateBanner
        visible={appUpdate.updateAvailable && !appUpdate.bannerDismissed && !activePack}
        onUpdate={appUpdate.applyUpdate}
        onDismiss={appUpdate.dismissBanner}
      />

      <main className="relative">
        {activeTab === 'scan' ? (
          <ScannerView
            paused={scannerPaused}
            pendingPack={pendingPack}
            poolCardCount={poolCardCount}
            poolSource={cardPools.source}
            poolSyncing={poolSyncing}
            onBarcodeDetected={onBarcode}
            onOpenPendingPack={() => {
              if (pendingPack) setActivePack(pendingPack);
            }}
          />
        ) : (
          <BinderView
            ownedList={ownedList}
            uniqueCount={uniqueCount}
            totalCount={totalCount}
            hitsCount={hitsCount}
            onSelectCard={(entry) => setInspectedCard(entry)}
            onGoToScanner={() => setActiveTab('scan')}
          />
        )}
      </main>

      <BottomNav
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        hasPendingPack={Boolean(pendingPack)}
        uniqueCount={uniqueCount}
      />

      {/* Pack Ripping & Card Reveal Full-Screen Modal */}
      <AnimatePresence>
        {activePack && (
          <PackRipModal
            pack={activePack}
            muted={settings.muted}
            onCommitPack={commitOpenedPack}
            onSendToBinder={() => {
              setActivePack(null);
              setActiveTab('binder');
              showToast('5 cards added to your Binder!');
            }}
            onClose={() => setActivePack(null)}
          />
        )}
      </AnimatePresence>

      {/* Duplicate Barcode Modal */}
      <DuplicateModal
        record={duplicateRecord}
        onClose={() => setDuplicateRecord(null)}
        onViewInBinder={handleViewCardFromDuplicate}
      />

      {/* Full-Screen Interactive 3D Card Inspector */}
      <CardInspectorModal
        entry={inspectedCard}
        onClose={() => setInspectedCard(null)}
      />

      {/* Parent Tools Modal */}
      <ParentToolsModal
        open={parentToolsOpen}
        settings={settings}
        hasEnvApiKey={hasEnvApiKey}
        poolCardCount={poolCardCount}
        poolSource={cardPools.source}
        poolSyncing={poolSyncing}
        collection={collection}
        scannedBarcodes={scannedBarcodes}
        appUpdate={appUpdate}
        onClose={() => setParentToolsOpen(false)}
        onSimulateScan={handleSimulateScan}
        onUpdateSettings={updateSettings}
        onRefreshPools={refreshPools}
        onImportBackup={importBackup}
        onResetCollection={resetCollection}
        onToast={showToast}
      />

      {/* Lightweight Toast Notification */}
      <AnimatePresence>
        {toast && (
          <motion.div
            initial={{ y: 24, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 16, opacity: 0 }}
            className="pointer-events-none fixed bottom-20 left-1/2 z-50 -translate-x-1/2 whitespace-nowrap rounded-full border border-amber-400/40 bg-slate-900/95 px-4 py-2 text-xs font-bold text-amber-200 shadow-2xl backdrop-blur-md"
          >
            {toast}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

export default App;
