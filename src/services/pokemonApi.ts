import { FALLBACK_CARD_POOLS } from '../data/fallbackCards';
import type {
  CardPoolKey,
  CardPools,
  PokemonCard,
  PoolHydrationProgress,
} from '../types/tcg';
import { classifyRarity } from '../utils/rarity';
import { loadCachedCardPools, saveCachedCardPools } from './storage';

const TCGDEX_API_BASE = 'https://api.tcgdex.net/v2/en';
const POOL_MAX_AGE_MS = 1000 * 60 * 60 * 24; // 24 hours
const FETCH_TIMEOUT_MS = 10000;
const HYDRATE_CONCURRENCY = 10;
const MIN_FRESH_POOL_COUNT = 420;
const CHECKPOINT_SIZE = 60;

interface TcgdexCardBrief {
  id: string;
  localId?: string;
  name: string;
  image?: string;
}

interface TcgdexCardFull {
  id: string;
  localId?: string;
  name: string;
  category?: string;
  illustrator?: string;
  image?: string;
  rarity?: string;
  hp?: number | string;
  types?: string[];
  stage?: string;
  suffix?: string;
  set?: {
    id?: string;
    name?: string;
    cardCount?: {
      official?: number;
      total?: number;
    };
  };
}

interface PoolQueryConfig {
  key: CardPoolKey;
  rarities: string[];
  maxPage: number;
  targetCount: number;
  phase1Count: number;
  replenishCount: number;
  maxCap: number;
}

const POOL_QUERIES: PoolQueryConfig[] = [
  {
    key: 'commonUncommon',
    rarities: ['Common', 'Uncommon'],
    maxPage: 35,
    targetCount: 160,
    phase1Count: 30,
    replenishCount: 40,
    maxCap: 220,
  },
  {
    key: 'uncommonRare',
    rarities: ['Uncommon', 'Rare'],
    maxPage: 25,
    targetCount: 100,
    phase1Count: 20,
    replenishCount: 24,
    maxCap: 140,
  },
  {
    key: 'rareHolo',
    rarities: ['Holo Rare', 'Rare Holo', 'Shiny rare'],
    maxPage: 14,
    targetCount: 70,
    phase1Count: 15,
    replenishCount: 18,
    maxCap: 100,
  },
  {
    key: 'doubleRareEx',
    rarities: ['Double rare', 'Holo Rare V', 'Holo Rare VMAX', 'Holo Rare VSTAR'],
    maxPage: 10,
    targetCount: 70,
    phase1Count: 15,
    replenishCount: 16,
    maxCap: 100,
  },
  {
    key: 'illustrationUltra',
    rarities: ['Illustration rare', 'Ultra Rare', 'Radiant Rare', 'Amazing Rare'],
    maxPage: 10,
    targetCount: 65,
    phase1Count: 12,
    replenishCount: 14,
    maxCap: 90,
  },
  {
    key: 'hyperSecret',
    rarities: [
      'Special illustration rare',
      'Hyper rare',
      'Secret Rare',
      'Mega Hyper Rare',
    ],
    maxPage: 7,
    targetCount: 55,
    phase1Count: 10,
    replenishCount: 12,
    maxCap: 80,
  },
];

export const POOL_TARGET_TOTAL = POOL_QUERIES.reduce(
  (sum, q) => sum + q.targetCount,
  0
);

export type PoolProgressCallback = (
  pools: CardPools,
  progress: PoolHydrationProgress
) => void;

let activeSyncPromise: Promise<CardPools> | null = null;

async function fetchJsonWithTimeout<T>(url: string): Promise<T> {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);
  try {
    const res = await fetch(url, { signal: controller.signal });
    if (!res.ok) {
      throw new Error(`TCGdex HTTP ${res.status}`);
    }
    return (await res.json()) as T;
  } finally {
    window.clearTimeout(timer);
  }
}

function shuffle<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function inferSeries(setId: string): string {
  const lower = setId.toLowerCase();
  if (lower.startsWith('sv')) return 'Scarlet & Violet';
  if (lower.startsWith('me')) return 'Mega Evolution';
  if (lower.startsWith('swsh')) return 'Sword & Shield';
  if (lower.startsWith('sm')) return 'Sun & Moon';
  if (lower.startsWith('xy')) return 'XY';
  if (lower.startsWith('bw')) return 'Black & White';
  return 'Pokémon TCG';
}

