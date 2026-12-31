/**
 * The contract between the page and the engine. Only the lead edits this file.
 * The page imports from '@/engine' and nothing deeper.
 */

export type FoldId = 'envelope' | 'lotus' | 'pinwheel' | 'fortune' | 'fan';
export type PaperId = 'plain' | 'dots' | 'stripes' | 'waves' | 'checks' | 'blossom';
export type HueId = 'marigold' | 'holly' | 'sky' | 'plum' | 'peacock' | 'rose' | 'cobalt' | 'kraft';
export type DecorationId =
  | 'year' | 'fireworks' | 'confetti' | 'fans' | 'lights' | 'snow'
  | 'trees' | 'snowman' | 'cranes' | 'stars' | 'lanterns' | 'tulips' | 'clouds';
export type EdgeId = 'none' | 'thin' | 'thick' | 'torn';
export type SampleId =
  | 'boats' | 'coffee' | 'house'
  | 'nyc' | 'singapore' | 'paris' | 'alps' | 'kyoto' | 'santorini' | 'venice' | 'fuji' | 'jaipur'
  | 'konark' | 'delhi' | 'agra' | 'mumbai' | 'chennai' | 'hyderabad'
  | 'karnataka' | 'kerala' | 'kashmir' | 'guwahati' | 'arunachal' | 'mizoram'
  | 'meghalaya' | 'manipur' | 'kolkata' | 'varanasi' | 'mp' | 'jharkhand';

/** Safe to keep in localStorage. Never add photo data here. */
export interface Design {
  fold: FoldId;
  paper: PaperId;
  hue: HueId;
  inside: DecorationId[];
  /** Sheets of paper. 0 lets the photo decide. */
  count: 0 | 2 | 3 | 4 | 5 | 6;
  /** Depth of the box, 18 to 70. */
  deep: number;
  edge: EdgeId;
  wonky: boolean;
  /** The message on the ribbon. An empty one draws no ribbon. */
  line: string;
}

export type Progress =
  | { step: 'opening' }
  /** 0 to 1. Only when the helper is not on this device yet. */
  | { step: 'fetching'; part: number }
  | { step: 'looking' }
  | { step: 'cutting' };

export type EngineErrorCode =
  | 'unsupported-file'
  | 'helper-download'
  | 'cancelled'
  | 'recording'
  | 'unknown';

/** Everything the engine throws. The message is for developers and never holds a file name. */
export class EngineError extends Error {
  readonly code: EngineErrorCode;
  constructor(code: EngineErrorCode, message: string = code) {
    super(message);
    this.name = 'EngineError';
    this.code = code;
  }
}

/** A cut photo. Lives in memory only. */
export interface Scene {
  /** Width divided by height of the opening. */
  readonly aspect: number;
  /** Sheets the photo really split into, which can be fewer than asked for. 1 for a flat picture. */
  readonly sheets: number;
  /** Optional three Sobel-derived parallax planes (far z=0.85, mid z=0.5, near z=0.2) for zero-model drift. */
  readonly planes?: readonly HTMLCanvasElement[];
  dispose(): void;
}

/** open: 0 shut to 1 open. x, y: the eye, -1 to 1. t: seconds in the 8 s loop. */
export interface View {
  open: number;
  x: number;
  y: number;
  t: number;
  /** Paint the table colour behind the box. Off leaves the canvas see-through. */
  ground: boolean;
  /** false leaves the star out, while the page draws the one held by a finger. Default true. */
  seal?: boolean;
  /** Which canvas target is focused by the State B layers panel, if any. */
  focus?: 'frame' | 'text' | null;
}

/** Where the star seal is, in the 1080-wide drawing space. r is 0 once it is gone. */
export interface Seal { x: number; y: number; r: number }

export interface RecordOptions {
  /** Small paper tag in the corner of the clip. Missing or empty leaves it out. */
  mark?: string;
  /** Optional bundled warm celebration loop to mux into the 8s MP4 and drive subtle beat-synced wobble. */
  music?: 'none' | 'starlight' | 'heartwarming' | 'morning' | 'wish';
}

