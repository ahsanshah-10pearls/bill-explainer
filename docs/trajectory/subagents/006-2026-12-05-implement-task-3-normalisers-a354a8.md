# Subagent 006: Implement Task 3: normalisers

Date: 2026-12-05

## User

You are implementing Task 3: Normalisers.

## Task Description
Read this first — it is your requirements, with the exact values to use verbatim: ~/dev/10pearls/challenges/bill-explainer/.superpowers/sdd/2026-12-05-bill-decoder/task-3-brief.md

## Context
TypeScript project (Utility Bill Decoder) in `source/` (npm workspaces, ESM, TypeScript 7.0.2, Vitest 5.1.2, zod 4.6.7). Read ~/dev/10pearls/challenges/bill-explainer/CLAUDE.md for rules (core is browser-safe: no Node-only imports). Task 2 created `source/packages/core/src/schema/{level1,extended,index}.ts` exporting Level1Schema, ExtendedBillSchema, HistoryRowSchema, ExtrasSchema, types Level1/ExtendedBill/HistoryRow/Extras, toLevel1, nullLevel1. Re-export your normalize module from core src/index.ts.

What normalizeRawBill must coerce (ExtendedBill fields):
- Numeric: sanctioned_load_kw, previous_reading, current_reading, units_consumed, total_charges, total_taxes, current_bill, arrears, payable_within_due_date, payable_after_due_date; charges[].amount, taxes[].amount; history[].units/bill_amount/payment_amount; extras.late_surcharges[].amount; extras.meter_rows[].previous/current/units; extras.printed_split.energy_pct/taxes_pct.
- Dates (YYYY-MM-DD): reading_date, issue_date, due_date, history[].payment_date.
- Months (YYYY-MM): bill_month, history[].month.
- Leave unknown fields and strings untouched; never throw on odd shapes (return input as-is for non-objects).

