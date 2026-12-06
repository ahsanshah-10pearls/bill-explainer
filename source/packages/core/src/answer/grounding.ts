import type { ExtendedBill } from '../schema/index.js';
import { toLevel1 } from '../schema/index.js';
import type { Facts } from '../facts/index.js';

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
