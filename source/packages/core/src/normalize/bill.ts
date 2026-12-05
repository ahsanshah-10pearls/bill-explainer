import { parseAmount } from './amount.js';
import { parseDate, parseMonth } from './date.js';

type Rec = Record<string, unknown>;
const isRec = (v: unknown): v is Rec => typeof v === 'object' && v !== null && !Array.isArray(v);

function coerce(o: Rec, keys: string[], fn: (v: unknown) => unknown): Rec {
  const out: Rec = { ...o };
  for (const k of keys) if (k in out) out[k] = fn(out[k]);
  return out;
}

function mapArr(v: unknown, fn: (r: Rec) => Rec): unknown {
  return Array.isArray(v) ? v.map((r) => (isRec(r) ? fn(r) : r)) : v;
}

const NUMERIC = [
  'sanctioned_load_kw', 'previous_reading', 'current_reading', 'units_consumed', 'total_charges',
  'total_taxes', 'current_bill', 'arrears', 'payable_within_due_date', 'payable_after_due_date',
];

/** Coerce every numeric/date/month field of a raw model JSON; leaves everything else untouched. */
export function normalizeRawBill(raw: unknown): unknown {
  if (!isRec(raw)) return raw;
  let out = coerce(raw, NUMERIC, parseAmount);
  out = coerce(out, ['reading_date', 'issue_date', 'due_date'], parseDate);
  out = coerce(out, ['bill_month'], parseMonth);
  const amt = (r: Rec) => coerce(r, ['amount'], parseAmount);
  if ('charges' in out) {
    // Subsidies are always credits: force a negative sign whatever the model wrote.
    out.charges = mapArr(out.charges, (r) => {
      const c = amt(r);
      return c.type === 'subsidy' && typeof c.amount === 'number' ? { ...c, amount: -Math.abs(c.amount) } : c;
    });
  }
  if ('taxes' in out) out.taxes = mapArr(out.taxes, amt);
  if ('history' in out) {
    out.history = mapArr(out.history, (r) => {
      let h = coerce(r, ['units', 'bill_amount', 'payment_amount'], parseAmount);
      h = coerce(h, ['payment_date'], parseDate);
      return coerce(h, ['month'], parseMonth);
    });
  }
  if (isRec(out.extras)) {
    let ex: Rec = { ...out.extras };
    if ('late_surcharges' in ex) ex.late_surcharges = mapArr(ex.late_surcharges, amt);
    if ('meter_rows' in ex) {
      ex.meter_rows = mapArr(ex.meter_rows, (r) => coerce(r, ['previous', 'current', 'units'], parseAmount));
    }
    if (isRec(ex.printed_split)) {
      ex = { ...ex, printed_split: coerce(ex.printed_split, ['energy_pct', 'taxes_pct'], parseAmount) };
    }
    out = { ...out, extras: ex };
  }
  return out;
}
