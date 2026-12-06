# Subagent 017: Review Task 7 (spec + quality)

Date: 2026-12-05

## User

You are reviewing one task's implementation: first spec compliance, then quality. Task-scoped gate.

## What Was Requested
Task brief: ~/dev/10pearls/challenges/bill-explainer/.superpowers/sdd/2026-12-05-bill-decoder/task-7-brief.md
Challenge spec §5 (for verifying the prompt copies §5.2–5.4 verbatim): ~/dev/10pearls/challenges/bill-explainer/specs/AI App Challenge — Participant Guide.md

Binding controller rulings:
- Prompt .md files in packages/core/src/prompts are the source; scripts/bundle-prompts.mjs generates committed src/prompts/bundle.generated.ts (PROMPTS keyed 'extract.v1'); run from core pretest/pretypecheck/prebuild; getPrompt(name, version?) returns {text, version}, latest when omitted; core browser-safe.
- Model output is ExtendedBill JSON with exact shape in the prompt; history rules (KE bar chart units + billing/payment rows merged by month; LESCO/IESCO 12-month tables; YYYY-MM; CR→negative; blank→null).
- Layout hints generic, NEVER training-bill specific values. Rules: KE charges = Bill Calculation rows above "Electricity Charges" subtotal; taxes between that and "Taxes and Duties"; MUCT/KMC→municipal_tax; Net Metering Benefit & balance rows not charges; payable_after = highest "Amount Payable after/from" amount. Multiple meter registers → all in extras.meter_rows, previous/current_reading null, units_consumed null unless a single "units this month" figure is printed (KE prints "Current Month … units"); no import−export computing. LESCO/IESCO: Total and Net Electricity Charges are subtotals; Subsidies is a charge line (negative subsidy); "Total FPA" is a charge line (fpa); total_charges = Net Electricity Charges when printed else Total; single Taxes figure → taxes [] + total_taxes; Arrears → arrears; two payable-after amounts → highest; "NOT TO BE PAID" text → null; L.P surcharges → extras.late_surcharges. Net metering evidence list.
- extractBill uses json:true, returns promptVersion; validation retry once with zod errors; one re-read call for inconsistent fields, merged only if consistency then passes; provider forced from billId.
- Consistency: readings check only when readings and units all non-null; ±1 PKR sums; skip sum checks when list empty.
- dev/extract-one.ts uses buildProvidersFromEnv + withCache(fileCache) + withLog + sharpPrep.

Global constraints: extract values as printed; no recalculation; null over guessing; no personal identifiers (prompt must tell model not to return names, addresses, CNIC, account/reference/consumer/meter numbers); amounts numbers, credits negative; dates YYYY-MM-DD / YYYY-MM; Level 1 key order fixed; free LLM tiers only.

## Implementer's claims
~/dev/10pearls/challenges/bill-explainer/.superpowers/sdd/2026-12-05-bill-decoder/task-7-report.md

## Diff
Base 0a8ec29, Head 445fa2b. Diff file: ~/dev/10pearls/challenges/bill-explainer/.superpowers/sdd/2026-12-05-bill-decoder/review-0a8ec29..445fa2b.diff
Read once. One focused check per named risk. Read-only. Don't re-run the suite; never run extract-one or anything using API keys. Don't dispatch subagents. Verify claims against the diff. Named risks: prompt leaks training-bill-specific values; missing-key auto-fill hides model failures in a way that harms accuracy (e.g. silently returning nulls for whole sections — is that logged as a warning?); re-read merge could overwrite good values; bundle.generated.ts drift vs .md (is there a check?); the consistency checks' handling of negative (credit) amounts.

## Output
Begin directly: ### Spec Compliance (✅/❌ file:line; ⚠️) / ### Strengths / ### Issues (Critical/Important/Minor with file:line, what, why, fix) / ### Assessment — Task quality: Approved | Needs fixes, 1-2 sentences.

- tool `Bash`: cd ~/dev/10pearls/challenges/bill-explainer/.superpowers/sdd/2026-12-05-bill-decoder/; cat task-7-brief.md; echo ======;… [truncated 57 chars](Read brief, report, diff size)
  - result: Exit code 1 ### Task 7: Extraction pipeline **Files:** - Create: `source/packages/core/src/prompts/extract.v1.md`, `source/packages/core/src/prompts/index.ts` (loads by name and version; prompts are bundled as strings) - Create: `source/packages/core/src/extract/{extract.ts,consistency.ts}` - Test: `source/packages/core/test/extract.test.ts` **Interfaces:** - Consumes: `Provider`, `normalizeRawBill`, `ExtendedBillSchema`, `ImagePrep` (Tasks 2, 3, 5, 6). - Produces: - `extractBill(input: { bytes:… [truncated 2200 chars]
