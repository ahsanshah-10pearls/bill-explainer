# Subagent 016: Implement Task 7: extraction pipeline

Date: 2026-12-05

## User

You are implementing Task 7: Extraction pipeline.

## Task Description
Read this first — it is your requirements, with the exact values to use verbatim: ~/dev/10pearls/challenges/bill-explainer/.superpowers/sdd/2026-12-05-bill-decoder/task-7-brief.md
For the prompt you must copy challenge spec §5.2–5.4 verbatim from: ~/dev/10pearls/challenges/bill-explainer/specs/AI App Challenge — Participant Guide.md (read §5 only).

## Context
TypeScript in `source/` (npm workspaces, ESM, TS 7.0.2, Vitest 5.1.2, zod 4.6.7). Read ~/dev/10pearls/challenges/bill-explainer/CLAUDE.md. Existing @bill/core exports (packages/core/src): schema (Level1Schema, ExtendedBillSchema, toLevel1, nullLevel1, types), normalize (parseAmount, parseDate, parseMonth, providerFromBillId, normalizeRawBill), llm (Provider, LlmRequest {system, parts, json?, tools?, promptVersion, history?}, LlmResponse {text, toolCalls?, model, usage?}, errors incl. ModelError, SchemaInvalidError, UnreadableImageError, memoryCache, withCache, withLog, createChain), image (ImagePrep, PreparedImage). @bill/cli at apps/cli has sharpPrep (src/image/sharp.ts), buildProvidersFromEnv (src/config.ts loading source/.env via process.loadEnvFile), fileCache (src/llm/fileCache.ts). Keys live in source/.env — never print/commit them.

## Binding controller rulings
- Prompt bundling: `.md` files in packages/core/src/prompts/ are the source of truth. Write `packages/core/scripts/bundle-prompts.mjs` that generates `packages/core/src/prompts/bundle.generated.ts` (export const PROMPTS: Record<string,string> keyed 'extract.v1' etc.; committed). Run it from core's `pretest`, `pretypecheck` (add if missing) and `prebuild` scripts. `prompts/index.ts` exports `getPrompt(name: string, version?: string): { text: string; version: string }` (latest version when omitted) — core stays browser-safe (no fs).
- The model output must be ExtendedBill JSON (all Level 1 keys + history + extras as in the schema at packages/core/src/schema/extended.ts). Include the exact JSON shape in the prompt. Instruct: history = every month row printed (KE bar chart units + up to 3 billing/payment rows merged by month; LESCO/IESCO 12-month tables), month as YYYY-MM; amounts as plain numbers; 'CR' → negative; blank cells → null.
- Layout hints: describe layouts generically; NEVER put specific values from training bills into the prompt. Add these general rules (decided by controller from the training bills):
  * KE: charges come from the "Bill Calculation" table rows above the "Electricity Charges" subtotal; taxes are rows between that and "Taxes and Duties" subtotal; MUCT/KMC → municipal_tax. "Net Metering Benefit" and balance rows are NOT charges. payable_after_due_date = the highest "Amount Payable after/from …" amount.
  * KE net-metered bills show several meter registers (Energy Off Peak/Peak, Import Energy …): put every register in extras.meter_rows; set previous_reading/current_reading to null when more than one register is printed; units_consumed = the printed "Current Month … units" figure.
  * LESCO/IESCO: "Total Electricity Charges" is the charges subtotal → total_charges with charges [] unless individual charge lines are printed; "Taxes" single figure → taxes [] and total_taxes; Arrears figure → arrears; "Payable after due date" may show two amounts (upto/after a date) → use the highest; L.P surcharge amounts → extras.late_surcharges.
  * Net metering evidence: "NET METERING", customer type NM, import/export registers, negative units, CR amounts.
