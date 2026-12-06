# Subagent 005: Review Task 2 (spec + quality)

Date: 2026-12-05

## User

You are reviewing one task's implementation: first whether it matches its requirements, then whether it is well-built. Task-scoped gate.

## What Was Requested
Task brief: ~/dev/10pearls/challenges/bill-explainer/.superpowers/sdd/2026-12-05-bill-decoder/task-2-brief.md
Controller rulings binding this task: Level1Schema.provider is nullable (z.enum KE|LESCO|IESCO nullable) so nullLevel1(null) passes; 'KESC' still rejected; tariff string|null; zod exact-pinned; schema module re-exported from core src/index.ts; core must stay browser-safe (no Node-only imports).

Global constraints:
- Level 1 keys in exactly this order, every key present (null when unavailable): provider, tariff, sanctioned_load_kw, bill_month, reading_date, issue_date, due_date, previous_reading, current_reading, units_consumed, charges, total_charges, taxes, total_taxes, current_bill, arrears, payable_within_due_date, payable_after_due_date.
- Charge types: energy | fixed | fpa | quarterly_adjustment | surcharge | meter_rent | subsidy | other. Tax types: gst | electricity_duty | income_tax | municipal_tax | other_tax.
- Amounts are numbers (credits negative). Dates YYYY-MM-DD; bill_month YYYY-MM. [] for empty lists.

## Implementer's claims
~/dev/10pearls/challenges/bill-explainer/.superpowers/sdd/2026-12-05-bill-decoder/task-2-report.md

## Diff
Base 93d84e2, Head 8f9cf24. Diff file: ~/dev/10pearls/challenges/bill-explainer/.superpowers/sdd/2026-12-05-bill-decoder/review-93d84e2..8f9cf24.diff
Read it once; don't crawl the codebase except one focused check per named risk. Read-only. Don't re-run the suite unless a specific doubt needs one focused test. Do not dispatch subagents. Don't trust the report; verify against the diff.

## Output
Begin directly with: ### Spec Compliance (✅/❌ with file:line; ⚠️ cannot verify) / ### Strengths / ### Issues (Critical / Important / Minor with file:line, what, why, fix) / ### Assessment — Task quality: Approved | Needs fixes, 1-2 sentences.

- tool `Read`: ~/dev/10pearls/challenges/bill-explainer/.superpowers/sdd/2026-12-05-bill-decoder/review-93… [truncated 19 chars]
  - result: 1 # Review package: 93d84e2..HEAD 2 3 ## Commits 4 8f9cf24 feat(core): bill schemas and level1 projection 5 6 ## Files changed 7 source/package-lock.json | 14 ++++++++- 8 source/packages/core/package.json | 3 ++ 9 source/packages/core/src/index.ts | 1 + 10 source/packages/core/src/schema/extended.ts | 32 +++++++++++++++++++ 11 source/packages/core/src/schema/index.ts | 39 +++++++++++++++++++++++ 12 source/packages/core/src/schema/level1.ts | 38 +++++++++++++++++++++++ 13 source/packages/core/tes… [truncated 9445 chars]
- tool `Read`: ~/dev/10pearls/challenges/bill-explainer/.superpowers/sdd/2026-12-05-bill-decoder/task-2-br… [truncated 6 chars]
  - result: 1 ### Task 2: Schemas and Level 1 projection 2 3 **Files:** 4 - Create: `source/packages/core/src/schema/{level1.ts,extended.ts,index.ts}` 5 - Test: `source/packages/core/test/schema.test.ts` 6 7 **Interfaces:** 8 - Produces: 9 - `Level1Schema` (zod), `type Level1`. 10 - `ExtendedBillSchema`, `type ExtendedBill = Level1 & { history: HistoryRow[]; extras: Extras }`. 11 - `HistoryRow = { month: string /*YYYY-MM*/; units: number|null; bill_amount: number|null; payment_amount: number|null; payment_d… [truncated 1286 chars]
- tool `SubagentHandback`: 
  - result: {"success":true,"message":"Report delivered to your caller."}
