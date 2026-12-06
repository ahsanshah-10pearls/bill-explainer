# Subagent 022: Implement Task 11: fact calculators

Date: 2026-12-05

## User

You are implementing Task 11: Fact calculators (Q1–Q12).

## Task Description
Read this first — it is your requirements, with the exact values to use verbatim: ~/dev/10pearls/challenges/bill-explainer/.superpowers/sdd/2026-12-05-bill-decoder/task-11-brief.md
The 12 questions (exact wording, from data/test/csv/level2.csv): Q1 net-metered or standard, how told; Q2 which month in last 12 months had highest units; Q3 how much fuel adjustment (FPA/FCA) and for which month; Q4 if I don't pay on time what late surcharges; Q5 consuming more than same month last year; Q6 average monthly units and how this month compares; Q7 how many more units in summer (Jun–Aug) than winter (Dec–Feb); Q8 looking at payments for the 12 months shown, have I paid every bill; Q9 units up or down over last 3 months; Q10 based on 12-month trend, expected units next month; Q11 to spread cost evenly across the year, how much to set aside monthly; Q12 if same units as last month, what would bill be roughly.

## Context
TypeScript in `source/` (npm workspaces, ESM, TS 7.0.2, Vitest 5.1.2). Read ~/dev/10pearls/challenges/bill-explainer/CLAUDE.md. Core types in packages/core/src/schema (ExtendedBill = Level1 + history: HistoryRow[] {month YYYY-MM, units, bill_amount, payment_amount, payment_date, status} + extras {net_metering{detected,evidence}, fpa_reference_month, late_surcharges[{label,amount,applies_from}], meter_rows[{previous,current,units,label}], printed_split{energy_pct,taxes_pct}|null, notes[]}). Export facts from core index. Core is browser-safe.

The KE_0008 fixture: copy this verified ground-truth file (values confirmed by the challenge spec) into `source/packages/core/test/fixtures/ke0008.ts` as a typed ExtendedBill constant: /private/tmp/claude-502/-~-<user>-dev-10pearls-challenges-bill-explainer/3daef64d-b69f-4157-8a80-2919ef0992dc/scratchpad/gt/KESC_0008.json

