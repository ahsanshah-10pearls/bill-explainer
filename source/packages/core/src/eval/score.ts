import { Level1Schema, type HistoryRow, type Level1 } from '../schema/index.js';

export interface FieldResult { field: string; ok: boolean; pred: unknown; truth: unknown }

const LEVEL1_KEYS = Object.keys(Level1Schema.shape) as (keyof Level1)[];
const HISTORY_SCORED = ['units', 'bill_amount', 'payment_amount'] as const;

function scalarEq(a: unknown, b: unknown): boolean {
  if (a === null || a === undefined || b === null || b === undefined) {
    return (a ?? null) === null && (b ?? null) === null;
  }
  if (typeof a === 'number' && typeof b === 'number') return a === b || (a === 0 && b === 0);
  if (typeof a === 'string' && typeof b === 'string') return a.trim() === b.trim();
  return false;
}

function multiset(items: { type: string; amount: number }[]): string[] {
  return items.map((i) => `${i.type}:${i.amount === 0 ? 0 : i.amount}`).sort();
}

function listEq(a: unknown, b: unknown): boolean {
  const x = multiset((a ?? []) as { type: string; amount: number }[]);
  const y = multiset((b ?? []) as { type: string; amount: number }[]);
  return x.length === y.length && x.every((v, i) => v === y[i]);
}

export function scoreLevel1(pred: Level1, truth: Level1): FieldResult[] {
  return LEVEL1_KEYS.map((field) => {
    const p = pred[field];
    const t = truth[field];
    const ok = field === 'charges' || field === 'taxes' ? listEq(p, t) : scalarEq(p, t);
    return { field, ok, pred: p, truth: t };
  });
}

/** Rows matched by month. Cells: units, bill_amount, payment_amount (payment_date/status are not scored). */
export function scoreHistory(pred: HistoryRow[], truth: HistoryRow[]): FieldResult[] {
  const predBy = new Map(pred.map((r) => [r.month, r]));
  const truthMonths = new Set(truth.map((r) => r.month));
  const out: FieldResult[] = [];
  for (const t of truth) {
    const p = predBy.get(t.month);
    for (const k of HISTORY_SCORED) {
      out.push({ field: `history.${t.month}.${k}`, ok: p ? scalarEq(p[k], t[k]) : false, pred: p ? p[k] : undefined, truth: t[k] });
    }
  }
  for (const p of pred) {
    if (!truthMonths.has(p.month)) out.push({ field: `history.${p.month}`, ok: false, pred: p, truth: undefined });
  }
  return out;
}
