import type {
  DailyProgressState,
  OwnedCard,
  PlayerExtras,
  ScannedBarcodeRecord,
} from '../types/tcg';
import { isHitTier } from './rarity';

export type BadgeIconKey =
  | 'sparkles'
  | 'scan'
  | 'compass'
  | 'layers'
  | 'award'
  | 'crown'
  | 'star'
  | 'gem'
  | 'flame'
  | 'wand'
  | 'brain'
  | 'zap'
  | 'trophy';

export interface BadgeContext {
  collection: Record<string, OwnedCard>;
  scannedBarcodes: Record<string, ScannedBarcodeRecord>;
  extras: PlayerExtras;
  dailyProgress: DailyProgressState;
}

export interface BadgeDefinition {
  id: string;
  title: string;
  description: string;
  icon: BadgeIconKey;
  accentClass: string;
  target: number;
  getProgress: (ctx: BadgeContext) => number;
}

export interface BadgeStatus {
  definition: BadgeDefinition;
  progress: number;
  unlocked: boolean;
}

function getCollectionStats(collection: Record<string, OwnedCard>) {
  const list = Object.values(collection);
  let totalCards = 0;
  let hits = 0;
  let secretRares = 0;
  const distinctTypes = new Set<string>();

  for (const item of list) {
    totalCards += item.count;
    if (isHitTier(item.card.rarityTier)) hits++;
    if (item.card.rarityTier === 'secret_rare') secretRares++;
    for (const t of item.card.types || []) {
      distinctTypes.add(t);
    }
  }

  return {
    unique: list.length,
    totalCards,
    hits,
    secretRares,
    distinctTypes: distinctTypes.size,
  };
}

export const BADGE_DEFINITIONS: BadgeDefinition[] = [
  {
    id: 'first_pull',
    title: 'First Pull',
    description: 'Open your very first 5-card booster pack',
    icon: 'sparkles',
    accentClass: 'from-amber-400 to-orange-500 text-amber-200 border-amber-400/50',
    target: 5,
    getProgress: (ctx) => getCollectionStats(ctx.collection).totalCards,
  },
  {
    id: 'pantry_explorer',
    title: 'Pantry Explorer',
    description: 'Scan 5 different barcodes',
    icon: 'scan',
    accentClass: 'from-sky-400 to-blue-500 text-sky-200 border-sky-400/50',
    target: 5,
    getProgress: (ctx) => Object.keys(ctx.scannedBarcodes).length,
  },
  {
    id: 'barcode_hunter',
    title: 'Barcode Hunter',
    description: 'Scan 25 different barcodes',
    icon: 'compass',
    accentClass: 'from-emerald-400 to-teal-500 text-emerald-200 border-emerald-400/50',
    target: 25,
    getProgress: (ctx) => Object.keys(ctx.scannedBarcodes).length,
  },
  {
    id: 'mini_collector',
    title: 'Mini Collector',
    description: 'Collect 15 unique Pokémon cards',
    icon: 'layers',
    accentClass: 'from-indigo-400 to-violet-500 text-indigo-200 border-indigo-400/50',
    target: 15,
    getProgress: (ctx) => getCollectionStats(ctx.collection).unique,
  },
  {
    id: 'rising_trainer',
    title: 'Rising Trainer',
    description: 'Collect 50 unique Pokémon cards',
    icon: 'award',
    accentClass: 'from-fuchsia-400 to-pink-500 text-fuchsia-200 border-fuchsia-400/50',
    target: 50,
    getProgress: (ctx) => getCollectionStats(ctx.collection).unique,
  },
  {
    id: 'master_binder',
    title: 'Master Binder',
    description: 'Collect 100 unique Pokémon cards',
    icon: 'crown',
    accentClass: 'from-yellow-300 to-amber-500 text-yellow-200 border-yellow-300/60',
    target: 100,
    getProgress: (ctx) => getCollectionStats(ctx.collection).unique,
  },
  {
    id: 'holo_sparkle',
    title: 'Holo Sparkle',
    description: 'Pull 5 unique Holo or better hits',
    icon: 'star',
    accentClass: 'from-cyan-400 to-indigo-500 text-cyan-200 border-cyan-400/50',
    target: 5,
    getProgress: (ctx) => getCollectionStats(ctx.collection).hits,
  },
  {
    id: 'secret_seeker',
    title: 'Secret Seeker',
    description: 'Pull your first Secret or Hyper Rare',
    icon: 'gem',
    accentClass: 'from-amber-300 to-rose-500 text-amber-200 border-amber-300/60',
    target: 1,
    getProgress: (ctx) => getCollectionStats(ctx.collection).secretRares,
  },
  {
    id: 'element_master',
    title: 'Element Master',
    description: 'Collect 6 different Pokémon types',
    icon: 'trophy',
    accentClass: 'from-emerald-400 to-cyan-500 text-emerald-200 border-emerald-400/50',
    target: 6,
    getProgress: (ctx) => getCollectionStats(ctx.collection).distinctTypes,
  },
  {
    id: 'fusion_wizard',
    title: 'Fusion Wizard',
    description: 'Trade up 5 duplicates into a Mystery Pack',
    icon: 'wand',
    accentClass: 'from-purple-400 to-fuchsia-500 text-purple-200 border-purple-400/50',
    target: 1,
    getProgress: (ctx) => ctx.extras.fusionsCompleted,
  },
  {
    id: 'quiz_whiz',
    title: 'Quiz Whiz',
    description: 'Get 5 right answers in the Binder Quiz',
    icon: 'brain',
    accentClass: 'from-sky-400 to-indigo-500 text-sky-200 border-sky-400/50',
    target: 5,
    getProgress: (ctx) => ctx.extras.quizCorrectTotal,
  },
  {
    id: 'streak_star',
    title: 'Streak Star',
    description: 'Reach a 3-day scan streak',
    icon: 'flame',
    accentClass: 'from-orange-400 to-red-500 text-orange-200 border-orange-400/50',
    target: 3,
    getProgress: (ctx) => ctx.dailyProgress.streak,
  },
  {
    id: 'god_pack_legend',
    title: 'God Pack Legend',
    description: 'Discover a super-rare All-Hits God Pack',
    icon: 'zap',
    accentClass: 'from-yellow-300 via-pink-400 to-sky-400 text-yellow-100 border-yellow-300/70',
    target: 1,
    getProgress: (ctx) => ctx.extras.godPacksOpened,
  },
];

export function evaluateBadges(ctx: BadgeContext): {
  statuses: BadgeStatus[];
  newlyUnlocked: BadgeDefinition[];
} {
  const alreadyUnlocked = new Set(ctx.extras.unlockedBadgeIds);
  const statuses: BadgeStatus[] = [];
  const newlyUnlocked: BadgeDefinition[] = [];

  for (const def of BADGE_DEFINITIONS) {
    const progress = Math.min(def.target, def.getProgress(ctx));
    const unlocked = alreadyUnlocked.has(def.id) || progress >= def.target;
    statuses.push({ definition: def, progress, unlocked });
    if (unlocked && !alreadyUnlocked.has(def.id)) {
      newlyUnlocked.push(def);
    }
  }

  return { statuses, newlyUnlocked };
}
