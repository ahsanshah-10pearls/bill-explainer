import type { ExtendedBill } from '../schema/index.js';
import { emptyFact, fact, monthLabel, round2 } from './history.js';

const method = 'sum of charges of type fpa; month from the printed FPA reference month';

export function q03(b: ExtendedBill) {
  const fpa = b.charges.filter((c) => c.type === 'fpa');
  if (!fpa.length) return emptyFact(method, 'FPA not printed');
  const caveats = b.extras.fpa_reference_month ? [] : ['FPA reference month not printed'];
  return fact(method, { amount: round2(fpa.reduce((s, c) => s + c.amount, 0)), month: b.extras.fpa_reference_month, monthLabel: monthLabel(b.extras.fpa_reference_month) }, caveats);
}
