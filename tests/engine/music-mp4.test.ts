import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { clip } from '@/engine/clip';
import { mp4 } from '@/engine/mp4';
import { MUSIC_TRACK_LIST, parseM4a } from '@/engine/music';
import { LOOP } from '@/engine/types';

function readAudioFile(filename: string): ArrayBuffer {
  const buf = readFileSync(join(process.cwd(), 'public', 'audio', filename));
  return buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength);
}

describe('bundled warm celebration music & MP4 audio muxer', () => {
  it('parses every bundled 8.000s AAC-LC .m4a file cleanly', () => {
    for (const track of MUSIC_TRACK_LIST) {
      const filename = track.url.split('/').pop()!;
      const parsed = parseM4a(readAudioFile(filename));
      expect(parsed.sampleRate).toBe(48000);
      expect(parsed.channels).toBe(2);
      expect(parsed.samplesPerFrame).toBe(1024);
      expect(parsed.esds.length).toBeGreaterThan(16);
      expect(parsed.frames.length).toBeGreaterThanOrEqual(374);
      expect(parsed.frames.length).toBeLessThanOrEqual(375);
      expect(parsed.frames.every(f => f.length > 0)).toBe(true);
    }
  });

  it('muxes H.264 video + AAC-LC audio with faststart moov before mdat', async () => {
    const audio = parseM4a(readAudioFile('starlight.m4a'));
    const dummyAvcC = new Uint8Array([1, 0x64, 0, 0x28, 0xff, 0xe1, 0, 4, 0x67, 0x64, 0, 0x28, 1, 0, 2, 0x68, 0xee]);
    const dummyFrames = Array.from({ length: 240 }, (_, i) => ({
      data: new Uint8Array([0, 0, 0, 4, 0x65, i & 255, 0xaa, 0xbb]),
      key: i % 60 === 0,
    }));
    const blob = mp4({ width: 1080, height: 950, fps: 30, description: dummyAvcC, frames: dummyFrames, audio });
    const bytes = new Uint8Array(await blob.arrayBuffer());
    const ascii = Buffer.from(bytes).toString('latin1');

    const moovIdx = ascii.indexOf('moov');
    const mdatIdx = ascii.indexOf('mdat');
    expect(moovIdx).toBeGreaterThan(0);
    expect(mdatIdx).toBeGreaterThan(moovIdx);
    expect(ascii).toContain('vide');
    expect(ascii).toContain('soun');
    expect(ascii).toContain('mp4a');
    expect(ascii).toContain('esds');
  });

  it('keeps clip(0, bpm) === clip(LOOP, bpm) and applies subtle beat wobble while open', () => {
    for (const track of MUSIC_TRACK_LIST) {
      const start = clip(0, track.bpm);
      const end = clip(LOOP, track.bpm);
      expect(start.open).toBeCloseTo(end.open, 6);
      expect(start.x).toBeCloseTo(end.x, 6);
      expect(start.y).toBeCloseTo(end.y, 6);

      // Mid-clip with music differs subtly from silent clip (beat wobble active)
      const silentMid = clip(3.25, 0);
      const musicMid = clip(3.25, track.bpm);
      expect(Math.abs(musicMid.y - silentMid.y) + Math.abs(musicMid.x - silentMid.x)).toBeGreaterThan(0.005);
      // Wobble remains subtle (bounded within ±0.12)
      expect(Math.abs(musicMid.x - silentMid.x)).toBeLessThan(0.12);
      expect(Math.abs(musicMid.y - silentMid.y)).toBeLessThan(0.12);
    }
  });
});
