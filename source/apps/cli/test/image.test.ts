import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { UnreadableImageError } from '@bill/core';
import { sharpPrep } from '../src/image/sharp.js';

const bill = (name: string) =>
  new Uint8Array(readFileSync(fileURLToPath(new URL(`../../../../data/train/bills/${name}`, import.meta.url))));

describe('sharpPrep', () => {
  it('downsizes large png to <=2000 jpeg', async () => {
    const out = await sharpPrep.prepare(bill('KESC_0008.png'), 'image/png');
    expect(out.mime).toBe('image/jpeg');
    expect(Math.max(out.width, out.height)).toBeLessThanOrEqual(2000);
    expect(out.bytes[0]).toBe(0xff);
  });
  it('does not upscale small images', async () => {
    const out = await sharpPrep.prepare(bill('IESCO_0004.jpg'), 'image/jpeg');
    expect(out.width).toBe(698);
  });
  it('throws UnreadableImageError for non-images', async () => {
    await expect(sharpPrep.prepare(new TextEncoder().encode('hello'), 'text/plain')).rejects.toBeInstanceOf(
      UnreadableImageError,
    );
  });
});
