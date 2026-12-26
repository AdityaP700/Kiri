'use client';
import { engine } from '@/engine';
import { shoebox } from './shoebox';
import { useShoebox } from './use-shoebox';

export function SendCard() {
  const clip = useShoebox(s => s.clip);
  const canRecord = typeof window !== 'undefined' ? engine.canRecord() : 'mp4';

  const shareClip = async () => {
    if (!clip.url || typeof navigator === 'undefined' || !navigator.share) return;
    try {
      const res = await fetch(clip.url);
      const blob = await res.blob();
      const file = new File([blob], clip.filename, { type: clip.mime });
      if (navigator.canShare?.({ files: [file] })) {
        await navigator.share({ files: [file], title: 'Shoebox keepsake' });
      }
    } catch { /* user cancelled share */ }
  };

  return (
    <section className="sb-send-card" aria-label="Save or send your keepsake">
      {!clip.recording && !clip.url && (
        <div className="sb-send-row">
          <div>
            <p className="sb-send-title">Share your keepsake</p>
            <p className="sb-send-sub">
              {canRecord === 'webm'
                ? 'Creates a looping 8-second WebM clip locally.'
                : 'Creates a looping 8-second video clip right on your device.'}
            </p>
            {clip.problem && (
              <p className="sb-error-inline" role="alert">
                The clip did not finish. Keep this tab open and try again, or save a picture.
              </p>
            )}
          </div>
          <div className="sb-send-btns">
            {canRecord ? (
              <button type="button" className="sb-btn-primary" data-testid="send" onClick={() => void shoebox.recordClip()}>
                Make 8s clip
              </button>
            ) : (
              <button type="button" className="sb-btn-primary" data-testid="send" onClick={() => void shoebox.savePicture()}>
                Save a picture
              </button>
            )}
            <button type="button" className="sb-btn-secondary" onClick={() => void shoebox.savePicture()}>
              Save picture
            </button>
          </div>
        </div>
      )}

      {clip.recording && (
        <div className="sb-send-progress" data-testid="clip-progress">
          <div className="sb-send-row">
            <p className="sb-send-title">Folding your 8-second clip&hellip; {Math.round(clip.part * 100)}%</p>
            <button type="button" className="sb-mini-btn" onClick={() => shoebox.stopClip()}>Stop</button>
          </div>
          <div className="sb-bar-track" role="progressbar" aria-valuenow={Math.round(clip.part * 100)} aria-valuemin={0} aria-valuemax={100}>
            <div className="sb-bar-fill" style={{ width: `${Math.round(clip.part * 100)}%` }} />
          </div>
        </div>
      )}

      {clip.url && !clip.recording && (
        <div className="sb-send-row">
          <div>
            <p className="sb-send-title">Your 8-second clip is ready</p>
            <p className="sb-send-sub">Recorded locally — no photo metadata copied.</p>
          </div>
          <div className="sb-send-btns">
            <a href={clip.url} download={clip.filename} className="sb-btn-primary" data-testid="clip-save">
              Save the clip
            </a>
            {typeof navigator !== 'undefined' && typeof navigator.share === 'function' && (
              <button type="button" className="sb-btn-secondary" data-testid="clip-share" onClick={() => void shareClip()}>
                Share
              </button>
            )}
            <button type="button" className="sb-mini-btn" onClick={() => shoebox.stopClip()}>
              Done
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
