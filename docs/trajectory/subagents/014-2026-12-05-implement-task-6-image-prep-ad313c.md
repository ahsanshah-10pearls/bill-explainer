# Subagent 014: Implement Task 6: image prep

Date: 2026-12-05

## User

You are implementing Task 6: Image preprocessing.

## Task Description
Read this first — it is your requirements, with the exact values to use verbatim: ~/dev/10pearls/challenges/bill-explainer/.superpowers/sdd/2026-12-05-bill-decoder/task-6-brief.md

## Context
TypeScript in `source/` (npm workspaces packages/* + apps/*, ESM, TS 7.0.2, Vitest 5.1.2). Read ~/dev/10pearls/challenges/bill-explainer/CLAUDE.md. @bill/core (packages/core, browser-safe) already exports error classes from its llm module including `UnreadableImageError` — check packages/core/src/llm/errors.ts and reuse it (don't redefine). Put the `ImagePrep` interface in packages/core/src/image/types.ts and export from core index. @bill/cli is at apps/cli (tsx). Add `sharp` (exact-pinned current stable) to @bill/cli. Bill images are at repo `data/train/bills/` (KESC_0008.png is ~1653x2339; IESCO_0004.jpg is 698px wide); resolve test paths relative to the test file, not cwd. For the "text file" case, write a temp text file or pass `new TextEncoder().encode('hello')`. Map sharp's input errors to UnreadableImageError.

## Your Job
TDD (RED then GREEN), `cd source && npm install && npm test && npm run typecheck`, commit with the brief's message + blank line + `Co-Authored-By: Claude Opus 5.5 <[redacted]>`. Repo ~/dev/10pearls/challenges/bill-explainer, branch feat/bill-decoder; don't switch branches/push; never stage source/.env. Never dispatch subagents/reviewers. Ask (NEEDS_CONTEXT) if unclear.

## Report
Full report to ~/dev/10pearls/challenges/bill-explainer/.superpowers/sdd/2026-12-05-bill-decoder/task-6-report.md (implemented, tests+results, TDD RED/GREEN evidence, files, self-review, concerns). Reply ONLY (<15 lines): Status, commits, one-line test summary, concerns, report path.

- tool `Read`: ~/dev/10pearls/challenges/bill-explainer/.superpowers/sdd/2026-12-05-bill-decoder/task-6-brief.md
  - result: 1 ### Task 6: Image preprocessing 2 3 **Files:** 4 - Create: `source/packages/core/src/image/types.ts`, `source/apps/cli/src/image/sharp.ts` 5 - Browser implementation comes in Task 14. 6 - Test: `source/apps/cli/test/image.test.ts` 7 8 **Interfaces:** 9 - Produces: 10 - `interface ImagePrep { prepare(bytes: Uint8Array, mime: string): Promise<{ bytes: Uint8Array; mime: 'image/jpeg'; width: number; height: number }> }` 11 - `sharpPrep: ImagePrep` 12 - Throws `UnreadableImageError` for non-images.… [truncated 556 chars]
- tool `Read`: ~/dev/10pearls/challenges/bill-explainer/CLAUDE.md
  - result: 1 # Utility Bill Decoder: project rules 2 3 Repo root = submission root. All code lives in `source/`. `README.md` and `.env.example` go in `source/`. 4 5 ## Layout (`source/`, npm workspaces: `packages/*`, `apps/*`) 6 7 ``` 8 source/ 9 ├── packages/core/ pure TS, runs in both browser and Node (@bill/core) 10 │ ├── schema/ zod schemas: Level1, ExtendedBill (Level1 + history + extras) 11 │ ├── prompts/ versioned prompt files, e.g. extract.v1.md, answer.v1.md 12 │ ├── llm/ provider adapter + transp… [truncated 3641 chars]
- tool `Bash`: cd ~/dev/10pearls/challenges/bill-explainer/source && cat packages/core/src/index.ts apps/cli/package.json packages/core… [truncated 105 chars]
  - result: export const VERSION = '0.1.0'; export * from './schema/index.js'; export * from './normalize/index.js'; export * from './csv/index.js'; export * from './llm/index.js'; { "name": "@bill/cli", "version": "0.1.0", "private": true, "type": "module", "bin": { "bill": "src/index.ts" }, "scripts": { "typecheck": "tsc -p tsconfig.json", "check-submission": "tsx src/index.ts check-submission" }, "dependencies": { "@bill/core": "*" }, "devDependencies": { "@types/node": "22.20.7", "tsx": "4.23.15" } } ex… [truncated 1025 chars]
- tool `Bash`: cd ~/dev/10pearls/challenges/bill-explainer/source && cat apps/cli/tsconfig.json; ls ../data/train/bills | head -3; mkdi… [truncated 1653 chars]
  - result: { "extends": "../../tsconfig.base.json", "compilerOptions": { "types": ["node"] }, "include": ["src", "test"] } IESCO_0004.jpg KESC_0004.png KESC_0008.png run `npm fund` for details found 0 vulnerabilities ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[1/1]⎯ Test Files 1 failed (1) Tests no tests Start at 23:12:23 Duration 196ms (worker 97%, environment 3%)
## Assistant

RED (module missing). Implement.

- tool `Bash`: cd ~/dev/10pearls/challenges/bill-explainer/source && cat > apps/cli/src/image/sharp.ts <<'E' import sharp from 'sharp';… [truncated 626 chars]
  - result: RUN v5.1.2 ~/dev/10pearls/challenges/bill-explainer/source Test Files 8 passed (8) Tests 93 passed (93) Start at 23:12:27 Duration 2.32s (import 71%, transform 16%, tests 12%, worker 1%) > @bill/cli@0.1.0 typecheck > tsc -p tsconfig.json M apps/cli/package.json M apps/cli/src/index.ts M package-lock.json M packages/core/src/index.ts ?? apps/cli/src/image/ ?? apps/cli/test/image.test.ts ?? packages/core/src/image/
- tool `Bash`: cd ~/dev/10pearls/challenges/bill-explainer/source && git diff apps/cli/src/index.ts | head -20; git diff --stat
  - result: diff --git a/source/apps/cli/src/index.ts b/source/apps/cli/src/index.ts old mode 100644 new mode 100755 source/apps/cli/package.json | 7 +- source/apps/cli/src/index.ts | 0 source/package-lock.json | 583 +++++++++++++++++++++++++++++++++++++- source/packages/core/src/index.ts | 1 + 4 files changed, 586 insertions(+), 5 deletions(-)
## Assistant

Mode change from npm install; revert it and commit.

- tool `Bash`: cd ~/dev/10pearls/challenges/bill-explainer/source && chmod 644 apps/cli/src/index.ts && git diff apps/cli/package.json … [truncated 242 chars]
  - result: --- a/source/apps/cli/package.json +++ b/source/apps/cli/package.json - "bin": { "bill": "src/index.ts" }, + "bin": { + "bill": "src/index.ts" + }, - "@bill/core": "*" + "@bill/core": "*", + "sharp": "0.35.6" 0a8ec29 feat: image preprocessing
- tool `Bash`: cat > .superpowers/sdd/2026-12-05-bill-decoder/task-6-report.md <<'E' # Task 6 report: image preprocessing Implemented I… [truncated 741 chars]
- tool `SubagentHandback`: 
  - result: (Bash completed with no output)
  - result: {"success":true,"message":"Report delivered to your caller."}
