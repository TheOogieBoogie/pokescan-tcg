import { FALLBACK_CARD_POOLS } from '../data/fallbackCards';
import type { CardPoolKey, CardPools, PokemonCard } from '../types/tcg';
import { classifyRarity } from '../utils/rarity';
import { loadCachedCardPools, saveCachedCardPools } from './storage';

const TCGDEX_API_BASE = 'https://api.tcgdex.net/v2/en';
const POOL_MAX_AGE_MS = 1000 * 60 * 60 * 24; // 24 hours
const FETCH_TIMEOUT_MS = 10000;
const HYDRATE_CONCURRENCY = 8;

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
}

const POOL_QUERIES: PoolQueryConfig[] = [
  {
    key: 'commonUncommon',
    rarities: ['Common', 'Uncommon'],
    maxPage: 25,
    targetCount: 24,
  },
  {
    key: 'uncommonRare',
    rarities: ['Uncommon', 'Rare'],
    maxPage: 18,
    targetCount: 20,
  },
  {
    key: 'rareHolo',
    rarities: ['Holo Rare', 'Rare Holo', 'Shiny rare'],
    maxPage: 10,
    targetCount: 20,
  },
  {
    key: 'doubleRareEx',
    rarities: ['Double rare', 'Holo Rare V', 'Holo Rare VMAX', 'Holo Rare VSTAR'],
    maxPage: 8,
    targetCount: 20,
  },
  {
    key: 'illustrationUltra',
    rarities: ['Illustration rare', 'Ultra Rare', 'Radiant Rare', 'Amazing Rare'],
    maxPage: 8,
    targetCount: 20,
  },
  {
    key: 'hyperSecret',
    rarities: ['Special illustration rare', 'Hyper rare', 'Secret Rare', 'Mega Hyper Rare'],
    maxPage: 5,
    targetCount: 16,
  },
];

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
  maxPage: number
): Promise<TcgdexCardBrief[]> {
  const page = Math.floor(Math.random() * maxPage) + 1;
  const makeUrl = (p: number) =>
    `${TCGDEX_API_BASE}/cards?rarity=eq:${encodeURIComponent(
      rarity
    )}&category=eq:Pokemon&image=notnull:&pagination:page=${p}&pagination:itemsPerPage=40`;

  let list = await fetchJsonWithTimeout<TcgdexCardBrief[]>(makeUrl(page));
  if (!Array.isArray(list) || list.length === 0) {
    if (page > 1) {
      list = await fetchJsonWithTimeout<TcgdexCardBrief[]>(makeUrl(1));
    }
  }
  return Array.isArray(list) ? list.filter((c) => Boolean(c.id && c.image)) : [];
}

async function hydrateIds(ids: string[]): Promise<PokemonCard[]> {
  const results: PokemonCard[] = [];
  let cursor = 0;

  async function worker() {
    while (cursor < ids.length) {
      const idx = cursor++;
      const id = ids[idx];
      try {
        const raw = await fetchJsonWithTimeout<TcgdexCardFull>(
          `${TCGDEX_API_BASE}/cards/${encodeURIComponent(id)}`
        );
        const mapped = mapFullCard(raw);
        if (mapped) results.push(mapped);
      } catch {
        // Skip individual failed card hydration
      }
    }
  }

  const workers = Array.from(
    { length: Math.min(HYDRATE_CONCURRENCY, ids.length) },
    () => worker()
  );
  await Promise.all(workers);
  return results;
}

async function fetchPoolFromTcgdex(config: PoolQueryConfig): Promise<PokemonCard[]> {
  // Pick up to 2 rarities from this tier for variety
  const chosenRarities = shuffle(config.rarities).slice(0, Math.min(2, config.rarities.length));
  const briefBatches = await Promise.allSettled(
    chosenRarities.map((r) => fetchBriefListForRarity(r, config.maxPage))
  );

  const seen = new Set<string>();
  const briefCards: TcgdexCardBrief[] = [];
  for (const res of briefBatches) {
    if (res.status === 'fulfilled') {
      for (const c of res.value) {
        if (!seen.has(c.id)) {
          seen.add(c.id);
          briefCards.push(c);
        }
      }
    }
  }

  if (briefCards.length === 0) return [];
  const sampledIds = shuffle(briefCards)
    .slice(0, config.targetCount)
    .map((c) => c.id);

  return hydrateIds(sampledIds);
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

export async function prefetchCardPools(forceRefresh = false): Promise<CardPools> {
  const cached = await loadCachedCardPools();
  const isFresh =
    cached &&
    cached.source === 'api' &&
    Date.now() - cached.updatedAt < POOL_MAX_AGE_MS &&
    getPoolTotalCount(cached) >= 80;

  if (isFresh && !forceRefresh) {
    return mergeWithFallback(cached);
  }

  const results = await Promise.allSettled(
    POOL_QUERIES.map((cfg) => fetchPoolFromTcgdex(cfg))
  );

  let anySuccess = false;
  const nextPools: Partial<CardPools> = {
    commonUncommon: cached?.commonUncommon,
    uncommonRare: cached?.uncommonRare,
    rareHolo: cached?.rareHolo,
    doubleRareEx: cached?.doubleRareEx,
    illustrationUltra: cached?.illustrationUltra,
    hyperSecret: cached?.hyperSecret,
  };

  results.forEach((res, idx) => {
    const key = POOL_QUERIES[idx].key;
    if (res.status === 'fulfilled' && res.value.length > 0) {
      nextPools[key] = res.value;
      anySuccess = true;
    }
  });

  const merged = mergeWithFallback({
    ...nextPools,
    updatedAt: anySuccess ? Date.now() : cached?.updatedAt ?? 0,
    source: anySuccess ? 'api' : cached?.source ?? 'fallback',
  });

  if (anySuccess) {
    await saveCachedCardPools(merged);
  }

  return merged;
}
