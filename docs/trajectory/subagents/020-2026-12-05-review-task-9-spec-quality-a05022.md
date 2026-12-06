# Subagent 020: Review Task 9 (spec + quality)

Date: 2026-12-05

## User

You are reviewing one task's implementation: first spec compliance, then quality. Task-scoped gate.

## What Was Requested
Task brief: ~/dev/10pearls/challenges/bill-explainer/.superpowers/sdd/2026-12-05-bill-decoder/task-9-brief.md
Binding controller rulings: baseline run NOT executed (GT not verified yet). GT files at source/eval/ground-truth/<bill_id>.json with top-level _verified stripped before scoring; images in repo data/train/bills/<id>.(png|jpg); eval runs every GT file present or --bills; warn on missing _verified. Root script "eval": "npm -w @bill/cli run eval --", paths resolved against INIT_CWD; defaults eval/ground-truth, ../data/train/bills, eval/runs, eval/HISTORY.md. --prompt extract.vN passed to extractBill; model in run filename = sanitized chain model. Scoring: numbers exact (-0 equals 0); strings trimmed; null only matches null; charges/taxes multisets of type:amount; Level1 score = ok/18. History by month: compare units, bill_amount, payment_amount only; truth rows missing in prediction all wrong; extra predicted months count one wrong each; history % = correct cells/total cells. Printed per-field accuracy across bills (worst first); run JSON includes per-bill per-field {field, ok, pred, truth} and warnings. HISTORY.md header row; runs/.gitkeep. Uses fileCache so re-runs with same prompt are free.

## Implementer's claims
~/dev/10pearls/challenges/bill-explainer/.superpowers/sdd/2026-12-05-bill-decoder/task-9-report.md

## Diff
Base 513328e, Head f1fd4f0. Diff file: ~/dev/10pearls/challenges/bill-explainer/.superpowers/sdd/2026-12-05-bill-decoder/review-513328e..f1fd4f0.diff
Read once. One focused check per named risk. Read-only. No API calls; don't run npm run eval. Don't re-run the suite unless a specific doubt needs one focused test. Don't dispatch subagents. Named risks: float comparison of amounts like 2860.62 (exact === after JSON parse is fine; check no rounding); history scoring denominators correct when prediction has duplicate months; division by zero when a bill has empty history; error bills scored consistently.

## Output
Begin directly: ### Spec Compliance (✅/❌ file:line; ⚠️) / ### Strengths / ### Issues (Critical/Important/Minor with file:line, what, why, fix) / ### Assessment — Task quality: Approved | Needs fixes, 1-2 sentences.

- tool `Read`: ~/dev/10pearls/challenges/bill-explainer/.superpowers/sdd/2026-12-05-bill-decoder/review-51… [truncated 19 chars]
  - result: 1 # Review package: 513328e..HEAD 2 3 ## Commits 4 f1fd4f0 feat(eval): scoring and eval command 5 6 ## Files changed 7 source/apps/cli/package.json | 3 +- 8 source/apps/cli/src/commands/eval.ts | 149 ++++++++++++++++++++++++++++++++ 9 source/apps/cli/src/index.ts | 38 +++++++- 10 source/apps/cli/test/eval.test.ts | 45 ++++++++++ 11 source/eval/HISTORY.md | 2 + 12 source/eval/runs/.gitkeep | 0 13 source/package.json | 2 +- 14 source/packages/core/src/eval/index.ts | 1 + 15 source/packages/core/sr… [truncated 22134 chars]
- tool `Read`: ~/dev/10pearls/challenges/bill-explainer/.superpowers/sdd/2026-12-05-bill-decoder/task-9-br… [truncated 6 chars]
  - result: 1 ### Task 9: Eval scoring and `npm run eval` 2 3 **Files:** 4 - Create: `source/packages/core/src/eval/score.ts`, `source/apps/cli/src/commands/eval.ts` 5 - Create: `source/eval/HISTORY.md`. Runs go to `source/eval/runs/` (committed). 6 - Test: `source/packages/core/test/score.test.ts` 7 8 **Interfaces:** 9 - Produces: 10 - `scoreLevel1(pred: Level1, truth: Level1): { field: string; ok: boolean; pred: unknown; truth: unknown }[]` 11 - `scoreHistory(pred: HistoryRow[], truth: HistoryRow[])` (sam… [truncated 969 chars]
## Assistant

