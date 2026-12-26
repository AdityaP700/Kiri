import type { FoldId } from '@/engine';
import { feels, Spring, type Feel } from './spring';

// Pulling the box open. Knows nothing about React or the page, so it can be tested by itself.
// Lengths are screen pixels, measured from the middle of the box, where the star seals it.

export interface Shape {
  fold: FoldId;
  /** Height of the opening. */
  height: number;
  /** Where the star rests while the box is open. */
  corner: { x: number; y: number };
}

/** A shorter press than this is a tap. */
export const TAP = 8;
const JUMP = 24, FLICK = 500, RIM = .5, ALMOST = .85, CREAK = .02;

const clamp = (x: number, a = 0, b = 1) => Math.max(a, Math.min(b, x));

/** How far the box is open with the star pulled to x, y. */
export function openAt(x: number, y: number, { fold, height }: Shape): number {
  const d = Math.hypot(x, y), p = d / height;
  const any = Math.min(ALMOST, p <= RIM ? .6 * p : .3 + .92 * (p - RIM));
  if (fold !== 'envelope' || !d) return any;
  // Pulled upward, an envelope keeps the tip of its flap at the finger.
  const k = Math.acos(clamp(1 - 2 * p, 0)) / 1.74;
  const flap = .36 * (.5 - Math.sin(Math.asin(clamp(1 - 2 * k, -1)) / 3));
  const upward = clamp((-y / d - .5) / .4), before = clamp((RIM * height + 20 - d) / 20);
  return any + (flap - any) * upward * before;
}

interface Hand {
  /** Star and finger when it took hold. */
  star: { x: number; y: number };
  from: { x: number; y: number };
  /** It took the star from an open box, to bring it back. */
  closing: boolean;
  far: number;
  /** The finger went further than the paper should jump; the paper is catching up. */
  behind: boolean;
  trail: { d: number; at: number }[];
}

export class Pull {
  readonly open = new Spring(0);
  readonly x = new Spring(0);
  readonly y = new Spring(0);
  shape: Shape = { fold: 'fortune', height: 240, corner: { x: 160, y: -120 } };
  /** Where the box is, or is going, once nobody holds it. */
  rest: 0 | 1 = 0;
  private hand: Hand | null = null;
  private lid: number | null = null;
  private feel: Feel = feels.shuts;

  get held(): boolean { return !!this.hand; }
  /** The lid is only peeking. The star stays on the paper. */
  get peeking(): boolean { return this.rest === 0 && this.feel === feels.lid; }
  get phase(): 'shut' | 'moving' | 'open' {
    if (this.hand) return 'moving';
    if (this.lid !== null) return this.rest ? 'open' : 'shut';
    if (this.rest) return this.open.x >= .97 ? 'open' : 'moving';
    return this.open.x <= .02 || this.peeking ? 'shut' : 'moving';
  }

  grab(x: number, y: number, at: number): void {
    this.lid = null;
    this.hand = {
      star: { x: this.x.x, y: this.y.x }, from: { x, y }, closing: this.phase === 'open', far: 0, behind: false,
      trail: [{ d: Math.hypot(this.x.x, this.y.x), at }],
    };
    this.feel = feels.shuts;
    this.follow();
  }

  move(x: number, y: number, at: number): void {
    const hand = this.hand;
    if (!hand) return;
    const dx = x - hand.from.x, dy = y - hand.from.y, was = hand.trail[hand.trail.length - 1].d;
    this.x.set(hand.star.x + dx);
    this.y.set(hand.star.y + dy);
    const d = Math.hypot(this.x.x, this.y.x);
    hand.far = Math.max(hand.far, Math.hypot(dx, dy));
    if (Math.abs(d - was) > JUMP) hand.behind = true;
    hand.trail.push({ d, at });
    while (hand.trail.length > 2 && at - hand.trail[0].at > 80) hand.trail.shift();
    this.follow();
  }

