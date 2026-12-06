import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { spawnSync } from 'node:child_process';
import { describe, expect, it } from 'vitest';
import { replayProvider } from '../src/llm/replay.js';
import { runEval } from '../src/commands/eval.js';
import type { ImagePrep } from '@bill/core';

const prep = { async prepare(b: Uint8Array, m: string) { return { bytes: b, mime: m }; } } as unknown as ImagePrep;

describe('eval --replay', () => {
  it('replayProvider fails with "cache miss" on an empty cache', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'replay-'));
    const p = replayProvider(dir);
    await expect(p.generate({ system: 's', parts: [{ text: 'x' }], promptVersion: 'extract.v2' })).rejects.toThrow(/cache miss/);
  });

  it('runEval propagates a cache miss instead of scoring it as a wrong bill', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'replay-'));
    const gt = join(dir, 'gt'); const img = join(dir, 'img');
    mkdirSync(gt); mkdirSync(img);
    const truth = { provider: 'KE', tariff: null, sanctioned_load_kw: null, bill_month: null, reading_date: null, issue_date: null, due_date: null, previous_reading: null, current_reading: null, units_consumed: null, charges: [], total_charges: null, taxes: [], total_taxes: null, current_bill: null, arrears: null, payable_within_due_date: null, payable_after_due_date: null, history: [], extras: { net_metering: { detected: false, evidence: [] }, fpa_reference_month: null, late_surcharges: [], meter_rows: [], printed_split: null, notes: [] }, _verified: { by: 'x', date: 'd' } };
    writeFileSync(join(gt, 'KESC_0001.json'), JSON.stringify(truth));
    writeFileSync(join(img, 'KESC_0001.png'), new Uint8Array([1]));
    await expect(
      runEval({ groundTruthDir: gt, imagesDir: img, runsDir: join(dir, 'runs'), historyFile: join(dir, 'H.md'), noWrite: true },
        { llm: replayProvider(join(dir, 'empty')), prep, log: () => {}, warn: () => {} }),
    ).rejects.toThrow(/cache miss/);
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
