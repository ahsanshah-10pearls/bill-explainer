# Subagent 023: Review Task 11 (spec + quality)

Date: 2026-12-05

## User

You are reviewing one task's implementation: first spec compliance, then quality. Task-scoped gate. Numbers in these calculators are scored directly in a competition, so correctness matters most.

## What Was Requested
Task brief: ~/dev/10pearls/challenges/bill-explainer/.superpowers/sdd/2026-12-05-bill-decoder/task-11-brief.md
The 12 questions: Q1 net-metered or standard + how told; Q2 highest-units month in last 12 months; Q3 FPA/FCA amount and month; Q4 late payment surcharges if not paid on time; Q5 more than same month last year?; Q6 average monthly units and how this month compares; Q7 how many more units in summer (Jun–Aug) than winter (Dec–Feb); Q8 looking at payments for the 12 months shown, paid every bill?; Q9 up or down over last 3 months; Q10 based on 12-month trend, expected units next month; Q11 monthly set-aside to spread cost evenly across the year; Q12 bill roughly if same units as last month.

Binding controller rulings:
- Current month = history row with month === bill_month (units may also come from units_consumed). prev12 = 12 months before bill_month; incl12 = 12 months ending at bill_month; report both where brief says.
- Q3 amount = sum of 'fpa' charges; month from extras.fpa_reference_month; none → {} + caveat 'FPA not printed'.
- Q4 from extras.late_surcharges + payable_after_due_date.
- Q8: both bill & payment printed → paid if payment ≥ bill − 1; payment explicitly 0 → unpaid; payment null → 'not shown'; bill_amount ≤ 0 → 'no payment due'.
- Q10: same month last year × (current/same month last year) when both printed & > 0 else avg of last 3 printed; KE_0008 → 147.79.
- Q11: avg of printed bill_amount within incl12 (or prev12); KE_0008 → 2713.46; caveat months printed.
- Q12: r = lastMonthUnits/currentUnits; fixedParts = fixed + meter_rent charges; variable = total_charges − fixedParts; estCharges = fixedParts + variable·r; estTaxes = total_taxes·estCharges/total_charges; total; total_charges null → sum(charges); missing → {} + caveat. KE_0008 → 2393.19 / 476.54 / 2869.73.
- Q1 detected if extras.net_metering.detected OR negative history units OR multiple meter_rows.
- Negative units → caveat in Q2/Q6/Q7/Q9; compute on printed values.
- One round2 helper, rounding only at the end. Fact.values JSON-serializable plain data.

Global constraints: answers grounded only in the bill; estimates labelled with method; ambiguity stated; all arithmetic in code.

## Implementer's claims
~/dev/10pearls/challenges/bill-explainer/.superpowers/sdd/2026-12-05-bill-decoder/task-11-report.md

## Diff
Base 2219bfb, Head 2887a90. Diff file: ~/dev/10pearls/challenges/bill-explainer/.superpowers/sdd/2026-12-05-bill-decoder/review-2219bfb..2887a90.diff
Read once. One focused check per named risk. Read-only. No API calls. You MAY run one focused vitest file if a numeric doubt arises. Don't dispatch subagents. Named risks: month arithmetic across year boundaries (e.g. bill_month 2026-01 → prev month 2025-12; next month after 2026-12); Q7 when summer/winter months span different years within the window — which Jun–Aug / Dec–Feb are chosen, and is that stated; history rows not sorted or with gaps; LESCO-style histories that END the month BEFORE bill_month (current month not in history — e.g. bill_month 2026-08 with rows 2025-08..2026-07): do Q5/Q6/Q9/Q12 still find current units from units_consumed and last month from history?; net-metered bills where units_consumed is null; averages dividing by count of non-null values only.

## Output
Begin directly: ### Spec Compliance (✅/❌ file:line; ⚠️) / ### Strengths / ### Issues (Critical/Important/Minor with file:line, what, why, fix) / ### Assessment — Task quality: Approved | Needs fixes, 1-2 sentences.

