import type { Loop, Parts } from './loop';
import { TAP } from './pull';
import type { shoebox as theBox } from './shoebox';

// Fingers, mouse and keys on the box. Pulling, and looking around.

/** A sideways drag this long turns all the way. */
const TURN = 160;

export function hands({ hero, frame, canvas, seal }: Parts, box: typeof theBox, loop: Loop): () => void {
  const { pull, store } = box, quit = new AbortController(), { signal } = quit;
  const busy = () => !!store.get().job;
  let finger = -1, letGoAt = 0;

  const take = (el: HTMLElement, id: number) => { finger = id; try { el.setPointerCapture(id); } catch { /* it already left */ } };
  const drop = (at: number, cancelled: boolean) => { finger = -1; letGoAt = performance.now(); pull.release(at, cancelled); loop.letGo(); };

  /* the star */
  seal.addEventListener('pointerdown', e => {
    if (e.button || finger >= 0 || busy()) return;
    take(seal, e.pointerId);
    pull.grab(e.clientX, e.clientY, e.timeStamp);
    loop.wake();
  }, { signal });
  const move = (e: PointerEvent) => { if (e.pointerId === finger && pull.held) { pull.move(e.clientX, e.clientY, e.timeStamp); loop.wake(); } };
  const end = (e: PointerEvent) => { if (e.pointerId === finger && pull.held) drop(e.timeStamp, e.type !== 'pointerup'); };
  seal.addEventListener('pointermove', move, { signal });
  for (const kind of ['pointerup', 'pointercancel', 'lostpointercapture'] as const) seal.addEventListener(kind, end, { signal });
  // Enter, Space and screen readers arrive as a click without a finger before it.
  seal.addEventListener('click', () => {
    if (busy() || performance.now() - letGoAt < 400) return;
    pull.toggle();
    loop.letGo();
  }, { signal });

  /* the box itself: shut, it can be tapped or dragged open too; open, a sideways drag looks around */
  let start: { x: number; y: number; open: boolean; mouse: boolean } | null = null;
  canvas.addEventListener('pointerdown', e => {
    if (e.button || finger >= 0 || busy() || pull.phase === 'moving') return;
    const at = frame.getBoundingClientRect(), { height } = pull.shape;
    const middle = at.top + at.height / 2 - at.width * 34 / 1080;
    if (Math.abs(e.clientY - middle) > height / 2 || Math.abs(e.clientX - at.left - at.width / 2) > at.width * 434 / 1080) return;
    start = { x: e.clientX, y: e.clientY, open: pull.phase === 'open', mouse: e.pointerType === 'mouse' };
    if (start.open && start.mouse) { start = null; return; }
    take(canvas, e.pointerId);
  }, { signal });
  canvas.addEventListener('pointermove', e => {
    if (e.pointerId !== finger || !start) return;
    const dx = e.clientX - start.x, dy = e.clientY - start.y;
    if (start.open) loop.look(-dx / TURN, 0);
    else if (pull.held) move(e);
    else if (Math.hypot(dx, dy) >= TAP) { pull.grab(start.x, start.y, e.timeStamp); move(e); }
  }, { signal });
  const lift = (e: PointerEvent) => {
    if (e.pointerId !== finger || !start) return;
    const { open } = start;
    start = null;
    if (pull.held) { drop(e.timeStamp, e.type !== 'pointerup'); return; }
    finger = -1;
    if (open) loop.look(0, 0);
    else if (e.type === 'pointerup') { pull.toggle(); loop.letGo(); }
  };
  for (const kind of ['pointerup', 'pointercancel', 'lostpointercapture'] as const) canvas.addEventListener(kind, lift, { signal });

  /* looking around by mouse and by key */
  hero.addEventListener('pointermove', e => {
    if (e.pointerType !== 'mouse' || finger >= 0 || pull.phase !== 'open') return;
    const at = hero.getBoundingClientRect();
    loop.look((e.clientX - at.left) / at.width * 2 - 1, (e.clientY - at.top) / at.height * 2 - 1);
  }, { signal, passive: true });
  canvas.addEventListener('keydown', e => {
    if (pull.phase !== 'open') return;
    const { x, y } = loop.aim, by = .25;
    const to = { ArrowLeft: [x - by, y], ArrowRight: [x + by, y], ArrowUp: [x, y - by], ArrowDown: [x, y + by], Home: [0, 0] }[e.key];
    if (!to) return;
    e.preventDefault();
    loop.look(to[0], to[1]);
  }, { signal });

  return () => quit.abort();
}
