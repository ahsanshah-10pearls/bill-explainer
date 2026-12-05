import { UnreadableImageError, targetLongSide, type ImagePrep, type PreparedImage } from '@bill/core';

const UNREADABLE =
  "We couldn't read this image. If it's a HEIC photo, switch your camera to JPG or take a screenshot, then try again.";
const QUALITY = 0.85;

/** Browser image preparer: decode, rescale to targetLongSide, re-encode as JPEG via canvas. */
export const browserPrep: ImagePrep = {
  async prepare(bytes: Uint8Array, mime: string): Promise<PreparedImage> {
    let bitmap: ImageBitmap;
    try {
      bitmap = await createImageBitmap(new Blob([bytes as BlobPart], { type: mime }));
    } catch {
      throw new UnreadableImageError(UNREADABLE);
    }
    const scale = targetLongSide(Math.max(bitmap.width, bitmap.height)) / Math.max(bitmap.width, bitmap.height);
    const width = Math.max(1, Math.round(bitmap.width * scale));
    const height = Math.max(1, Math.round(bitmap.height * scale));
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new UnreadableImageError(UNREADABLE);
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, width, height);
    ctx.drawImage(bitmap, 0, 0, width, height);
    bitmap.close?.();
    const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, 'image/jpeg', QUALITY));
    if (!blob) throw new UnreadableImageError(UNREADABLE);
    return { bytes: new Uint8Array(await blob.arrayBuffer()), mime: 'image/jpeg', width, height };
  },
};
