import { mkdirSync, mkdtempSync, readFileSync, writeFileSync, existsSync, readdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { memoryCache, nullLevel1, withCache, type ExtendedBill, type ImagePrep, type LlmRequest, type Provider } from '@bill/core';
import { AllBillsFailedError } from '../src/commands/eval.js';
import { runGenerate } from '../src/commands/generate.js';

const bill: ExtendedBill = {
  ...nullLevel1('KE'),
  tariff: 'A-1', units_consumed: 100,
  history: [{ month: '2026-01', units: 90, bill_amount: 1000, payment_amount: 1000, payment_date: null, status: null }],
  extras: { net_metering: { detected: false, evidence: [] }, fpa_reference_month: null, late_surcharges: [], meter_rows: [], printed_split: null, notes: [] },
};
const prep = { async prepare(b: Uint8Array, m: string) { return { bytes: b, mime: m }; } } as unknown as ImagePrep;

const QIDS = Array.from({ length: 12 }, (_, i) => `Q${i + 1}`);

function setup(ids: string[], exts: string[]) {
  const dir = mkdtempSync(join(tmpdir(), 'gen-'));
  const bills = join(dir, 'bills'); const templates = join(dir, 'csv'); const out = join(dir, 'output'); const logs = join(dir, 'logs');
  mkdirSync(bills); mkdirSync(templates);
  ids.forEach((id, i) => writeFileSync(join(bills, id + exts[i]), new Uint8Array([1, 2, 3])));
  writeFileSync(join(templates, 'level1.csv'), 'bill_id,json\n' + ids.map((id) => `${id},`).join('\n') + '\n');
  writeFileSync(
    join(templates, 'level2.csv'),
    'bill_id,question_id,question,answer\n' + ids.flatMap((id) => QIDS.map((q) => `${id},${q},Question ${q}?,`)).join('\n') + '\n',
  );
  return { dir, opts: { billsDir: bills, templatesDir: templates, outDir: out, logsDir: logs } };
}

function fakeLlm(opts: { failExtractionWhen?: (req: LlmRequest) => boolean; failAnswer?: boolean } = {}) {
  const calls: LlmRequest[] = [];
  const llm: Provider = {
    name: 'fake', model: 'fake/m',
    async generate(req) {
      calls.push(req);
      if (req.promptVersion.startsWith('extract')) {
        if (opts.failExtractionWhen?.(req)) throw new Error('boom');
        return { text: JSON.stringify(bill), model: 'fake/m' };
      }
      if (opts.failAnswer) throw new Error('answer boom');
      return { text: JSON.stringify(Object.fromEntries(QIDS.map((q) => [q, `Answer ${q}`]))), model: 'fake/m' };
    },
  };
  return { llm, calls };
}
const quiet = { log: () => {}, warn: () => {}, now: () => new Date('2026-12-05T10:00:00Z') };
const rows = (p: string) => readFileSync(p, 'utf8').trim().split('\n');

describe('runGenerate', () => {
  it('writes 2 json rows and 24 answer rows in template order; accepts png/jpg/jpeg', async () => {
    const { opts } = setup(['KESC_0001', 'LESCO_0002'], ['.png', '.jpeg']);
    const { llm } = fakeLlm();
    const r = await runGenerate(opts, { llm, prep, ...quiet });
    expect(r.failedExtraction).toEqual([]);
    const l1 = rows(join(opts.outDir, 'level1.csv'));
    expect(l1).toHaveLength(3);
    expect(l1[1]).toMatch(/^KESC_0001,/);
    expect(l1[2]).toMatch(/^LESCO_0002,/);
    const l2 = readFileSync(join(opts.outDir, 'level2.csv'), 'utf8');
    expect(l2.match(/Answer Q\d+/g)).toHaveLength(24);
    expect(l2.indexOf('KESC_0001,Q1')).toBeLessThan(l2.indexOf('LESCO_0002,Q1'));
    expect(readdirSync(opts.outDir).sort()).toEqual(['level1.csv', 'level2.csv']);
    const logFile = readdirSync(opts.logsDir).find((f) => f.startsWith('generate-'))!;
    const rep = JSON.parse(readFileSync(join(opts.logsDir, logFile), 'utf8'));
    expect(rep.bills.KESC_0001.warnings).toBeInstanceOf(Array);
    expect(rep.failures).toEqual([]);
  });

  it('uses null level1 and unreadable answers when one extraction fails', async () => {
    const { opts } = setup(['KESC_0001', 'LESCO_0002'], ['.png', '.jpg']);
    let n = 0;
    const { llm } = fakeLlm({ failExtractionWhen: () => ++n > 1 && n < 10 }); // second bill's extraction calls all fail
    const errs: string[] = [];
    const r = await runGenerate(opts, { llm, prep, ...quiet, warn: (s) => errs.push(s) });
    expect(r.failedExtraction).toEqual(['LESCO_0002']);
    expect(errs.some((e) => e.includes('LESCO_0002'))).toBe(true);
    const l1 = readFileSync(join(opts.outDir, 'level1.csv'), 'utf8');
    expect(l1).toContain('LESCO_0002');
    expect(JSON.parse(rows(join(opts.outDir, 'level1.csv'))[2]!.replace(/^LESCO_0002,/, '').replace(/^"|"$/g, '').replace(/""/g, '"'))).toEqual(nullLevel1('LESCO'));
    const l2 = readFileSync(join(opts.outDir, 'level2.csv'), 'utf8');
    expect(l2.match(/I couldn't read this bill clearly enough to answer this question\./g)).toHaveLength(12);
    expect(l2.match(/Answer Q\d+/g)).toHaveLength(12);
  });

  it('answering failure yields fallback answers but keeps extraction', async () => {
    const { opts } = setup(['KESC_0001'], ['.png']);
    const { llm } = fakeLlm({ failAnswer: true });
    const r = await runGenerate(opts, { llm, prep, ...quiet });
    expect(r.failedAnswering).toEqual(['KESC_0001']);
    expect(r.failedExtraction).toEqual([]);
    const l2 = readFileSync(join(opts.outDir, 'level2.csv'), 'utf8');
    expect(l2.match(/I couldn't produce an answer for this question from the bill\./g)).toHaveLength(12);
  });

  it('throws and writes nothing when every extraction fails', async () => {
    const { opts } = setup(['KESC_0001', 'LESCO_0002'], ['.png', '.png']);
    const { llm } = fakeLlm({ failExtractionWhen: () => true });
    await expect(runGenerate(opts, { llm, prep, ...quiet })).rejects.toBeInstanceOf(AllBillsFailedError);
    expect(existsSync(opts.outDir)).toBe(false);
  });

  it('a second run with the same cache makes 0 LLM calls', async () => {
    const { opts } = setup(['KESC_0001', 'LESCO_0002'], ['.png', '.jpg']);
    const { llm, calls } = fakeLlm();
    const cached = withCache(llm, memoryCache());
    await runGenerate(opts, { llm: cached, prep, ...quiet });
    const first = calls.length;
    expect(first).toBeGreaterThan(0);
    await runGenerate(opts, { llm: cached, prep, ...quiet });
    expect(calls.length).toBe(first);
  });

  it('errors when a bill image is missing', async () => {
    const { opts } = setup(['KESC_0001'], ['.png']);
    writeFileSync(join(opts.templatesDir, 'level1.csv'), 'bill_id,json\nKESC_0001,\nKESC_0009,\n');
    const { llm } = fakeLlm();
    await expect(runGenerate(opts, { llm, prep, ...quiet })).resolves.toMatchObject({ failedExtraction: ['KESC_0009'] });
  });
});
