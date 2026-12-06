import { z } from 'zod';
import { ExtendedBillSchema, Level1Schema, type ExtendedBill } from '../schema/index.js';
import { normalizeRawBill, providerFromBillId } from '../normalize/index.js';
import { CacheMissError, SchemaInvalidError } from '../llm/errors.js';
import type { LlmRequest, Part, Provider } from '../llm/types.js';
import type { ImagePrep } from '../image/index.js';
import { getPrompt } from '../prompts/index.js';
import { checkConsistency, checksRun, fieldsFor, type ConsistencyIssue } from './consistency.js';

export interface ExtractInput { bytes: Uint8Array; mime: string; billId?: string }
export interface ExtractDeps { llm: Provider; prep: ImagePrep; promptVersion?: string }
export interface ExtractResult { bill: ExtendedBill; warnings: string[]; promptVersion: string }

type Rec = Record<string, unknown>;
const isRec = (v: unknown): v is Rec => typeof v === 'object' && v !== null && !Array.isArray(v);

const LEVEL1_KEYS = Object.keys(Level1Schema.shape);
const LEVEL1_LIST_KEYS = new Set(['charges', 'taxes']);
/** More missing Level 1 keys than this means the response is not a bill: run the repair retry. */
const MAX_MISSING_LEVEL1 = 5;
const HISTORY_KEYS = ['units', 'bill_amount', 'payment_amount', 'payment_date', 'status'];
const EXTRAS_DEFAULTS: Rec = {
  net_metering: { detected: false, evidence: [] }, fpa_reference_month: null,
  late_surcharges: [], meter_rows: [], printed_split: null, notes: [],
};

/** Parse model text as a JSON object, tolerating code fences and surrounding prose. */
export function parseJsonObject(text: string): unknown {
  const t = text.trim().replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '');
  try {
    return JSON.parse(t);
  } catch {
    const a = t.indexOf('{');
    const b = t.lastIndexOf('}');
    if (a >= 0 && b > a) return JSON.parse(t.slice(a, b + 1));
    throw new SyntaxError('Response is not a JSON object');
  }
}

/**
 * Fill keys the model left out (absent, not wrong) with null / [] / defaults.
 * Returns the filled top-level and extras keys so callers can surface them; history row keys are filled silently.
 */
function fillDefaults(raw: Rec): { out: Rec; filled: string[]; missingLevel1: number } {
  const out: Rec = { ...raw };
  const filled: string[] = [];
  let missingLevel1 = 0;
  for (const k of LEVEL1_KEYS) {
    if (k in out) continue;
    out[k] = LEVEL1_LIST_KEYS.has(k) ? [] : null;
    filled.push(k);
    missingLevel1++;
  }
  if (!('history' in out)) filled.push('history');
  if (!('history' in out) || out.history === null) out.history = [];
  if (Array.isArray(out.history)) {
    out.history = out.history.map((r) => {
      if (!isRec(r)) return r;
      const row: Rec = { ...r };
      for (const k of HISTORY_KEYS) if (!(k in row)) row[k] = null;
      return row;
    });
  }
  if (!isRec(out.extras)) {
    if (!('extras' in out)) filled.push('extras');
    if (!('extras' in out) || out.extras === null) out.extras = { ...EXTRAS_DEFAULTS };
  } else {
    const ex: Rec = { ...out.extras };
    for (const [k, v] of Object.entries(EXTRAS_DEFAULTS)) {
      if (!(k in ex)) { ex[k] = v; filled.push(`extras.${k}`); }
    }
    for (const k of ['late_surcharges', 'meter_rows', 'notes']) if (ex[k] === null) ex[k] = [];
    if (ex.net_metering === null) ex.net_metering = EXTRAS_DEFAULTS.net_metering;
    out.extras = ex;
  }
  return { out, filled, missingLevel1 };
}

type Parsed = { ok: true; bill: ExtendedBill; filled: string[] } | { ok: false; error: string };

function toBill(text: string, billId?: string): Parsed {
  let raw: unknown;
  try {
    raw = parseJsonObject(text);
  } catch (e) {
    return { ok: false, error: `Response was not valid JSON (${e instanceof Error ? e.message : 'parse error'}).` };
  }
  if (!isRec(raw)) return { ok: false, error: 'Response must be a single JSON object.' };
  const { out, filled, missingLevel1 } = fillDefaults(normalizeRawBill(raw) as Rec);
  if (missingLevel1 > MAX_MISSING_LEVEL1) {
    const missing = filled.filter((k) => LEVEL1_KEYS.includes(k));
    return { ok: false, error: `Response is missing ${missingLevel1} required keys: ${missing.join(', ')}.` };
  }
  if (billId) out.provider = providerFromBillId(billId);
  const r = ExtendedBillSchema.safeParse(out);
  return r.success ? { ok: true, bill: r.data, filled } : { ok: false, error: z.prettifyError(r.error) };
}

