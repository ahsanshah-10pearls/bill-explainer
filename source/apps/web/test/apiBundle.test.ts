import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
// @ts-expect-error plain .mjs build script
import { buildApi, OUT } from '../scripts/bundleApi.mjs';

describe('committed api/llm.js', () => {
  it('matches a fresh esbuild bundle byte for byte', async () => {
    expect(readFileSync(OUT as string, 'utf8')).toBe(await (buildApi as () => Promise<string>)());
  }, 60_000);
  it('contains no secrets', () => {
    const t = readFileSync(OUT as string, 'utf8');
    expect(t).not.toMatch(/AIza[0-9A-Za-z_-]{20,}/);
    expect(t).not.toMatch(/sk-or-v1-|gsk_[A-Za-z0-9]{20,}/);
    expect(t).not.toMatch(/^GEMINI_API_KEY\s*=/m);
  });
});
