import { useCallback, useEffect, useRef, useState } from 'react';
import confetti from 'canvas-confetti';
import { AnimatePresence, motion } from 'framer-motion';
import { BookOpen, ChevronRight, Scissors, Sparkles, X } from 'lucide-react';
import { PACK_THEMES } from '../data/packThemes';
import type { BoosterPack, PokemonCard } from '../types/tcg';
import { isHitTier, RARITY_META } from '../utils/rarity';
import {
  playCardFlipSound,
  playHitChime,
  playRipSound,
  playSuccessSound,
  unlockAudio,
} from '../utils/sound';
import { BoosterPackArt } from './BoosterPackArt';
import { CardTile } from './CardTile';

type Stage = 'sealed' | 'ripping' | 'revealing' | 'summary';

interface PackRipModalProps {
  pack: BoosterPack | null;
  muted: boolean;
  onCommitPack: (pack: BoosterPack) => Set<string>;
  onSendToBinder: () => void;
  onClose: () => void;
}

function triggerHitConfetti(tier: PokemonCard['rarityTier']) {
  if (tier === 'secret_rare') {
    const colors = ['#fde047', '#f59e0b', '#ffffff', '#ec4899', '#38bdf8'];
    confetti({ particleCount: 95, spread: 80, origin: { y: 0.55 }, colors });
    window.setTimeout(() => {
      confetti({ particleCount: 55, angle: 60, spread: 60, origin: { x: 0.05, y: 0.65 }, colors });
      confetti({ particleCount: 55, angle: 120, spread: 60, origin: { x: 0.95, y: 0.65 }, colors });
    }, 220);
  } else if (tier === 'ultra_rare') {
    confetti({
      particleCount: 75,
      spread: 75,
      origin: { y: 0.56 },
      colors: ['#ec4899', '#a855f7', '#38bdf8', '#fde047'],
    });
  } else if (tier === 'double_rare') {
    confetti({
      particleCount: 50,
      spread: 62,
      origin: { y: 0.58 },
      colors: ['#818cf8', '#c084fc', '#fde047', '#ffffff'],
    });
  } else if (tier === 'rare_holo') {
    confetti({
      particleCount: 30,
      spread: 52,
      origin: { y: 0.6 },
      colors: ['#38bdf8', '#818cf8', '#fde047'],
    });
  }
}

