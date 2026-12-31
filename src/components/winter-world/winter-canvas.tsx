'use client';
import { useEffect, useRef } from 'react';
import { applyPerfTier, detectDeviceTier, TIER_BUDGET, type DeviceTier } from '../device-tier';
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
    { id: 'cabin', x: 194, y: 468, r: 40, rgb: [247, 201, 110] as const, dayAlpha: 0.24, nightAlpha: 0.52 },
    { id: 'lamp', x: 448, y: 410, r: 46, rgb: [255, 224, 150] as const, dayAlpha: 0.26, nightAlpha: 0.56 },
    { id: 'lantern', x: 810, y: 514, r: 28, rgb: [247, 201, 110] as const, dayAlpha: 0.34, nightAlpha: 0.0 },
  ],
  chimney: { x: 152, y: 398 },
  sprites: {
    deer: { src: '/world/deer.png', x: 752, y: 470 },
    foxDay: { src: '/world/fox-day.png', x: 820, y: 478 },
    bunny: { src: '/world/bunny.png', x: 882, y: 488 },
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

/**
 * 3-frame pixel-art dove / bird sprites (12x9 logical grid, rendered at 2px per pixel).
 * Legend: '.' transparent, 'O' outline, 'W' bright body/wing, 'S' soft wing shadow, 'B' beak.
 */
const DOVE_FRAMES: readonly (readonly string[])[] = [
  // Frame 0: Wings UP
  [
    '..OO...OO...',
    '.OWWO.OWWO..',
    '.OWWSOOWWO..',
    '..OOWSWWO...',
    '.OOWWWWWO...',
    'OWWWWWWWOB..',
    '.OOWWWSSO...',
    '...OOOO.....',
    '............',
  ],
  // Frame 1: Wings MID / GLIDE
  [
    '............',
    '............',
    '..OOOO......',
    '.OWWWWO.....',
    'OWWWWWWWOO..',
    '.OOSWWWWWWB.',
    '..OOWWWWOO..',
    '....OOOO....',
    '............',
  ],
  // Frame 2: Wings DOWN
  [
    '............',
    '............',
    '...OOOO.....',
    '..OWWWWO....',
    '.OWWWWWWOB..',
    'OOWWSWWWOO..',
    '..OOWSWO....',
    '..OWSOOWO...',
    '...OO..OO...',
  ],
];

const TINY_BIRD_FRAMES: readonly (readonly string[])[] = [
  // Up
  [
    '.O...O.',
    'OWO.OWO',
    '.OWWWO.',
    '..OOO..',
  ],
  // Glide
  [
    '.......',
    'OO...OO',
    '.OOOOO.',
    '..OOO..',
  ],
  // Down
  [
    '.......',
    '..OOO..',
    '.OWWWO.',
    'OO...OO',
  ],
];

function bakeBirdFrames(
  frames: readonly (readonly string[])[],
  scale: number,
  palette: Record<string, string>,
): HTMLCanvasElement[] {
  return frames.map(rows => {
    const h = rows.length;
    const w = rows[0].length;
    const c = document.createElement('canvas');
    c.width = w * scale;
    c.height = h * scale;
    const g = c.getContext('2d');
    if (!g) return c;
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const ch = rows[y][x];
        const col = palette[ch];
        if (!col) continue;
        g.fillStyle = col;
        g.fillRect(x * scale, y * scale, scale, scale);
      }
    }
    return c;
  });
}

interface BirdSpec {
  baseX: number;
  baseY: number;
  speedLoops: number; // full sky crossings per 8s loop (1 = crosses full width once)
  flapCycles: number; // wingbeats per 8s loop
  phase: number;
  tiny: boolean;
}

const DAY_BIRDS: readonly BirdSpec[] = [
  { baseX: 90, baseY: 214, speedLoops: 1, flapCycles: 12, phase: 0.0, tiny: false },
  { baseX: 148, baseY: 204, speedLoops: 1, flapCycles: 14, phase: 1.4, tiny: false },
  { baseX: 140, baseY: 232, speedLoops: 1, flapCycles: 11, phase: 2.7, tiny: false },
  { baseX: 48, baseY: 222, speedLoops: 1, flapCycles: 15, phase: 0.8, tiny: true },
  { baseX: 206, baseY: 218, speedLoops: 1, flapCycles: 13, phase: 3.9, tiny: true },
  // Second staggered pair across the right sky so birds are always visibly crossing
  { baseX: 640, baseY: 210, speedLoops: 1, flapCycles: 12, phase: 4.5, tiny: false },
  { baseX: 696, baseY: 228, speedLoops: 1, flapCycles: 14, phase: 2.1, tiny: true },
];

