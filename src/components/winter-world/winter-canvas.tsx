'use client';
import { useEffect, useRef } from 'react';
import type { WorldEffects } from '../store';

/**
 * 1:1 Image-Pixel Canvas Effects Engine for Kiri's Winter Panorama (1024x576).
 * Every coordinate in CONFIG is a direct pixel in public/world/{day,night}.webp.
 * - Pre-baked Bayer 4x4 dithered glow sprites (never blurry radial gradients)
 * - Aurora & starlight clipped strictly above the mountain ridge polygon
 * - Crisp pixel snowfall grounded at the snow line
 * - Timestamp reset on visibilitychange (zero snow burst on tab resume)
 * - Respects prefers-reduced-motion & pauses when off-screen
 */

export const WORLD_CONFIG = {
  width: 1024,
  height: 576,
  /** Pixel-art cell step matching the 1024x576 artwork grid. */
  px: 4,
  /** Mountain ridge polyline (x, y) in direct 1024x576 image pixels. */
  mountainRidge: [
    [0, 326],
    [116, 290],
    [286, 256],
    [416, 306],
    [522, 326],
    [666, 294],
    [812, 316],
    [930, 286],
    [1024, 316],
  ] as readonly (readonly [number, number])[],
  /** Direct image-pixel anchor coordinates for pre-baked dithered glows. */
  glows: [
    { id: 'cabin', x: 194, y: 468, r: 44, rgb: [247, 201, 110] as const, dayAlpha: 0.42, nightAlpha: 0.82 },
    { id: 'lamp', x: 448, y: 410, r: 52, rgb: [255, 224, 150] as const, dayAlpha: 0.45, nightAlpha: 0.90 },
    { id: 'lantern', x: 810, y: 514, r: 32, rgb: [247, 201, 110] as const, dayAlpha: 0.55, nightAlpha: 0.18 },
  ],
  groundMinY: 486,
  groundMaxY: 556,
  flakeCount: 58,
  starCount: 34,
  confettiCount: 28,
} as const;

const BAYER4 = [
  0, 8, 2, 10,
  12, 4, 14, 6,
  3, 11, 1, 9,
  15, 7, 13, 5,
];

/** Pre-bakes a crisp Bayer-dithered pixel glow sprite (no radial gradient blur). */
function bakeDitheredGlow(radius: number, rgb: readonly [number, number, number], step: number): HTMLCanvasElement {
  const size = Math.ceil((radius * 2) / step) * step;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (!ctx) return c;
  ctx.fillStyle = `rgb(${rgb[0]},${rgb[1]},${rgb[2]})`;
  const cx = size / 2;
  const cy = size / 2;
  for (let y = 0; y < size; y += step) {
    for (let x = 0; x < size; x += step) {
      const dist = Math.hypot(x + step * 0.5 - cx, y + step * 0.5 - cy);
      if (dist >= radius) continue;
      const falloff = (1 - dist / radius) ** 1.85;
      const gx = (x / step) & 3;
      const gy = (y / step) & 3;
      const threshold = (BAYER4[gy * 4 + gx] + 0.5) / 16;
      if (falloff > threshold) {
        ctx.fillRect(x, y, step, step);
      }
    }
  }
  return c;
}

/** Deterministic PRNG so layout is reproducible across renders. */
function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

interface Flake { x: number; y: number; vy: number; vx: number; size: number; groundY: number; phase: number }
interface Star { x: number; y: number; phase: number; cross: boolean }
interface Confetto { x: number; y: number; vy: number; vx: number; color: string; phase: number }

const CONFETTI_PALETTE = ['#B94735', '#E7AD62', '#496A54', '#D9CBE1', '#FFF8EE'];

function buildSkyClipPath(ctx: CanvasRenderingContext2D) {
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(WORLD_CONFIG.width, 0);
  const ridge = WORLD_CONFIG.mountainRidge;
  for (let i = ridge.length - 1; i >= 0; i--) {
    ctx.lineTo(ridge[i][0], ridge[i][1]);
  }
  ctx.closePath();
}

