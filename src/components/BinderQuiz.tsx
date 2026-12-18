import { useCallback, useMemo, useState } from 'react';
import confetti from 'canvas-confetti';
import { motion } from 'framer-motion';
import {
  Brain,
  CheckCircle2,
  Flame,
  Gift,
  HelpCircle,
  ScanBarcode,
  Sparkles,
  Swords,
  XCircle,
} from 'lucide-react';
import type { OwnedCard, PokemonCard } from '../types/tcg';
import { vibrateCardFlip, vibrateSuccess } from '../utils/haptics';
import { playQuizCorrect, playQuizWrong, unlockAudio } from '../utils/sound';

type QuizMode = 'silhouette' | 'hp';

interface SilhouetteQuestion {
  mode: 'silhouette';
  target: PokemonCard;
  choices: string[];
}

interface HpQuestion {
  mode: 'hp';
  left: PokemonCard;
  right: PokemonCard;
  leftHp: number;
  rightHp: number;
  winner: 'left' | 'right';
}

type QuizQuestion = SilhouetteQuestion | HpQuestion;

interface BinderQuizProps {
  ownedList: OwnedCard[];
  bestStreak: number;
  quizBonusAvailable: boolean;
  muted: boolean;
  hapticsEnabled: boolean;
  onRecordAnswer: (correct: boolean, streak: number) => void;
  onClaimQuizBonus: () => void;
  onGoToScanner: () => void;
}

const BONUS_STREAK_TARGET = 5;

function shuffle<T>(items: T[]): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function buildQuestion(
  cards: PokemonCard[],
  preferredMode: QuizMode,
  lastTargetId?: string
): QuizQuestion | null {
  if (cards.length < 4) return null;

  const uniqueByName: PokemonCard[] = [];
  const seenNames = new Set<string>();
  for (const c of shuffle(cards)) {
    const key = c.name.toLowerCase();
    if (!seenNames.has(key)) {
      seenNames.add(key);
      uniqueByName.push(c);
    }
  }

  if (preferredMode === 'hp') {
    const withHp = cards
      .map((card) => ({ card, hp: Number.parseInt(card.hp || '', 10) }))
      .filter((item) => Number.isFinite(item.hp) && item.hp > 0);

    if (withHp.length >= 2) {
      const shuffledHp = shuffle(withHp);
      const first = shuffledHp[0];
      const second = shuffledHp.find(
        (c) => c.hp !== first.hp && c.card.id !== first.card.id
      );
      if (second) {
        return {
          mode: 'hp',
          left: first.card,
          right: second.card,
          leftHp: first.hp,
          rightHp: second.hp,
          winner: first.hp > second.hp ? 'left' : 'right',
        };
      }
    }
  }

  // Default / fallback: "Who's That Pokémon?" Silhouette mode
  const pool = uniqueByName.length >= 4 ? uniqueByName : shuffle(cards);
  const candidates = pool.filter((c) => c.id !== lastTargetId);
  const target = (candidates.length > 0 ? candidates : pool)[0];
  const distractors = shuffle(
    pool.filter((c) => c.name.toLowerCase() !== target.name.toLowerCase())
  )
    .slice(0, 3)
    .map((c) => c.name);

  const choices = shuffle([target.name, ...distractors]);
  return {
    mode: 'silhouette',
    target,
    choices,
  };
}