Rulings:
- parseAmount: strip "Rs", "Rs.", "PKR", commas, spaces; suffix "CR" (any case) or a trailing "-" → negative; leading "-" kept; empty/null/undefined/"—"/"-"/"N/A" → null; non-finite → null; numbers pass through.
- parseDate returns null on unparseable input rather than throwing. Accept day ordinals (1st/2nd/3rd/22nd), month names/abbreviations any case, separators space/-/., 2- or 4-digit years (2-digit → 20YY), and already-ISO YYYY-MM-DD.
- parseMonth: also accept YYYY-MM passthrough and "MM/YY".
- providerFromBillId: throw a clear Error for unknown prefixes.
- Also add one test that `ExtendedBillSchema.parse(normalizeRawBill(rawFixture))` succeeds for a realistic raw fixture with string numbers (carried from Task 2's review: ExtendedBillSchema was never parse-tested).

## Your Job
TDD (RED then GREEN), run `cd source && npm test && npm run typecheck`, commit with the brief's message ending in a blank line then `Co-Authored-By: Claude Opus 5.5 <[redacted]>`. Work in ~/dev/10pearls/challenges/bill-explainer, branch feat/bill-decoder; don't switch branches or push; don't stage docs/research/ or source/.env. Never dispatch subagents/reviewers. Ask (NEEDS_CONTEXT) if unclear.

## Report
Full report to ~/dev/10pearls/challenges/bill-explainer/.superpowers/sdd/2026-12-05-bill-decoder/task-3-report.md (implemented, tests+results, TDD RED/GREEN evidence, files, self-review, concerns). Reply ONLY (<15 lines): Status, commits, one-line test summary, concerns, report path.

- tool `Read`: ~/dev/10pearls/challenges/bill-explainer/.superpowers/sdd/2026-12-05-bill-decoder/task-3-brief.md
  - result: 1 ### Task 3: Normalisers 2 3 **Files:** 4 - Create: `source/packages/core/src/normalize/{amount.ts,date.ts,provider.ts,bill.ts}` 5 - Test: `source/packages/core/test/normalize.test.ts` 6 7 **Interfaces:** 8 - Produces: 9 - `parseAmount(v: unknown): number|null` 10 - `parseDate(v: unknown): string|null` (returns YYYY-MM-DD) 11 - `parseMonth(v: unknown): string|null` (returns YYYY-MM) 12 - `providerFromBillId(id: string): 'KE'|'LESCO'|'IESCO'` 13 - `normalizeRawBill(raw: unknown): unknown`, which… [truncated 1370 chars]
- tool `Bash`: cd ~/dev/10pearls/challenges/bill-explainer/source/packages/core && cat src/index.ts src/schema/extended.ts && ls src . … [truncated 19 chars]
  - result: export const VERSION = '0.1.0'; export * from './schema/index.js'; import { z } from 'zod'; import { Level1Schema, type Level1 } from './level1.js'; const num = z.number().nullable(); const str = z.string().nullable(); export const HistoryRowSchema = z.object({ month: z.string().regex(/^\d{4}-\d{2}$/), units: num, bill_amount: num, payment_amount: num, payment_date: str, status: str, }); export const ExtrasSchema = z.object({ net_metering: z.object({ detected: z.boolean(), evidence: z.array(z.st… [truncated 905 chars]
- tool `Bash`: cd ~/dev/10pearls/challenges/bill-explainer/source && ls packages/core/test; cat packages/core/src/schema/level1.ts | he… [truncated 92 chars]
  - result: schema.test.ts smoke.test.ts import { z } from 'zod'; export const PROVIDERS = ['KE', 'LESCO', 'IESCO'] as const; export const CHARGE_TYPES = [ 'energy', 'fixed', 'fpa', 'quarterly_adjustment', 'surcharge', 'meter_rent', 'subsidy', 'other', ] as const; export const TAX_TYPES = ['gst', 'electricity_duty', 'income_tax', 'municipal_tax', 'other_tax'] as const; const num = z.number().nullable(); const date = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable(); const month = z.string().regex(/^\d{4}-\… [truncated 2590 chars]
- tool `Bash`: git ls-files | grep -iv node_modules | grep -iE "csv|bill" | head -20
  - result: data/test/bills/IESCO_0002.jpg data/test/bills/IESCO_0003.png data/test/bills/IESCO_0005.png data/test/bills/KESC_0002.png data/test/bills/KESC_0003.png data/test/bills/KESC_0005.png data/test/bills/KESC_0006.png data/test/bills/LESCO_0001.png data/test/bills/LESCO_0002.png data/test/bills/LESCO_0008.png data/test/csv/level1.csv data/test/csv/level2.csv data/train/bills/IESCO_0004.jpg data/train/bills/KESC_0004.png data/train/bills/KESC_0008.png data/train/bills/LESCO_0005.png data/train/bills/L… [truncated 120 chars]
## Assistant

Tests first.

- tool `Bash`: cd ~/dev/10pearls/challenges/bill-explainer/source/packages/core && cat > test/normalize.test.ts <<'EOF' import { descri… [truncated 3823 chars]
  - result: ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[1/1]⎯ Test Files 1 failed (1) Tests no tests Start at 22:59:16 Duration 163ms (worker 97%, environment 3%)
- tool `Bash`: cd ~/dev/10pearls/challenges/bill-explainer/source/packages/core/src && mkdir normalize && cd normalize && cat > amount.… [truncated 5182 chars]
  - result: > bill-decoder@0.1.0 test > vitest run RUN v5.1.2 ~/dev/10pearls/challenges/bill-explainer/source Test Files 3 passed (3) Tests 49 passed (49) Start at 22:59:32 Duration 177ms (import 54%, transform 36%, tests 7%, worker 3%) > bill-decoder@0.1.0 typecheck > npm run typecheck --workspaces --if-present > @bill/core@0.1.0 typecheck > tsc -p tsconfig.json
- tool `Bash`: git add source/packages/core && git commit -q -m "feat(core): value normalisers Co-Authored-By: Claude Opus 5.5 <[redact… [truncated 923 chars]
  - result: 5016b3f feat(core): value normalisers
- tool `SubagentHandback`: 
  - result: {"success":true,"message":"Report delivered to your caller."}
