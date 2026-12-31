import {
  engine, EngineError, isPolaroidPreset, looks, MUSIC_TRACKS, pixelizeScene,
  type DecorationId, type Design, type Engine, type MusicTrackId, type PixelPresetId, type PlayableMusicId, type SampleId, type Scene,
} from '@/engine';
import type { ProblemKind } from '@/content/words';
import { Pull } from './pull';
import { createStore, EMPTY_CLIP, type EffectKey } from './store';

// The one place that holds the design, the cut paper and the state of the page.
// Photos live in memory only. The design alone is kept, under one name.

export const KEPT = 'shoebox-design';
const PEEK = .18;
const SAMPLES: readonly SampleId[] = [
  'alps', 'konark', 'agra', 'kashmir', 'mumbai', 'kerala', 'jaipur', 'hyderabad',
  'delhi', 'varanasi', 'kolkata', 'chennai', 'karnataka', 'meghalaya', 'arunachal',
  'guwahati', 'manipur', 'mizoram', 'mp', 'jharkhand',
  'fuji', 'santorini', 'venice', 'nyc', 'singapore', 'paris', 'kyoto',
];
const DEFAULT_SAMPLE: SampleId = 'alps';

const SAMPLE_GREETINGS: Readonly<Record<SampleId, string>> = {
  nyc: 'Greetings from New York',
  singapore: 'Greetings from Singapore',
  paris: 'Greetings from Paris',
  alps: 'Happy New Year',
  kyoto: 'Evenings in Kyoto',
  santorini: 'Sunsets in Santorini',
  venice: 'Greetings from Venice',
  fuji: 'Views of Mount Fuji',
  jaipur: 'Greetings from Jaipur',
  konark: 'Greetings from Konark',
  delhi: 'Red Fort, Delhi',
  agra: 'Taj Mahal, Agra',
  mumbai: 'Greetings from Mumbai',
  chennai: 'Shore Temple, Tamil Nadu',
  hyderabad: 'Charminar, Hyderabad',
  karnataka: 'Hampi, Karnataka',
  kerala: 'Kerala Backwaters',
  kashmir: 'Dal Lake, Kashmir',
  guwahati: 'Greetings from Guwahati',
  arunachal: 'Tawang, Arunachal',
  mizoram: 'Reiek Hills, Mizoram',
  meghalaya: 'Dawki, Meghalaya',
  manipur: 'Loktak Lake, Manipur',
  kolkata: 'Greetings from Kolkata',
  varanasi: 'Evenings in Varanasi',
  mp: 'Sanchi, Madhya Pradesh',
  jharkhand: 'Hundru Falls, Jharkhand',
  house: 'Happy New Year',
  boats: 'Wish You Were Here',
  coffee: 'Thinking of You',
};

export const first = looks.ready.find(r => r.id === 'winter') ?? looks.ready[0];

/** iPhone photo files, which get their own explanation. */
export async function isHeic(file: Blob): Promise<boolean> {
  if (/^image\/hei[cf]/.test(file.type)) return true;
  try {
    const word = String.fromCharCode(...new Uint8Array(await file.slice(4, 12).arrayBuffer()));
    return /^ftyp(hei|hev|mif1|msf1)/.test(word);
  } catch { return false; }
}

/** A small copy for the print, so the page never holds a big photo twice. */
async function thumbOf(file: Blob): Promise<string | null> {
  try {
    const small = await createImageBitmap(file, { resizeWidth: 512, resizeQuality: 'medium' });
    const c = document.createElement('canvas');
    c.width = small.width; c.height = small.height;
    c.getContext('2d')?.drawImage(small, 0, 0);
    small.close();
    const blob = await new Promise<Blob | null>(done => c.toBlob(done, 'image/jpeg', .85));
    c.width = c.height = 0;
    return blob && URL.createObjectURL(blob);
  } catch { return null; }
}

