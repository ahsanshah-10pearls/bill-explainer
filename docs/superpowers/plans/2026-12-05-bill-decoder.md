# Utility Bill Decoder Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a TypeScript app and CLI that extract Level 1 JSON from KE, LESCO and IESCO bill images, answer the 12 Level 2 questions with code-computed facts, generate both submission CSVs, and ship a reusable eval-driven AI-app workflow alongside it.

**Architecture:**
- A pure `core` package (schemas, LLM adapter, extraction, fact calculators, answering, CSV) used by a Node CLI and a Vite React PWA.
- The browser reaches the LLM only through `/api/llm`: a Vite middleware locally, a Vercel function in production.
- The LLM reads images and writes prose. All arithmetic runs in code.

**Tech Stack:** Node 22, npm workspaces, TypeScript 5, zod, Vitest, csv-parse/csv-stringify, sharp, mathjs (`evaluate` with a restricted scope), Vite + React + Tailwind, Recharts, vite-plugin-pwa, Vercel functions, simple-git-hooks, GitHub Actions.

**Spec:** `docs/superpowers/specs/2026-12-05-bill-decoder-design.md` (design) and `specs/AI App Challenge — Participant Guide.md` (challenge rules). Executors read both.

## Global Constraints

Copied verbatim from the challenge spec:

- Level 1 keys, in this order: `provider, tariff, sanctioned_load_kw, bill_month, reading_date, issue_date, due_date, previous_reading, current_reading, units_consumed, charges, total_charges, taxes, total_taxes, current_bill, arrears, payable_within_due_date, payable_after_due_date`. Every key is present, using null when unavailable.
- `provider` ∈ `KE | LESCO | IESCO`. A bill_id prefix `KESC` maps to `KE`.
- Charge types: `energy | fixed | fpa | quarterly_adjustment | surcharge | meter_rent | subsidy | other`.
- Tax types: `gst | electricity_duty | income_tax | municipal_tax | other_tax`.
- "Extract values as printed. Don't recalculate, round or correct bill amounts."
- Amounts are numbers in PKR: `Rs. 19,964` → `19964`.
- Credits are negative: `38209CR` → `-38209`.
- Dates: `22nd Sep 2026` → `2026-09-22`; `MAR 2026` → `2026-03`.
- Use null for not printed, blank, grey-boxed or unreadable values. Use `[]` for an empty list.
- If only a combined tax amount is printed, `taxes` is `[]` and the amount goes in `total_taxes`.
- `payable_after_due_date`: if several are shown, use the highest.
- Never output names, addresses, CNIC, or account, reference, consumer or meter numbers.
- CSVs:
  - UTF-8, written with a CSV library.
  - Original columns and row order.
  - `bill_id`, `question_id` and `question` unchanged.
  - No empty `json` or `answer` cell.
  - JSON on one line.
  - Output to `output/level1.csv` (10 rows) and `output/level2.csv` (120 rows).
- Answers are in English, grounded only in the bill. Estimates are labelled with their method. Ambiguous readings are stated.
- Free LLM tiers only. No paid keys. Every model and service named in the README must match the config.
- Repo root = submission root. Code lives in `source/`; `README.md` and `.env.example` go in `source/`.

## Review Focus

1. **History with null or missing months** (grey-boxed, unreadable, or KE printing only 3 payment months). Calculators must skip nulls, name the missing months, and never divide by the wrong count. Tests are in Task 11.
2. **Net-metered bills** with negative units and `CR` amounts (like LESCO_0005). Q1 must detect them, and Q2/Q6/Q11 must state that negative values mean export or credit. Tests are in Task 11.
3. **Model returns numbers as strings** (`"1,054.00"`, `"75496CR"`, `"Rs.3,430"`). The normaliser must coerce them before zod validation. Tests are in Task 3.
4. **Rate limit (429) or provider failure in the middle of a batch.** `generate` must resume from the cache, fall back down the provider chain, and still write a non-empty cell. Tests are in Tasks 5 and 13.
5. **Non-image, HEIC, or oversized upload in the web app.** The user should see a plain-language error, not a crash. Tests are in Task 14.

---

### Task 1: Workspace scaffold and project rules

**Files:**
- Create: `source/package.json` (workspaces `packages/*`, `apps/*`), `source/tsconfig.base.json`, `source/vitest.workspace.ts`
- Create: `source/packages/core/{package.json,tsconfig.json,src/index.ts}`
- Create: `.gitignore` (`.env`, `node_modules`, `dist`, `.cache`, `logs`, `.DS_Store`), `CLAUDE.md`
- Test: `source/packages/core/test/smoke.test.ts`

**Interfaces:**
- Produces: package `@bill/core`. Root scripts `test`, `typecheck`, `generate`, `eval`, `check-submission` (later tasks fill these in).

- [ ] **Step 1:** Write `smoke.test.ts` asserting `import { VERSION } from '../src'` equals `'0.1.0'`.
- [ ] **Step 2:** Run `cd source && npm test`. Expected: FAIL (module missing).
- [ ] **Step 3:** Create the workspace files with exact dependency versions (no `^`), and commit `package-lock.json`. Export `VERSION` from core.
- [ ] **Step 4:** Write `CLAUDE.md` containing: the Global Constraints above (as rules), the repo layout from design §3 and §5.1, the commands, the prompt-versioning rule (never edit `*.vN.md`; add `vN+1`), and "all arithmetic in `facts/`, never in prompts".
- [ ] **Step 5:** Run `npm test && npm run typecheck`. Expected: PASS.
- [ ] **Step 6:** Commit with message `chore: workspace scaffold and project rules`.

