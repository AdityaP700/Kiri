import type { Design, MusicTrackId, PixelPresetId, Progress, SampleId } from '@/engine';
import { news, problems, steps, type ProblemKind } from '@/content/words';

// Everything the page knows, except the cut paper itself (see shoebox.ts).

export interface Job { step: Progress['step']; /** 0 to 1, of the download. */ part: number; /** 0 to 1, along the dotted line. */ at: number }

export interface WorldEffects {
  snowfall: boolean;
  lights: boolean;
  santa: boolean;
  starlight: boolean;
  confetti: boolean;
}

export type EffectKey = keyof WorldEffects;

export interface ClipState {
  recording: boolean;
  kind: 'mp4' | 'gif';
  part: number;
  url: string | null;
  filename: string;
  mime: string;
  problem: ProblemKind | null;
}

export type FocusRow = 'style' | 'effects' | 'frame' | 'text' | 'scene';

export interface PageState {
  /** Two states and nothing between them: 'a' landing, 'b' editor. */
  view: 'a' | 'b';
  /** Which row of the State B layers panel is open & focused. */
  focus: FocusRow | null;
  design: Design;
  /** Undo stack (up to 20 entries). */
  history: readonly Design[];
  /** Active pixel-art conversion preset. Memory-only (not stored in localStorage). */
  pixelPreset: PixelPresetId;
  /** Busy while re-cutting for a pixel preset. */
  pixelizing: boolean;
  /** Active live winter world atmosphere toggles. */
  effects: WorldEffects;
  /** Currently displayed sample photo (when photo === 'sample'). */
  sampleId: SampleId;
  /** True when user chose "Start without a photo" illustrated mode. */
  illustrated: boolean;
  /** The sample is still being cut. */
  booting: boolean;
  box: 'shut' | 'moving' | 'open';
  photo: 'sample' | 'mine';
  /** Shape of the box: height of its drawing divided by width. */
  ratio: number;
  /** Sheets the photo really made. */
  sheets: number;
  job: Job | null;
  problem: ProblemKind | null;
  /** They have opened the box with their own photo. */
  opened: boolean;
  /** A file is held over the page. */
  over: boolean;
  /** The scissors are already on this device. */
  helper: boolean;
  /** A small copy of their photo, for the print. Memory only. */
  thumb: string | null;
  /** The same, of the photo on its way into the box. */
  flying: string | null;
  /** 8-second clip or 4.5-second GIF recording & download state. */
  clip: ClipState;
  /** Selected celebration music loop for live preview & 8s MP4 export. */
  music: MusicTrackId;
  /** Whether live music preview is currently playing in Craft Studio (muted by default). */
  musicPlaying: boolean;
  news: string;
}

export type Action =
  | { do: 'view'; view: 'a' | 'b' }
  | { do: 'startOver' }
  | { do: 'focus'; focus: FocusRow | null }
  | { do: 'booted'; ratio?: number; sheets?: number }
  | { do: 'design'; design: Design; recordHistory?: boolean }
  | { do: 'undo' }
  | { do: 'pixelPreset'; preset: PixelPresetId }
  | { do: 'pixelizing'; active: boolean }
  | { do: 'effect'; key: EffectKey; value?: boolean }
  | { do: 'sample'; sampleId: SampleId; illustrated?: boolean }
  | { do: 'box'; box: PageState['box'] }
  | { do: 'start' }
  | { do: 'progress'; progress: Progress }
  | { do: 'finishing' }
  | { do: 'cut'; ratio: number; sheets: number }
  | { do: 'recut'; sheets: number; ratio?: number }
  | { do: 'failed'; problem: ProblemKind }
  | { do: 'stopped' }
  | { do: 'dismiss' }
  | { do: 'over'; over: boolean }
  | { do: 'helper'; helper: boolean }
  | { do: 'flying'; flying: string }
  | { do: 'clipStart'; kind?: 'mp4' | 'gif' }
  | { do: 'clipProgress'; part: number }
  | { do: 'clipReady'; url: string; filename: string; mime: string; kind?: 'mp4' | 'gif' }
  | { do: 'clipError'; problem: ProblemKind }
  | { do: 'clipReset' }
  | { do: 'music'; music: MusicTrackId }
  | { do: 'musicPlaying'; playing: boolean }
  | { do: 'news'; news: string };

/** Where the scissors belong on the line. Only the download has a real number between two marks. */
export function mark(p: Progress, helper: boolean): number {
  if (p.step === 'fetching') return .02 + .68 * Math.max(0, Math.min(1, p.part));
  return { opening: [.02, .1], looking: [.75, .35], cutting: [.9, .8] }[p.step][helper ? 1 : 0];
}

export const EMPTY_CLIP: ClipState = {
  recording: false,
  kind: 'mp4',
  part: 0,
  url: null,
  filename: 'shoebox.mp4',
  mime: 'video/mp4',
  problem: null,
};

