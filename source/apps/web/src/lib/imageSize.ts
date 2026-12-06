/** EXIF orientation (1-8) from an APP1 segment starting at `start` (the TIFF data follows "Exif\0\0"). Bounds-checked. */
function exifOrientation(b: Uint8Array, start: number, end: number): number | null {
  const lim = Math.min(end, b.length);
  const t = start + 6; // TIFF header
  if (t + 8 > lim) return null;
  if (!(b[start] === 0x45 && b[start + 1] === 0x78 && b[start + 2] === 0x69 && b[start + 3] === 0x66
    && b[start + 4] === 0 && b[start + 5] === 0)) return null;
  const le = b[t] === 0x49 && b[t + 1] === 0x49;
  if (!le && !(b[t] === 0x4d && b[t + 1] === 0x4d)) return null;
  const r16 = (i: number) => (i + 2 > lim ? -1 : le ? b[i]! | (b[i + 1]! << 8) : (b[i]! << 8) | b[i + 1]!);
  const r32 = (i: number) =>
    i + 4 > lim ? -1 : le
      ? (b[i]! | (b[i + 1]! << 8) | (b[i + 2]! << 16) | (b[i + 3]! << 24)) >>> 0
      : ((b[i]! << 24) | (b[i + 1]! << 16) | (b[i + 2]! << 8) | b[i + 3]!) >>> 0;
  const ifd = r32(t + 4);
  if (ifd < 0) return null;
  const count = r16(t + ifd);
  if (count < 0) return null;
  for (let n = 0; n < count; n++) {
    const e = t + ifd + 2 + n * 12;
    if (r16(e) === 0x0112) {
      const v = r16(e + 8);
      return v >= 1 && v <= 8 ? v : 1;
    }
    if (e + 12 > lim) break;
  }
  return null;
}

/**
 * Read oriented width/height from a PNG or JPEG header without decoding pixels. Null when unknown.
 * JPEG EXIF orientation 5-8 swaps the axes, matching createImageBitmap's default 'from-image' output.
 */
export function probeSize(b: Uint8Array): { width: number; height: number } | null {
  const u32 = (i: number) => (((b[i] ?? 0) << 24) | ((b[i + 1] ?? 0) << 16) | ((b[i + 2] ?? 0) << 8) | (b[i + 3] ?? 0)) >>> 0;
  const u16 = (i: number) => ((b[i] ?? 0) << 8) | (b[i + 1] ?? 0);
  const valid = (width: number, height: number) => (width > 0 && height > 0 ? { width, height } : null);
  if (b.length > 24 && b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47) {
    if (!(b[12] === 0x49 && b[13] === 0x48 && b[14] === 0x44 && b[15] === 0x52)) return null;
    return valid(u32(16), u32(20));
  }
  if (b[0] === 0xff && b[1] === 0xd8) {
    let i = 2;
    let orientation = 1;
    while (i + 9 < b.length) {
      if (b[i] !== 0xff) { i++; continue; }
      const m = b[i + 1]!;
      if (m === 0xff) { i++; continue; }
      if (m === 0xe1) orientation = exifOrientation(b, i + 4, i + 2 + u16(i + 2)) ?? orientation;
      if (m >= 0xc0 && m <= 0xcf && m !== 0xc4 && m !== 0xc8 && m !== 0xcc) {
        const h = u16(i + 5);
        const w = u16(i + 7);
        return orientation >= 5 ? valid(h, w) : valid(w, h);
      }
      i += 2 + u16(i + 2);
    }
  }
  return null;
}