### Task 2: Schemas and Level 1 projection

**Files:**
- Create: `source/packages/core/src/schema/{level1.ts,extended.ts,index.ts}`
- Test: `source/packages/core/test/schema.test.ts`

**Interfaces:**
- Produces:
  - `Level1Schema` (zod), `type Level1`.
  - `ExtendedBillSchema`, `type ExtendedBill = Level1 & { history: HistoryRow[]; extras: Extras }`.
  - `HistoryRow = { month: string /*YYYY-MM*/; units: number|null; bill_amount: number|null; payment_amount: number|null; payment_date: string|null; status: string|null }`.
  - `Extras = { net_metering: { detected: boolean; evidence: string[] }; fpa_reference_month: string|null; late_surcharges: { label: string; amount: number|null; applies_from: string|null }[]; meter_rows: { previous: number|null; current: number|null; units: number|null; label: string|null }[]; printed_split: { energy_pct: number|null; taxes_pct: number|null } | null; notes: string[] }`.
  - `toLevel1(b: ExtendedBill): Level1`, which outputs keys in the Global Constraints order.
  - `nullLevel1(provider: Level1['provider'] | null): Level1`.

- [ ] **Step 1:** Write tests:
  - `toLevel1` on a fixture yields `Object.keys(...)` exactly equal to the 18-key list.
  - Extra fields are dropped.
  - `Level1Schema.parse` rejects `provider: 'KESC'` and `charges[0].type: 'tax'`.
  - `nullLevel1('KE')` passes the schema, with `charges` and `taxes` equal to `[]`.
- [ ] **Step 2:** Run `npx vitest run test/schema.test.ts`. Expected: FAIL.
- [ ] **Step 3:** Implement. Numeric fields are `z.number().nullable()`. Date fields are regex-checked `YYYY-MM-DD` / `YYYY-MM`, nullable.
- [ ] **Step 4:** Run the tests. Expected: PASS.
- [ ] **Step 5:** Commit with message `feat(core): bill schemas and level1 projection`.

### Task 3: Normalisers

**Files:**
- Create: `source/packages/core/src/normalize/{amount.ts,date.ts,provider.ts,bill.ts}`
- Test: `source/packages/core/test/normalize.test.ts`

**Interfaces:**
- Produces:
  - `parseAmount(v: unknown): number|null`
  - `parseDate(v: unknown): string|null` (returns YYYY-MM-DD)
  - `parseMonth(v: unknown): string|null` (returns YYYY-MM)
  - `providerFromBillId(id: string): 'KE'|'LESCO'|'IESCO'`
  - `normalizeRawBill(raw: unknown): unknown`, which coerces every numeric and date field of a raw model JSON before zod parsing.

- [ ] **Step 1:** Write table tests:

| Function | Input | Expected |
|---|---|---|
| `parseAmount` | `'Rs. 19,964'` | `19964` |
| `parseAmount` | `'38209CR'` | `-38209` |
| `parseAmount` | `'54770CR'` | `-54770` |
| `parseAmount` | `'1,054.00'` | `1054` |
| `parseAmount` | `'-0.53'` | `-0.53` |
| `parseAmount` | `''`, `null`, `'—'` | `null` |
| `parseAmount` | `3430.24` | `3430.24` |
| `parseDate` | `'22nd Sep 2026'` | `'2026-09-22'` |
| `parseDate` | `'07-Apr-2026'` | `'2026-04-07'` |
| `parseDate` | `'17 JUL 26'` | `'2026-07-17'` |
| `parseDate` | `'08 OCT 26'` | `'2026-10-08'` |
| `parseMonth` | `'MAR 2026'` | `'2026-03'` |
| `parseMonth` | `'Apr-26'` | `'2026-04'` |
| `parseMonth` | `'Sep25'` | `'2025-09'` |
| `parseMonth` | `'03/26'` | `'2026-03'` |
| `providerFromBillId` | `'KESC_0002'` | `'KE'` |

  Also: `normalizeRawBill` turns `{units_consumed:'151', charges:[{type:'fixed',amount:'900.00'}]}` into numbers.
- [ ] **Step 2:** Run the tests. Expected: FAIL.
- [ ] **Step 3:** Implement. Two-digit years map to 20YY. The `CR` suffix, or a trailing `-`, means negative.
- [ ] **Step 4:** Run the tests. Expected: PASS.
- [ ] **Step 5:** Commit with message `feat(core): value normalisers`.

### Task 4: CSV I/O and the submission checker

**Files:**
- Create: `source/packages/core/src/csv/{templates.ts,write.ts}`, `source/packages/core/src/submission/check.ts`
- Create: `source/apps/cli/{package.json,src/index.ts,src/commands/check-submission.ts}`
- Create: `.claude/skills/check-submission/SKILL.md`
- Test: `source/packages/core/test/csv.test.ts`, `source/packages/core/test/check.test.ts`, fixtures in `source/packages/core/test/fixtures/submission/{good,bad-*}/`