function ridgeYAt(x: number): number {
  const ridge = WORLD_CONFIG.mountainRidge;
  for (let i = 0; i < ridge.length - 1; i++) {
    const [x0, y0] = ridge[i];
    const [x1, y1] = ridge[i + 1];
    if (x >= x0 && x <= x1) {
      const t = (x - x0) / Math.max(1, x1 - x0);
      return y0 + (y1 - y0) * t;
    }
  }
  return 310;
}

export function WinterCanvas({
  effects,
  mode,
  paused,
}: {
  effects: WorldEffects;
  mode: 'day' | 'night';
  paused: boolean;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const stateRef = useRef({ effects, mode, paused });

  useEffect(() => {
    stateRef.current = { effects, mode, paused };
  }, [effects, mode, paused]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const { width: W, height: H, px } = WORLD_CONFIG;
    const rand = mulberry32(20270101);

    // Pre-bake dithered pixel glow sprites once
    const glowSprites = WORLD_CONFIG.glows.map(g => ({
      ...g,
      sprite: bakeDitheredGlow(g.r, g.rgb, px),
    }));

    const flakes: Flake[] = Array.from({ length: WORLD_CONFIG.flakeCount }, () => {
      const big = rand() > 0.65;
      return {
        x: rand() * W,
        y: rand() * WORLD_CONFIG.groundMaxY,
        vy: big ? 22 + rand() * 14 : 13 + rand() * 10,
        vx: 4 + rand() * 6,
        size: big ? px : Math.max(2, px / 2),
        groundY: WORLD_CONFIG.groundMinY + rand() * (WORLD_CONFIG.groundMaxY - WORLD_CONFIG.groundMinY),
        phase: rand() * Math.PI * 2,
      };
    });

    const stars: Star[] = Array.from({ length: WORLD_CONFIG.starCount }, () => {
      const x = Math.floor((rand() * (W - 24) + 12) / px) * px;
      const maxY = Math.max(40, ridgeYAt(x) - 24);
      const y = Math.floor((rand() * (maxY - 16) + 12) / px) * px;
      return { x, y, phase: rand() * Math.PI * 2, cross: rand() > 0.72 };
    });

    const confetti: Confetto[] = Array.from({ length: WORLD_CONFIG.confettiCount }, (_, i) => ({
      x: 240 + rand() * 540,
      y: rand() * WORLD_CONFIG.groundMinY,
      vy: 28 + rand() * 18,
      vx: (rand() - 0.5) * 16,
      color: CONFETTI_PALETTE[i % CONFETTI_PALETTE.length],
      phase: rand() * Math.PI * 2,
    }));

    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let raf = 0;
    let lastTs = 0;
    let elapsed = 0;

    // Reset timestamp on tab return so snow/confetti never bursts after backgrounding
    const onVis = () => {
      if (document.visibilityState === 'visible') lastTs = 0;
    };
    document.addEventListener('visibilitychange', onVis);

    const drawFrame = (dt: number) => {
      const { effects: fx, mode: m } = stateRef.current;
      const isNight = m === 'night';
      elapsed = (elapsed + dt) % 8; // 8-second loop contract
      const loopAngle = (elapsed / 8) * Math.PI * 2;

      ctx.clearRect(0, 0, W, H);
      ctx.imageSmoothingEnabled = false;

      // 1. Clipped Sky Aurora shimmer (Night only, strictly above mountain ridge)
      if (isNight && !reduced) {
        ctx.save();
        buildSkyClipPath(ctx);
        ctx.clip();
        const colStep = px * 4;
        for (let x = 0; x < W; x += colStep) {
          const wave = Math.sin(x * 0.012 + loopAngle) * 0.5 + 0.5;
          const wave2 = Math.cos(x * 0.007 - loopAngle) * 0.5 + 0.5;
          const bandH = Math.floor((36 + wave * 48) / px) * px;
          const baseY = Math.floor((56 + wave2 * 64) / px) * px;
          ctx.fillStyle = wave > 0.5 ? 'rgba(92, 236, 178, 0.08)' : 'rgba(130, 228, 200, 0.05)';
          ctx.fillRect(x, baseY, colStep - px, bandH);
        }
        ctx.restore();
      }

      // 2. Twinkling pixel Starlight (clipped strictly above mountain ridge)
      if (fx.starlight) {
        ctx.save();
        buildSkyClipPath(ctx);
        ctx.clip();
        for (const s of stars) {
          const tw = reduced ? 0.85 : 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(loopAngle + s.phase));
          ctx.globalAlpha = isNight ? tw : tw * 0.32;
          ctx.fillStyle = isNight ? '#FFF8E0' : '#E7AD62';
          ctx.fillRect(s.x, s.y, px, px);
          if (s.cross && tw > 0.72) {
            ctx.globalAlpha *= 0.55;
            ctx.fillRect(s.x - px, s.y, px, px);
            ctx.fillRect(s.x + px, s.y, px, px);
            ctx.fillRect(s.x, s.y - px, px, px);
            ctx.fillRect(s.x, s.y + px, px, px);
          }
        }
        ctx.globalAlpha = 1;
        ctx.restore();
      }

      // 3. Pre-baked Bayer-dithered pixel glows (cabin window, street lamp, ground lantern)
      if (fx.lights) {
        const pulse = reduced ? 1 : 0.9 + 0.1 * Math.sin(loopAngle);
        for (const g of glowSprites) {
          const baseAlpha = isNight ? g.nightAlpha : g.dayAlpha;
          ctx.globalAlpha = baseAlpha * pulse;
          ctx.drawImage(
            g.sprite,
            Math.round(g.x - g.sprite.width / 2),
            Math.round(g.y - g.sprite.height / 2),
          );
        }
        ctx.globalAlpha = 1;
      }

      // 4. Pixel Snowfall (snapped to pixel grid, lands on ground line)
      if (fx.snowfall && !reduced) {
        ctx.fillStyle = isNight ? 'rgba(235, 245, 255, 0.88)' : 'rgba(255, 253, 248, 0.92)';
        for (const f of flakes) {
          f.y += f.vy * dt;
          f.x += (f.vx + Math.sin(loopAngle + f.phase) * 5) * dt;
          if (f.y > f.groundY) {
            f.y = -px;
            f.x = ((f.x % W) + W) % W;
          }
          if (f.x > W) f.x -= W;
          if (f.x < 0) f.x += W;
          const sx = Math.floor(f.x / px) * px;
          const sy = Math.floor(f.y / px) * px;
          ctx.fillRect(sx, sy, f.size, f.size);
        }
      }

      // 5. Pixel Confetti (when enabled)
      if (fx.confetti && !reduced) {
        for (const c of confetti) {
          c.y += c.vy * dt;
          c.x += (c.vx + Math.sin(loopAngle * 2 + c.phase) * 10) * dt;
          if (c.y > WORLD_CONFIG.groundMinY) {
            c.y = -px * 2;
            c.x = 240 + ((c.x - 240 + 540) % 540);
          }
          ctx.fillStyle = c.color;
          ctx.fillRect(Math.floor(c.x / px) * px, Math.floor(c.y / px) * px, px, px);
        }
      }
    };

    // Draw one initial crisp frame immediately (covers reduced-motion & first paint)
    drawFrame(0);
    if (reduced) {
      return () => document.removeEventListener('visibilitychange', onVis);
    }

    const tick = (now: number) => {
      raf = requestAnimationFrame(tick);
      if (stateRef.current.paused || document.visibilityState === 'hidden') {
        lastTs = 0;
        return;
      }
      if (!lastTs) {
        lastTs = now;
        return;
      }
      const dt = Math.min(0.05, (now - lastTs) / 1000);
      lastTs = now;
      drawFrame(dt);
    };
    raf = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(raf);
      document.removeEventListener('visibilitychange', onVis);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      width={WORLD_CONFIG.width}
      height={WORLD_CONFIG.height}
      className="sb-world-canvas"
      aria-hidden="true"
    />
  );
}