function mapFullCard(raw: TcgdexCardFull): PokemonCard | null {
  if (!raw.id || !raw.name || !raw.image) return null;
  const rarity = raw.rarity || 'Common';
  const setId = raw.set?.id || raw.id.split('-')[0] || 'unknown';
  const subtypes: string[] = [];
  if (raw.stage) subtypes.push(raw.stage);
  if (raw.suffix) subtypes.push(raw.suffix);

  return {
    id: raw.id,
    name: raw.name,
    supertype: raw.category === 'Pokemon' ? 'Pokémon' : raw.category || 'Pokémon',
    subtypes: subtypes.length > 0 ? subtypes : undefined,
    hp: raw.hp !== undefined && raw.hp !== null ? String(raw.hp) : undefined,
    types: raw.types && raw.types.length > 0 ? raw.types : ['Colorless'],
    rarity,
    rarityTier: classifyRarity(rarity),
    number: raw.localId || raw.id.split('-')[1] || '?',
    artist: raw.illustrator,
    set: {
      id: setId,
      name: raw.set?.name || 'Pokémon TCG',
      series: inferSeries(setId),
      printedTotal: raw.set?.cardCount?.official,
    },
    images: {
      small: `${raw.image}/low.webp`,
      large: `${raw.image}/high.webp`,
    },
  };
}

async function fetchBriefListForRarity(
  rarity: string,
  maxPage: number,
  pagesToFetch: number
): Promise<TcgdexCardBrief[]> {
  const chosenPages = new Set<number>();
  const clampedCount = Math.min(pagesToFetch, Math.max(1, maxPage));
  while (chosenPages.size < clampedCount) {
    chosenPages.add(Math.floor(Math.random() * maxPage) + 1);
  }

  const makeUrl = (p: number) =>
    `${TCGDEX_API_BASE}/cards?rarity=eq:${encodeURIComponent(
      rarity
    )}&category=eq:Pokemon&image=notnull:&pagination:page=${p}&pagination:itemsPerPage=100`;

  const settled = await Promise.allSettled(
    Array.from(chosenPages).map(async (page) => {
      let list = await fetchJsonWithTimeout<TcgdexCardBrief[]>(makeUrl(page));
      if (!Array.isArray(list) || list.length === 0) {
        if (page > 1) {
          list = await fetchJsonWithTimeout<TcgdexCardBrief[]>(makeUrl(1));
        }
      }
      return Array.isArray(list) ? list : [];
    })
  );

  const out: TcgdexCardBrief[] = [];
  for (const res of settled) {
    if (res.status === 'fulfilled') {
      for (const c of res.value) {
        if (c.id && c.image) out.push(c);
      }
    }
  }
  return out;
}

async function fetchBriefIdsForConfig(
  config: PoolQueryConfig,
  desiredCount: number,
  globalSeen: Set<string>
): Promise<string[]> {
  const pagesPerRarity = desiredCount >= 80 ? 2 : 1;
  const briefBatches = await Promise.allSettled(
    config.rarities.map((r) => fetchBriefListForRarity(r, config.maxPage, pagesPerRarity))
  );

  const localCandidates: TcgdexCardBrief[] = [];
  const localSeen = new Set<string>();
  for (const res of briefBatches) {
    if (res.status === 'fulfilled') {
      for (const c of res.value) {
        if (!localSeen.has(c.id) && !globalSeen.has(c.id)) {
          localSeen.add(c.id);
          localCandidates.push(c);
        }
      }
    }
  }

  const picked = shuffle(localCandidates)
    .slice(0, desiredCount)
    .map((c) => c.id);
  for (const id of picked) {
    globalSeen.add(id);
  }
  return picked;
}

interface HydrateTask {
  key: CardPoolKey;
  id: string;
}

async function hydrateTasks(
  tasks: HydrateTask[],
  onCardHydrated: (key: CardPoolKey, card: PokemonCard) => void
): Promise<void> {
  if (tasks.length === 0) return;
  let cursor = 0;

  async function worker() {
    while (cursor < tasks.length) {
      const idx = cursor++;
      const task = tasks[idx];
      try {
        const raw = await fetchJsonWithTimeout<TcgdexCardFull>(
          `${TCGDEX_API_BASE}/cards/${encodeURIComponent(task.id)}`
        );
        const mapped = mapFullCard(raw);
        if (mapped) {
          onCardHydrated(task.key, mapped);
        }
      } catch {
        // Skip individual failed card hydration
      }
    }
  }

  const workers = Array.from(
    { length: Math.min(HYDRATE_CONCURRENCY, tasks.length) },
    () => worker()
  );
  await Promise.all(workers);
}

export function getPoolTotalCount(pools: CardPools): number {
  return (
    pools.commonUncommon.length +
    pools.uncommonRare.length +
    pools.rareHolo.length +
    pools.doubleRareEx.length +
    pools.illustrationUltra.length +
    pools.hyperSecret.length
  );
}

function dedupePoolCards(
  primary: PokemonCard[],
  secondary: PokemonCard[],
  cap: number,
  globalIds: Set<string>
): PokemonCard[] {
  const result: PokemonCard[] = [];
  for (const card of [...primary, ...secondary]) {
    if (!globalIds.has(card.id)) {
      globalIds.add(card.id);
      result.push(card);
      if (result.length >= cap) break;
    }
  }
  return result;
}