**Interfaces:**
- Produces:
  - `readLevel1Template(path): Promise<{ bill_id: string }[]>`
  - `readLevel2Template(path): Promise<{ bill_id; question_id; question }[]>`
  - `writeLevel1(path, rows: { bill_id: string; json: Level1 }[])`
  - `writeLevel2(path, rows: { bill_id; question_id; question; answer: string }[])`
  - `checkSubmission(root: string, templatesDir: string): Promise<{ ok: boolean; errors: string[]; warnings: string[] }>`
  - CLI: `npm run check-submission -- --root .. --templates ../data/test/csv`

- [ ] **Step 1:** Write tests:
  - A row round-trips through `writeLevel1`. The raw file line matches `/^KESC_0008,"\{""provider"":""KE"",/`, and the JSON contains no newline.
  - `writeLevel2` quotes answers that contain commas and newlines.
  - Original header and row order are preserved.
- [ ] **Step 2:** Write `check.test.ts`. `good/` gives `ok: true`. Each `bad-*` fixture gives its expected error substring:

| Fixture | Expected error substring |
|---|---|
| `bad-rowcount` | `level1.csv has 9 rows, expected 10` |
| `bad-order` | `row order differs from template` |
| `bad-empty` | `empty answer at row` |
| `bad-json` | `invalid JSON for` |
| `bad-schema` | `schema error for` |
| `bad-pii` | `possible identifier` (13-digit CNIC `\d{5}-\d{7}-\d` or any run of 10 or more digits in an answer) |
| `bad-env` | `.env must not be committed` |
| `bad-readme` | `README missing section: AI usage` |

- [ ] **Step 3:** Run the tests. Expected: FAIL.
- [ ] **Step 4:** Implement using `csv-parse/sync` and `csv-stringify/sync` (`quoted_match` is unnecessary; let the library quote). The README check looks for the headings `Setup`, `Run`, `AI usage`, `Design decisions`, `Limitations`.
- [ ] **Step 5:** Run the tests. Expected: PASS.
- [ ] **Step 6:** Write the `check-submission` skill. It says when to use it (before any commit touching `output/`, and before submitting), runs the CLI, and how to read failures.
- [ ] **Step 7:** Commit with message `feat: csv io and submission checker`.

### Task 5: LLM layer (providers, fallback, cache, log)

**Files:**
- Create: `source/packages/core/src/llm/{types.ts,errors.ts,gemini.ts,openaiCompat.ts,chain.ts,cache.ts,log.ts}`
- Create: `docs/research/free-models.md`
- Test: `source/packages/core/test/llm.test.ts`

**Interfaces:**
- Produces:
  - `type Part = { text: string } | { image: Uint8Array; mime: string }`
  - `type LlmRequest = { system: string; parts: Part[]; json?: boolean; tools?: ToolDef[]; promptVersion: string }`
  - `type LlmResponse = { text: string; toolCalls?: { name: string; args: unknown }[]; model: string; usage?: { in: number; out: number } }`
  - `interface Transport { fetch(url: string, init: RequestInit): Promise<Response> }`
  - `interface Provider { name: string; model: string; generate(req: LlmRequest): Promise<LlmResponse> }`
  - `createGemini(opts: { apiKey; model; transport })` and `createOpenAICompat(opts: { baseUrl; apiKey; model; transport; name })`
  - `createChain(providers: Provider[], opts?: { retries?: number }): Provider`
  - `withCache(p: Provider, store: CacheStore): Provider`, where the key is `sha256(promptVersion + model + system + parts)`
  - `withLog(p: Provider, sink: (entry: LogEntry) => void): Provider`
  - Errors: `MissingApiKeyError`, `RateLimitedError(retryAfterMs)`, `ModelError`, `SchemaInvalidError`, `UnreadableImageError`
  - `CacheStore = { get(k): Promise<LlmResponse|undefined>; set(k, v): Promise<void> }`
  - `memoryCache()` (core) and `fileCache(dir)` (CLI only, under `apps/cli`)

- [ ] **Step 1: Research free vision models in the browser.** Check Google AI Studio, OpenRouter (`:free` models with image input), Groq, and others with a free vision tier and no card (e.g. Qwen-VL or GLM vision hosts). Record model IDs, request and daily limits, and whether CORS is allowed in `docs/research/free-models.md`. Pick primary + 2 fallbacks. Ask the user to create the keys and put them in `source/.env`.
- [ ] **Step 2:** Write tests with a fake `Transport`:
  - Gemini request body contains `inline_data` with base64 image and `responseMimeType: 'application/json'` when `json: true`.
  - OpenAI-compat sends `image_url` data URL.
  - A 429 with `retry-after: 1` throws `RateLimitedError`, and the chain retries and then moves to the next provider.
  - A missing key throws `MissingApiKeyError` before any fetch.
  - A second identical call through `withCache` makes 0 fetches.
  - `withLog` emits `{ ts, promptVersion, provider, model, ms, usage, ok }` and never the image bytes.
- [ ] **Step 3:** Run the tests. Expected: FAIL.
- [ ] **Step 4:** Implement with plain `fetch` (no SDKs, so the same code runs in browser and Node). Backoff: 3 tries per provider, `max(retryAfter, 1000·2^n)`.
- [ ] **Step 5:** Run the tests. Expected: PASS.
- [ ] **Step 6:** Live smoke test: `npx tsx apps/cli/src/dev/ping.ts`. It sends one text prompt to each configured provider and prints `ok <provider> <model>`.
- [ ] **Step 7:** Commit with message `feat(core): llm adapter with fallback chain, cache and log`.

