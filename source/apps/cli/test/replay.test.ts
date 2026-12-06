import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { CacheMissError, replayProviderFor, writeManifest, type SnapshotEntry } from '../src/llm/replay.js';
import { runEval } from '../src/commands/eval.js';
import { getPrompt, type ImagePrep } from '@bill/core';

const idPrep = { async prepare(b: Uint8Array, m: string) { return { bytes: b, mime: m }; } } as unknown as ImagePrep;
// Simulates a platform whose encoder produces different bytes.
const otherPrep = { async prepare(_b: Uint8Array, m: string) { return { bytes: new Uint8Array([9, 9, 9, 9]), mime: m }; } } as unknown as ImagePrep;

const truth = { provider: 'KE', tariff: null, sanctioned_load_kw: null, bill_month: null, reading_date: null, issue_date: null, due_date: null, previous_reading: null, current_reading: null, units_consumed: null, charges: [], total_charges: null, taxes: [], total_taxes: null, current_bill: null, arrears: null, payable_within_due_date: null, payable_after_due_date: null, history: [], extras: { net_metering: { detected: false, evidence: [] }, fpa_reference_month: null, late_surcharges: [], meter_rows: [], printed_split: null, notes: [] } };
const IMG = new Uint8Array([1, 2, 3]);
const sha = createHash('sha256').update(IMG).digest('hex');

function fixture() {
  const dir = mkdtempSync(join(tmpdir(), 'replay-'));
  const gt = join(dir, 'gt'); const img = join(dir, 'img'); const cache = join(dir, 'cache');
  mkdirSync(gt); mkdirSync(img); mkdirSync(cache);
  writeFileSync(join(gt, 'KESC_0001.json'), JSON.stringify({ ...truth, _verified: { by: 'x', date: 'd' } }));
  writeFileSync(join(img, 'KESC_0001.png'), IMG);
  writeManifest(cache, { model: 'm', prompt: getPrompt('extract').version });
  const opts = { groundTruthDir: gt, imagesDir: img, runsDir: join(dir, 'runs'), historyFile: join(dir, 'H.md'), noWrite: true };
  const entry = (over: Partial<SnapshotEntry> = {}) =>
    writeFileSync(join(cache, `KESC_0001.${getPrompt('extract').version}.json`), JSON.stringify({ billId: 'KESC_0001', promptVersion: getPrompt('extract').version, model: 'm', imageSha256: sha, responses: [{ text: JSON.stringify(truth), model: 'm' }], ...over }));
  const llm = { name: 'r', model: 'm', async generate() { throw new Error('no'); } };
  return { dir, cache, opts, entry, llm };
}

describe('eval --replay', () => {
  it('fails with "cache miss" when there is no snapshot entry', async () => {
    const f = fixture();
    await expect(runEval(f.opts, { llm: f.llm, llmFor: replayProviderFor(f.cache), prep: idPrep, log: () => {}, warn: () => {} })).rejects.toBeInstanceOf(CacheMissError);
  });

  it('fails with "cache miss" when the raw image hash differs', async () => {
    const f = fixture();
    f.entry({ imageSha256: 'deadbeef' });
    await expect(runEval(f.opts, { llm: f.llm, llmFor: replayProviderFor(f.cache), prep: idPrep, log: () => {}, warn: () => {} })).rejects.toThrow(/cache miss/);
  });

  it('hits regardless of the prepared image bytes (platform independent)', async () => {
    const f = fixture();
    f.entry();
    for (const prep of [idPrep, otherPrep]) {
      const { run } = await runEval(f.opts, { llm: f.llm, llmFor: replayProviderFor(f.cache), prep, log: () => {}, warn: () => {} });
      expect(run.bills[0]!.error).toBeUndefined();
      expect(run.level1Pct).toBe(100);
    }
  });

  const bad = { ...truth, previous_reading: 10, current_reading: 20, units_consumed: 99 }; // fails the readings check -> re-read call

  it('a miss on the re-read (second) call propagates instead of being swallowed', async () => {
    const f = fixture();
    f.entry({ responses: [{ text: JSON.stringify(bad), model: 'm' }] });
    await expect(runEval(f.opts, { llm: f.llm, llmFor: replayProviderFor(f.cache), prep: idPrep, log: () => {}, warn: () => {} })).rejects.toBeInstanceOf(CacheMissError);
  });

  it('replays both calls when the snapshot holds the re-read', async () => {
    const f = fixture();
    f.entry({ responses: [{ text: JSON.stringify(bad), model: 'm' }, { text: JSON.stringify({ units_consumed: 10 }), model: 'm' }] });
    const { run } = await runEval(f.opts, { llm: f.llm, llmFor: replayProviderFor(f.cache), prep: idPrep, log: () => {}, warn: () => {} });
    expect(run.bills[0]!.error).toBeUndefined();
  });

  it('fails when recorded responses are left unused (stale snapshot)', async () => {
    const f = fixture();
    f.entry({ responses: [{ text: JSON.stringify(truth), model: 'm' }, { text: '{}', model: 'm' }] });
    await expect(runEval(f.opts, { llm: f.llm, llmFor: replayProviderFor(f.cache), prep: idPrep, log: () => {}, warn: () => {} })).rejects.toThrow(/stale/);
  });

  it('CLI exits non-zero with "cache miss" and writes nothing', () => {
    const dir = mkdtempSync(join(tmpdir(), 'replay-'));
    const cwd = resolve(import.meta.dirname, '..');
    const r = spawnSync(process.execPath, ['--import', 'tsx', 'src/index.ts', 'eval', '--replay', '--cache-dir', join(dir, 'none'), '--bills', 'KESC_0004'], {
      cwd, encoding: 'utf8', env: { ...process.env, INIT_CWD: resolve(cwd, '../..') },
    });
    expect(r.status).not.toBe(0);
    expect(r.stderr).toMatch(/cache miss/);
  }, 60_000);
});
