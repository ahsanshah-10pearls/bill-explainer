import { probeSize } from './imageSize';
import { UnreadableImageError, IMAGE_LIMITS, targetLongSide, type ImagePrep, type PreparedImage } from '@bill/core';

const UNREADABLE =
  "We couldn't read this image. If it's a HEIC photo, switch your camera to JPG or take a screenshot, then try again.";
const QUALITY = 0.85;

/** Browser image preparer: decode, rescale to targetLongSide, re-encode as JPEG via canvas. */
export const browserPrep: ImagePrep = {
  async prepare(bytes: Uint8Array, mime: string): Promise<PreparedImage> {
    const blob = new Blob([bytes as BlobPart], { type: mime });
    // Probe the header first so huge photos are decoded straight to their target size
    // (a 48 MP RGBA bitmap is ~190 MB) instead of being fully decoded and then shrunk.
    const dims = probeSize(bytes);
    const long = dims ? Math.max(dims.width, dims.height) : 0;
    let opts: ImageBitmapOptions | undefined;
    if (dims && long > IMAGE_LIMITS.maxLongSide) {
      const k = targetLongSide(long) / long;
      opts = {
        resizeWidth: Math.max(1, Math.round(dims.width * k)),
        resizeHeight: Math.max(1, Math.round(dims.height * k)),
        resizeQuality: 'high',
      };
    }
    let bitmap: ImageBitmap;
    try {
      bitmap = opts ? await createImageBitmap(blob, opts) : await createImageBitmap(blob);
    } catch {
      throw new UnreadableImageError(UNREADABLE);
    }
    try {
      return await encode(bitmap);
    } catch {
      throw new UnreadableImageError(UNREADABLE);
    } finally {
      bitmap.close?.();
    }
  },
};

async function encode(bitmap: ImageBitmap): Promise<PreparedImage> {
  {
    const long = Math.max(bitmap.width, bitmap.height);
    const scale = targetLongSide(long) / long;
    const width = Math.max(1, Math.round(bitmap.width * scale));
    const height = Math.max(1, Math.round(bitmap.height * scale));
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('no canvas');
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, width, height);
    ctx.drawImage(bitmap, 0, 0, width, height);
    const out = await new Promise<Blob | null>((r) => canvas.toBlob(r, 'image/jpeg', QUALITY));
    if (!out) throw new Error('encode failed');
    return { bytes: new Uint8Array(await out.arrayBuffer()), mime: 'image/jpeg', width, height };
  }
}
