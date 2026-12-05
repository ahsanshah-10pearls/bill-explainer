import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { extname, join } from 'node:path';
import {
  answerStandard, extractBill, nullLevel1, providerFromBillId, toLevel1,
  type ImagePrep, type Level1, type Provider,
} from '@bill/core';
import { readLevel1Template, readLevel2Template, writeLevel1, writeLevel2 } from '../io/csv.js';
import { AllBillsFailedError } from './eval.js';

export interface GenerateOptions { billsDir: string; templatesDir: string; outDir: string; logsDir: string }
export interface GenerateDeps { llm: Provider; prep: ImagePrep; now?: () => Date; log?: (s: string) => void; warn?: (s: string) => void }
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
const msg = (e: unknown) => (e instanceof Error ? e.message : String(e));

export async function runGenerate(opts: GenerateOptions, deps: GenerateDeps): Promise<GenerateResult> {
  const log = deps.log ?? ((s: string) => console.log(s));
  const warn = deps.warn ?? ((s: string) => console.error(s));
  const now = (deps.now ?? (() => new Date()))();

  const l1Template = await readLevel1Template(join(opts.templatesDir, 'level1.csv'));
  const l2Template = await readLevel2Template(join(opts.templatesDir, 'level2.csv'));

  const level1Rows: { bill_id: string; json: Level1 }[] = [];
  const answersByBill = new Map<string, Record<string, string>>();
  const report: Record<string, { warnings: string[]; promptVersion?: string; model: string; error?: string; answerError?: string }> = {};
  const failedExtraction: string[] = [];
  const failedAnswering: string[] = [];

  const ids = l1Template.map((r) => r.bill_id);
  let i = 0;
  for (const id of ids) {
    i++;
    const qs = l2Template.filter((r) => r.bill_id === id).map(({ question_id, question }) => ({ question_id, question }));
    const entry: (typeof report)[string] = { warnings: [], model: deps.llm.model };
    report[id] = entry;
    let level1: Level1 | undefined;
    let answers: Record<string, string> = {};
    try {
      const imgPath = findImage(opts.billsDir, id);
      if (!imgPath) throw new Error(`No image for ${id} in ${opts.billsDir}`);
      const bytes = new Uint8Array(await readFile(imgPath));
      const r = await extractBill(
        { bytes, mime: MIMES[extname(imgPath).toLowerCase()] ?? 'image/jpeg', billId: id },
        { llm: deps.llm, prep: deps.prep },
      );
      level1 = toLevel1(r.bill);
      entry.warnings = r.warnings;
      entry.promptVersion = r.promptVersion;
      try {
        answers = await answerStandard(r.bill, qs, { llm: deps.llm });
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
    log(`[${i}/${ids.length}] ${id}: ${status}${entry.warnings.length ? ` (${entry.warnings.length} warning(s))` : ''}`);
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
    JSON.stringify({ date: now.toISOString(), model: deps.llm.model, failures: [
        ...failedExtraction.map((id) => ({ bill_id: id, stage: 'extraction', error: report[id]!.error })),
        ...failedAnswering.map((id) => ({ bill_id: id, stage: 'answering', error: report[id]!.answerError })),
      ], bills: report }, null, 2) + '\n',
  );
  log(`${failedExtraction.length} bills failed extraction, ${failedAnswering.length} failed answering. Report: ${reportFile}`);
  return { failedExtraction, failedAnswering, reportFile };
}
