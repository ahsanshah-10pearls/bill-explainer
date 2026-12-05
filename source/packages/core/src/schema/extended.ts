import { z } from 'zod';
import { Level1Schema, type Level1 } from './level1.js';

const num = z.number().nullable();
const str = z.string().nullable();

export const HistoryRowSchema = z.object({
  month: z.string().regex(/^\d{4}-\d{2}$/),
  units: num,
  bill_amount: num,
  payment_amount: num,
  payment_date: str,
  status: str,
});

export const ExtrasSchema = z.object({
  net_metering: z.object({ detected: z.boolean(), evidence: z.array(z.string()) }),
  fpa_reference_month: str,
  late_surcharges: z.array(z.object({ label: z.string(), amount: num, applies_from: str })),
  meter_rows: z.array(z.object({ previous: num, current: num, units: num, label: str })),
  printed_split: z.object({ energy_pct: num, taxes_pct: num }).nullable(),
  notes: z.array(z.string()),
});

export const ExtendedBillSchema = Level1Schema.extend({
  history: z.array(HistoryRowSchema),
  extras: ExtrasSchema,
});

export type HistoryRow = z.infer<typeof HistoryRowSchema>;
export type Extras = z.infer<typeof ExtrasSchema>;
export type ExtendedBill = Level1 & { history: HistoryRow[]; extras: Extras };
