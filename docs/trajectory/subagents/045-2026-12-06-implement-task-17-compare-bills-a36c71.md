# Subagent 045: Implement Task 17: compare bills

Date: 2026-12-06

## User

You are implementing Task 17: Compare two bills (stretch).

Read this first — it is your requirements: ~/dev/10pearls/challenges/bill-explainer/.superpowers/sdd/2026-12-05-bill-decoder/task-17-brief.md

## Context
npm workspaces in `source/` (ESM, TS 7.0.2, Vitest 5.1.2). Read ~/dev/10pearls/challenges/bill-explainer/CLAUDE.md. Core types: Level1 (packages/core/src/schema), charges/taxes `{type, amount}[]`. Test fixture packages/core/test/fixtures/ke0008.ts (ExtendedBill). Web app `source/apps/web` (React 19 + Tailwind 4): screens Upload/BillView/Ask/Batch, wired in src/App.tsx; formatting helpers incl. type labels ("FPA"/"GST") in src/lib/format.ts; browserPrep + browserProvider + extractBill for reading a bill (see how Upload/BillView do it).

## Rulings
- `diffBills(a, b)` in packages/core/src/compare/diff.ts, exported from core: numeric Level 1 fields → {field, a, b, delta: b−a rounded 2dp, or null if either null}; non-numeric fields (provider, tariff, dates, bill_month) → delta null. Plus `diffByType(a.charges, b.charges)` and for taxes: sum amounts per type on each side → [{type, a, b, delta}] covering the union of types (missing side = 0? NO — missing side = null and delta null, so absence is visible).
- Compare screen: entry from BillView ("Compare with another bill") — the current bill is A; the user uploads/picks B (samples allowed); shows both images (small) and a table of fields with deltas, highlighting increases (red) / decreases (green) for amounts and units; stacked on mobile (375px), side-by-side on desktop. No LLM calls other than extracting bill B.
- Also re-run `npm -w @bill/web run bundle:api` ONLY if your changes touch server/ or core code used by the proxy and the apiBundle test fails; commit the regenerated api/llm.js if so.

