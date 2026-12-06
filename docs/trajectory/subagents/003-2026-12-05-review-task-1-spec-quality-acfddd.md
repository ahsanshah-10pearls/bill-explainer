# Subagent 003: Review Task 1 (spec + quality)

Date: 2026-12-05

## User

You are reviewing one task's implementation: first whether it matches its requirements, then whether it is well-built. This is a task-scoped gate, not a merge review.

## What Was Requested
Read the task brief: ~/dev/10pearls/challenges/bill-explainer/.superpowers/sdd/2026-12-05-bill-decoder/task-1-brief.md

Controller rulings that also bind this task: .gitignore existed already (append, add .superpowers/); if vitest.workspace.ts is deprecated use test.projects in source/vitest.config.ts; @bill/core must have no Node-only imports, and CLAUDE.md must state this; prompts convention (.md source → generated bundle.generated.ts) mentioned in CLAUDE.md; root scripts generate/eval/check-submission may be placeholders, test and typecheck must work; dependencies pinned exactly (no ^/~), package-lock committed.

Global constraints from the plan (CLAUDE.md must carry these as rules):
- Level 1 keys in order: provider, tariff, sanctioned_load_kw, bill_month, reading_date, issue_date, due_date, previous_reading, current_reading, units_consumed, charges, total_charges, taxes, total_taxes, current_bill, arrears, payable_within_due_date, payable_after_due_date; every key present, null when unavailable.
- provider ∈ KE|LESCO|IESCO; KESC→KE. Charge types energy|fixed|fpa|quarterly_adjustment|surcharge|meter_rent|subsidy|other. Tax types gst|electricity_duty|income_tax|municipal_tax|other_tax.
- Extract as printed; amounts numeric PKR; credits negative (38209CR → -38209); dates YYYY-MM-DD / YYYY-MM; null for unavailable, [] empty list; combined-only taxes → taxes [] + total_taxes; payable_after_due_date highest.
- No personal identifiers. CSV rules: UTF-8, CSV library, original columns/order, no empty cells, one-line JSON; output/level1.csv 10 rows, output/level2.csv 120 rows.
- Answers English, grounded, estimates labelled, ambiguity stated. Free LLM tiers only. Repo root = submission root; code in source/, README and .env.example in source/. All arithmetic in code (facts/), never prompts. Prompt versioning: never edit *.vN.md, add vN+1.

## What the Implementer Claims
Read: ~/dev/10pearls/challenges/bill-explainer/.superpowers/sdd/2026-12-05-bill-decoder/task-1-report.md

## Diff Under Review
Base 4b9d76d, Head 93d84e2. Diff file: ~/dev/10pearls/challenges/bill-explainer/.superpowers/sdd/2026-12-05-bill-decoder/review-4b9d76d..93d84e2.diff
Read it once (it includes package-lock.json; skim that). Don't crawl the codebase except one focused check per named risk. Read-only: do not mutate the working tree, index, HEAD or branches. Don't re-run the test suite unless a specific doubt requires one focused run.

## You Do Not Dispatch Subagents.

## Do Not Trust the Report — verify against the diff.

## Output
Begin directly with:
### Spec Compliance (✅ / ❌ with file:line; ⚠️ Cannot verify from diff)
### Strengths
### Issues (Critical / Important / Minor, each with file:line, what, why, fix)
### Assessment — Task quality: Approved | Needs fixes; 1-2 sentence reasoning.
Calibrate: Important = can't be trusted until fixed. Coverage nits are Minor.

- tool `Read`: ~/dev/10pearls/challenges/bill-explainer/.superpowers/sdd/2026-12-05-bill-decoder/task-1-brief.md
  - result: 1 ### Task 1: Workspace scaffold and project rules 2 3 **Files:** 4 - Create: `source/package.json` (workspaces `packages/*`, `apps/*`), `source/tsconfig.base.json`, `source/vitest.workspace.ts` 5 - Create: `source/packages/core/{package.json,tsconfig.json,src/index.ts}` 6 - Create: `.gitignore` (`.env`, `node_modules`, `dist`, `.cache`, `logs`, `.DS_Store`), `CLAUDE.md` 7 - Test: `source/packages/core/test/smoke.test.ts` 8 9 **Interfaces:** 10 - Produces: package `@bill/core`. Root scripts `tes… [truncated 855 chars]
- tool `Read`: ~/dev/10pearls/challenges/bill-explainer/.superpowers/sdd/2026-12-05-bill-decoder/task-1-report.md
  - result: 1 # Task 1 report 2 Implemented workspace scaffold (source/package.json, tsconfig.base.json, vitest.config.ts with test.projects since vitest 5.1.2 uses projects; @bill/core with VERSION), .gitignore additions, CLAUDE.md. 3 Pins: typescript 7.0.2, vitest 5.1.2 (exact). 4 RED: `npm test` failed on `import '../src'` (module missing), "Test Files 1 failed". 5 GREEN: `npm test` -> 1 passed; `npm run typecheck` clean; eval/generate/check-submission echo and exit 1. 6 Notes: apps/ dir not created (an … [truncated 170 chars]