/** Extract an ExtendedBill from a bill image: one call, one schema-repair retry, one consistency re-read. */
export async function extractBill(input: ExtractInput, deps: ExtractDeps): Promise<ExtractResult> {
  const prompt = getPrompt('extract', deps.promptVersion);
  const img = await deps.prep.prepare(input.bytes, input.mime);
  const image: Part = { image: img.bytes, mime: img.mime };
  const hint = input.billId ? ` Provider: ${providerFromBillId(input.billId)}.` : '';
  const userParts: Part[] = [{ text: `Extract this bill as JSON.${hint}` }, image];
  const base: LlmRequest = { system: prompt.text, parts: userParts, json: true, promptVersion: prompt.version };

  const first = await deps.llm.generate(base);
  let parsed = toBill(first.text, input.billId);
  if (!parsed.ok) {
    const retry = await deps.llm.generate({
      ...base,
      history: [{ role: 'user', parts: userParts }, { role: 'assistant', text: first.text }],
      parts: [{
        text: `Your JSON did not match the required shape:\n${parsed.error}\n\n`
          + 'Return the complete corrected JSON object only, with every key from the shape.',
      }],
    });
    parsed = toBill(retry.text, input.billId);
    if (!parsed.ok) throw new SchemaInvalidError(`Extraction output invalid after retry: ${parsed.error}`);
  }

  const bill = parsed.bill;
  const warnings = parsed.filled.length > 0 ? [`missing keys filled: ${parsed.filled.join(', ')}`] : [];
  const issues = checkConsistency(bill);
  if (issues.length === 0) return { bill, warnings, promptVersion: prompt.version };

  const fixed = await reread(bill, issues, base, image, deps.llm, input.billId);
  if (fixed) return { bill: fixed, warnings, promptVersion: prompt.version };
  return { bill, warnings: [...warnings, ...issues.map((i) => `${i.field}: ${i.message}`)], promptVersion: prompt.version };
}

/** One extra call asking only for the inconsistent fields; returns the merged bill only if it is then consistent. */
async function reread(
  bill: ExtendedBill, issues: ConsistencyIssue[], base: LlmRequest, image: Part, llm: Provider, billId?: string,
): Promise<ExtendedBill | undefined> {
  const fields = [...new Set(issues.flatMap(fieldsFor))];
  // Name the disagreeing fields only: giving computed values invites the model to copy them back.
  const ask = 'On this bill, these printed values do not agree with each other:\n'
    + issues.map((i) => `- ${fieldsFor(i).join(', ')}`).join('\n')
    + `\n\nLook at the bill image again and re-read only these fields: ${fields.join(', ')}.`
    + '\nCopy each value exactly as printed; do not calculate or correct anything.'
    + '\nReturn a JSON object with just those keys, in the same formats as before.';
  let text: string;
  try {
    text = (await llm.generate({ ...base, parts: [{ text: ask }, image] })).text;
  } catch (e) {
    if (e instanceof CacheMissError) throw e;
    return undefined;
  }
  let raw: unknown;
  try {
    raw = parseJsonObject(text);
  } catch {
    return undefined;
  }
  if (!isRec(raw)) return undefined;
  const patch = Object.fromEntries(fields.filter((f) => f in raw).map((f) => [f, raw[f]]));
  const merged = toBill(JSON.stringify({ ...bill, ...patch }), billId);
  if (!merged.ok) return undefined;
  const after = merged.bill as Record<string, unknown>;
  const before = bill as Record<string, unknown>;
  // A patch must not erase values: a skipped check would otherwise count as a pass.
  for (const f of fields) {
    const was = before[f];
    const now = after[f];
    if (was !== null && now === null) return undefined;
    if (Array.isArray(was) && was.length > 0 && Array.isArray(now) && now.length === 0) return undefined;
  }
  const ranAfter = new Set(checksRun(merged.bill));
  if (!checksRun(bill).every((c) => ranAfter.has(c))) return undefined;
  if (checkConsistency(merged.bill).length > 0) return undefined;
  return merged.bill;
}