function saved(fallback: Design): Design {
  try { return looks.clean(JSON.parse(localStorage.getItem(KEPT) ?? 'null'), fallback); } catch { return fallback; }
}
function save(design: Design): void {
  try { localStorage.setItem(KEPT, JSON.stringify(design)); } catch { /* full or switched off */ }
}

/** Reliable browser download helper (keeps anchor mounted briefly so Safari/Firefox/WebViews honour the click). */
function triggerDownload(url: string, filename: string): void {
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.rel = 'noopener';
  a.style.display = 'none';
  document.body.appendChild(a);
  a.click();
  setTimeout(() => a.remove(), 1500);
}

/** Detect iOS Safari and social in-app WebViews (X/Twitter, Instagram, FB, Android WebView) where a.download on blob: URLs silently fails. */
function isIOSOrInAppBrowser(): boolean {
  if (typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent || '';
  const isIOS = /iP(hone|ad|od)/i.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const isInApp = /\b(wv|Twitter|TwitterAndroid|Instagram|FBAN|FBAV|Line|Snapchat|MicroMessenger|LinkedInApp)\b/i.test(ua);
  return isIOS || isInApp;
}

/** Try native share sheet on iOS/in-app browsers (which gives "Save" directly), otherwise trigger browser file download. */
async function deliverFile(file: File, url: string, title: string): Promise<'saved' | 'shared'> {
  if (isIOSOrInAppBrowser()) {
    const nav = navigator as Navigator & { canShare?: (data: ShareData) => boolean };
    if (typeof nav.share === 'function' && nav.canShare?.({ files: [file] })) {
      try {
        await nav.share({ files: [file], title });
        return 'shared';
      } catch (e) {
        if ((e as Error)?.name === 'AbortError') return 'saved';
      }
    }
  }
  triggerDownload(url, file.name);
  return 'saved';
}

export interface ShoeboxTools {
  engine: Pick<Engine, 'cutPhoto' | 'cutSample' | 'recut' | 'blank' | 'helperReady' | 'size'> & Partial<Pick<Engine, 'record' | 'gif' | 'picture' | 'canRecord'>>;
  pixelize?: (scene: Scene, design: Design, preset: PixelPresetId) => Promise<Scene>;
  thumb?: (file: Blob) => Promise<string | null>;
  /** Milliseconds for the scissors to reach the end of the line. */
  finish?: number;
}

const EFFECT_DECO: Partial<Record<EffectKey, DecorationId>> = {
  snowfall: 'snow',
  lights: 'lights',
  starlight: 'stars',
  confetti: 'confetti',
};

export function createShoebox({ engine, pixelize, thumb = thumbOf, finish = 400 }: ShoeboxTools) {
  const store = createStore({
    view: 'a',
    focus: null,
    design: { ...first.style, line: SAMPLE_GREETINGS[DEFAULT_SAMPLE] },
    history: [],
    pixelPreset: 'original',
    pixelizing: false,
    effects: { snowfall: true, lights: true, santa: true, starlight: true, confetti: false },
    sampleId: DEFAULT_SAMPLE,
    illustrated: false,
    booting: true, box: 'shut', photo: 'sample', ratio: engine.size(1.3).height / 1080, sheets: 1,
    job: null, problem: null, opened: false, over: false, helper: false, thumb: null, flying: null,
    clip: EMPTY_CLIP,
    music: 'starlight',
    musicPlaying: false,
    news: '',
  });
  const pull = new Pull();

  // Every temporary object URL (thumb, flying, clip) is revoked as soon as nothing shows it.
  let copies = new Set<string>();
  store.subscribe(() => {
    const { thumb, flying, clip } = store.get();
    const now = new Set([thumb, flying, clip.url].filter((x): x is string => x !== null));
    for (const url of copies) if (!now.has(url)) URL.revokeObjectURL(url);
    copies = now;
  });

  let scene: Scene | null = null, begun = false, turn = 0, cuts = 0;
  let last: Blob | null = null, working: AbortController | null = null, clipJob: AbortController | null = null;
  let audioEl: HTMLAudioElement | null = null;

  function stopPreviewAudio(): void {
    if (audioEl) {
      audioEl.pause();
      audioEl.currentTime = 0;
    }
    if (store.get().musicPlaying) store.send({ do: 'musicPlaying', playing: false });
  }

  function startPreviewAudio(id: PlayableMusicId): void {
    if (typeof Audio === 'undefined') return;
    const url = MUSIC_TRACKS[id].url;
    if (!audioEl) {
      audioEl = new Audio(url);
      audioEl.loop = true;
      audioEl.volume = 0.65;
      audioEl.addEventListener('ended', () => store.send({ do: 'musicPlaying', playing: false }));
    } else if (!audioEl.src.endsWith(url)) {
      audioEl.pause();
      audioEl.src = url;
      audioEl.currentTime = 0;
    }
    store.send({ do: 'musicPlaying', playing: true });
    void audioEl.play().catch(() => {
      store.send({ do: 'musicPlaying', playing: false });
    });
  }

  const ratioOf = (s: Scene) => { const { width, height } = engine.size(s.aspect); return height / width; };
  const swap = (fresh: Scene) => { const old = scene; scene = fresh; old?.dispose(); };

  async function applyPixelToScene(raw: Scene, design: Design, preset: PixelPresetId): Promise<Scene> {
    if (!pixelize || preset === 'original') return raw;
    try {
      const converted = await pixelize(raw, design, preset);
      if (converted !== raw) raw.dispose();
      return converted;
    } catch {
      return raw;
    }
  }

  const box = {
    store, pull,
    /** The drawing loop puts itself here, so changes are seen even while it rests. */
    wake: () => {},
    /** Browser only. */
    scene: (): Scene => scene ??= engine.blank(1.3),

    async start(): Promise<void> {
      if (begun) return;
      begun = true;
      const loaded = saved(store.get().design);
      const isSampleGreeting = Object.values(SAMPLE_GREETINGS).includes(loaded.line);
      const bootDesign = isSampleGreeting
        ? { ...loaded, line: SAMPLE_GREETINGS[DEFAULT_SAMPLE] }
        : loaded;
      store.send({ do: 'design', design: bootDesign });
      void engine.helperReady().then(helper => store.send({ do: 'helper', helper }), () => {});
      const mine = ++cuts;
      try {
        const raw = await (engine.cutSample as (id: SampleId, design: Design, preset?: PixelPresetId) => Promise<Scene>)(
          DEFAULT_SAMPLE,
          store.get().design,
          pixelize ? store.get().pixelPreset : 'original',
        );
        if (mine !== cuts || store.get().photo === 'mine') raw.dispose();
        else {
          swap(raw);
          store.send({ do: 'booted', ratio: ratioOf(raw), sheets: raw.sheets });
          // Auto-open once on page load: the cover swings open on its hinge and the pop-up rises inside, then rests still.
          const reduced = typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
          if (reduced) {
            if (!pull.rest) pull.jump(1);
            box.wake();
          } else {
            window.setTimeout(() => {
              if (!pull.rest && store.get().photo === 'sample' && !store.get().job && store.get().view === 'a') {
                pull.toggle();
                box.wake();
              }
            }, 260);
          }
        }
      } catch { /* an empty box still opens and still takes a photo */ }
      store.send({ do: 'booted' });
      box.wake();
    },

    /** Takes a photo. A newer one replaces one that is still being cut. */
    async give(file: Blob): Promise<void> {
      const mine = ++turn, stale = () => mine !== turn;
      working?.abort();
      clipJob?.abort();
      const job = working = new AbortController();
      last = file;
      pull.shut();
      pull.peek(PEEK);
      store.send({ do: 'start' });
      box.wake();
      let asked = false;
      const picture = async () => {
        const url = await thumb(file);
        if (stale()) { if (url) URL.revokeObjectURL(url); return; }
        if (url) store.send({ do: 'flying', flying: url }); else box.landed();
      };
      try {
        const raw = await engine.cutPhoto(file, store.get().design, progress => {
          if (stale()) return;
          store.send({ do: 'progress', progress });
          if (progress.step !== 'opening' && !asked) { asked = true; void picture(); }
        }, job.signal);
        if (stale()) { raw.dispose(); return; }
        const fresh = await applyPixelToScene(raw, store.get().design, store.get().pixelPreset);
        if (stale()) { fresh.dispose(); return; }
        store.send({ do: 'finishing' });
        await new Promise(done => setTimeout(done, finish));
        if (stale()) { fresh.dispose(); return; }
        cuts++;
        swap(fresh);
        pull.jump(0);
        store.send({ do: 'cut', ratio: ratioOf(fresh), sheets: fresh.sheets });
      } catch (e) {
        const code = e instanceof EngineError ? e.code : 'unknown';
        if (stale() || code === 'cancelled') return;
        const problem: ProblemKind = code === 'unsupported-file' && await isHeic(file) ? 'heic' : code;
        if (stale()) return;
        pull.peek(null);
        store.send({ do: 'failed', problem });
      } finally {
        if (working === job) working = null;
        box.wake();
      }
    },
    retry(): void { if (last) void box.give(last); else box.dismiss(); },
    stop(): void {
      if (!store.get().job) return;
      turn++;
      working?.abort();
      working = null;
      pull.peek(null);
      store.send({ do: 'stopped' });
      box.wake();
    },
    dismiss(): void { store.send({ do: 'dismiss' }); box.wake(); },

    /** Switch between State A (landing) and State B (editor). Never unmounts the world. */
    setView(view: 'a' | 'b'): void {
      if (view === 'a') stopPreviewAudio();
      store.send({ do: 'view', view });
      box.wake();
    },

    /** Return cleanly to State A with the box shut and a real postcard ready so opening never looks empty. */
    startOver(): void {
      stopPreviewAudio();
      const wasEmptyOrMine = store.get().photo === 'mine' || store.get().illustrated;
      turn++;
      working?.abort();
      working = null;
      clipJob?.abort();
      clipJob = null;
      pull.shut();
      store.send({ do: 'startOver' });
      box.wake();
      if (wasEmptyOrMine) {
        const sampleId = store.get().sampleId;
        const design: Design = { ...store.get().design, line: SAMPLE_GREETINGS[sampleId] };
        const preset = pixelize ? store.get().pixelPreset : 'original';
        const mine = ++cuts;
        void (engine.cutSample as (id: SampleId, design: Design, preset?: PixelPresetId) => Promise<Scene>)(
          sampleId,
          design,
          preset,
        ).then(fresh => {
          if (mine !== cuts || store.get().photo === 'mine') { fresh.dispose(); return; }
          swap(fresh);
          store.send({ do: 'design', design, recordHistory: false });
          store.send({ do: 'recut', sheets: fresh.sheets, ratio: ratioOf(fresh) });
          box.wake();
        }, () => {});
      }
    },

    setFocus(focus: 'style' | 'effects' | 'frame' | 'text' | 'scene' | null): void {
      store.send({ do: 'focus', focus });
      box.wake();
    },

    /** The print has gone into the box. */
    landed(): void { if (!store.get().over) pull.peek(null); box.wake(); },

    /** A file is held over the page, or not any more. */
    over(over: boolean): void {
      if (over === store.get().over) return;
      store.send({ do: 'over', over });
      if (!store.get().job) pull.peek(over ? PEEK : null);
      box.wake();
    },

    /** Non-destructively switches between Photo (original) and Pixel Craft presets, closing the wrapper so the user can open the transformed keepsake. */
    async setPixelPreset(preset: PixelPresetId): Promise<void> {
      if (preset === store.get().pixelPreset) return;
      store.send({ do: 'pixelPreset', preset });
      pull.shut();
      box.wake();
      if (!scene || !pixelize) return;
      const from = scene, mine = ++cuts;
      store.send({ do: 'pixelizing', active: true });
      try {
        const fresh = await pixelize(from, store.get().design, preset);
        if (mine !== cuts || scene !== from) { fresh.dispose(); return; }
        swap(fresh);
        store.send({ do: 'recut', sheets: fresh.sheets, ratio: ratioOf(fresh) });
        store.send({
          do: 'news',
          news: preset === 'original'
            ? 'Switched to Photo. Open the box to view.'
            : isPolaroidPreset(preset)
              ? 'Switched to Polaroid film. Open the box to watch it develop.'
              : 'Switched to Pixel Craft. Open the box to view.',
        });
      } catch { /* keep current scene */ }
      finally {
        if (mine === cuts) store.send({ do: 'pixelizing', active: false });
        box.wake();
      }
    },

    /** Any choice in the tray. Number of sheets and their edge need new paper; the rest only a new frame. */
    async change(some: Partial<Design>, recordHistory = true): Promise<void> {
      const design = { ...store.get().design, ...some };
      store.send({ do: 'design', design, recordHistory });
      save(design);
      box.wake();
      if (!('count' in some || 'edge' in some) || !scene) return;
      const from = scene, mine = ++cuts;
      const fresh = pixelize
        ? await pixelize(from, design, store.get().pixelPreset).catch(() => null)
        : await engine.recut(from, design).catch(() => null);
      if (!fresh) return;
      if (mine !== cuts || scene !== from) { fresh.dispose(); return; }
      swap(fresh);
      store.send({ do: 'recut', sheets: fresh.sheets });
      box.wake();
    },

    undo(): void {
      const prev = store.get().history.at(-1);
      if (!prev) return;
      const cur = store.get().design;
      store.send({ do: 'undo' });
      save(prev);
      box.wake();
      if ((prev.count !== cur.count || prev.edge !== cur.edge) && scene) {
        const from = scene, mine = ++cuts;
        const job = pixelize ? pixelize(from, prev, store.get().pixelPreset) : engine.recut(from, prev);
        void job.then(fresh => {
          if (mine !== cuts || scene !== from) { fresh.dispose(); return; }
          swap(fresh);
          store.send({ do: 'recut', sheets: fresh.sheets });
          box.wake();
        }, () => {});
      }
    },

    /** Toggle a live winter world atmosphere effect and mirror matching decorations in the box. */
    toggleEffect(key: EffectKey): void {
      const nextVal = !store.get().effects[key];
      store.send({ do: 'effect', key, value: nextVal });
      const deco = EFFECT_DECO[key];
      if (deco) {
        const inside = store.get().design.inside;
        const nextInside = nextVal
          ? (inside.includes(deco) ? inside : [...inside, deco])
          : inside.filter(d => d !== deco);
        void box.change({ inside: nextInside }, false);
      }
      store.send({ do: 'news', news: `${key} ${nextVal ? 'on' : 'off'}.` });
      box.wake();
    },

    /** Open a specific bundled postcard sample cleanly: shut -> swap photo & matching greeting -> spring open. */
    async openSample(id: SampleId): Promise<void> {
      const preset = pixelize ? store.get().pixelPreset : 'original';
      const wasOpen = pull.rest === 1;
      if (wasOpen) {
        pull.shut();
        box.wake();
      }
      const minShut = wasOpen ? new Promise<void>(done => setTimeout(done, 220)) : Promise.resolve();
      const freshDesign: Design = {
        ...looks.surprise(store.get().design),
        line: SAMPLE_GREETINGS[id],
      };
      const mine = ++cuts;
      try {
        const [fresh] = await Promise.all([
          (engine.cutSample as (sid: SampleId, design: Design, preset?: PixelPresetId) => Promise<Scene>)(
            id,
            freshDesign,
            preset,
          ),
          minShut,
        ]);
        if (mine !== cuts) { fresh.dispose(); return; }
        swap(fresh);
        store.send({ do: 'sample', sampleId: id, illustrated: false });
        store.send({ do: 'design', design: freshDesign, recordHistory: true });
        save(freshDesign);
        store.send({ do: 'recut', sheets: fresh.sheets, ratio: ratioOf(fresh) });
        store.send({ do: 'news', news: `Opened ${SAMPLE_GREETINGS[id]}.` });
        if (!pull.rest) pull.toggle();
        box.wake();
      } catch {
        if (!pull.rest) pull.toggle();
        box.wake();
      }
    },

    /** Surprise me: shuts the box, swaps the next postcard + matching greeting atomically while shut, then springs open to reveal it. */
    async surpriseMe(): Promise<void> {
      const preset = pixelize ? store.get().pixelPreset : 'original';
      const wasOpen = pull.rest === 1;

      // 1. Shut the box first so the old photo and new label never clash on screen.
      if (wasOpen) {
        pull.shut();
        box.wake();
      }
      const minShut = wasOpen ? new Promise<void>(done => setTimeout(done, 240)) : Promise.resolve();

      if (store.get().photo === 'sample') {
        const curIdx = SAMPLES.indexOf(store.get().sampleId);
        const nextSample = SAMPLES[(curIdx + 1) % SAMPLES.length];
        const freshDesign: Design = {
          ...looks.surprise(store.get().design),
          line: SAMPLE_GREETINGS[nextSample],
        };
        const mine = ++cuts;
        try {
          const [fresh] = await Promise.all([
            (engine.cutSample as (id: SampleId, design: Design, preset?: PixelPresetId) => Promise<Scene>)(
              nextSample,
              freshDesign,
              preset,
            ),
            minShut,
          ]);
          if (mine !== cuts || store.get().photo === 'mine') { fresh.dispose(); return; }
          // 2. Swap scene + matching design/greeting atomically while shut.
          swap(fresh);
          store.send({ do: 'sample', sampleId: nextSample, illustrated: false });
          store.send({ do: 'design', design: freshDesign, recordHistory: true });
          save(freshDesign);
          store.send({ do: 'recut', sheets: fresh.sheets, ratio: ratioOf(fresh) });
          store.send({ do: 'news', news: `Opened ${SAMPLE_GREETINGS[nextSample]}.` });
          // 3. Spring the box open to reveal the matching surprise postcard.
          if (!pull.rest) pull.toggle();
          box.wake();
        } catch {
          if (!pull.rest) pull.toggle();
          box.wake();
        }
      } else {
        const freshDesign = looks.surprise(store.get().design);
        if (scene) {
          const from = scene, mine = ++cuts;
          const [fresh] = await Promise.all([
            pixelize
              ? pixelize(from, freshDesign, store.get().pixelPreset).catch(() => null)
              : engine.recut(from, freshDesign).catch(() => null),
            minShut,
          ]);
          if (fresh && mine === cuts && scene === from) {
            swap(fresh);
            store.send({ do: 'design', design: freshDesign, recordHistory: true });
            save(freshDesign);
            store.send({ do: 'recut', sheets: fresh.sheets, ratio: ratioOf(fresh) });
          } else {
            fresh?.dispose();
          }
        } else {
          await minShut;
          store.send({ do: 'design', design: freshDesign, recordHistory: true });
          save(freshDesign);
        }
        if (!pull.rest) pull.toggle();
        store.send({ do: 'news', news: 'Refreshed keepsake style.' });
        box.wake();
      }
    },

    /** Start without a photo: opens an illustrated keepsake with paper decorations & message. */
    startWithoutPhoto(): void {
      cuts++;
      const blankScene = engine.blank(1.3);
      swap(blankScene);
      store.send({ do: 'sample', sampleId: store.get().sampleId, illustrated: true });
      store.send({ do: 'recut', sheets: 1, ratio: ratioOf(blankScene) });
      void box.change({ inside: ['snow', 'trees', 'snowman', 'lights'], line: 'Happy New Year' }, true);
      if (!pull.rest) pull.toggle();
      store.send({ do: 'news', news: 'Opened an illustrated keepsake without a photo.' });
      box.wake();
    },

    /** Apply one of the ready-made styles from the Templates / Shelf section or Tray. */
    async applyReadyBox(id: string): Promise<void> {
      const ready = looks.ready.find(r => r.id === id);
      if (!ready) return;
      const nextDesign: Design = { ...ready.style, line: ready.line(looks.year()) };
      await box.change(nextDesign, true);
      if (store.get().photo === 'sample') {
        store.send({ do: 'sample', sampleId: ready.sample, illustrated: false });
        const mine = ++cuts;
        try {
          const raw = await engine.cutSample(ready.sample, nextDesign);
          if (mine !== cuts || store.get().photo === 'mine') { raw.dispose(); return; }
          const conv = await applyPixelToScene(raw, nextDesign, store.get().pixelPreset);
          if (mine !== cuts || store.get().photo === 'mine') { conv.dispose(); return; }
          swap(conv);
          store.send({ do: 'recut', sheets: conv.sheets, ratio: ratioOf(conv) });
        } catch { /* ignore */ }
      }
      box.wake();
    },

    /** Choose the warm celebration soundtrack for MP4 export and optional live preview. */
    setMusic(music: MusicTrackId, preview = false): void {
      store.send({ do: 'music', music });
      if (music === 'none') {
        stopPreviewAudio();
        store.send({ do: 'news', news: 'Music off for video export.' });
        return;
      }
      if (preview || store.get().musicPlaying) startPreviewAudio(music);
      store.send({ do: 'news', news: `Selected ${MUSIC_TRACKS[music].name} soundtrack.` });
    },

    /** Toggle live audio preview while customizing (muted by default). */
    toggleMusicPreview(): void {
      const { music, musicPlaying } = store.get();
      if (musicPlaying) {
        stopPreviewAudio();
        return;
      }
      const target: PlayableMusicId = music === 'none' ? 'starlight' : music;
      if (music === 'none') store.send({ do: 'music', music: target });
      startPreviewAudio(target);
    },

    /** Record the 8-second looping MP4/WebM clip (with selected warm music & beat wobble) and download immediately. */
    async recordClip(): Promise<void> {
      if (!engine.record || !scene) return;
      stopPreviewAudio();
      clipJob?.abort();
      const job = clipJob = new AbortController();
      store.send({ do: 'clipStart', kind: 'mp4' });
      try {
        const music = store.get().music;
        const file = await engine.record(scene, store.get().design, part => {
          if (!job.signal.aborted) store.send({ do: 'clipProgress', part });
        }, job.signal, { music });
        if (job.signal.aborted) return;
        const filename = file.name.replace(/^shoebox/i, 'kiri');
        const renamed = new File([file], filename, { type: file.type });
        const url = URL.createObjectURL(renamed);
        store.send({ do: 'clipReady', url, filename, mime: renamed.type, kind: 'mp4' });
        await deliverFile(renamed, url, 'Kiri keepsake video');
        store.send({ do: 'news', news: `Saved ${filename}.` });
      } catch (e) {
        if (job.signal.aborted) return;
        const code = e instanceof EngineError ? e.code : 'recording';
        store.send({ do: 'clipError', problem: code === 'cancelled' ? 'recording' : code });
        store.send({ do: 'news', news: 'Recording stopped. Keep this tab open while recording.' });
      } finally {
        if (clipJob === job) clipJob = null;
      }
    },

    /** Record a 4.5-second 480px looping animated GIF via gifenc and download immediately. */
    async recordGif(): Promise<void> {
      if (!engine.gif || !scene) return;
      stopPreviewAudio();
      clipJob?.abort();
      const job = clipJob = new AbortController();
      store.send({ do: 'clipStart', kind: 'gif' });
      try {
        const music = store.get().music;
        const file = await engine.gif(scene, store.get().design, part => {
          if (!job.signal.aborted) store.send({ do: 'clipProgress', part });
        }, job.signal, { music });
        if (job.signal.aborted) return;
        const filename = file.name.replace(/^shoebox/i, 'kiri');
        const renamed = new File([file], filename, { type: file.type || 'image/gif' });
        const url = URL.createObjectURL(renamed);
        store.send({ do: 'clipReady', url, filename, mime: renamed.type, kind: 'gif' });
        await deliverFile(renamed, url, 'Kiri keepsake GIF');
        store.send({ do: 'news', news: `Saved ${filename}.` });
      } catch (e) {
        if (job.signal.aborted) return;
        const code = e instanceof EngineError ? e.code : 'recording';
        store.send({ do: 'clipError', problem: code === 'cancelled' ? 'recording' : code });
        store.send({ do: 'news', news: 'GIF export stopped. Keep this tab open while folding.' });
      } finally {
        if (clipJob === job) clipJob = null;
      }
    },

    stopClip(): void {
      clipJob?.abort();
      clipJob = null;
      store.send({ do: 'clipReset' });
    },

    async savePicture(): Promise<'saved' | 'shared' | 'error'> {
      if (!engine.picture) return 'error';
      const targetScene = scene ?? box.scene();
      try {
        const raw = await engine.picture(targetScene, store.get().design);
        const filename = raw.name.replace(/^shoebox/i, 'kiri');
        const file = new File([raw], filename, { type: raw.type || 'image/png' });

        const url = URL.createObjectURL(file);
        const outcome = await deliverFile(file, url, 'Kiri keepsake');
        store.send({ do: 'news', news: `Saved ${filename}.` });
        setTimeout(() => URL.revokeObjectURL(url), 60_000);
        return outcome;
      } catch {
        store.send({ do: 'news', news: 'Could not save image. Please try again.' });
        return 'error';
      }
    },

    /** Privacy-safe Share on X + native mobile share: never uploads the photo to any server. */
    async shareOnX(): Promise<'native' | 'copied' | 'saved' | null> {
      if (!engine.picture || !scene) return null;
      const line = store.get().design.line.trim();
      const text = line
        ? `${line}. Folded into a little paper world with Kiri ✨`
        : 'Folded a memory into a little paper world with Kiri ✨';
      try {
        const raw = await engine.picture(scene, store.get().design);
        const file = new File([raw], raw.name.replace(/^shoebox/i, 'kiri'), { type: raw.type || 'image/png' });

        // Mobile browsers supporting Web Share Level 2 attach the file directly to X / native share sheet.
        const nav = navigator as Navigator & { canShare?: (data: ShareData) => boolean };
        if (typeof nav.share === 'function' && nav.canShare?.({ files: [file] })) {
          try {
            await nav.share({ files: [file], title: 'Kiri', text });
            store.send({ do: 'news', news: 'Opened share sheet.' });
            return 'native';
          } catch (e) {
            if ((e as Error)?.name === 'AbortError') return null;
          }
        }

        // Desktop: copy PNG to clipboard when supported, save locally as fallback, and open X composer.
        let copied = false;
        if (typeof ClipboardItem !== 'undefined' && navigator.clipboard?.write) {
          try {
            await navigator.clipboard.write([new ClipboardItem({ [file.type]: file })]);
            copied = true;
          } catch { /* clipboard denied or unsupported */ }
        }
        if (!copied) {
          const url = URL.createObjectURL(file);
          const a = document.createElement('a');
          a.href = url; a.download = file.name; a.click();
          setTimeout(() => URL.revokeObjectURL(url), 1000);
        }

        const intent = `https://x.com/intent/tweet?text=${encodeURIComponent(text)}`;
        window.open(intent, '_blank', 'noopener,noreferrer');
        store.send({ do: 'news', news: copied ? 'Copied keepsake. Paste it into your X post.' : 'Saved keepsake. Attach it to your X post.' });
        return copied ? 'copied' : 'saved';
      } catch {
        return null;
      }
    },
  };
  return box;
}

export const shoebox = createShoebox({ engine, pixelize: pixelizeScene });