- tool `Bash`: cd ~/dev/10pearls/challenges/bill-explainer/.superpowers/sdd/2026-12-05-bill-decoder; cat task-11-brief.md task-11-repor… [truncated 40 chars]
  - result: ### Task 11: Fact calculators (Q1–Q12) **Files:** - Create: `source/packages/core/src/facts/{history.ts,q01NetMetering.ts,q02Highest.ts,q03Fpa.ts,q04LateSurcharge.ts,q05YoY.ts,q06Average.ts,q07Seasons.ts,q08Payments.ts,q09Trend.ts,q10Forecast.ts,q11SetAside.ts,q12SameUnits.ts,index.ts}` - Test: `source/packages/core/test/facts/*.test.ts`, using `test/fixtures/ke0008.ts` (built from the verified KESC_0008 ground truth) and synthetic fixtures for nulls and net-metering. **Interfaces:** - Consumes:… [truncated 3665 chars]
- tool `Bash`: cd ~/dev/10pearls/challenges/bill-explainer/.superpowers/sdd/2026-12-05-bill-decoder; grep -n '^diff\|^+++' review-2219b… [truncated 27 chars]
- tool `Bash`: cd ~/dev/10pearls/challenges/bill-explainer/source/packages/core/src/facts; wc -l *.ts; cat history.ts q01*.ts q02*.ts q… [truncated 30 chars]
  - result: 29:diff --git a/source/packages/core/src/facts/history.ts b/source/packages/core/src/facts/history.ts 33:+++ b/source/packages/core/src/facts/history.ts 96:diff --git a/source/packages/core/src/facts/index.ts b/source/packages/core/src/facts/index.ts 100:+++ b/source/packages/core/src/facts/index.ts 126:diff --git a/source/packages/core/src/facts/q01NetMetering.ts b/source/packages/core/src/facts/q01NetMetering.ts 130:+++ b/source/packages/core/src/facts/q01NetMetering.ts 146:diff --git a/source… [truncated 2600 chars]
  - result: 61 history.ts 24 index.ts 14 q01NetMetering.ts 19 q02Highest.ts 11 q03Fpa.ts 15 q04LateSurcharge.ts 18 q05YoY.ts 32 q06Average.ts 27 q07Seasons.ts 27 q08Payments.ts 24 q09Trend.ts 28 q10Forecast.ts 17 q11SetAside.ts 23 q12SameUnits.ts 340 total import type { ExtendedBill, HistoryRow } from '../schema/index.js'; export type Fact = { values: Record<string, unknown>; method: string; caveats: string[]; isEstimate: boolean; }; export type FactKey = 'Q1' | 'Q2' | 'Q3' | 'Q4' | 'Q5' | 'Q6' | 'Q7' | 'Q8… [truncated 8267 chars]
- tool `Bash`: cd ~/dev/10pearls/challenges/bill-explainer/source/packages/core/src/facts; cat q07*.ts q08*.ts q09*.ts q10*.ts q11*.ts … [truncated 95 chars]
  - result: import type { ExtendedBill } from '../schema/index.js'; import { emptyFact, fact, hasNegativeUnits, historyMissing, NET_EXPORT_CAVEAT, NO_HISTORY, round2, unitsSeries, windowLast12 } from './history.js'; const method = 'summer (Jun-Aug) vs winter (Dec-Feb) printed units in the 12 months ending at the bill month'; export function q07(b: ExtendedBill) { if (historyMissing(b) || !b.bill_month) return emptyFact(method, NO_HISTORY); const s = unitsSeries(b, windowLast12(b).incl12Months); const season… [truncated 9420 chars]
- tool `Bash`: cd ~/dev/10pearls/challenges/bill-explainer/source/packages/core; sed -n 1,30p src/schema/extended.ts; npx vitest run te… [truncated 54 chars]
  - result: import { z } from 'zod'; import { Level1Schema, type Level1 } from './level1.js'; const num = z.number().nullable(); const str = z.string().nullable(); export const HistoryRowSchema = z.object({ month: z.string().regex(/^\d{4}-\d{2}$/), units: num, bill_amount: num, payment_amount: num, payment_date: str, status: str, }); export const ExtrasSchema = z.object({ net_metering: z.object({ detected: z.boolean(), evidence: z.array(z.string()) }), fpa_reference_month: str, late_surcharges: z.array(z.ob… [truncated 1830 chars]
- tool `SubagentHandback`: 
  - result: {"success":true,"message":"Report delivered to your caller."}
