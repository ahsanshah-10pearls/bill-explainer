import type { ExtendedBill } from '../schema/index.js';
import { addMonths, currentUnits, emptyFact, fact, historyMissing, monthLabel, NO_HISTORY, round2, unitsFor } from './history.js';

const method = 'scale variable charges by last month / current units; keep fixed charges; taxes proportional to charges';

export function q12(b: ExtendedBill) {
  if (historyMissing(b) || !b.bill_month) return emptyFact(method, NO_HISTORY, true);
  const cur = currentUnits(b);
  const lastMonth = addMonths(b.bill_month, -1);
  const last = unitsFor(b, lastMonth);
  if (cur === null || last === null) return emptyFact(method, 'current or last month units not printed', true);
  if (cur <= 0 || last < 0) return emptyFact(method, 'estimate not meaningful for net-export months (zero or negative units)', true);
  const sum = (xs: { amount: number }[]) => xs.reduce((a, c) => a + c.amount, 0);
  const totalCharges = b.total_charges ?? (b.charges.length ? sum(b.charges) : null);
  const totalTaxes = b.total_taxes ?? (b.taxes.length ? sum(b.taxes) : null);
  if (totalCharges === null || totalCharges <= 0 || totalTaxes === null) return emptyFact(method, 'charges or taxes totals not printed', true);
  const r = last / cur;
  const fixedParts = sum(b.charges.filter((c) => c.type === 'fixed' || c.type === 'meter_rent'));
  const estCharges = fixedParts + (totalCharges - fixedParts) * r;
  const estTaxes = totalTaxes * (estCharges / totalCharges);
  return fact(method, {
    lastMonth, lastMonthLabel: monthLabel(lastMonth), lastMonthUnits: last, currentMonth: b.bill_month, currentMonthLabel: monthLabel(b.bill_month), currentUnits: cur, ratio: round2(r), fixedParts: round2(fixedParts),
    estCharges: round2(estCharges), estTaxes: round2(estTaxes), total: round2(estCharges + estTaxes),
  }, ['rough estimate: ignores slab changes, rate changes, FPA/adjustment changes and arrears'], true);
}
