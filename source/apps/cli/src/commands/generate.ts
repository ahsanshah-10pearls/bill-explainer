import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { extname, join } from 'node:path';
import {
  answerStandard, extractBill, nullLevel1, providerFromBillId, toLevel1,
  type ImagePrep, type Level1, type LlmRequest, type Provider,
} from '@bill/core';
import { readLevel1Template, readLevel2Template, writeLevel1, writeLevel2 } from '../io/csv.js';
import { AllBillsFailedError } from './eval.js';

export interface GenerateOptions {
  billsDir: string; templatesDir: string; outDir: string; logsDir: string;
  /** Bill ids whose cached LLM responses are dropped before use (read bypassed, fresh result written). */
  refresh?: string[];
  /** When set, an extraction by any other model counts as a failure for that bill. */
  approvedExtractModels?: string[];
}
export interface GenerateDeps { llm: Provider; answerLlm?: Provider; prep: ImagePrep; now?: () => Date; log?: (s: string) => void; warn?: (s: string) => void }
export interface GenerateResult {
  failedExtraction: string[];
  failedAnswering: string[];
  reportFile: string;
}

export const UNREADABLE_ANSWER = "I couldn't read this bill clearly enough to answer this question.";
export const FAILED_ANSWER = "I couldn't produce an answer for this question from the bill.";

const MIMES: Record<string, string> = { '.png': 'image/png', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg' };

function findImage(dir: string, id: string): string | undefined {
  for (const ext of ['.png', '.jpg', '.jpeg', '.webp']) {
    const p = join(dir, id + ext);
    if (existsSync(p)) return p;
  }
  return undefined;
}
interface Call { req: LlmRequest; model: string }
/** Wraps a provider to record each call's request and the model that actually answered; optionally drops cache entries first. */
function tap(inner: Provider, refresh: boolean) {
  const calls: Call[] = [];
  const llm: Provider = {
    name: inner.name,
    model: inner.model,
    async generate(req) {
      if (refresh) await inner.invalidate?.(req);
      const res = await inner.generate(req);
      calls.push({ req, model: res.model });
      return res;
    },
  };
  return { llm, calls, last: () => calls[calls.length - 1]?.model };
}
const msg = (e: unknown) => (e instanceof Error ? e.message : String(e));

export async function runGenerate(opts: GenerateOptions, deps: GenerateDeps): Promise<GenerateResult> {
  const log = deps.log ?? ((s: string) => console.log(s));
  const warn = deps.warn ?? ((s: string) => console.error(s));
  const now = (deps.now ?? (() => new Date()))();

  const l1Template = await readLevel1Template(join(opts.templatesDir, 'level1.csv'));
  const l2Template = await readLevel2Template(join(opts.templatesDir, 'level2.csv'));

  const level1Rows: { bill_id: string; json: Level1 }[] = [];
  const answersByBill = new Map<string, Record<string, string>>();
  const report: Record<string, { warnings: string[]; promptVersion?: string; extractModel?: string; answerModel?: string; error?: string; answerError?: string }> = {};
  const refresh = new Set(opts.refresh ?? []);
  const approved = opts.approvedExtractModels?.length ? new Set(opts.approvedExtractModels) : undefined;
  const answerBase = deps.answerLlm ?? deps.llm;
  const failedExtraction: string[] = [];
  const failedAnswering: string[] = [];

  const ids = l1Template.map((r) => r.bill_id);
  let i = 0;
  for (const id of ids) {
    i++;
    const qs = l2Template.filter((r) => r.bill_id === id).map(({ question_id, question }) => ({ question_id, question }));
    const entry: (typeof report)[string] = { warnings: [] };
    const ex = tap(deps.llm, refresh.has(id));
    const an = tap(answerBase, refresh.has(id));
    report[id] = entry;
    let level1: Level1 | undefined;
    let answers: Record<string, string> = {};
    try {
      const imgPath = findImage(opts.billsDir, id);
      if (!imgPath) throw new Error(`No image for ${id} in ${opts.billsDir}`);
      const bytes = new Uint8Array(await readFile(imgPath));
      const r = await extractBill(
        { bytes, mime: MIMES[extname(imgPath).toLowerCase()] ?? 'image/jpeg', billId: id },
        { llm: ex.llm, prep: deps.prep },
      );
      entry.extractModel = ex.last();
      if (approved && !(entry.extractModel && approved.has(entry.extractModel))) {
        // Not submission quality: drop the cached entries so a later run retries.
        for (const c of ex.calls) if (!approved.has(c.model)) await deps.llm.invalidate?.(c.req);
        throw new Error(`extracted by ${entry.extractModel}, not approved, rerun later`);
      }
      level1 = toLevel1(r.bill);
      entry.warnings = r.warnings;
      entry.promptVersion = r.promptVersion;
      try {
        try {
          answers = await answerStandard(r.bill, qs, { llm: an.llm });
        } finally {
          entry.answerModel = an.last();
        }
      } catch (e) {
        failedAnswering.push(id);
        entry.answerError = msg(e);
        warn(`ERROR ${id}: answering failed: ${msg(e)}`);
        answers = Object.fromEntries(qs.map((q) => [q.question_id, FAILED_ANSWER]));
      }
    } catch (e) {
      failedExtraction.push(id);
      entry.error = msg(e);
      warn(`ERROR ${id}: extraction failed: ${msg(e)}`);
      level1 = nullLevel1(providerFromBillId(id));
      answers = Object.fromEntries(qs.map((q) => [q.question_id, UNREADABLE_ANSWER]));
    }
    level1Rows.push({ bill_id: id, json: level1 });
    answersByBill.set(id, answers);
    const status = entry.error ? 'EXTRACTION FAILED' : entry.answerError ? 'answering failed' : 'ok';
    log(`[${i}/${ids.length}] ${id}: ${status} [extract: ${entry.extractModel ?? '-'}; answer: ${entry.answerModel ?? '-'}]${entry.warnings.length ? ` (${entry.warnings.length} warning(s))` : ''}`);
    for (const w of entry.warnings) log(`    warn: ${w}`);
  }

  if (ids.length > 0 && failedExtraction.length === ids.length) {
    throw new AllBillsFailedError(failedExtraction.map((id) => `${id}: ${report[id]!.error}`));
  }

  const level2Rows = l2Template.map((r) => ({
    ...r,
    answer: answersByBill.get(r.bill_id)?.[r.question_id] ?? UNREADABLE_ANSWER,
  }));
  await writeLevel1(join(opts.outDir, 'level1.csv'), level1Rows);
  await writeLevel2(join(opts.outDir, 'level2.csv'), level2Rows);

  mkdirSync(opts.logsDir, { recursive: true });
  const reportFile = join(opts.logsDir, `generate-${now.toISOString().replace(/:/g, '-')}.json`);
  writeFileSync(
    reportFile,
    JSON.stringify({ date: now.toISOString(), extractChain: deps.llm.model, answerChain: answerBase.model, failures: [
        ...failedExtraction.map((id) => ({ bill_id: id, stage: 'extraction', error: report[id]!.error })),
        ...failedAnswering.map((id) => ({ bill_id: id, stage: 'answering', error: report[id]!.answerError })),
      ], bills: report }, null, 2) + '\n',
  );
  log(`${failedExtraction.length} bills failed extraction, ${failedAnswering.length} failed answering. Report: ${reportFile}`);
  return { failedExtraction, failedAnswering, reportFile };
}