- tool `Bash`: cd ~/dev/10pearls/challenges/bill-explainer/.superpowers/sdd/2026-12-05-bill-decoder; wc -l review-*.diff; grep -n '^dif… [truncated 22 chars]
  - result: 1765 review-4b9d76d..93d84e2.diff 20:diff --git a/.gitignore b/.gitignore 32:diff --git a/CLAUDE.md b/CLAUDE.md 104:diff --git a/source/package-lock.json b/source/package-lock.json 1660:diff --git a/source/package.json b/source/package.json 1685:diff --git a/source/packages/core/package.json b/source/packages/core/package.json 1702:diff --git a/source/packages/core/src/index.ts b/source/packages/core/src/index.ts 1709:diff --git a/source/packages/core/test/smoke.test.ts b/source/packages/core/te… [truncated 246 chars]
- tool `Bash`: cd ~/dev/10pearls/challenges/bill-explainer/.superpowers/sdd/2026-12-05-bill-decoder; sed -n 1,103p review-*.diff; sed -… [truncated 146 chars]
  - result: # Review package: 4b9d76d..HEAD ## Commits 93d84e2 chore: workspace scaffold and project rules ## Files changed .gitignore | 6 + CLAUDE.md | 66 ++ source/package-lock.json | 1550 +++++++++++++++++++++++++++++++ source/package.json | 19 + source/packages/core/package.json | 11 + source/packages/core/src/index.ts | 1 + source/packages/core/test/smoke.test.ts | 8 + source/packages/core/tsconfig.json | 4 + source/tsconfig.base.json | 14 + source/vitest.config.ts | 7 + 10 files changed, 1686 insertio… [truncated 7562 chars]
## Assistant

### Spec Compliance
- ✅ Workspace files exist and `@bill/core` exports `VERSION = '0.1.0'`: `source/package.json`, `source/packages/core/package.json:2`, `source/packages/core/src/index.ts:1`, `source/packages/core/test/smoke.test.ts:5-7`.
- ✅ Workspaces are `packages/*` and `apps/*` (`source/package.json:6`). The root scripts `test`, `typecheck`, `generate`, `eval` and `check-submission` are all present (`:8-13`).
- ✅ `generate`, `eval` and `check-submission` are placeholders that exit 1, which the rulings allow. `typecheck` runs `tsc` in each workspace via `npm run typecheck --workspaces --if-present`.
- ✅ Vitest deprecation ruling: `source/vitest.config.ts:5` uses `test.projects`, with no `vitest.workspace.ts`.
- ✅ Dependencies are pinned exactly (`typescript 7.0.2`, `vitest 5.1.2`, `source/package.json:15-16`). The only `^` hits in the lock file are transitive dependencies' own ranges, not ours.
- ✅ `package-lock.json` is committed, and the core workspace link resolves to `packages/core`.
- ✅ `.gitignore` is appended, not replaced. It keeps `.DS_Store` and adds `.env`, `node_modules`, `dist`, `.cache`, `logs` and `.superpowers/`.
- ✅ `CLAUDE.md:30` says `@bill/core` has no Node-only imports and names `fs` and `path`.
- ✅ `CLAUDE.md:31-33` says arithmetic lives in `facts/`, and gives the prompts convention of `.md` source generating `bundle.generated.ts`. It also has the `*.vN.md` versioning rule.
- ✅ `CLAUDE.md:7-25` has the layout and `:27-33` has the commands.
- ✅ `CLAUDE.md:39-65` carries the global constraints. These match the brief in order, including the Level 1 key order, the provider and KESC mapping, the charge and tax types, and the credit sign rule. They also match on the date formats, the null and `[]` rules, combined-only taxes, and the highest `payable_after_due_date`. The no-identifiers, CSV rules, row counts, English/grounded answers, free tiers and the ban on prebuilt invoice extraction services are all present.
- ⚠️ Cannot verify from the diff: the RED and GREEN runs the report describes, and whether typescript 7.0.2 and vitest 5.1.2 behave as claimed. I did not re-run the suite.
- ⚠️ The report says `apps/` was not created, so the `apps/*` glob is untested. It works only if vitest tolerates a glob that matches nothing, which the report asserts but I did not check.

### Strengths
- Scope is tight: 10 files, with nothing speculative added.
- `CLAUDE.md` is faithful to the plan and adds useful rules of its own (ESM only, the image byte input type, the injected transport).
- The `tsconfig` is strict, with `noUncheckedIndexedAccess`.
- The implementer chose `test.projects` over the deprecated workspace file.

### Issues
**Critical:** none.

**Important:** none.

**Minor**
- `source/tsconfig.base.json:5` sets `lib: ["ES2022", "DOM"]` for everything, including `@bill/core`. DOM typings let browser globals type-check in core, and `@types/node` is not installed, so Node imports fail. That is consistent with the no-Node-only rule. The cost is that `typecheck` will not catch accidental browser-only API use. Fix: leave it, or narrow DOM per package later.
- `source/vitest.config.ts` and the other root-level TS files are not covered by any `typecheck`, because `typecheck` runs only in workspaces. This is low risk.
- The placeholder scripts exit 1. A CI that runs `npm run eval` before Task N would fail, but that is intended.
- `CLAUDE.md:7-25` lists `api/` and `eval/` under `source/`, plus a `demo/` folder in the submission root. I could not check these against design §3 and §5.1 from the diff.

### Assessment
**Task quality: Approved.** Every ruling and every deliverable in the brief is met in the diff, and the `CLAUDE.md` constraints match the plan. I found only minor nits, and no gaps in the pins or the lock file.

- tool `SubagentHandback`: 
  - result: {"success":true,"message":"Report delivered to your caller."}
