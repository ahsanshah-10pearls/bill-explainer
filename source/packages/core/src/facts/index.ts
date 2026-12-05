import type { ExtendedBill } from '../schema/index.js';
import type { Facts } from './history.js';
import { q01 } from './q01NetMetering.js';
import { q02 } from './q02Highest.js';
import { q03 } from './q03Fpa.js';
import { q04 } from './q04LateSurcharge.js';
import { q05 } from './q05YoY.js';
import { q06 } from './q06Average.js';
import { q07 } from './q07Seasons.js';
import { q08 } from './q08Payments.js';
import { q09 } from './q09Trend.js';
import { q10 } from './q10Forecast.js';
import { q11 } from './q11SetAside.js';
import { q12 } from './q12SameUnits.js';

export { windowLast12, round2 } from './history.js';
export type { Fact, FactKey, Facts } from './history.js';

export function computeFacts(b: ExtendedBill): Facts {
  return {
    Q1: q01(b), Q2: q02(b), Q3: q03(b), Q4: q04(b), Q5: q05(b), Q6: q06(b),
    Q7: q07(b), Q8: q08(b), Q9: q09(b), Q10: q10(b), Q11: q11(b), Q12: q12(b),
  };
}