export function mergeWithFallback(pools: Partial<CardPools> | null): CardPools {
  return {
    commonUncommon:
      pools?.commonUncommon && pools.commonUncommon.length >= 6
        ? pools.commonUncommon
        : FALLBACK_CARD_POOLS.commonUncommon,
    uncommonRare:
      pools?.uncommonRare && pools.uncommonRare.length >= 4
        ? pools.uncommonRare
        : FALLBACK_CARD_POOLS.uncommonRare,
    rareHolo:
      pools?.rareHolo && pools.rareHolo.length >= 4
        ? pools.rareHolo
        : FALLBACK_CARD_POOLS.rareHolo,
    doubleRareEx:
      pools?.doubleRareEx && pools.doubleRareEx.length >= 4
        ? pools.doubleRareEx
        : FALLBACK_CARD_POOLS.doubleRareEx,
    illustrationUltra:
      pools?.illustrationUltra && pools.illustrationUltra.length >= 4
        ? pools.illustrationUltra
        : FALLBACK_CARD_POOLS.illustrationUltra,
    hyperSecret:
      pools?.hyperSecret && pools.hyperSecret.length >= 3
        ? pools.hyperSecret
        : FALLBACK_CARD_POOLS.hyperSecret,
    updatedAt: pools?.updatedAt ?? 0,
    source: pools?.source ?? 'fallback',
  };
}

function buildMergedSnapshot(
  hydratedMap: Record<CardPoolKey, PokemonCard[]>,
  cached: CardPools | null,
  keepCached: boolean,
  anySuccess: boolean
): CardPools {
  const globalIds = new Set<string>();
  const next: Partial<CardPools> = {};

  for (const cfg of POOL_QUERIES) {
    const freshList = hydratedMap[cfg.key];
    const oldList = keepCached && cached?.source === 'api' ? cached[cfg.key] : [];
    const combined = dedupePoolCards(freshList, oldList, cfg.maxCap, globalIds);
    if (combined.length > 0) {
      next[cfg.key] = combined;
    }
  }

  return mergeWithFallback({
    ...next,
    updatedAt: anySuccess ? Date.now() : cached?.updatedAt ?? 0,
    source: anySuccess ? 'api' : cached?.source ?? 'fallback',
  });
}

