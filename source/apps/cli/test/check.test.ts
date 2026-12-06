import { mkdtemp, readFile, writeFile, cp } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { execFileSync } from 'node:child_process';
import { nullLevel1 } from '@bill/core';
import { checkSubmission } from '../src/submission/check.js';
import { readLevel1Template, readLevel2Template, writeLevel1, writeLevel2 } from '../src/io/csv.js';

const fx = join(dirname(fileURLToPath(import.meta.url)), 'fixtures/submission');
const templates = join(fx, 'templates');

describe('checkSubmission', () => {
  it('accepts the good fixture', async () => {
    const r = await checkSubmission(join(fx, 'good'), templates);
    expect(r.errors).toEqual([]);
    expect(r.ok).toBe(true);
  });

  const cases: [string, string][] = [
    ['bad-rowcount', 'level1.csv has 1 rows, expected 2'],
    ['bad-order', 'row order differs from template'],
    ['bad-empty', 'empty answer at row'],
    ['bad-json', 'invalid JSON for'],
    ['bad-schema', 'schema error for'],
    ['bad-pii', 'possible identifier'],
    ['bad-env', '.env must not be committed'],
    ['bad-readme', 'README missing section: AI usage'],
  ];
  for (const [name, substr] of cases) {
    it(`${name} fails with "${substr}"`, async () => {
      const r = await checkSubmission(join(fx, name), templates);
      expect(r.ok).toBe(false);
      expect(r.errors.join('\n')).toContain(substr);
    });
  }
});

describe('csv file io', () => {
  it('round-trips and preserves template order', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'bill-'));
    const p1 = join(dir, 'level1.csv');
    await writeLevel1(p1, [{ bill_id: 'KESC_0008', json: nullLevel1('KE') }]);
    const raw = await readFile(p1, 'utf8');
    expect(raw.split('\n')[1]).toMatch(/^KESC_0008,"\{""provider"":""KE"",/);
    expect(raw.trim().split('\n')).toHaveLength(2);
    expect(await readLevel1Template(p1)).toEqual([{ bill_id: 'KESC_0008' }]);

    const p2 = join(dir, 'level2.csv');
    await writeLevel2(p2, [{ bill_id: 'A', question_id: 'Q1', question: 'q, x', answer: 'a\nb, c' }]);
    expect(await readFile(p2, 'utf8')).toContain('"a\nb, c"');
    expect(await readLevel2Template(p2)).toEqual([{ bill_id: 'A', question_id: 'Q1', question: 'q, x' }]);
    expect(await readLevel2Template(join(templates, 'level2.csv'))).toHaveLength(4);
  });
});

describe('.env check via git tracking', () => {
  // Strip inherited GIT_* vars: under a git hook, GIT_INDEX_FILE points at the real repo's index,
  // and `git add` in the temp repo would write into it.
  const cleanEnv = Object.fromEntries(Object.entries(process.env).filter(([k]) => !k.startsWith('GIT_')));
  const git = (cwd: string, ...a: string[]) => execFileSync('git', a, { cwd, stdio: 'pipe', env: cleanEnv });
  async function repo() {
    const dir = await mkdtemp(join(tmpdir(), 'bill-git-'));
    await cp(join(fx, 'good'), dir, { recursive: true });
    git(dir, 'init', '-q');
    await writeFile(join(dir, '.gitignore'), '.env\n');
    await writeFile(join(dir, 'source/.env'), 'K=v\n');
    return dir;
  }
  it('ignores an untracked, gitignored .env', async () => {
    const dir = await repo();
    const r = await checkSubmission(dir, templates);
    expect(r.errors.join('\n')).not.toContain('.env must not be committed');
    expect(r.ok).toBe(true);
  });
  it('flags a tracked .env', async () => {
    const dir = await repo();
    git(dir, 'add', '-f', 'source/.env');
    const r = await checkSubmission(dir, templates);
    expect(r.errors.join('\n')).toContain('.env must not be committed');
  });
});
