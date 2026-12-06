import { appendFileSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { readdir, readFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { extname, join } from 'node:path';
import { CacheMissError, type ProviderFor } from '../llm/replay.js';
import {
  ExtendedBillSchema, extractBill, getPrompt, scoreHistory, scoreLevel1, toLevel1,
  type ExtendedBill, type FieldResult, type ImagePrep, type Provider,
} from '@bill/core';

export interface EvalOptions {
  groundTruthDir: string;
  imagesDir: string;
  runsDir: string;
  historyFile: string;
  prompt?: string;
  bills?: string[];
  note?: string;
  /** Replay mode: do not write run files or HISTORY rows. */
  noWrite?: boolean;
}
export interface EvalDeps { llm: Provider; /** Per-bill provider (replay/snapshot); `llm` is used for the run's model name. */ llmFor?: ProviderFor; prep: ImagePrep; now?: () => Date; log?: (s: string) => void; warn?: (s: string) => void }

export interface BillRun {
  billId: string;
  level1: FieldResult[];
  history: FieldResult[];
  warnings: string[];
  error?: string;
}
export interface EvalRun {
  date: string;
  prompt: string;
  model: string;
  note: string;
  level1Pct: number;
  historyPct: number;
  perField: Record<string, { ok: number; total: number }>;
  bills: BillRun[];
}
export class AllBillsFailedError extends Error {
  constructor(public errors: string[]) {
    super(`All ${errors.length} bill(s) failed; nothing recorded:\n${errors.join('\n')}`);
  }
}
export interface EvalResult { run: EvalRun; runFile: string }

const MIMES: Record<string, string> = { '.png': 'image/png', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg' };
const pct = (n: number, d: number) => (d === 0 ? 0 : Math.round((n / d) * 1000) / 10);

async function findImage(dir: string, id: string): Promise<string | undefined> {
  for (const ext of ['.png', '.jpg', '.jpeg', '.webp']) {
    const p = join(dir, id + ext);
    if (existsSync(p)) return p;
  }
  return undefined;
}

export async function runEval(opts: EvalOptions, deps: EvalDeps): Promise<EvalResult> {
  const log = deps.log ?? ((s: string) => console.log(s));
  const warn = deps.warn ?? ((s: string) => console.warn(s));
  const now = (deps.now ?? (() => new Date()))();

  let ids = opts.bills;
  if (!ids) {
    ids = (await readdir(opts.groundTruthDir)).filter((f) => f.endsWith('.json')).map((f) => f.slice(0, -5)).sort();
  }
  if (ids.length === 0) throw new Error(`No ground-truth files found in ${opts.groundTruthDir}`);

  const bills: BillRun[] = [];
  let promptUsed = opts.prompt ?? getPrompt('extract').version;
  for (const id of ids) {
    const raw = JSON.parse(await readFile(join(opts.groundTruthDir, `${id}.json`), 'utf8')) as Record<string, unknown>;
    if (!raw._verified) warn(`WARN  ${id}: ground truth has no _verified marker`);
    delete raw._verified;
    const truth: ExtendedBill = ExtendedBillSchema.parse(raw);
    const imgPath = await findImage(opts.imagesDir, id);
    if (!imgPath) throw new Error(`No image for ${id} in ${opts.imagesDir}`);
    const bytes = new Uint8Array(await readFile(imgPath));
    const llmForBill = deps.llmFor
      ? deps.llmFor({ billId: id, promptVersion: opts.prompt ?? getPrompt('extract').version, imageSha256: createHash('sha256').update(bytes).digest('hex') })
      : deps.llm;
    try {
      const r = await extractBill(
        { bytes, mime: MIMES[extname(imgPath).toLowerCase()] ?? 'image/jpeg', billId: id },
        { llm: llmForBill, prep: deps.prep, ...(opts.prompt ? { promptVersion: opts.prompt } : {}) },
      );
      (llmForBill as { assertConsumed?(): void }).assertConsumed?.();
      promptUsed = r.promptVersion;
      bills.push({
        billId: id,
        level1: scoreLevel1(toLevel1(r.bill), toLevel1(truth)),
        history: scoreHistory(r.bill.history, truth.history),
        warnings: r.warnings,
      });
    } catch (e) {
      // A failed extraction scores as all-wrong rather than aborting the run.
      const msg = e instanceof Error ? e.message : String(e);
      if (e instanceof CacheMissError) throw e;
      bills.push({
        billId: id,
        level1: Object.entries(toLevel1(truth)).map(([field, t]) => ({ field, ok: false, pred: undefined, truth: t })),
        history: scoreHistory([], truth.history),
        warnings: [],
        error: msg,
      });
      warn(`ERROR ${id}: ${msg}`);
    }
  }

  const errored = bills.filter((b) => b.error);
  if (errored.length === bills.length) throw new AllBillsFailedError(errored.map((b) => `${b.billId}: ${b.error}`));

  const perField: Record<string, { ok: number; total: number }> = {};
  let l1Ok = 0;
  let l1Total = 0;
  let hOk = 0;
  let hTotal = 0;
  for (const b of bills) {
    for (const f of b.level1) {
      const s = (perField[f.field] ??= { ok: 0, total: 0 });
      s.total++;
      l1Total++;
      if (f.ok) { s.ok++; l1Ok++; }
    }
    hTotal += b.history.length;
    hOk += b.history.filter((f) => f.ok).length;
  }

  const model = deps.llm.model;
  const run: EvalRun = {
    date: now.toISOString(),
    prompt: promptUsed,
    model,
    note: [opts.note ?? '', errored.length ? `${errored.length} errored` : ''].filter(Boolean).join('; '),
    level1Pct: pct(l1Ok, l1Total),
    historyPct: pct(hOk, hTotal),
    perField,
    bills,
  };

  // Table: per-bill L1 score, then per-field accuracy sorted worst first.
  log('bill'.padEnd(14) + 'L1'.padEnd(10) + 'history'.padEnd(10) + 'failed fields');
  for (const b of bills) {
    const ok = b.level1.filter((f) => f.ok).length;
    const hok = b.history.filter((f) => f.ok).length;
    const failed = b.level1.filter((f) => !f.ok).map((f) => f.field).join(', ');
    log(b.billId.padEnd(14) + `${ok}/${b.level1.length}`.padEnd(10) + `${hok}/${b.history.length}`.padEnd(10) + failed + (b.error ? `  [ERROR: ${b.error}]` : ''));
  }
  log('');
  log('field accuracy (worst first)');
  for (const [field, s] of Object.entries(perField).sort((a, b) => a[1].ok / a[1].total - b[1].ok / b[1].total || a[0].localeCompare(b[0]))) {
    log(field.padEnd(26) + `${s.ok}/${s.total}`.padEnd(8) + `${pct(s.ok, s.total)}%`);
  }
  log('');
  log(`Level 1: ${run.level1Pct}%   History: ${run.historyPct}%   (${run.prompt}, ${model})${errored.length ? `   ${errored.length} of ${bills.length} bills errored` : ''}`);

  if (opts.noWrite) return { run, runFile: '' };
  mkdirSync(opts.runsDir, { recursive: true });
  const safe = (s: string) => s.replace(/[^A-Za-z0-9._-]+/g, '_');
  const runFile = join(opts.runsDir, `${run.date.replace(/:/g, '-')}-${safe(run.prompt)}-${safe(model)}.json`);
  writeFileSync(runFile, JSON.stringify(run, null, 2) + '\n');
  const cell = (s: string) => s.replace(/\|/g, '\\|').replace(/\s+/g, ' ').trim();
  appendFileSync(opts.historyFile, `| ${run.date.slice(0, 10)} | ${cell(run.prompt)} | ${cell(model)} | ${run.level1Pct} | ${run.historyPct} | ${cell(run.note)} |\n`);
  log(`Wrote ${runFile}`);
  return { run, runFile };
}
