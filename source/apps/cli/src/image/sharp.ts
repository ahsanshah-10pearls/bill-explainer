import sharp from 'sharp';
import { UnreadableImageError, targetLongSide, type ImagePrep } from '@bill/core';

export const sharpPrep: ImagePrep = {
  async prepare(bytes, _mime) {
    try {
      const rotated = sharp(bytes).rotate();
      const meta = await rotated.metadata();
      const long = Math.max(meta.width ?? 0, meta.height ?? 0);
      const side = targetLongSide(long);
      const { data, info } = await rotated
        .resize({ width: side, height: side, fit: 'inside', kernel: 'lanczos3' })
        .jpeg({ quality: 85 })
        .toBuffer({ resolveWithObject: true });
      return { bytes: new Uint8Array(data), mime: 'image/jpeg', width: info.width, height: info.height };
    } catch (e) {
      throw new UnreadableImageError(e instanceof Error ? e.message : 'Image is unreadable');
    }
  },
};