- extractBill returns promptVersion; uses `json: true`. Re-read pass: one extra call with a short prompt listing the inconsistent fields and asking for a JSON object of just those fields; merge only if consistency then passes.
- Consistency: readings check only when both readings and units are non-null; ±1 PKR for sums; skip sum checks when the list is empty.
- Live check step: write `apps/cli/src/dev/extract-one.ts` (uses buildProvidersFromEnv + withCache(fileCache('.cache/llm')) + withLog to logs/llm/*.jsonl + sharpPrep) and run it on `../data/train/bills/KESC_0008.png` from `source/`. Compare to the brief's expected values. If the free model is rate-limited, wait/retry sensibly; report what you got. Do NOT tune the prompt against training values beyond fixing clear general mistakes — prompt tuning is a later controller task; record mismatches in your report.

## Your Job
TDD (RED then GREEN) with a fake Provider for the unit tests, then the live check. `cd source && npm test && npm run typecheck`. Commit (brief's message + blank line + `Co-Authored-By: Claude Opus 5.5 <[redacted]>`). Repo ~/dev/10pearls/challenges/bill-explainer, branch feat/bill-decoder; don't switch branches/push; never stage source/.env, .cache or logs. Never dispatch subagents/reviewers. Ask (NEEDS_CONTEXT) if unclear.

## Report
Full report to ~/dev/10pearls/challenges/bill-explainer/.superpowers/sdd/2026-12-05-bill-decoder/task-7-report.md (implemented, tests+results, TDD RED/GREEN evidence, live extraction output for KESC_0008 with per-field match/mismatch vs expected, files, self-review, concerns). Reply ONLY (<15 lines): Status, commits, one-line test summary, live check summary, concerns, report path.

- tool `Bash`: cat .superpowers/sdd/2026-12-05-bill-decoder/task-7-brief.md && cat CLAUDE.md && ls source source/packages/core/src sour… [truncated 154 chars](Read brief, CLAUDE.md, and project layout)
  - result: ### Task 7: Extraction pipeline **Files:** - Create: `source/packages/core/src/prompts/extract.v1.md`, `source/packages/core/src/prompts/index.ts` (loads by name and version; prompts are bundled as strings) - Create: `source/packages/core/src/extract/{extract.ts,consistency.ts}` - Test: `source/packages/core/test/extract.test.ts` **Interfaces:** - Consumes: `Provider`, `normalizeRawBill`, `ExtendedBillSchema`, `ImagePrep` (Tasks 2, 3, 5, 6). - Produces: - `extractBill(input: { bytes: Uint8Array;… [truncated 8083 chars]
- tool `Bash`: cd ~/dev/10pearls/challenges/bill-explainer/source && cat packages/core/src/index.ts packages/core/src/schema/*.ts packa… [truncated 312 chars](Read core source files)
  - result: export const VERSION = '0.1.0'; export * from './schema/index.js'; export * from './normalize/index.js'; export * from './csv/index.js'; export * from './llm/index.js'; export * from './image/index.js'; import { z } from 'zod'; import { Level1Schema, type Level1 } from './level1.js'; const num = z.number().nullable(); const str = z.string().nullable(); export const HistoryRowSchema = z.object({ month: z.string().regex(/^\d{4}-\d{2}$/), units: num, bill_amount: num, payment_amount: num, payment_d… [truncated 8633 chars]
- tool `Bash`: grep -n "^#" "specs/AI App Challenge — Participant Guide.md" | head -60(List spec headings)
- tool `Bash`: cd ~/dev/10pearls/challenges/bill-explainer/source && cat apps/cli/src/config.ts apps/cli/src/dev/ping.ts apps/cli/src/l… [truncated 241 chars](Read CLI helpers and llm utilities)
  - result: import { createChain, createGemini, createOpenAICompat, type Provider, type Transport, } from '@bill/core'; export interface ProviderSpec { provider: string; model: string } /** Split on the FIRST ':' only: model ids may contain ':' (e.g. `...:free`). */ export function parseFallbackChain(s: string | undefined): ProviderSpec[] { return (s ?? '') .split(',') .map((x) => x.trim()) .filter(Boolean) .map((x) => { const i = x.indexOf(':'); if (i <= 0 || i === x.length - 1) throw new Error(`Invalid FA… [truncated 7653 chars]
  - result: 1:# 10P App Challenge — Challenge 001 Participant Guide 3:## 1. The challenge 7:### 1.1 What you build 16:## 2. Schedule and links 32:## 3. Allowed tools and AI rules 48:## 4. Data 50:### 4.1 Training data 58:### 4.2 Test data 70:## 5. Level 1: Extract bill details 72:### 5.1 JSON format 76:### 5.2 General rules 88:### 5.3 What to return for each field 108:### 5.4 Charge and tax types 130:### 5.5 How the JSON looks in level1.csv 134:## 6. Level 2: Answer user questions 136:### 6.1 Answer rules 1… [truncated 539 chars]
- tool `Bash`: sed -n 70,133p "specs/AI App Challenge — Participant Guide.md"(Read spec section 5)
  - result: ## 5. Level 1: Extract bill details For each bill, return one JSON object with the bill's details. Include every field shown below, even when its value is null. ### 5.1 JSON format This is a type template. Replace the placeholders with values read from the bill, using numbers for numeric fields, not quoted strings. { "provider": "KE | LESCO | IESCO", "tariff": "string", "sanctioned_load_kw": "number", "bill_month": "YYYY-MM", "reading_date": "YYYY-MM-DD", "issue_date": "YYYY-MM-DD", "due_date": … [truncated 3856 chars]
- tool `Bash`: cd ~/dev/10pearls/challenges/bill-explainer/source && cat packages/core/src/normalize/date.ts | head -30; cat packages/c… [truncated 145 chars](Check date parsing, tsconfig, data layout)
  - result: const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec']; const pad = (n: number) => String(n).padStart(2, '0'); function monthIndex(name: string): number | null { const i = MONTHS.indexOf(name.slice(0, 3).toLowerCase()); return i >= 0 && /^[a-z]+$/i.test(name) ? i + 1 : null; } function year(y: string): number { return y.length === 2 ? 2000 + Number(y) : Number(y); } /** Parse many printed date styles to YYYY-MM-DD; null if unparseable. */ export funct… [truncated 1406 chars]
## Assistant

Writing the tests first (RED).

- tool `Write`: ~/dev/10pearls/challenges/bill-explainer/source/packages/core/test/extract.test.ts
  - result: File created successfully at: ~/dev/10pearls/challenges/bill-explainer/source/packages/core/test/extract.test.ts (file state is current in your context — no need to Read it back)
- tool `Bash`: cd ~/dev/10pearls/challenges/bill-explainer/source && npx vitest run packages/core/test/extract.test.ts 2>&1 | tail -15(Run new tests expecting failure)
  - result: 164| 165| it('skips sum checks for empty lists or null totals', () => { 166| expect(checkConsistency(bill({ charges: [], taxes: [], total_taxes… | ^ 167| }); 168| }); ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[16/16]⎯ Test Files 1 failed (1) Tests 16 failed (16) Start at 23:14:51 Duration 161ms (import 49%, transform 42%, tests 7%, worker 2%)
## Assistant

RED confirmed (16 failed, missing exports). Now the prompt file, with §5.2–5.4 copied verbatim via sed.

- tool `Bash`: mkdir -p source/packages/core/src/prompts && sed -n 76,128p "specs/AI App Challenge — Participant Guide.md" > /private/t… [truncated 262 chars](Extract spec 5.2-5.4 verbatim to scratchpad)
  - result: | electricity_duty | Electricity duty, often labelled ED | | income_tax | Income tax | | municipal_tax | Municipal or local charges printed under taxes, such as KE MUCT (KMC) |
- tool `Bash`: sed -n 76,129p "specs/AI App Challenge — Participant Guide.md" > /private/tmp/claude-502/-~-<user>-dev-10pearls-challeng… [truncated 217 chars](Re-extract including last table row)
  - result: | municipal_tax | Municipal or local charges printed under taxes, such as KE MUCT (KMC) | | other_tax | Any other tax line, such as extra tax, further tax or TV fee |
## Assistant

Now the head and tail sections of the prompt.

- tool `Bash`: S=/private/tmp/claude-502/-~-<user>-dev-10pearls-challenges-bill-explainer/3daef64d-b69f-4157-8a80-2919ef0992dc/scratchp… [truncated 5482 chars](Assemble extract.v1.md prompt)
  - result: 133 source/packages/core/src/prompts/extract.v1.md
## Assistant

Now the bundler, prompts index, extract and consistency modules.

- tool `Bash`: cd ~/dev/10pearls/challenges/bill-explainer/source/packages/core && mkdir -p scripts src/extract && cat > scripts/bundle… [truncated 2055 chars](Write bundler and prompt loader, run bundler)
  - result: bundle-prompts: 1 prompt(s) // GENERATED by scripts/bundle-prompts.mjs from src/prompts/*.md. Do not edit by hand. export const PROMPTS: Record<string, string> = { "extract.v1": "You read one Pakistani electricity bill image (K-Electric \"KE\", LESCO or IESCO) and return its details as a single JSON object.\n\nReturn JSON on
- tool `Bash`: cd ~/dev/10pearls/challenges/bill-explainer/source/packages/core && python3 - <<'EOF' p='src/prompts/index.ts' s=open(p)… [truncated 1964 chars](Write consistency module)
  - result: (Bash completed with no output)
## Assistant

Folding the controller's new rules into the prompt before continuing.

- tool `Bash`: cd ~/dev/10pearls/challenges/bill-explainer/source/packages/core && python3 - <<'EOF' p='src/prompts/extract.v1.md' s=op… [truncated 1813 chars](Add controller rules to prompt and rebundle)
  - result: bundle-prompts: 1 prompt(s)
- tool `Bash`: cd ~/dev/10pearls/challenges/bill-explainer/source/packages/core && python3 - <<'EOF' p='src/prompts/extract.v1.md' s=op… [truncated 282 chars](Add generic text-only amount rule)
  - result: bundle-prompts: 1 prompt(s)
## Assistant

Now extract.ts.

- tool `Write`: ~/dev/10pearls/challenges/bill-explainer/source/packages/core/src/extract/extract.ts
  - result: File created successfully at: ~/dev/10pearls/challenges/bill-explainer/source/packages/core/src/extract/extract.ts (file state is current in your context — no need to Read it back)
- tool `Bash`: cd ~/dev/10pearls/challenges/bill-explainer/source/packages/core && python3 - <<'EOF' p='src/extract/extract.ts' s=open(… [truncated 1126 chars](Wire exports and scripts, run tests)
  - result: RUN v5.1.2 ~/dev/10pearls/challenges/bill-explainer/source Test Files 1 passed (1) Tests 16 passed (16) Start at 23:16:19 Duration 188ms (transform 46%, import 41%, tests 11%, worker 2%)
## Assistant

GREEN (16/16). Full suite and typecheck next.

- tool `Bash`: cd ~/dev/10pearls/challenges/bill-explainer/source && npm test 2>&1 | tail -8 && npm run typecheck 2>&1 | tail -15(Run full test suite and typecheck)
  - result: RUN v5.1.2 ~/dev/10pearls/challenges/bill-explainer/source Test Files 9 passed (9) Tests 109 passed (109) Start at 23:16:23 Duration 557ms (import 41%, transform 29%, tests 28%, worker 2%) > npm run bundle-prompts > @bill/core@0.1.0 bundle-prompts > node scripts/bundle-prompts.mjs bundle-prompts: 1 prompt(s) (unchanged) > @bill/core@0.1.0 typecheck > tsc -p tsconfig.json > @bill/cli@0.1.0 typecheck > tsc -p tsconfig.json
## Assistant

Now the live-check script.

- tool `Bash`: cd ~/dev/10pearls/challenges/bill-explainer/source && cat > apps/cli/src/dev/extract-one.ts <<'EOF' // Dev: extract one … [truncated 1398 chars](Write extract-one script and run live on KESC_0008)
  - result: "type": "gst", "amount": 520.21 }, { "type": "municipal_tax", "amount": 20 } ], "total_taxes": 569.62, "current_bill": 3430.24, "arrears": -0.53, "payable_within_due_date": 3430, "payable_after_due_date": 3716, "history": [ { "month": "2025-04", "units": 141, "bill_amount": null, "payment_amount": null, "payment_date": null, "status": null }, { "month": "2025-05", "units": 138, "bill_amount": null, "payment_amount": null, "payment_date": null, "status": null }, { "month": "2025-06", "units": 197… [truncated 1999 chars]
- tool `Bash`: cd ~/dev/10pearls/challenges/bill-explainer/source && npx tsx apps/cli/src/dev/extract-one.ts ../data/train/bills/KESC_0… [truncated 49 chars](Show Level1 part of cached output and log)
  - result: { "bill": { "provider": "KE", "tariff": "A1-R", "sanctioned_load_kw": 3, "bill_month": "2026-04", "reading_date": "2026-04-03", "issue_date": "2026-04-07", "due_date": "2026-04-21", "previous_reading": 8819, "current_reading": 8970, "units_consumed": 151, "charges": [ { "type": "fixed", "amount": 900 }, { "type": "energy", "amount": 1054 }, { "type": "energy", "amount": 663.51 }, { "type": "quarterly_adjustment", "amount": 52.91 }, { "type": "fpa", "amount": 125.27 }, { "type": "surcharge", "amo… [truncated 266 chars]
## Assistant

Live check matches every expected value. Committing.

- tool `Bash`: git status --short && git add source/package.json source/packages/core/package.json source/packages/core/scripts source/… [truncated 356 chars](Stage task files and commit)
  - result: M source/package.json M source/packages/core/package.json M source/packages/core/src/index.ts ?? source/apps/cli/src/dev/extract-one.ts ?? source/packages/core/scripts/ ?? source/packages/core/src/extract/ ?? source/packages/core/src/prompts/ ?? source/packages/core/test/extract.test.ts A source/apps/cli/src/dev/extract-one.ts M source/package.json M source/packages/core/package.json A source/packages/core/scripts/bundle-prompts.mjs A source/packages/core/src/extract/consistency.ts A source/pack… [truncated 1034 chars]
- tool `Write`: ~/dev/10pearls/challenges/bill-explainer/.superpowers/sdd/2026-12-05-bill-decoder/task-7-report.md
  - result: File created successfully at: ~/dev/10pearls/challenges/bill-explainer/.superpowers/sdd/2026-12-05-bill-decoder/task-7-report.md (file state is current in your context — no need to Read it back)
- tool `SubagentHandback`: 
  - result: {"success":true,"message":"Report delivered to your caller."}
- tool `Read`: ~/dev/10pearls/challenges/bill-explainer/source/packages/core/src/extract/extract.ts
  - result: 14 type Rec = Record<string, unknown>; 15 const isRec = (v: unknown): v is Rec => typeof v === 'object' && v !== null && !Array.isArray(v); 16 17 const LIST_KEYS = ['charges', 'taxes', 'history']; 18 const NULL_KEYS = [ 19 'provider', 'tariff', 'sanctioned_load_kw', 'bill_month', 'reading_date', 'issue_date', 'due_date', 20 'previous_reading', 'current_reading', 'units_consumed', 'total_charges', 'total_taxes', 21 'current_bill', 'arrears', 'payable_within_due_date', 'payable_after_due_date', 22… [truncated 2473 chars]
- tool `Bash`: cd ~/dev/10pearls/challenges/bill-explainer/source && grep -n "subsid\|charges" packages/core/test/normalize.test.ts | h… [truncated 70 chars](Inspect normalize tests)
  - result: 50: const out = normalizeRawBill({ units_consumed: '151', charges: [{ type: 'fixed', amount: '900.00' }] }) as any; 52: expect(out.charges[0].amount).toBe(900); 53: expect(out.charges[0].type).toBe('fixed'); 61: expect(() => normalizeRawBill({ charges: 'x', history: [null, 3], extras: 5 })).not.toThrow(); 68: charges: [{ type: 'energy', amount: 'Rs. 3,430.24' }], total_charges: '3,430.24', 75: late_surcharges: [{ label: 'LPS', amount: '100', applies_from: null }], 1:import { describe, expect, it… [truncated 211 chars]
## Assistant

Writing the new tests first.

- tool `Bash`: cd ~/dev/10pearls/challenges/bill-explainer/source/packages/core && python3 - <<'EOF' p='test/extract.test.ts' s=open(p)… [truncated 4574 chars](Add fix-round tests and run them (RED))
  - result: × forces subsidy charge amounts negative 4ms × rejects a re-read that empties charges and nulls total_charges 3ms × rejects a re-read that nulls a reading 0ms × does not give the model computed values in the re-read ask 2ms × makes no re-read for a LESCO bill whose partial charges differ from total_charges 1ms × warns about missing keys that were filled 1ms × treats more than 5 missing Level 1 keys as invalid and retries 0ms × throws when the response is {} twice 1ms × fills missing keys inside … [truncated 1142 chars]
## Assistant

RED: all 11 new tests fail. Implementing.

- tool `Bash`: cd ~/dev/10pearls/challenges/bill-explainer/source/packages/core && python3 - <<'EOF' import re # normalize: subsidy neg… [truncated 1413 chars](Update normalize and consistency)
  - result: (Bash completed with no output)
## Assistant

Now extract.ts changes.

- tool `Bash`: cd ~/dev/10pearls/challenges/bill-explainer/source/packages/core && python3 - <<'EOF' p='src/extract/extract.ts' s=open(… [truncated 6181 chars](Implement extract.ts fixes and rerun tests)
  - result: Tests 72 passed (72)
## Assistant

GREEN (72/72). Full suite and typecheck.

- tool `Bash`: cd ~/dev/10pearls/challenges/bill-explainer/source && npm test 2>&1 | tail -5 && npm run typecheck 2>&1 | grep -iE "erro… [truncated 6 chars](Full tests and typecheck)
  - result: Test Files 9 passed (9) Tests 120 passed (120) Start at 23:20:34 Duration 574ms (import 39%, tests 30%, transform 28%, worker 2%) > tsc -p tsconfig.json > tsc -p tsconfig.json
- tool `Bash`: git status --short && git add source/packages/core/src/extract source/packages/core/src/normalize/bill.ts source/package… [truncated 256 chars](Commit fix round 1)
  - result: M source/packages/core/src/extract/consistency.ts M source/packages/core/src/extract/extract.ts M source/packages/core/src/normalize/bill.ts M source/packages/core/test/extract.test.ts M source/packages/core/test/normalize.test.ts 513328e fix(core): safer re-read, KE-only charge sum check, surface filled keys
- tool `Bash`: cat >> ~/dev/10pearls/challenges/bill-explainer/.superpowers/sdd/2026-12-05-bill-decoder/task-7-report.md <<'EOF' --- ##… [truncated 2901 chars](Append fix report to report file)
  - result: (Bash completed with no output)
- tool `SubagentHandback`: 
  - result: {"success":true,"message":"Report delivered to your caller."}
