import type { ExtendedBill } from '../schema/index.js';
import { addMonths, emptyFact, fact, hasNegativeUnits, historyMissing, monthLabel, monthLabels, NET_EXPORT_CAVEAT, NO_HISTORY, unitsSeries } from './history.js';

const method = 'compare last vs first of the last 3 printed months';

type Dir = 'up' | 'down' | 'flat';
const step = (a: number, b: number): Dir => (b > a ? 'up' : b < a ? 'down' : 'flat');

export function q09(b: ExtendedBill) {
  if (historyMissing(b) || !b.bill_month) return emptyFact(method, NO_HISTORY);
  const dir = (u: number[]): Dir | null => (u.length < 2 ? null : step(u[0]!, u[u.length - 1]!));
  const series = (end: string) => unitsSeries(b, [addMonths(end, -2), addMonths(end, -1), end]);
  const incl = series(b.bill_month);
  const excl = series(addMonths(b.bill_month, -1));
  const printed = (s: typeof incl) => s.filter((x) => x.units !== null) as { month: string; units: number }[];
  const describe = (s: typeof incl) => {
    const p = printed(s);
    const units = p.map((x) => x.units);
    const steps = units.slice(1).map((u, i) => step(units[i]!, u));
    const d = dir(units);
    const parts = p.map((x, i) => `${monthLabel(x.month)}: ${x.units} units${i > 0 ? ` (${steps[i - 1]})` : ''}`);
    const summary = p.length < 2 ? null
      : `${parts.join(', ')}; overall ${d === 'flat' ? 'flat' : d} ${d === 'flat' ? `at ${units[0]}` : `from ${units[0]} to ${units[units.length - 1]}`}`;
    return { months: p.map((x) => x.month), units, steps, d, summary };
  };
  const i = describe(incl);
  const e = describe(excl);
  const caveats: string[] = [];
  if (i.units.length < 3) caveats.push(`including current: only ${i.units.length} of 3 months printed`);
  if (e.units.length < 3) caveats.push(`excluding current: only ${e.units.length} of 3 months printed`);
  if (hasNegativeUnits(b)) caveats.push(NET_EXPORT_CAVEAT);
  if (i.units.length < 2 && e.units.length < 2) return emptyFact(method, 'not enough months printed');
  return fact(method, {
    inclMonths: i.months, inclMonthLabels: monthLabels(i.months), inclUnits: i.units, inclDirection: i.d,
    inclStepDirections: i.steps, inclSummary: i.summary,
    exclMonths: e.months, exclMonthLabels: monthLabels(e.months), exclUnits: e.units, exclDirection: e.d,
    exclStepDirections: e.steps, exclSummary: e.summary,
  }, caveats);
}
