import type { BoosterPack, DailyMission, DailyProgressState } from '../types/tcg';
import { isHitTier } from './rarity';

const SPOTLIGHT_TYPES = ['Fire', 'Water', 'Grass', 'Lightning', 'Psychic', 'Colorless'];

export function getLocalDateKey(date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function getYesterdayDateKey(date = new Date()): string {
  const prev = new Date(date.getFullYear(), date.getMonth(), date.getDate() - 1);
  return getLocalDateKey(prev);
}

function hashDateKey(dateKey: string): number {
  let hash = 0;
  for (let i = 0; i < dateKey.length; i++) {
    hash = (hash * 31 + dateKey.charCodeAt(i)) >>> 0;
  }
  return hash;
}

function generateMissionsForDate(dateKey: string): DailyMission[] {
  const seed = hashDateKey(dateKey);
  const spotlightType = SPOTLIGHT_TYPES[seed % SPOTLIGHT_TYPES.length];
  const thirdVariant = seed % 3;

  const thirdMission: DailyMission =
    thirdVariant === 0
      ? {
          id: `${dateKey}_open_packs`,
          kind: 'open_packs',
          title: 'Open 2 Booster Packs Today',
          target: 2,
          progress: 0,
          claimed: false,
        }
      : thirdVariant === 1
        ? {
            id: `${dateKey}_pull_hits`,
            kind: 'pull_hits',
            title: 'Pull 2 Holo or Better Hits',
            target: 2,
            progress: 0,
            claimed: false,
          }
        : {
            id: `${dateKey}_play_quiz`,
            kind: 'play_quiz',
            title: 'Answer 3 Binder Quiz Questions',
            target: 3,
            progress: 0,
            claimed: false,
          };

  return [
    {
      id: `${dateKey}_scan_barcodes`,
      kind: 'scan_barcodes',
      title: 'Scan 3 Barcodes Today',
      target: 3,
      progress: 0,
      claimed: false,
    },
    {
      id: `${dateKey}_pull_type_${spotlightType}`,
      kind: 'pull_type',
      title: `Pull 2 ${spotlightType}-Type Cards`,
      target: 2,
      progress: 0,
      targetType: spotlightType,
      claimed: false,
    },
    thirdMission,
  ];
}

export function ensureDailyProgress(
  existing: DailyProgressState | null,
  now = new Date()
): DailyProgressState {
  const today = getLocalDateKey(now);
  const yesterday = getYesterdayDateKey(now);

  if (existing && existing.dateKey === today && Array.isArray(existing.missions) && existing.missions.length > 0) {
    return existing;
  }

  const keepStreak =
    existing?.lastActiveDate === today || existing?.lastActiveDate === yesterday;

  return {
    dateKey: today,
    streak: keepStreak ? existing?.streak ?? 0 : 0,
    lastActiveDate: existing?.lastActiveDate ?? null,
    packsOpenedToday: 0,
    scansToday: 0,
    quizBonusClaimedDate: existing?.quizBonusClaimedDate ?? null,
    missions: generateMissionsForDate(today),
  };
}

export function recordPackOpenedInDaily(
  current: DailyProgressState,
  pack: BoosterPack,
  now = new Date()
): DailyProgressState {
  const base = ensureDailyProgress(current, now);
  const today = getLocalDateKey(now);
  const yesterday = getYesterdayDateKey(now);

  const isBarcodePack = !pack.packSource || pack.packSource === 'barcode';

  // Update daily streak on first pack opened today
  let nextStreak = base.streak;
  let nextLastActive = base.lastActiveDate;
  if (base.lastActiveDate !== today) {
    nextStreak = base.lastActiveDate === yesterday ? base.streak + 1 : 1;
    nextLastActive = today;
  }

  const hitsInPack = pack.cards.filter((c) => isHitTier(c.rarityTier)).length;

  const nextMissions = base.missions.map((m) => {
    if (m.progress >= m.target) return m;
    let delta = 0;
    if (m.kind === 'scan_barcodes' && isBarcodePack) {
      delta = 1;
    } else if (m.kind === 'open_packs') {
      delta = 1;
    } else if (m.kind === 'pull_hits') {
      delta = hitsInPack;
    } else if (m.kind === 'pull_type' && m.targetType) {
      delta = pack.cards.filter((c) => (c.types || []).includes(m.targetType!)).length;
    }
    if (delta === 0) return m;
    return {
      ...m,
      progress: Math.min(m.target, m.progress + delta),
    };
  });

  return {
    ...base,
    streak: nextStreak,
    lastActiveDate: nextLastActive,
    packsOpenedToday: base.packsOpenedToday + 1,
    scansToday: base.scansToday + (isBarcodePack ? 1 : 0),
    missions: nextMissions,
  };
}

export function recordQuizCorrectInDaily(
  current: DailyProgressState,
  now = new Date()
): DailyProgressState {
  const base = ensureDailyProgress(current, now);
  const nextMissions = base.missions.map((m) => {
    if (m.kind !== 'play_quiz' || m.progress >= m.target) return m;
    return {
      ...m,
      progress: Math.min(m.target, m.progress + 1),
    };
  });
  return {
    ...base,
    missions: nextMissions,
  };
}

export function getClaimableMissionsCount(daily: DailyProgressState): number {
  return daily.missions.filter((m) => !m.claimed && m.progress >= m.target).length;
}
