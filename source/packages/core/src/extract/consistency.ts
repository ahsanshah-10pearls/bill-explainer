import type { ExtendedBill } from '../schema/index.js';

export interface ConsistencyIssue { field: string; message: string }

/** Tolerance for printed sums (bills round line items). */
const SUM_TOLERANCE = 1;

const sum = (xs: { amount: number }[]) => xs.reduce((a, x) => a + x.amount, 0);
const fmt = (n: number) => String(Math.round(n * 100) / 100);

/** Cross-checks between printed values. Never modifies the bill. */
export function checkConsistency(b: ExtendedBill): ConsistencyIssue[] {
  const issues: ConsistencyIssue[] = [];
  const { previous_reading: prev, current_reading: cur, units_consumed: units } = b;
  if (prev !== null && cur !== null && units !== null && cur - prev !== units) {
    issues.push({
      field: 'units_consumed',
      message: `current_reading ${cur} - previous_reading ${prev} = ${cur - prev}, but units_consumed is ${units}`,
    });
  }
  // KE prints every charge line above its subtotal; LESCO/IESCO print only a partial breakdown.
  if (b.provider === 'KE' && b.charges.length > 0 && b.total_charges !== null) {
    const s = sum(b.charges);
    if (Math.abs(s - b.total_charges) > SUM_TOLERANCE) {
      issues.push({ field: 'total_charges', message: `charges sum to ${fmt(s)}, but total_charges is ${b.total_charges}` });
    }
  }
  if (b.taxes.length > 0 && b.total_taxes !== null) {
    const s = sum(b.taxes);
    if (Math.abs(s - b.total_taxes) > SUM_TOLERANCE) {
      issues.push({ field: 'total_taxes', message: `taxes sum to ${fmt(s)}, but total_taxes is ${b.total_taxes}` });
    }
  }
  return issues;
}

/** Names of the checks that apply to this bill (i.e. whose inputs are all present). */
export function checksRun(b: ExtendedBill): string[] {
  const ran: string[] = [];
  if (b.previous_reading !== null && b.current_reading !== null && b.units_consumed !== null) ran.push('units_consumed');
  if (b.provider === 'KE' && b.charges.length > 0 && b.total_charges !== null) ran.push('total_charges');
  if (b.taxes.length > 0 && b.total_taxes !== null) ran.push('total_taxes');
  return ran;
}

/** The bill fields a re-read should look at again for one issue. */
export function fieldsFor(issue: ConsistencyIssue): string[] {
  switch (issue.field) {
    case 'units_consumed': return ['previous_reading', 'current_reading', 'units_consumed'];
    case 'total_charges': return ['charges', 'total_charges'];
    case 'total_taxes': return ['taxes', 'total_taxes'];
    default: return [issue.field];
  }
}
