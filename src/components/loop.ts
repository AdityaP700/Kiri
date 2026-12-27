import { engine, LOOP, type View } from '@/engine';
import { feels, Spring } from './spring';
import type { shoebox as theBox } from './shoebox';

type Shoebox = typeof theBox;

// The one drawing loop. It moves the paper, the star and the eye, and rests when nothing changes.

/** The box inside its 1080-wide drawing. These match the engine's own numbers. */
const FULL = 1080, OPENING = 868, ABOVE = 108, BELOW = 176, RIM = 13, SEAL = 86;
/** Size of the star once it is the "Shut" button, and how far it stays from the edge of the screen. */
const SHUT_STAR = 52, EDGE = 12;
/** Canvas widths to fall back to when frames take too long. */
const WIDTHS = [1080, 900, 720, 540, 420], SLOW = 20, SAMPLE = 30;
/** Seconds without a touch before the box looks around by itself. */
const IDLE = 4;

export interface Parts { hero: HTMLElement; stage: HTMLElement; frame: HTMLElement; canvas: HTMLCanvasElement; seal: HTMLElement }

/** Sent on the hero: the paper passes the rim, or the box springs open. Snow moves aside. */
export interface Gust { x: number; y: number; reach: number; by: number }
export const GUST = 'shoebox:gust';

export class Loop {
  private readonly eyeX = new Spring(0);
  private readonly eyeY = new Spring(0);
  private readonly star = new Spring(0);
  private readonly ribbon = new Spring(0);
  private strip: HTMLCanvasElement | null = null;
  private readonly calm = matchMedia('(prefers-reduced-motion: reduce)');
  private readonly ctx: CanvasRenderingContext2D | null;
  private handle = 0;
  private last = 0;
  private stale = true;
  private seen = true;
  private lettered = false;
  private touched = 0;
  private widest: number;
  private times: number[] = [];
  private before = 0;
  private wasWorking = false;
  private pastRim = false;
  private burst = false;
  private wide = 0;

  constructor(private readonly parts: Parts, private readonly box: Shoebox) {
    this.ctx = parts.canvas.getContext('2d');
    this.widest = matchMedia('(pointer: coarse)').matches ? 720 : FULL;
  }

  start(): () => void {
    const { stage, frame, hero } = this.parts;
    const sizes = new ResizeObserver(() => { this.measure(); this.wake(); });
    sizes.observe(stage); sizes.observe(frame);
    const view = new IntersectionObserver(([e]) => {
      this.seen = e.isIntersecting;
      hero.toggleAttribute('data-away', !this.seen);
      this.wake();
    });
    view.observe(stage);
    const wake = () => this.wake();
    document.addEventListener('visibilitychange', wake);
    this.calm.addEventListener('change', wake);
    const off = this.box.store.subscribe(wake);
    this.box.wake = wake;
    // Lettering first, so the ribbon never changes its face. A slow network does not hold up the box.
    const lettered = () => { this.lettered = true; this.wake(); };
    const late = setTimeout(lettered, 1200);
    void engine.fonts().then(() => { clearTimeout(late); lettered(); });
    this.measure();
    return () => {
      clearTimeout(late); cancelAnimationFrame(this.handle); this.handle = 0; off();
      sizes.disconnect(); view.disconnect();
      document.removeEventListener('visibilitychange', wake);
      this.calm.removeEventListener('change', wake);
      this.box.wake = () => {};
    };
  }

  /** Something changed: draw again. */
  wake(): void {
    this.stale = true;
    if (this.handle || !this.seen || document.hidden) return;
    this.last = 0;
    this.handle = requestAnimationFrame(this.frame);
  }

  /** Where they look from, -1 to 1. */
  look(x: number, y: number): void {
    const near = (v: number) => Math.max(-1, Math.min(1, v));
    this.eyeX.to = near(x); this.eyeY.to = near(y);
    this.touched = performance.now();
    if (this.calm.matches) { this.eyeX.set(this.eyeX.to); this.eyeY.set(this.eyeY.to); }
    this.wake();
  }
  get aim(): { x: number; y: number } { return { x: this.eyeX.to, y: this.eyeY.to }; }

