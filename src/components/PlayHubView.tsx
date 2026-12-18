import { useState } from 'react';
import {
  Award,
  Brain,
  CheckCircle2,
  Compass,
  Crown,
  Flame,
  Gem,
  Gift,
  Layers,
  Lock,
  ScanBarcode,
  Sparkles,
  Star,
  Target,
  Trophy,
  Wand2,
  Zap,
} from 'lucide-react';
import type { DailyProgressState, OwnedCard } from '../types/tcg';
import type { BadgeIconKey, BadgeStatus } from '../utils/badges';
import { getLocalDateKey } from '../utils/missions';
import { unlockAudio } from '../utils/sound';
import { BinderQuiz } from './BinderQuiz';

type PlaySection = 'missions' | 'quiz' | 'badges';

interface PlayHubViewProps {
  dailyProgress: DailyProgressState;
  badgeStatuses: BadgeStatus[];
  ownedList: OwnedCard[];
  extraDuplicateCount: number;
  quizBestStreak: number;
  muted: boolean;
  hapticsEnabled: boolean;
  onClaimMissionReward: (missionId: string) => void;
  onRecordQuizAnswer: (correct: boolean, streak: number) => void;
  onClaimQuizBonus: () => void;
  onOpenFusion: () => void;
  onGoToScanner: () => void;
}

function BadgeIcon({ icon, className }: { icon: BadgeIconKey; className?: string }) {
  switch (icon) {
    case 'sparkles':
      return <Sparkles className={className} />;
    case 'scan':
      return <ScanBarcode className={className} />;
    case 'compass':
      return <Compass className={className} />;
    case 'layers':
      return <Layers className={className} />;
    case 'award':
      return <Award className={className} />;
    case 'crown':
      return <Crown className={className} />;
    case 'star':
      return <Star className={className} />;
    case 'gem':
      return <Gem className={className} />;
    case 'flame':
      return <Flame className={className} />;
    case 'wand':
      return <Wand2 className={className} />;
    case 'brain':
      return <Brain className={className} />;
    case 'zap':
      return <Zap className={className} />;
    case 'trophy':
    default:
      return <Trophy className={className} />;
  }
}

