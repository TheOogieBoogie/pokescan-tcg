import type { RarityTier } from '../types/tcg';

let audioCtx: AudioContext | null = null;

function getContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  try {
    if (!audioCtx) {
      const Ctx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Ctx) return null;
      audioCtx = new Ctx();
    }
    if (audioCtx.state === 'suspended') {
      void audioCtx.resume();
    }
    return audioCtx;
  } catch {
    return null;
  }
}

export function unlockAudio(): void {
  getContext();
}

function playTone(
  ctx: AudioContext,
  freq: number,
  startTime: number,
  duration: number,
  type: OscillatorType = 'triangle',
  volume = 0.14
): void {
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, startTime);

  gain.gain.setValueAtTime(0.0001, startTime);
  gain.gain.exponentialRampToValueAtTime(volume, startTime + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

  osc.connect(gain);
  gain.connect(ctx.destination);

  osc.start(startTime);
  osc.stop(startTime + duration + 0.02);
}

export function playRipSound(muted: boolean): void {
  if (muted) return;
  const ctx = getContext();
  if (!ctx) return;

  try {
    const duration = 0.28;
    const bufferSize = Math.floor(ctx.sampleRate * duration);
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      const env = Math.sin((i / bufferSize) * Math.PI);
      data[i] = (Math.random() * 2 - 1) * env * 0.45;
    }

    const noise = ctx.createBufferSource();
    noise.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(900, ctx.currentTime);
    filter.frequency.exponentialRampToValueAtTime(3400, ctx.currentTime + duration);
    filter.Q.value = 1.6;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.28, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    noise.start();

    // Bright sparkle pop at the end of the rip
    playTone(ctx, 880, ctx.currentTime + 0.18, 0.2, 'sine', 0.12);
    playTone(ctx, 1318.5, ctx.currentTime + 0.23, 0.26, 'triangle', 0.11);
  } catch {
    // Ignore Web Audio errors
  }
}

export function playCardFlipSound(muted: boolean): void {
  if (muted) return;
  const ctx = getContext();
  if (!ctx) return;
  try {
    const now = ctx.currentTime;
    playTone(ctx, 420, now, 0.08, 'sine', 0.08);
    playTone(ctx, 640, now + 0.04, 0.1, 'triangle', 0.07);
  } catch {
    // Ignore
  }
}

export function playHitChime(tier: RarityTier, muted: boolean): void {
  if (muted) return;
  const ctx = getContext();
  if (!ctx) return;

  try {
    const now = ctx.currentTime;
    if (tier === 'secret_rare') {
      // Epic golden fanfare arpeggio
      const notes = [523.25, 659.25, 783.99, 1046.5, 1318.5, 1567.98, 2093.0];
      notes.forEach((freq, i) => {
        playTone(ctx, freq, now + i * 0.065, 0.45, 'triangle', 0.13);
        playTone(ctx, freq * 1.5, now + i * 0.065 + 0.02, 0.3, 'sine', 0.05);
      });
    } else if (tier === 'ultra_rare') {
      // Shimmering major-9th chime
      const notes = [523.25, 659.25, 783.99, 987.77, 1174.66, 1567.98];
      notes.forEach((freq, i) => {
        playTone(ctx, freq, now + i * 0.07, 0.38, 'triangle', 0.12);
      });
    } else if (tier === 'double_rare') {
      // Energetic 4-note triad pop
      const notes = [523.25, 659.25, 783.99, 1046.5];
      notes.forEach((freq, i) => {
        playTone(ctx, freq, now + i * 0.075, 0.32, 'triangle', 0.12);
      });
    } else if (tier === 'rare_holo') {
      // Sparkly 3-note holo chime
      const notes = [587.33, 739.99, 1174.66];
      notes.forEach((freq, i) => {
        playTone(ctx, freq, now + i * 0.08, 0.28, 'sine', 0.11);
      });
    }
  } catch {
    // Ignore
  }
}

export function playDuplicateSound(muted: boolean): void {
  if (muted) return;
  const ctx = getContext();
  if (!ctx) return;
  try {
    const now = ctx.currentTime;
    playTone(ctx, 330, now, 0.13, 'sine', 0.11);
    playTone(ctx, 261.63, now + 0.12, 0.18, 'sine', 0.1);
  } catch {
    // Ignore
  }
}

export function playSuccessSound(muted: boolean): void {
  if (muted) return;
  const ctx = getContext();
  if (!ctx) return;
  try {
    const now = ctx.currentTime;
    playTone(ctx, 523.25, now, 0.14, 'triangle', 0.1);
    playTone(ctx, 783.99, now + 0.08, 0.2, 'triangle', 0.11);
  } catch {
    // Ignore
  }
}

export function playGodPackFanfare(muted: boolean): void {
  if (muted) return;
  const ctx = getContext();
  if (!ctx) return;
  try {
    const now = ctx.currentTime;
    const notes = [523.25, 659.25, 783.99, 1046.5, 1318.5, 1567.98, 2093.0, 2637.02];
    notes.forEach((freq, i) => {
      playTone(ctx, freq, now + i * 0.055, 0.55, 'triangle', 0.13);
      playTone(ctx, freq * 1.25, now + i * 0.055 + 0.02, 0.35, 'sine', 0.06);
    });
  } catch {
    // Ignore
  }
}

export function playFusionSound(muted: boolean): void {
  if (muted) return;
  const ctx = getContext();
  if (!ctx) return;
  try {
    const now = ctx.currentTime;
    const notes = [392.0, 493.88, 587.33, 783.99, 987.77, 1174.66];
    notes.forEach((freq, i) => {
      playTone(ctx, freq, now + i * 0.06, 0.28, 'sine', 0.11);
    });
  } catch {
    // Ignore
  }
}

export function playBadgeChime(muted: boolean): void {
  if (muted) return;
  const ctx = getContext();
  if (!ctx) return;
  try {
    const now = ctx.currentTime;
    playTone(ctx, 659.25, now, 0.14, 'triangle', 0.11);
    playTone(ctx, 880.0, now + 0.08, 0.16, 'triangle', 0.11);
    playTone(ctx, 1318.5, now + 0.16, 0.28, 'sine', 0.12);
  } catch {
    // Ignore
  }
}

export function playQuizCorrect(muted: boolean): void {
  if (muted) return;
  const ctx = getContext();
  if (!ctx) return;
  try {
    const now = ctx.currentTime;
    playTone(ctx, 587.33, now, 0.12, 'triangle', 0.11);
    playTone(ctx, 880.0, now + 0.08, 0.22, 'triangle', 0.12);
  } catch {
    // Ignore
  }
}

export function playQuizWrong(muted: boolean): void {
  if (muted) return;
  const ctx = getContext();
  if (!ctx) return;
  try {
    const now = ctx.currentTime;
    playTone(ctx, 293.66, now, 0.14, 'sine', 0.1);
    playTone(ctx, 220.0, now + 0.11, 0.2, 'sine', 0.09);
  } catch {
    // Ignore
  }
}
