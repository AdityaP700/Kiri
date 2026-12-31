import type { AudioTrack } from './mp4';

export type MusicTrackId = 'none' | 'starlight' | 'heartwarming' | 'morning' | 'wish';
export type PlayableMusicId = Exclude<MusicTrackId, 'none'>;

export interface MusicTrack {
  id: PlayableMusicId;
  name: string;
  mood: string;
  /** Measured tempo in BPM, used to sync the subtle keepsake wobble inside the 8s clip. */
  bpm: number;
  /** Same-origin self-hosted 8.000s AAC-LC loop. */
  url: string;
}

export const MUSIC_TRACKS: Readonly<Record<PlayableMusicId, MusicTrack>> = {
  starlight: {
    id: 'starlight',
    name: 'Starlight',
    mood: 'Warm strings & chimes',
    bpm: 72,
    url: '/audio/starlight.m4a',
  },
  heartwarming: {
    id: 'heartwarming',
    name: 'Heartwarming',
    mood: 'Flowing warm piano',
    bpm: 82,
    url: '/audio/heartwarming.m4a',
  },
  morning: {
    id: 'morning',
    name: 'Morning',
    mood: 'Tender acoustic piano',
    bpm: 98,
    url: '/audio/morning.m4a',
  },
  wish: {
    id: 'wish',
    name: 'Bright Wish',
    mood: 'Joyful celebration',
    bpm: 120,
    url: '/audio/wish.m4a',
  },
};

export const MUSIC_TRACK_LIST: readonly MusicTrack[] = [
  MUSIC_TRACKS.starlight,
  MUSIC_TRACKS.heartwarming,
  MUSIC_TRACKS.morning,
  MUSIC_TRACKS.wish,
];

interface BoxSlice { type: string; start: number; end: number }

function readU32(view: DataView, at: number): number {
  return view.getUint32(at, false);
}

function readType(bytes: Uint8Array, at: number): string {
  return String.fromCharCode(bytes[at], bytes[at + 1], bytes[at + 2], bytes[at + 3]);
}

function iterBoxes(bytes: Uint8Array, view: DataView, from: number, to: number): BoxSlice[] {
  const out: BoxSlice[] = [];
  let at = from;
  while (at + 8 <= to) {
    let size = readU32(view, at);
    const type = readType(bytes, at + 4);
    let header = 8;
    if (size === 1 && at + 16 <= to) {
      size = Number(view.getBigUint64(at + 8, false));
      header = 16;
    } else if (size === 0) {
      size = to - at;
    }
    if (size < header || at + size > to) break;
    out.push({ type, start: at + header, end: at + size });
    at += size;
  }
  return out;
}

function findBox(bytes: Uint8Array, view: DataView, from: number, to: number, name: string): BoxSlice | null {
  return iterBoxes(bytes, view, from, to).find(b => b.type === name) ?? null;
}

/**
 * Extracts raw AAC-LC frames and the esds AudioSpecificConfig from a self-hosted .m4a file
 * so mp4() can mux audio with zero runtime re-encoding and zero external dependencies.
 */