export function next(s: PageState, a: Action): PageState {
  switch (a.do) {
    case 'view': return s.view === a.view ? s : { ...s, view: a.view, focus: a.view === 'b' ? (s.focus ?? 'style') : null };
    case 'startOver': return {
      ...s,
      view: 'a',
      focus: null,
      photo: 'sample',
      box: 'shut',
      opened: false,
      illustrated: false,
      problem: null,
      over: false,
      thumb: null,
      flying: null,
      clip: EMPTY_CLIP,
      news: news.shut,
    };
    case 'focus': return s.focus === a.focus ? s : { ...s, focus: a.focus };
    case 'booted': return { ...s, booting: false, ratio: a.ratio ?? s.ratio, sheets: a.sheets ?? s.sheets };
    case 'design': {
      const history = a.recordHistory ? [...s.history.slice(-19), s.design] : s.history;
      return { ...s, design: a.design, history };
    }
    case 'undo': {
      if (!s.history.length) return s;
      const prev = s.history[s.history.length - 1];
      return { ...s, design: prev, history: s.history.slice(0, -1), news: 'Undid last change.' };
    }
    case 'pixelPreset': return { ...s, pixelPreset: a.preset };
    case 'pixelizing': return s.pixelizing === a.active ? s : { ...s, pixelizing: a.active };
    case 'effect': {
      const val = a.value ?? !s.effects[a.key];
      return { ...s, effects: { ...s.effects, [a.key]: val } };
    }
    case 'sample': return { ...s, sampleId: a.sampleId, illustrated: !!a.illustrated };
    case 'box': {
      if (a.box === s.box) return s;
      const theirs = s.photo === 'mine' && !s.job;
      const said = s.job || a.box === 'moving' ? s.news : a.box === 'shut' ? news.shut : theirs ? news.mineOpen : news.open;
      return { ...s, box: a.box, news: said, opened: s.opened || theirs && a.box === 'open' };
    }
    case 'start':
      return { ...s, job: { step: 'opening', part: 0, at: mark({ step: 'opening' }, s.helper) }, problem: null, over: false, illustrated: false, clip: EMPTY_CLIP, news: steps.opening };
    case 'progress': {
      if (!s.job) return s;
      const { step } = a.progress, at = Math.max(s.job.at, mark(a.progress, s.helper));
      return { ...s, job: { step, at, part: a.progress.step === 'fetching' ? a.progress.part : s.job.part }, news: steps[step] };
    }
    case 'finishing': return s.job ? { ...s, job: { ...s.job, at: 1 } } : s;
    case 'cut': return { ...s, job: null, booting: false, box: 'shut', photo: 'mine', opened: false, helper: true, illustrated: false, thumb: s.flying, flying: null, ratio: a.ratio, sheets: a.sheets, news: news.ready };
    case 'recut': return { ...s, sheets: a.sheets, ratio: a.ratio ?? s.ratio };
    case 'failed': return { ...s, job: null, flying: null, problem: a.problem, news: problems[a.problem].title };
    case 'stopped': return { ...s, job: null, flying: null, news: news.stopped };
    case 'dismiss': return { ...s, problem: null };
    case 'over': return s.over === a.over ? s : { ...s, over: a.over };
    case 'helper': return { ...s, helper: a.helper };
    case 'flying': return s.job ? { ...s, flying: a.flying } : { ...s, thumb: a.flying };
    case 'clipStart': {
      const kind = a.kind ?? 'mp4';
      return {
        ...s,
        clip: { ...EMPTY_CLIP, recording: true, kind },
        news: kind === 'gif' ? 'Folding your 4.5-second GIF.' : 'Folding your 8-second clip.',
      };
    }
    case 'clipProgress': return s.clip.recording ? { ...s, clip: { ...s.clip, part: a.part } } : s;
    case 'clipReady': {
      const kind = a.kind ?? s.clip.kind;
      return {
        ...s,
        clip: { recording: false, kind, part: 1, url: a.url, filename: a.filename, mime: a.mime, problem: null },
        news: kind === 'gif' ? 'Your looping GIF is ready.' : 'Your 8-second clip is ready.',
      };
    }
    case 'clipError': return { ...s, clip: { ...EMPTY_CLIP, problem: a.problem }, news: problems[a.problem].title };
    case 'clipReset': return { ...s, clip: EMPTY_CLIP };
    case 'music': return s.music === a.music ? s : { ...s, music: a.music, musicPlaying: a.music === 'none' ? false : s.musicPlaying };
    case 'musicPlaying': return s.musicPlaying === a.playing ? s : { ...s, musicPlaying: a.playing };
    case 'news': return { ...s, news: a.news };
  }
}

/** The one word that sums the page up, as data-state. */
export function stateOf(s: PageState): 'shut' | 'pulling' | 'open' | 'working' | 'error' {
  if (s.job) return 'working';
  if (s.box === 'moving') return 'pulling';
  if (s.box === 'open') return 'open';
  if (s.problem) return 'error';
  return s.booting ? 'working' : 'shut';
}
/** On a phone the page has two layouts: a, before their photo, and b, from then on. */
export const layoutOf = (s: PageState): 'a' | 'b' => s.photo === 'mine' || s.job || s.problem ? 'b' : 'a';

export interface Store {
  get(): PageState;
  send(a: Action): void;
  subscribe(fn: () => void): () => void;
}
export function createStore(state: PageState): Store {
  const heard = new Set<() => void>();
  return {
    get: () => state,
    send(a) { const was = state; state = next(state, a); if (state !== was) heard.forEach(fn => fn()); },
    subscribe(fn) { heard.add(fn); return () => { heard.delete(fn); }; },
  };
}
