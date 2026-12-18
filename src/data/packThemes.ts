import type { PackThemeId } from '../types/tcg';

export interface PackTheme {
  id: PackThemeId;
  name: string;
  subtitle: string;
  gradient: string;
  foilHighlight: string;
  borderGlow: string;
  accentHex: string;
  badgeClass: string;
  emblemColor: string;
}

export const PACK_THEMES: Record<PackThemeId, PackTheme> = {
  scarlet: {
    id: 'scarlet',
    name: 'Crimson Blaze',
    subtitle: 'SCARLET FOIL EDITION',
    gradient: 'linear-gradient(145deg, #991b1b 0%, #ef4444 38%, #f97316 74%, #7c2d12 100%)',
    foilHighlight: 'radial-gradient(circle at 30% 25%, rgba(254, 240, 138, 0.5), transparent 60%)',
    borderGlow: 'rgba(249, 115, 22, 0.55)',
    accentHex: '#fb923c',
    badgeClass: 'bg-red-500/20 text-orange-200 border-orange-400/40',
    emblemColor: '#fed7aa',
  },
  electric: {
    id: 'electric',
    name: 'Volt Surge',
    subtitle: 'ELECTRIC SPARK EDITION',
    gradient: 'linear-gradient(145deg, #1e3a8a 0%, #eab308 42%, #facc15 68%, #1e1b4b 100%)',
    foilHighlight: 'radial-gradient(circle at 70% 25%, rgba(255, 255, 255, 0.55), transparent 58%)',
    borderGlow: 'rgba(250, 204, 21, 0.6)',
    accentHex: '#facc15',
    badgeClass: 'bg-amber-400/20 text-amber-100 border-amber-300/50',
    emblemColor: '#fef08a',
  },
  water: {
    id: 'water',
    name: 'Tidal Prism',
    subtitle: 'OCEAN WAVE EDITION',
    gradient: 'linear-gradient(145deg, #0c4a6e 0%, #0284c7 40%, #06b6d4 72%, #172554 100%)',
    foilHighlight: 'radial-gradient(circle at 35% 22%, rgba(186, 230, 253, 0.55), transparent 60%)',
    borderGlow: 'rgba(56, 189, 248, 0.58)',
    accentHex: '#38bdf8',
    badgeClass: 'bg-sky-500/20 text-sky-100 border-sky-300/40',
    emblemColor: '#bae6fd',
  },
  psychic: {
    id: 'psychic',
    name: 'Astral Pulse',
    subtitle: 'COSMIC PSYCHIC EDITION',
    gradient: 'linear-gradient(145deg, #3b0764 0%, #9333ea 40%, #ec4899 74%, #1e1b4b 100%)',
    foilHighlight: 'radial-gradient(circle at 65% 28%, rgba(245, 208, 254, 0.52), transparent 60%)',
    borderGlow: 'rgba(192, 132, 252, 0.6)',
    accentHex: '#e879f9',
    badgeClass: 'bg-fuchsia-500/20 text-fuchsia-100 border-fuchsia-300/40',
    emblemColor: '#f5d0fe',
  },
  gold: {
    id: 'gold',
    name: 'Crown Gold',
    subtitle: 'LEGENDARY FOIL EDITION',
    gradient: 'linear-gradient(145deg, #422006 0%, #ca8a04 35%, #fde047 62%, #713f12 100%)',
    foilHighlight: 'radial-gradient(circle at 50% 24%, rgba(255, 255, 255, 0.65), transparent 56%)',
    borderGlow: 'rgba(253, 224, 71, 0.68)',
    accentHex: '#fde047',
    badgeClass: 'bg-yellow-500/25 text-yellow-100 border-yellow-300/60',
    emblemColor: '#fef9c3',
  },
};

export const PACK_THEME_IDS: PackThemeId[] = [
  'scarlet',
  'electric',
  'water',
  'psychic',
  'gold',
];
