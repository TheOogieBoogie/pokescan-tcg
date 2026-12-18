import type { RarityTier } from '../types/tcg';

function vibrate(pattern: number | number[], enabled: boolean): void {
  if (!enabled) return;
  if (typeof navigator === 'undefined' || typeof navigator.vibrate !== 'function') {
    return;
  }
  try {
    navigator.vibrate(pattern);
  } catch {
    // Ignore vibration errors on restricted devices
  }
}

export function vibrateScanLock(enabled: boolean): void {
  vibrate([25], enabled);
}

export function vibratePackRip(enabled: boolean): void {
  vibrate([18, 30, 45], enabled);
}

export function vibrateCardFlip(enabled: boolean): void {
  vibrate([12], enabled);
}

export function vibrateHit(tier: RarityTier, enabled: boolean): void {
  if (tier === 'secret_rare') {
    vibrate([50, 30, 50, 30, 100, 40, 120], enabled);
  } else if (tier === 'ultra_rare') {
    vibrate([40, 30, 50, 30, 80], enabled);
  } else if (tier === 'double_rare') {
    vibrate([40, 40, 60], enabled);
  } else if (tier === 'rare_holo') {
    vibrate([30, 40, 30], enabled);
  }
}

export function vibrateGodPack(enabled: boolean): void {
  vibrate([60, 35, 60, 35, 90, 40, 140], enabled);
}

export function vibrateSuccess(enabled: boolean): void {
  vibrate([20, 35, 35], enabled);
}
