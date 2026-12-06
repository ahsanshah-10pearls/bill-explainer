# Subagent 046: Review Task 17 (spec + quality)

Date: 2026-12-06

## User

Review one task: spec compliance then quality. Task-scoped gate.
Brief: ~/dev/10pearls/challenges/bill-explainer/.superpowers/sdd/2026-12-05-bill-decoder/task-17-brief.md
Rulings: diffBills(a,b) in packages/core/src/compare/diff.ts exported from core; numeric Level 1 fields → {field,a,b,delta=b−a rounded 2dp or null if either null}; non-numeric fields delta null. diffByType for charges and taxes: sum per type each side, union of types, missing side = null and delta null. Compare screen from BillView ("Compare with another bill"): current bill A, user uploads/picks B; both images; table with deltas, red increases / green decreases for amounts and units; stacked on mobile, side-by-side desktop; no LLM calls other than extracting B. Core browser-safe; exact pins.
Implementer report: ~/dev/10pearls/challenges/bill-explainer/.superpowers/sdd/2026-12-05-bill-decoder/task-17-report.md
Diff (base bc95c86, head 88017fa): ~/dev/10pearls/challenges/bill-explainer/.superpowers/sdd/2026-12-05-bill-decoder/review-bc95c86..88017fa.diff
Read once; read-only; no API calls; no subagents. Note the implementer admits no separate RED run. Check: KE0008 vs copy with units 200 → units_consumed delta 49 test; floating point (e.g. 0.1+0.2) rounding in delta; credit (negative) amounts colour semantics (a larger credit is a decrease in what's owed — red/green correct?).
Output: ### Spec Compliance / ### Strengths / ### Issues (Critical/Important/Minor with file:line) / ### Assessment — Task quality: Approved | Needs fixes.

- tool `Read`: ~/dev/10pearls/challenges/bill-explainer/.superpowers/sdd/2026-12-05-bill-decoder/task-17-b… [truncated 7 chars]
  - result: 1 ### Task 17: Compare two bills (stretch) 2 3 **Files:** 4 - Create: `src/screens/Compare.tsx`, `source/packages/core/src/compare/diff.ts` 5 - Test: `source/packages/core/test/compare.test.ts` 6 7 **Interfaces:** 8 - Produces: `diffBills(a: Level1, b: Level1): { field: string; a: unknown; b: unknown; delta: number|null }[]`, plus a charges and taxes diff by type. 9 10 - [ ] **Step 1:** Write a test: KE_0008 vs a copy with units 200 gives a `units_consumed` delta of 49, and a charges diff covers… [truncated 232 chars]
- tool `Read`: ~/dev/10pearls/challenges/bill-explainer/.superpowers/sdd/2026-12-05-bill-decoder/task-17-r… [truncated 8 chars]
  - result: 1 # Task 17 report: Compare two bills 2 - core: packages/core/src/compare/diff.ts (diffBills, diffByType, diffTaxes alias), exported from core index. Test packages/core/test/compare.test.ts (units delta 49, union-of-types, null-for-missing, 2dp rounding). 3 - web: src/screens/Compare.tsx (A image + B upload/samples, tables for fields/charges/taxes, red/green via classify, stacked on mobile, md:grid-cols-2), entry link in BillView. Test apps/web/test/compare.test.tsx. 4 - Only bill B is extracted… [truncated 210 chars]
- tool `Read`: ~/dev/10pearls/challenges/bill-explainer/.superpowers/sdd/2026-12-05-bill-decoder/review-bc… [truncated 19 chars]
  - result: 1 # Review package: bc95c86..88017fa 2 3 ## Commits 4 88017fa feat: compare two bills 5 6 ## Files changed 7 source/apps/web/src/screens/BillView.tsx | 4 ++ 8 source/apps/web/src/screens/Compare.tsx | 113 ++++++++++++++++++++++++++++++ 9 source/apps/web/test/compare.test.tsx | 37 ++++++++++ 10 source/packages/core/src/compare/diff.ts | 33 +++++++++ 11 source/packages/core/src/index.ts | 1 + 12 source/packages/core/test/compare.test.ts | 43 ++++++++++++ 13 6 files changed, 231 insertions(+) 14 15… [truncated 15485 chars]
- tool `SubagentHandback`: 
  - result: {"success":true,"message":"Report delivered to your caller."}
