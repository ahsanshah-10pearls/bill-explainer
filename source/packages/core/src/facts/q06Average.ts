import type { ExtendedBill } from '../schema/index.js';
import { currentUnits, emptyFact, fact, hasNegativeUnits, historyMissing, NET_EXPORT_CAVEAT, NO_HISTORY, round2, unitsSeries, windowLast12 } from './history.js';

const method = 'mean of printed monthly units (null months skipped)';

export function q06(b: ExtendedBill) {
  if (historyMissing(b) || !b.bill_month) return emptyFact(method, NO_HISTORY);
  const w = windowLast12(b);
  const stats = (months: string[]) => {
    const s = unitsSeries(b, months);
    const used = s.filter((x) => x.units !== null).map((x) => x.units as number);
    return { avg: used.length ? used.reduce((a, c) => a + c, 0) / used.length : null, n: used.length, missing: s.filter((x) => x.units === null).map((x) => x.month) };
  };
  const prev = stats(w.prev12Months);
  const incl = stats(w.incl12Months);
  const current = currentUnits(b);
  if (prev.avg === null && incl.avg === null) return emptyFact(method, 'no units printed in the window');
  const caveats: string[] = [];
  if (prev.missing.length) caveats.push(`previous-12 average uses ${prev.n} of 12 months; not printed: ${prev.missing.join(', ')}`);
  if (incl.missing.length) caveats.push(`including-current average uses ${incl.n} of 12 months; not printed: ${incl.missing.join(', ')}`);
  if (hasNegativeUnits(b)) caveats.push(NET_EXPORT_CAVEAT);
  return fact(method, {
    avgPrev12: prev.avg === null ? null : round2(prev.avg),
    avgIncl12: incl.avg === null ? null : round2(incl.avg),
    current,
    diffVsPrev: current !== null && prev.avg !== null ? round2(current - prev.avg) : null,
    diffVsIncl: current !== null && incl.avg !== null ? round2(current - incl.avg) : null,
    monthsUsed: prev.n,
    monthsUsedPrev12: prev.n,
    monthsUsedIncl12: incl.n,
  }, caveats);
}
