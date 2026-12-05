import { z } from 'zod';
import { ExtendedBillSchema, type ExtendedBill } from '../schema/index.js';
import { normalizeRawBill, providerFromBillId } from '../normalize/index.js';
import { SchemaInvalidError } from '../llm/errors.js';
import type { LlmRequest, Part, Provider } from '../llm/types.js';
import type { ImagePrep } from '../image/index.js';
import { getPrompt } from '../prompts/index.js';
import { checkConsistency, fieldsFor, type ConsistencyIssue } from './consistency.js';

export interface ExtractInput { bytes: Uint8Array; mime: string; billId?: string }
export interface ExtractDeps { llm: Provider; prep: ImagePrep; promptVersion?: string }
export interface ExtractResult { bill: ExtendedBill; warnings: string[]; promptVersion: string }

type Rec = Record<string, unknown>;
const isRec = (v: unknown): v is Rec => typeof v === 'object' && v !== null && !Array.isArray(v);

const LIST_KEYS = ['charges', 'taxes', 'history'];
const NULL_KEYS = [
  'provider', 'tariff', 'sanctioned_load_kw', 'bill_month', 'reading_date', 'issue_date', 'due_date',
  'previous_reading', 'current_reading', 'units_consumed', 'total_charges', 'total_taxes',
  'current_bill', 'arrears', 'payable_within_due_date', 'payable_after_due_date',
];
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

/** Fill keys the model left out (absent, not wrong) so a missing key alone never fails validation. */
function fillDefaults(raw: Rec): Rec {
  const out: Rec = { ...raw };
  for (const k of NULL_KEYS) if (!(k in out)) out[k] = null;
  for (const k of LIST_KEYS) if (!(k in out) || out[k] === null) out[k] = [];
  const ex = isRec(out.extras) ? out.extras : {};
  out.extras = { ...EXTRAS_DEFAULTS, ...Object.fromEntries(Object.entries(ex).filter(([, v]) => v !== undefined)) };
  const extras = out.extras as Rec;
  for (const k of ['late_surcharges', 'meter_rows', 'notes']) if (extras[k] === null) extras[k] = [];
  if (extras.net_metering === null) extras.net_metering = EXTRAS_DEFAULTS.net_metering;
  return out;
}

type Parsed = { ok: true; bill: ExtendedBill } | { ok: false; error: string };

function toBill(text: string, billId?: string): Parsed {
  let raw: unknown;
  try {
    raw = parseJsonObject(text);
  } catch (e) {
    return { ok: false, error: `Response was not valid JSON (${e instanceof Error ? e.message : 'parse error'}).` };
  }
  if (!isRec(raw)) return { ok: false, error: 'Response must be a single JSON object.' };
  const filled = fillDefaults(normalizeRawBill(raw) as Rec);
  if (billId) filled.provider = providerFromBillId(billId);
  const r = ExtendedBillSchema.safeParse(filled);
  return r.success ? { ok: true, bill: r.data } : { ok: false, error: z.prettifyError(r.error) };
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
  const issues = checkConsistency(bill);
  if (issues.length === 0) return { bill, warnings: [], promptVersion: prompt.version };

  const fixed = await reread(bill, issues, base, image, deps.llm, input.billId);
  if (fixed) return { bill: fixed, warnings: [], promptVersion: prompt.version };
  return { bill, warnings: issues.map((i) => `${i.field}: ${i.message}`), promptVersion: prompt.version };
}

/** One extra call asking only for the inconsistent fields; returns the merged bill only if it is then consistent. */
async function reread(
  bill: ExtendedBill, issues: ConsistencyIssue[], base: LlmRequest, image: Part, llm: Provider, billId?: string,
): Promise<ExtendedBill | undefined> {
  const fields = [...new Set(issues.flatMap(fieldsFor))];
  const ask = 'These values from this bill look inconsistent:\n'
    + issues.map((i) => `- ${i.message}`).join('\n')
    + `\n\nLook at the bill image again and re-read only these fields: ${fields.join(', ')}.`
    + '\nReturn a JSON object with just those keys, values exactly as printed (same formats as before).';
  let text: string;
  try {
    text = (await llm.generate({ ...base, parts: [{ text: ask }, image] })).text;
  } catch {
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
  if (!merged.ok || checkConsistency(merged.bill).length > 0) return undefined;
  return merged.bill;
}
