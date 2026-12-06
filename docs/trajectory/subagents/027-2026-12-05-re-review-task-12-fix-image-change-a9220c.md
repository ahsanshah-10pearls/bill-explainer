# Subagent 027: Re-review Task 12 fix + image change

Date: 2026-12-05

## User

You are re-reviewing a fix round. Verdict each finding and inspect the fix diff — nothing else.

Brief: ~/dev/10pearls/challenges/bill-explainer/.superpowers/sdd/2026-12-05-bill-decoder/task-12-brief.md

Findings under verification (Task 12):
1. (Important) guardAnswer redacted fractional digits of long decimals (16.[redacted]% → 16.[redacted]%). Required: only integer digit runs ≥10 redacted; tests for 16.[redacted], 0.[redacted], a real 13-digit run.
2. (ruling) Batch parsing tolerance: unwrap a single nested object ({"answers":{...}}), case-insensitive keys; if no requested id present → parse failure → retry. Tests.
3. (ruling) calculate rejects implicit multiplication (digit or ')' followed by '('; function calls like round( still OK) and expressions > 500 chars. Tests.

ALSO in this range is a controller-authored commit (001b96e) that wasn't separately reviewed — review it as part of this pass: sharp image prep now upscales small images so the long side is at least 1600 (IMAGE_LIMITS {minLongSide:1600, maxLongSide:2000} and targetLongSide() added to core image/types.ts; sharp.ts uses rotate() → metadata → resize to targetLongSide with lanczos3). Check: correctness of targetLongSide, that metadata width/height before rotation doesn't matter for the long side, core stays browser-safe, tests. Ignore the eval run JSON and HISTORY.md content (data files).

Implementer report (fix section at end): ~/dev/10pearls/challenges/bill-explainer/.superpowers/sdd/2026-12-05-bill-decoder/task-12-report.md
Range 7d24979..2b94ba9. Diff: ~/dev/10pearls/challenges/bill-explainer/.superpowers/sdd/2026-12-05-bill-decoder/review-7d24979..2b94ba9.diff (large because of eval run JSON — skip those hunks). Read-only. No API calls. Don't dispatch subagents.

Output: per finding ADDRESSED / NOT ADDRESSED with file:line; image-change verdict (OK / issues); New issues (Critical/Important/Minor with file:line); Out-of-Scope Observations; final line Verdict: All addressed | Open findings remain.

- tool `Bash`: git diff 7d24979..2b94ba9 --stat | grep -v json | head -40; cat .superpowers/sdd/2026-12-05-bill-decoder/task-12-brief.m… [truncated 12 chars]
  - result: .claude/commands/tune.md | 12 + .claude/skills/eval-tune/SKILL.md | 38 + source/apps/cli/src/image/sharp.ts | 11 +- source/apps/cli/test/image.test.ts | 12 +- source/eval/HISTORY.md | 2 + source/packages/core/src/answer/batch.ts | 35 +- source/packages/core/src/answer/calculate.ts | 5 + source/packages/core/src/answer/guard.ts | 3 +- source/packages/core/src/image/types.ts | 12 + source/packages/core/test/answer.test.ts | 31 + 12 files changed, 4043 insertions(+), 18 deletions(-) ### Task 12: An… [truncated 2248 chars]
- tool `Bash`: git diff 7d24979..2b94ba9 -- source/apps source/packages; tail -40 .superpowers/sdd/2026-12-05-bill-decoder/task-12-repo… [truncated 5 chars]
  - result: diff --git a/source/apps/cli/src/image/sharp.ts b/source/apps/cli/src/image/sharp.ts index 4143de0..b7d7bb7 100644 --- a/source/apps/cli/src/image/sharp.ts +++ b/source/apps/cli/src/image/sharp.ts @@ -1,12 +1,15 @@ import sharp from 'sharp'; -import { UnreadableImageError, type ImagePrep } from '@bill/core'; +import { UnreadableImageError, targetLongSide, type ImagePrep } from '@bill/core'; export const sharpPrep: ImagePrep = { async prepare(bytes, _mime) { try { - const { data, info } = await s… [truncated 16375 chars]
- tool `Bash`: cd ~/dev/10pearls/challenges/bill-explainer/source && grep -rn "image/types\|targetLongSide\|IMAGE_LIMITS\|2000" --inclu… [truncated 202 chars]
  - result: (eval):1: no matches found: --include=*.ts tsconfig.base.json:3: "target": "ES2022", tsconfig.base.json:6: "lib": ["ES2022", "DOM"],
- tool `Bash`: cd ~/dev/10pearls/challenges/bill-explainer/source && grep -rnE "image/types|targetLongSide|IMAGE_LIMITS|maxLongSide|can… [truncated 115 chars]
  - result: apps/cli/test/image.test.ts:4:import { IMAGE_LIMITS, UnreadableImageError } from '@bill/core'; apps/cli/test/image.test.ts:17: it('upscales small images so the long side is IMAGE_LIMITS.minLongSide', async () => { apps/cli/test/image.test.ts:19: expect(Math.max(out.width, out.height)).toBe(IMAGE_LIMITS.minLongSide); apps/cli/test/image.test.ts:23: expect(Math.max(out.width, out.height)).toBe(IMAGE_LIMITS.minLongSide); apps/cli/src/image/sharp.ts:2:import { UnreadableImageError, targetLongSide, t… [truncated 551 chars]
- tool `Bash`: cd ~/dev/10pearls/challenges/bill-explainer/source && (npx vitest run packages/core/test/answer.test.ts apps/cli/test/im… [truncated 28 chars]
  - result: RUN v5.1.2 ~/dev/10pearls/challenges/bill-explainer/source Test Files 2 passed (2) Tests 74 passed (74) Start at 23:43:44 Duration 598ms (import 82%, tests 11%, transform 7%)
- tool `SubagentHandback`: 
  - result: {"success":true,"message":"Report delivered to your caller."}
