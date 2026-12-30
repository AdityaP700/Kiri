'use client';
import { useEffect, useRef } from 'react';
import type { WorldEffects } from '../store';

/**
 * 1:1 Image-Pixel Canvas Engine for Kiri's Living Day/Night Winter World (1024x576).
 * Every coordinate in WORLD_CONFIG maps 1:1 to public/world/{day,night}.webp pixels:
 * - Animated extracted pixel sprites: gliding doves, breathing deer/fox, hopping bunny
 * - Living Bayer-dithered waving aurora curtains + shooting star (clipped strictly above mountains)
 * - Pre-baked Bayer 4x4 dithered warm glows (cabin window, street lamp, ground lantern)
 * - Rising pixel chimney smoke, grounded pixel snowfall, and twinkling starlight
 * - Timestamp reset on visibilitychange (zero burst on tab resume) & reduced-motion support
 */

export const WORLD_CONFIG = {
  width: 1024,
  height: 576,
  px: 4,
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
  glows: [
    { id: 'cabin', x: 194, y: 468, r: 44, rgb: [247, 201, 110] as const, dayAlpha: 0.42, nightAlpha: 0.84 },
    { id: 'lamp', x: 448, y: 410, r: 52, rgb: [255, 224, 150] as const, dayAlpha: 0.45, nightAlpha: 0.90 },
    { id: 'lantern', x: 810, y: 514, r: 32, rgb: [247, 201, 110] as const, dayAlpha: 0.56, nightAlpha: 0.0 },
  ],
  chimney: { x: 152, y: 398 },
  sprites: {
    doves: { src: '/world/doves.png', x: 70, y: 174 },
    deer: { src: '/world/deer.png', x: 763, y: 470 },
    foxDay: { src: '/world/fox-day.png', x: 820, y: 478 },
    bunny: { src: '/world/bunny.png', x: 877, y: 488 },
    foxNight: { src: '/world/fox-night.png', x: 814, y: 476 },
  },
  groundMinY: 486,
  groundMaxY: 556,
  flakeCount: 58,
  starCount: 36,
  confettiCount: 28,
} as const;

const BAYER4 = [
  0, 8, 2, 10,
  12, 4, 14, 6,
  3, 11, 1, 9,
  15, 7, 13, 5,
];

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
      const threshold = (BAYER4[((y / step) & 3) * 4 + ((x / step) & 3)] + 0.5) / 16;
      if (falloff > threshold) ctx.fillRect(x, y, step, step);
    }
  }
  return c;
}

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
  for (let i = ridge.length - 1; i >= 0; i--) ctx.lineTo(ridge[i][0], ridge[i][1]);
  ctx.closePath();
}

function ridgeYAt(x: number): number {
  const ridge = WORLD_CONFIG.mountainRidge;
  for (let i = 0; i < ridge.length - 1; i++) {
    const [x0, y0] = ridge[i];
    const [x1, y1] = ridge[i + 1];
    if (x >= x0 && x <= x1) return y0 + (y1 - y0) * ((x - x0) / Math.max(1, x1 - x0));
  }
  return 310;
}

