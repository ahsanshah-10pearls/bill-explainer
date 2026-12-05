import type { ExtendedBill } from '../schema/index.js';
import { addMonths, emptyFact, fact, hasNegativeUnits, historyMissing, NET_EXPORT_CAVEAT, NO_HISTORY, unitsSeries } from './history.js';

const method = 'compare last vs first of the last 3 printed months';

export function q09(b: ExtendedBill) {
  if (historyMissing(b) || !b.bill_month) return emptyFact(method, NO_HISTORY);
  const dir = (u: number[]) => (u.length < 2 ? null : u[u.length - 1]! > u[0]! ? 'up' : u[u.length - 1]! < u[0]! ? 'down' : 'flat');
  const series = (end: string) => unitsSeries(b, [addMonths(end, -2), addMonths(end, -1), end]);
  const incl = series(b.bill_month);
  const excl = series(addMonths(b.bill_month, -1));
  const printed = (s: typeof incl) => s.filter((x) => x.units !== null);
  const inclU = printed(incl).map((x) => x.units as number);
  const exclU = printed(excl).map((x) => x.units as number);
  const caveats: string[] = [];
  if (inclU.length < 3) caveats.push(`including current: only ${inclU.length} of 3 months printed`);
  if (exclU.length < 3) caveats.push(`excluding current: only ${exclU.length} of 3 months printed`);
  if (hasNegativeUnits(b)) caveats.push(NET_EXPORT_CAVEAT);
  if (inclU.length < 2 && exclU.length < 2) return emptyFact(method, 'not enough months printed');
  return fact(method, {
    inclMonths: printed(incl).map((x) => x.month), inclUnits: inclU, inclDirection: dir(inclU),
    exclMonths: printed(excl).map((x) => x.month), exclUnits: exclU, exclDirection: dir(exclU),
  }, caveats);
}
