import type { ExtendedBill } from '../../src/index.js';

export const ke0008: ExtendedBill = {
  "provider": "KE",
  "tariff": "A1-R",
  "sanctioned_load_kw": 3,
  "bill_month": "2026-04",
  "reading_date": "2026-04-03",
  "issue_date": "2026-04-07",
  "due_date": "2026-04-21",
  "previous_reading": 8819,
  "current_reading": 8970,
  "units_consumed": 151,
  "charges": [
    { "type": "fixed", "amount": 900 },
    { "type": "energy", "amount": 1054 },
    { "type": "energy", "amount": 663.51 },
    { "type": "quarterly_adjustment", "amount": 52.91 },
    { "type": "fpa", "amount": 125.27 },
    { "type": "surcharge", "amount": 64.93 }
  ],
  "total_charges": 2860.62,
  "taxes": [
    { "type": "electricity_duty", "amount": 29.41 },
    { "type": "gst", "amount": 520.21 },
    { "type": "municipal_tax", "amount": 20 }
  ],
  "total_taxes": 569.62,
  "current_bill": 3430.24,
  "arrears": -0.53,
  "payable_within_due_date": 3430,
  "payable_after_due_date": 3716,
  "history": [
    { "month": "2025-04", "units": 141, "bill_amount": null, "payment_amount": null, "payment_date": null, "status": null },
    { "month": "2025-05", "units": 138, "bill_amount": null, "payment_amount": null, "payment_date": null, "status": null },
    { "month": "2025-06", "units": 197, "bill_amount": null, "payment_amount": null, "payment_date": null, "status": null },
    { "month": "2025-07", "units": 239, "bill_amount": null, "payment_amount": null, "payment_date": null, "status": null },
    { "month": "2025-08", "units": 203, "bill_amount": null, "payment_amount": null, "payment_date": null, "status": null },
    { "month": "2025-09", "units": 176, "bill_amount": null, "payment_amount": null, "payment_date": null, "status": null },
    { "month": "2025-10", "units": 173, "bill_amount": null, "payment_amount": null, "payment_date": null, "status": null },
    { "month": "2025-11", "units": 187, "bill_amount": null, "payment_amount": null, "payment_date": null, "status": null },
    { "month": "2025-12", "units": 124, "bill_amount": null, "payment_amount": null, "payment_date": null, "status": null },
    { "month": "2026-01", "units": 96, "bill_amount": 2780.55, "payment_amount": 2780, "payment_date": "2026-01-15", "status": null },
    { "month": "2026-02", "units": 88, "bill_amount": 2782.51, "payment_amount": 2783, "payment_date": "2026-02-19", "status": null },
    { "month": "2026-03", "units": 115, "bill_amount": 2577.31, "payment_amount": 2577, "payment_date": "2026-03-16", "status": null },
    { "month": "2026-04", "units": 151, "bill_amount": null, "payment_amount": null, "payment_date": null, "status": null }
  ],
  "extras": {
    "net_metering": { "detected": false, "evidence": ["Single 'Energy' meter row with no export units", "No net-metering text printed"] },
    "fpa_reference_month": "2026-02",
    "late_surcharges": [
      { "label": "Late Payment Surcharge (5%)", "amount": 143.03, "applies_from": "2026-04-22" },
      { "label": "Late Payment Surcharge (10%)", "amount": 286.06, "applies_from": "2026-04-25" }
    ],
    "meter_rows": [ { "previous": 8819, "current": 8970, "units": 151, "label": "Energy" } ],
    "printed_split": { "energy_pct": 83.39, "taxes_pct": 16.61 },
    "notes": [
      "Amount payable 22-Apr to 24-Apr with 5% LPS: 3574",
      "Amount payable after 24-Apr-26 with 10% LPS: 3716",
      "Opening balance 2576.47, payments/adjustment -2577.00, previous dues -0.53",
      "FCA of XWDISCOs is also charged to KE consumers as part of Uniform FCA starting Jun 25"
    ]
  }
};
