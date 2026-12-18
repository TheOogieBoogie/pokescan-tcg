import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { FALLBACK_CARD_POOLS } from '../data/fallbackCards';
import {
  getPoolTotalCount,
  POOL_TARGET_TOTAL,
  prefetchCardPools,
  replenishCardPools,
} from '../services/pokemonApi';
import {
  DEFAULT_EXTRAS,
  DEFAULT_SETTINGS,
  loadCollection,
  loadDailyProgress,
  loadExtras,
  loadPendingPack,
  loadScannedBarcodes,
  loadSettings,
  normalizeExtras,
  resetAllCollectionData,
  saveCollection,
  saveDailyProgress,
  saveExtras,
  savePendingPack,
  saveScannedBarcodes,
  saveSettings,
} from '../services/storage';
import type {
  AppSettings,
  BoosterPack,
  CardPools,
  DailyProgressState,
  OwnedCard,
  PackSource,
  PackThemeId,
  PlayerExtras,
  PoolHydrationProgress,
  SaveBackup,
  ScannedBarcodeRecord,
} from '../types/tcg';
import { evaluateBadges, type BadgeDefinition } from '../utils/badges';
import {
  ensureDailyProgress,
  getClaimableMissionsCount,
  getLocalDateKey,
  recordPackOpenedInDaily,
  recordQuizCorrectInDaily,
} from '../utils/missions';
import { generateBonusPack, generateBoosterPack } from '../utils/packGenerator';
import { getHighestRarityCard, isHitTier } from '../utils/rarity';

export type ScanOutcome =
  | { status: 'new_pack'; pack: BoosterPack }
  | { status: 'existing_pending'; pack: BoosterPack }
  | { status: 'duplicate'; record: ScannedBarcodeRecord };

const MAX_RECENT_PULLED = 40;
const AUTO_REPLENISH_PACK_INTERVAL = 15;

