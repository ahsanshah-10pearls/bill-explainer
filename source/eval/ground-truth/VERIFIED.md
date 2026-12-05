# Ground truth: verification record

All five training bills were drafted by Claude Code from the images (not through the app's extractor), then checked field by field against the images by Syed Muhammad Ahsan Hameed on 2026-12-05.

## Judgement-call rulings (decided by the user, applied to the labels and to the extraction prompt)

1. **LESCO/IESCO charges section.** "Total Electricity Charges" and "Net Electricity Charges" are subtotals. A printed "Subsidies" amount is a charge line (`subsidy`, negative). A printed "Total FPA" is a charge line (`fpa`). `total_charges` is Net Electricity Charges when printed, otherwise Total Electricity Charges.
2. **Multiple meter registers (net metering).** `previous_reading` and `current_reading` are null. Every register goes in `extras.meter_rows`.
3. **No single "units this month" figure printed.** `units_consumed` is null; never compute import minus export.
4. **Payable after due date printed as text** (e.g. "NOT TO BE PAID"). The value is null.

## Values read with care

- LESCO_0005, Jul 2025 history units: read as 781 (the column header overprints the cell).
- LESCO_0006 arrears: printed "39411 / 2". Recorded as 39411, since grand total 44912 = current bill 5501 + 39411.
- KESC_0004 billing history: the pay-dates (Oct–Dec 2025) are recorded as printed against bill months 03/26–05/26.
