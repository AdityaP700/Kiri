'use client';
import { useImperativeHandle, useRef, type Ref } from 'react';
import { HillsDrawing } from './shapes';
import { useShoebox } from './use-shoebox';

export interface Pickers { choose(): void }

/** The empty photo print: the one place a photo goes in. */
export function Print({ onPhoto, pickers }: { onPhoto: (file: Blob) => void; pickers: Ref<Pickers> }) {
  const files = useRef<HTMLInputElement>(null), camera = useRef<HTMLInputElement>(null);
  const thumb = useShoebox(s => s.thumb), over = useShoebox(s => s.over), mine = useShoebox(s => s.photo === 'mine');
  useImperativeHandle(pickers, () => ({ choose: () => files.current?.click() }), []);
  const take = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) onPhoto(file);
    e.target.value = '';   // so the same photo can be chosen again
  };
  return (
    <div className="print on-paper" onClick={e => { if (!(e.target as Element).closest('button, input')) files.current?.click(); }}>
      <div className="window">
        {/* A small copy that only exists in this page's memory. */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {thumb ? <img src={thumb} alt="Your photo" /> : <HillsDrawing />}
      </div>
      <div className="print-side">
        <button type="button" className="btn line-btn drop-btn" onClick={() => files.current?.click()}>
          {over ? 'Let go anywhere' : mine ? 'Change photo' : 'Drop in your photo'}
        </button>
        <button type="button" className="btn link camera-btn" onClick={() => camera.current?.click()}>Use the camera</button>
        <p className="small paste-line">or paste it, or click to choose</p>
      </div>
      <input ref={files} hidden type="file" accept="image/*,.heic,.heif" data-testid="photo-input" aria-label="Choose a photo" onChange={take} />
      <input ref={camera} hidden type="file" accept="image/*" capture="environment" data-testid="camera-input" aria-label="Take a photo" onChange={take} />
    </div>
  );
}
