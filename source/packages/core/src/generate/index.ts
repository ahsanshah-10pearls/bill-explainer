import { answerStandard, type StandardQuestion } from '../answer/batch.js';
import { ANSWER_FALLBACK } from '../answer/common.js';
import type { ImagePrep } from '../image/index.js';
import { extractBill } from '../extract/extract.js';
import type { Provider } from '../llm/types.js';
import { providerFromBillId } from '../normalize/index.js';
import { nullLevel1, toLevel1, type ExtendedBill, type Level1 } from '../schema/index.js';
import type { Level1Row, Level2Row } from '../csv/index.js';

export const UNREADABLE_ANSWER = "I couldn't read this bill clearly enough to answer this question.";
export const FAILED_ANSWER = ANSWER_FALLBACK;

export interface GenerateBillDeps {
  llm: Provider;
  answerLlm?: Provider;
  prep: ImagePrep;
  /** Called after a successful extraction; throwing counts as an extraction failure. */
  afterExtract?: () => void | Promise<void>;
  onStage?: (stage: 'extracting' | 'answering') => void;
}
export interface BillOutcome {
  level1: Level1;
  answers: Record<string, string>;
  bill?: ExtendedBill;
  warnings: string[];
  promptVersion?: string;
  extractError?: string;
  answerError?: string;
}
const msg = (e: unknown) => (e instanceof Error ? e.message : String(e));

/** Extract one bill and answer its standard questions; failures degrade to a null Level 1 and fixed answers. */
export async function generateBill(
  billId: string,
  load: () => Promise<{ bytes: Uint8Array; mime: string }>,
  qs: StandardQuestion[],
  deps: GenerateBillDeps,
): Promise<BillOutcome> {
  let bill: ExtendedBill;
  let warnings: string[] = [];
  let promptVersion: string | undefined;
  try {
    deps.onStage?.('extracting');
    const img = await load();
    const r = await extractBill({ bytes: img.bytes, mime: img.mime, billId }, { llm: deps.llm, prep: deps.prep });
    await deps.afterExtract?.();
    bill = r.bill;
    warnings = r.warnings;
    promptVersion = r.promptVersion;
  } catch (e) {
    return {
      level1: nullLevel1(providerFromBillId(billId)),
      answers: Object.fromEntries(qs.map((q) => [q.question_id, UNREADABLE_ANSWER])),
      warnings, extractError: msg(e),
    };
  }
  const level1 = toLevel1(bill);
  try {
    deps.onStage?.('answering');
    const answers = await answerStandard(bill, qs, { llm: deps.answerLlm ?? deps.llm });
    return { level1, answers, bill, warnings, promptVersion };
  } catch (e) {
    return {
      level1, bill, warnings, promptVersion, answerError: msg(e),
      answers: Object.fromEntries(qs.map((q) => [q.question_id, FAILED_ANSWER])),
    };
  }
}

export interface BillFile { billId: string; bytes: Uint8Array; mime: string }
export interface GenerateProgress {
  billId: string; index: number; total: number;
  stage: 'extracting' | 'answering' | 'done';
  outcome?: BillOutcome;
}
export interface GenerateRowsResult {
  level1Rows: Level1Row[];
  level2Rows: Level2Row[];
  failedExtraction: string[];
  failedAnswering: string[];
  outcomes: Record<string, BillOutcome>;
}

/** Process the template's bills one at a time; bills with no matching file count as extraction failures. */
export async function generateRows(
  bills: BillFile[],
  templates: { level1: { bill_id: string }[]; level2: { bill_id: string; question_id: string; question: string }[] },
  deps: Omit<GenerateBillDeps, 'onStage' | 'afterExtract'>,
  onProgress?: (p: GenerateProgress) => void,
): Promise<GenerateRowsResult> {
  const byId = new Map(bills.map((b) => [b.billId, b]));
  const ids = templates.level1.map((r) => r.bill_id);
  const level1Rows: Level1Row[] = [];
  const outcomes: Record<string, BillOutcome> = {};
  const failedExtraction: string[] = [];
  const failedAnswering: string[] = [];
  let index = 0;
  for (const id of ids) {
    index++;
    const qs = templates.level2.filter((r) => r.bill_id === id).map(({ question_id, question }) => ({ question_id, question }));
    const file = byId.get(id);
    const o = await generateBill(
      id,
      async () => { if (!file) throw new Error(`No image for ${id}`); return file; },
      qs,
      { ...deps, onStage: (stage) => onProgress?.({ billId: id, index, total: ids.length, stage }) },
    );
    outcomes[id] = o;
    if (o.extractError) failedExtraction.push(id);
    else if (o.answerError) failedAnswering.push(id);
    level1Rows.push({ bill_id: id, json: o.level1 });
    onProgress?.({ billId: id, index, total: ids.length, stage: 'done', outcome: o });
  }
  const level2Rows = templates.level2.map((r) => ({
    ...r, answer: outcomes[r.bill_id]?.answers[r.question_id] ?? UNREADABLE_ANSWER,
  }));
  return { level1Rows, level2Rows, failedExtraction, failedAnswering, outcomes };
}
