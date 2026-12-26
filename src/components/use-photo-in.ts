'use client';
import { useEffect } from 'react';
import { shoebox } from './shoebox';

const hasFiles = (e: DragEvent) => !!e.dataTransfer && [...e.dataTransfer.types].includes('Files');

/** The whole page takes a photo: dropped anywhere, or pasted. */
export function usePhotoIn(give: (file: Blob) => void): void {
  useEffect(() => {
    const quit = new AbortController(), { signal } = quit;
    let inside = 0;   // enter and leave also fire for every part of the page
    const on = (kind: 'dragenter' | 'dragover' | 'dragleave' | 'drop', fn: (e: DragEvent) => void) =>
      window.addEventListener(kind, e => { if (hasFiles(e)) { e.preventDefault(); fn(e); } }, { signal });
    on('dragenter', () => { inside++; shoebox.over(true); });
    on('dragover', e => { if (e.dataTransfer) e.dataTransfer.dropEffect = 'copy'; shoebox.over(true); });
    on('dragleave', () => { inside = Math.max(0, inside - 1); if (!inside) shoebox.over(false); });
    on('drop', e => {
      inside = 0;
      const file = e.dataTransfer?.files[0];
      if (file) give(file); else shoebox.over(false);
    });
    window.addEventListener('paste', e => {
      const file = e.clipboardData?.files[0];
      if (file) { e.preventDefault(); give(file); }
    }, { signal });
    return () => quit.abort();
  }, [give]);
}
