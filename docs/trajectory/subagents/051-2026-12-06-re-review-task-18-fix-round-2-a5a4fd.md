# Subagent 051: Re-review Task 18 fix round 2

Date: 2026-12-06

## User

Re-review a fix round. Findings:
1. (Important) extract.ts re-read catch swallowed CacheMissError in replay. Required: CacheMissError in @bill/core llm/errors.ts exported; CLI imports from core; reread rethrows it.
2. (Important) No test for a miss on the second call. Required: fixture whose first response triggers a consistency issue + one-response snapshot → CacheMissError propagates from runEval.
3. (Minor promoted) replay fails if recorded responses weren't all consumed (stale snapshot); test.
Implementer report (fix round 2 at end): ~/dev/10pearls/challenges/bill-explainer/.superpowers/sdd/2026-12-05-bill-decoder/task-18-report.md
Diff (base 0b072b7, head 3f00338): ~/dev/10pearls/challenges/bill-explainer/.superpowers/sdd/2026-12-05-bill-decoder/review-0b072b7..3f00338.diff
Read once; read-only; no API calls; no subagents. Check core stays browser-safe and that the web proxy / generate paths are unaffected by rethrowing (CacheMissError only ever thrown by replay providers).
Output: per finding ADDRESSED / NOT ADDRESSED with file:line; New issues (Critical/Important/Minor); final line Verdict: All addressed | Open findings remain.

## Assistant

I'll read the implementer report and the diff first.

- tool `Read`: ~/dev/10pearls/challenges/bill-explainer/.superpowers/sdd/2026-12-05-bill-decoder/task-18-report.md
- tool `Read`: ~/dev/10pearls/challenges/bill-explainer/.superpowers/sdd/2026-12-05-bill-decoder/review-0b072b7..3f00338.diff
  - result: 1 # Task 18 report 2 3 Commit 6ba545b `chore(workflow): hooks, reviewer agent, layout skill, ci` (not pushed; step 4 skipped). 4 5 ## Delivered 6 - `.claude/settings.json`: only the PostToolUse hook (Edit|Write|MultiEdit) -> `scripts/hooks/typecheck-edited.sh` (node for JSON, no jq; exit 2 + stderr on tsc errors; skips non-TS, outside source/packages|apps, missing node_modules). Verified manually: injected type error -> exit 2 with TS2322; removed after. 7 - `.claude/agents/spec-reviewer.md`, `.… [truncated 3284 chars]
  - result: 1 # Review package: 0b072b7..HEAD 2 3 ## Commits 4 3f00338 fix(eval): replay misses can't be swallowed 5 6 ## Files changed 7 source/apps/cli/src/commands/eval.ts | 3 ++- 8 source/apps/cli/src/llm/replay.ts | 15 ++++++++------- 9 source/apps/cli/test/replay.test.ts | 21 +++++++++++++++++++++ 10 source/packages/core/src/extract/extract.ts | 5 +++-- 11 source/packages/core/src/llm/errors.ts | 7 +++++++ 12 5 files changed, 41 insertions(+), 10 deletions(-) 13 14 ## Diff 15 diff --git a/source/apps/… [truncated 10918 chars]
## Assistant

The diff and report are in hand. Next I'll check the export chain, the browser-safety of core, and the callers of `extract`, `reread`, and the replay providers.

- tool `Bash`: cd ~/dev/10pearls/challenges/bill-explainer/source && echo "--- core index/llm index exports" && grep -rn "errors" packa… [truncated 635 chars]
  - result: --- core index/llm index exports packages/core/src/llm/index.ts:2:export * from './errors.js'; --- CacheMissError refs (eval):1: no matches found: --include=*.ts --- node imports in core none --- assertConsumed / llmFor / replayProviderFor refs (eval):1: no matches found: --include=*.ts --- reread / extractBill callers (eval):1: no matches found: --include=*.ts
## Assistant

The `*.ts` globs failed under zsh. I'm re-running those searches with quoted patterns.

- tool `Bash`: cd ~/dev/10pearls/challenges/bill-explainer/source && echo "--- core root index" && grep -n "llm\|export" packages/core/… [truncated 560 chars]
  - result: --- core root index 1:export const VERSION = '0.1.0'; 2:export * from './schema/index.js'; 3:export * from './normalize/index.js'; 4:export * from './csv/index.js'; 5:export * from './llm/index.js'; 6:export * from './image/index.js'; 7:export * from './prompts/index.js'; 8:export * from './extract/index.js'; 9:export * from './eval/index.js'; 10:export * from './facts/index.js'; 11:export * from './answer/index.js'; 12:export * from './generate/index.js'; 13:export * from './explain/lineItems.j… [truncated 6125 chars]
## Assistant

The export chain looks right. Next I'll check the full `extract.ts` for any other catch that could still swallow a miss, plus the `eval.ts` outer catch and the generate path.

- tool `Bash`: cd ~/dev/10pearls/challenges/bill-explainer/source && echo "=== extract.ts 95-160" && sed -n '95,160p' packages/core/src… [truncated 630 chars]
  - result: === extract.ts 95-160 const r = ExtendedBillSchema.safeParse(out); return r.success ? { ok: true, bill: r.data, filled } : { ok: false, error: z.prettifyError(r.error) }; } /** Extract an ExtendedBill from a bill image: one call, one schema-repair retry, one consistency re-read. */ export async function extractBill(input: ExtractInput, deps: ExtractDeps): Promise<ExtractResult> { const prompt = getPrompt('extract', deps.promptVersion); const img = await deps.prep.prepare(input.bytes, input.mime)… [truncated 7852 chars]
- tool `SubagentHandback`: 
  - result: {"success":true,"message":"Report delivered to your caller."}
