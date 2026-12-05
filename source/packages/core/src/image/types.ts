/**
 * Long-side bounds for images sent to the model. Small scans and phone photos are upscaled
 * to minLongSide: the eval showed digit misreads on a 698px bill (565 vs printed 566).
 * Both the CLI (sharp) and browser (canvas) preparers must follow these limits.
 */
export const IMAGE_LIMITS = { minLongSide: 1600, maxLongSide: 2000 } as const;

/** Target long side for an image whose long side is `longSide`. */
export function targetLongSide(longSide: number): number {
  return Math.min(IMAGE_LIMITS.maxLongSide, Math.max(IMAGE_LIMITS.minLongSide, longSide));
}

export interface PreparedImage {
  bytes: Uint8Array;
  mime: 'image/jpeg';
  width: number;
  height: number;
}

export interface ImagePrep {
  prepare(bytes: Uint8Array, mime: string): Promise<PreparedImage>;
}