## Your Job
TDD (RED then GREEN), `cd source && npm test && npm run typecheck && npm -w @bill/web run build`. Commit (brief's message + blank line + `Co-Authored-By: Claude Opus 5.5 <[redacted]>`). Repo ~/dev/10pearls/challenges/bill-explainer, branch feat/bill-decoder; don't switch branches/push; never stage source/.env, .cache, logs, output/. No live API calls. Never dispatch subagents/reviewers.

## Report
Full report to ~/dev/10pearls/challenges/bill-explainer/.superpowers/sdd/2026-12-05-bill-decoder/task-17-report.md. Reply ONLY (<15 lines): Status, commits, one-line test summary, build result, concerns, report path.

- tool `Read`: ~/dev/10pearls/challenges/bill-explainer/.superpowers/sdd/2026-12-05-bill-decoder/task-17-brief.md
  - result: 1 ### Task 17: Compare two bills (stretch) 2 3 **Files:** 4 - Create: `src/screens/Compare.tsx`, `source/packages/core/src/compare/diff.ts` 5 - Test: `source/packages/core/test/compare.test.ts` 6 7 **Interfaces:** 8 - Produces: `diffBills(a: Level1, b: Level1): { field: string; a: unknown; b: unknown; delta: number|null }[]`, plus a charges and taxes diff by type. 9 10 - [ ] **Step 1:** Write a test: KE_0008 vs a copy with units 200 gives a `units_consumed` delta of 49, and a charges diff covers… [truncated 232 chars]
- tool `Bash`: cd ~/dev/10pearls/challenges/bill-explainer/source && ls apps/web/src apps/web/src/* packages/core/src packages/core/src… [truncated 60 chars]
  - result: apps/web/src/App.tsx apps/web/src/index.css apps/web/src/main.tsx apps/web/src: App.tsx components index.css lib main.tsx screens apps/web/src/components: ChargesTable.tsx ErrorBanner.tsx HistoryChart.tsx LineItemExplain.tsx Readings.tsx SummaryCards.tsx TaxesTable.tsx Warnings.tsx apps/web/src/lib: browserPrep.ts errors.ts format.ts imageSize.ts llmClient.ts retry.ts apps/web/src/screens: Ask.tsx Batch.tsx BillView.tsx Upload.tsx packages/core/src: answer csv eval explain extract facts generate… [truncated 2803 chars]
- tool `Bash`: cd ~/dev/10pearls/challenges/bill-explainer/source && cat apps/web/src/screens/BillView.tsx apps/web/src/lib/format.ts p… [truncated 228 chars]
  - result: import { useState } from 'react'; import type { ExtendedBill } from '@bill/core'; import { SummaryCards } from '../components/SummaryCards'; import { ChargesTable } from '../components/ChargesTable'; import { TaxesTable } from '../components/TaxesTable'; import { Readings } from '../components/Readings'; import { Warnings } from '../components/Warnings'; import { HistoryChart } from '../components/HistoryChart'; import { LineItemExplain } from '../components/LineItemExplain'; import { Ask } from… [truncated 9292 chars]
- tool `Bash`: cd ~/dev/10pearls/challenges/bill-explainer/source && sed -n 1,50p apps/web/test/batch.test.tsx; sed -n 40,200p apps/web… [truncated 77 chars]
  - result: // @vitest-environment jsdom import { afterEach, describe, expect, it, vi } from 'vitest'; import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'; import { level1Csv, level2Csv, nullLevel1, RateLimitedError, STANDARD_QUESTIONS, UNREADABLE_ANSWER, type ExtendedBill, type ImagePrep, type Provider, } from '@bill/core'; import { Batch } from '../src/screens/Batch'; import { withRateLimitRetry } from '../src/lib/retry'; import { ke0008 } from './fixture'; afterEach(() =>… [truncated 3409 chars]
## Assistant

Write the core test and implementation.

- tool `Bash`: cd ~/dev/10pearls/challenges/bill-explainer/source && mkdir -p packages/core/src/compare && cat > packages/core/test/com… [truncated 3779 chars]
  - result: RUN v5.1.2 ~/dev/10pearls/challenges/bill-explainer/source Test Files 1 passed (1) Tests 5 passed (5) Start at 13:25:38 Duration 478ms (import 85%, transform 13%, tests 1%) apps/web/test/fixture.ts // @vitest-environment jsdom import { afterEach, describe, expect, it, vi } from 'vitest'; import { cleanup, fireEvent, render, screen } from '@testing-library/react'; import { RateLimitedError } from '@bill/core'; import { Upload } from '../src/screens/Upload'; import { BillView } from '../src/screen… [truncated 1046 chars]
- tool `Bash`: cd ~/dev/10pearls/challenges/bill-explainer/source/apps/web && grep -n "llm\|prep" src/screens/Batch.tsx | head -8; cat … [truncated 7013 chars]
  - result: 7:import { browserProvider } from '../lib/llmClient'; 15:export function Batch({ llm = browserProvider, prep = browserPrep, onBack }: { llm?: Provider; prep?: ImagePrep; onBack?: () => void }) { 63: const retrying = withRateLimitRetry(llm, { onWait: setWait }); 65: const r = await generateRows(bills, templates, { llm: retrying, prep }, (p) => { import { useEffect, useState } from 'react'; import { describeError } from '../lib/errors'; export function ErrorBanner({ error, onRetry }: { error: unkn… [truncated 313 chars]
- tool `Bash`: cd ~/dev/10pearls/challenges/bill-explainer/source/apps/web && python3 - <<'EOF' p='src/screens/Compare.tsx' s=open(p).r… [truncated 1253 chars]
  - result: > bill-decoder@0.1.0 test > vitest run RUN v5.1.2 ~/dev/10pearls/challenges/bill-explainer/source Test Files 33 passed (33) Tests 340 passed (340) Start at 13:26:03 Duration 4.94s (import 80%, environment 8%, tests 7%, transform 5%) Isolate 33 workers spawned · ~210ms startup each (spawn + environment, per file) at least ~561ms faster with isolate: false — reuses workers across files instead of one per file > @bill/cli@0.1.0 typecheck > tsc -p tsconfig.json > @bill/web@0.1.0 typecheck > tsc -p t… [truncated 331 chars]
## Assistant

All green (apiBundle passed, no regen needed).

- tool `Bash`: git add source/apps/web/src source/apps/web/test/compare.test.tsx source/packages/core/src source/packages/core/test/com… [truncated 908 chars]
  - result: 88017fa feat: compare two bills
- tool `SubagentHandback`: 
  - result: {"success":true,"message":"Report delivered to your caller."}
- tool `Bash`: cd ~/dev/10pearls/challenges/bill-explainer/source && grep -rn "toLevel1\|LEVEL1_KEYS" packages/core/src | head -5
  - result: packages/core/src/answer/common.ts:2:import { toLevel1 } from '../schema/index.js'; packages/core/src/answer/common.ts:10:export const billContext = (b: ExtendedBill) => ({ bill: toLevel1(b), history: b.history, extras: b.extras }); packages/core/src/answer/grounding.ts:2:import { toLevel1 } from '../schema/index.js'; packages/core/src/answer/grounding.ts:30: collect(toLevel1(b), pool); packages/core/src/schema/index.ts:8:export function toLevel1(b: ExtendedBill): Level1 {
## Assistant

Tests first.

- tool `Bash`: cd ~/dev/10pearls/challenges/bill-explainer/source && python3 - <<'EOF' p='packages/core/test/compare.test.ts' s=open(p)… [truncated 1945 chars]
  - result: ❯ |@bill/core| test/compare.test.ts (6 tests | 1 failed) 6ms × only emits Level 1 fields, never history or extras 3ms ❯ |@bill/web| test/compare.test.tsx (4 tests | 2 failed) 1105ms × shows no history/extras rows and colors only money and units 46ms × shows an error when a sample fails to load 1029ms ⎯⎯⎯⎯⎯⎯⎯ Failed Tests 3 ⎯⎯⎯⎯⎯⎯⎯ FAIL |@bill/web| test/compare.test.tsx > Compare > shows no history/extras rows and colors only money and units FAIL |@bill/web| test/compare.test.tsx > Compare > show… [truncated 166 chars]
- tool `Bash`: cd ~/dev/10pearls/challenges/bill-explainer/source && python3 - <<'EOF' p='packages/core/src/compare/diff.ts' s=open(p).… [truncated 2027 chars]
  - result: Test Files 33 passed (33) Tests 343 passed (343) dist/sw.js dist/workbox-9c191d2f.js
- tool `Bash`: git add source/apps/web source/packages/core/src source/packages/core/test && git status --short | grep -v "^[AM] " ; gi… [truncated 696 chars]
  - result: M .DS_Store c9770c6 fix(web): compare only Level 1 fields; handle sample load errors
- tool `SubagentHandback`: 
  - result: {"success":true,"message":"Report delivered to your caller."}
