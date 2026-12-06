# Subagent 015: Review Task 6 (spec + quality)

Date: 2026-12-05

## User

You are reviewing one task's implementation: first spec compliance, then quality. Task-scoped gate.

## What Was Requested
Task brief: ~/dev/10pearls/challenges/bill-explainer/.superpowers/sdd/2026-12-05-bill-decoder/task-6-brief.md
Controller decisions: ImagePrep interface in packages/core/src/image/types.ts exported from core index (core browser-safe, no Node imports); reuse existing UnreadableImageError from core llm/errors (don't redefine); sharp exact-pinned in @bill/cli; sharp input errors mapped to UnreadableImageError; tests resolve image paths relative to the test file.
Global constraints: images sent to free LLM tiers; longest side ≤ 2000, JPEG ~85% quality, EXIF orientation applied, no upscaling.

## Implementer's claims
~/dev/10pearls/challenges/bill-explainer/.superpowers/sdd/2026-12-05-bill-decoder/task-6-report.md

## Diff
Base bb9c7b9, Head 0a8ec29. Diff file: ~/dev/10pearls/challenges/bill-explainer/.superpowers/sdd/2026-12-05-bill-decoder/review-bb9c7b9..0a8ec29.diff (includes lockfile; skim). Read once. One focused check per named risk. Read-only. Don't re-run the suite unless a specific doubt needs one focused test. Don't dispatch subagents. Verify claims against the diff. Named risks: width/height returned must be of the OUTPUT image (after rotate+resize), not the input metadata; Uint8Array vs Buffer return type compatibility with core's Part image type.

## Output
Begin directly: ### Spec Compliance (✅/❌ file:line; ⚠️) / ### Strengths / ### Issues (Critical/Important/Minor with file:line, what, why, fix) / ### Assessment — Task quality: Approved | Needs fixes, 1-2 sentences.

- tool `Bash`: cd ~/dev/10pearls/challenges/bill-explainer/.superpowers/sdd/2026-12-05-bill-decoder; cat task-6-brief.md | head -80; gr… [truncated 121 chars]
  - result: ### Task 6: Image preprocessing **Files:** - Create: `source/packages/core/src/image/types.ts`, `source/apps/cli/src/image/sharp.ts` - Browser implementation comes in Task 14. - Test: `source/apps/cli/test/image.test.ts` **Interfaces:** - Produces: - `interface ImagePrep { prepare(bytes: Uint8Array, mime: string): Promise<{ bytes: Uint8Array; mime: 'image/jpeg'; width: number; height: number }> }` - `sharpPrep: ImagePrep` - Throws `UnreadableImageError` for non-images. - [ ] **Step 1:** Write te… [truncated 11935 chars]
- tool `Bash`: cd ~/dev/10pearls/challenges/bill-explainer/source/packages/core/src; cat image/types.ts image/index.ts; grep -n image i… [truncated 147 chars]
  - result: export interface PreparedImage { bytes: Uint8Array; mime: 'image/jpeg'; width: number; height: number; } export interface ImagePrep { prepare(bytes: Uint8Array, mime: string): Promise<PreparedImage>; } export * from './types.js'; 6:export * from './image/index.js'; llm/errors.ts:26:export class UnreadableImageError extends Error { llm/errors.ts:29: this.name = 'UnreadableImageError'; llm/types.ts:1:export type Part = { text: string } | { image: Uint8Array; mime: string }; llm/types.ts-2-export i… [truncated 266 chars]
## Assistant

Part image is Uint8Array, compatible. The `info` from `toBuffer({resolveWithObject})` describes the output.

- tool `SubagentHandback`: 
  - result: {"success":true,"message":"Report delivered to your caller."}
