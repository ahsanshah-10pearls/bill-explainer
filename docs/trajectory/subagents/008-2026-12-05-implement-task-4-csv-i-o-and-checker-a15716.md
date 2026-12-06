# Subagent 008: Implement Task 4: CSV I/O and checker

Date: 2026-12-05

## User

You are implementing Task 4: CSV I/O and the submission checker.

## Task Description
Read this first — it is your requirements, with the exact values to use verbatim: ~/dev/10pearls/challenges/bill-explainer/.superpowers/sdd/2026-12-05-bill-decoder/task-4-brief.md

## Context
TypeScript project in `source/` (npm workspaces packages/* and apps/*, ESM, TypeScript 7.0.2, Vitest 5.1.2 with test.projects ['packages/*','apps/*'] in source/vitest.config.ts, zod 4.6.7). Read ~/dev/10pearls/challenges/bill-explainer/CLAUDE.md. @bill/core (source/packages/core) exports Level1Schema, type Level1, toLevel1, nullLevel1, normalizers. `source/apps/` does not exist yet — you create `source/apps/cli` as a workspace package `@bill/cli` (ESM, depends on @bill/core via workspace, run TS with `tsx` exact-pinned). Templates live at repo `data/test/csv/level1.csv` (header `bill_id,json`, 10 rows) and `level2.csv` (header `bill_id,question_id,question,answer`, 120 rows).

## Binding controller rulings (these OVERRIDE file locations in the brief)
- @bill/core must stay browser-safe. So core/csv exposes ONLY pure functions in `source/packages/core/src/csv/`:
  - `parseLevel1Template(text: string): { bill_id: string }[]`
  - `parseLevel2Template(text: string): { bill_id: string; question_id: string; question: string }[]`
  - `level1Csv(rows: { bill_id: string; json: Level1 }[]): string` (JSON.stringify one line, header `bill_id,json`)
  - `level2Csv(rows: { bill_id; question_id; question; answer: string }[]): string`
  Use csv-parse/sync and csv-stringify/sync (they're browser-compatible; exact-pin). Tests for these in `source/packages/core/test/csv.test.ts`.
- File I/O lives in the CLI: `source/apps/cli/src/io/csv.ts` with `readLevel1Template(path)`, `readLevel2Template(path)`, `writeLevel1(path, rows)`, `writeLevel2(path, rows)` (UTF-8) wrapping the core functions.
- `checkSubmission(root, templatesDir)` lives in `source/apps/cli/src/submission/check.ts`; its tests + fixtures in `source/apps/cli/test/check.test.ts` and `source/apps/cli/test/fixtures/submission/{good,bad-*}/`. Fixture dirs mimic a submission root (output/level1.csv, output/level2.csv, source/README.md, source/.env.example, optional source/.env). Fixtures can use a small 2-bill template set placed in the fixture tree (make check take templatesDir so tests use tiny templates; error text must still follow the brief's patterns, e.g. `level1.csv has 1 rows, expected 2` style with real counts).
- The bad-env fixture needs a file literally named `.env` inside a fixture dir — repo .gitignore ignores `.env`, so force-add that one fixture file (`git add -f`) and note it.
- Root script in source/package.json: `"check-submission": "npm -w @bill/cli run check-submission --"`; CLI entry `source/apps/cli/src/index.ts` with a `check-submission` command taking `--root` and `--templates`, printing errors/warnings, exit 1 on errors.
- Schema check: each json cell must JSON.parse and pass Level1Schema, and keys must be exactly the 18 in order.
- PII check scans answers and json cells.
- Also write `.claude/skills/check-submission/SKILL.md` (repo root .claude/) as the brief says.

## Your Job
TDD (RED then GREEN), run `cd source && npm install && npm test && npm run typecheck`, commit with the brief's message ending in a blank line then `Co-Authored-By: Claude Opus 5.5 <[redacted]>`. Work in ~/dev/10pearls/challenges/bill-explainer on branch feat/bill-decoder; don't switch branches or push; don't stage docs/research/ or source/.env. Never dispatch subagents/reviewers. Ask (NEEDS_CONTEXT) if unclear.

## Report
Full report to ~/dev/10pearls/challenges/bill-explainer/.superpowers/sdd/2026-12-05-bill-decoder/task-4-report.md (implemented, tests+results, TDD RED/GREEN evidence, files, self-review, concerns). Reply ONLY (<15 lines): Status, commits, one-line test summary, concerns, report path.

- tool `Read`: ~/dev/10pearls/challenges/bill-explainer/.superpowers/sdd/2026-12-05-bill-decoder/task-4-brief.md
  - result: 1 ### Task 4: CSV I/O and the submission checker 2 3 **Files:** 4 - Create: `source/packages/core/src/csv/{templates.ts,write.ts}`, `source/packages/core/src/submission/check.ts` 5 - Create: `source/apps/cli/{package.json,src/index.ts,src/commands/check-submission.ts}` 6 - Create: `.claude/skills/check-submission/SKILL.md` 7 - Test: `source/packages/core/test/csv.test.ts`, `source/packages/core/test/check.test.ts`, fixtures in `source/packages/core/test/fixtures/submission/{good,bad-*}/` 8 9 **I… [truncated 2088 chars]
- tool `Read`: ~/dev/10pearls/challenges/bill-explainer/CLAUDE.md
  - result: 1 # Utility Bill Decoder: project rules 2 3 Repo root = submission root. All code lives in `source/`. `README.md` and `.env.example` go in `source/`. 4 5 ## Layout (`source/`, npm workspaces: `packages/*`, `apps/*`) 6 7 ``` 8 source/ 9 ├── packages/core/ pure TS, runs in both browser and Node (@bill/core) 10 │ ├── schema/ zod schemas: Level1, ExtendedBill (Level1 + history + extras) 11 │ ├── prompts/ versioned prompt files, e.g. extract.v1.md, answer.v1.md 12 │ ├── llm/ provider adapter + transp… [truncated 3641 chars]
- tool `Bash`: cd ~/dev/10pearls/challenges/bill-explainer/source && cat package.json vitest.config.ts packages/core/package.json packa… [truncated 323 chars]
  - result: { "name": "bill-decoder", "private": true, "version": "0.1.0", "type": "module", "workspaces": ["packages/*", "apps/*"], "engines": { "node": ">=22" }, "scripts": { "test": "vitest run", "typecheck": "npm run typecheck --workspaces --if-present", "generate": "echo 'generate: not implemented yet' && exit 1", "eval": "echo 'eval: not implemented yet' && exit 1", "check-submission": "echo 'check-submission: not implemented yet' && exit 1" }, "devDependencies": { "typescript": "7.0.2", "vitest": "5.… [truncated 1284 chars]
- tool `Bash`: cd ~/dev/10pearls/challenges/bill-explainer/source && ls packages/core/src/schema; sed -n 1,80p packages/core/src/schema… [truncated 166 chars]
  - result: extended.ts index.ts level1.ts import { z } from 'zod'; export const PROVIDERS = ['KE', 'LESCO', 'IESCO'] as const; export const CHARGE_TYPES = [ 'energy', 'fixed', 'fpa', 'quarterly_adjustment', 'surcharge', 'meter_rent', 'subsidy', 'other', ] as const; export const TAX_TYPES = ['gst', 'electricity_duty', 'income_tax', 'municipal_tax', 'other_tax'] as const; const num = z.number().nullable(); const date = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable(); const month = z.string().regex(/^\d{4}… [truncated 998 chars]
- tool `Bash`: cd ~/dev/10pearls/challenges/bill-explainer/source && mkdir -p packages/core/src/csv apps/cli/src/io apps/cli/src/submis… [truncated 1767 chars]
  - result: packages/core/src/schema/index.ts:32:export function nullLevel1(provider: Level1['provider'] | null): Level1 { 7.0.3 ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[1/1]⎯ Test Files 1 failed (1) Tests no tests Start at 23:01:59 Duration 124ms (worker 97%, environment 3%)
- tool `Bash`: cd ~/dev/10pearls/challenges/bill-explainer/source && sed -i "s/nullLevel1()/nullLevel1('KE')/" packages/core/test/csv.t… [truncated 234 chars]
  - result: sed: 1: "packages/core/test/csv. ...": extra characters at the end of p command run `npm fund` for details found 0 vulnerabilities ❯ |@bill/core| test/csv.test.ts (3 tests | 3 failed) 5ms FAIL |@bill/core| test/csv.test.ts > csv > level1Csv writes one-line JSON, quoted, with header ZodError: [
- tool `Bash`: cd ~/dev/10pearls/challenges/bill-explainer/source && sed -i '' "s/nullLevel1()/nullLevel1('KE')/" packages/core/test/cs… [truncated 1468 chars]
  - result: Tests 3 passed (3)
- tool `Bash`: cd ~/dev/10pearls/challenges/bill-explainer/source/apps/cli && cat > package.json <<'EOF' { "name": "@bill/cli", "versio… [truncated 3898 chars]
  - result: Exit code 1 found 0 vulnerabilities node:internal/modules/package_json_reader:314 throw new ERR_MODULE_NOT_FOUND(packageName, fileURLToPath(base), null); ^ Error [ERR_MODULE_NOT_FOUND]: Cannot find package 'csv-stringify' imported from /private/tmp/claude-502/-~-<user>-dev-10pearls-challenges-bill-explainer/3daef64d-b69f-4157-8a80-2919ef0992dc/scratchpad/gen.mjs at Object.getPackageJSONURL (node:internal/modules/package_json_reader:314:9) at packageResolve (node:internal/modules/esm/resolve:772:… [truncated 547 chars]
## Assistant

Run it from inside the workspace so resolution works.

- tool `Bash`: cd ~/dev/10pearls/challenges/bill-explainer/source && S=/private/tmp/claude-502/-~-<user>-dev-10pearls-challenges-bill-e… [truncated 358 chars]
  - result: 39 bill_id,question_id,question,answer KESC_0001,Q1,What is the tariff?, KESC_0001,Q2,"Why, is it high?", LESCO_0001,Q1,What is the tariff?, LESCO_0001,Q2,"Why, is it high?", . .. .env .env.example README.md
## Assistant

Now tests (RED) then implementation.

- tool `Bash`: cd ~/dev/10pearls/challenges/bill-explainer/source/apps/cli && cat > test/check.test.ts <<'EOF' import { mkdtemp, readFi… [truncated 2409 chars]
  - result: Error: The projects glob matched a file "packages/gen.mjs", but it should also either start with "vitest.config"/"vite.config" or match the pattern "(vitest|vite).*.config.*".
## Assistant

Stray file from my earlier cp.

- tool `Bash`: cd ~/dev/10pearls/challenges/bill-explainer/source && rm packages/gen.mjs && npx vitest run apps/cli 2>&1 | grep -E "FAI… [truncated 36 chars]
  - result: FAIL |@bill/cli| test/check.test.ts [ apps/cli/test/check.test.ts ] Error: Cannot find module '../src/submission/check.js' imported from ~/dev/10pearls/challenges/bill-explainer/source/apps/cli/test/check.test.ts Test Files 1 failed (1) Tests no tests
## Assistant

RED confirmed. Implement.

- tool `Bash`: cd ~/dev/10pearls/challenges/bill-explainer/source/apps/cli && cat > src/io/csv.ts <<'EOF' import { readFile, writeFile,… [truncated 6287 chars]
  - result: Test Files 5 passed (5) Tests 62 passed (62) > @bill/core@0.1.0 typecheck > tsc -p tsconfig.json > @bill/cli@0.1.0 typecheck > tsc -p tsconfig.json
- tool `Bash`: cd ~/dev/10pearls/challenges/bill-explainer/source && npm run check-submission -- --root .. --templates ../data/test/csv… [truncated 1450 chars]
  - result: npm error code 1 npm error path ~/dev/10pearls/challenges/bill-explainer/source/apps/cli npm error workspace @bill/cli@0.1.0 npm error location ~/dev/10pearls/challenges/bill-explainer/source/apps/cli npm error command failed npm error command sh -c tsx src/index.ts check-submission --root .. --templates ../data/test/csv exit=0 M package-lock.json M package.json M packages/core/package.json M packages/core/src/index.ts ?? ../.claude/ ?? ../docs/research/ ?? apps/ ?? packages/core/src/csv/ ?? pac… [truncated 27 chars]
- tool `Bash`: cd ~/dev/10pearls/challenges/bill-explainer/source && sed -i '' "s|const root = resolve(values.root ?? '..');|const base… [truncated 361 chars]
  - result: Submission check failed: 5 error(s). npm error Lifecycle script `check-submission` failed with error: npm error code 1 npm error path ~/dev/10pearls/challenges/bill-explainer/source/apps/cli npm error workspace @bill/cli@0.1.0 npm error location ~/dev/10pearls/challenges/bill-explainer/source/apps/cli npm error command failed npm error command sh -c tsx src/index.ts check-submission --root .. --templates ../data/test/csv
## Assistant

Works (fails as expected, no outputs yet). Commit.

- tool `Bash`: npm --prefix source test 2>&1 | grep -E "Tests|Test Files"; git add source/package.json source/package-lock.json source/… [truncated 261 chars]
  - result: Test Files 5 passed (5) Tests 62 passed (62) A .claude/skills/check-submission/SKILL.md A source/apps/cli/package.json A source/apps/cli/src/index.ts A source/apps/cli/src/io/csv.ts A source/apps/cli/src/submission/check.ts A source/apps/cli/test/check.test.ts A source/apps/cli/test/fixtures/submission/bad-empty/output/level1.csv A source/apps/cli/test/fixtures/submission/bad-empty/output/level2.csv A source/apps/cli/test/fixtures/submission/bad-empty/source/.env.example A source/apps/cli/test/f… [truncated 2791 chars]
## Assistant

Write the report file, then hand back.

- tool `Bash`: cat > ~/dev/10pearls/challenges/bill-explainer/.superpowers/sdd/2026-12-05-bill-decoder/task-4-report.md <<'EOF' # Task … [truncated 1950 chars]
- tool `SubagentHandback`: 
  - result: (Bash completed with no output)
  - result: {"success":true,"message":"Report delivered to your caller."}
- tool `Bash`: cd ~/dev/10pearls/challenges/bill-explainer/source/apps/cli && python3 - <<'EOF' p='src/submission/check.ts' s=open(p).r… [truncated 2850 chars]
  - result: Test Files 1 passed (1) Tests 12 passed (12) Tests 64 passed (64)
- tool `Bash`: git add source/apps/cli && git commit -q -F - <<'EOF' fix(cli): check .env via git tracking, not disk Co-Authored-By: Cl… [truncated 891 chars]
- tool `SubagentHandback`: 
  - result: 528b077 fix(cli): check .env via git tracking, not disk
  - result: {"success":true,"message":"Report delivered to your caller."}