export function BinderQuiz({
  ownedList,
  bestStreak,
  quizBonusAvailable,
  muted,
  hapticsEnabled,
  onRecordAnswer,
  onClaimQuizBonus,
  onGoToScanner,
}: BinderQuizProps) {
  const cards = useMemo(() => ownedList.map((o) => o.card), [ownedList]);

  const [mode, setMode] = useState<QuizMode>('silhouette');
  const [question, setQuestion] = useState<QuizQuestion | null>(() =>
    buildQuestion(cards, 'silhouette')
  );
  const [answered, setAnswered] = useState<{
    selected: string;
    isCorrect: boolean;
  } | null>(null);
  const [streak, setStreak] = useState(0);

  const nextQuestion = useCallback(
    (nextMode: QuizMode = mode) => {
      const lastId =
        question?.mode === 'silhouette' ? question.target.id : question?.left.id;
      const q = buildQuestion(cards, nextMode, lastId);
      setQuestion(q);
      setAnswered(null);
    },
    [cards, mode, question]
  );

  const switchMode = (nextMode: QuizMode) => {
    setMode(nextMode);
    nextQuestion(nextMode);
  };

  if (cards.length < 4) {
    return (
      <div className="rounded-3xl border border-slate-800 bg-slate-900/75 p-6 text-center">
        <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-sky-500/15 text-sky-300">
          <Brain className="h-7 w-7" />
        </div>
        <h3 className="font-display text-lg font-bold text-white">
          Binder Quiz Unlocks at 4 Cards!
        </h3>
        <p className="mt-1.5 text-xs text-slate-400">
          Scan just 1 barcode to open your first 5-card pack, then come back to play &ldquo;Who&apos;s That Pokémon?&rdquo; using your own cards!
        </p>
        <button
          type="button"
          onClick={onGoToScanner}
          className="mt-4 inline-flex items-center gap-1.5 rounded-2xl bg-gradient-to-r from-amber-400 to-orange-400 px-5 py-2.5 font-display text-sm font-bold text-slate-950 shadow-lg"
        >
          <ScanBarcode className="h-4 w-4" />
          Go Scan a Barcode
        </button>
      </div>
    );
  }

  const activeQuestion = question ?? buildQuestion(cards, mode);
  if (!activeQuestion) return null;

  const handleAnswer = (selected: string, isCorrect: boolean) => {
    if (answered) return;
    unlockAudio();
    setAnswered({ selected, isCorrect });

    if (isCorrect) {
      const nextStreak = streak + 1;
      setStreak(nextStreak);
      playQuizCorrect(muted);
      vibrateSuccess(hapticsEnabled);
      onRecordAnswer(true, nextStreak);
      confetti({
        particleCount: nextStreak >= BONUS_STREAK_TARGET ? 65 : 28,
        spread: 55,
        origin: { y: 0.6 },
        colors: ['#fde047', '#38bdf8', '#34d399', '#f472b6'],
      });
    } else {
      setStreak(0);
      playQuizWrong(muted);
      vibrateCardFlip(hapticsEnabled);
      onRecordAnswer(false, 0);
    }
  };

  const canClaimStreakPack = streak >= BONUS_STREAK_TARGET && quizBonusAvailable;

  return (
    <div className="space-y-3.5">
      {/* Mode Switcher & Streak Pill */}
      <div className="flex items-center justify-between gap-2">
        <div className="grid grid-cols-2 gap-1 rounded-2xl border border-slate-800 bg-slate-900/80 p-1">
          <button
            type="button"
            onClick={() => switchMode('silhouette')}
            className={`flex items-center gap-1 rounded-xl px-3 py-1.5 text-xs font-bold transition ${
              mode === 'silhouette'
                ? 'bg-sky-500/25 text-sky-200 ring-1 ring-sky-400/40'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <HelpCircle className="h-3.5 w-3.5" />
            Who&apos;s That?
          </button>
          <button
            type="button"
            onClick={() => switchMode('hp')}
            className={`flex items-center gap-1 rounded-xl px-3 py-1.5 text-xs font-bold transition ${
              mode === 'hp'
                ? 'bg-rose-500/25 text-rose-200 ring-1 ring-rose-400/40'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Swords className="h-3.5 w-3.5" />
            Higher HP?
          </button>
        </div>

        <div className="flex items-center gap-2 text-xs font-bold">
          <span className="inline-flex items-center gap-1 rounded-full border border-amber-400/35 bg-amber-400/15 px-2.5 py-1 text-amber-200">
            <Flame className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
            {streak}
          </span>
          <span className="text-[11px] text-slate-400">Best {bestStreak}</span>
        </div>
      </div>

      {/* 5-Streak Daily Bonus Pack Banner */}
      {canClaimStreakPack ? (
        <motion.button
          type="button"
          initial={{ scale: 0.96, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          onClick={() => {
            unlockAudio();
            onClaimQuizBonus();
          }}
          className="flex w-full items-center justify-between gap-2 rounded-2xl border border-amber-400/60 bg-gradient-to-r from-amber-500/25 via-yellow-500/20 to-emerald-500/20 px-4 py-3 text-left shadow-lg"
        >
          <div>
            <p className="font-display text-sm font-bold text-amber-200">
              🎉 5-in-a-Row Quiz Streak!
            </p>
            <p className="text-[11px] text-slate-200">
              Tap to claim today&apos;s Bonus Mystery Pack!
            </p>
          </div>
          <span className="inline-flex shrink-0 items-center gap-1 rounded-xl bg-amber-400 px-3 py-2 text-xs font-black text-slate-950">
            <Gift className="h-3.5 w-3.5" />
            Claim
          </span>
        </motion.button>
      ) : (
        quizBonusAvailable && (
          <div className="flex items-center justify-between rounded-2xl border border-slate-800 bg-slate-900/60 px-3.5 py-2 text-[11px] text-slate-400">
            <span>Get {BONUS_STREAK_TARGET} right in a row for a daily Bonus Pack</span>
            <span className="font-bold text-amber-300">
              {Math.min(streak, BONUS_STREAK_TARGET)}/{BONUS_STREAK_TARGET}
            </span>
          </div>
        )
      )}

      {/* Question Card */}
      <div className="rounded-3xl border border-slate-800 bg-slate-900/80 p-4 shadow-xl">
        {activeQuestion.mode === 'silhouette' ? (
          <div className="flex flex-col items-center">
            <h3 className="font-display text-lg font-bold text-white">
              Who&apos;s That Pokémon?
            </h3>
            <p className="text-[11px] text-slate-400">
              Guess this card from your Binder!
            </p>

            {/* Mystery Card Art frame: crops cleanly to the Pokémon illustration window (hides name bar & bottom text) */}
            {answered ? (
              <div className="my-4 flex h-60 w-52 items-center justify-center rounded-2xl border border-emerald-400/30 bg-gradient-to-br from-sky-500/20 via-indigo-900/60 to-amber-500/20 p-2.5 shadow-inner">
                <motion.img
                  key={`reveal-${activeQuestion.target.id}`}
                  initial={{ scale: 0.86, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  src={
                    activeQuestion.target.images.large ||
                    activeQuestion.target.images.small
                  }
                  alt={activeQuestion.target.name}
                  className="h-full w-auto rounded-xl object-contain shadow-xl"
                />
              </div>
            ) : (
              <div className="relative my-4 aspect-[16/10] w-full max-w-[260px] overflow-hidden rounded-2xl border border-sky-400/40 bg-slate-950 shadow-xl ring-1 ring-white/10">
                <img
                  src={
                    activeQuestion.target.images.large ||
                    activeQuestion.target.images.small
                  }
                  alt="Mystery Pokémon card artwork"
                  draggable={false}
                  style={{ width: '118%', left: '-9%', top: '-38.5%' }}
                  className="pointer-events-none absolute max-w-none select-none"
                />
                {/* Subtle edge vignettes */}
                <div className="pointer-events-none absolute inset-x-0 top-0 h-2.5 bg-gradient-to-b from-slate-950/75 to-transparent" />
                <div className="pointer-events-none absolute inset-x-0 bottom-0 h-3 bg-gradient-to-t from-slate-950/80 to-transparent" />
                <span className="pointer-events-none absolute bottom-2 right-2 rounded-full border border-white/15 bg-slate-950/80 px-2 py-0.5 text-[10px] font-extrabold tracking-wide text-sky-200 backdrop-blur-sm">
                  Mystery Art
                </span>
              </div>
            )}

            {/* 4 Name Choices */}
            <div className="grid w-full grid-cols-2 gap-2">
              {activeQuestion.choices.map((name) => {
                const isTarget = name === activeQuestion.target.name;
                const isSelected = answered?.selected === name;
                let styleClass =
                  'border-slate-700 bg-slate-950/80 text-slate-100 hover:border-sky-400/60';
                if (answered) {
                  if (isTarget) {
                    styleClass =
                      'border-emerald-400 bg-emerald-500/25 text-emerald-100';
                  } else if (isSelected && !isTarget) {
                    styleClass = 'border-rose-400 bg-rose-500/25 text-rose-200';
                  } else {
                    styleClass = 'border-slate-800 bg-slate-950/40 text-slate-500';
                  }
                }

                return (
                  <button
                    key={name}
                    type="button"
                    disabled={Boolean(answered)}
                    onClick={() => handleAnswer(name, isTarget)}
                    className={`rounded-2xl border px-3 py-3 text-xs font-extrabold transition active:scale-95 ${styleClass}`}
                  >
                    {name}
                  </button>
                );
              })}
            </div>
          </div>
        ) : (
          <div className="flex flex-col items-center">
            <h3 className="font-display text-lg font-bold text-white">
              Which Card Has Higher HP?
            </h3>
            <p className="text-[11px] text-slate-400">
              Tap the stronger Pokémon from your Binder!
            </p>

            <div className="my-4 grid w-full grid-cols-2 gap-3">
              {(['left', 'right'] as const).map((side) => {
                const card =
                  side === 'left' ? activeQuestion.left : activeQuestion.right;
                const hp =
                  side === 'left' ? activeQuestion.leftHp : activeQuestion.rightHp;
                const isWinner = activeQuestion.winner === side;
                const isSelected = answered?.selected === side;

                return (
                  <button
                    key={card.id}
                    type="button"
                    disabled={Boolean(answered)}
                    onClick={() => handleAnswer(side, isWinner)}
                    className={`group relative flex flex-col items-center rounded-2xl border p-2 transition active:scale-95 ${
                      answered
                        ? isWinner
                          ? 'border-emerald-400 bg-emerald-500/20'
                          : isSelected
                            ? 'border-rose-400 bg-rose-500/20'
                            : 'border-slate-800 bg-slate-950/40 opacity-65'
                        : 'border-slate-700 bg-slate-950/70 hover:border-amber-400/60'
                    }`}
                  >
                    <div className="relative aspect-[2.5/3.5] w-full overflow-hidden rounded-xl bg-slate-900">
                      <img
                        src={card.images.small}
                        alt={card.name}
                        draggable={false}
                        className="h-full w-full object-cover"
                      />
                      {/* Mask the top-right HP corner until answered */}
                      {!answered && (
                        <div className="absolute right-0 top-0 flex h-[15%] w-[46%] items-center justify-center rounded-bl-xl bg-slate-950/95 text-[11px] font-black text-amber-300 ring-1 ring-amber-400/40">
                          HP ???
                        </div>
                      )}
                    </div>
                    <p className="mt-2 truncate text-xs font-bold text-white">
                      {card.name}
                    </p>
                    {answered && (
                      <span
                        className={`mt-1 rounded-full px-2.5 py-0.5 text-[11px] font-black ${
                          isWinner
                            ? 'bg-emerald-400 text-slate-950'
                            : 'bg-slate-800 text-slate-300'
                        }`}
                      >
                        HP {hp}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Answer Feedback & Next Button */}
        {answered && (
          <motion.div
            initial={{ y: 8, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            className="mt-4 flex items-center justify-between gap-2 rounded-2xl border border-slate-800 bg-slate-950/80 px-3.5 py-2.5"
          >
            <div className="flex items-center gap-2">
              {answered.isCorrect ? (
                <CheckCircle2 className="h-5 w-5 text-emerald-400" />
              ) : (
                <XCircle className="h-5 w-5 text-rose-400" />
              )}
              <span className="text-xs font-bold text-white">
                {answered.isCorrect
                  ? 'Awesome job!'
                  : activeQuestion.mode === 'silhouette'
                    ? `It was ${activeQuestion.target.name}!`
                    : `${activeQuestion.winner === 'left' ? activeQuestion.left.name : activeQuestion.right.name} had higher HP!`}
              </span>
            </div>
            <button
              type="button"
              onClick={() => nextQuestion()}
              className="inline-flex shrink-0 items-center gap-1 rounded-xl bg-amber-400 px-3.5 py-2 text-xs font-extrabold text-slate-950 transition active:scale-95"
            >
              <Sparkles className="h-3.5 w-3.5" />
              Next
            </button>
          </motion.div>
        )}
      </div>
    </div>
  );
}
