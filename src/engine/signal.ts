import { EngineError } from './types';

export const cancelled = () => new EngineError('cancelled');

export function check(signal: AbortSignal | undefined): void {
  if (signal?.aborted) throw cancelled();
}

/** Stops waiting for `work` as soon as the signal aborts. `drop` frees a result that arrives too late. */
export function until<T>(signal: AbortSignal | undefined, work: Promise<T>, drop?: (late: T) => void): Promise<T> {
  return new Promise<T>((ok, no) => {
    const quit = () => no(cancelled());
    if (signal?.aborted) quit(); else signal?.addEventListener('abort', quit, { once: true });
    work.then(
      value => { signal?.removeEventListener('abort', quit); if (signal?.aborted) drop?.(value); else ok(value); },
      (error: unknown) => { signal?.removeEventListener('abort', quit); no(error); },
    );
  });
}

export function asEngineError(error: unknown): EngineError {
  return error instanceof EngineError ? error : new EngineError('unknown', error instanceof Error ? error.message : String(error));
}
