import { useCallback, useEffect, useRef, useState } from 'react';
import { FALLBACK_CARD_POOLS } from '../data/fallbackCards';
import { getPoolTotalCount, prefetchCardPools } from '../services/pokemonApi';
import {
  DEFAULT_SETTINGS,
  getEffectiveApiKey,
  loadCollection,
  loadPendingPack,
  loadScannedBarcodes,
  loadSettings,
  resetAllCollectionData,
  saveCollection,
  savePendingPack,
  saveScannedBarcodes,
  saveSettings,
} from '../services/storage';
import type {
  AppSettings,
  BoosterPack,
  CardPools,
  OwnedCard,
  SaveBackup,
  ScannedBarcodeRecord,
} from '../types/tcg';
import { generateBoosterPack } from '../utils/packGenerator';
import { getHighestRarityCard, isHitTier } from '../utils/rarity';

export type ScanOutcome =
  | { status: 'new_pack'; pack: BoosterPack }
  | { status: 'existing_pending'; pack: BoosterPack }
  | { status: 'duplicate'; record: ScannedBarcodeRecord };

export function useCollection() {
  const [collection, setCollection] = useState<Record<string, OwnedCard>>({});
  const [scannedBarcodes, setScannedBarcodes] = useState<Record<string, ScannedBarcodeRecord>>({});
  const [pendingPack, setPendingPack] = useState<BoosterPack | null>(null);
  const [settings, setSettings] = useState<AppSettings>(() => loadSettings());
  const [cardPools, setCardPools] = useState<CardPools>(FALLBACK_CARD_POOLS);
  const [poolSyncing, setPoolSyncing] = useState(false);
  const [hydrated, setHydrated] = useState(false);

  const collectionRef = useRef(collection);
  collectionRef.current = collection;

  const scannedRef = useRef(scannedBarcodes);
  scannedRef.current = scannedBarcodes;

  const pendingRef = useRef(pendingPack);
  pendingRef.current = pendingPack;

  const settingsRef = useRef(settings);
  settingsRef.current = settings;

  const poolsRef = useRef(cardPools);
  poolsRef.current = cardPools;

  const syncPools = useCallback(async (apiKey: string, force = false) => {
    setPoolSyncing(true);
    try {
      const pools = await prefetchCardPools(apiKey, force);
      setCardPools(pools);
      return pools;
    } finally {
      setPoolSyncing(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    (async () => {
      const [col, barcodes, pending] = await Promise.all([
        loadCollection(),
        loadScannedBarcodes(),
        loadPendingPack(),
      ]);
      if (!active) return;
      setCollection(col);
      setScannedBarcodes(barcodes);
      setPendingPack(pending);
      setHydrated(true);

      const apiKey = getEffectiveApiKey(settingsRef.current);
      await syncPools(apiKey, false);
    })();
    return () => {
      active = false;
    };
  }, [syncPools]);

  const handleBarcodeScanned = useCallback((rawBarcode: string): ScanOutcome => {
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

    // Generate new 5-card booster pack
    const pack = generateBoosterPack(
      barcode,
      poolsRef.current,
      settingsRef.current.luckyMode
    );
    setPendingPack(pack);
    void savePendingPack(pack);
    return { status: 'new_pack', pack };
  }, []);

  const commitOpenedPack = useCallback((pack: BoosterPack): Set<string> => {
    const prevCollection = collectionRef.current;
    const prevBarcodes = scannedRef.current;
    const newCardIds = new Set<string>();
    const pulledAt = new Date().toISOString();

    const nextCollection: Record<string, OwnedCard> = { ...prevCollection };

    for (const card of pack.cards) {
      const existing = nextCollection[card.id];
      const pullRecord = {
        barcode: pack.barcode,
        pulledAt,
        packTheme: pack.theme,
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

    const highestCard = getHighestRarityCard(pack.cards);
    const nextBarcodes: Record<string, ScannedBarcodeRecord> = {
      ...prevBarcodes,
      [pack.barcode]: {
        barcode: pack.barcode,
        scannedAt: pulledAt,
        packTheme: pack.theme,
        highestCard,
        cardIds: pack.cards.map((c) => c.id),
      },
    };

    setCollection(nextCollection);
    setScannedBarcodes(nextBarcodes);
    setPendingPack(null);

    void Promise.all([
      saveCollection(nextCollection),
      saveScannedBarcodes(nextBarcodes),
      savePendingPack(null),
    ]);

    return newCardIds;
  }, []);

  const updateSettings = useCallback(
    (patch: Partial<AppSettings>) => {
      const prev = settingsRef.current;
      const next: AppSettings = { ...prev, ...patch };
      setSettings(next);
      saveSettings(next);

      if (patch.apiKey !== undefined && patch.apiKey.trim() !== prev.apiKey.trim()) {
        void syncPools(getEffectiveApiKey(next), true);
      }
    },
    [syncPools]
  );

  const refreshPools = useCallback(async () => {
    const apiKey = getEffectiveApiKey(settingsRef.current);
    return syncPools(apiKey, true);
  }, [syncPools]);

  const importBackup = useCallback(async (backup: SaveBackup) => {
    setCollection(backup.collection);
    setScannedBarcodes(backup.scannedBarcodes);
    setPendingPack(null);

    const nextSettings: AppSettings = {
      ...settingsRef.current,
      luckyMode: backup.settings.luckyMode,
      muted: backup.settings.muted,
    };
    setSettings(nextSettings);
    saveSettings(nextSettings);

    await Promise.all([
      saveCollection(backup.collection),
      saveScannedBarcodes(backup.scannedBarcodes),
      savePendingPack(null),
    ]);
  }, []);

  const resetCollection = useCallback(async () => {
    setCollection({});
    setScannedBarcodes({});
    setPendingPack(null);
    await resetAllCollectionData();
  }, []);

  const ownedList = Object.values(collection);
  const uniqueCount = ownedList.length;
  const totalCount = ownedList.reduce((acc, item) => acc + item.count, 0);
  const hitsCount = ownedList.filter((item) => isHitTier(item.card.rarityTier)).length;
  const poolCardCount = getPoolTotalCount(cardPools);

  return {
    hydrated,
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
    hasEnvApiKey: Boolean(import.meta.env.VITE_POKEMONTCG_API_KEY),
    defaultSettings: DEFAULT_SETTINGS,
  };
}
