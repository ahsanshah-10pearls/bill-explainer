import { z } from 'zod';

export const PROVIDERS = ['KE', 'LESCO', 'IESCO'] as const;
export const CHARGE_TYPES = [
  'energy', 'fixed', 'fpa', 'quarterly_adjustment', 'surcharge', 'meter_rent', 'subsidy', 'other',
] as const;
export const TAX_TYPES = ['gst', 'electricity_duty', 'income_tax', 'municipal_tax', 'other_tax'] as const;

const num = z.number().nullable();
const date = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable();
const month = z.string().regex(/^\d{4}-\d{2}$/).nullable();

export const ChargeSchema = z.object({ type: z.enum(CHARGE_TYPES), amount: z.number() });
export const TaxSchema = z.object({ type: z.enum(TAX_TYPES), amount: z.number() });

// Key order here is the Level 1 output order.
export const Level1Schema = z.object({
  provider: z.enum(PROVIDERS).nullable(),
  tariff: z.string().nullable(),
  sanctioned_load_kw: num,
  bill_month: month,
  reading_date: date,
  issue_date: date,
  due_date: date,
  previous_reading: num,
  current_reading: num,
  units_consumed: num,
  charges: z.array(ChargeSchema),
  total_charges: num,
  taxes: z.array(TaxSchema),
  total_taxes: num,
  current_bill: num,
  arrears: num,
  payable_within_due_date: num,
  payable_after_due_date: num,
});

export type Level1 = z.infer<typeof Level1Schema>;
