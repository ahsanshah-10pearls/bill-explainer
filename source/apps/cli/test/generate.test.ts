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

function fakeLlm(opts: { failExtractionWhen?: (req: LlmRequest) => boolean; failAnswer?: boolean; extractModel?: string; answerModel?: string } = {}) {
  const calls: LlmRequest[] = [];
  const llm: Provider = {
    name: 'fake', model: 'fake/m',
    async generate(req) {
      calls.push(req);
      if (req.promptVersion.startsWith('extract')) {
        if (opts.failExtractionWhen?.(req)) throw new Error('boom');
        return { text: JSON.stringify(bill), model: opts.extractModel ?? 'fake/m' };
      }
      if (opts.failAnswer) throw new Error('answer boom');
      return { text: JSON.stringify(Object.fromEntries(QIDS.map((q) => [q, `Answer ${q}`]))), model: opts.answerModel ?? 'fake/m' };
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

  it('records the actual extract and answer model per bill', async () => {
    const { opts } = setup(['KESC_0001'], ['.png']);
    const ex = fakeLlm({ extractModel: 'ex-model' });
    const an = fakeLlm({ answerModel: 'an-model' });
    const logs: string[] = [];
    await runGenerate(opts, { llm: ex.llm, answerLlm: an.llm, prep, ...quiet, log: (x) => logs.push(x) });
    // extraction went to the extraction chain, answering to the answer chain
    expect(ex.calls.every((c) => c.promptVersion.startsWith('extract'))).toBe(true);
    expect(an.calls.every((c) => c.promptVersion.startsWith('answer'))).toBe(true);
    expect(an.calls.length).toBe(1);
    const f = readdirSync(opts.logsDir).find((x) => x.startsWith('generate-'))!;
    const rep = JSON.parse(readFileSync(join(opts.logsDir, f), 'utf8'));
    expect(rep.bills.KESC_0001.extractModel).toBe('ex-model');
    expect(rep.bills.KESC_0001.answerModel).toBe('an-model');
    expect(logs.join('\n')).toMatch(/ex-model/);
    expect(logs.join('\n')).toMatch(/an-model/);
  });

  it('--refresh bypasses the cache read for the named bills only', async () => {
    const { opts } = setup(['KESC_0001', 'LESCO_0002'], ['.png', '.png']);
    const { llm, calls } = fakeLlm();
    const cached = withCache(llm, memoryCache());
    await runGenerate(opts, { llm: cached, prep, ...quiet });
    const first = calls.length;
    await runGenerate({ ...opts, refresh: ['KESC_0001'] }, { llm: cached, prep, ...quiet });
    expect(calls.length).toBe(first + 2);
  });

  it('guard: unapproved extraction model fails the bill and evicts its cache entry', async () => {
    const { opts } = setup(['KESC_0001', 'LESCO_0002'], ['.png', '.png']);
    let model = 'qwen/bad';
    const calls: LlmRequest[] = [];
    const base = fakeLlm();
    const llm: Provider = {
      name: 'f', model: 'f',
      async generate(req) {
        calls.push(req);
        const r = await base.llm.generate(req);
        return req.promptVersion.startsWith('extract') ? { ...r, model } : r;
      },
    };
    const cached = withCache(llm, memoryCache());
    const errs: string[] = [];
    const r = await runGenerate(
      { ...opts, approvedExtractModels: ['good-model'] },
      { llm: cached, prep, ...quiet, warn: (s) => errs.push(s) },
    ).catch((e) => e);
    expect(r).toBeInstanceOf(AllBillsFailedError); // both bills used the bad model
    expect(errs.join('\n')).toMatch(/extracted by qwen\/bad, not approved, rerun later/);
    // rerun with a good model: extraction must be retried (cache was evicted)
    model = 'good-model';
    const before = calls.filter((c) => c.promptVersion.startsWith('extract')).length;
    const ok = await runGenerate({ ...opts, approvedExtractModels: ['good-model'] }, { llm: cached, prep, ...quiet });
    expect(ok.failedExtraction).toEqual([]);
    expect(calls.filter((c) => c.promptVersion.startsWith('extract')).length).toBeGreaterThan(before);
  });

  it('guard: unset accepts anything; partial guard failure still writes files', async () => {
    const { opts } = setup(['KESC_0001', 'LESCO_0002'], ['.png', '.png']);
    const base = fakeLlm();
    let n = 0;
    const llm: Provider = {
      name: 'f', model: 'f',
      async generate(req) {
        const r = await base.llm.generate(req);
        if (!req.promptVersion.startsWith('extract')) return r;
        return { ...r, model: ++n === 1 ? 'good' : 'bad' };
      },
    };
    const r = await runGenerate({ ...opts, approvedExtractModels: ['good'] }, { llm, prep, ...quiet });
    expect(r.failedExtraction).toEqual(['LESCO_0002']);
    expect(existsSync(join(opts.outDir, 'level1.csv'))).toBe(true);
  });
});