  /** Letting go. Gives back where the box goes now. */
  release(at: number, cancelled = false): 0 | 1 {
    const hand = this.hand;
    if (!hand) return this.rest;
    const last = hand.trail[hand.trail.length - 1], first = hand.trail[0];
    const speed = at - last.at > 80 || last.at === first.at ? 0 : (last.d - first.d) / (last.at - first.at) * 1000;
    let rest: 0 | 1;
    if (hand.far < TAP) rest = hand.closing === cancelled ? 1 : 0;
    else if (hand.closing) rest = last.d >= this.cornerAt / 2 && speed > -FLICK ? 1 : 0;
    else rest = last.d >= RIM * this.shape.height || speed > FLICK ? 1 : 0;
    this.hand = null;
    // The paper keeps the speed it had in the hand.
    this.open.v = clamp(speed / this.shape.height, -4, 4);
    this.go(rest, rest ? feels.opens : hand.far < TAP ? feels.shuts : feels.fallsShut);
    return rest;
  }

  /** A tap, Enter or Space. */
  toggle(): 0 | 1 {
    this.hand = null;
    this.go(this.rest ? 0 : 1, this.rest ? feels.shuts : feels.opens);
    return this.rest;
  }
  /** Lifts the lid a little, or puts it back with null. */
  peek(open: number | null): void {
    if (this.hand || open === this.lid) return;
    this.lid = open;
    this.feel = feels.lid;
    this.open.to = open ?? this.rest;
  }
  shut(): void { this.hand = null; this.lid = null; this.go(0, feels.shuts); }
  /** There at once, for less movement and for a box that was just cut. */
  jump(rest = this.rest): void {
    this.hand = null; this.lid = null; this.rest = rest; this.feel = feels.shuts;
    this.open.set(rest);
    this.aim();
    this.x.set(this.x.to); this.y.set(this.y.to);
  }

  /** Moves everything on by some seconds. False once nothing moves any more. */
  step(seconds: number): boolean {
    if (this.hand) {
      if (!this.hand.behind) return false;
      this.open.step(seconds, feels.catchUp);
      if (Math.abs(this.open.to - this.open.x) < .004) { this.hand.behind = false; this.open.set(this.open.to); }
      return true;
    }
    this.open.step(seconds, this.feel);
    if (this.open.x > 1) this.open.x = 1;
    if (this.open.x < 0) this.open.x = 0;
    const there = this.open.settle(.0005);
    this.aim();
    this.x.step(seconds, feels.flies);
    this.y.step(seconds, feels.flies);
    const landed = [this.x.settle(.1), this.y.settle(.1)].every(Boolean);
    if (there && this.lid === null && this.feel === feels.lid) this.feel = feels.shuts;
    return !(there && landed);
  }

  /** Call after the shape changed, so a resting star finds its corner. */
  reshape(shape: Shape): void {
    this.shape = shape;
    if (this.hand) return;
    const { x, y } = this, resting = x.x === x.to && y.x === y.to;
    this.aim();
    if (resting) { x.set(x.to); y.set(y.to); }
  }

  private get cornerAt(): number { return Math.hypot(this.shape.corner.x, this.shape.corner.y); }
  private go(rest: 0 | 1, feel: Feel): void { this.lid = null; this.rest = rest; this.feel = feel; this.open.to = rest; this.aim(); }
  /** When shutting, the star waits for the flaps and then seals them. */
  private aim(): void {
    const away = this.rest === 1 || this.open.x > .5;
    this.x.to = away ? this.shape.corner.x : 0;
    this.y.to = away ? this.shape.corner.y : 0;
  }
  private follow(): void {
    const hand = this.hand;
    if (!hand) return;
    const { x: { x }, y: { x: y } } = this;
    const open = hand.closing ? Math.min(1, Math.hypot(x, y) / this.cornerAt) : Math.max(CREAK, openAt(x, y, this.shape));
    // Caught while it was moving: do not snap to the finger.
    if (Math.abs(open - this.open.x) > .06) hand.behind = true;
    if (hand.behind) this.open.to = open; else this.open.set(open);
  }
}