export function parseM4a(buffer: ArrayBuffer): AudioTrack {
  const bytes = new Uint8Array(buffer);
  const view = new DataView(buffer);
  const moov = findBox(bytes, view, 0, bytes.length, 'moov');
  if (!moov) throw new Error('m4a missing moov box');
  const trak = findBox(bytes, view, moov.start, moov.end, 'trak');
  if (!trak) throw new Error('m4a missing trak box');
  const mdia = findBox(bytes, view, trak.start, trak.end, 'mdia');
  if (!mdia) throw new Error('m4a missing mdia box');

  // Sample rate from mdhd
  let sampleRate = 48000;
  const mdhd = findBox(bytes, view, mdia.start, mdia.end, 'mdhd');
  if (mdhd) {
    const version = bytes[mdhd.start];
    sampleRate = version === 1
      ? readU32(view, mdhd.start + 20)
      : readU32(view, mdhd.start + 12);
  }

  const minf = findBox(bytes, view, mdia.start, mdia.end, 'minf');
  if (!minf) throw new Error('m4a missing minf box');
  const stbl = findBox(bytes, view, minf.start, minf.end, 'stbl');
  if (!stbl) throw new Error('m4a missing stbl box');

  // Channels and esds from stsd -> mp4a -> esds
  const stsd = findBox(bytes, view, stbl.start, stbl.end, 'stsd');
  if (!stsd) throw new Error('m4a missing stsd box');
  const mp4a = findBox(bytes, view, stsd.start + 8, stsd.end, 'mp4a');
  if (!mp4a) throw new Error('m4a missing mp4a box');
  const channels = view.getUint16(mp4a.start + 16, false) || 2;
  const esdsBox = findBox(bytes, view, mp4a.start + 28, mp4a.end, 'esds');
  if (!esdsBox) throw new Error('m4a missing esds box');
  const esds = bytes.slice(esdsBox.start, esdsBox.end);

  // Samples per frame from stts (default 1024 for AAC-LC)
  let samplesPerFrame = 1024;
  const stts = findBox(bytes, view, stbl.start, stbl.end, 'stts');
  if (stts && readU32(view, stts.start + 4) >= 1) {
    samplesPerFrame = readU32(view, stts.start + 12) || 1024;
  }

  // Sample sizes from stsz
  const stsz = findBox(bytes, view, stbl.start, stbl.end, 'stsz');
  if (!stsz) throw new Error('m4a missing stsz box');
  const uniformSize = readU32(view, stsz.start + 4);
  const sampleCount = readU32(view, stsz.start + 8);
  const sizes: number[] = new Array(sampleCount);
  for (let i = 0; i < sampleCount; i++) {
    sizes[i] = uniformSize > 0 ? uniformSize : readU32(view, stsz.start + 12 + i * 4);
  }

  // Chunk offsets from stco or co64
  const chunkOffsets: number[] = [];
  const stco = findBox(bytes, view, stbl.start, stbl.end, 'stco');
  const co64 = findBox(bytes, view, stbl.start, stbl.end, 'co64');
  if (stco) {
    const count = readU32(view, stco.start + 4);
    for (let i = 0; i < count; i++) chunkOffsets.push(readU32(view, stco.start + 8 + i * 4));
  } else if (co64) {
    const count = readU32(view, co64.start + 4);
    for (let i = 0; i < count; i++) chunkOffsets.push(Number(view.getBigUint64(co64.start + 8 + i * 8, false)));
  } else {
    throw new Error('m4a missing stco/co64 box');
  }

  // Sample-to-chunk map from stsc
  const stsc = findBox(bytes, view, stbl.start, stbl.end, 'stsc');
  if (!stsc) throw new Error('m4a missing stsc box');
  const stscCount = readU32(view, stsc.start + 4);
  const stscEntries: { firstChunk: number; samplesPerChunk: number }[] = [];
  for (let i = 0; i < stscCount; i++) {
    stscEntries.push({
      firstChunk: readU32(view, stsc.start + 8 + i * 12),
      samplesPerChunk: readU32(view, stsc.start + 12 + i * 12),
    });
  }

  const frames: Uint8Array<ArrayBuffer>[] = [];
  let sampleIdx = 0;
  for (let c = 0; c < chunkOffsets.length && sampleIdx < sampleCount; c++) {
    const chunkNum = c + 1;
    let spc = stscEntries[0]?.samplesPerChunk ?? 1;
    for (let e = 0; e < stscEntries.length; e++) {
      if (chunkNum >= stscEntries[e].firstChunk) spc = stscEntries[e].samplesPerChunk;
      else break;
    }
    let offset = chunkOffsets[c];
    for (let k = 0; k < spc && sampleIdx < sampleCount; k++) {
      const sz = sizes[sampleIdx++];
      if (offset + sz <= bytes.length) {
        frames.push(bytes.slice(offset, offset + sz));
      }
      offset += sz;
    }
  }

  // Clamp cleanly to exact 8.000s (ceil(8 * sampleRate / samplesPerFrame) = 375 @ 48 kHz)
  const maxFrames = Math.ceil((8 * sampleRate) / samplesPerFrame);
  return {
    sampleRate,
    channels,
    samplesPerFrame,
    esds,
    frames: frames.slice(0, maxFrames),
  };
}

export interface LoadedMusic {
  track: MusicTrack;
  raw: ArrayBuffer;
  audio: AudioTrack;
}

const cache = new Map<PlayableMusicId, Promise<LoadedMusic>>();

/** Fetches and parses a self-hosted .m4a loop (cached in memory, never leaves origin). */
export function loadMusicTrack(id: PlayableMusicId): Promise<LoadedMusic> {
  let pending = cache.get(id);
  if (!pending) {
    const track = MUSIC_TRACKS[id];
    pending = fetch(track.url)
      .then(r => {
        if (!r.ok) throw new Error(`music ${id} failed (${r.status})`);
        return r.arrayBuffer();
      })
      .then(raw => ({ track, raw, audio: parseM4a(raw) }));
    pending.catch(() => cache.delete(id));
    cache.set(id, pending);
  }
  return pending;
}