export function useCollection(onBadgesUnlocked?: (badges: BadgeDefinition[]) => void) {
  const [collection, setCollection] = useState<Record<string, OwnedCard>>({});
  const [scannedBarcodes, setScannedBarcodes] = useState<
    Record<string, ScannedBarcodeRecord>
  >({});
  const [pendingPack, setPendingPack] = useState<BoosterPack | null>(null);
  const [settings, setSettings] = useState<AppSettings>(() => loadSettings());
  const [extras, setExtras] = useState<PlayerExtras>(DEFAULT_EXTRAS);
  const [dailyProgress, setDailyProgress] = useState<DailyProgressState>(() =>
    ensureDailyProgress(null)
  );
  const [cardPools, setCardPools] = useState<CardPools>(FALLBACK_CARD_POOLS);
  const [poolSyncing, setPoolSyncing] = useState(false);
  const [poolProgress, setPoolProgress] = useState<PoolHydrationProgress>({
    loaded: getPoolTotalCount(FALLBACK_CARD_POOLS),
    target: POOL_TARGET_TOTAL,
    syncing: false,
  });
  const [hydrated, setHydrated] = useState(false);

  const collectionRef = useRef(collection);
  collectionRef.current = collection;

  const scannedRef = useRef(scannedBarcodes);
  scannedRef.current = scannedBarcodes;

  const pendingRef = useRef(pendingPack);
  pendingRef.current = pendingPack;

  const settingsRef = useRef(settings);
  settingsRef.current = settings;

  const extrasRef = useRef(extras);
  extrasRef.current = extras;

  const dailyRef = useRef(dailyProgress);
  dailyRef.current = dailyProgress;

  const poolsRef = useRef(cardPools);
  poolsRef.current = cardPools;

  const badgeCallbackRef = useRef(onBadgesUnlocked);
  badgeCallbackRef.current = onBadgesUnlocked;

  const checkAndPersistBadges = useCallback(
    (
      nextCollection: Record<string, OwnedCard>,
      nextBarcodes: Record<string, ScannedBarcodeRecord>,
      nextExtras: PlayerExtras,
      nextDaily: DailyProgressState
    ): PlayerExtras => {
      const { newlyUnlocked } = evaluateBadges({
        collection: nextCollection,
        scannedBarcodes: nextBarcodes,
        extras: nextExtras,
        dailyProgress: nextDaily,
      });

      if (newlyUnlocked.length === 0) return nextExtras;

      const updatedExtras: PlayerExtras = {
        ...nextExtras,
        unlockedBadgeIds: [
          ...nextExtras.unlockedBadgeIds,
          ...newlyUnlocked.map((b) => b.id),
        ],
      };
      setExtras(updatedExtras);
      void saveExtras(updatedExtras);
      badgeCallbackRef.current?.(newlyUnlocked);
      return updatedExtras;
    },
    []
  );

  const syncPools = useCallback(async (force = false) => {
    setPoolSyncing(true);
    setPoolProgress((prev) => ({ ...prev, syncing: true }));
    try {
      const pools = await prefetchCardPools(force, (snapshot, progress) => {
        setCardPools(snapshot);
        setPoolProgress(progress);
        setPoolSyncing(progress.syncing);
      });
      setCardPools(pools);
      setPoolProgress({
        loaded: getPoolTotalCount(pools),
        target: Math.max(POOL_TARGET_TOTAL, getPoolTotalCount(pools)),
        syncing: false,
      });
      return pools;
    } finally {
      setPoolSyncing(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    (async () => {
      const [col, barcodes, pending, loadedExtras, loadedDaily] = await Promise.all([
        loadCollection(),
        loadScannedBarcodes(),
        loadPendingPack(),
        loadExtras(),
        loadDailyProgress(),
      ]);
      if (!active) return;
      const ensuredDaily = ensureDailyProgress(loadedDaily);
      setCollection(col);
      setScannedBarcodes(barcodes);
      setPendingPack(pending);
      setExtras(loadedExtras);
      setDailyProgress(ensuredDaily);
      if (loadedDaily?.dateKey !== ensuredDaily.dateKey) {
        void saveDailyProgress(ensuredDaily);
      }
      setHydrated(true);

      await syncPools(false);
    })();
    return () => {
      active = false;
    };
  }, [syncPools]);

  const handleBarcodeScanned = useCallback(
    (rawBarcode: string, itemLabel?: string): ScanOutcome => {
      const barcode = rawBarcode.trim().replace(/\s+/g, '');

      // If this barcode already created an unopened waiting pack, reopen it!
      if (pendingRef.current && pendingRef.current.barcode === barcode) {
        return { status: 'existing_pending', pack: pendingRef.current };
      }

      // Duplicate protection check
      const existing = scannedRef.current[barcode];
      if (existing) {
        return { status: 'duplicate', record: existing };
      }

      // Generate new 5-card booster pack with anti-repeat awareness
      const ownedIds = new Set(Object.keys(collectionRef.current));
      const pack = generateBoosterPack({
        barcode,
        pools: poolsRef.current,
        luckyMode: settingsRef.current.luckyMode,
        recentPulledIds: extrasRef.current.recentPulledIds,
        ownedIds,
        packSource: 'barcode',
        itemLabel: itemLabel?.trim() || undefined,
      });
      setPendingPack(pack);
      void savePendingPack(pack);
      return { status: 'new_pack', pack };
    },
    []
  );

  const selectPendingPackTheme = useCallback((theme: PackThemeId) => {
    const current = pendingRef.current;
    if (!current) return null;
    const updated: BoosterPack = {
      ...current,
      theme,
      themeChosen: true,
    };
    setPendingPack(updated);
    void savePendingPack(updated);
    return updated;
  }, []);

  const updatePackItemLabel = useCallback(
    (
      packId: string,
      barcode: string,
      packSource: PackSource | undefined,
      rawLabel: string
    ) => {
      const cleaned = rawLabel.trim();
      const label = cleaned.length > 0 ? cleaned : undefined;

      // Update unopened pending pack if matching
      if (pendingRef.current && pendingRef.current.id === packId) {
        const nextPending: BoosterPack = {
          ...pendingRef.current,
          itemLabel: label,
        };
        setPendingPack(nextPending);
        void savePendingPack(nextPending);
      }

      // Also update committed barcode record & pull provenance if already committed
      const isBarcodePack = !packSource || packSource === 'barcode';
      if (isBarcodePack && scannedRef.current[barcode]) {
        const nextBarcodes: Record<string, ScannedBarcodeRecord> = {
          ...scannedRef.current,
          [barcode]: {
            ...scannedRef.current[barcode],
            itemLabel: label,
          },
        };
        setScannedBarcodes(nextBarcodes);
        void saveScannedBarcodes(nextBarcodes);
      }

      // Update matching PullRecords in collection
      let touchedCollection = false;
      const nextCollection: Record<string, OwnedCard> = { ...collectionRef.current };
      for (const cardId of Object.keys(nextCollection)) {
        const entry = nextCollection[cardId];
        if (entry.pulls.some((p) => p.barcode === barcode)) {
          touchedCollection = true;
          nextCollection[cardId] = {
            ...entry,
            pulls: entry.pulls.map((p) =>
              p.barcode === barcode ? { ...p, itemLabel: label } : p
            ),
          };
        }
      }
      if (touchedCollection) {
        setCollection(nextCollection);
        void saveCollection(nextCollection);
      }
    },
    []
  );

  const commitOpenedPack = useCallback(
    (pack: BoosterPack): Set<string> => {
      const prevCollection = collectionRef.current;
      const prevBarcodes = scannedRef.current;
      const newCardIds = new Set<string>();
      const pulledAt = new Date().toISOString();
      const packSource = pack.packSource ?? 'barcode';

      const nextCollection: Record<string, OwnedCard> = { ...prevCollection };

      for (const card of pack.cards) {
        const existing = nextCollection[card.id];
        const pullRecord = {
          barcode: pack.barcode,
          pulledAt,
          packTheme: pack.theme,
          itemLabel: pack.itemLabel,
          packSource,
        };
        if (existing) {
          nextCollection[card.id] = {
            ...existing,
            count: existing.count + 1,
            pulls: [pullRecord, ...existing.pulls],
          };
        } else {
          newCardIds.add(card.id);
          nextCollection[card.id] = {
            card,
            count: 1,
            firstPulledAt: pulledAt,
            pulls: [pullRecord],
          };
        }
      }

      // Only record real scanned barcodes in scannedBarcodes (not mission/fusion/quiz bonus packs)
      let nextBarcodes = prevBarcodes;
      if (packSource === 'barcode') {
        const highestCard = getHighestRarityCard(pack.cards);
        nextBarcodes = {
          ...prevBarcodes,
          [pack.barcode]: {
            barcode: pack.barcode,
            scannedAt: pulledAt,
            packTheme: pack.theme,
            highestCard,
            cardIds: pack.cards.map((c) => c.id),
            itemLabel: pack.itemLabel,
          },
        };
      }

      // Update rolling recent-pulls window, God Pack stat, and auto-replenish counter
      const nextRecent = [
        ...pack.cards.map((c) => c.id),
        ...extrasRef.current.recentPulledIds,
      ].slice(0, MAX_RECENT_PULLED);
      const nextPacksSinceRefresh = extrasRef.current.packsSincePoolRefresh + 1;
      const shouldReplenish = nextPacksSinceRefresh >= AUTO_REPLENISH_PACK_INTERVAL;

      let nextExtras: PlayerExtras = {
        ...extrasRef.current,
        recentPulledIds: nextRecent,
        packsSincePoolRefresh: shouldReplenish ? 0 : nextPacksSinceRefresh,
        godPacksOpened:
          extrasRef.current.godPacksOpened + (pack.isGodPack ? 1 : 0),
      };

      const nextDaily = recordPackOpenedInDaily(dailyRef.current, pack);

      setCollection(nextCollection);
      if (nextBarcodes !== prevBarcodes) {
        setScannedBarcodes(nextBarcodes);
      }
      setPendingPack(null);
      setExtras(nextExtras);
      setDailyProgress(nextDaily);

      nextExtras = checkAndPersistBadges(
        nextCollection,
        nextBarcodes,
        nextExtras,
        nextDaily
      );

      void Promise.all([
        saveCollection(nextCollection),
        ...(nextBarcodes !== prevBarcodes ? [saveScannedBarcodes(nextBarcodes)] : []),
        savePendingPack(null),
        saveExtras(nextExtras),
        saveDailyProgress(nextDaily),
      ]);

      // Silently replenish card cache on heavy usage days
      if (shouldReplenish && poolsRef.current.source === 'api') {
        void replenishCardPools(poolsRef.current, (updatedPools, progress) => {
          setCardPools(updatedPools);
          setPoolProgress(progress);
        });
      }

      return newCardIds;
    },
    [checkAndPersistBadges]
  );

  const toggleFavorite = useCallback((cardId: string): boolean => {
    const current = extrasRef.current;
    const exists = current.favoriteIds.includes(cardId);
    const nextFavorites = exists
      ? current.favoriteIds.filter((id) => id !== cardId)
      : [...current.favoriteIds, cardId];
    const nextExtras: PlayerExtras = {
      ...current,
      favoriteIds: nextFavorites,
    };
    setExtras(nextExtras);
    void saveExtras(nextExtras);
    return !exists;
  }, []);

  const setBuddyCard = useCallback((cardId: string | null): boolean => {
    const current = extrasRef.current;
    const isSame = current.buddyCardId === cardId;
    const nextBuddy = isSame ? null : cardId;
    const nextExtras: PlayerExtras = {
      ...current,
      buddyCardId: nextBuddy,
    };
    setExtras(nextExtras);
    void saveExtras(nextExtras);
    return nextBuddy !== null;
  }, []);

  const fuseDuplicates = useCallback(
    (cardIdsToConsume: string[]): BoosterPack | null => {
      if (cardIdsToConsume.length !== 5) return null;
      const currentCol = collectionRef.current;

      // Validate that consuming these 5 copies leaves at least 1 copy of each card
      const countsNeeded: Record<string, number> = {};
      for (const id of cardIdsToConsume) {
        countsNeeded[id] = (countsNeeded[id] ?? 0) + 1;
      }
      for (const [id, needed] of Object.entries(countsNeeded)) {
        const entry = currentCol[id];
        if (!entry || entry.count - needed < 1) {
          return null;
        }
      }

      const nextCol: Record<string, OwnedCard> = { ...currentCol };
      for (const [id, needed] of Object.entries(countsNeeded)) {
        const entry = nextCol[id];
        nextCol[id] = {
          ...entry,
          count: entry.count - needed,
        };
      }

      let nextExtras: PlayerExtras = {
        ...extrasRef.current,
        fusionsCompleted: extrasRef.current.fusionsCompleted + 1,
      };

      const ownedIds = new Set(Object.keys(nextCol));
      const fusionPack = generateBonusPack(
        'fusion',
        poolsRef.current,
        settingsRef.current.luckyMode,
        nextExtras.recentPulledIds,
        ownedIds
      );

      setCollection(nextCol);
      setExtras(nextExtras);
      setPendingPack(fusionPack);

      nextExtras = checkAndPersistBadges(
        nextCol,
        scannedRef.current,
        nextExtras,
        dailyRef.current
      );

      void Promise.all([
        saveCollection(nextCol),
        saveExtras(nextExtras),
        savePendingPack(fusionPack),
      ]);

      return fusionPack;
    },
    [checkAndPersistBadges]
  );

  const claimMissionReward = useCallback((missionId: string): BoosterPack | null => {
    const currentDaily = ensureDailyProgress(dailyRef.current);
    const target = currentDaily.missions.find((m) => m.id === missionId);
    if (!target || target.claimed || target.progress < target.target) {
      return null;
    }

    const nextDaily: DailyProgressState = {
      ...currentDaily,
      missions: currentDaily.missions.map((m) =>
        m.id === missionId ? { ...m, claimed: true } : m
      ),
    };

    const ownedIds = new Set(Object.keys(collectionRef.current));
    const rewardPack = generateBonusPack(
      'mission',
      poolsRef.current,
      settingsRef.current.luckyMode,
      extrasRef.current.recentPulledIds,
      ownedIds,
      'gold'
    );

    setDailyProgress(nextDaily);
    setPendingPack(rewardPack);

    void Promise.all([saveDailyProgress(nextDaily), savePendingPack(rewardPack)]);
    return rewardPack;
  }, []);

  const recordQuizResult = useCallback(
    (correct: boolean, currentStreak: number) => {
      if (!correct) return;
      let nextExtras: PlayerExtras = {
        ...extrasRef.current,
        quizCorrectTotal: extrasRef.current.quizCorrectTotal + 1,
        quizBestStreak: Math.max(extrasRef.current.quizBestStreak, currentStreak),
      };
      const nextDaily = recordQuizCorrectInDaily(dailyRef.current);

      setExtras(nextExtras);
      setDailyProgress(nextDaily);

      nextExtras = checkAndPersistBadges(
        collectionRef.current,
        scannedRef.current,
        nextExtras,
        nextDaily
      );

      void Promise.all([saveExtras(nextExtras), saveDailyProgress(nextDaily)]);
    },
    [checkAndPersistBadges]
  );

  const claimQuizBonusPack = useCallback((): BoosterPack | null => {
    const today = getLocalDateKey();
    const currentDaily = ensureDailyProgress(dailyRef.current);
    if (currentDaily.quizBonusClaimedDate === today) {
      return null;
    }

    const nextDaily: DailyProgressState = {
      ...currentDaily,
      quizBonusClaimedDate: today,
    };

    const ownedIds = new Set(Object.keys(collectionRef.current));
    const quizPack = generateBonusPack(
      'quiz',
      poolsRef.current,
      settingsRef.current.luckyMode,
      extrasRef.current.recentPulledIds,
      ownedIds
    );

    setDailyProgress(nextDaily);
    setPendingPack(quizPack);

    void Promise.all([saveDailyProgress(nextDaily), savePendingPack(quizPack)]);
    return quizPack;
  }, []);

  const updateSettings = useCallback((patch: Partial<AppSettings>) => {
    const prev = settingsRef.current;
    const next: AppSettings = { ...prev, ...patch };
    setSettings(next);
    saveSettings(next);
  }, []);

  const refreshPools = useCallback(async () => {
    return syncPools(true);
  }, [syncPools]);

  const importBackup = useCallback(async (backup: SaveBackup) => {
    const restoredExtras = normalizeExtras(backup.extras);
    const restoredDaily = ensureDailyProgress(backup.dailyProgress ?? null);

    setCollection(backup.collection);
    setScannedBarcodes(backup.scannedBarcodes);
    setPendingPack(null);
    setExtras(restoredExtras);
    setDailyProgress(restoredDaily);

    const nextSettings: AppSettings = {
      ...settingsRef.current,
      luckyMode: backup.settings.luckyMode,
      muted: backup.settings.muted,
      hapticsEnabled:
        typeof backup.settings.hapticsEnabled === 'boolean'
          ? backup.settings.hapticsEnabled
          : settingsRef.current.hapticsEnabled,
    };
    setSettings(nextSettings);
    saveSettings(nextSettings);

    await Promise.all([
      saveCollection(backup.collection),
      saveScannedBarcodes(backup.scannedBarcodes),
      savePendingPack(null),
      saveExtras(restoredExtras),
      saveDailyProgress(restoredDaily),
    ]);
  }, []);

  const resetCollection = useCallback(async () => {
    const freshDaily = ensureDailyProgress(null);
    setCollection({});
    setScannedBarcodes({});
    setPendingPack(null);
    setExtras({ ...DEFAULT_EXTRAS });
    setDailyProgress(freshDaily);
    await resetAllCollectionData();
  }, []);

  const ownedList = useMemo(() => Object.values(collection), [collection]);
  const uniqueCount = ownedList.length;
  const totalCount = useMemo(
    () => ownedList.reduce((acc, item) => acc + item.count, 0),
    [ownedList]
  );
  const hitsCount = useMemo(
    () => ownedList.filter((item) => isHitTier(item.card.rarityTier)).length,
    [ownedList]
  );
  const extraDuplicateCount = useMemo(
    () => ownedList.reduce((acc, item) => acc + Math.max(0, item.count - 1), 0),
    [ownedList]
  );
  const poolCardCount = getPoolTotalCount(cardPools);
  const claimableMissionsCount = useMemo(
    () => getClaimableMissionsCount(dailyProgress),
    [dailyProgress]
  );
  const badgeStatuses = useMemo(
    () =>
      evaluateBadges({
        collection,
        scannedBarcodes,
        extras,
        dailyProgress,
      }).statuses,
    [collection, scannedBarcodes, extras, dailyProgress]
  );

  return {
    hydrated,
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
    defaultSettings: DEFAULT_SETTINGS,
  };
}
