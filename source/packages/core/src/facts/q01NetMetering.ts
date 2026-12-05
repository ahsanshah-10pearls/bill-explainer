import type { ExtendedBill } from '../schema/index.js';
import { fact, hasNegativeUnits } from './history.js';

export function q01(b: ExtendedBill) {
  const evidence = [...b.extras.net_metering.evidence];
  const neg = b.history.filter((r) => r.units !== null && r.units < 0).map((r) => r.month);
  if (neg.length) evidence.push(`negative units in history (${neg.join(', ')})`);
  if (b.extras.meter_rows.length > 1) evidence.push(`${b.extras.meter_rows.length} meter rows printed (import/export)`);
  const detected = b.extras.net_metering.detected || hasNegativeUnits(b) || b.extras.meter_rows.length > 1;
  if (!detected && b.extras.meter_rows.length === 1 && !evidence.some((e) => /single/i.test(e))) {
    evidence.push('single energy meter row, no export units');
  }
  return fact('extras.net_metering OR negative history units OR multiple meter rows', { detected, evidence, tariff: b.tariff });
}
