import type { ExtendedBill } from '../schema/index.js';
import { toLevel1 } from '../schema/index.js';
import type { Fact, Facts } from '../facts/index.js';

const NUM = /\d{1,3}(?:,\d{3})+(?:\.\d+)?|\d+(?:\.\d+)?/g;
const QID = /\bQ\d{1,2}\b/gi;

/** Numbers written in a text: commas removed, question ids ignored. */
export function numbersIn(text: string): number[] {
  const cleaned = text.replace(QID, ' ');
  return (cleaned.match(NUM) ?? []).map((s) => Number(s.replace(/,/g, ''))).filter((n) => Number.isFinite(n));
}

function collect(v: unknown, out: Set<number>): void {
  if (typeof v === 'number' && Number.isFinite(v)) out.add(Math.abs(v));
  else if (Array.isArray(v)) v.forEach((x) => collect(x, out));
  else if (v && typeof v === 'object') Object.values(v).forEach((x) => collect(x, out));
}

const roundTo = (n: number, d: number): number => Math.round((n + Number.EPSILON) * 10 ** d) / 10 ** d;

function isAllowedLoose(n: number): boolean {
  if (Number.isInteger(n) && ((n >= 2000 && n <= 2035) || (n >= 0 && n <= 31))) return true;
  return false;
}

/** Numbers in `answer` that appear nowhere in the bill, history, extras or facts (rounding to 0-2 decimals and absolute values allowed). */
export function ungroundedNumbers(answer: string, b: ExtendedBill, facts: Partial<Facts> | Record<string, unknown>, extra: number[] = []): number[] {
  const pool = new Set<number>();
  collect(toLevel1(b), pool);
  collect(b.history, pool);
  collect(b.extras, pool);
  collect(facts, pool);
  extra.forEach((n) => pool.add(Math.abs(n)));
  const poolArr = [...pool];
  const bad: number[] = [];
  for (const n of numbersIn(answer)) {
    if (isAllowedLoose(n)) continue;
    const ok = poolArr.some((p) => [0, 1, 2].some((d) => Math.abs(n - roundTo(p, d)) < 1e-9));
    if (!ok && !bad.includes(n)) bad.push(n);
  }
  return bad;
}

const MONTH_INDEX: Record<string, number> = {
  jan: 1, january: 1, feb: 2, february: 2, mar: 3, march: 3, apr: 4, april: 4, may: 5, jun: 6, june: 6,
  jul: 7, july: 7, aug: 8, august: 8, sep: 9, sept: 9, september: 9, oct: 10, october: 10, nov: 11, november: 11, dec: 12, december: 12,
};
const MONTH_YEAR = new RegExp(`\\b(${Object.keys(MONTH_INDEX).join('|')})\\.?,?\\s+(\\d{4})\\b`, 'gi');
const YM = /^(\d{4})-(\d{2})(?:-\d{2})?$/;

function collectMonths(v: unknown, out: Set<string>): void {
  if (typeof v === 'string') {
    const m = YM.exec(v);
    if (m) out.add(`${m[1]}-${m[2]}`);
  } else if (Array.isArray(v)) v.forEach((x) => collectMonths(x, out));
  else if (v && typeof v === 'object') Object.values(v).forEach((x) => collectMonths(x, out));
}

/** Months as 'YYYY-MM' written in a text as "July 2026", "Jul 2026" or "Sept. 2026". */
export function monthsIn(text: string): { phrase: string; month: string }[] {
  return [...text.matchAll(MONTH_YEAR)].map((m) => ({
    phrase: m[0].trim(),
    month: `${m[2]}-${String(MONTH_INDEX[m[1]!.toLowerCase()]).padStart(2, '0')}`,
  }));
}

/**
 * "Month YYYY" phrases in `answer` whose month is not in the bill: history months, bill_month,
 * the reading/issue/due dates, extras, any month in the facts, or `extra` ('YYYY-MM' or text mentioning months).
 */
export function ungroundedMonths(answer: string, b: ExtendedBill, facts: Partial<Facts> | Record<string, unknown>, extra: string[] = []): string[] {
  const pool = new Set<string>();
  collectMonths(toLevel1(b), pool);
  collectMonths(b.history.map((r) => r.month), pool);
  collectMonths(b.extras, pool);
  collectMonths(facts, pool);
  for (const e of extra) {
    collectMonths(e, pool);
    monthsIn(e).forEach((x) => pool.add(x.month));
  }
  const bad: string[] = [];
  for (const { phrase, month } of monthsIn(answer)) if (!pool.has(month) && !bad.includes(phrase)) bad.push(phrase);
  return bad;
}

export interface GroundingIssues { numbers: number[]; months: string[]; code: string[] }

/** Internal field names (snake_case or dotted, e.g. extras.net_metering) that must never reach a reader. */
export function codeTokens(answer: string): string[] {
  return [...new Set(answer.match(/\b[a-z][a-z0-9]*(?:[._][a-z0-9]+)+\b/g)?.filter((t) => /[a-z]{2,}[._][a-z]/.test(t) && !/^\d|\.(com|pk|org)$/.test(t)) ?? [])];
}

/** Ungrounded numbers and months in an answer, or null when it is grounded. */
export function groundingIssues(
  answer: string, b: ExtendedBill, facts: Partial<Facts> | Record<string, unknown>,
  extraNumbers: number[] = [], extraMonths: string[] = [],
): GroundingIssues | null {
  const numbers = ungroundedNumbers(answer, b, facts, extraNumbers);
  const months = ungroundedMonths(answer, b, facts, extraMonths);
  const code = codeTokens(answer);
  return numbers.length || months.length || code.length ? { numbers, months, code } : null;
}

/** Appends " (Estimate: <method>.)" when the fact is a non-empty estimate and the answer never says "estimate". */
export function labelEstimate(answer: string, fact: Fact | undefined): string {
  if (!fact || !fact.isEstimate || !Object.keys(fact.values).length || /estimat/i.test(answer)) return answer;
  return `${answer} (Estimate: ${fact.method}.)`;
}