export function PlayHubView({
  dailyProgress,
  badgeStatuses,
  ownedList,
  extraDuplicateCount,
  quizBestStreak,
  muted,
  hapticsEnabled,
  onClaimMissionReward,
  onRecordQuizAnswer,
  onClaimQuizBonus,
  onOpenFusion,
  onGoToScanner,
}: PlayHubViewProps) {
  const [section, setSection] = useState<PlaySection>('missions');

  const claimableCount = dailyProgress.missions.filter(
    (m) => !m.claimed && m.progress >= m.target
  ).length;
  const unlockedBadgesCount = badgeStatuses.filter((b) => b.unlocked).length;
  const quizBonusAvailable = dailyProgress.quizBonusClaimedDate !== getLocalDateKey();

  return (
    <div className="mx-auto flex w-full max-w-lg flex-col gap-4 px-4 pb-[calc(6.75rem+env(safe-area-inset-bottom))] pt-3">
      {/* Top Segmented Switcher */}
      <div className="grid grid-cols-3 gap-1.5 rounded-2xl border border-slate-800 bg-slate-900/90 p-1.5">
        <button
          type="button"
          onClick={() => setSection('missions')}
          className={`relative flex items-center justify-center gap-1.5 rounded-xl py-2.5 text-xs font-extrabold transition ${
            section === 'missions'
              ? 'bg-gradient-to-r from-amber-400/25 to-orange-400/20 text-amber-200 ring-1 ring-amber-400/40'
              : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          <Target className="h-3.5 w-3.5" />
          Missions
          {claimableCount > 0 && (
            <span className="flex h-4 min-w-4 items-center justify-center rounded-full bg-amber-400 px-1 text-[10px] font-black text-slate-950">
              {claimableCount}
            </span>
          )}
        </button>

        <button
          type="button"
          onClick={() => setSection('quiz')}
          className={`flex items-center justify-center gap-1.5 rounded-xl py-2.5 text-xs font-extrabold transition ${
            section === 'quiz'
              ? 'bg-gradient-to-r from-sky-500/25 to-indigo-500/20 text-sky-200 ring-1 ring-sky-400/40'
              : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          <Brain className="h-3.5 w-3.5" />
          Quiz
        </button>

        <button
          type="button"
          onClick={() => setSection('badges')}
          className={`flex items-center justify-center gap-1.5 rounded-xl py-2.5 text-xs font-extrabold transition ${
            section === 'badges'
              ? 'bg-gradient-to-r from-fuchsia-500/25 to-amber-500/20 text-fuchsia-200 ring-1 ring-fuchsia-400/40'
              : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          <Trophy className="h-3.5 w-3.5" />
          Badges
          <span className="text-[10px] opacity-75">
            {unlockedBadgesCount}/{badgeStatuses.length}
          </span>
        </button>
      </div>

      {/* SECTION 1: DAILY MISSIONS & STREAKS */}
      {section === 'missions' && (
        <div className="space-y-3.5">
          {/* Streak Hero Card */}
          <div className="flex items-center justify-between rounded-3xl border border-orange-400/35 bg-gradient-to-r from-orange-500/20 via-amber-500/15 to-red-500/15 p-4 shadow-lg">
            <div className="flex items-center gap-3">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-orange-500/25 text-orange-300 ring-1 ring-orange-400/40">
                <Flame className="h-6 w-6 fill-orange-400 text-orange-400" />
              </div>
              <div>
                <p className="font-display text-xl font-bold text-white">
                  {dailyProgress.streak} Day Streak
                </p>
                <p className="text-[11px] text-orange-100/80">
                  {dailyProgress.packsOpenedToday > 0
                    ? `${dailyProgress.packsOpenedToday} pack${dailyProgress.packsOpenedToday === 1 ? '' : 's'} opened today!`
                    : 'Scan a barcode today to grow your streak!'}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onGoToScanner}
              className="shrink-0 rounded-xl bg-amber-400 px-3 py-2 text-xs font-extrabold text-slate-950 shadow transition active:scale-95"
            >
              Scan
            </button>
          </div>

          {/* 3 Daily Missions */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between px-1">
              <h3 className="font-display text-base font-bold text-white">
                Daily Scavenger Missions
              </h3>
              <span className="text-[11px] font-semibold text-slate-400">
                Resets daily
              </span>
            </div>

            {dailyProgress.missions.map((mission) => {
              const completed = mission.progress >= mission.target;
              const pct = Math.min(
                100,
                Math.round((mission.progress / mission.target) * 100)
              );

              return (
                <div
                  key={mission.id}
                  className={`rounded-2xl border p-3.5 transition ${
                    completed && !mission.claimed
                      ? 'border-amber-400/60 bg-amber-400/10 shadow-lg shadow-amber-500/10'
                      : 'border-slate-800 bg-slate-900/80'
                  }`}
                >
                  <div className="flex items-center justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-extrabold text-white">
                        {mission.title}
                      </p>
                      <p className="mt-0.5 text-[11px] text-slate-400">
                        Reward: Crown Gold Bonus Pack
                      </p>
                    </div>

                    {mission.claimed ? (
                      <span className="inline-flex shrink-0 items-center gap-1 rounded-xl border border-emerald-400/30 bg-emerald-500/15 px-2.5 py-1.5 text-[11px] font-bold text-emerald-300">
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        Claimed
                      </span>
                    ) : completed ? (
                      <button
                        type="button"
                        onClick={() => {
                          unlockAudio();
                          onClaimMissionReward(mission.id);
                        }}
                        className="inline-flex shrink-0 items-center gap-1 rounded-xl bg-gradient-to-r from-amber-400 to-yellow-300 px-3 py-2 text-xs font-black text-slate-950 shadow-md shadow-amber-500/25 transition active:scale-95"
                      >
                        <Gift className="h-3.5 w-3.5" />
                        Claim Pack
                      </button>
                    ) : (
                      <span className="shrink-0 rounded-xl bg-slate-800 px-2.5 py-1 text-xs font-extrabold text-amber-300">
                        {mission.progress}/{mission.target}
                      </span>
                    )}
                  </div>

                  <div className="mt-2.5 h-2 w-full overflow-hidden rounded-full bg-slate-800">
                    <div
                      className={`h-full rounded-full transition-all duration-300 ${
                        mission.claimed
                          ? 'bg-emerald-400'
                          : completed
                            ? 'bg-gradient-to-r from-amber-400 to-yellow-300'
                            : 'bg-gradient-to-r from-sky-400 to-indigo-400'
                      }`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>

          {/* Duplicate Trade-Up Shortcut Card */}
          <button
            type="button"
            onClick={onOpenFusion}
            className={`flex w-full items-center justify-between gap-3 rounded-2xl border p-3.5 text-left transition active:scale-[0.99] ${
              extraDuplicateCount >= 5
                ? 'border-fuchsia-400/55 bg-gradient-to-r from-fuchsia-500/20 to-purple-500/20'
                : 'border-slate-800 bg-slate-900/70'
            }`}
          >
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-fuchsia-500/20 text-fuchsia-300">
                <Wand2 className="h-5 w-5" />
              </div>
              <div>
                <p className="text-xs font-extrabold text-white">
                  Duplicate Trade-Up Fusion
                </p>
                <p className="text-[11px] text-slate-400">
                  {extraDuplicateCount >= 5
                    ? `${extraDuplicateCount} extra copies ready — trade 5 for a Bonus Pack!`
                    : `${extraDuplicateCount}/5 extra duplicates collected`}
                </p>
              </div>
            </div>
            <span className="shrink-0 rounded-xl border border-fuchsia-400/40 bg-fuchsia-500/20 px-3 py-1.5 text-[11px] font-bold text-fuchsia-200">
              Open
            </span>
          </button>
        </div>
      )}

      {/* SECTION 2: BINDER QUIZ */}
      {section === 'quiz' && (
        <BinderQuiz
          ownedList={ownedList}
          bestStreak={quizBestStreak}
          quizBonusAvailable={quizBonusAvailable}
          muted={muted}
          hapticsEnabled={hapticsEnabled}
          onRecordAnswer={onRecordQuizAnswer}
          onClaimQuizBonus={onClaimQuizBonus}
          onGoToScanner={onGoToScanner}
        />
      )}

      {/* SECTION 3: TROPHY CASE / COLLECTOR BADGES */}
      {section === 'badges' && (
        <div className="space-y-3">
          <div className="flex items-center justify-between px-1">
            <h3 className="font-display text-base font-bold text-white">
              Collector Trophy Case
            </h3>
            <span className="rounded-full border border-amber-400/35 bg-amber-400/15 px-2.5 py-0.5 text-[11px] font-bold text-amber-200">
              {unlockedBadgesCount} / {badgeStatuses.length} Unlocked
            </span>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            {badgeStatuses.map(({ definition, progress, unlocked }) => {
              const pct = Math.min(
                100,
                Math.round((progress / definition.target) * 100)
              );
              return (
                <div
                  key={definition.id}
                  className={`flex flex-col justify-between rounded-2xl border p-3.5 transition ${
                    unlocked
                      ? 'border-amber-400/45 bg-gradient-to-b from-slate-800/90 to-slate-900 shadow-lg'
                      : 'border-slate-800/90 bg-slate-900/55 opacity-75'
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between">
                      <div
                        className={`flex h-10 w-10 items-center justify-center rounded-xl border ${
                          unlocked
                            ? `bg-gradient-to-br ${definition.accentClass} text-slate-950 shadow`
                            : 'border-slate-700 bg-slate-800 text-slate-500'
                        }`}
                      >
                        {unlocked ? (
                          <BadgeIcon icon={definition.icon} className="h-5 w-5" />
                        ) : (
                          <Lock className="h-4 w-4" />
                        )}
                      </div>
                      {unlocked && (
                        <span className="rounded-full bg-emerald-400/20 px-2 py-0.5 text-[9px] font-black uppercase text-emerald-300">
                          Earned
                        </span>
                      )}
                    </div>
                    <p className="mt-2.5 font-display text-sm font-bold text-white">
                      {definition.title}
                    </p>
                    <p className="mt-0.5 text-[11px] leading-snug text-slate-400">
                      {definition.description}
                    </p>
                  </div>

                  <div className="mt-3">
                    <div className="mb-1 flex justify-between text-[10px] font-bold text-slate-400">
                      <span>Progress</span>
                      <span className={unlocked ? 'text-amber-300' : ''}>
                        {progress}/{definition.target}
                      </span>
                    </div>
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
                      <div
                        className={`h-full rounded-full ${
                          unlocked
                            ? 'bg-gradient-to-r from-amber-400 to-emerald-400'
                            : 'bg-slate-600'
                        }`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
