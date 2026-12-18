import { PACK_THEME_IDS } from '../data/packThemes';
import type {
  BoosterPack,
  CardPools,
  PackSource,
  PackThemeId,
  PokemonCard,
} from '../types/tcg';

export interface PackGenOptions {
  barcode: string;
  pools: CardPools;
  luckyMode: boolean;
  recentPulledIds?: string[];
  ownedIds?: Set<string>;
  packSource?: PackSource;
  forcedTheme?: PackThemeId;
  boostedOdds?: boolean;
  itemLabel?: string;
}

function pickSmartUnique(
  pool: PokemonCard[],
  usedIds: Set<string>,
  recentSet: Set<string>,
  ownedSet: Set<string>
): PokemonCard {
  const notInPack = pool.filter((c) => !usedIds.has(c.id));
  const baseCandidates = notInPack.length > 0 ? notInPack : pool;

  // Strongly prefer cards not pulled in the recent rolling window
  const nonRecent = baseCandidates.filter((c) => !recentSet.has(c.id));
  const freshPool = nonRecent.length > 0 ? nonRecent : baseCandidates;

  // Gently prefer unowned cards (82% of the time) while keeping occasional duplicates for Fusion
  const unowned = freshPool.filter((c) => !ownedSet.has(c.id));
  const finalPool =
    unowned.length > 0 && Math.random() < 0.82 ? unowned : freshPool;

  const chosen = finalPool[Math.floor(Math.random() * finalPool.length)];
  usedIds.add(chosen.id);
  return chosen;
}

function pickThreeThemes(): PackThemeId[] {
  const copy = [...PACK_THEME_IDS];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy.slice(0, 3);
}

/**
 * Generates a 5-card booster pack with smart anti-repeat drawing, Pick-a-Pack
 * foil choices, boosted odds for bonus packs, and a rare God Pack surprise.
 */
