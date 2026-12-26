/** How a movement feels. Values are in docs/design/DESIGN.md, section 6. */
export interface Feel { stiffness: number; damping: number; mass: number }

const feel = (stiffness: number, damping: number, mass = 1): Feel => ({ stiffness, damping, mass });
export const feels = {
  catchUp: feel(1200, 70),
  opens: feel(22, 8.4),
  fallsShut: feel(90, 16),
  shuts: feel(60, 15),
  lid: feel(300, 32),
  flies: feel(180, 18),
  drops: feel(320, 20, .9),
  eye: feel(120, 22),
};

/** A value on a spring. It can be moved by hand or given a new aim at any moment. */
export class Spring {
  v = 0;
  to: number;
  constructor(public x = 0) { this.to = x; }

  step(seconds: number, { stiffness, damping, mass }: Feel): void {
    // Small steps, so a slow frame cannot throw a stiff spring off.
    const n = Math.max(1, Math.ceil(seconds / .004)), h = seconds / n;
    for (let i = 0; i < n; i++) {
      this.v += (stiffness * (this.to - this.x) - damping * this.v) / mass * h;
      this.x += this.v * h;
    }
  }
  /** Put it somewhere, at rest. */
  set(x: number): void { this.x = this.to = x; this.v = 0; }
  /** True, and exactly there, once what is left is too small to see. */
  settle(near: number): boolean {
    if (Math.abs(this.to - this.x) > near || Math.abs(this.v) > near * 10) return false;
    this.set(this.to);
    return true;
  }
}
