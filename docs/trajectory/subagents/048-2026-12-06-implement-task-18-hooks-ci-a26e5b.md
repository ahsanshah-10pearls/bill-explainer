# Subagent 048: Implement Task 18: hooks, CI

Date: 2026-12-06

## User

You are implementing Task 18: Hooks, reviewer agent, layout skill, CI.

Read this first — it is your requirements: ~/dev/10pearls/challenges/bill-explainer/.superpowers/sdd/2026-12-05-bill-decoder/task-18-brief.md

## Context
Repo root ~/dev/10pearls/challenges/bill-explainer (branch feat/bill-decoder). Code in `source/` (npm workspaces packages/core, apps/cli, apps/web; ESM; TS 7.0.2; Vitest 5.1.2). Read CLAUDE.md at the repo root. Existing `.claude/` has skills (check-submission, label-ground-truth, eval-tune), commands/tune.md, launch.json — no settings.json yet. CLI eval command: apps/cli/src/commands/eval.ts (uses withCache(fileCache('.cache/llm')) resolved against INIT_CWD; ground truth source/eval/ground-truth; training images ../data/train/bills). Cache files are JSON in source/.cache/llm keyed by sha256 of the request (core llm/cache.ts). Submission checker: `npm run check-submission`.

## Rulings
- `.claude/settings.json`: ONLY add the PostToolUse hook (matcher "Edit|Write|MultiEdit") running `scripts/hooks/typecheck-edited.sh` (repo-root scripts/). The script reads the hook JSON from stdin, extracts tool_input.file_path (use node, not jq), and if the file is under source/packages/<x> or source/apps/<x> runs `npx tsc --noEmit -p <that workspace>/tsconfig.json` from source/, printing errors to stderr and exiting 2 on errors (so Claude sees them), 0 otherwise; ignore non-TS files and files outside source/. Must be fast and never block on missing node_modules (exit 0 with a note). Do NOT add permission rules or anything else to settings.json.
- `.claude/agents/spec-reviewer.md`: subagent definition (frontmatter name/description/tools: Read, Grep, Glob, Bash) that reviews a diff against CLAUDE.md rules (as-printed extraction, nulls, no identifiers, arithmetic only in facts/, prompt versioning, exact pins, core browser-safe) and reports violations with file:line.
- `.claude/skills/add-bill-layout/SKILL.md`: how to add a new provider/layout: label ground truth (label-ground-truth skill), add general layout hints in a new extract.vN+1.md (never values), run eval-tune, eye-check test bills, check-submission.
- simple-git-hooks (exact-pinned) in source/package.json: pre-commit runs `npm run typecheck && npm test`, plus check-submission when output/ files are staged (a small script; git hooks run from repo root — the package.json is in source/, so configure simple-git-hooks accordingly or install the hook via a `prepare` script that writes .git/hooks/pre-commit; make sure it works with the repo root being one level above source/). Keep pre-commit reasonably fast.
- `eval --replay`: cache-only mode; any cache miss → fail with "cache miss" (exit non-zero) and no network calls. Commit the cache entries needed for the training eval: copy the training bills' extract.v2 responses for the configured primary model into `source/eval/cache/` (only entries whose request matches the current eval; write a small script `npm -w @bill/cli run eval:snapshot` or do it within eval via `--snapshot` that writes the hits used by a run into eval/cache). `--replay` reads from eval/cache. Verify `npm run eval -- --prompt extract.v2 --replay` passes locally with no network (and scores the same as HISTORY's latest v2 hydrogen run if available; if no hydrogen v2 cache exists for training bills, use whatever model's v2 entries exist and note it).
- `.github/workflows/ci.yml` (repo root): Node 22, `cd source && npm ci`, typecheck, test, `npm run eval -- --prompt extract.v2 --replay`, `npm run check-submission`. Do not push.
- Step 4 (push) is NOT yours — skip it.

