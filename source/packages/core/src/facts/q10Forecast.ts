import type { ExtendedBill } from '../schema/index.js';
import { addMonths, currentUnits, emptyFact, fact, historyMissing, NO_HISTORY, round2, unitsFor } from './history.js';

export function q10(b: ExtendedBill) {
  if (historyMissing(b) || !b.bill_month) return emptyFact('forecast', NO_HISTORY, true);
  const next = addMonths(b.bill_month, 1);
  const cur = currentUnits(b);
  const lastYearSame = unitsFor(b, addMonths(next, -12));
  const lastYearCur = unitsFor(b, addMonths(b.bill_month, -12));
  if (cur !== null && cur > 0 && lastYearSame !== null && lastYearSame > 0 && lastYearCur !== null && lastYearCur > 0) {
    const expected = (lastYearSame * cur) / lastYearCur;
    return fact('same month last year × YoY ratio (current units / same month last year units)', {
      month: next, expected: round2(expected), approx: Math.round(expected), sameMonthLastYear: lastYearSame, yoyRatio: round2(cur / lastYearCur),
    }, ['simple trend estimate; actual use depends on weather and habits'], true);
  }
  const printed = Object.values(
    Object.fromEntries(
      b.history
        .filter((r) => r.units !== null && r.month <= b.bill_month!)
        .map((r) => [r.month, { month: r.month, units: r.month === b.bill_month ? (cur as number) : (r.units as number) }]),
    ),
  ).sort((a, c) => a.month.localeCompare(c.month)).slice(-3);
  if (!printed.length) return emptyFact('forecast', 'no units printed', true);
  const expected = printed.reduce((s, x) => s + x.units, 0) / printed.length;
  return fact('average of the last 3 printed months', {
    month: next, expected: round2(expected), approx: Math.round(expected), monthsUsed: printed.map((x) => x.month),
  }, ['same-month-last-year data not available; used recent average', 'simple trend estimate; actual use depends on weather and habits'], true);
}