### Task 6: Image preprocessing

**Files:**
- Create: `source/packages/core/src/image/types.ts`, `source/apps/cli/src/image/sharp.ts`
- Browser implementation comes in Task 14.
- Test: `source/apps/cli/test/image.test.ts`

**Interfaces:**
- Produces:
  - `interface ImagePrep { prepare(bytes: Uint8Array, mime: string): Promise<{ bytes: Uint8Array; mime: 'image/jpeg'; width: number; height: number }> }`
  - `sharpPrep: ImagePrep`
  - Throws `UnreadableImageError` for non-images.

- [ ] **Step 1:** Write tests:
  - `data/train/bills/KESC_0008.png` → longest side ≤ 2000, mime `image/jpeg`.
  - `IESCO_0004.jpg` (698 px wide) is not upscaled.
  - A text file throws `UnreadableImageError`.
- [ ] **Step 2:** Run the tests. Expected: FAIL.
- [ ] **Step 3:** Implement: `sharp(bytes).rotate().resize({ width: 2000, height: 2000, fit: 'inside', withoutEnlargement: true }).jpeg({ quality: 85 })`.
- [ ] **Step 4:** Run the tests. Expected: PASS.
- [ ] **Step 5:** Commit with message `feat: image preprocessing`.

### Task 7: Extraction pipeline

**Files:**
- Create: `source/packages/core/src/prompts/extract.v1.md`, `source/packages/core/src/prompts/index.ts` (loads by name and version; prompts are bundled as strings)
- Create: `source/packages/core/src/extract/{extract.ts,consistency.ts}`
- Test: `source/packages/core/test/extract.test.ts`

**Interfaces:**
- Consumes: `Provider`, `normalizeRawBill`, `ExtendedBillSchema`, `ImagePrep` (Tasks 2, 3, 5, 6).
- Produces:
  - `extractBill(input: { bytes: Uint8Array; mime: string; billId?: string }, deps: { llm: Provider; prep: ImagePrep; promptVersion?: string }): Promise<{ bill: ExtendedBill; warnings: string[]; promptVersion: string }>`
  - `checkConsistency(b: ExtendedBill): { field: string; message: string }[]`

- [ ] **Step 1:** Write `extract.v1.md`. It contains:
  - Spec §5.2–5.4 verbatim.
  - The ExtendedBill JSON shape.
  - Layout hints, described in general terms only:
    - **KE:** the bill calculation table on the right. FCA is shown with its month (`FCA :Feb-26`). "Amount Payable after" shows the highest late amount. The 13-month usage bar chart has values printed in the bars. Billing & payment history covers 3 months.
    - **LESCO/IESCO:** the bill charges breakdown is rolled up. "Taxes" is a single total, so `taxes: []`. Bill history is a 12-month table with units, bill and payment. Net-metering is shown by multiple meter rows, the "NET METERING CONNECTION" text, or negative units.
  - Rules: return JSON only, and read Urdu labels but write values only.
- [ ] **Step 2:** Write tests with a fake `Provider`:
  - The happy path returns a parsed bill.
  - String numbers are coerced.
  - Invalid JSON first, valid second → 2 calls, and the second prompt includes the zod error text.
  - Invalid twice → throws `SchemaInvalidError`.
  - `checkConsistency` flags `previous 8819, current 8970, units 200`.
  - Charges summing to 2860.62 against `total_charges` 2860.62 → no warning; 2800 → a warning.
  - On a warning, one re-read call is made with the field list. Its value is kept only if consistency then passes.
  - `provider` is forced from `billId` when given.
- [ ] **Step 3:** Run the tests. Expected: FAIL.
- [ ] **Step 4:** Implement. Consistency tolerance is ±1 PKR for sums and exact for readings.
- [ ] **Step 5:** Run the tests. Expected: PASS.
- [ ] **Step 6:** Live check: `npx tsx apps/cli/src/dev/extract-one.ts ../data/train/bills/KESC_0008.png`. Expected: output matches the KE_0008 values: tariff `A1-R`, sanctioned load 3, units 151, total_charges 2860.62, total_taxes 569.62, current_bill 3430.24, arrears -0.53, payable 3430 / 3716.
- [ ] **Step 7:** Commit with message `feat(core): extraction pipeline v1`.

### Task 8: `label-ground-truth` skill and verified ground truth

**Files:**
- Create: `.claude/skills/label-ground-truth/SKILL.md`. Keep it generic: inputs are a document folder, a schema file and an output folder; no bill-specific wording.
- Create: `source/eval/ground-truth/{IESCO_0004,KESC_0004,KESC_0008,LESCO_0005,LESCO_0006}.json`
- Create: `source/eval/ground-truth/VERIFIED.md`

**Interfaces:**
- Produces: ground-truth files that validate against `ExtendedBillSchema`, each with a top-level `_verified: { by: string; date: string }`, stripped before scoring.

