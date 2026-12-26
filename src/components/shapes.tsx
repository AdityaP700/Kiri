// Small paper shapes, drawn by us. All of them are decoration; the words are elsewhere.

const star = (R: number, dip: number, tips: number) => Array.from({ length: tips * 2 }, (_, i) => {
  const a = i * Math.PI / tips, r = i % 2 ? R * dip : R;
  return `${(Math.sin(a) * r).toFixed(1)} ${(-Math.cos(a) * r).toFixed(1)}`;
}).join(' ');
const ROUND = star(86, .72, 12), SMALL = star(54, .45, 6);

/** The seal, the same shape the engine draws. */
export const StarShape = () => (
  <svg className="star" viewBox="-86 -86 172 172" aria-hidden="true">
    <polygon className="star-paper" points={ROUND} />
    <polygon className="star-print" points={SMALL} />
  </svg>
);

/** Hills and a sun, for a print without a photo. */
export const HillsDrawing = () => (
  <svg viewBox="0 0 56 44" className="dashes" width="56" height="44" aria-hidden="true">
    <path d="M3 41 17 24l9 10 9-16 18 23z" /><circle cx="42" cy="9" r="6" />
  </svg>
);
export const MakeDrawing = () => (
  <svg viewBox="0 0 120 120" className="dashes make-drawing" aria-hidden="true">
    <circle cx="34" cy="92" r="16" /><circle cx="86" cy="92" r="16" />
    <path d="M42 78 74 10c6 10 5 20 1 28L50 84M78 78 46 10c-6 10-5 20-1 28l25 46" />
  </svg>
);
export const SendDrawing = () => (
  <svg viewBox="0 0 92 60" className="dashes send-drawing" aria-hidden="true"><path d="M2 2h88v56H2zM2 2l44 32L90 2" /></svg>
);
export const ScissorsShape = () => (
  <svg viewBox="0 0 44 36" className="scissors" width="44" height="36" aria-hidden="true">
    <g className="blade-1"><circle cx="8" cy="10" r="5" /><path d="M12 13 36 25" /></g>
    <g className="blade-2"><circle cx="8" cy="26" r="5" /><path d="M12 23 36 11" /></g>
  </svg>
);
