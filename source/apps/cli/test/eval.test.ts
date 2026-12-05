import { mkdirSync, mkdtempSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { nullLevel1, type ExtendedBill, type ImagePrep, type Provider } from '@bill/core';
import { AllBillsFailedError, runEval } from '../src/commands/eval.js';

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

  function setup(n: number) {
    const dir = mkdtempSync(join(tmpdir(), 'eval-'));
    const gt = join(dir, 'gt'); const img = join(dir, 'img'); const runs = join(dir, 'runs');
    mkdirSync(gt); mkdirSync(img);
    for (let i = 1; i <= n; i++) {
      writeFileSync(join(gt, `KESC_000${i}.json`), JSON.stringify({ ...truth, _verified: { by: 'x', date: 'd' } }));
      writeFileSync(join(img, `KESC_000${i}.png`), new Uint8Array([1]));
    }
    const history = join(dir, 'HISTORY.md');
    writeFileSync(history, '| h |\n');
    return { gt, img, runs, history };
  }
  const prep = { async prepare(b: Uint8Array, m: string) { return { bytes: b, mime: m }; } } as unknown as ImagePrep;
  const good = JSON.stringify(truth);

  it('aborts without writing when every bill errors', async () => {
    const { gt, img, runs, history } = setup(2);
    const llm: Provider = { name: 'f', model: 'm', async generate() { throw new Error('no api key'); } };
    await expect(runEval({ groundTruthDir: gt, imagesDir: img, runsDir: runs, historyFile: history }, { llm, prep, log: () => {}, warn: () => {} }))
      .rejects.toBeInstanceOf(AllBillsFailedError);
    expect(readFileSync(history, 'utf8')).toBe('| h |\n');
    expect(() => readdirSync(runs)).toThrow();
  });

  it('records partial failures with an errored note', async () => {
    const { gt, img, runs, history } = setup(2);
    let n = 0;
    const llm: Provider = { name: 'f', model: 'm', async generate() { if (n++ === 0) throw new Error('boom'); return { text: good, model: 'm' }; } };
    const { run } = await runEval({ groundTruthDir: gt, imagesDir: img, runsDir: runs, historyFile: history, note: 'n' }, { llm, prep, log: () => {}, warn: () => {} });
    expect(run.note).toBe('n; 1 errored');
    expect(readFileSync(history, 'utf8')).toContain('1 errored');
    expect(readdirSync(runs)).toHaveLength(1);
  });
});