## Binding controller rulings
- "Current month" = the history row whose month equals bill_month; units for it may also come from units_consumed. Windows: `prev12` = the 12 months before bill_month; `incl12` = the 12 months ending at bill_month. Report both where the brief says so.
- Q3: amount = sum of charges of type 'fpa'; month from extras.fpa_reference_month. If no fpa charge, values {} with caveat 'FPA not printed'.
- Q4: from extras.late_surcharges (+ payable_after_due_date as the highest payable). KE_0008 labels/windows: use the fixture's labels/applies_from; test the amounts 143.03 and 286.06 and payable_after 3716.
- Q8: months with both bill_amount and payment_amount printed: paid if payment ≥ bill − 1 PKR; payment 0 or null with a bill printed → unpaid only if payment_amount is explicitly 0 (null means not printed → listed as 'not shown'). For net-metered/credit bills (bill_amount ≤ 0), treat as 'no payment due'.
- Q10 method: same month last year × (current units / same month last year units) when both printed and > 0; else average of the last 3 printed months. Q10 for KE_0008: next month = 2026-05; same month last year 2025-05 = 138; ratio = 151/141 → 147.79 → ~148.
- Q11: average of printed bill_amount values within incl12 (or prev12 if current not printed — for KE_0008 the 3 printed: 2577.31, 2782.51, 2780.55 → 2713.46); caveat naming how many months were printed.
- Q12: r = lastMonthUnits / currentUnits (last month = month before bill_month); fixedParts = sum of charges type fixed + meter_rent; variable = total_charges − fixedParts; estCharges = fixedParts + variable·r; estTaxes = total_taxes × estCharges/total_charges; total = estCharges + estTaxes. If total_charges is null, use sum(charges); if units or totals missing → values {} with caveat. KE_0008 → 2393.19 / 476.54 / 2869.73 (round2 at end only).
- Net metering (Q1): detected from extras.net_metering.detected OR any negative history units OR multiple meter_rows; evidence list combined. For KE_0008 evidence should mention single energy meter row / no export units.
- Negative units in history (net metering): Q2/Q6/Q7/Q9 include a caveat that negative values mean net export; still compute on printed values.
- One `round2(n)` helper; round only in final values.
- `Fact.values` must contain plain numbers/strings/arrays only (it'll be JSON-serialized into an LLM prompt).

## Your Job
TDD (RED then GREEN), `cd source && npm test && npm run typecheck`, commit (brief's message + blank line + `Co-Authored-By: Claude Opus 5.5 <[redacted]>`). Repo ~/dev/10pearls/challenges/bill-explainer, branch feat/bill-decoder; don't switch branches/push; never stage source/.env, .cache, logs, or .claude/skills/label-ground-truth (not yours). No API calls. Never dispatch subagents/reviewers. Ask (NEEDS_CONTEXT) if unclear.

## Report
Full report to ~/dev/10pearls/challenges/bill-explainer/.superpowers/sdd/2026-12-05-bill-decoder/task-11-report.md (implemented, tests+results, TDD RED/GREEN, files, self-review, concerns). Reply ONLY (<15 lines): Status, commits, one-line test summary, concerns, report path.

- tool `Read`: ~/dev/10pearls/challenges/bill-explainer/.superpowers/sdd/2026-12-05-bill-decoder/task-11-brief.md
  - result: 1 ### Task 11: Fact calculators (Q1–Q12) 2 3 **Files:** 4 - Create: `source/packages/core/src/facts/{history.ts,q01NetMetering.ts,q02Highest.ts,q03Fpa.ts,q04LateSurcharge.ts,q05YoY.ts,q06Average.ts,q07Seasons.ts,q08Payments.ts,q09Trend.ts,q10Forecast.ts,q11SetAside.ts,q12SameUnits.ts,index.ts}` 5 - Test: `source/packages/core/test/facts/*.test.ts`, using `test/fixtures/ke0008.ts` (built from the verified KESC_0008 ground truth) and synthetic fixtures for nulls and net-metering. 6 7 **Interfaces:… [truncated 2776 chars]
- tool `Bash`: cd ~/dev/10pearls/challenges/bill-explainer/source/packages/core && ls src src/schema test test/fixtures 2>&1; cat src/i… [truncated 151 chars]
  - result: ls: test/fixtures: No such file or directory src: csv eval extract image index.ts llm normalize prompts schema src/schema: extended.ts index.ts level1.ts test: csv.test.ts extract.test.ts llm.test.ts normalize.test.ts schema.test.ts score.test.ts smoke.test.ts export const VERSION = '0.1.0'; export * from './schema/index.js'; export * from './normalize/index.js'; export * from './csv/index.js'; export * from './llm/index.js'; export * from './image/index.js'; export * from './prompts/index.js'; … [truncated 3324 chars]
- tool `Bash`: cd ~/dev/10pearls/challenges/bill-explainer/source/packages/core && cat src/schema/extended.ts src/schema/level1.ts; cat… [truncated 84 chars]
  - result: import { z } from 'zod'; import { Level1Schema, type Level1 } from './level1.js'; const num = z.number().nullable(); const str = z.string().nullable(); export const HistoryRowSchema = z.object({ month: z.string().regex(/^\d{4}-\d{2}$/), units: num, bill_amount: num, payment_amount: num, payment_date: str, status: str, }); export const ExtrasSchema = z.object({ net_metering: z.object({ detected: z.boolean(), evidence: z.array(z.string()) }), fpa_reference_month: str, late_surcharges: z.array(z.ob… [truncated 3095 chars]
- tool `Bash`: cd ~/dev/10pearls/challenges/bill-explainer/source/packages/core && mkdir -p src/facts test/facts test/fixtures && { ech… [truncated 941 chars]
  - result: src/schema/index.ts:32:export function nullLevel1(provider: Level1['provider'] | null): Level1 {
## Assistant

Now tests (RED).

- tool `Bash`: cd ~/dev/10pearls/challenges/bill-explainer/source/packages/core && cat > test/facts/ke0008.test.ts <<'EOF' import { des… [truncated 5240 chars]
  - result: ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[8/8]⎯ Test Files 2 failed (2) Tests 7 failed (7) Start at 23:26:38 Duration 222ms (transform 52%, import 39%, tests 5%, worker 4%)
- tool `Bash`: cd ~/dev/10pearls/challenges/bill-explainer/source/packages/core/src/facts && cat > history.ts <<'EOF' import type { Ext… [truncated 18509 chars]
  - result: RUN v5.1.2 ~/dev/10pearls/challenges/bill-explainer/source/packages/core Test Files 2 passed (2) Tests 21 passed (21) Start at 23:27:21 Duration 198ms (transform 52%, import 39%, tests 8%, worker 2%)
- tool `Bash`: cd ~/dev/10pearls/challenges/bill-explainer/source && npm test 2>&1 | tail -12; npm run typecheck 2>&1 | tail -15
  - result: > bill-decoder@0.1.0 test > vitest run RUN v5.1.2 ~/dev/10pearls/challenges/bill-explainer/source Test Files 13 passed (13) Tests 155 passed (155) Start at 23:27:24 Duration 646ms (transform 37%, import 37%, tests 24%, worker 1%) > tsc -p tsconfig.json test/fixtures/ke0008.ts(1,35): error TS2307: Cannot find module '../src/index.js' or its corresponding type declarations. npm error Lifecycle script `typecheck` failed with error: npm error code 1 npm error path ~/dev/10pearls/challenges/bill-expl… [truncated 265 chars]
## Assistant

Fixture import path is wrong (tests ran since it's type-only).

- tool `Bash`: cd ~/dev/10pearls/challenges/bill-explainer/source && sed -i "1s#'../src/index.js'#'../../src/index.js'#" packages/core/… [truncated 1384 chars]
  - result: sed: 1: "packages/core/test/fixt ...": extra characters at the end of p command test/fixtures/ke0008.ts(1,35): error TS2307: Cannot find module '../src/index.js' or its corresponding type declarations. npm error Lifecycle script `typecheck` failed with error: npm error code 1 npm error path ~/dev/10pearls/challenges/bill-explainer/source/packages/core npm error workspace @bill/core@0.1.0 npm error location ~/dev/10pearls/challenges/bill-explainer/source/packages/core npm error command failed npm… [truncated 1019 chars]
## Assistant

Sed failed and a commit was made with the typecheck error; fix and amend.

- tool `Bash`: cd ~/dev/10pearls/challenges/bill-explainer/source && perl -pi -e "s#'\.\./src/index\.js'#'../../src/index.js'# if \$.==… [truncated 230 chars]
  - result: Tests 155 passed (155) 2887a90 feat(core): deterministic fact calculators
- tool `SubagentHandback`: 
  - result: {"success":true,"message":"Report delivered to your caller."}
- tool `Bash`: cd ~/dev/10pearls/challenges/bill-explainer/source/packages/core/src/facts && python3 - <<'EOF' import re def sub(f,a,b)… [truncated 3210 chars]
  - result: import type { ExtendedBill } from '../schema/index.js'; import { fact, hasNegativeUnits } from './history.js'; export function q01(b: ExtendedBill) { const evidence = [...b.extras.net_metering.evidence]; const neg = b.history.filter((r) => r.units !== null && r.units < 0).map((r) => r.month); if (neg.length) evidence.push(`negative units in history (${neg.join(', ')})`); if (b.extras.meter_rows.length > 1) evidence.push(`${b.extras.meter_rows.length} meter rows printed (import/export)`); const d… [truncated 385 chars]
## Assistant

Now tests.

- tool `Bash`: cd ~/dev/10pearls/challenges/bill-explainer/source/packages/core && cat > test/facts/fix1.test.ts <<'EOF' import { descr… [truncated 4303 chars]
  - result: Tests 31 passed (31)
- tool `Bash`: cat >> .superpowers/sdd/2026-12-05-bill-decoder/task-11-report.md <<'EOF' ## Fix round 1 Q7 summerMonths/winterMonths + … [truncated 524 chars]
  - result: 70b30ab fix(core): clearer season windows, LESCO-safe forecast, net-export guards
- tool `SubagentHandback`: 
  - result: {"success":true,"message":"Report delivered to your caller."}