export function PackRipModal({
  pack,
  muted,
  onCommitPack,
  onSendToBinder,
  onClose,
}: PackRipModalProps) {
  const [stage, setStage] = useState<Stage>('sealed');
  const [ripProgress, setRipProgress] = useState(0);
  const [cardIndex, setCardIndex] = useState(0);
  const [slot5Flipped, setSlot5Flipped] = useState(false);
  const [newCardIds, setNewCardIds] = useState<Set<string>>(new Set());

  const trackRef = useRef<HTMLDivElement | null>(null);
  const draggingRef = useRef(false);
  const committedPackIdRef = useRef<string | null>(null);
  const celebratedRef = useRef<Set<number>>(new Set());

  // Reset modal state whenever a different pack opens
  useEffect(() => {
    if (!pack) return;
    setStage('sealed');
    setRipProgress(0);
    setCardIndex(0);
    setSlot5Flipped(false);
    setNewCardIds(new Set());
    committedPackIdRef.current = null;
    celebratedRef.current = new Set();
  }, [pack?.id]);

  const executeRip = useCallback(() => {
    if (!pack || stage !== 'sealed') return;
    unlockAudio();
    playRipSound(muted);
    setRipProgress(1);
    setStage('ripping');

    // Commit immediately on rip so pulled cards are safely saved even if browser refreshes
    if (committedPackIdRef.current !== pack.id) {
      committedPackIdRef.current = pack.id;
      const newlyDiscovered = onCommitPack(pack);
      setNewCardIds(newlyDiscovered);
    }

    window.setTimeout(() => {
      setStage('revealing');
      setCardIndex(0);
      setSlot5Flipped(false);
    }, 680);
  }, [pack, stage, muted, onCommitPack]);

  // Trigger hit celebration when a hit card becomes visible
  useEffect(() => {
    if (!pack || stage !== 'revealing') return;
    const isSlot5 = cardIndex === pack.cards.length - 1;
    if (isSlot5 && !slot5Flipped) return;
    if (celebratedRef.current.has(cardIndex)) return;

    const currentCard = pack.cards[cardIndex];
    if (!currentCard) return;

    celebratedRef.current.add(cardIndex);
    if (isHitTier(currentCard.rarityTier)) {
      playHitChime(currentCard.rarityTier, muted);
      triggerHitConfetti(currentCard.rarityTier);
    } else {
      playCardFlipSound(muted);
    }
  }, [pack, stage, cardIndex, slot5Flipped, muted]);

  const handleTearPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (stage !== 'sealed') return;
    unlockAudio();
    draggingRef.current = true;
    e.currentTarget.setPointerCapture(e.pointerId);
    updateRipFromClientX(e.clientX);
  };

  const updateRipFromClientX = (clientX: number) => {
    const track = trackRef.current;
    if (!track) return;
    const rect = track.getBoundingClientRect();
    const ratio = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
    setRipProgress(ratio);
    if (ratio >= 0.72) {
      draggingRef.current = false;
      executeRip();
    }
  };

  const handleTearPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!draggingRef.current || stage !== 'sealed') return;
    updateRipFromClientX(e.clientX);
  };

  const handleTearPointerUp = () => {
    if (!draggingRef.current) return;
    draggingRef.current = false;
    if (ripProgress < 0.72) {
      setRipProgress(0);
    }
  };

  const advanceCard = () => {
    if (!pack) return;
    unlockAudio();
    const isSlot5 = cardIndex === pack.cards.length - 1;

    if (isSlot5 && !slot5Flipped) {
      setSlot5Flipped(true);
      return;
    }

    if (cardIndex < pack.cards.length - 1) {
      setCardIndex((prev) => prev + 1);
    } else {
      playSuccessSound(muted);
      setStage('summary');
    }
  };

  if (!pack) return null;

  const theme = PACK_THEMES[pack.theme];
  const currentCard = pack.cards[cardIndex];
  const isSlot5 = cardIndex === pack.cards.length - 1;
  const currentMeta = currentCard ? RARITY_META[currentCard.rarityTier] : null;
  const isCurrentVisibleHit =
    Boolean(currentCard && currentMeta?.isHit) && (!isSlot5 || slot5Flipped);

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-50 flex flex-col items-center justify-between overflow-y-auto bg-slate-950/96 px-4 pb-8 pt-[max(1.25rem,env(safe-area-inset-top))] backdrop-blur-xl"
    >
      {/* Ambient radial theme glow */}
      <div
        className="pointer-events-none fixed inset-0 opacity-35 transition-all duration-700"
        style={{
          background: isCurrentVisibleHit && currentMeta
            ? `radial-gradient(circle at 50% 42%, ${currentMeta.glowColor}, transparent 68%)`
            : `radial-gradient(circle at 50% 42%, ${theme.borderGlow}, transparent 65%)`,
        }}
      />

      {/* Top Bar */}
      <div className="relative z-10 flex w-full max-w-md items-center justify-between">
        <div className="flex items-center gap-2">
          <span
            className={`rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${theme.badgeClass}`}
          >
            {theme.name}
          </span>
          <span className="font-mono text-[11px] text-slate-500">#{pack.barcode}</span>
        </div>

        {/* Allow closing cleanly when sealed (keeps pack waiting!) or on summary */}
        {(stage === 'sealed' || stage === 'summary') && (
          <button
            type="button"
            onClick={onClose}
            aria-label="Close pack screen"
            className="rounded-full border border-slate-700/80 bg-slate-900/80 p-2 text-slate-300 transition hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        )}
      </div>

      {/* Main Stage */}
      <div className="relative z-10 my-auto flex w-full max-w-md flex-col items-center justify-center py-4">
        <AnimatePresence mode="wait">
          {/* STAGE 1 & 1.5: SEALED PACK + RIPPING */}
          {(stage === 'sealed' || stage === 'ripping') && (
            <motion.div
              key="sealed-stage"
              initial={{ scale: 0.85, y: 24, opacity: 0 }}
              animate={{ scale: 1, y: 0, opacity: 1 }}
              exit={{ scale: 1.12, opacity: 0 }}
              transition={{ type: 'spring', stiffness: 280, damping: 24 }}
              className="flex w-full flex-col items-center"
            >
              <div className="mb-5 text-center">
                <h2 className="font-display text-2xl font-bold text-white">
                  {stage === 'ripping' ? 'Ripping Open!' : 'Swipe Across to Rip!'}
                </h2>
                <p className="mt-1 text-xs text-slate-300">
                  Slide your finger across the glowing tear line
                </p>
              </div>

              {/* Pack Container with Interactive Tear Strip */}
              <div className="relative flex w-full max-w-[270px] flex-col items-center">
                {/* Flying Top Tear Strip when ripping */}
                <motion.div
                  animate={
                    stage === 'ripping'
                      ? { y: -90, x: 70, rotate: 24, opacity: 0 }
                      : { y: 0, x: 0, rotate: 0, opacity: 1 }
                  }
                  transition={{ duration: 0.55, ease: 'easeOut' }}
                  className="relative w-full"
                >
                  <BoosterPackArt themeId={pack.theme} />

                  {/* Glowing Dotted Tear-Line Track */}
                  <div
                    ref={trackRef}
                    onPointerDown={handleTearPointerDown}
                    onPointerMove={handleTearPointerMove}
                    onPointerUp={handleTearPointerUp}
                    onPointerCancel={handleTearPointerUp}
                    style={{ touchAction: 'none' }}
                    className="absolute left-0 right-0 top-[26px] z-20 flex h-12 cursor-grab items-center px-1 active:cursor-grabbing"
                  >
                    {/* Glowing base dotted line */}
                    <div className="relative h-1.5 w-full overflow-hidden rounded-full bg-slate-950/60">
                      <div
                        className="absolute inset-0"
                        style={{
                          backgroundImage:
                            'repeating-linear-gradient(90deg, #fef08a 0px, #fef08a 8px, transparent 8px, transparent 15px)',
                        }}
                      />
                      {/* Sliced glowing fill */}
                      <div
                        className="absolute inset-y-0 left-0 bg-gradient-to-r from-amber-300 via-white to-yellow-200 shadow-[0_0_16px_#fde047]"
                        style={{ width: `${Math.round(ripProgress * 100)}%` }}
                      />
                    </div>

                    {/* Draggable Scissors / Sparkle Pull Handle */}
                    <motion.div
                      animate={
                        ripProgress === 0 && stage === 'sealed'
                          ? { x: [0, 10, 0] }
                          : { x: 0 }
                      }
                      transition={{
                        repeat: ripProgress === 0 ? Infinity : 0,
                        duration: 1.5,
                        ease: 'easeInOut',
                      }}
                      style={{
                        left: `calc(${Math.min(88, Math.max(2, ripProgress * 88))}% )`,
                      }}
                      className="pointer-events-none absolute flex h-10 w-10 items-center justify-center rounded-full border-2 border-white bg-gradient-to-br from-amber-300 to-orange-500 text-slate-950 shadow-[0_0_20px_rgba(250,204,21,0.9)]"
                    >
                      <Scissors className="h-5 w-5" />
                    </motion.div>
                  </div>
                </motion.div>

                {/* Flash burst when ripped */}
                {stage === 'ripping' && (
                  <motion.div
                    initial={{ scale: 0.4, opacity: 0.95 }}
                    animate={{ scale: 2.6, opacity: 0 }}
                    transition={{ duration: 0.6 }}
                    className="pointer-events-none absolute top-8 h-32 w-32 rounded-full bg-amber-200 blur-2xl"
                  />
                )}
              </div>

              {/* Simple Tap Fallback */}
              {stage === 'sealed' && (
                <button
                  type="button"
                  onClick={executeRip}
                  className="mt-6 flex items-center gap-2 rounded-full border border-amber-300/40 bg-amber-400/15 px-5 py-2.5 text-xs font-bold text-amber-200 transition active:scale-95 hover:bg-amber-400/25"
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  or tap here to rip open
                </button>
              )}
            </motion.div>
          )}

          {/* STAGE 2: CARD-BY-CARD REVEAL */}
          {stage === 'revealing' && currentCard && currentMeta && (
            <motion.div
              key="reveal-stage"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="flex w-full flex-col items-center"
            >
              {/* Slot Progress Pills */}
              <div className="mb-3 flex items-center gap-2">
                {pack.cards.map((c, idx) => (
                  <div
                    key={c.id}
                    className={`h-2 rounded-full transition-all duration-300 ${
                      idx < cardIndex
                        ? 'w-5 bg-slate-500'
                        : idx === cardIndex
                          ? idx === 4
                            ? 'w-10 bg-gradient-to-r from-amber-400 via-pink-400 to-sky-400 shadow-[0_0_12px_rgba(250,204,21,0.8)]'
                            : 'w-8 bg-amber-400'
                          : 'w-4 bg-slate-800'
                    }`}
                  />
                ))}
              </div>

              {/* Rarity / Slot Label */}
              <div className="mb-3 h-8 flex items-center justify-center">
                {isSlot5 && !slot5Flipped ? (
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-400/60 bg-amber-400/20 px-4 py-1 text-xs font-extrabold tracking-wider text-amber-200 animate-pulse">
                    <Sparkles className="h-3.5 w-3.5" />
                    CARD 5 OF 5 — HIT SLOT!
                  </span>
                ) : isCurrentVisibleHit ? (
                  <motion.span
                    initial={{ scale: 0.6, opacity: 0 }}
                    animate={{ scale: 1, opacity: 1 }}
                    transition={{ type: 'spring', stiffness: 400, damping: 18 }}
                    className={`inline-flex items-center gap-1.5 rounded-full border px-4 py-1 text-xs font-black tracking-wider shadow-lg ${currentMeta.badgeClass}`}
                  >
                    <Sparkles className="h-3.5 w-3.5" />
                    {currentMeta.celebrationTitle}
                  </motion.span>
                ) : (
                  <span className="text-xs font-bold uppercase tracking-wider text-slate-400">
                    Card {cardIndex + 1} of {pack.cards.length} · {currentCard.rarity}
                  </span>
                )}
              </div>

              {/* Tactile Card Stack */}
              <div className="relative flex w-full max-w-[275px] items-center justify-center">
                {/* Underlying stack shadow cards */}
                {cardIndex < pack.cards.length - 1 && (
                  <div className="pointer-events-none absolute inset-0 translate-y-2.5 scale-[0.94] rounded-[9%] border border-white/10 bg-slate-800/80 shadow-xl" />
                )}

                <AnimatePresence mode="wait">
                  {isSlot5 && !slot5Flipped ? (
                    /* Mysterious Face-Down Pokéball Card Back for Slot 5 Suspense */
                    <motion.button
                      key="slot5-back"
                      type="button"
                      onClick={advanceCard}
                      initial={{ scale: 0.88, rotateY: -25, opacity: 0 }}
                      animate={{ scale: 1, rotateY: 0, opacity: 1 }}
                      exit={{ rotateY: 90, scale: 1.06, opacity: 0 }}
                      transition={{ duration: 0.28 }}
                      className="relative aspect-[2.5/3.5] w-full overflow-hidden rounded-[9%] border-2 border-amber-300/80 bg-gradient-to-br from-indigo-950 via-blue-900 to-slate-950 p-4 shadow-[0_0_45px_rgba(250,204,21,0.45)]"
                    >
                      <div className="holo-gold pointer-events-none absolute inset-0 opacity-40" />
                      <div className="relative flex h-full w-full flex-col items-center justify-center rounded-[7%] border-2 border-amber-300/40 bg-slate-950/40">
                        <motion.div
                          animate={{ scale: [1, 1.08, 1], rotate: [0, 4, -4, 0] }}
                          transition={{ repeat: Infinity, duration: 2.2 }}
                          className="mb-4"
                        >
                          <svg viewBox="0 0 120 120" className="h-24 w-24 drop-shadow-[0_0_24px_rgba(250,204,21,0.7)]">
                            <circle cx="60" cy="60" r="54" fill="#0f172a" />
                            <path d="M12 60 A48 48 0 0 1 108 60 Z" fill="#ef4444" />
                            <path d="M12 60 A48 48 0 0 0 108 60 Z" fill="#f8fafc" />
                            <rect x="10" y="54" width="100" height="12" fill="#0f172a" />
                            <circle cx="60" cy="60" r="19" fill="#0f172a" />
                            <circle cx="60" cy="60" r="12" fill="#ffffff" />
                            <circle cx="60" cy="60" r="6" fill="#fde047" />
                          </svg>
                        </motion.div>
                        <p className="font-display text-lg font-bold text-amber-200">
                          Final Card!
                        </p>
                        <p className="mt-1 text-xs font-semibold text-sky-200/85">
                          Tap to Flip & Reveal
                        </p>
                      </div>
                    </motion.button>
                  ) : (
                    /* Revealed Face-Up Card (tap or swipe left/right to advance) */
                    <motion.div
                      key={`${currentCard.id}-${cardIndex}`}
                      drag="x"
                      dragConstraints={{ left: 0, right: 0 }}
                      dragElastic={0.45}
                      onDragEnd={(_e, info) => {
                        if (Math.abs(info.offset.x) > 75 || Math.abs(info.velocity.x) > 450) {
                          advanceCard();
                        }
                      }}
                      onClick={advanceCard}
                      initial={{
                        scale: isSlot5 ? 0.78 : 0.92,
                        rotateY: isSlot5 ? -90 : -16,
                        opacity: 0,
                      }}
                      animate={{ scale: 1, rotateY: 0, opacity: 1 }}
                      exit={{ x: -240, rotate: -14, opacity: 0 }}
                      transition={{ type: 'spring', stiffness: 320, damping: 24 }}
                      style={{ touchAction: 'pan-y' }}
                      className="w-full cursor-pointer"
                    >
                      <CardTile
                        card={currentCard}
                        size="lg"
                        isNew={newCardIds.has(currentCard.id)}
                        showHolo
                        className={
                          isCurrentVisibleHit
                            ? 'ring-2 ring-amber-300/80 shadow-[0_0_42px_rgba(250,204,21,0.45)]'
                            : ''
                        }
                      />
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>

              {/* Card Name & Action Hint */}
              <div className="mt-4 text-center">
                {!(isSlot5 && !slot5Flipped) && (
                  <>
                    <h3 className="font-display text-xl font-bold text-white">
                      {currentCard.name}
                    </h3>
                    <p className="text-xs text-slate-400">
                      {currentCard.set.name} · #{currentCard.number}
                    </p>
                  </>
                )}

                <button
                  type="button"
                  onClick={advanceCard}
                  className="mt-4 inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-slate-800/80 px-5 py-2.5 text-xs font-bold text-slate-100 transition active:scale-95 hover:bg-slate-700"
                >
                  {isSlot5 && !slot5Flipped
                    ? 'Reveal Final Card'
                    : cardIndex < pack.cards.length - 1
                      ? 'Tap or Swipe for Next Card'
                      : 'View Pack Summary'}
                  <ChevronRight className="h-4 w-4 text-amber-400" />
                </button>
              </div>
            </motion.div>
          )}

          {/* STAGE 3: PACK SUMMARY */}
          {stage === 'summary' && (
            <motion.div
              key="summary-stage"
              initial={{ opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              className="flex w-full flex-col items-center"
            >
              <div className="mb-4 text-center">
                <span className="inline-flex items-center gap-1 rounded-full border border-amber-400/40 bg-amber-400/15 px-3 py-0.5 text-xs font-bold text-amber-300">
                  <Sparkles className="h-3.5 w-3.5" />
                  Pack Opened!
                </span>
                <h2 className="mt-1.5 font-display text-2xl font-bold text-white">
                  Your 5 Pulls
                </h2>
              </div>

              {/* 5 cards side-by-side (3 top + 2 centered bottom on mobile, 5 in a row on wider screens) */}
              <div className="grid w-full grid-cols-6 gap-2.5 sm:grid-cols-5">
                {pack.cards.map((card, idx) => {
                  const spanClass =
                    idx < 3
                      ? 'col-span-2 sm:col-span-1'
                      : idx === 3
                        ? 'col-span-2 col-start-2 sm:col-span-1 sm:col-start-auto'
                        : 'col-span-2 sm:col-span-1';
                  return (
                    <motion.div
                      key={`${card.id}-${idx}`}
                      initial={{ scale: 0.8, opacity: 0, y: 12 }}
                      animate={{ scale: 1, opacity: 1, y: 0 }}
                      transition={{ delay: idx * 0.06 }}
                      className={`flex flex-col items-center ${spanClass}`}
                    >
                      <CardTile
                        card={card}
                        size="sm"
                        isNew={newCardIds.has(card.id)}
                        showHolo
                        className={idx === 4 ? 'ring-2 ring-amber-300/75' : ''}
                      />
                      <p className="mt-1 w-full truncate text-center text-[10px] font-bold text-slate-200">
                        {card.name}
                      </p>
                    </motion.div>
                  );
                })}
              </div>

              <div className="mt-6 flex w-full flex-col gap-2.5">
                <button
                  type="button"
                  onClick={onSendToBinder}
                  className="flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-amber-400 via-yellow-400 to-orange-400 py-3.5 font-display text-base font-bold text-slate-950 shadow-xl shadow-amber-500/25 transition active:scale-[0.98]"
                >
                  <BookOpen className="h-5 w-5" />
                  Send to Binder
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  className="w-full rounded-2xl border border-slate-700 bg-slate-900/90 py-3 text-xs font-bold text-slate-300 transition active:scale-[0.98] hover:text-white"
                >
                  Scan Another Item
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Bottom spacer for visual centering */}
      <div className="h-2" />
    </motion.div>
  );
}
