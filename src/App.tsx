import { useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { BinderView } from './components/BinderView';
import { BottomNav, type ActiveTab } from './components/BottomNav';
import { CardInspectorModal } from './components/CardInspectorModal';
import { DuplicateModal } from './components/DuplicateModal';
import { FusionModal } from './components/FusionModal';
import { Header } from './components/Header';
import { PackRipModal } from './components/PackRipModal';
import { ParentToolsModal } from './components/ParentToolsModal';
import { PlayHubView } from './components/PlayHubView';
import { ScannerView } from './components/ScannerView';
import { UpdateBanner } from './components/UpdateBanner';
import { useAppUpdate } from './hooks/useAppUpdate';
import { useCollection } from './hooks/useCollection';
import type {
  BoosterPack,
  OwnedCard,
  PackThemeId,
  ScannedBarcodeRecord,
} from './types/tcg';
import type { BadgeDefinition } from './utils/badges';
import { vibrateScanLock, vibrateSuccess } from './utils/haptics';
import { generateSimulatedBarcode } from './utils/packGenerator';
import {
  playBadgeChime,
  playDuplicateSound,
  playFusionSound,
  playSuccessSound,
  unlockAudio,
} from './utils/sound';

export function App() {
  const [toast, setToast] = useState<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const mutedRef = useRef(false);
  const hapticsRef = useRef(true);

  const showToast = useCallback((message: string) => {
    setToast(message);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 3000);
  }, []);

  const handleBadgesUnlocked = useCallback(
    (badges: BadgeDefinition[]) => {
      if (badges.length === 0) return;
      playBadgeChime(mutedRef.current);
      vibrateSuccess(hapticsRef.current);
      const first = badges[0];
      const suffix = badges.length > 1 ? ` (+${badges.length - 1} more!)` : '';
      showToast(`🏆 Badge Unlocked: ${first.title}!${suffix}`);
    },
    [showToast]
  );

  const {
    collection,
    ownedList,
    scannedBarcodes,
    pendingPack,
    settings,
    extras,
    dailyProgress,
    cardPools,
    poolSyncing,
    poolProgress,
    poolCardCount,
    uniqueCount,
    totalCount,
    hitsCount,
    extraDuplicateCount,
    claimableMissionsCount,
    badgeStatuses,
    handleBarcodeScanned,
    selectPendingPackTheme,
    updatePackItemLabel,
    commitOpenedPack,
    toggleFavorite,
    setBuddyCard,
    fuseDuplicates,
    claimMissionReward,
    recordQuizResult,
    claimQuizBonusPack,
    updateSettings,
    refreshPools,
    importBackup,
    resetCollection,
  } = useCollection(handleBadgesUnlocked);

  mutedRef.current = settings.muted;
  hapticsRef.current = settings.hapticsEnabled;

  const appUpdate = useAppUpdate(settings.githubToken);

  const [activeTab, setActiveTab] = useState<ActiveTab>('scan');
  const [activePack, setActivePack] = useState<BoosterPack | null>(null);
  const [duplicateRecord, setDuplicateRecord] =
    useState<ScannedBarcodeRecord | null>(null);
  const [inspectedCardId, setInspectedCardId] = useState<string | null>(null);
  const [fusionOpen, setFusionOpen] = useState(false);
  const [parentToolsOpen, setParentToolsOpen] = useState(false);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    };
  }, []);

  const inspectedCard: OwnedCard | null = inspectedCardId
    ? collection[inspectedCardId] ?? null
    : null;
  const buddyCard: OwnedCard | null = extras.buddyCardId
    ? collection[extras.buddyCardId] ?? null
    : null;

  const onBarcode = useCallback(
    (barcode: string, itemLabel?: string) => {
      const outcome = handleBarcodeScanned(barcode, itemLabel);
      if (outcome.status === 'duplicate') {
        playDuplicateSound(settings.muted);
        vibrateScanLock(settings.hapticsEnabled);
        setDuplicateRecord(outcome.record);
      } else {
        vibrateScanLock(settings.hapticsEnabled);
        setActivePack(outcome.pack);
      }
    },
    [handleBarcodeScanned, settings.muted, settings.hapticsEnabled]
  );

  const handleSimulateScan = useCallback(() => {
    unlockAudio();
    const fakeCode = generateSimulatedBarcode();
    setActiveTab('scan');
    onBarcode(fakeCode);
  }, [onBarcode]);

  const handleViewCardFromDuplicate = useCallback((cardId: string) => {
    setDuplicateRecord(null);
    setActiveTab('binder');
    setInspectedCardId(cardId);
  }, []);

  const handleSelectPackTheme = useCallback(
    (theme: PackThemeId) => {
      const updated = selectPendingPackTheme(theme);
      setActivePack((prev) =>
        updated ?? (prev ? { ...prev, theme, themeChosen: true } : prev)
      );
    },
    [selectPendingPackTheme]
  );

  const handleUpdatePackLabel = useCallback(
    (label: string) => {
      setActivePack((prev) => {
        if (!prev) return prev;
        updatePackItemLabel(prev.id, prev.barcode, prev.packSource, label);
        const cleaned = label.trim();
        return { ...prev, itemLabel: cleaned || undefined };
      });
    },
    [updatePackItemLabel]
  );

  const handleFuseDuplicates = useCallback(
    (cardIds: string[]) => {
      const pack = fuseDuplicates(cardIds);
      if (!pack) {
        showToast('Need 5 extra duplicates to fuse!');
        return;
      }
      playFusionSound(settings.muted);
      vibrateSuccess(settings.hapticsEnabled);
      setFusionOpen(false);
      setActivePack(pack);
    },
    [fuseDuplicates, settings.muted, settings.hapticsEnabled, showToast]
  );

  const handleClaimMission = useCallback(
    (missionId: string) => {
      const pack = claimMissionReward(missionId);
      if (!pack) return;
      playSuccessSound(settings.muted);
      vibrateSuccess(settings.hapticsEnabled);
      setActivePack(pack);
    },
    [claimMissionReward, settings.muted, settings.hapticsEnabled]
  );

  const handleClaimQuizBonus = useCallback(() => {
    const pack = claimQuizBonusPack();
    if (!pack) {
      showToast('Already claimed today’s Quiz Bonus Pack!');
      return;
    }
    playSuccessSound(settings.muted);
    vibrateSuccess(settings.hapticsEnabled);
    setActivePack(pack);
  }, [claimQuizBonusPack, settings.muted, settings.hapticsEnabled, showToast]);

  const handleToggleFavorite = useCallback(
    (cardId: string) => {
      const isNowFav = toggleFavorite(cardId);
      vibrateSuccess(settings.hapticsEnabled);
      const name = collection[cardId]?.card.name || 'Card';
      showToast(
        isNowFav ? `❤️ Added ${name} to Favorites!` : `Removed ${name} from Favorites`
      );
    },
    [toggleFavorite, settings.hapticsEnabled, collection, showToast]
  );

  const handleToggleBuddy = useCallback(
    (cardId: string) => {
      const isNowBuddy = setBuddyCard(cardId);
      vibrateSuccess(settings.hapticsEnabled);
      const name = collection[cardId]?.card.name || 'Pokémon';
      showToast(
        isNowBuddy
          ? `⭐ ${name} is now your Buddy Pokémon!`
          : 'Buddy Pokémon cleared'
      );
    },
    [setBuddyCard, settings.hapticsEnabled, collection, showToast]
  );

  const scannerPaused = Boolean(
    activePack ||
      duplicateRecord ||
      parentToolsOpen ||
      inspectedCard ||
      fusionOpen
  );

  return (
    <div className="min-h-dvh bg-[#090e1a] text-slate-100">
      <Header
        muted={settings.muted}
        luckyMode={settings.luckyMode}
        streak={dailyProgress.streak}
        onToggleMute={() => updateSettings({ muted: !settings.muted })}
        onOpenParentTools={() => setParentToolsOpen(true)}
      />

      {/* Non-intrusive OTA / GitHub Release update banner (suppressed while ripping a pack) */}
      <UpdateBanner
        visible={
          appUpdate.updateAvailable && !appUpdate.bannerDismissed && !activePack
        }
        latestVersion={appUpdate.latestVersion}
        downloading={appUpdate.downloading}
        downloadPercent={appUpdate.downloadPercent}
        permissionRequired={appUpdate.permissionRequired}
        onUpdate={() => void appUpdate.applyUpdate()}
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
            poolProgress={poolProgress}
            dailyProgress={dailyProgress}
            buddyCard={buddyCard}
            onBarcodeDetected={onBarcode}
            onOpenPendingPack={() => {
              if (pendingPack) setActivePack(pendingPack);
            }}
            onOpenPlayTab={() => setActiveTab('play')}
            onClaimMissionReward={handleClaimMission}
            onInspectBuddy={(entry) => setInspectedCardId(entry.card.id)}
          />
        ) : activeTab === 'binder' ? (
          <BinderView
            ownedList={ownedList}
            uniqueCount={uniqueCount}
            totalCount={totalCount}
            hitsCount={hitsCount}
            favoriteIds={extras.favoriteIds}
            buddyCardId={extras.buddyCardId}
            extraDuplicateCount={extraDuplicateCount}
            onSelectCard={(entry) => setInspectedCardId(entry.card.id)}
            onOpenFusion={() => setFusionOpen(true)}
            onGoToScanner={() => setActiveTab('scan')}
          />
        ) : (
          <PlayHubView
            dailyProgress={dailyProgress}
            badgeStatuses={badgeStatuses}
            ownedList={ownedList}
            extraDuplicateCount={extraDuplicateCount}
            quizBestStreak={extras.quizBestStreak}
            muted={settings.muted}
            hapticsEnabled={settings.hapticsEnabled}
            onClaimMissionReward={handleClaimMission}
            onRecordQuizAnswer={recordQuizResult}
            onClaimQuizBonus={handleClaimQuizBonus}
            onOpenFusion={() => setFusionOpen(true)}
            onGoToScanner={() => setActiveTab('scan')}
          />
        )}
      </main>

      <BottomNav
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        hasPendingPack={Boolean(pendingPack)}
        uniqueCount={uniqueCount}
        playAlertCount={claimableMissionsCount}
        fusionReady={extraDuplicateCount >= 5}
      />

      {/* Pack Ripping & Card Reveal Full-Screen Modal */}
      <AnimatePresence>
        {activePack && (
          <PackRipModal
            pack={activePack}
            muted={settings.muted}
            hapticsEnabled={settings.hapticsEnabled}
            onSelectTheme={handleSelectPackTheme}
            onUpdateItemLabel={handleUpdatePackLabel}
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
        isFavorite={
          inspectedCard ? extras.favoriteIds.includes(inspectedCard.card.id) : false
        }
        isBuddy={
          inspectedCard ? extras.buddyCardId === inspectedCard.card.id : false
        }
        onToggleFavorite={handleToggleFavorite}
        onToggleBuddy={handleToggleBuddy}
        onClose={() => setInspectedCardId(null)}
      />

      {/* Duplicate Trade-Up / Fusion Modal */}
      <FusionModal
        open={fusionOpen}
        ownedList={ownedList}
        onFuse={handleFuseDuplicates}
        onClose={() => setFusionOpen(false)}
      />

      {/* Parent Tools Modal */}
      <ParentToolsModal
        open={parentToolsOpen}
        settings={settings}
        poolCardCount={poolCardCount}
        poolSource={cardPools.source}
        poolSyncing={poolSyncing}
        poolProgress={poolProgress}
        collection={collection}
        scannedBarcodes={scannedBarcodes}
        extras={extras}
        dailyProgress={dailyProgress}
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
            className="pointer-events-none fixed bottom-[calc(5.25rem+env(safe-area-inset-bottom))] left-1/2 z-50 max-w-[90vw] -translate-x-1/2 truncate rounded-full border border-amber-400/40 bg-slate-900/95 px-4 py-2 text-xs font-bold text-amber-200 shadow-2xl backdrop-blur-md"
          >
            {toast}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

export default App;
