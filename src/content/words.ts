import type { EngineErrorCode, Progress } from '@/engine';

// The words people read in the hero, in one place. docs/design/DESIGN.md, section 10.

/** What the scissors weigh: both helper files together, as people count it. */
export const HELPER_MB = 41;

export const steps: Record<Progress['step'], string> = {
  opening: 'Opening your photo',
  fetching: 'Fetching the scissors',
  looking: 'Looking at who is near and who is far',
  cutting: 'Cutting along the edges',
};
export const fetched = (part: number) => `${Math.round(part * HELPER_MB)} of ${HELPER_MB} MB. Only this once.`;

export type ProblemKind = 'heic' | Exclude<EngineErrorCode, 'cancelled'>;
export interface Problem { title: string; line: string; again: boolean; button: string }

const another = 'Choose another photo';
export const problems: Record<ProblemKind, Problem> = {
  heic: {
    title: 'This is an iPhone photo file',
    line: 'Our scissors cannot cut HEIC. Save it as a JPEG, or take a screenshot of it.', again: false, button: another,
  },
  'unsupported-file': { title: 'That one will not cut', line: 'Try a JPEG, PNG or WebP photo.', again: false, button: another },
  'helper-download': {
    title: 'The scissors did not arrive',
    line: 'Check your internet, then try again. Your photo is still here.', again: true, button: 'Try again',
  },
  recording: { title: 'The clip did not finish', line: 'Keep this page open while it folds. Your box is safe.', again: true, button: 'Try again' },
  unknown: { title: 'Something tore', line: 'It was us, not your photo.', again: true, button: 'Try again' },
};

export const news = {
  ready: 'It is ready. Pull it open.',
  open: 'The box is open.',
  mineOpen: 'Your box is open.',
  shut: 'The box is shut.',
  stopped: 'Stopped.',
  photoFirst: 'Add a photo first.',
  openFirst: 'Pull your box open first.',
  later: 'This part is still being folded.',
};
