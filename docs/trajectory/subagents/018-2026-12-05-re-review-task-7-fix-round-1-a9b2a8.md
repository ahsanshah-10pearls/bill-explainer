# Subagent 018: Re-review Task 7 fix round 1

Date: 2026-12-05

## User

You are re-reviewing one task's fix round. Verdict each finding and inspect the fix diff — nothing else.

## The Task
Brief: ~/dev/10pearls/challenges/bill-explainer/.superpowers/sdd/2026-12-05-bill-decoder/task-7-brief.md

## Findings Under Verification
1. Re-read could wipe good values and suppress the warning (skipped check counts as pass). Required: reject patch if any patched field goes non-null→null or non-empty list→empty, i.e. every check that ran on the original must still run and pass on merged; test for re-read returning {charges: [], total_charges: null}.
2. Charges sum check misfires on LESCO/IESCO (partial charges list vs Net subtotal). Required: run charges sum check only for provider === 'KE'; test.
3. Re-read prompt included computed sums, inviting the model to copy them as total. Required: re-read ask names the disagreeing fields without computed values and says re-read exactly as printed.
4. Auto-filled missing keys never surfaced. Required: toBill returns filled keys; warning `missing keys filled: …`; >5 missing Level-1 keys → invalid → repair retry.
6. (ruling) Missing history-row keys filled with null, no repair retry.
7. (ruling) Subsidy amounts forced to -Math.abs(amount); test.

## The Fix
Implementer report (fix section at end): ~/dev/10pearls/challenges/bill-explainer/.superpowers/sdd/2026-12-05-bill-decoder/task-7-report.md
Fix base 445fa2b, head 513328e. Diff file: ~/dev/10pearls/challenges/bill-explainer/.superpowers/sdd/2026-12-05-bill-decoder/review-445fa2b..513328e.diff
Read once. Read-only. No API calls. Don't dispatch subagents. Scope: findings + fix diff only; anything else under Out-of-Scope Observations.

## Output
For each finding: ADDRESSED / NOT ADDRESSED with file:line evidence. Then New issues in fix diff (Critical/Important/Minor with file:line), Out-of-Scope Observations, final line: Verdict: All addressed | Open findings remain.

- tool `Bash`: cd ~/dev/10pearls/challenges/bill-explainer/.superpowers/sdd/2026-12-05-bill-decoder; cat review-445fa2b..513328e.diff; … [truncated 25 chars]
  - result: # Review package: 445fa2b..HEAD ## Commits 513328e fix(core): safer re-read, KE-only charge sum check, surface filled keys ## Files changed source/packages/core/src/extract/consistency.ts | 12 ++- source/packages/core/src/extract/extract.ts | 104 +++++++++++++++++------- source/packages/core/src/normalize/bill.ts | 8 +- source/packages/core/test/extract.test.ts | 83 +++++++++++++++++++ source/packages/core/test/normalize.test.ts | 5 ++ 5 files changed, 180 insertions(+), 32 deletions(-) ## Diff … [truncated 25435 chars]
## Assistant

**Verdicts**

1. **ADDRESSED.**
   - `extract.ts` reread (diff lines ~158-170, the loop over `fields`) rejects the patch when a patched field goes non-null to null, or a non-empty list to an empty list.
   - It also requires every check in `checksRun(bill)` to still run on the merged bill, via the new `checksRun` in `consistency.ts`. Only then does it call `checkConsistency`.
   - The test "rejects a re-read that empties charges and nulls total_charges" in `extract.test.ts` returns `{charges: [], total_charges: null}`. It asserts the original bill is kept and the `total_charges` warning is still present.
   - A second test covers a nulled reading.

2. **ADDRESSED.**
   - `consistency.ts` gates the charges sum check on `b.provider === 'KE'`, and `checksRun` uses the same gate.
   - Tests: "runs the charges sum check only for KE" (LESCO and IESCO return no issue, KE returns one) and the LESCO billId test (one LLM call, no warnings).

3. **ADDRESSED.**
   - The `ask` in `reread` now lists `fieldsFor(i).join(', ')` per issue instead of `i.message`, so no computed sums reach the model.
   - It says "Copy each value exactly as printed; do not calculate or correct anything."
   - The test asserts the ask contains neither `2860.62` nor `2800`, matches `/exactly as printed/i`, and contains `total_charges`.

4. **ADDRESSED.**
   - `fillDefaults` returns `{out, filled, missingLevel1}`, and `toBill` returns `filled`.
   - `extractBill` emits `missing keys filled: …`. It is kept on both the fixed path and the unfixed-warnings path.
   - `toBill` returns an error when `missingLevel1 > MAX_MISSING_LEVEL1` (5), so the repair retry runs.
   - Tests: the exact warning `missing keys filled: tariff, arrears, extras.notes`; `{}` followed by a valid bill makes two calls, and the retry ask mentions "missing"; `{}` twice throws `SchemaInvalidError`.

6. **ADDRESSED.**
   - `fillDefaults` fills the `HISTORY_KEYS` missing in each history row with null, with no warning and no retry.
   - The test asserts one LLM call and a fully null-filled row.

7. **ADDRESSED.**
   - `normalize/bill.ts` forces `-Math.abs(amount)` for `type === 'subsidy'` charges when the amount is a number.
   - Tests: `normalize.test.ts` (500 becomes -500, -20 stays -20, fpa is untouched) and `extract.test.ts` (500 becomes -500 with no warnings).

**New issues in the fix diff**

- Critical: none.
- Important: none.
- Minor:
  - `extract.ts` `fillDefaults` / `toBill`: `provider` is a Level 1 key. When `billId` is supplied, `toBill` overwrites `provider` after `fillDefaults` has already run. A model that omits `provider` therefore produces a spurious "provider" entry in the filled warning, and it counts toward the more-than-5-missing threshold. The effect is cosmetic or only slightly stricter. The fix would be to skip `provider` when `billId` is present.
  - `extract.ts` reread: the `checksRun` condition largely duplicates the null/empty guard, because inputs can only disappear that way. It is harmless defense-in-depth.
  - Subsidy sign forcing happens in `normalizeRawBill`, which also runs on the reread merge path via `toBill`. That is consistent, and I found no problem with it.

**Out-of-Scope Observations**

None beyond the above. I did not rerun the tests; the implementer reports 120 passing.

Verdict: All addressed

- tool `SubagentHandback`: 
  - result: {"success":true,"message":"Report delivered to your caller."}
