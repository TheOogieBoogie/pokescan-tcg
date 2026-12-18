import { PACK_THEME_IDS } from '../data/packThemes';
import type { BoosterPack, CardPools, PackThemeId, PokemonCard } from '../types/tcg';

function pickUnique(pool: PokemonCard[], usedIds: Set<string>): PokemonCard {
  const candidates = pool.filter((c) => !usedIds.has(c.id));
  const source = candidates.length > 0 ? candidates : pool;
  const chosen = source[Math.floor(Math.random() * source.length)];
  usedIds.add(chosen.id);
  return chosen;
}

function pickRandomTheme(): PackThemeId {
  return PACK_THEME_IDS[Math.floor(Math.random() * PACK_THEME_IDS.length)];
}

/**
 * Generates a 5-card booster pack:
 * - Slots 1–3: Common / Uncommon
 * - Slot 4: Uncommon (55%) / Rare (45%)
 * - Slot 5 (Hit Slot):
 *   - Kid Mode (luckyMode = true):
 *       45% Rare Holo, 30% Double Rare / EX / V / GX, 18% Illustration / Ultra Rare, 7% Hyper / Secret Rare
 *   - Classic Mode (luckyMode = false):
 *       60% Rare, 20% Rare Holo, 12% Double Rare / EX / V / GX, 6% Illustration / Ultra Rare, 2% Hyper / Secret Rare
 */
export function generateBoosterPack(
  barcode: string,
  pools: CardPools,
  luckyMode: boolean
): BoosterPack {
  const usedIds = new Set<string>();
  const cards: PokemonCard[] = [];

  // Slots 1-3: Common / Uncommon
  for (let i = 0; i < 3; i++) {
    cards.push(pickUnique(pools.commonUncommon, usedIds));
  }

  // Slot 4: Uncommon / Rare
  const uncommons = pools.commonUncommon.filter((c) => c.rarityTier === 'uncommon');
  const slot4Pool =
    Math.random() < 0.55 && uncommons.length > 0 ? uncommons : pools.uncommonRare;
  cards.push(pickUnique(slot4Pool, usedIds));

  // Slot 5: Hit Slot
  const roll = Math.random() * 100;
  let slot5Card: PokemonCard;

  if (luckyMode) {
    if (roll < 45) {
      slot5Card = pickUnique(pools.rareHolo, usedIds);
    } else if (roll < 75) {
      slot5Card = pickUnique(pools.doubleRareEx, usedIds);
    } else if (roll < 93) {
      slot5Card = pickUnique(pools.illustrationUltra, usedIds);
    } else {
      slot5Card = pickUnique(pools.hyperSecret, usedIds);
    }
  } else {
    if (roll < 60) {
      slot5Card = pickUnique(pools.uncommonRare, usedIds);
    } else if (roll < 80) {
      slot5Card = pickUnique(pools.rareHolo, usedIds);
    } else if (roll < 92) {
      slot5Card = pickUnique(pools.doubleRareEx, usedIds);
    } else if (roll < 98) {
      slot5Card = pickUnique(pools.illustrationUltra, usedIds);
    } else {
      slot5Card = pickUnique(pools.hyperSecret, usedIds);
    }
  }

  cards.push(slot5Card);

  return {
    id: `pack_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
    barcode,
    theme: pickRandomTheme(),
    cards,
    createdAt: new Date().toISOString(),
    isOpened: false,
  };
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
