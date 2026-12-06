# Subagent 007: Review Task 3 (spec + quality)

Date: 2026-12-05

## User

You are reviewing one task's implementation: first spec compliance, then quality. Task-scoped gate.

## What Was Requested
Task brief: ~/dev/10pearls/challenges/bill-explainer/.superpowers/sdd/2026-12-05-bill-decoder/task-3-brief.md
Controller rulings binding this task:
- normalizeRawBill coerces ExtendedBill numeric fields (sanctioned_load_kw, previous_reading, current_reading, units_consumed, total_charges, total_taxes, current_bill, arrears, payable_within_due_date, payable_after_due_date; charges[].amount, taxes[].amount; history[].units/bill_amount/payment_amount; extras.late_surcharges[].amount; extras.meter_rows[].previous/current/units; extras.printed_split.energy_pct/taxes_pct), dates (reading_date, issue_date, due_date, history[].payment_date → YYYY-MM-DD), months (bill_month, history[].month → YYYY-MM); leaves other fields untouched; never throws on odd shapes.
- parseAmount strips Rs/Rs./PKR/commas/spaces; CR suffix (any case) or trailing "-" → negative; leading "-" kept; empty/null/undefined/"—"/"-"/"N/A" → null; non-finite → null.
- parseDate returns null on unparseable input; accepts ordinals, month names any case, separators space/-/., 2- or 4-digit years (20YY), ISO passthrough. parseMonth also accepts YYYY-MM and MM/YY.
- providerFromBillId throws a clear Error for unknown prefixes.
- A test parses ExtendedBillSchema.parse(normalizeRawBill(rawFixture)).
- Core is browser-safe (no Node-only imports).

Global constraints: amounts are numbers in PKR (Rs. 19,964 → 19964); credits negative (38209CR → -38209); dates 22nd Sep 2026 → 2026-09-22, MAR 2026 → 2026-03; KESC bill_id prefix → provider KE; null for unavailable; extract values as printed (no rounding).

## Implementer's claims
~/dev/10pearls/challenges/bill-explainer/.superpowers/sdd/2026-12-05-bill-decoder/task-3-report.md

## Diff
Base 8f9cf24, Head 5016b3f. Diff file: ~/dev/10pearls/challenges/bill-explainer/.superpowers/sdd/2026-12-05-bill-decoder/review-8f9cf24..5016b3f.diff
Read once. One focused check per named risk only. Read-only. Don't re-run the suite unless a specific doubt needs one focused test. Don't dispatch subagents. Verify claims against the diff. Pay attention to rounding/float issues (values must be as printed) and invalid-date edge cases (e.g. 31 Feb).

## Output
Begin directly: ### Spec Compliance (✅/❌ file:line; ⚠️) / ### Strengths / ### Issues (Critical/Important/Minor with file:line, what, why, fix) / ### Assessment — Task quality: Approved | Needs fixes, 1-2 sentences.

- tool `Read`: ~/dev/10pearls/challenges/bill-explainer/.superpowers/sdd/2026-12-05-bill-decoder/review-8f… [truncated 19 chars]
  - result: 1 # Review package: 8f9cf24..HEAD 2 3 ## Commits 4 5016b3f feat(core): value normalisers 5 6 ## Files changed 7 source/packages/core/src/index.ts | 1 + 8 source/packages/core/src/normalize/amount.ts | 14 +++++ 9 source/packages/core/src/normalize/bill.ts | 50 +++++++++++++++ 10 source/packages/core/src/normalize/date.ts | 49 +++++++++++++++ 11 source/packages/core/src/normalize/index.ts | 4 ++ 12 source/packages/core/src/normalize/provider.ts | 9 +++ 13 source/packages/core/test/normalize.test.t… [truncated 11801 chars]
- tool `SubagentHandback`: 
  - result: {"success":true,"message":"Report delivered to your caller."}
