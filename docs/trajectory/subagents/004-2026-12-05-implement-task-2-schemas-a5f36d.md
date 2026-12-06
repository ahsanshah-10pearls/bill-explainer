# Subagent 004: Implement Task 2: schemas

Date: 2026-12-05

## User

You are implementing Task 2: Schemas and Level 1 projection.

## Task Description
Read this first — it is your requirements, with the exact values to use verbatim: ~/dev/10pearls/challenges/bill-explainer/.superpowers/sdd/2026-12-05-bill-decoder/task-2-brief.md

## Context
TypeScript project (Utility Bill Decoder). Task 1 created the npm workspace in `source/` (ESM, TypeScript 7.0.2, Vitest 5.1.2 with test.projects in source/vitest.config.ts), package `@bill/core` at `source/packages/core` exporting VERSION from src/index.ts. Read ~/dev/10pearls/challenges/bill-explainer/CLAUDE.md for project rules (core must stay browser-safe: no Node-only imports). Add zod as an exact-pinned dependency of @bill/core (current stable). Re-export the schema module from src/index.ts.

Level 1 key order (Global Constraint): provider, tariff, sanctioned_load_kw, bill_month, reading_date, issue_date, due_date, previous_reading, current_reading, units_consumed, charges, total_charges, taxes, total_taxes, current_bill, arrears, payable_within_due_date, payable_after_due_date. provider ∈ KE|LESCO|IESCO (nullable only in nullLevel1's input). Charge types: energy|fixed|fpa|quarterly_adjustment|surcharge|meter_rent|subsidy|other. Tax types: gst|electricity_duty|income_tax|municipal_tax|other_tax. charges/taxes entries are {type, amount:number}.

Rulings: `provider` in Level1Schema is `z.enum(['KE','LESCO','IESCO'])` non-null for real bills; nullLevel1(null) must still pass a schema — make Level1Schema.provider nullable (a fully unreadable bill has unknown provider), and the test "rejects provider 'KESC'" still holds. `tariff` is string|null. Later tasks rely on the exact exported names in the brief's Interfaces block.

## Your Job
Implement exactly what the brief specifies, TDD (RED then GREEN), run `cd source && npm test && npm run typecheck`, commit (message from brief, ending with a blank line then `Co-Authored-By: Claude Opus 5.5 <[redacted]>`), self-review, report. Work in ~/dev/10pearls/challenges/bill-explainer on branch feat/bill-decoder; don't switch branches or push. Don't stage docs/research/ (not yours).

Ask (NEEDS_CONTEXT) if something's unclear. Never dispatch subagents or reviewers yourself.

## Report
Write full report to ~/dev/10pearls/challenges/bill-explainer/.superpowers/sdd/2026-12-05-bill-decoder/task-2-report.md (implemented, tests+results, TDD evidence RED/GREEN with commands and output, files changed, self-review, concerns). Reply ONLY (<15 lines): Status, commits, one-line test summary, concerns, report path.

- tool `Read`: ~/dev/10pearls/challenges/bill-explainer/.superpowers/sdd/2026-12-05-bill-decoder/task-2-brief.md
  - result: 1 ### Task 2: Schemas and Level 1 projection 2 3 **Files:** 4 - Create: `source/packages/core/src/schema/{level1.ts,extended.ts,index.ts}` 5 - Test: `source/packages/core/test/schema.test.ts` 6 7 **Interfaces:** 8 - Produces: 9 - `Level1Schema` (zod), `type Level1`. 10 - `ExtendedBillSchema`, `type ExtendedBill = Level1 & { history: HistoryRow[]; extras: Extras }`. 11 - `HistoryRow = { month: string /*YYYY-MM*/; units: number|null; bill_amount: number|null; payment_amount: number|null; payment_d… [truncated 1286 chars]
- tool `Read`: ~/dev/10pearls/challenges/bill-explainer/CLAUDE.md
  - result: 1 # Utility Bill Decoder: project rules 2 3 Repo root = submission root. All code lives in `source/`. `README.md` and `.env.example` go in `source/`. 4 5 ## Layout (`source/`, npm workspaces: `packages/*`, `apps/*`) 6 7 ``` 8 source/ 9 ├── packages/core/ pure TS, runs in both browser and Node (@bill/core) 10 │ ├── schema/ zod schemas: Level1, ExtendedBill (Level1 + history + extras) 11 │ ├── prompts/ versioned prompt files, e.g. extract.v1.md, answer.v1.md 12 │ ├── llm/ provider adapter + transp… [truncated 3641 chars]
- tool `Bash`: cd ~/dev/10pearls/challenges/bill-explainer/source && cat package.json packages/core/package.json packages/core/src/inde… [truncated 80 chars]
  - result: { "name": "bill-decoder", "private": true, "version": "0.1.0", "type": "module", "workspaces": ["packages/*", "apps/*"], "engines": { "node": ">=22" }, "scripts": { "test": "vitest run", "typecheck": "npm run typecheck --workspaces --if-present", "generate": "echo 'generate: not implemented yet' && exit 1", "eval": "echo 'eval: not implemented yet' && exit 1", "check-submission": "echo 'check-submission: not implemented yet' && exit 1" }, "devDependencies": { "typescript": "7.0.2", "vitest": "5.… [truncated 439 chars]
- tool `Bash`: cd ~/dev/10pearls/challenges/bill-explainer/source && npm install -w @bill/core --save-exact zod@4.6.7 2>&1 | tail -3; c… [truncated 2387 chars]
  - result: run `npm fund` for details found 0 vulnerabilities "dependencies": { "zod": "4.6.7" } } { "extends": "../../tsconfig.base.json", "include": ["src", "test"] } ❯ src/index.ts:2:1 1| export const VERSION = '0.1.0'; 2| export * from './schema/index.js'; | ^ 3| ❯ test/schema.test.ts:2:1 ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[1/1]⎯ Test Files 1 failed (1) Tests no tests Start at 22:57:51 Duration 135ms (worker 98%, environment 2%)
## Assistant

RED confirmed (module missing). Implement.

- tool `Bash`: cd ~/dev/10pearls/challenges/bill-explainer/source/packages/core/src/schema cat > level1.ts <<'EOF' import { z } from 'z… [truncated 3771 chars]
  - result: > bill-decoder@0.1.0 test > vitest run RUN v5.1.2 ~/dev/10pearls/challenges/bill-explainer/source Test Files 2 passed (2) Tests 4 passed (4) Start at 22:58:01 Duration 150ms (import 57%, transform 33%, tests 6%, worker 4%) > bill-decoder@0.1.0 typecheck > npm run typecheck --workspaces --if-present > @bill/core@0.1.0 typecheck > tsc -p tsconfig.json
- tool `Bash`: git add source && git status --short && git commit -q -m "feat(core): bill schemas and level1 projection Co-Authored-By:… [truncated 878 chars]
  - result: M source/package-lock.json M source/packages/core/package.json M source/packages/core/src/index.ts A source/packages/core/src/schema/extended.ts A source/packages/core/src/schema/index.ts A source/packages/core/src/schema/level1.ts A source/packages/core/test/schema.test.ts ?? docs/research/ 8f9cf24 feat(core): bill schemas and level1 projection
- tool `SubagentHandback`: 
  - result: {"success":true,"message":"Report delivered to your caller."}
