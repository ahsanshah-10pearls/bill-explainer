import type { ExtendedBill } from '../schema/index.js';
import { emptyFact, fact, hasNegativeUnits, historyMissing, monthLabels, NET_EXPORT_CAVEAT, NO_HISTORY, round2, unitsSeries, windowLast12 } from './history.js';

const method = 'summer (Jun-Aug) vs winter (Dec-Feb) printed units in the 12 months ending at the bill month';

export function q07(b: ExtendedBill) {
  if (historyMissing(b) || !b.bill_month) return emptyFact(method, NO_HISTORY);
  const s = unitsSeries(b, windowLast12(b).incl12Months);
  const season = (months: number[]) => s.filter((x) => months.includes(Number(x.month.slice(5))));
  const sum = (xs: typeof s) => {
    const used = xs.filter((x) => x.units !== null);
    return { total: used.reduce((a, c) => a + (c.units as number), 0), n: used.length, missing: xs.filter((x) => x.units === null).map((x) => x.month) };
  };
  const summer = sum(season([6, 7, 8]));
  const winter = sum(season([12, 1, 2]));
  if (!summer.n || !winter.n) return emptyFact(method, 'summer or winter months not printed');
  const caveats: string[] = [];
  if (summer.n !== 3 || winter.n !== 3) caveats.push(`summer uses ${summer.n} of 3 months and winter ${winter.n} of 3; compare averages`);
  if (hasNegativeUnits(b)) caveats.push(NET_EXPORT_CAVEAT);
  const idx = (m: string) => Number(m.slice(0, 4)) * 12 + Number(m.slice(5));
  const mixed = (ms: string[]) => ms.length > 1 && Math.max(...ms.map(idx)) - Math.min(...ms.map(idx)) > 2;
  const used = (xs: typeof s) => xs.filter((x) => x.units !== null).map((x) => x.month).sort();
  const summerMonths = used(season([6, 7, 8]));
  const winterMonths = used(season([12, 1, 2]));
  if (mixed(summerMonths)) caveats.push(`summer mixes ${summerMonths.join(', ')} from different years`);
  if (mixed(winterMonths)) caveats.push(`winter mixes ${winterMonths.join(', ')} from different years`);
  const sAvg = summer.total / summer.n;
  const wAvg = winter.total / winter.n;
  return fact(method, {
    summerTotal: summer.total, winterTotal: winter.total, diffTotal: summer.total - winter.total,
    summerAvg: round2(sAvg), winterAvg: round2(wAvg), diffAvg: round2(sAvg - wAvg),
    summerMonths, winterMonths, summerMonthLabels: monthLabels(summerMonths), winterMonthLabels: monthLabels(winterMonths), summerMonthsUsed: summer.n, winterMonthsUsed: winter.n,
  }, caveats);
}
