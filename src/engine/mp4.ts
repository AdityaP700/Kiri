// Writes one silent H.264 track into an MP4 file, index first, so chat apps can play it straight away.

export interface Track {
  width: number; height: number; fps: number;
  /** The avcC record the encoder hands over. */
  description: Uint8Array;
  color?: VideoColorSpaceInit | null;
  /** One encoded picture per frame, in order. */
  frames: { data: Uint8Array<ArrayBuffer>; key: boolean }[];
}

type Bytes = Uint8Array<ArrayBuffer>;
const u16 = (...v: number[]) => v.flatMap(x => [x >>> 8 & 255, x & 255]);
const u32 = (...v: number[]) => v.flatMap(x => [x >>> 24 & 255, x >>> 16 & 255, x >>> 8 & 255, x & 255]);
const chars = (s: string) => [...s].map(c => c.charCodeAt(0));

function box(name: string, ...parts: (number[] | Uint8Array)[]): Bytes {
  const size = 8 + parts.reduce((n, p) => n + p.length, 0), out = new Uint8Array(size);
  out.set([...u32(size), ...chars(name)]);
  let at = 8; for (const p of parts) { out.set(p, at); at += p.length; }
  return out;
}

const MATRIX = u32(0x10000, 0, 0, 0, 0x10000, 0, 0, 0, 0x40000000);
const PRIMARIES: Record<string, number> = { bt709: 1, bt470bg: 5, smpte170m: 6 };
const TRANSFER: Record<string, number> = { bt709: 1, smpte170m: 6, 'iec61966-2-1': 13 };
const COEFFICIENTS: Record<string, number> = { rgb: 0, bt709: 1, bt470bg: 5, smpte170m: 6 };

export function mp4({ width, height, fps, description, color, frames }: Track): Blob {
  const scale = fps * 512, length = frames.length * 512;
  const keys = frames.flatMap((f, i) => f.key ? [i + 1] : []);
  const colr = color ? [box('colr', chars('nclx'), u16(PRIMARIES[color.primaries ?? ''] ?? 2, TRANSFER[color.transfer ?? ''] ?? 2, COEFFICIENTS[color.matrix ?? ''] ?? 2), [color.fullRange ? 128 : 0])] : [];
  const avc1 = box('avc1', [0, 0, 0, 0, 0, 0, ...u16(1), ...new Array<number>(16).fill(0), ...u16(width, height), ...u32(0x480000, 0x480000, 0), ...u16(1), ...new Array<number>(32).fill(0), ...u16(24, 0xffff)],
    box('avcC', description), ...colr);
  const ftyp = box('ftyp', chars('isom'), u32(512), chars('isomiso2avc1mp41'));
  const moov = (first: number) => box('moov',
    box('mvhd', u32(0, 0, 0, scale, length, 0x10000), u16(0x100, 0), u32(0, 0), MATRIX, u32(0, 0, 0, 0, 0, 0, 2)),
    box('trak',
      box('tkhd', u32(3, 0, 0, 1, 0, length, 0, 0, 0, 0), MATRIX, u32(width * 65536, height * 65536)),
      box('mdia',
        box('mdhd', u32(0, 0, 0, scale, length), u16(0x55c4, 0)),
        box('hdlr', u32(0, 0), chars('vide'), u32(0, 0, 0), chars('Shoebox'), [0]),
        box('minf',
          box('vmhd', u32(1, 0, 0)),
          box('dinf', box('dref', u32(0, 1), box('url ', u32(1)))),
          box('stbl',
            box('stsd', u32(0, 1), avc1),
            box('stts', u32(0, 1, frames.length, 512)),
            box('stss', u32(0, keys.length, ...keys)),
            box('stsc', u32(0, 1, 1, frames.length, 1)),
            box('stsz', u32(0, 0, frames.length, ...frames.map(f => f.data.length))),
            box('stco', u32(0, 1, first)))))));
  const head = ftyp.length + moov(0).length, body = frames.reduce((n, f) => n + f.data.length, 0);
  return new Blob([ftyp, moov(head + 8), new Uint8Array([...u32(body + 8), ...chars('mdat')]), ...frames.map(f => f.data)], { type: 'video/mp4' });
}
