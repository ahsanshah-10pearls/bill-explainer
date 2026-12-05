import { describe, expect, it } from 'vitest';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

const walk = (d: string): string[] =>
  readdirSync(d).flatMap((f) => (statSync(join(d, f)).isDirectory() ? walk(join(d, f)) : [join(d, f)]));

describe('no secrets in the client', () => {
  it('src/ never reads env vars or key names', () => {
    const root = new URL('../src', import.meta.url).pathname;
    for (const f of walk(root)) {
      const t = readFileSync(f, 'utf8');
      expect(t, f).not.toMatch(/import\.meta\.env|process\.env|API_KEY/);
    }
  });
});
