export type RarityTier =
  | 'common'
  | 'uncommon'
  | 'rare'
  | 'rare_holo'
  | 'double_rare'
  | 'ultra_rare'
  | 'secret_rare';

export interface PokemonCardSet {
  id: string;
  name: string;
  series: string;
  printedTotal?: number;
}

export interface PokemonCard {
  id: string;
  name: string;
  supertype: string;
  subtypes?: string[];
  hp?: string;
  types?: string[];
  rarity: string;
  rarityTier: RarityTier;
  number: string;
  artist?: string;
  set: PokemonCardSet;
  images: {
    small: string;
    large: string;
  };
}

export type PackThemeId = 'scarlet' | 'electric' | 'water' | 'psychic' | 'gold';

export interface BoosterPack {
  id: string;
  barcode: string;
  theme: PackThemeId;
  cards: PokemonCard[];
  createdAt: string;
  isOpened: boolean;
}

export interface PullRecord {
  barcode: string;
  pulledAt: string;
  packTheme: PackThemeId;
}

export interface OwnedCard {
  card: PokemonCard;
  count: number;
  firstPulledAt: string;
  pulls: PullRecord[];
}

export interface ScannedBarcodeRecord {
  barcode: string;
  scannedAt: string;
  packTheme: PackThemeId;
  highestCard: PokemonCard;
  cardIds: string[];
}

export interface AppSettings {
  luckyMode: boolean;
  muted: boolean;
  apiKey: string;
}

export type CardPoolKey =
  | 'commonUncommon'
  | 'uncommonRare'
  | 'rareHolo'
  | 'doubleRareEx'
  | 'illustrationUltra'
  | 'hyperSecret';

export interface CardPools {
  commonUncommon: PokemonCard[];
  uncommonRare: PokemonCard[];
  rareHolo: PokemonCard[];
  doubleRareEx: PokemonCard[];
  illustrationUltra: PokemonCard[];
  hyperSecret: PokemonCard[];
  updatedAt: number;
  source: 'api' | 'fallback';
}

export interface SaveBackup {
  schemaVersion: 1;
  exportedAt: string;
  collection: Record<string, OwnedCard>;
  scannedBarcodes: Record<string, ScannedBarcodeRecord>;
  settings: Pick<AppSettings, 'luckyMode' | 'muted'>;
}
