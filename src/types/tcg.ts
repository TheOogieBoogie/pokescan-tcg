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

export type PackSource = 'barcode' | 'mission' | 'fusion' | 'quiz';

export interface BoosterPack {
  id: string;
  barcode: string;
  theme: PackThemeId;
  cards: PokemonCard[];
  createdAt: string;
  isOpened: boolean;
  itemLabel?: string;
  isGodPack?: boolean;
  packSource?: PackSource;
  themeChosen?: boolean;
  themeChoices?: PackThemeId[];
}

export interface PullRecord {
  barcode: string;
  pulledAt: string;
  packTheme: PackThemeId;
  itemLabel?: string;
  packSource?: PackSource;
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
  itemLabel?: string;
}

export interface AppSettings {
  luckyMode: boolean;
  muted: boolean;
  hapticsEnabled: boolean;
  apiKey: string;
  githubToken: string;
}

export type MissionKind =
  | 'scan_barcodes'
  | 'open_packs'
  | 'pull_type'
  | 'pull_hits'
  | 'play_quiz';

export interface DailyMission {
  id: string;
  kind: MissionKind;
  title: string;
  target: number;
  progress: number;
  targetType?: string;
  claimed: boolean;
}

export interface DailyProgressState {
  dateKey: string;
  streak: number;
  lastActiveDate: string | null;
  packsOpenedToday: number;
  scansToday: number;
  quizBonusClaimedDate: string | null;
  missions: DailyMission[];
}

export interface PlayerExtras {
  favoriteIds: string[];
  buddyCardId: string | null;
  recentPulledIds: string[];
  packsSincePoolRefresh: number;
  unlockedBadgeIds: string[];
  fusionsCompleted: number;
  godPacksOpened: number;
  quizCorrectTotal: number;
  quizBestStreak: number;
}

export interface PoolHydrationProgress {
  loaded: number;
  target: number;
  syncing: boolean;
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
  settings: Pick<AppSettings, 'luckyMode' | 'muted'> & { hapticsEnabled?: boolean };
  extras?: PlayerExtras;
  dailyProgress?: DailyProgressState;
}
