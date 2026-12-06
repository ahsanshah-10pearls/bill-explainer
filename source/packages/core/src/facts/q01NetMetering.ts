import type { ExtendedBill } from '../schema/index.js';
import { fact, hasNegativeUnits } from './history.js';

const NET_TEXT = /net[\s-]?meter/i;

export function q01(b: ExtendedBill) {
  const evidence = [...b.extras.net_metering.evidence];
  const rows = b.extras.meter_rows;
  const neg = b.history.filter((r) => r.units !== null && r.units < 0).map((r) => r.month);
  if (neg.length) evidence.push(`negative units in history (${neg.join(', ')})`);

  // Several meter rows are evidence only when they look like import/export registers or one runs negative.
  // Peak/off-peak rows alone are a time-of-use meter, which is a standard connection.
  const importExport = rows.length > 1 && (rows.some((r) => r.label !== null && /import|export|net/i.test(r.label))
    || rows.some((r) => r.units !== null && r.units < 0));
  const timeOfUse = rows.length > 1 && rows.some((r) => r.label !== null && /peak/i.test(r.label));
  if (importExport) evidence.push(`${rows.length} meter rows printed (import/export)`);

  const printedText = [...b.extras.notes, b.tariff ?? ''].some((t) => NET_TEXT.test(t));
  if (printedText && !evidence.some((e) => NET_TEXT.test(e))) evidence.push('"NET METERING" printed on the bill');
  const detected = b.extras.net_metering.detected || hasNegativeUnits(b) || importExport || printedText;
  // A credit alone can come from overpayment or an adjustment, so it only supports other evidence.
  if (detected && b.current_bill !== null && b.current_bill < 0) evidence.push('current bill is a credit (CR)');
  if (!detected && timeOfUse) evidence.push('time-of-use (peak/off-peak) registers, which is a standard connection; no import/export or negative units');
  if (!detected && rows.length === 1 && !evidence.some((e) => /single/i.test(e))) {
    evidence.push('single energy meter row, no export units');
  }
  return fact('extras.net_metering OR printed NET METERING text OR negative units OR import/export meter rows', { detected, evidence, tariff: b.tariff });
}
