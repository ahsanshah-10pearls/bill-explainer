import type { ExtendedBill, HistoryRow } from '../schema/index.js';

export type Fact = {
  values: Record<string, unknown>;
  method: string;
  caveats: string[];
  isEstimate: boolean;
};
export type FactKey = 'Q1' | 'Q2' | 'Q3' | 'Q4' | 'Q5' | 'Q6' | 'Q7' | 'Q8' | 'Q9' | 'Q10' | 'Q11' | 'Q12';
export type Facts = Record<FactKey, Fact>;

export const round2 = (n: number): number => Math.round((n + Number.EPSILON) * 100) / 100;

export function addMonths(month: string, delta: number): string {
  const [y, m] = month.split('-').map(Number) as [number, number];
  const t = y * 12 + (m - 1) + delta;
  return `${Math.floor(t / 12)}-${String((t % 12) + 1).padStart(2, '0')}`;
}

export const fact = (method: string, values: Record<string, unknown>, caveats: string[] = [], isEstimate = false): Fact => ({
  values, method, caveats, isEstimate,
});

export const emptyFact = (method: string, caveat: string, isEstimate = false): Fact => fact(method, {}, [caveat], isEstimate);

export const rowFor = (b: ExtendedBill, month: string): HistoryRow | undefined => b.history.find((r) => r.month === month);

export const unitsFor = (b: ExtendedBill, month: string): number | null => rowFor(b, month)?.units ?? null;

/** Units for the bill month: its history row, else units_consumed. */
export function currentUnits(b: ExtendedBill): number | null {
  if (!b.bill_month) return b.units_consumed;
  return unitsFor(b, b.bill_month) ?? b.units_consumed;
}

const MONTH_NAMES = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

/** Human label for a 'YYYY-MM' month, e.g. '2026-07' -> 'July 2026'. Returns null for anything else. */
export function monthLabel(month: string): string;
export function monthLabel(month: string | null | undefined): string | null;
export function monthLabel(month: string | null | undefined): string | null {
  const m = typeof month === 'string' ? /^(\d{4})-(\d{2})$/.exec(month) : null;
  if (!m) return null;
  const i = Number(m[2]) - 1;
  return i >= 0 && i < 12 ? `${MONTH_NAMES[i]} ${m[1]}` : null;
}

export const monthLabels = (months: string[]): string[] => months.map((m) => monthLabel(m) ?? m);

export const monthsRange = (end: string, count: number): string[] =>
  Array.from({ length: count }, (_, i) => addMonths(end, i - count + 1));

/** prev12: the 12 months before bill_month. incl12: the 12 months ending at bill_month. Rows are in month order; missing months are absent. */
export function windowLast12(b: ExtendedBill): { prev12: HistoryRow[]; incl12: HistoryRow[]; prev12Months: string[]; incl12Months: string[] } {
  if (!b.bill_month) return { prev12: [], incl12: [], prev12Months: [], incl12Months: [] };
  const incl12Months = monthsRange(b.bill_month, 12);
  const prev12Months = monthsRange(addMonths(b.bill_month, -1), 12);
  const pick = (ms: string[]) => ms.map((m) => rowFor(b, m)).filter((r): r is HistoryRow => !!r);
  return { prev12: pick(prev12Months), incl12: pick(incl12Months), prev12Months, incl12Months };
}

/** Printed units per month for a list of months (null where absent). For the bill month, falls back to units_consumed. */
export function unitsSeries(b: ExtendedBill, months: string[]): { month: string; units: number | null }[] {
  return months.map((month) => ({
    month,
    units: month === b.bill_month ? currentUnits(b) : unitsFor(b, month),
  }));
}

export const hasNegativeUnits = (b: ExtendedBill): boolean => b.history.some((r) => r.units !== null && r.units < 0);

export const NET_EXPORT_CAVEAT = 'Negative unit values mean net export (net metering); calculated on the printed values.';

export const NO_HISTORY = 'history not printed';
export const historyMissing = (b: ExtendedBill): boolean => b.history.length === 0;