/** Colours of one set, as CSS hex strings. */
export interface Hue {
  name: string;
  /** Page: table, ink on it, main button, ink on that, quiet button. */
  ground: string; ink: string; go: string; goink: string; soft: string;
  /** Box: two outside faces, inside face, printed pattern, two walls, rim. */
  out: string; out2: string; inn: string; dot: string; wall: string; wall2: string; rim: string;
  /** Five colours for small paper things. */
  bits: readonly string[];
}

/** A style without its message. */
export type Style = Omit<Design, 'line'>;

export interface ReadyBox {
  id: string;
  name: string;
  style: Style;
  /** The sample photo it is shown with. */
  sample: SampleId;
  /** Its ready-written message. */
  line(year: number): string;
}

/** Every choice there is, with the words people see. Plain data, safe during the build. */
export interface Looks {
  folds: Readonly<Record<FoldId, string>>;
  papers: Readonly<Record<PaperId, string>>;
  decorations: Readonly<Record<DecorationId, string>>;
  edges: Readonly<Record<EdgeId, string>>;
  hues: Readonly<Record<HueId, Hue>>;
  ready: readonly ReadyBox[];
  /** A fresh mix that differs from the one given. Keeps the message and the number of sheets. */
  surprise(now: Design): Design;
  /** Turns anything read from storage into a valid Design. Unknown values fall back. */
  clean(saved: unknown, fallback: Design): Design;
  /** The New Year this box is for: next year from July, otherwise this one. */
  year(now?: Date): number;
}

/** Exported from '@/engine' as `engine`, next to `looks`. Importing it touches no browser API. */
export interface Engine {
  /** Rejects with EngineError. A newer call cancels an older one still running. */
  cutPhoto(file: Blob, design: Design, on: (p: Progress) => void, signal?: AbortSignal): Promise<Scene>;
  /** Uses ready-made depth, so it never fetches the helper. */
  cutSample(id: SampleId, design: Design): Promise<Scene>;
  /** After count or edge changes. Reuses the depth already worked out. Dispose the old scene yourself. */
  recut(scene: Scene, design: Design): Promise<Scene>;
  /** One plain sheet, no photo. For small boxes on the shelf and in the tray. */
  blank(aspect?: number): Scene;
  /** Whether the helper is already on this device, so the page knows if a first download is coming. */
  helperReady(): Promise<boolean>;

  /** The full drawing space, always 1080 wide. */
  size(aspect: number): { width: number; height: number };
  /**
   * Draws one frame, scaled to fit ctx.canvas.width. Give a smaller canvas of the same
   * shape to draw faster. Await fonts() first, or the lettering uses a fallback.
   */
  draw(ctx: CanvasRenderingContext2D, scene: Scene, design: Design, view: View): void;
  /** Same place draw() puts the seal, so a finger can grab it. */
  seal(aspect: number, design: Design, open: number): Seal;
  /** Resolves when the canvas lettering can be drawn. Never rejects. */
  fonts(): Promise<void>;

  /** The view at second t of the clip. clip(0) equals clip(8). */
  clip(t: number, bpm?: number): View;
  /** What this browser can record, or null for none. */
  canRecord(): 'mp4' | 'webm' | null;
  record(
    scene: Scene, design: Design, on: (part: number) => void,
    signal?: AbortSignal, options?: RecordOptions,
  ): Promise<File>;
  /** A 4.5-second looping animated GIF (480px wide) that unwraps and gently wobbles, ideal for WhatsApp/X. */
  gif?(
    scene: Scene, design: Design, on: (part: number) => void,
    signal?: AbortSignal, options?: RecordOptions,
  ): Promise<File>;
  /** A still of the open box on its table, as shoebox.png, 1080 wide. */
  picture(scene: Scene, design: Design, options?: RecordOptions): Promise<File>;
}

/** Seconds in every loop. */
export const LOOP = 8;
