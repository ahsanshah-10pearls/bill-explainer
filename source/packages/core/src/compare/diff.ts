import { toLevel1, type Level1 } from '../schema/index.js';

export interface FieldDiff { field: string; a: unknown; b: unknown; delta: number | null }
export interface TypeDiff { type: string; a: number | null; b: number | null; delta: number | null }

const round2 = (n: number): number => Math.round((n + Number.EPSILON) * 100) / 100;
const delta = (a: unknown, b: unknown): number | null =>
  typeof a === 'number' && typeof b === 'number' ? round2(b - a) : null;

/** Scalar Level 1 fields compared A to B. List fields (charges, taxes) use diffByType. */
export function diffBills(a: Level1, b: Level1): FieldDiff[] {
  // toLevel1 drops ExtendedBill extras (history, extras) if a full bill is passed in.
  a = toLevel1(a as never);
  b = toLevel1(b as never);
  return (Object.keys(a) as (keyof Level1)[])
    .filter((k) => k !== 'charges' && k !== 'taxes')
    .map((k) => ({ field: k, a: a[k], b: b[k], delta: delta(a[k], b[k]) }));
}

/** Sums amounts per type on each side; a type missing from a side is null (absence stays visible). */
export function diffByType(a: { type: string; amount: number }[], b: { type: string; amount: number }[]): TypeDiff[] {
  const sum = (rows: { type: string; amount: number }[]) => {
    const m = new Map<string, number>();
    for (const r of rows) m.set(r.type, (m.get(r.type) ?? 0) + r.amount);
    return m;
  };
  const sa = sum(a), sb = sum(b);
  const types = [...new Set([...sa.keys(), ...sb.keys()])];
  return types.map((type) => {
    const x = sa.has(type) ? round2(sa.get(type)!) : null;
    const y = sb.has(type) ? round2(sb.get(type)!) : null;
    return { type, a: x, b: y, delta: delta(x, y) };
  });
}

export const diffTaxes = diffByType;
