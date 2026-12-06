import type { ExtendedBill } from '../schema/index.js';
import { emptyFact, fact, hasNegativeUnits, historyMissing, monthLabel, monthLabels, NET_EXPORT_CAVEAT, NO_HISTORY, unitsSeries, windowLast12 } from './history.js';

const method = 'maximum printed units over the window';

export function q02(b: ExtendedBill) {
  if (historyMissing(b) || !b.bill_month) return emptyFact(method, NO_HISTORY);
  const w = windowLast12(b);
  const max = (months: string[]) => {
    let best: { month: string; monthLabel: string; units: number } | null = null;
    for (const s of unitsSeries(b, months)) if (s.units !== null && (!best || s.units > best.units)) best = { month: s.month, monthLabel: monthLabel(s.month), units: s.units };
    return best;
  };
  const prev12 = max(w.prev12Months);
  const incl12 = max(w.incl12Months);
  const caveats = hasNegativeUnits(b) ? [NET_EXPORT_CAVEAT] : [];
  if (!prev12 && !incl12) return emptyFact(method, 'no units printed in the window');
  const ties = (months: string[], best: { units: number } | null) =>
    best ? unitsSeries(b, months).filter((x) => x.units === best.units).map((x) => x.month) : [];
  const prev12Ties = ties(w.prev12Months, prev12);
  const incl12Ties = ties(w.incl12Months, incl12);
  return fact(method, {
    prev12, incl12, prev12Ties, incl12Ties, prev12TiesLabels: monthLabels(prev12Ties), incl12TiesLabels: monthLabels(incl12Ties),
  }, caveats);
}
