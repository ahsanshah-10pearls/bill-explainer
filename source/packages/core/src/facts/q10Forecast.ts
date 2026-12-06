import type { ExtendedBill } from '../schema/index.js';
import { addMonths, currentUnits, monthLabel, monthLabels, monthsRange, unitsSeries, emptyFact, fact, historyMissing, NO_HISTORY, round2, unitsFor } from './history.js';

const MIN_RATIO = 0.5;
const MAX_RATIO = 2;
const MIN_BASE = 50;

export function q10(b: ExtendedBill) {
  if (historyMissing(b) || !b.bill_month) return emptyFact('forecast', NO_HISTORY, true);
  const next = addMonths(b.bill_month, 1);
  const cur = currentUnits(b);
  const lastYearSame = unitsFor(b, addMonths(next, -12));
  const lastYearCur = unitsFor(b, addMonths(b.bill_month, -12));
  const canYoY = cur !== null && cur > 0 && lastYearSame !== null && lastYearSame > 0 && lastYearCur !== null && lastYearCur > 0;
  let unstable: string | null = null;
  if (canYoY) {
    const ratio = cur / lastYearCur;
    const small = lastYearCur < MIN_BASE ? lastYearCur : lastYearSame < MIN_BASE ? lastYearSame : null;
    if (ratio < MIN_RATIO || ratio > MAX_RATIO || small !== null) {
      const smallMonth = small === null ? null : small === lastYearCur ? addMonths(b.bill_month, -12) : addMonths(next, -12);
      unstable = smallMonth && small !== null
        ? `year-over-year ratio unstable (${monthLabel(smallMonth)} had only ${small} units), so used the average of the last 3 months`
        : `year-over-year ratio unstable (${round2(ratio)}× is outside ${MIN_RATIO}–${MAX_RATIO}), so used the average of the last 3 months`;
    }
  }
  if (canYoY && unstable === null) {
    const expected = (lastYearSame * cur) / lastYearCur;
    return fact('same month last year × YoY ratio (current units / same month last year units)', {
      month: next, monthLabel: monthLabel(next), expected: round2(expected), approx: Math.round(expected), sameMonthLastYear: lastYearSame, sameMonthLastYearMonth: addMonths(next, -12), sameMonthLastYearLabel: monthLabel(addMonths(next, -12)), yoyRatio: round2(cur / lastYearCur),
    }, ['simple trend estimate; actual use depends on weather and habits'], true);
  }
  const printed = unitsSeries(b, monthsRange(b.bill_month, 12)).filter((x) => x.units !== null).slice(-3) as { month: string; units: number }[];
  if (!printed.length) return emptyFact('forecast', 'no units printed', true);
  const expected = printed.reduce((s, x) => s + x.units, 0) / printed.length;
  return fact('average of the last 3 printed months', {
    month: next, monthLabel: monthLabel(next), expected: round2(expected), approx: Math.round(expected), monthsUsed: printed.map((x) => x.month), monthsUsedLabels: monthLabels(printed.map((x) => x.month)),
  }, [unstable ?? 'same-month-last-year data not available; used recent average', 'simple trend estimate; actual use depends on weather and habits'], true);
}
