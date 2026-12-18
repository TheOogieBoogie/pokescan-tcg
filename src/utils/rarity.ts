import type { PokemonCard, RarityTier } from '../types/tcg';

export interface RarityMeta {
  tier: RarityTier;
  rank: number;
  label: string;
  shortLabel: string;
  isHit: boolean;
  holoStyle: 'none' | 'holo' | 'prism' | 'gold';
  badgeClass: string;
  glowColor: string;
  celebrationTitle: string;
}

export const RARITY_META: Record<RarityTier, RarityMeta> = {
  common: {
    tier: 'common',
    rank: 1,
    label: 'Common',
    shortLabel: 'Common',
    isHit: false,
    holoStyle: 'none',
    badgeClass: 'bg-slate-700/80 text-slate-200 border-slate-500/40',
    glowColor: 'rgba(148, 163, 184, 0.25)',
    celebrationTitle: 'Common',
  },
  uncommon: {
    tier: 'uncommon',
    rank: 2,
    label: 'Uncommon',
    shortLabel: 'Uncommon',
    isHit: false,
    holoStyle: 'none',
    badgeClass: 'bg-emerald-900/70 text-emerald-200 border-emerald-500/40',
    glowColor: 'rgba(52, 211, 153, 0.28)',
    celebrationTitle: 'Uncommon',
  },
  rare: {
    tier: 'rare',
    rank: 3,
    label: 'Rare',
    shortLabel: 'Rare',
    isHit: false,
    holoStyle: 'none',
    badgeClass: 'bg-sky-900/75 text-sky-200 border-sky-400/45',
    glowColor: 'rgba(56, 189, 248, 0.35)',
    celebrationTitle: 'Rare',
  },
  rare_holo: {
    tier: 'rare_holo',
    rank: 4,
    label: 'Rare Holo',
    shortLabel: 'Holo',
    isHit: true,
    holoStyle: 'holo',
    badgeClass: 'bg-indigo-600/80 text-indigo-100 border-indigo-300/60',
    glowColor: 'rgba(129, 140, 248, 0.55)',
    celebrationTitle: 'RARE HOLO!',
  },
  double_rare: {
    tier: 'double_rare',
    rank: 5,
    label: 'Double Rare / EX',
    shortLabel: 'EX / V',
    isHit: true,
    holoStyle: 'holo',
    badgeClass: 'bg-violet-600/85 text-violet-100 border-violet-300/70',
    glowColor: 'rgba(168, 85, 247, 0.65)',
    celebrationTitle: 'DOUBLE RARE HIT!',
  },
  ultra_rare: {
    tier: 'ultra_rare',
    rank: 6,
    label: 'Ultra / Illustration Rare',
    shortLabel: 'Ultra Rare',
    isHit: true,
    holoStyle: 'prism',
    badgeClass: 'bg-fuchsia-600/85 text-fuchsia-50 border-pink-300/75',
    glowColor: 'rgba(236, 72, 153, 0.72)',
    celebrationTitle: 'ULTRA RARE PULL!',
  },
  secret_rare: {
    tier: 'secret_rare',
    rank: 7,
    label: 'Hyper / Secret Rare',
    shortLabel: 'Secret Rare',
    isHit: true,
    holoStyle: 'gold',
    badgeClass: 'bg-amber-500/90 text-slate-950 border-yellow-200/90 font-bold',
    glowColor: 'rgba(250, 204, 21, 0.85)',
    celebrationTitle: 'SECRET RARE JACKPOT!',
  },
};

export function classifyRarity(rarityStr?: string): RarityTier {
  const r = (rarityStr || '').toLowerCase().trim();
  if (!r || r === 'common' || r === 'one diamond') return 'common';
  if (r === 'uncommon' || r === 'two diamond') return 'uncommon';
  if (
    r.includes('hyper') ||
    r.includes('secret') ||
    r.includes('special illustration') ||
    r.includes('rainbow') ||
    r.includes('gold') ||
    r.includes('ace spec') ||
    r.includes('crown') ||
    r.includes('black white rare') ||
    r === 'three star'
  ) {
    return 'secret_rare';
  }
  if (
    r.includes('illustration') ||
    r.includes('ultra') ||
    r.includes('trainer gallery') ||
    r.includes('radiant') ||
    r.includes('amazing') ||
    r.includes('shiny ultra') ||
    r.includes('mega attack') ||
    r.includes('full art') ||
    r === 'two star'
  ) {
    return 'ultra_rare';
  }
  if (
    r.includes('double rare') ||
    r.includes('holo ex') ||
    r.includes('holo gx') ||
    r.includes('vmax') ||
    r.includes('vstar') ||
    r.includes('holo v') ||
    r.includes('holo rare v') ||
    r.includes('shiny rare v') ||
    r.includes('four diamond') ||
    r.includes('break') ||
    r.includes('prime') ||
    r.includes('legend')
  ) {
    return 'double_rare';
  }
  if (
    r.includes('holo') ||
    r.includes('shiny') ||
    r.includes('prism') ||
    r.includes('promo') ||
    r === 'one star' ||
    r === 'three diamond'
  ) {
    return 'rare_holo';
  }
  if (r.includes('rare')) return 'rare';
  return 'common';
}

export function getHighestRarityCard(cards: PokemonCard[]): PokemonCard {
  return cards.reduce((best, current) => {
    const bestRank = RARITY_META[best.rarityTier].rank;
    const currentRank = RARITY_META[current.rarityTier].rank;
    return currentRank >= bestRank ? current : best;
  }, cards[0]);
}

export function isHitTier(tier: RarityTier): boolean {
  return RARITY_META[tier].isHit;
}
