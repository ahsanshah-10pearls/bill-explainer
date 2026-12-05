import type { ExtendedBill } from '../schema/index.js';
import { emptyFact, fact } from './history.js';

const method = 'printed late payment surcharges and the payable after due date';

export function q04(b: ExtendedBill) {
  const surcharges = b.extras.late_surcharges.map((s) => ({ label: s.label, amount: s.amount, applies_from: s.applies_from }));
  if (!surcharges.length && b.payable_after_due_date === null) return emptyFact(method, 'late surcharges not printed');
  return fact(method, {
    surcharges,
    payable_within: b.payable_within_due_date,
    payable_after: b.payable_after_due_date,
    due_date: b.due_date,
  });
}