const NIGHT_BIRDS: readonly BirdSpec[] = [
  { baseX: 240, baseY: 88, speedLoops: 1, flapCycles: 10, phase: 0.6, tiny: true },
  { baseX: 760, baseY: 116, speedLoops: 1, flapCycles: 11, phase: 3.2, tiny: true },
];

/**
 * Draws an extracted animal sprite with grounded pixel shadow, horizontal flip,
 * and pixel-snapped leg-stride + tail-wag articulation when walking/idling.
 */
function drawArticulatedAnimal(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  x: number,
  y: number,
  opts: {
    flipX?: boolean;
    walking?: boolean;
    stridePhase?: number;
    legSplitY?: number;
    tailSplitX?: number;
    tailWag?: number;
    hopOffset?: number;
    shadowColor: string;
  },
) {
  if (!img.complete || img.naturalWidth === 0) return;
  const w = img.naturalWidth;
  const h = img.naturalHeight;
  const rx = Math.round(x / 2) * 2;
  const hop = Math.round((opts.hopOffset ?? 0) / 2) * 2;
  const ry = Math.round(y / 2) * 2;

  // Grounded pixel shadow (shrinks slightly during bunny hop)
  const shScale = Math.max(0.55, 1 - Math.abs(hop) / 28);
  const shW = Math.round((w * 0.68 * shScale) / 2) * 2;
  const shX = rx + Math.round((w - shW) / 2 / 2) * 2;
  ctx.fillStyle = opts.shadowColor;
  ctx.fillRect(shX, ry + h - 4, shW, 4);

  ctx.save();
  if (opts.flipX) {
    ctx.translate(rx + w, ry + hop);
    ctx.scale(-1, 1);
  } else {
    ctx.translate(rx, ry + hop);
  }

  const legY = opts.legSplitY;
  if (opts.walking && legY && legY < h) {
    // 4-step pixel walk cycle: body bobs 2px on push-off, front & rear legs alternate stride
    const phase = opts.stridePhase ?? 0;
    const s = Math.sin(phase);
    const stepFrontX = s > 0.35 ? 2 : s < -0.35 ? -2 : 0;
    const stepFrontY = s > 0.35 ? -2 : 0;
    const stepBackX = -stepFrontX;
    const stepBackY = s < -0.35 ? -2 : 0;
    const bodyBob = Math.abs(s) > 0.55 ? -2 : 0;
    const midX = Math.floor(w * 0.5);

    // Upper body (with gentle trot bounce)
    ctx.drawImage(img, 0, 0, w, legY, 0, bodyBob, w, legY);
    // Left half of legs
    ctx.drawImage(img, 0, legY, midX, h - legY, stepFrontX, legY + stepFrontY, midX, h - legY);
    // Right half of legs
    ctx.drawImage(img, midX, legY, w - midX, h - legY, midX + stepBackX, legY + stepBackY, w - midX, h - legY);
  } else if (!opts.walking && opts.tailSplitX && opts.tailWag) {
    // Idle tail wag (fox)
    const tx = opts.tailSplitX;
    const tw = Math.round(opts.tailWag / 2) * 2;
    ctx.drawImage(img, 0, 0, tx, h, 0, 0, tx, h);
    ctx.drawImage(img, tx, 0, w - tx, h, tx, tw, w - tx, h);
  } else {
    ctx.drawImage(img, 0, 0);
  }
  ctx.restore();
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

    // Load extracted 1:1 pixel animal sprites once
    const sp = {
      deer: loadSprite(WORLD_CONFIG.sprites.deer.src),
      foxDay: loadSprite(WORLD_CONFIG.sprites.foxDay.src),
      bunny: loadSprite(WORLD_CONFIG.sprites.bunny.src),
      foxNight: loadSprite(WORLD_CONFIG.sprites.foxNight.src),
    };

    // Pre-bake 3-frame flapping pixel-art bird sprites (2px grid matching Day/Night artwork)
    const dayDoveFrames = bakeBirdFrames(DOVE_FRAMES, 2, {
      O: '#544B4E',
      W: '#FFFFFF',
      S: '#D4DAE6',
      B: '#C78A52',
    });
    const dayTinyFrames = bakeBirdFrames(TINY_BIRD_FRAMES, 2, {
      O: '#9E9CA8',
      W: '#C8C6D0',
    });
    const nightBirdFrames = bakeBirdFrames(TINY_BIRD_FRAMES, 2, {
      O: '#142632',
      W: '#3D6B68',
    });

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

    const drawFlappingBirds = (
      birds: readonly BirdSpec[],
      mainFrames: HTMLCanvasElement[],
      tinyFrames: HTMLCanvasElement[],
      tNorm: number,
      loopAngle: number,
    ) => {
      const span = W + 140; // -70 to W+70 so birds enter and exit smoothly offscreen
      ctx.save();
      buildSkyClipPath(ctx);
      ctx.clip();
      for (const b of birds) {
        const x = reduced
          ? b.baseX
          : (((b.baseX + tNorm * span * b.speedLoops) % span) + span) % span - 70;
        const flapArg = loopAngle * b.flapCycles + b.phase;
        const flapVal = Math.sin(flapArg);
        // 3-state wingbeat: UP (>0.35), MID/GLIDE (-0.35..0.35), DOWN (<-0.35)
        const frameIdx = reduced ? 0 : (flapVal > 0.35 ? 0 : flapVal < -0.35 ? 2 : 1);
        const bobY = reduced ? 0 : Math.round((Math.sin(loopAngle * 2 + b.phase) * 7 - flapVal * 2.5) / 2) * 2;
        const y = Math.min(b.baseY + bobY, ridgeYAt(Math.max(0, Math.min(W, x))) - 26);
        const frames = b.tiny ? tinyFrames : mainFrames;
        ctx.drawImage(frames[frameIdx], Math.round(x / 2) * 2, Math.round(y / 2) * 2);
      }
      ctx.restore();
    };

    let tier: DeviceTier = detectDeviceTier();
    applyPerfTier(tier);
    let minFrameMs = TIER_BUDGET[tier].minFrameMs;
    let activeFlakeCount = Math.max(16, Math.round(flakes.length * TIER_BUDGET[tier].flakeRatio));
    let slowFrames = 0;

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
                ? 'rgba(72, 238, 174, 0.10)'
                : 'rgba(116, 232, 214, 0.07)';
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

      // 4. Individual flapping birds crossing the sky + patrolling/hopping articulated animals
      if (!isNight) {
        // Flapping doves crossing the entire sky from left to right
        drawFlappingBirds(DAY_BIRDS, dayDoveFrames, dayTinyFrames, tNorm, loopAngle);

        const dayShadow = 'rgba(128, 152, 186, 0.30)';

        // Deer (faces right natively): walks gently left of lantern (736 -> 760), nods, turns & walks back
        let deerX: number = WORLD_CONFIG.sprites.deer.x;
        let deerFlip = false;
        let deerWalk = false;
        let deerStride = 0;
        let deerY: number = WORLD_CONFIG.sprites.deer.y;
        if (!reduced) {
          if (tNorm >= 0.08 && tNorm < 0.38) {
            const u = (tNorm - 0.08) / 0.30;
            deerX = 736 + u * 24;
            deerWalk = true;
            deerStride = u * Math.PI * 6;
          } else if (tNorm >= 0.38 && tNorm < 0.56) {
            deerX = 760;
            deerY += Math.sin((tNorm - 0.38) / 0.18 * Math.PI) > 0.5 ? 2 : 0; // gentle nod
          } else if (tNorm >= 0.56 && tNorm < 0.86) {
            const u = (tNorm - 0.56) / 0.30;
            deerX = 760 - u * 24;
            deerFlip = true;
            deerWalk = true;
            deerStride = u * Math.PI * 6;
          } else {
            deerX = 736;
          }
        }
        drawArticulatedAnimal(ctx, sp.deer, deerX, deerY, {
          flipX: deerFlip,
          walking: deerWalk,
          stridePhase: deerStride,
          legSplitY: 36,
          shadowColor: dayShadow,
        });

        // Day Fox (faces left natively): trots cleanly right of lantern (856 -> 820), wags tail, trots back
        let foxX: number = WORLD_CONFIG.sprites.foxDay.x;
        let foxFlip = false;
        let foxWalk = false;
        let foxStride = 0;
        let foxWag = 0;
        if (!reduced) {
          if (tNorm < 0.36) {
            const u = tNorm / 0.36;
            foxX = 856 - u * 36;
            foxWalk = true;
            foxStride = u * Math.PI * 8;
          } else if (tNorm < 0.52) {
            foxX = 820;
            foxWag = Math.sin(loopAngle * 6) * 2;
          } else if (tNorm < 0.88) {
            const u = (tNorm - 0.52) / 0.36;
            foxX = 820 + u * 36;
            foxFlip = true;
            foxWalk = true;
            foxStride = u * Math.PI * 8;
          } else {
            foxX = 856;
            foxWag = Math.sin(loopAngle * 6) * 2;
          }
        }
        drawArticulatedAnimal(ctx, sp.foxDay, foxX, WORLD_CONFIG.sprites.foxDay.y, {
          flipX: foxFlip,
          walking: foxWalk,
          stridePhase: foxStride,
          legSplitY: 31,
          tailSplitX: 38,
          tailWag: foxWag,
          shadowColor: dayShadow,
        });

        // Bunny (faces left natively): 3 parabolic hops across open snow right of fox (936 -> 884 -> 936)
        let bunnyX: number = WORLD_CONFIG.sprites.bunny.x;
        let bunnyFlip = false;
        let bunnyHop = 0;
        let puffAlpha = 0;
        if (!reduced) {
          if (tNorm < 0.34) {
            const u = tNorm / 0.34;
            const hopCycle = (u * 3) % 1;
            bunnyX = 936 - u * 52;
            bunnyHop = -Math.sin(hopCycle * Math.PI) * 14;
            if (hopCycle > 0.85) puffAlpha = (1 - hopCycle) / 0.15;
          } else if (tNorm < 0.50) {
            bunnyX = 884;
            bunnyHop = Math.sin(loopAngle * 4) > 0.8 ? -2 : 0; // cute ear/body twitch
          } else if (tNorm < 0.84) {
            const u = (tNorm - 0.50) / 0.34;
            const hopCycle = (u * 3) % 1;
            bunnyX = 884 + u * 52;
            bunnyFlip = true;
            bunnyHop = -Math.sin(hopCycle * Math.PI) * 14;
            if (hopCycle > 0.85) puffAlpha = (1 - hopCycle) / 0.15;
          } else {
            bunnyX = 936;
          }
        }
        drawArticulatedAnimal(ctx, sp.bunny, bunnyX, WORLD_CONFIG.sprites.bunny.y, {
          flipX: bunnyFlip,
          hopOffset: bunnyHop,
          shadowColor: dayShadow,
        });
        if (puffAlpha > 0.05) {
          ctx.fillStyle = `rgba(255, 253, 248, ${(puffAlpha * 0.85).toFixed(2)})`;
          ctx.fillRect(Math.round((bunnyX + 10) / 2) * 2, WORLD_CONFIG.sprites.bunny.y + 34, 4, 4);
          ctx.fillRect(Math.round((bunnyX + 20) / 2) * 2, WORLD_CONFIG.sprites.bunny.y + 32, 4, 4);
        }
      } else {
        // Subtle flapping night birds gliding high across the aurora sky
        drawFlappingBirds(NIGHT_BIRDS, nightBirdFrames, nightBirdFrames, tNorm, loopAngle);

        // Night Fox (faces left natively): patrols cleanly between gift box and right tree (884 -> 778 -> 884)
        let nfX: number = WORLD_CONFIG.sprites.foxNight.x;
        let nfFlip = false;
        let nfWalk = false;
        let nfStride = 0;
        let nfWag = 0;
        if (!reduced) {
          if (tNorm < 0.40) {
            const u = tNorm / 0.40;
            nfX = 884 - u * 106;
            nfWalk = true;
            nfStride = u * Math.PI * 12;
          } else if (tNorm < 0.52) {
            nfX = 778;
            nfWag = Math.sin(loopAngle * 6) * 2;
          } else if (tNorm < 0.92) {
            const u = (tNorm - 0.52) / 0.40;
            nfX = 778 + u * 106;
            nfFlip = true;
            nfWalk = true;
            nfStride = u * Math.PI * 12;
          } else {
            nfX = 884;
            nfWag = Math.sin(loopAngle * 6) * 2;
          }
        }
        drawArticulatedAnimal(ctx, sp.foxNight, nfX, WORLD_CONFIG.sprites.foxNight.y, {
          flipX: nfFlip,
          walking: nfWalk,
          stridePhase: nfStride,
          legSplitY: 33,
          tailSplitX: 44,
          tailWag: nfWag,
          shadowColor: 'rgba(22, 34, 62, 0.46)',
        });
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
        for (let fi = 0; fi < activeFlakeCount; fi++) {
          const f = flakes[fi];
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
      const deltaMs = now - lastTs;
      if (minFrameMs && deltaMs < minFrameMs) return;
      // Dynamic runtime guard: if a high/mid device sustains >44ms frames (22fps), step down one tier smoothly.
      if (tier !== 'low' && deltaMs > 44 && deltaMs < 250) {
        slowFrames++;
        if (slowFrames >= 24) {
          tier = tier === 'high' ? 'mid' : 'low';
          applyPerfTier(tier);
          minFrameMs = TIER_BUDGET[tier].minFrameMs;
          activeFlakeCount = Math.max(16, Math.round(flakes.length * TIER_BUDGET[tier].flakeRatio));
          slowFrames = 0;
        }
      } else if (slowFrames > 0) {
        slowFrames--;
      }
      const dt = Math.min(0.06, deltaMs / 1000);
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