- tool `Bash`: cd ~/dev/10pearls/challenges/bill-explainer/.superpowers/sdd/2026-12-05-bill-decoder/; cat task-7-report.md; echo =====;… [truncated 84 chars](Read report and list diff files)
  - result: # Task 7 report: Extraction pipeline **Status:** DONE. Commit `445fa2b` `feat(core): extraction pipeline v1` on `feat/bill-decoder` (not pushed). ## What was built - `packages/core/src/prompts/extract.v1.md`: the extraction prompt. It has: - an intro: JSON only, read the Urdu labels but write values only; - spec §5.2–5.4, copied verbatim with `sed` (spec lines 76–129); - the full ExtendedBill JSON shape, with field notes for history, extras, CR and blank cells; - net-metering evidence rules; - g… [truncated 7522 chars]
- tool `Bash`: cd ~/dev/10pearls/challenges/bill-explainer/.superpowers/sdd/2026-12-05-bill-decoder/; wc -l review-0a8ec29..445fa2b.dif… [truncated 53 chars](List diff files)
  - result: 692 review-0a8ec29..445fa2b.diff 22:diff --git a/source/apps/cli/src/dev/extract-one.ts b/source/apps/cli/src/dev/extract-one.ts 55:diff --git a/source/package.json b/source/package.json 81:diff --git a/source/packages/core/package.json b/source/packages/core/package.json 108:diff --git a/source/packages/core/scripts/bundle-prompts.mjs b/source/packages/core/scripts/bundle-prompts.mjs 137:diff --git a/source/packages/core/src/extract/consistency.ts b/source/packages/core/src/extract/consistency.… [truncated 743 chars]
- tool `Read`: ~/dev/10pearls/challenges/bill-explainer/.superpowers/sdd/2026-12-05-bill-decoder/review-0a8ec29..445fa2b.diff
  - result: 1 # Review package: 0a8ec29..HEAD 2 3 ## Commits 4 445fa2b feat(core): extraction pipeline v1 5 6 ## Files changed 7 source/apps/cli/src/dev/extract-one.ts | 27 ++++ 8 source/package.json | 1 + 9 source/packages/core/package.json | 7 +- 10 source/packages/core/scripts/bundle-prompts.mjs | 23 +++ 11 source/packages/core/src/extract/consistency.ts | 44 ++++++ 12 source/packages/core/src/extract/extract.ts | 129 ++++++++++++++++ 13 source/packages/core/src/extract/index.ts | 2 + 14 source/packages/… [truncated 36906 chars]
- tool `Bash`: cd ~/dev/10pearls/challenges/bill-explainer; sed -n 76,129p "specs/AI App Challenge — Participant Guide.md" > /private/t… [truncated 867 chars](Verify verbatim spec copy and bundle sync)
  - result: IDENTICAL ## 5. Level 1: Extract bill details For each bill, return one JSON object with the bill's details. Include every field shown below, even when its value is null. ### 5.1 JSON format This is a type template. Replace the placeholders with values read from the bill, using numbers for numeric fields, not quoted strings. { "provider": "KE | LESCO | IESCO", "tariff": "string", "sanctioned_load_kw": "number", "bill_month": "YYYY-MM", "reading_date": "YYYY-MM-DD", "issue_date": "YYYY-MM-DD", "d… [truncated 931 chars]
- tool `Read`: ~/dev/10pearls/challenges/bill-explainer/.superpowers/sdd/2026-12-05-bill-decoder/review-0a8ec29..445fa2b.diff
  - result: 520 new file mode 100644 521 index 0000000..06f7171 522 --- /dev/null 523 +++ b/source/packages/core/test/extract.test.ts 524 @@ -0,0 +1,168 @@ 525 +import { describe, expect, it } from 'vitest'; 526 +import { 527 + extractBill, checkConsistency, getPrompt, SchemaInvalidError, 528 + type ExtendedBill, type ImagePrep, type LlmRequest, type LlmResponse, type Provider, 529 +} from '../src/index.js'; 530 + 531 +function fakeLlm(texts: string[]): Provider & { calls: LlmRequest[] } { 532 + const calls… [truncated 7202 chars]
- tool `Bash`: cd ~/dev/10pearls/challenges/bill-explainer/source/packages/core/src; ls schema normalize; grep -n "history\|meter_rows\… [truncated 120 chars](Inspect schema and normalizer)
  - result: normalize: amount.ts bill.ts date.ts index.ts provider.ts schema: extended.ts index.ts level1.ts schema/extended.ts:12: payment_date: str, schema/extended.ts:13: status: str, schema/extended.ts:20: meter_rows: z.array(z.object({ previous: num, current: num, units: num, label: str })), schema/extended.ts:26: history: z.array(HistoryRowSchema), schema/extended.ts:32:export type ExtendedBill = Level1 & { history: HistoryRow[]; extras: Extras }; normalize/bill.ts:23:export function normalizeRawBill(… [truncated 1675 chars]
- tool `SubagentHandback`: 
  - result: {"success":true,"message":"Report delivered to your caller."}