- [ ] **Step 1:** Write the skill:
  1. Claude reads each image directly (not through the app's pipeline) and drafts JSON against the schema.
  2. Show the user one section at a time (header fields → readings → charges → taxes → totals → history → extras) with the value and where it's printed.
  3. The user confirms or corrects each.
  4. Write the file and add `_verified`.
  5. Run the schema check.
- [ ] **Step 2:** Use the skill on all 5 training bills with the user. KESC_0008 must agree with spec §5.5 and §6.2.
- [ ] **Step 3:** Run `npx tsx apps/cli/src/dev/validate-gt.ts`. Expected: `5/5 valid, 5/5 verified`.
- [ ] **Step 4:** Commit with message `feat(eval): label-ground-truth skill and verified training labels`.

### Task 9: Eval scoring and `npm run eval`

**Files:**
- Create: `source/packages/core/src/eval/score.ts`, `source/apps/cli/src/commands/eval.ts`
- Create: `source/eval/HISTORY.md`. Runs go to `source/eval/runs/` (committed).
- Test: `source/packages/core/test/score.test.ts`

**Interfaces:**
- Produces:
  - `scoreLevel1(pred: Level1, truth: Level1): { field: string; ok: boolean; pred: unknown; truth: unknown }[]`
  - `scoreHistory(pred: HistoryRow[], truth: HistoryRow[])` (same shape, matched by month)
  - CLI: `npm run eval -- [--prompt extract.vN] [--bills id,...] [--note "..."]`. Prints a table, writes `runs/<iso>-<prompt>-<model>.json`, and appends `| date | prompt | model | L1 % | history % | note |` to HISTORY.md.

- [ ] **Step 1:** Write tests:
  - Numbers must be equal exactly (`3430.24` vs `3430.2` fails).
  - null vs null is ok; null vs a value fails.
  - Strings are compared after trimming.
  - `charges` are compared as multisets of `type:amount`: order is ignored and duplicates count.
  - Returns 18 field results for Level 1.
- [ ] **Step 2:** Run the tests. Expected: FAIL.
- [ ] **Step 3:** Implement. The CLI uses `fileCache('.cache/llm')` so re-runs with the same prompt are free.
- [ ] **Step 4:** Run the tests. Expected: PASS. Then run `npm run eval -- --note baseline` and record the baseline in HISTORY.md.
- [ ] **Step 5:** Commit with message `feat(eval): scoring and eval command`.

### Task 10: `eval-tune` skill and tuning rounds

**Files:**
- Create: `.claude/skills/eval-tune/SKILL.md` (generic: no bill wording), `.claude/commands/tune.md`
- Create: `source/packages/core/src/prompts/extract.v2.md` onward, as tuning produces them

- [ ] **Step 1:** Write the skill loop:
  1. Run eval.
  2. Group failures by field across documents.
  3. For the top failure group, open the source image and compare with the prediction.
  4. Diagnose the cause: reading error, classification error, or normalisation error.
  5. Make ONE change: a new prompt version, or a code fix with a test.
  6. Re-run eval.
  7. Keep the change only if the total improves and no field that previously passed now fails; otherwise revert.
  8. Append to HISTORY with a note.
  9. Stop when there are no failures, or after 3 rounds with no improvement.
  10. Never put training-bill values into prompts.
- [ ] **Step 2:** Run `/tune` until the stop condition. Expected: HISTORY.md shows each round. Final L1 accuracy is reported to the user.
- [ ] **Step 3:** Commit with message `feat(workflow): eval-tune skill; extraction prompt vN`.

### Task 11: Fact calculators (Q1–Q12)

**Files:**
- Create: `source/packages/core/src/facts/{history.ts,q01NetMetering.ts,q02Highest.ts,q03Fpa.ts,q04LateSurcharge.ts,q05YoY.ts,q06Average.ts,q07Seasons.ts,q08Payments.ts,q09Trend.ts,q10Forecast.ts,q11SetAside.ts,q12SameUnits.ts,index.ts}`
- Test: `source/packages/core/test/facts/*.test.ts`, using `test/fixtures/ke0008.ts` (built from the verified KESC_0008 ground truth) and synthetic fixtures for nulls and net-metering.

**Interfaces:**
- Consumes: `ExtendedBill`.
- Produces:
  - `computeFacts(b: ExtendedBill): Facts`, where `Facts = Record<'Q1'|…|'Q12', Fact>` and `Fact = { values: Record<string, unknown>; method: string; caveats: string[]; isEstimate: boolean }`
  - `windowLast12(b)`: the 12 months ending at `bill_month`, plus the 12 months before it. Both are reported, because "last 12 months" is ambiguous.

- [ ] **Step 1:** Write tests on KE_0008. History units Apr-25..Apr-26 are `[141,138,197,239,203,176,173,187,124,96,88,115,151]`.

| Q | Expected facts |
|---|---|
| Q1 | `detected: false`; evidence names "single energy meter row, no export units" |
| Q2 | max over the 12 months before current = `{ month: '2025-07', units: 239 }`; same for the window ending at current |
| Q3 | `{ amount: 125.27, month: '2026-02' }` |
| Q4 | surcharges `[{5%, 143.03, '22-Apr..24-Apr'}, {10%, 286.06, 'after 24-Apr'}]`; `payable_after: 3716` |
| Q5 | `current 151, lastYear 141 (2025-04), diff 10, pct 7.09` |
| Q6 | `avgPrev12 156.42`, `avgIncl 157.25`, current 151, `diffVsPrev -5.42` |
| Q7 | `summerTotal 639` (Jun 197, Jul 239, Aug 203), `winterTotal 308` (Dec 124, Jan 96, Feb 88), `diffTotal 331`, `diffAvg 110.33` |
| Q8 | 3 payment months printed (2026-01..03), all paid within ±1 PKR; caveat "only 3 of 12 months show payments" |
| Q9 | last 3 incl. current `[88,115,151]` → `'up'`; excl. current `[96,88,115]` → `'up'` |
| Q10 | `isEstimate`; method "same month last year × YoY ratio" = 138 × 151/141 = `147.79` → `~148`; fallback when not printed is the avg of the last 3 |
| Q11 | `isEstimate`; avg of printed bill amounts (3 months: 2577.31, 2782.51, 2780.55 → `2713.46`); caveat about months not printed |
| Q12 | `isEstimate`; r = 115/151; est charges = fixed 900 + (2860.62−900)·r = `2393.19`; est taxes = 569.62 × 2393.19/2860.62 = `476.54`; total `2869.73`; caveat about slab and rate changes |

- [ ] **Step 2:** Write tests on synthetic fixtures:
  - Null-month history: Q6 averages only non-null months, `values.monthsUsed` equals the count, and the caveat names the missing months.
  - Net-metered history with negative units: Q1 `detected: true`, with evidence including "negative units"; Q2 caveat mentions export.
  - Empty history: every Q2–Q11 fact has `values: {}` and caveat `'history not printed'`.
  - Q8 on IESCO-style data where July has bill 566 and payment 0 lists `2026-07` as unpaid.
- [ ] **Step 3:** Run `npx vitest run test/facts`. Expected: FAIL.
- [ ] **Step 4:** Implement. Round displayed values to 2 dp only at the end, via one `round2` helper.
- [ ] **Step 5:** Run the tests. Expected: PASS.
- [ ] **Step 6:** Commit with message `feat(core): deterministic fact calculators`.

### Task 12: Answering (batched, free-form and guard)

**Files:**
- Create: `source/packages/core/src/prompts/answer.v1.md`, `source/packages/core/src/answer/{batch.ts,freeform.ts,calculate.ts,guard.ts,router.ts}`
- Test: `source/packages/core/test/answer.test.ts`

**Interfaces:**
- Consumes: `computeFacts`, `toLevel1`, `Provider`.
- Produces:
  - `answerStandard(b: ExtendedBill, qs: { question_id: string; question: string }[], deps): Promise<Record<string, string>>`. One LLM call; JSON `{ Q1: "...", ... }`. Any missing ID gets the fallback text `"I couldn't produce an answer for this question from the bill."`
  - `answerFreeform(b, question: string, history: { q: string; a: string }[], deps): Promise<string>`, with tool `calculate(expression: string)`.
  - `routeQuestion(text: string): 'Q1'|…|'Q12'|null`, a keyword router so the app can attach a fact.
  - `calculate(expr: string): number`, using mathjs `evaluate` in an empty scope that allows only `+ - * / ( ) . digits % round min max`; anything else throws.
  - `guardAnswer(text: string): string`, which replaces CNIC patterns or runs of 10 or more digits with `[redacted]`.

- [ ] **Step 1:** Write `answer.v1.md`: spec §6.1 rules verbatim; use only the provided facts and bill; state the method for estimates; state the interpretation used for ambiguous questions; plain English; 1–4 sentences with PKR formatting `PKR 3,430.24`.
- [ ] **Step 2:** Write tests with a fake `Provider`:
  - `answerStandard` makes exactly 1 call for 12 questions, and the facts JSON is in the prompt.
  - A missing Q7 in the response gets the fallback text.
  - `calculate('2577.31+2782.51')` = `5359.82`.
  - `calculate('process.exit()')` throws.
  - `guardAnswer('CNIC 35202-1234567-1')` contains `[redacted]`.
  - `routeQuestion('how much fuel adjustment')` = `'Q3'`.
  - The free-form path executes a `calculate` tool call and feeds the result back.
- [ ] **Step 3:** Run the tests. Expected: FAIL.
- [ ] **Step 4:** Implement.
- [ ] **Step 5:** Run the tests. Expected: PASS.
- [ ] **Step 6:** Live check on KESC_0008 with the two spec §6.2 sample questions through `answerFreeform`. The answers must contain `569.62`, `16.6`, `239` and `203`.
- [ ] **Step 7:** Commit with message `feat(core): grounded answering with code-computed facts`.

### Task 13: `generate` command and the real CSV run

**Files:**
- Create: `source/apps/cli/src/commands/generate.ts`, `source/apps/cli/src/config.ts` (reads `.env` and builds the provider chain, cache and log)
- Test: `source/apps/cli/test/generate.test.ts`

**Interfaces:**
- Consumes: Tasks 4, 5, 6, 7, 11, 12.
- Produces: `npm run generate -- --bills ../data/test/bills --templates ../data/test/csv --out ../output`, which logs to `logs/llm/<date>.jsonl`.

- [ ] **Step 1:** Write tests with a fake provider on 2 fixture images and a 2-bill template:
  - Writes 2 `json` rows and 24 `answer` rows, in order.
  - When extraction throws for one bill, that row gets `nullLevel1(provider)` and 12 answers saying the bill could not be read.
  - A second run with the same cache makes 0 LLM calls.
  - Bill image lookup accepts `.png`, `.jpg` and `.jpeg`.
- [ ] **Step 2:** Run the tests. Expected: FAIL.
- [ ] **Step 3:** Implement. Process bills sequentially (to respect rate limits) and print per-bill progress.
- [ ] **Step 4:** Run the tests. Expected: PASS.
- [ ] **Step 5:** Run the real command on the test bills, then `npm run check-submission`. Expected: `ok`. Open 3 test bills and read their outputs against the images by eye; report any doubts to the user.
- [ ] **Step 6:** Commit with message `feat(cli): generate submission csvs` and include `output/`.

### Task 14: Web app (upload, bill view and local LLM proxy)

**Files:**
- Create: `source/apps/web/` (Vite React TS + Tailwind)
- Create: `src/lib/{browserPrep.ts,llmClient.ts,errors.ts}`, `src/screens/{Upload.tsx,BillView.tsx}`, `src/components/{SummaryCards,ChargesTable,TaxesTable,Readings,Warnings,ErrorBanner}.tsx`
- Create: `source/apps/web/server/llmProxy.ts` (shared handler) and `vite.config.ts` (mounts the handler as dev middleware at `/api/llm`)
- Test: `source/apps/web/test/*.test.tsx` (Vitest + Testing Library + jsdom), `source/apps/web/test/llmProxy.test.ts`

**Interfaces:**
- Consumes: `extractBill`, `Provider` types, the error classes.
- Produces:
  - `handleLlmRequest(req: { body: LlmRequestWire; ip: string }, env): Promise<{ status: number; body: unknown }>`, used by both the Vite middleware and Vercel (Task 16). It builds the provider chain server-side from env.
  - `browserProvider: Provider`, which POSTs to `/api/llm`.
  - `browserPrep: ImagePrep`, which uses `createImageBitmap` + canvas → JPEG ≤ 2000 px.

- [ ] **Step 1:** Write tests:
  - `handleLlmRequest` with no key in env → `{ status: 500, body: { error: 'MissingApiKey' } }`.
  - A body over 6 MB → 413.
  - `Upload` with a `.txt` file shows "This file isn't an image. Upload a PNG or JPG photo of your bill."
  - A HEIC file that `createImageBitmap` can't decode shows "We couldn't read this image…".
  - `BillView` renders a KE_0008 fixture with `Rs 3,430` payable, a charges table with 6 rows and a taxes table with 3 rows.
  - The `RateLimited` error shows a retry countdown.
- [ ] **Step 2:** Run `npm -w apps/web test`. Expected: FAIL.
- [ ] **Step 3:** Implement:
  - Upload uses `<input type="file" accept="image/*" capture="environment">`, drag-and-drop, and sample-bill buttons that load from `public/samples/` (training bills only).
  - BillView shows the image (zoomable) beside the cards and tables.
- [ ] **Step 4:** Run the tests. Expected: PASS. Then run `npm -w apps/web run dev`, upload KESC_0008 in the browser pane, and screenshot to confirm.
- [ ] **Step 5:** Commit with message `feat(web): upload and bill view with local llm proxy`.

### Task 15: Web app (ask, batch, chart and explanations)

**Files:**
- Create: `src/screens/{Ask.tsx,Batch.tsx}`, `src/components/{HistoryChart,LineItemExplain}.tsx`
- Create: `source/packages/core/src/explain/lineItems.ts` + `prompts/explain.v1.md`
- Test: `source/apps/web/test/{ask,batch}.test.tsx`, `source/packages/core/test/explain.test.ts`

**Interfaces:**
- Consumes: `answerFreeform`, `routeQuestion`, `answerStandard`, `computeFacts`, `writeLevel1` / `writeLevel2` (string variants: add `level1Csv(rows): string` and `level2Csv(rows): string` to core csv in this task).
- Produces: `explainLineItems(b, lang: 'en'|'ur', deps): Promise<Record<string, string>>`. One call, keyed by charge or tax label.

- [ ] **Step 1:** Write tests:
  - Ask shows the 12 standard questions as chips. Clicking one sends it and renders the answer.
  - Batch: given a picked folder of 2 images and the templates, it shows progress and offers 2 downloads whose content equals `level1Csv` / `level2Csv`.
  - HistoryChart renders 13 bars for KE_0008.
  - `explainLineItems` makes 1 call and has a key per charge.
- [ ] **Step 2:** Run the tests. Expected: FAIL.
- [ ] **Step 3:** Implement:
  - Batch uses `<input webkitdirectory>` plus template file inputs, and runs the same core functions as `generate`.
  - Urdu toggle for explanations.
- [ ] **Step 4:** Run the tests. Expected: PASS. Then demo the flow in the browser pane at 375 px and at desktop width.
- [ ] **Step 5:** Commit with message `feat(web): ask, batch, history chart, line-item explanations`.

### Task 16: Production proxy, PWA and deploy

**Files:**
- Create: `source/apps/web/api/llm.ts` (Vercel function wrapping `handleLlmRequest`), `source/apps/web/vercel.json`
- Modify: `vite.config.ts` (add `vite-plugin-pwa` with manifest name "Bill Decoder", icons and offline shell)
- Test: `source/apps/web/test/llmProxy.test.ts` (add rate-limit test)

- [ ] **Step 1:** Write a test: the 31st request from the same IP within 10 minutes returns 429 (limit: 30 per 10 min per IP, kept in an in-memory map).
- [ ] **Step 2:** Run the test. Expected: FAIL. Implement it, then run again. Expected: PASS.
- [ ] **Step 3:** Ask the user to create a separate demo key and the Vercel project. They set the env vars in Vercel themselves. Deploy with `vercel --prod` only after the user says go.
- [ ] **Step 4:** Check the deployed URL in the browser pane: upload, view, ask, and Lighthouse installability.
- [ ] **Step 5:** Commit with message `feat(web): vercel proxy, rate limit, pwa`.

### Task 17: Compare two bills (stretch)

**Files:**
- Create: `src/screens/Compare.tsx`, `source/packages/core/src/compare/diff.ts`
- Test: `source/packages/core/test/compare.test.ts`

**Interfaces:**
- Produces: `diffBills(a: Level1, b: Level1): { field: string; a: unknown; b: unknown; delta: number|null }[]`, plus a charges and taxes diff by type.

- [ ] **Step 1:** Write a test: KE_0008 vs a copy with units 200 gives a `units_consumed` delta of 49, and a charges diff covers every type.
- [ ] **Step 2:** Run the test. Expected: FAIL. Implement, then run again. Expected: PASS.
- [ ] **Step 3:** Build the side-by-side UI (stacked on mobile), then commit with message `feat: compare two bills`.

### Task 18: Hooks, reviewer agent, layout skill and CI

**Files:**
- Create: `.claude/settings.json`: PostToolUse hook on `Edit|Write` that runs `cd source && npx tsc --noEmit -p <workspace of edited file>` (script `scripts/hooks/typecheck-edited.sh`).
- Create: `.claude/agents/spec-reviewer.md` (reviews diffs against `CLAUDE.md` rules: as-printed extraction, nulls, no identifiers, arithmetic only in `facts/`, prompt versioning).
- Create: `.claude/skills/add-bill-layout/SKILL.md`
- Modify: `source/package.json` (simple-git-hooks pre-commit runs `npm run typecheck && npm test`, plus `check-submission` when `output/` is staged)
- Create: `.github/workflows/ci.yml` (Node 22: `npm ci`, typecheck, test, `npm run eval -- --replay` (cache only, no network), `check-submission`)
- Modify: `apps/cli/src/commands/eval.ts` to add `--replay`, which fails if any cache entry is missing. Commit `.cache/llm` entries for the training bills into `source/eval/cache/`.

- [ ] **Step 1:** Write a test: `eval --replay` with an empty cache exits non-zero with `cache miss`.
- [ ] **Step 2:** Run the test. Expected: FAIL. Implement, then run again. Expected: PASS.
- [ ] **Step 3:** Hook check: introduce a type error via Edit and confirm the hook output reports it. Then revert.
- [ ] **Step 4:** Push the branch (with the user's OK). Expected: CI passes.
- [ ] **Step 5:** Commit with message `chore(workflow): hooks, reviewer agent, layout skill, ci`.

### Task 19: `export-trajectory` skill

**Files:**
- Create: `.claude/skills/export-trajectory/SKILL.md` (generic), `scripts/export-trajectory.ts`
- Create: `docs/trajectory/` (index + scrubbed sessions)
- Test: `scripts/test/export-trajectory.test.ts`

**Interfaces:**
- Produces: `npx tsx scripts/export-trajectory.ts --project <~/.claude/projects/...dir> --out docs/trajectory`. It writes `NNN-<date>-<title>.md` per session (user prompts, assistant text, tool calls summarised as one line each) and `INDEX.md` listing sessions with a one-line outcome each.

- [ ] **Step 1:** Write tests: a fixture JSONL with an `sk-`/`AIza` key and a CNIC-like number exports with both replaced by `[redacted]`. Tool results longer than 500 characters are truncated. INDEX lists 1 session.
- [ ] **Step 2:** Run the tests. Expected: FAIL. Implement, then run again. Expected: PASS.
- [ ] **Step 3:** Run it on this project's sessions. Also copy all `prompts/*.md` into `docs/trajectory/api-prompts/`, plus a sample of `logs/llm` from the final generate run (scrubbed).
- [ ] **Step 4:** Commit with message `feat(workflow): export-trajectory skill and exported history`.

### Task 20: README, `.env.example` and final submission

**Files:**
- Create: `source/README.md`, `source/.env.example` (design §5.8, with the models confirmed in Task 5)
- Create: `demo/README.md` (shot list for the user's recording)

- [ ] **Step 1:** Write the README sections:
  - **Setup:** Node 22.x, `npm ci`, copy `.env.example`.
  - **Run:** `npm -w apps/web run dev`; `npm run generate -- …`; `npm run eval`; `npm run check-submission`.
  - **AI usage:**
    - The models and providers exactly as in the config.
    - Coding tools: Claude Code (Opus) with the superpowers plugin.
    - OCR: none.
    - Prohibited services: none.
  - **Workflow:** the three layers, with links to the skills.
  - **Design decisions.**
  - **Limitations.**
  - **Public URL.**
- [ ] **Step 2:** Regenerate the CSVs with the final prompt versions. Run `npm run check-submission`. Expected: `ok`, with no warnings about README/config model mismatches.
- [ ] **Step 3:** Run Task 19's export again so the trajectory is final.
- [ ] **Step 4:** Commit with message `docs: readme, env example, final outputs`. Ask the user before pushing or making the repo public.