export function generateBoosterPack(options: PackGenOptions): BoosterPack {
  const {
    barcode,
    pools,
    luckyMode,
    recentPulledIds = [],
    ownedIds = new Set<string>(),
    packSource = 'barcode',
    forcedTheme,
    boostedOdds = false,
    itemLabel,
  } = options;

  const usedIds = new Set<string>();
  const recentSet = new Set<string>(recentPulledIds);
  const cards: PokemonCard[] = [];

  // Rare God Pack roll: 6% boosted, 3% Kid Mode, 1.5% Classic Mode
  const godPackChance = boostedOdds ? 0.06 : luckyMode ? 0.03 : 0.015;
  const isGodPack = Math.random() < godPackChance;

  if (isGodPack) {
    // All 5 slots are Holos / Hits!
    cards.push(pickSmartUnique(pools.rareHolo, usedIds, recentSet, ownedIds));
    cards.push(
      pickSmartUnique(
        Math.random() < 0.5 ? pools.rareHolo : pools.doubleRareEx,
        usedIds,
        recentSet,
        ownedIds
      )
    );
    cards.push(pickSmartUnique(pools.doubleRareEx, usedIds, recentSet, ownedIds));
    cards.push(pickSmartUnique(pools.illustrationUltra, usedIds, recentSet, ownedIds));
    cards.push(
      pickSmartUnique(
        Math.random() < 0.5 ? pools.illustrationUltra : pools.hyperSecret,
        usedIds,
        recentSet,
        ownedIds
      )
    );
  } else {
    // Slots 1-3: Common / Uncommon
    for (let i = 0; i < 3; i++) {
      cards.push(pickSmartUnique(pools.commonUncommon, usedIds, recentSet, ownedIds));
    }

    // Slot 4: Uncommon / Rare (or guaranteed Rare / Holo when boosted)
    if (boostedOdds) {
      const slot4Pool =
        Math.random() < 0.45 ? pools.rareHolo : pools.uncommonRare;
      cards.push(pickSmartUnique(slot4Pool, usedIds, recentSet, ownedIds));
    } else {
      const uncommons = pools.commonUncommon.filter(
        (c) => c.rarityTier === 'uncommon'
      );
      const slot4Pool =
        Math.random() < 0.55 && uncommons.length > 0
          ? uncommons
          : pools.uncommonRare;
      cards.push(pickSmartUnique(slot4Pool, usedIds, recentSet, ownedIds));
    }

    // Slot 5: Hit Slot
    const roll = Math.random() * 100;
    let slot5Card: PokemonCard;

    if (boostedOdds) {
      if (roll < 45) {
        slot5Card = pickSmartUnique(pools.doubleRareEx, usedIds, recentSet, ownedIds);
      } else if (roll < 83) {
        slot5Card = pickSmartUnique(
          pools.illustrationUltra,
          usedIds,
          recentSet,
          ownedIds
        );
      } else {
        slot5Card = pickSmartUnique(pools.hyperSecret, usedIds, recentSet, ownedIds);
      }
    } else if (luckyMode) {
      if (roll < 45) {
        slot5Card = pickSmartUnique(pools.rareHolo, usedIds, recentSet, ownedIds);
      } else if (roll < 75) {
        slot5Card = pickSmartUnique(pools.doubleRareEx, usedIds, recentSet, ownedIds);
      } else if (roll < 93) {
        slot5Card = pickSmartUnique(
          pools.illustrationUltra,
          usedIds,
          recentSet,
          ownedIds
        );
      } else {
        slot5Card = pickSmartUnique(pools.hyperSecret, usedIds, recentSet, ownedIds);
      }
    } else {
      if (roll < 60) {
        slot5Card = pickSmartUnique(pools.uncommonRare, usedIds, recentSet, ownedIds);
      } else if (roll < 80) {
        slot5Card = pickSmartUnique(pools.rareHolo, usedIds, recentSet, ownedIds);
      } else if (roll < 92) {
        slot5Card = pickSmartUnique(pools.doubleRareEx, usedIds, recentSet, ownedIds);
      } else if (roll < 98) {
        slot5Card = pickSmartUnique(
          pools.illustrationUltra,
          usedIds,
          recentSet,
          ownedIds
        );
      } else {
        slot5Card = pickSmartUnique(pools.hyperSecret, usedIds, recentSet, ownedIds);
      }
    }

    cards.push(slot5Card);
  }

  const themeChoices = pickThreeThemes();
  const theme = forcedTheme ?? themeChoices[0];

  return {
    id: `pack_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
    barcode,
    theme,
    cards,
    createdAt: new Date().toISOString(),
    isOpened: false,
    itemLabel,
    isGodPack,
    packSource,
    themeChosen: Boolean(forcedTheme),
    themeChoices,
  };
}

export function generateBonusPack(
  source: Exclude<PackSource, 'barcode'>,
  pools: CardPools,
  luckyMode: boolean,
  recentPulledIds: string[],
  ownedIds: Set<string>,
  forcedTheme?: PackThemeId
): BoosterPack {
  const prefix = source.toUpperCase();
  const labelMap: Record<Exclude<PackSource, 'barcode'>, string> = {
    mission: '🏆 Daily Mission Reward',
    fusion: '✨ Duplicate Fusion',
    quiz: '🧠 Quiz Streak Bonus',
  };
  return generateBoosterPack({
    barcode: `${prefix}-${Date.now()}`,
    pools,
    luckyMode,
    recentPulledIds,
    ownedIds,
    packSource: source,
    forcedTheme: forcedTheme ?? (source === 'mission' ? 'gold' : undefined),
    boostedOdds: true,
    itemLabel: labelMap[source],
  });
}

/**
 * Generates a realistic random 12-digit UPC-A barcode with a valid check digit.
 */
export function generateSimulatedBarcode(): string {
  const digits: number[] = [0];
  for (let i = 0; i < 10; i++) {
    digits.push(Math.floor(Math.random() * 10));
  }
  let oddSum = 0;
  let evenSum = 0;
  for (let i = 0; i < 11; i++) {
    if (i % 2 === 0) {
      oddSum += digits[i];
    } else {
      evenSum += digits[i];
    }
  }
  const total = oddSum * 3 + evenSum;
  const checkDigit = (10 - (total % 10)) % 10;
  digits.push(checkDigit);
  return digits.join('');
}
