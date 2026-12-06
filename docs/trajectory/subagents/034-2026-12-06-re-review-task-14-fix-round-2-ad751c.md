# Subagent 034: Re-review Task 14 fix round 2

Date: 2026-12-06

## User

You are re-reviewing a fix round. Verdict the finding and inspect the fix diff — nothing else.

Finding (Important): browserPrep pre-sized images using raw JPEG SOF dims (pre-EXIF-rotation) while createImageBitmap applies orientation 'from-image', so orientation 5-8 photos got stretched. Required: parse JPEG APP1 Exif Orientation (0x0112), both II and MM byte orders, bounds-checked; swap width/height for orientations 5-8 before computing the resize target; PNG must check IHDR chunk type; zero dims → null; tests for orientation 6 swap, orientation 1 no swap, truncated APP1 fallback without throwing.

Implementer report (fix 2 section at end): ~/dev/10pearls/challenges/bill-explainer/.superpowers/sdd/2026-12-05-bill-decoder/task-14-report.md
Fix base 152d3dc, head 81213a5. Diff: ~/dev/10pearls/challenges/bill-explainer/.superpowers/sdd/2026-12-05-bill-decoder/review-152d3dc..81213a5.diff
Controller already ran: full suite 272/272 pass, web build OK. Read once. Read-only. No API calls. Don't dispatch subagents. Check the TIFF IFD parse: offset arithmetic relative to TIFF header start, entry count bounds, value read for SHORT type in both byte orders.

Output: ADDRESSED / NOT ADDRESSED with file:line; New issues (Critical/Important/Minor); final line Verdict: All addressed | Open findings remain.

- tool `Bash`: cd ~/dev/10pearls/challenges/bill-explainer && cat .superpowers/sdd/2026-12-05-bill-decoder/review-152d3dc..81213a5.diff… [truncated 108 chars](Read fix diff and fix 2 report section)
  - result: # Review package: 152d3dc..81213a5 ## Commits 81213a5 fix(web): respect EXIF orientation when pre-sizing ## Files changed source/apps/web/src/lib/imageSize.ts | 43 +++++++++++++++++++++++++++++++--- source/apps/web/test/imageSize.test.ts | 39 ++++++++++++++++++++++++++++++ source/apps/web/test/ui.test.tsx | 1 + 3 files changed, 80 insertions(+), 3 deletions(-) ## Diff diff --git a/source/apps/web/src/lib/imageSize.ts b/source/apps/web/src/lib/imageSize.ts index 6b725d4..8fea292 100644 --- a/sour… [truncated 5971 chars]
- tool `Bash`: cd ~/dev/10pearls/challenges/bill-explainer && tail -n 40 .superpowers/sdd/2026-12-05-bill-decoder/task-14-report.md; ec… [truncated 1102 chars](Read report tail and probe Exif-then-XMP ordering)
  - result: # Task 14 report Status: DONE (live browser check pending, controller). - Core: new packages/core/src/llm/config.ts (env-agnostic spec parsing, buildProvider, buildProvidersFromEnv, buildAnswerProvidersFromEnv, timeoutFromEnv), re-exported; apps/cli/src/config.ts re-exports + keeps loadEnv/fetchTransport. - apps/web (@bill/web): Vite 8.4.1 + React 19.3.1 + Tailwind 4.3.5; server/llmProxy.ts (handleLlmRequest, 6 MB limit, 500/429/413/400/502 mapping, extract* -> extraction chain else answer chain… [truncated 2297 chars]
- tool `SubagentHandback`: 
  - result: {"success":true,"message":"Report delivered to your caller."}
