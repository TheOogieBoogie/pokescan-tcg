import { FALLBACK_CARD_POOLS } from '../data/fallbackCards';
import type { CardPoolKey, CardPools, PokemonCard } from '../types/tcg';
import { classifyRarity } from '../utils/rarity';
import { loadCachedCardPools, saveCachedCardPools } from './storage';

const API_BASE = 'https://api.pokemontcg.io/v2/cards';
const POOL_MAX_AGE_MS = 1000 * 60 * 60 * 24; // 24 hours
const FETCH_TIMEOUT_MS = 12000;

interface ApiCardRaw {
  id: string;
  name: string;
  supertype?: string;
  subtypes?: string[];
  hp?: string;
  types?: string[];
  rarity?: string;
  number?: string;
  artist?: string;
  set?: {
    id?: string;
    name?: string;
    series?: string;
    printedTotal?: number;
  };
  images?: {
    small?: string;
    large?: string;
  };
}

interface PoolQueryConfig {
  key: CardPoolKey;
  query: string;
  maxPage: number;
  pageSize: number;
}

const POOL_QUERIES: PoolQueryConfig[] = [
  {
    key: 'commonUncommon',
    query: 'supertype:Pokémon (rarity:Common OR rarity:Uncommon)',
    maxPage: 8,
    pageSize: 60,
  },
  {
    key: 'uncommonRare',
    query: 'supertype:Pokémon (rarity:Uncommon OR rarity:Rare)',
    maxPage: 6,
    pageSize: 60,
  },
  {
    key: 'rareHolo',
    query: 'supertype:Pokémon (rarity:"Rare Holo" OR rarity:"Rare Shiny")',
    maxPage: 5,
    pageSize: 60,
  },
  {
    key: 'doubleRareEx',
    query:
      'supertype:Pokémon (rarity:"Double Rare" OR rarity:"Rare Holo EX" OR rarity:"Rare Holo GX" OR rarity:"Rare Holo V" OR rarity:"Rare Holo VMAX" OR rarity:"Rare Holo VSTAR")',
    maxPage: 4,
    pageSize: 60,
  },
  {
    key: 'illustrationUltra',
    query:
      'supertype:Pokémon (rarity:"Illustration Rare" OR rarity:"Ultra Rare" OR rarity:"Rare Ultra" OR rarity:"Trainer Gallery Rare Holo")',
    maxPage: 4,
    pageSize: 60,
  },
  {
    key: 'hyperSecret',
    query:
      'supertype:Pokémon (rarity:"Hyper Rare" OR rarity:"Special Illustration Rare" OR rarity:"Rare Secret" OR rarity:"Rare Rainbow")',
    maxPage: 3,
    pageSize: 50,
  },
];

function mapRawCard(raw: ApiCardRaw): PokemonCard | null {
  if (!raw.id || !raw.name || !raw.images?.small) return null;
  const rarity = raw.rarity || 'Common';
  return {
    id: raw.id,
    name: raw.name,
    supertype: raw.supertype || 'Pokémon',
    subtypes: raw.subtypes,
    hp: raw.hp,
    types: raw.types && raw.types.length > 0 ? raw.types : ['Colorless'],
    rarity,
    rarityTier: classifyRarity(rarity),
    number: raw.number || '?',
    artist: raw.artist,
    set: {
      id: raw.set?.id || 'unknown',
      name: raw.set?.name || 'Pokémon TCG',
      series: raw.set?.series || 'Classic',
      printedTotal: raw.set?.printedTotal,
    },
    images: {
      small: raw.images.small,
      large: raw.images.large || raw.images.small,
    },
  };
}

async function fetchPoolFromApi(
  config: PoolQueryConfig,
  apiKey: string
): Promise<PokemonCard[]> {
  const page = Math.floor(Math.random() * config.maxPage) + 1;
  const params = new URLSearchParams({
    q: config.query,
    page: String(page),
    pageSize: String(config.pageSize),
    select: 'id,name,supertype,subtypes,hp,types,rarity,number,artist,images,set',
  });

  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);

  try {
    const headers: Record<string, string> = {};
    if (apiKey) {
      headers['X-Api-Key'] = apiKey;
    }

    const response = await fetch(`${API_BASE}?${params.toString()}`, {
      headers,
      signal: controller.signal,
    });

    if (!response.ok) {
      throw new Error(`API HTTP ${response.status}`);
    }

    const payload = (await response.json()) as { data?: ApiCardRaw[] };
    const mapped = (payload.data || [])
      .map(mapRawCard)
      .filter((c): c is PokemonCard => c !== null);

    // If random page returned empty, fallback to page 1
    if (mapped.length === 0 && page > 1) {
      params.set('page', '1');
      const retryRes = await fetch(`${API_BASE}?${params.toString()}`, {
        headers,
        signal: controller.signal,
      });
      if (retryRes.ok) {
        const retryPayload = (await retryRes.json()) as { data?: ApiCardRaw[] };
        return (retryPayload.data || [])
          .map(mapRawCard)
          .filter((c): c is PokemonCard => c !== null);
      }
    }

    return mapped;
  } finally {
    window.clearTimeout(timer);
  }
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

export async function prefetchCardPools(
  apiKey: string,
  forceRefresh = false
): Promise<CardPools> {
  const cached = await loadCachedCardPools();
  const isFresh =
    cached &&
    cached.source === 'api' &&
    Date.now() - cached.updatedAt < POOL_MAX_AGE_MS &&
    getPoolTotalCount(cached) >= 120;

  if (isFresh && !forceRefresh) {
    return mergeWithFallback(cached);
  }

  const results = await Promise.allSettled(
    POOL_QUERIES.map((cfg) => fetchPoolFromApi(cfg, apiKey))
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