  /** After the finger let go, or a tap. With less movement the box is there at once, and fades in. */
  letGo(): void {
    this.touched = performance.now();
    this.look(0, 0);
    if (this.calm.matches) {
      this.box.pull.jump();
      for (const el of [this.parts.canvas, this.parts.seal]) el.animate({ opacity: [0, 1] }, { duration: 120 });
    }
    this.wake();
  }

  private measure(): void {
    const { stage, frame, canvas } = this.parts, { design, ratio } = this.box.store.get();
    const wide = frame.clientWidth;
    if (!wide) return;
    this.wide = wide;
    const k = wide / FULL, high = ratio * FULL, opening = high - ABOVE - BELOW;
    const left = frame.offsetLeft, right = stage.clientWidth - left - wide / 2 - EDGE - SHUT_STAR / 2;
    this.box.pull.reshape({
      fold: design.fold, height: opening * k,
      corner: { x: Math.min((OPENING / 2 + RIM) * k, right), y: -(opening / 2 + RIM) * k },
    });
    const w = Math.min(this.widest, Math.round(wide * Math.min(2, devicePixelRatio))), h = Math.round(w * ratio);
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; this.strip = null; this.stale = true; }
  }

  private readonly frame = (now: number): void => {
    this.handle = 0;
    if (!this.ctx || !this.seen || document.hidden) return;
    const { pull, store } = this.box, gap = this.last ? now - this.last : 0;
    const seconds = Math.min(.05, gap ? gap / 1000 : 1 / 60), calm = this.calm.matches;
    this.last = now;
    if (gap) this.pace(gap);
    this.measure();

    let moving = pull.step(seconds);
    const working = !!store.get().job;
    if (this.wasWorking && !working && !calm) this.landRibbon();
    this.wasWorking = working;
    const phase = pull.phase;
    store.send({ do: 'box', box: phase });
    this.gusts(phase);
    moving = this.watch(now, seconds, calm) || moving;
    if (this.ribbon.x !== 0) { this.ribbon.step(seconds, feels.drops); this.ribbon.settle(.004); moving = true; }

    const alive = pull.held || pull.open.x > .02 && !calm;   // snow falls and lights glow
    if (this.stale || moving || alive) {
      if (this.lettered) this.draw(now, calm);
      moving = this.placeStar(seconds, calm) || moving;
    }
    this.stale = false;
    if (moving || alive) this.handle = requestAnimationFrame(this.frame);
  };

  private draw(now: number, calm: boolean): void {
    const { pull, store } = this.box, { design, job, focus, view: pageView } = store.get(), g = this.ctx, { canvas } = this.parts;
    if (!g) return;
    const canvasFocus = pageView === 'b' && (focus === 'frame' || focus === 'text') ? focus : null;
    const view: View = { open: pull.open.x, x: this.eyeX.x, y: this.eyeY.x, t: calm ? 1 : now / 1000 % LOOP, ground: false, seal: false, focus: canvasFocus };
    const bare = job || this.ribbon.x !== 0;
    engine.draw(g, this.box.scene(), bare ? { ...design, line: '' } : design, view);
    canvas.toggleAttribute('data-drawn', true);
    if (this.ribbon.x !== 0) this.drawRibbon(g);
  }

  /** The ribbon drops back onto the table once the box is cut. */
  private landRibbon(): void { if (this.box.store.get().design.line.trim() && this.lettered) { this.strip = null; this.ribbon.x = 1; this.ribbon.v = 0; this.ribbon.to = 0; } }
  private drawRibbon(g: CanvasRenderingContext2D): void {
    const { width, height } = this.parts.canvas, fit = width / FULL;
    if (!this.strip) {
      const c = this.strip = document.createElement('canvas');
      c.width = width; c.height = height;
      const x = c.getContext('2d');
      if (x) engine.draw(x, this.box.scene(), this.box.store.get().design, { open: 0, x: 0, y: 0, t: 0, ground: false, seal: false });
    }
    const top = Math.round(height - (BELOW - 44) * fit), mid = height - (BELOW - 98) * fit, up = this.ribbon.x;
    g.save();
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.globalAlpha = Math.max(0, Math.min(1, (1 - up) * 3));
    g.translate(width / 2, mid - 24 * up * width / this.wide);
    g.rotate(3 * up * Math.PI / 180);
    g.drawImage(this.strip, 0, top, width, height - top, -width / 2, top - mid, width, height - top);
    g.restore();
  }

  /** The star is part of the page, not of the drawing, so it can lie in a hand. */
  private placeStar(seconds: number, calm: boolean): boolean {
    const { pull, store } = this.box, { seal } = this.parts, k = this.wide / FULL, full = Math.max(44, SEAL * 2 * k);
    const corner = pull.rest === 1 && !pull.held;
    this.star.to = corner ? SHUT_STAR : full;
    if (!this.star.x || calm || pull.rest === 0 && !pull.held && pull.x.x === 0) this.star.set(this.star.to);
    else { this.star.step(seconds, feels.flies); this.star.settle(.2); }
    let x = pull.x.x, y = pull.y.x, size = this.star.x;
    if (pull.peeking && x === 0 && y === 0) {   // the lid lifts by itself, and the star goes along
      const { design, ratio } = store.get(), high = ratio * FULL;
      const at = engine.seal(OPENING / (high - ABOVE - BELOW), design, pull.open.x);
      x = (at.x - FULL / 2) * k; y = (at.y - (high + ABOVE - BELOW) / 2) * k; size = full * at.r / SEAL;
    }
    seal.style.width = seal.style.height = `${size.toFixed(1)}px`;
    seal.style.transform = `translate(-50%, -50%) translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;
    seal.toggleAttribute('data-held', pull.held);
    seal.toggleAttribute('data-shut', corner);
    return this.star.x !== this.star.to;
  }

  /** Moves the eye. True while it moves. */
  private watch(now: number, seconds: number, calm: boolean): boolean {
    const { pull } = this.box, { eyeX, eyeY } = this;
    if (pull.held) {
      this.touched = now;
      const lean = (v: number, full: number) => Math.max(-.35, Math.min(.35, v / full * .7));
      eyeX.to = lean(pull.x.x, this.wide / 2); eyeY.to = lean(pull.y.x, pull.shape.height / 2);
    } else if (!calm && pull.phase === 'open' && now - this.touched > IDLE * 1000) {
      const sway = engine.clip(now / 1000 % LOOP);
      eyeX.to = sway.x * .4; eyeY.to = sway.y * .4;
    }
    eyeX.step(seconds, feels.eye); eyeY.step(seconds, feels.eye);
    return ![eyeX.settle(.001), eyeY.settle(.001)].every(Boolean);
  }

  private gusts(phase: 'shut' | 'moving' | 'open'): void {
    const { pull } = this.box, { x: { x }, y: { x: y } } = pull;
    const out = pull.held ? Math.hypot(x, y) >= pull.shape.height / 2 : pull.rest === 1;
    // The box springing open blows the snow outward once; a hand passing the rim does it every time.
    if (out && !this.pastRim && phase !== 'shut' && !this.calm.matches && (pull.held || !this.burst)) {
      if (!pull.held) this.burst = true;
      const at = this.parts.frame.getBoundingClientRect();
      const gust: Gust = pull.held
        ? { x: at.left + at.width / 2 + x, y: at.top + at.height / 2 + y, reach: 160, by: 10 }
        : { x: at.left + at.width / 2, y: at.top + at.height / 2, reach: 2000, by: 18 };
      this.parts.hero.dispatchEvent(new CustomEvent<Gust>(GUST, { detail: gust }));
    }
    this.pastRim = out;
  }

  /** Draws smaller when frames take too long, and goes back if that did not help. */
  private pace(gap: number): void {
    if (gap > 100 || this.widest < 0) return;
    if (this.times.push(gap) < SAMPLE) return;
    const mean = this.times.reduce((a, b) => a + b) / this.times.length, at = this.parts.canvas.width;
    this.times = [];
    if (this.before && mean > this.before * .92) {   // a slow screen, not a slow drawing
      this.widest = WIDTHS[Math.max(0, WIDTHS.findIndex(w => w <= at) - 1)];
      this.pace = () => {};
      return;
    }
    this.before = 0;
    const less = WIDTHS.find(w => w < at);
    if (mean > SLOW && less) { this.before = mean; this.widest = less; }
  }
}