async function runFullSync(
  forceRefresh: boolean,
  onProgress?: PoolProgressCallback
): Promise<CardPools> {
  const cached = await loadCachedCardPools();
  const cachedTotal = cached ? getPoolTotalCount(cached) : 0;
  const isFresh =
    cached &&
    cached.source === 'api' &&
    Date.now() - cached.updatedAt < POOL_MAX_AGE_MS &&
    cachedTotal >= MIN_FRESH_POOL_COUNT;

  if (isFresh && !forceRefresh) {
    const ready = mergeWithFallback(cached);
    onProgress?.(ready, {
      loaded: getPoolTotalCount(ready),
      target: Math.max(POOL_TARGET_TOTAL, getPoolTotalCount(ready)),
      syncing: false,
    });
    return ready;
  }

  // Emit existing cache immediately while syncing in background if present
  if (cached && cached.source === 'api' && cachedTotal > 0) {
    onProgress?.(mergeWithFallback(cached), {
      loaded: cachedTotal,
      target: POOL_TARGET_TOTAL,
      syncing: true,
    });
  }

  const globalSeenIds = new Set<string>();
  const keepCached = !forceRefresh && cached?.source === 'api';
  if (keepCached && cached) {
    for (const cfg of POOL_QUERIES) {
      for (const c of cached[cfg.key]) {
        globalSeenIds.add(c.id);
      }
    }
  }

  // Fetch brief card ID lists across all 6 tiers
  const tierIdsMap: Record<CardPoolKey, string[]> = {
    commonUncommon: [],
    uncommonRare: [],
    rareHolo: [],
    doubleRareEx: [],
    illustrationUltra: [],
    hyperSecret: [],
  };

  for (const cfg of POOL_QUERIES) {
    const existingCount = keepCached && cached ? cached[cfg.key].length : 0;
    const needed = forceRefresh
      ? cfg.targetCount
      : Math.max(0, cfg.targetCount - existingCount);
    if (needed > 0) {
      tierIdsMap[cfg.key] = await fetchBriefIdsForConfig(cfg, needed, globalSeenIds);
    }
  }

  // Split into Phase 1 (quick ready ~100 cards) and Phase 2 (background top-up)
  const phase1Tasks: HydrateTask[] = [];
  const phase2Tasks: HydrateTask[] = [];

  for (const cfg of POOL_QUERIES) {
    const ids = tierIdsMap[cfg.key];
    const splitAt = Math.min(cfg.phase1Count, ids.length);
    for (let i = 0; i < splitAt; i++) {
      phase1Tasks.push({ key: cfg.key, id: ids[i] });
    }
    for (let i = splitAt; i < ids.length; i++) {
      phase2Tasks.push({ key: cfg.key, id: ids[i] });
    }
  }

  const hydratedMap: Record<CardPoolKey, PokemonCard[]> = {
    commonUncommon: [],
    uncommonRare: [],
    rareHolo: [],
    doubleRareEx: [],
    illustrationUltra: [],
    hyperSecret: [],
  };

  let hydratedCount = 0;
  let anySuccess = false;
  const totalTarget = Math.max(
    POOL_TARGET_TOTAL,
    (keepCached ? cachedTotal : 0) + phase1Tasks.length + phase2Tasks.length
  );

  // Phase 1: Quick initial hydration
  await hydrateTasks(phase1Tasks, (key, card) => {
    hydratedMap[key].push(card);
    hydratedCount++;
    anySuccess = true;
  });

  let snapshot = buildMergedSnapshot(hydratedMap, cached, keepCached, anySuccess);
  if (anySuccess) {
    await saveCachedCardPools(snapshot);
  }
  onProgress?.(snapshot, {
    loaded: getPoolTotalCount(snapshot),
    target: totalTarget,
    syncing: phase2Tasks.length > 0,
  });

  // Phase 2: Background chunked top-up
  for (let start = 0; start < phase2Tasks.length; start += CHECKPOINT_SIZE) {
    const chunk = phase2Tasks.slice(start, start + CHECKPOINT_SIZE);
    await hydrateTasks(chunk, (key, card) => {
      hydratedMap[key].push(card);
      hydratedCount++;
      anySuccess = true;
    });

    snapshot = buildMergedSnapshot(hydratedMap, cached, keepCached, anySuccess);
    if (anySuccess) {
      await saveCachedCardPools(snapshot);
    }
    const stillSyncing = start + CHECKPOINT_SIZE < phase2Tasks.length;
    onProgress?.(snapshot, {
      loaded: getPoolTotalCount(snapshot),
      target: totalTarget,
      syncing: stillSyncing,
    });
  }

  if (hydratedCount === 0 && !anySuccess) {
    onProgress?.(snapshot, {
      loaded: getPoolTotalCount(snapshot),
      target: getPoolTotalCount(snapshot),
      syncing: false,
    });
  }

  return snapshot;
}

export async function prefetchCardPools(
  forceRefresh = false,
  onProgress?: PoolProgressCallback
): Promise<CardPools> {
  if (activeSyncPromise && !forceRefresh) {
    return activeSyncPromise;
  }

  const promise = runFullSync(forceRefresh, onProgress).finally(() => {
    if (activeSyncPromise === promise) {
      activeSyncPromise = null;
    }
  });
  activeSyncPromise = promise;
  return promise;
}

/**
 * Silently fetches a fresh ~120-card batch across tiers and merges new unique
 * cards into the existing pool (keeping newest up to each tier's cap).
 */
export async function replenishCardPools(
  currentPools: CardPools,
  onProgress?: PoolProgressCallback
): Promise<CardPools> {
  if (activeSyncPromise) {
    return currentPools;
  }

  const promise = (async () => {
    const globalSeen = new Set<string>();
    for (const cfg of POOL_QUERIES) {
      for (const c of currentPools[cfg.key]) {
        globalSeen.add(c.id);
      }
    }

    const tasks: HydrateTask[] = [];
    for (const cfg of POOL_QUERIES) {
      const ids = await fetchBriefIdsForConfig(cfg, cfg.replenishCount, globalSeen);
      for (const id of ids) {
        tasks.push({ key: cfg.key, id });
      }
    }

    if (tasks.length === 0) return currentPools;

    const hydratedMap: Record<CardPoolKey, PokemonCard[]> = {
      commonUncommon: [],
      uncommonRare: [],
      rareHolo: [],
      doubleRareEx: [],
      illustrationUltra: [],
      hyperSecret: [],
    };
    let anySuccess = false;

    await hydrateTasks(tasks, (key, card) => {
      hydratedMap[key].push(card);
      anySuccess = true;
    });

    if (!anySuccess) return currentPools;

    const merged = buildMergedSnapshot(hydratedMap, currentPools, true, true);
    await saveCachedCardPools(merged);
    onProgress?.(merged, {
      loaded: getPoolTotalCount(merged),
      target: getPoolTotalCount(merged),
      syncing: false,
    });
    return merged;
  })().finally(() => {
    if (activeSyncPromise === promise) {
      activeSyncPromise = null;
    }
  });

  activeSyncPromise = promise;
  return promise;
}
