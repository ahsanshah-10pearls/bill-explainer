import sharp from 'sharp';
import { UnreadableImageError, type ImagePrep } from '@bill/core';

export const sharpPrep: ImagePrep = {
  async prepare(bytes, _mime) {
    try {
      const { data, info } = await sharp(bytes)
        .rotate()
        .resize({ width: 2000, height: 2000, fit: 'inside', withoutEnlargement: true })
        .jpeg({ quality: 85 })
        .toBuffer({ resolveWithObject: true });
      return { bytes: new Uint8Array(data), mime: 'image/jpeg', width: info.width, height: info.height };
    } catch (e) {
      throw new UnreadableImageError(e instanceof Error ? e.message : 'Image is unreadable');
    }
  },
};
