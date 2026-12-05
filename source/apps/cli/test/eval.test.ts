import { mkdirSync, mkdtempSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { nullLevel1, type ExtendedBill, type ImagePrep, type Provider } from '@bill/core';
import { runEval } from '../src/commands/eval.js';

const truth: ExtendedBill = {
  ...nullLevel1('KE'),
  tariff: 'A-1', units_consumed: 100,
  history: [{ month: '2026-01', units: 90, bill_amount: 1000, payment_amount: 1000, payment_date: null, status: null }],
  extras: { net_metering: { detected: false, evidence: [] }, fpa_reference_month: null, late_surcharges: [], meter_rows: [], printed_split: null, notes: [] },
};

describe('runEval', () => {
  it('scores a fake provider, writes run file and HISTORY row', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'eval-'));
    const gt = join(dir, 'gt'); const img = join(dir, 'img'); const runs = join(dir, 'runs');
    mkdirSync(gt); mkdirSync(img);
    writeFileSync(join(gt, 'KESC_0001.json'), JSON.stringify({ ...truth, _verified: { by: 'x', date: '2026-12-01' } }));
    writeFileSync(join(img, 'KESC_0001.png'), new Uint8Array([1, 2, 3]));
    const history = join(dir, 'HISTORY.md');
    writeFileSync(history, '| h |\n');
    // Model gets everything right except units_consumed, and history units.
    const answer = { ...truth, units_consumed: 99, history: [{ ...truth.history[0]!, units: 91 }] };
    const llm: Provider = {
      name: 'fake', model: 'fake/model:1',
      async generate() { return { text: JSON.stringify(answer), model: 'fake/model:1' }; },
    };
    const prep: ImagePrep = { async prepare(b: Uint8Array, m: string) { return { bytes: b, mime: m }; } } as unknown as ImagePrep;
    const out: string[] = [];
    const { run, runFile } = await runEval(
      { groundTruthDir: gt, imagesDir: img, runsDir: runs, historyFile: history, note: 'test' },
      { llm, prep, now: () => new Date('2026-12-05T10:00:00Z'), log: (s) => out.push(s), warn: () => {} },
    );
    expect(run.level1Pct).toBe(Math.round((17 / 18) * 1000) / 10);
    expect(run.historyPct).toBe(66.7);
    expect(run.perField.units_consumed).toEqual({ ok: 0, total: 1 });
    expect(runFile).toContain('fake_model_1');
    expect(readdirSync(runs)).toHaveLength(1);
    const saved = JSON.parse(readFileSync(runFile, 'utf8'));
    expect(saved.bills[0].level1).toHaveLength(18);
    expect(readFileSync(history, 'utf8')).toMatch(/\| 2026-12-05 \| extract\.v\d+ \| fake\/model:1 \| 94\.4 \| 66\.7 \| test \|/);
  });
});