### Spec Compliance
- ✅ `score.ts:394-401`: `scoreLevel1` returns one result per `Level1Schema` key (18). Each result carries `{field, ok, pred, truth}`. Numbers use exact `===`, with -0 equal to 0 (`:379`). Strings are trimmed (`:380`). Null matches only null (`:376-378`).
- ✅ `score.ts:384-392`: `charges` and `taxes` are compared as sorted multisets of `type:amount`. Order is ignored and duplicates count.
- ✅ `score.ts:404-418`: `scoreHistory` matches rows by month. It scores only units, bill_amount and payment_amount. Missing truth rows score all three cells wrong (`:408-413`). Each extra predicted month adds one wrong entry (`:414-416`).
- ✅ `eval.ts:118-121`: it warns when `_verified` is missing, then strips it before parsing.
- ✅ `eval.ts:109-113`: it runs every GT file present, or only `--bills`.
- ✅ `eval.ts:96-101`: images are looked up as `<id>.(png|jpg|jpeg|webp)`.
- ✅ `eval.ts:128`: `--prompt` is passed to `extractBill` as `promptVersion`.
- ✅ `eval.ts:167,196-197`: the model in the run filename is the sanitized chain model.
- ✅ `eval.ts:179-193`: it prints a per-bill table, then per-field accuracy worst first.
- ✅ `eval.ts:195-200`: the run JSON includes per-bill fields and warnings. A HISTORY row is appended with the expected columns.
- ✅ `index.ts:242-256`: paths resolve against `INIT_CWD`, with the specified defaults. `fileCache('.cache/llm')` is wired in, so re-runs are free.
- ✅ Root `eval` script, the `HISTORY.md` header row and `runs/.gitkeep` are all present.
- ⚠️ Step 4 (baseline run) is skipped, as the controller ruled. I did not execute the tests.

### Named risks
- **Float amounts such as 2860.62:** fine. Comparison is `===` with no rounding (`score.ts:379`). The multiset key uses the template string of the number, which is deterministic and exact. The only normalization is -0 to 0.
- **Duplicate predicted months:** the denominator is correct for truth rows. It is always 3 × truth rows, plus one per predicted row whose month is not in truth. A duplicated predicted month that is in truth collapses via the `Map` (last row wins). It adds no penalty and does not inflate the denominator. A duplicated predicted month that is not in truth adds one wrong entry per duplicate, all with the same field name. Both are consistent with the "one wrong each" ruling.
- **Empty history:** `pct()` guards `d===0` (`eval.ts:94`). Empty truth with empty prediction contributes 0 cells and cannot divide by zero. Per-field `total` is always at least 1 in the sort. The edge: if every bill has empty history, `historyPct` is 0, not n/a or 100.
- **Error bills:** consistent. All 18 Level 1 fields are marked wrong, built from `toLevel1(truth)` (`eval.ts:142`). History is `scoreHistory([], truth.history)`, so every truth cell is wrong. Both feed the aggregates identically (`:156-165`). The error text is shown in the table.

### Strengths
- The scorer is pure and small, and has direct tests for each ruling.
- The end-to-end test uses a fake provider and checks the run file, the HISTORY row and the percentages.
- The history percentage is computed over cells, not rows.
- The `|` and whitespace escaping in HISTORY cells is a good touch.

### Issues
**Critical:** none.

**Important**
- `eval.ts:137-148`: the catch swallows every error, including systemic ones such as a missing API key, an auth failure or a network outage. The run then scores 0% and still appends a row to `HISTORY.md` and writes a run file. A failed config run would pollute the history that is meant to track prompt quality. Fix: abort without writing when every bill errored, or tag the HISTORY row (for example, a note such as "N errored"). At minimum, print an error count in the summary line.

**Minor**
- `score.ts:376-378`: `undefined` is treated as null on both sides. For history, a predicted row with an `undefined` cell matches a null truth. This is harmless after schema parsing.
- `score.ts:405`: duplicate predicted months for a truth month silently keep the last row. This is not flagged anywhere.
- `eval.ts:122-123`: a missing image or an invalid GT file throws outside the try block. This aborts the whole run before anything is written. That is acceptable, but it is inconsistent with the error-bill handling.
- `eval.ts:116,170`: if every bill errors, `prompt` becomes `'default'`. The HISTORY and filename prompt is then not the real prompt version.
- `eval.ts:142`: error bills store `pred: undefined`, which `JSON.stringify` drops from the run file.
- `score.ts:380`: strings are compared case-sensitively. That matches the ruling.

### Assessment
Task quality: Approved. The scoring semantics match every ruling, and all four named risks hold up. I'd consider the HISTORY pollution on systemic failure (Important) before the baseline run, but it does not block this task.

- tool `SubagentHandback`: 
  - result: {"success":true,"message":"Report delivered to your caller."}