function loadSprite(src: string): HTMLImageElement {
  const img = new Image();
  img.decoding = 'async';
  img.src = src;
  return img;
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

    // Load extracted 1:1 pixel sprites once
    const sp = {
      doves: loadSprite(WORLD_CONFIG.sprites.doves.src),
      deer: loadSprite(WORLD_CONFIG.sprites.deer.src),
      foxDay: loadSprite(WORLD_CONFIG.sprites.foxDay.src),
      bunny: loadSprite(WORLD_CONFIG.sprites.bunny.src),
      foxNight: loadSprite(WORLD_CONFIG.sprites.foxNight.src),
    };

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
      return { x, y, phase: rand() * Math.PI * 2, cross: rand() > 0.7 };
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

    const onVis = () => {
      if (document.visibilityState === 'visible') lastTs = 0;
    };
    document.addEventListener('visibilitychange', onVis);

    const drawSprite = (img: HTMLImageElement, x: number, y: number) => {
      if (img.complete && img.naturalWidth > 0) {
        ctx.drawImage(img, Math.round(x), Math.round(y));
      }
    };

    const drawFrame = (dt: number) => {
      const { effects: fx, mode: m } = stateRef.current;
      const isNight = m === 'night';
      elapsed = (elapsed + dt) % 8; // strict 8-second loop
      const tNorm = elapsed / 8;
      const loopAngle = tNorm * Math.PI * 2;

      ctx.clearRect(0, 0, W, H);
      ctx.imageSmoothingEnabled = false;

      // 1. Night: Living waving Bayer-dithered Aurora curtains + occasional Shooting Star (clipped above mountains!)
      if (isNight && !reduced) {
        ctx.save();
        buildSkyClipPath(ctx);
        ctx.clip();

        const colStep = px * 2;
        for (let x = 0; x < W; x += colStep) {
          const w1 = Math.sin(x * 0.011 + loopAngle) * 0.5 + 0.5;
          const w2 = Math.cos(x * 0.0075 - loopAngle * 2) * 0.5 + 0.5;
          const crestY = Math.floor((38 + w1 * 76 + w2 * 34) / px) * px;
          const height = Math.floor((56 + w1 * 84) / px) * px;
          const maxY = Math.min(crestY + height, ridgeYAt(x) - px);

          for (let y = crestY; y < maxY; y += px) {
            const p = (y - crestY) / Math.max(1, maxY - crestY);
            const intensity = Math.sin(p * Math.PI) * (0.45 + 0.55 * w1);
            const thr = (BAYER4[((y / px) & 3) * 4 + ((x / px) & 3)] + 0.5) / 16;
            if (intensity > thr * 0.95) {
              ctx.fillStyle = p < 0.45
                ? 'rgba(72, 238, 174, 0.16)'
                : 'rgba(116, 232, 214, 0.11)';
              ctx.fillRect(x, y, colStep, px);
            }
          }
        }

        // Subtle pixel shooting star once per 8s loop (between t=0.58 and t=0.72)
        if (tNorm > 0.58 && tNorm < 0.72) {
          const u = (tNorm - 0.58) / 0.14;
          const sx = Math.floor((680 + u * 210) / px) * px;
          const sy = Math.floor((28 + u * 72) / px) * px;
          const alpha = Math.sin(u * Math.PI);
          ctx.globalAlpha = alpha * 0.92;
          ctx.fillStyle = '#FFFDF0';
          ctx.fillRect(sx, sy, px, px);
          ctx.globalAlpha = alpha * 0.5;
          ctx.fillRect(sx - px * 2, sy - px, px * 2, px);
          ctx.globalAlpha = alpha * 0.25;
          ctx.fillRect(sx - px * 4, sy - px * 2, px * 2, px);
          ctx.globalAlpha = 1;
        }
        ctx.restore();
      }

      // 2. Twinkling pixel Starlight (clipped strictly above mountain ridge)
      if (fx.starlight) {
        ctx.save();
        buildSkyClipPath(ctx);
        ctx.clip();
        for (const s of stars) {
          const tw = reduced ? 0.85 : 0.32 + 0.68 * (0.5 + 0.5 * Math.sin(loopAngle + s.phase));
          ctx.globalAlpha = isNight ? tw : tw * 0.28;
          ctx.fillStyle = isNight ? '#FFF8E0' : '#E7AD62';
          ctx.fillRect(s.x, s.y, px, px);
          if (s.cross && tw > 0.7) {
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

      // 3. Animated pixel chimney smoke puffs (both Day & Night)
      if (!reduced) {
        for (let k = 0; k < 3; k++) {
          const u = (tNorm + k / 3) % 1;
          const sx = Math.floor((WORLD_CONFIG.chimney.x + u * 26 + Math.sin(u * Math.PI * 2) * 5) / px) * px;
          const sy = Math.floor((WORLD_CONFIG.chimney.y - u * 48) / px) * px;
          const sz = u > 0.5 ? px * 2 : px;
          ctx.globalAlpha = Math.sin(u * Math.PI) * (isNight ? 0.38 : 0.55);
          ctx.fillStyle = isNight ? '#CBDCE8' : '#FFF8EE';
          ctx.fillRect(sx, sy, sz, sz);
        }
        ctx.globalAlpha = 1;
      }

      // 4. Animated extracted sprites (Day: gliding doves + deer, fox, hopping bunny; Night: breathing fox)
      if (!isNight) {
        const doveDx = reduced ? 0 : Math.round(Math.sin(loopAngle) * 32 / 2) * 2;
        const doveDy = reduced ? 0 : Math.round(Math.sin(loopAngle * 3) * 5 / 2) * 2;
        drawSprite(sp.doves, WORLD_CONFIG.sprites.doves.x + doveDx, WORLD_CONFIG.sprites.doves.y + doveDy);

        const deerDy = reduced ? 0 : (Math.sin(loopAngle * 2) > 0.65 ? -2 : 0);
        drawSprite(sp.deer, WORLD_CONFIG.sprites.deer.x, WORLD_CONFIG.sprites.deer.y + deerDy);

        const foxDy = reduced ? 0 : (Math.sin(loopAngle * 2 + 2.1) > 0.65 ? -2 : 0);
        drawSprite(sp.foxDay, WORLD_CONFIG.sprites.foxDay.x, WORLD_CONFIG.sprites.foxDay.y + foxDy);

        // Cute periodic bunny hop twice per 8s loop
        const hopWave = Math.max(0, Math.sin(loopAngle * 2 + 0.8));
        const bunnyDy = reduced ? 0 : (hopWave > 0.82 ? -6 : hopWave > 0.62 ? -2 : 0);
        drawSprite(sp.bunny, WORLD_CONFIG.sprites.bunny.x, WORLD_CONFIG.sprites.bunny.y + bunnyDy);
      } else {
        const nightFoxDy = reduced ? 0 : (Math.sin(loopAngle * 2 + 1.2) > 0.65 ? -2 : 0);
        drawSprite(sp.foxNight, WORLD_CONFIG.sprites.foxNight.x, WORLD_CONFIG.sprites.foxNight.y + nightFoxDy);
      }

      // 5. Pre-baked Bayer-dithered warm glows (cabin window, street lamp, ground lantern)
      if (fx.lights) {
        const pulse = reduced ? 1 : 0.88 + 0.12 * Math.sin(loopAngle * 2);
        for (const g of glowSprites) {
          const baseAlpha = isNight ? g.nightAlpha : g.dayAlpha;
          if (baseAlpha <= 0) continue;
          ctx.globalAlpha = baseAlpha * pulse;
          ctx.drawImage(g.sprite, Math.round(g.x - g.sprite.width / 2), Math.round(g.y - g.sprite.height / 2));
        }
        ctx.globalAlpha = 1;
      }

      // 6. Pixel Snowfall (grounded at snow line)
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
          ctx.fillRect(Math.floor(f.x / px) * px, Math.floor(f.y / px) * px, f.size, f.size);
        }
      }

      // 7. Pixel Confetti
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

    // Re-draw once sprites finish loading if reduced motion is on
    const redrawStatic = () => { if (reduced) drawFrame(0); };
    Object.values(sp).forEach(img => { img.onload = redrawStatic; });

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
