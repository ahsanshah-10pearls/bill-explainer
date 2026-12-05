import { nullLevel1, type ExtendedBill, type HistoryRow } from '../../src/index.js';

export const row = (month: string, over: Partial<HistoryRow> = {}): HistoryRow => ({
  month, units: null, bill_amount: null, payment_amount: null, payment_date: null, status: null, ...over,
});

export const mk = (over: Partial<ExtendedBill> = {}): ExtendedBill => ({
  ...nullLevel1('KE'),
  bill_month: '2026-04',
  history: [],
  extras: {
    net_metering: { detected: false, evidence: [] },
    fpa_reference_month: null, late_surcharges: [], meter_rows: [], printed_split: null, notes: [],
  },
  ...over,
});
