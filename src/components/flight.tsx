'use client';
import { useLayoutEffect, useRef, useState, type RefObject } from 'react';
import { shoebox } from './shoebox';
import { useShoebox } from './use-shoebox';

/** Their photo on its way from the print into the box. */
export function Flight({ from, hero }: { from: DOMRect | null; hero: RefObject<HTMLElement | null> }) {
  const photo = useShoebox(s => s.flying), [done, setDone] = useState<string | null>(null);
  const print = useRef<HTMLImageElement>(null);

  useLayoutEffect(() => {
    const el = print.current, frame = hero.current?.querySelector('.frame')?.getBoundingClientRect();
    if (!photo || !el) return;
    const land = () => { setDone(photo); shoebox.landed(); };
    let flight: Animation | null = null, gone = false;
    const fly = () => {
      if (gone) return;
      if (!frame || !from) { land(); return; }
      const time = parseFloat(getComputedStyle(el).getPropertyValue('--t-fly')) || 460, calm = time < 200;
      // Drawn at its last size: 60% of the opening, whole photo.
      const wide = frame.width * 868 / 1080 * .6, high = wide * (el.naturalHeight / el.naturalWidth || .75);
      const x = frame.left + frame.width / 2 - wide / 2, y = frame.top + frame.height / 2 - frame.width * 34 / 1080 - high / 2;
      Object.assign(el.style, { width: `${wide}px`, height: `${high}px`, left: `${x}px`, top: `${y}px` });
      const dx = from.left + from.width / 2 - x - wide / 2, dy = from.top + from.height / 2 - y - high / 2, size = Math.min(1.2, from.width / wide);
      const start = calm ? 'none' : `translate(${dx}px, ${dy}px) scale(${size}) rotate(-3deg)`;
      flight = el.animate([
        { transform: start, opacity: calm ? 0 : 1 },
        { transform: 'none', opacity: 1, offset: 1 - Math.min(.5, 80 / time) },
        { transform: 'scale(.96)', opacity: 0 },
      ], { duration: time, easing: 'cubic-bezier(.4, 0, .3, 1)', fill: 'both' });
      flight.onfinish = land;
    };
    el.decode().then(fly, fly);
    return () => { gone = true; flight?.cancel(); };
  }, [photo, from, hero]);

  if (!photo || photo === done) return null;
  // eslint-disable-next-line @next/next/no-img-element
  return <img ref={print} className="flight" src={photo} alt="" />;
}
