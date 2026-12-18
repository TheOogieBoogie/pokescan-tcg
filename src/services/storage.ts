import { del, get, set } from 'idb-keyval';
import type {
  AppSettings,
  BoosterPack,
  CardPools,
  OwnedCard,
  SaveBackup,
  ScannedBarcodeRecord,
} from '../types/tcg';

const KEY_COLLECTION = 'pokescan_collection_v1';
const KEY_BARCODES = 'pokescan_barcodes_v1';
const KEY_PENDING_PACK = 'pokescan_pending_pack_v1';
const KEY_CARD_POOLS = 'pokescan_card_pools_v2_tcgdex';
const LS_SETTINGS = 'pokescan_settings_v1';

export const DEFAULT_SETTINGS: AppSettings = {
  luckyMode: true,
  muted: false,
  apiKey: '',
};

export function loadSettings(): AppSettings {
  try {
    const raw = localStorage.getItem(LS_SETTINGS);
    if (!raw) return { ...DEFAULT_SETTINGS };
    const parsed = JSON.parse(raw) as Partial<AppSettings>;
    return {
      luckyMode: typeof parsed.luckyMode === 'boolean' ? parsed.luckyMode : true,
      muted: typeof parsed.muted === 'boolean' ? parsed.muted : false,
      apiKey: typeof parsed.apiKey === 'string' ? parsed.apiKey : '',
    };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

export function saveSettings(settings: AppSettings): void {
  try {
    localStorage.setItem(LS_SETTINGS, JSON.stringify(settings));
  } catch {
    // Ignore quota errors in private browsing
  }
}

export function getEffectiveApiKey(settings: AppSettings): string {
  const custom = settings.apiKey.trim();
  if (custom) return custom;
  const envKey = import.meta.env.VITE_POKEMONTCG_API_KEY;
  return typeof envKey === 'string' ? envKey.trim() : '';
}

export async function loadCollection(): Promise<Record<string, OwnedCard>> {
  try {
    const data = await get<Record<string, OwnedCard>>(KEY_COLLECTION);
    return data && typeof data === 'object' ? data : {};
  } catch {
    return {};
  }
}

export async function saveCollection(collection: Record<string, OwnedCard>): Promise<void> {
  await set(KEY_COLLECTION, collection);
}

export async function loadScannedBarcodes(): Promise<Record<string, ScannedBarcodeRecord>> {
  try {
    const data = await get<Record<string, ScannedBarcodeRecord>>(KEY_BARCODES);
    return data && typeof data === 'object' ? data : {};
  } catch {
    return {};
  }
}

export async function saveScannedBarcodes(
  barcodes: Record<string, ScannedBarcodeRecord>
): Promise<void> {
  await set(KEY_BARCODES, barcodes);
}

export async function loadPendingPack(): Promise<BoosterPack | null> {
  try {
    const data = await get<BoosterPack | null>(KEY_PENDING_PACK);
    return data ?? null;
  } catch {
    return null;
  }
}

export async function savePendingPack(pack: BoosterPack | null): Promise<void> {
  if (pack === null) {
    await del(KEY_PENDING_PACK);
  } else {
    await set(KEY_PENDING_PACK, pack);
  }
}

export async function loadCachedCardPools(): Promise<CardPools | null> {
  try {
    const data = await get<CardPools>(KEY_CARD_POOLS);
    return data ?? null;
  } catch {
    return null;
  }
}

export async function saveCachedCardPools(pools: CardPools): Promise<void> {
  await set(KEY_CARD_POOLS, pools);
}

export function createSaveBackup(
  collection: Record<string, OwnedCard>,
  scannedBarcodes: Record<string, ScannedBarcodeRecord>,
  settings: AppSettings
): SaveBackup {
  return {
    schemaVersion: 1,
    exportedAt: new Date().toISOString(),
    collection,
    scannedBarcodes,
    settings: {
      luckyMode: settings.luckyMode,
      muted: settings.muted,
    },
  };
}

export function validateAndParseSave(jsonText: string): SaveBackup {
  const parsed = JSON.parse(jsonText) as Partial<SaveBackup>;
  if (!parsed || typeof parsed !== 'object') {
    throw new Error('Invalid backup file format.');
  }
  if (parsed.schemaVersion !== 1) {
    throw new Error('Unsupported backup version.');
  }
  if (!parsed.collection || typeof parsed.collection !== 'object') {
    throw new Error('Backup is missing collection data.');
  }
  if (!parsed.scannedBarcodes || typeof parsed.scannedBarcodes !== 'object') {
    throw new Error('Backup is missing scanned barcode history.');
  }
  return {
    schemaVersion: 1,
    exportedAt: typeof parsed.exportedAt === 'string' ? parsed.exportedAt : new Date().toISOString(),
    collection: parsed.collection,
    scannedBarcodes: parsed.scannedBarcodes,
    settings: {
      luckyMode: typeof parsed.settings?.luckyMode === 'boolean' ? parsed.settings.luckyMode : true,
      muted: typeof parsed.settings?.muted === 'boolean' ? parsed.settings.muted : false,
    },
  };
}

export async function resetAllCollectionData(): Promise<void> {
  await Promise.all([
    del(KEY_COLLECTION),
    del(KEY_BARCODES),
    del(KEY_PENDING_PACK),
  ]);
}
