'use client';
import type { ReactNode } from 'react';

/** Transparent stage wrapper that cradles the keepsake diorama directly inside the full-page world. */
export function WinterScene({
  children,
  rail,
  overlay,
  focusTarget,
  dimmed,
}: {
  children: ReactNode;
  rail?: ReactNode;
  overlay?: ReactNode;
  focusTarget?: 'style' | 'effects' | 'frame' | 'text' | 'scene' | null;
  dimmed?: boolean;
}) {
  return (
    <section
      className="sb-plate"
      aria-label="Interactive keepsake stage"
      data-focus={focusTarget ?? undefined}
      data-dimmed={dimmed ? 'true' : undefined}
    >
      <div className="sb-world">
        <div className="sb-diorama-frame">
          <div className="sb-diorama-lights" aria-hidden="true">
            <i /><i /><i /><i /><i /><i />
          </div>
          <div className="sb-diorama-inner">
            {children}
          </div>
          {overlay}
        </div>
      </div>
      {rail}
    </section>
  );
}
