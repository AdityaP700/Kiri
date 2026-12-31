'use client';

export type DeviceTier = 'high' | 'mid' | 'low';

interface NavigatorPerf extends Navigator {
  deviceMemory?: number;
  connection?: { saveData?: boolean; effectiveType?: string };
}

/**
 * Classifies the current device dynamically from hardware signals (RAM, CPU cores,
 * Save-Data, reduced motion) rather than assuming every phone is slow.
 * High-spec phones & desktops get full 60fps + glass blur; mid/low devices scale gracefully.
 */
export function detectDeviceTier(): DeviceTier {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') return 'high';
  const nav = navigator as NavigatorPerf;

  if (nav.connection?.saveData) return 'low';
  if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return 'low';

  const mem = typeof nav.deviceMemory === 'number' ? nav.deviceMemory : null; // GB (Chromium/Android)
  const cores = typeof nav.hardwareConcurrency === 'number' ? nav.hardwareConcurrency : 4;
  const coarse = window.matchMedia?.('(pointer: coarse)').matches ?? false;

  if (mem !== null) {
    if (mem <= 3 || cores <= 4) return 'low';
    if (mem <= 6 && coarse) return 'mid';
    return 'high';
  }

  // Safari / iOS (no deviceMemory API): use CPU core count + viewport
  if (cores <= 2) return 'low';
  if (cores <= 4 && coarse) return 'mid';
  return 'high';
}

export function applyPerfTier(tier: DeviceTier): void {
  if (typeof document !== 'undefined') {
    document.documentElement.dataset.perf = tier;
  }
}

export const TIER_BUDGET: Readonly<Record<DeviceTier, { minFrameMs: number; flakeRatio: number }>> = {
  high: { minFrameMs: 0, flakeRatio: 1 },     // Full 60 fps + full particles + glass blur
  mid: { minFrameMs: 28, flakeRatio: 0.65 },  // Smooth ~36 fps + balanced particles
  low: { minFrameMs: 42, flakeRatio: 0.40 },  // Crisp 24 fps + light particles + no GPU blur
};