## Your Job
TDD where it applies (eval --replay test with empty cache → non-zero with 'cache miss'; hook script test via a small vitest or a bash test invoked from vitest). `cd source && npm test && npm run typecheck`. Commit (brief's message + blank line + `Co-Authored-By: Claude Opus 5.5 <[redacted]>`). Never stage source/.env, .cache, logs, output/. No LLM API calls (replay only). Never dispatch subagents/reviewers.

## Report
Full report to ~/dev/10pearls/challenges/bill-explainer/.superpowers/sdd/2026-12-05-bill-decoder/task-18-report.md. Reply ONLY (<15 lines): Status, commits, test summary, replay result, concerns, report path.

- tool `Read`: ~/dev/10pearls/challenges/bill-explainer/.superpowers/sdd/2026-12-05-bill-decoder/task-18-b… [truncated 7 chars]
  - result: 1 ### Task 18: Hooks, reviewer agent, layout skill and CI 2 3 **Files:** 4 - Create: `.claude/settings.json`: PostToolUse hook on `Edit|Write` that runs `cd source && npx tsc --noEmit -p <workspace of edited file>` (script `scripts/hooks/typecheck-edited.sh`). 5 - Create: `.claude/agents/spec-reviewer.md` (reviews diffs against `CLAUDE.md` rules: as-printed extraction, nulls, no identifiers, arithmetic only in `facts/`, prompt versioning). 6 - Create: `.claude/skills/add-bill-layout/SKILL.md` 7 … [truncated 988 chars]
- tool `Read`: ~/dev/10pearls/challenges/bill-explainer/source/apps/cli/src/commands/eval.ts
  - result: 1 import { appendFileSync, existsSync, mkdirSync, writeFileSync } from 'node:fs'; 2 import { readdir, readFile } from 'node:fs/promises'; 3 import { extname, join } from 'node:path'; 4 import { 5 ExtendedBillSchema, extractBill, getPrompt, scoreHistory, scoreLevel1, toLevel1, 6 type ExtendedBill, type FieldResult, type ImagePrep, type Provider, 7 } from '@bill/core'; 8 9 export interface EvalOptions { 10 groundTruthDir: string; 11 imagesDir: string; 12 runsDir: string; 13 historyFile: string; 14… [truncated 5906 chars]
- tool `Bash`: cd ~/dev/10pearls/challenges/bill-explainer; ls -a . .claude .claude/* source source/eval s… [truncated 215 chars]
  - result: Exit code 1 .claude/launch.json .: . .. .DS_Store .claude .git .gitignore .superpowers CLAUDE.md data docs output source specs .claude: . .. commands launch.json skills .claude/commands: . .. tune.md .claude/skills: . .. check-submission eval-tune label-ground-truth source: . .. .cache .env .env.example README.md apps eval logs node_modules package-lock.json package.json packages tsconfig.base.json vitest.config.ts source/apps/cli: . .. package.json src test tsconfig.json source/apps/cli/src: . … [truncated 2837 chars]
- tool `Bash`: cd ~/dev/10pearls/challenges/bill-explainer/source; cat apps/cli/src/index.ts; cat apps/cli… [truncated 171 chars]
  - result: #!/usr/bin/env tsx import { parseArgs } from 'node:util'; import { resolve } from 'node:path'; import { checkSubmission } from './submission/check.js'; import { AllBillsFailedError, runEval } from './commands/eval.js'; import { appendFileSync, mkdirSync } from 'node:fs'; import { withCache, withLog } from '@bill/core'; import { buildAnswerProvidersFromEnv, buildProvidersFromEnv, fetchTransport, loadEnv } from './config.js'; import { fileCache } from './llm/fileCache.js'; import { runGenerate } f… [truncated 8096 chars]
- tool `Bash`: cd ~/dev/10pearls/challenges/bill-explainer/source; cat apps/cli/src/llm/fileCache.ts; grep… [truncated 275 chars]
  - result: Exit code 1 import { mkdir, readFile, rm, writeFile } from 'node:fs/promises'; import { join } from 'node:path'; import type { CacheStore, LlmResponse } from '@bill/core'; export function fileCache(dir: string): CacheStore { return { async get(k) { try { return JSON.parse(await readFile(join(dir, `${k}.json`), 'utf8')) as LlmResponse; } catch { return undefined; } }, async set(k, v) { await mkdir(dir, { recursive: true }); await writeFile(join(dir, `${k}.json`), JSON.stringify(v)); }, async dele… [truncated 2711 chars]
- tool `Bash`: cd ~/dev/10pearls/challenges/bill-explainer/source; grep -v KEY .env; ls ../data/train/bill… [truncated 211 chars]
  - result: MODEL_PROVIDER=gemini MODEL_NAME=gemini-4-hydrogen FALLBACK_CHAIN=gemini:gemini-3.8-flash,gemini:gemini-3.5-flash-lite,openrouter:google/gemma-4-31b-it:free,groq:qwen/qwen3.8-27b # Paste keys after the = signs (this file is gitignored) LLM_CACHE=on LLM_LOG_DIR=logs/llm ANSWER_MODEL_PROVIDER=gemini ANSWER_MODEL_NAME=gemini-3.5-flash-lite ANSWER_FALLBACK_CHAIN=gemini:gemini-3.8-flash SUBMISSION_EXTRACT_MODELS=gemini-4-hydrogen,gemini-3.8-flash # Web app WEB_EXTRACT_MODEL_PROVIDER=gemini WEB_EXTRAC… [truncated 571 chars]
- tool `Bash`: cd ~/dev/10pearls/challenges/bill-explainer/source; sed -n 1,100p packages/core/src/llm/con… [truncated 150 chars]
  - result: import type { Provider, Transport } from './types.js'; import { createChain } from './chain.js'; import { createGemini } from './gemini.js'; import { createOpenAICompat } from './openaiCompat.js'; export interface ProviderSpec { provider: string; model: string } /** Split on the FIRST ':' only: model ids may contain ':' (e.g. `...:free`). */ export function parseFallbackChain(s: string | undefined): ProviderSpec[] { return (s ?? '') .split(',') .map((x) => x.trim()) .filter(Boolean) .map((x) => … [truncated 3792 chars]
- tool `Bash`: cd ~/dev/10pearls/challenges/bill-explainer/source; cat packages/core/src/llm/chain.ts | he… [truncated 188 chars]
  - result: Exit code 1 import { MissingApiKeyError, ModelError, RateLimitedError } from './errors.js'; import type { LlmRequest, LlmResponse, Provider } from './types.js'; const MAX_WAIT_MS = 10_000; export function createChain( providers: Provider[], opts: { retries?: number; sleep?: (ms: number) => Promise<void> } = {}, ): Provider { const tries = opts.retries ?? 3; const sleep = opts.sleep ?? ((ms: number) => new Promise<void>((r) => setTimeout(r, ms))); return { name: 'chain', model: providers.map((p) … [truncated 2833 chars]
- tool `Bash`: cd ~/dev/10pearls/challenges/bill-explainer/source/apps/cli; cat > src/llm/replay.ts <<'EOF… [truncated 4586 chars]
  - result: diff --git a/source/apps/cli/src/index.ts b/source/apps/cli/src/index.ts index fcf3668..04ee3d5 100644 --- a/source/apps/cli/src/index.ts +++ b/source/apps/cli/src/index.ts @@ -4,7 +4,8 @@ import { resolve } from 'node:path'; import { checkSubmission } from './submission/check.js'; import { AllBillsFailedError, runEval } from './commands/eval.js'; import { appendFileSync, mkdirSync } from 'node:fs'; -import { withCache, withLog } from '@bill/core'; +import { withCache, withLog, type Provider } f… [truncated 3319 chars]
- tool `Bash`: cd ~/dev/10pearls/challenges/bill-explainer/source/apps/cli; python3 - <<'EOF' p='src/llm/r… [truncated 2986 chars]
  - result: RUN v5.1.2 ~/dev/10pearls/challenges/bill-explainer/source Test Files 1 passed (1) Tests 3 passed (3) Start at 13:30:20 Duration 1.21s (tests 61%, import 34%, transform 5%)
- tool `Bash`: cd ~/dev/10pearls/challenges/bill-explainer/source; mkdir -p /tmp/x 2>/dev/null; S=$TMPDIR;… [truncated 286 chars]
- tool `Bash`: cd ~/dev/10pearls/challenges/bill-explainer/source; npm run eval -- --prompt extract.v2 --r… [truncated 55 chars]
  - result: bill L1 history failed fields IESCO_0004 17/18 36/36 charges KESC_0004 18/18 39/39 KESC_0008 18/18 39/39 LESCO_0005 17/18 36/36 tariff LESCO_0006 18/18 36/36 field accuracy (worst first) charges 4/5 80% tariff 4/5 80% arrears 5/5 100% bill_month 5/5 100% current_bill 5/5 100% current_reading 5/5 100% due_date 5/5 100% issue_date 5/5 100% payable_after_due_date 5/5 100% payable_within_due_date 5/5 100% previous_reading 5/5 100% provider 5/5 100% reading_date 5/5 100% sanctioned_load_kw 5/5 100% t… [truncated 495 chars]
  - result: > tsx src/index.ts eval --prompt extract.v2 --replay bill L1 history failed fields IESCO_0004 17/18 36/36 charges KESC_0004 18/18 39/39 KESC_0008 18/18 39/39 LESCO_0005 17/18 36/36 tariff LESCO_0006 18/18 36/36 field accuracy (worst first) charges 4/5 80% tariff 4/5 80% arrears 5/5 100% bill_month 5/5 100% current_bill 5/5 100% current_reading 5/5 100% due_date 5/5 100% issue_date 5/5 100% payable_after_due_date 5/5 100% payable_within_due_date 5/5 100% previous_reading 5/5 100% provider 5/5 100… [truncated 354 chars]
- tool `Bash`: cd ~/dev/10pearls/challenges/bill-explainer/source; npm view simple-git-hooks version 2>&1 … [truncated 187 chars]
  - result: 2.14.0 npm audit fix --force Run `npm audit` for details. diff --git a/source/package.json b/source/package.json index aa22ccd..940cd6f 100644 --- a/source/package.json +++ b/source/package.json @@ -20,6 +20,7 @@ "dev:web": "npm -w @bill/web run dev" }, "devDependencies": { + "simple-git-hooks": "2.14.0", "typescript": "7.0.2", "vitest": "5.1.2" } LICENSE.txt README.md cli.js package.json postinstall.js simple-git-hooks.js uninstall.js 5:const CONFIG_ERROR = '[ERROR] Config was not found! Please… [truncated 2196 chars]
- tool `Bash`: cd ~/dev/10pearls/challenges/bill-explainer; mkdir -p scripts/hooks .github/workflows .clau… [truncated 2670 chars]
  - result: [INFO] Successfully set the pre-commit with command: sh scripts/hooks/pre-commit.sh [INFO] Successfully set all git hooks fi if [ -f "$SIMPLE_GIT_HOOKS_RC" ]; then . "$SIMPLE_GIT_HOOKS_RC" fi sh scripts/hooks/pre-commit.sh
- tool `Bash`: cd ~/dev/10pearls/challenges/bill-explainer; git ls-files data | head -5; git ls-files data… [truncated 145 chars]
  - result: data/test/bills/IESCO_0002.jpg data/test/bills/IESCO_0003.png data/test/bills/IESCO_0005.png data/test/bills/KESC_0002.png data/test/bills/KESC_0003.png 17 output/level1.csv output/level2.csv --- name: label-ground-truth description: Use when an AI extraction feature needs verified "correct answers" for its eval, e.g. before tuning a document-extraction prompt, when adding a new document layout, or when eval scores look wrong. Drafts ground-truth JSON from source documents against a schema, then… [truncated 1568 chars]
- tool `Bash`: cd ~/dev/10pearls/challenges/bill-explainer; git ls-files data | sed 's|/[^/]*$||' | sort |… [truncated 60 chars]
  - result: Exit code 1 10 data/test/bills 2 data/test/csv 5 data/train/bills
## Assistant

Good, tracked. Now the agent and skill.

- tool `Bash`: cd ~/dev/10pearls/challenges/bill-explainer cat > .claude/agents/spec-reviewer.md <<'EOF' -… [truncated 4734 chars]
  - result: > @bill/web@0.1.0 typecheck > tsc -p tsconfig.json RUN v5.1.2 ~/dev/10pearls/challenges/bill-explainer/source Test Files 34 passed (34) Tests 346 passed (346) Start at 13:31:39 Duration 6.24s (import 72%, transform 12%, tests 9%, environment 6%) Isolate 34 workers spawned · ~206ms startup each (spawn + environment, per file) at least ~573ms faster with isolate: false — reuses workers across files instead of one per file
## Assistant

Now the hook test (bash script invoked from vitest) and a manual error check.

- tool `Bash`: cd ~/dev/10pearls/challenges/bill-explainer/source cat > apps/cli/test/hook.test.ts <<'EOF'… [truncated 1390 chars]
  - result: RUN v5.1.2 ~/dev/10pearls/challenges/bill-explainer/source Test Files 1 passed (1) Tests 4 passed (4) Start at 13:31:51 Duration 1.25s (tests 98%, transform 1%) tsc errors in packages/core: packages/core/src/zz_tmp.ts(1,14): error TS2322: Type 'string' is not assignable to type 'number'. exit=2
## Assistant

Hook works. Now commit, which also exercises the pre-commit hook.

- tool `Bash`: cd ~/dev/10pearls/challenges/bill-explainer git add .claude/settings.json .claude/agents .c… [truncated 357 chars]
  - result: M .DS_Store A .claude/agents/spec-reviewer.md A .claude/settings.json A .claude/skills/add-bill-layout/SKILL.md A .github/workflows/ci.yml A scripts/hooks/pre-commit.sh A scripts/hooks/typecheck-edited.sh M source/apps/cli/src/commands/eval.ts M source/apps/cli/src/index.ts A source/apps/cli/src/llm/replay.ts A source/apps/cli/test/hook.test.ts A source/apps/cli/test/replay.test.ts A source/eval/cache/72d8a184c7426845c6a4b3941ea17f5d3e9321e83ed6038f591dd06fe7a4cb60.json A source/eval/cache/8f843… [truncated 906 chars]
- tool `Bash`: cd ~/dev/10pearls/challenges/bill-explainer/.superpowers/sdd/2026-12-05-bill-decoder; cat >… [truncated 2269 chars]
- tool `SubagentHandback`: 
  - result: (Bash completed with no output)
  - result: {"success":true,"message":"Report delivered to your caller."}
- tool `Bash`: cd ~/dev/10pearls/challenges/bill-explainer/source; sed -n 1,200p packages/core/src/extract… [truncated 141 chars]
  - result: 4:import { SchemaInvalidError } from '../llm/errors.js'; 5:import type { LlmRequest, Part, Provider } from '../llm/types.js'; 10:export interface ExtractInput { bytes: Uint8Array; mime: string; billId?: string } 11:export interface ExtractDeps { llm: Provider; prep: ImagePrep; promptVersion?: string } 12:export interface ExtractResult { bill: ExtendedBill; warnings: string[]; promptVersion: string } 81:function toBill(text: string, billId?: string): Parsed { 94: if (billId) out.provider = provid… [truncated 1514 chars]
- tool `Bash`: cd ~/dev/10pearls/challenges/bill-explainer/source/apps/cli; cat > src/llm/replay.ts <<'EOF… [truncated 5945 chars]
  - result: manifest.json
- tool `Bash`: cd ~/dev/10pearls/challenges/bill-explainer/source/apps/cli; cat > test/replay.test.ts <<'E… [truncated 4363 chars]
  - result: Level 1: 97.8% History: 100% (extract.v2, gemini-3.5-flash-lite) Wrote /var/folders/pd/0ygms0ts17j6hc86tbs8h0q00000gp/T/runs/2026-12-06T08-34-17.074Z-extract.v2-gemini-3.5-flash-lite.json IESCO_0004.extract.v2.json KESC_0004.extract.v2.json KESC_0008.extract.v2.json LESCO_0005.extract.v2.json LESCO_0006.extract.v2.json manifest.json Tests 351 passed (351) units_consumed 5/5 100% Level 1: 97.8% History: 100% (extract.v2, gemini-3.5-flash-lite) exit=
- tool `Bash`: cd ~/dev/10pearls/challenges/bill-explainer/source; npm run eval -- --prompt extract.v2 --r… [truncated 1231 chars]
  - result: exit=0 Tests 351 passed (351) 0b072b7 fix(eval): platform-independent replay cache M .DS_Store
- tool `SubagentHandback`: 
  - result: {"success":true,"message":"Report delivered to your caller."}
- tool `Bash`: cd ~/dev/10pearls/challenges/bill-explainer/source; cat packages/core/src/llm/errors.ts; se… [truncated 201 chars]
  - result: export class MissingApiKeyError extends Error { constructor(provider: string) { super(`Missing API key for ${provider}`); this.name = 'MissingApiKeyError'; } } export class RateLimitedError extends Error { readonly retryable = true; constructor(readonly retryAfterMs: number, message = 'Rate limited') { super(message); this.name = 'RateLimitedError'; } } export class ModelError extends Error { constructor(message: string, readonly retryable: boolean, readonly status?: number) { super(message); th… [truncated 3520 chars]
- tool `Bash`: cd ~/dev/10pearls/challenges/bill-explainer/source; sed -n 1,40p packages/core/src/extract/… [truncated 14 chars]
  - result: import type { ExtendedBill } from '../schema/index.js'; export interface ConsistencyIssue { field: string; message: string } /** Tolerance for printed sums (bills round line items). */ const SUM_TOLERANCE = 1; const sum = (xs: { amount: number }[]) => xs.reduce((a, x) => a + x.amount, 0); const fmt = (n: number) => String(Math.round(n * 100) / 100); /** Cross-checks between printed values. Never modifies the bill. */ export function checkConsistency(b: ExtendedBill): ConsistencyIssue[] { const i… [truncated 1272 chars]
- tool `Bash`: cd ~/dev/10pearls/challenges/bill-explainer/source; python3 - <<'EOF' p='packages/core/src/… [truncated 3732 chars]
  - result: Tests 354 passed (354) replay=0 M ../.DS_Store M apps/cli/src/commands/eval.ts M apps/cli/src/llm/replay.ts M apps/cli/test/replay.test.ts M packages/core/src/extract/extract.ts M packages/core/src/llm/errors.ts
- tool `Bash`: cd ~/dev/10pearls/challenges/bill-explainer; git add source/apps source/packages; git commi… [truncated 836 chars]
- tool `SubagentHandback`: 
  - result: Tests 354 passed (354) 3f00338 fix(eval): replay misses can't be swallowed
  - result: {"success":true,"message":"Report delivered to your caller."}
