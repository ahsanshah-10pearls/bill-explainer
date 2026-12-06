import { describe, expect, it } from 'vitest';
import { probeSize } from '../src/lib/imageSize';

/** JPEG with an optional Exif APP1 (orientation, byte order) then a SOF0 of w x h. */
function jpeg(w: number, h: number, orientation?: number, le = false, truncate = false, xmp = false): Uint8Array {
  const out: number[] = [0xff, 0xd8];
  if (orientation !== undefined) {
    const p16 = (v: number) => (le ? [v & 255, v >> 8] : [v >> 8, v & 255]);
    const p32 = (v: number) => (le ? [v, 0, 0, 0] : [0, 0, 0, v]);
    const tiff = [...(le ? [0x49, 0x49] : [0x4d, 0x4d]), ...p16(42), ...p32(8), ...p16(1),
      ...p16(0x0112), ...p16(3), ...p32(1), ...p16(orientation), 0, 0, ...p32(0)];
    const body = [0x45, 0x78, 0x69, 0x66, 0, 0, ...tiff];
    const seg = truncate ? body.slice(0, 14) : body;
    out.push(0xff, 0xe1, (seg.length + 2) >> 8, (seg.length + 2) & 255, ...seg);
  }
  if (xmp) {
    const x = [...'http://ns.adobe.com/xap/1.0/\0<x/>'].map((c) => c.charCodeAt(0));
    out.push(0xff, 0xe1, (x.length + 2) >> 8, (x.length + 2) & 255, ...x);
  }
  out.push(0xff, 0xc0, 0, 17, 8, h >> 8, h & 255, w >> 8, w & 255, 3, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0);
  return new Uint8Array(out);
}

describe('probeSize', () => {
  it('swaps axes for EXIF orientation 6 (both byte orders)', () => {
    expect(probeSize(jpeg(4000, 3000, 6))).toEqual({ width: 3000, height: 4000 });
    expect(probeSize(jpeg(4000, 3000, 8, true))).toEqual({ width: 3000, height: 4000 });
  });
  it('does not swap for orientation 1 or none', () => {
    expect(probeSize(jpeg(4000, 3000, 1))).toEqual({ width: 4000, height: 3000 });
    expect(probeSize(jpeg(4000, 3000))).toEqual({ width: 4000, height: 3000 });
  });
  it('keeps Exif orientation across a later XMP APP1', () => {
    expect(probeSize(jpeg(4000, 3000, 6, false, false, true))).toEqual({ width: 3000, height: 4000 });
  });
  it('survives a truncated APP1 segment', () => {
    expect(() => probeSize(jpeg(4000, 3000, 6, false, true))).not.toThrow();
    expect(probeSize(jpeg(4000, 3000, 6, false, true))).toEqual({ width: 4000, height: 3000 });
  });
  it('rejects PNGs without IHDR and zero dimensions', () => {
    const p = new Uint8Array(32);
    p.set([0x89, 0x50, 0x4e, 0x47]);
    expect(probeSize(p)).toBeNull();
    expect(probeSize(jpeg(0, 0))).toBeNull();
  });
});
