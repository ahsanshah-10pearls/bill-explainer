# Subagent 031: Implement Task 14: web app core

Date: 2026-12-05

## User

You are implementing Task 14: Web app (upload, bill view, local LLM proxy).

## Task Description
Read this first — it is your requirements, with the exact values to use verbatim: ~/dev/10pearls/challenges/bill-explainer/.superpowers/sdd/2026-12-05-bill-decoder/task-14-brief.md

## Context
TypeScript npm workspaces in `source/` (packages/core, apps/cli; ESM, TS 7.0.2, Vitest 5.1.2 using test.projects ['packages/*','apps/*'] in source/vitest.config.ts). Read ~/dev/10pearls/challenges/bill-explainer/CLAUDE.md. You create `source/apps/web` as workspace `@bill/web` (Vite + React + TS + Tailwind, current stable versions exact-pinned; jsdom + @testing-library/react for tests). Core (@bill/core, browser-safe) exports: extractBill, answerStandard, answerFreeform, routeQuestion, computeFacts, toLevel1, Level1/ExtendedBill types, level1Csv/level2Csv/parse*Template, llm types (Provider, LlmRequest {system, parts: ({text}|{image: Uint8Array; mime})[], json?, tools?, promptVersion, history?}, LlmResponse), createChain, buildProvider helpers live in CLI config.ts (Node). Error classes: MissingApiKeyError, RateLimitedError(retryAfterMs), ModelError, SchemaInvalidError, UnreadableImageError, RequestTimeoutError. Image: `ImagePrep` interface + `targetLongSide(longSide)` + IMAGE_LIMITS in core image/types.ts.

## Binding controller rulings
- browserPrep MUST use core's `targetLongSide` (upscale small images to 1600 long side, cap 2000), JPEG ~0.85 via canvas; `createImageBitmap` failure → UnreadableImageError with the brief's message.
- The proxy needs provider-building logic that today lives in apps/cli/src/config.ts (Node: process.env, loadEnvFile). Move the env-agnostic pieces (spec parsing, buildProvider for gemini/openrouter/groq, buildProvidersFromEnv(env, transport), buildAnswerProvidersFromEnv(env, transport), timeoutFromEnv) into core as `packages/core/src/llm/config.ts` taking a plain `env: Record<string,string|undefined>` object (no process access), re-export from core, and make apps/cli/src/config.ts a thin wrapper (keep its existing exports and tests passing). This lets the web proxy (and the Vercel function in Task 16) reuse it.
- LLM wire format: `LlmRequestWire` = LlmRequest with images as base64 strings ({image: string(base64), mime}) and history passed through; response = LlmResponse JSON. Errors returned as `{ error: '<ErrorClassName>', message, retryAfterMs? }` with status 500 (MissingApiKey), 429 (RateLimited), 413 (too large), 400 (bad request), 502 (ModelError/Timeout). browserProvider maps them back to the same core error classes.
- handleLlmRequest picks the chain by promptVersion: names starting with 'extract' → extraction chain (buildProvidersFromEnv); everything else → answer chain (buildAnswerProvidersFromEnv). No server-side cache needed. Body limit 6 MB.
- Vite dev: mount handleLlmRequest as middleware at POST /api/llm; env loaded server-side from `source/.env` (use Vite's loadEnv with prefix '' pointed at the source/ dir, or process.loadEnvFile) — NEVER expose keys to the client bundle (no VITE_ prefixed keys). Add a test asserting the built client code doesn't reference GEMINI_API_KEY (or at least that no `import.meta.env` key vars are used in src/).
- Sample bills: copy the 5 training images into apps/web/public/samples/ (only training, not test). 
- Root script in source/package.json: "dev:web": "npm -w @bill/web run dev".
- UI: clean, readable, mobile-first (works at 375px). Upload → shows image + "Reading your bill…" progress → BillView. Errors inline with retry. Use Tailwind. Format PKR as "Rs 3,430" for summary cards (whole rupees as printed) and exact decimals in tables.
- Step 4 browser check: run the dev server via the preview tooling if available to you, otherwise `npm -w @bill/web run build` must succeed and you report that the manual check is pending (the controller will do the live browser check). Don't burn Gemini quota on repeated live extractions (quota resets 13:00 PKT; flash-lite has quota — at most 1 live extraction).

## Your Job
TDD (RED then GREEN), `cd source && npm install && npm test && npm run typecheck && npm -w @bill/web run build`. Commit (brief's message + blank line + `Co-Authored-By: Claude Opus 5.5 <[redacted]>`). Repo ~/dev/10pearls/challenges/bill-explainer, branch feat/bill-decoder; don't switch branches/push; never stage source/.env, .cache, logs, output/. Never print keys. Never dispatch subagents/reviewers. Ask (NEEDS_CONTEXT) if unclear.

## Report
Full report to ~/dev/10pearls/challenges/bill-explainer/.superpowers/sdd/2026-12-05-bill-decoder/task-14-report.md. Reply ONLY (<15 lines): Status, commits, one-line test summary, build result, concerns, report path.

- tool `Bash`: cd ~/dev/10pearls/challenges/bill-explainer; cat .superpowers/sdd/2026-12-05-bill-decoder/task-14-brief.md; cat CLAUDE.m… [truncated 91 chars]
  - result: ### Task 14: Web app (upload, bill view and local LLM proxy) **Files:** - Create: `source/apps/web/` (Vite React TS + Tailwind) - Create: `src/lib/{browserPrep.ts,llmClient.ts,errors.ts}`, `src/screens/{Upload.tsx,BillView.tsx}`, `src/components/{SummaryCards,ChargesTable,TaxesTable,Readings,Warnings,ErrorBanner}.tsx` - Create: `source/apps/web/server/llmProxy.ts` (shared handler) and `vite.config.ts` (mounts the handler as dev middleware at `/api/llm`) - Test: `source/apps/web/test/*.test.tsx` … [truncated 5956 chars]
- tool `Bash`: cd ~/dev/10pearls/challenges/bill-explainer/source; cat package.json vitest.config.ts tsconfig.base.json apps/cli/packag… [truncated 262 chars]
  - result: { "name": "bill-decoder", "private": true, "version": "0.1.0", "type": "module", "workspaces": [ "packages/*", "apps/*" ], "engines": { "node": ">=22" }, "scripts": { "pretest": "npm -w @bill/core run bundle-prompts", "test": "vitest run", "typecheck": "npm run typecheck --workspaces --if-present", "generate": "npm -w @bill/cli run generate --", "eval": "npm -w @bill/cli run eval --", "check-submission": "npm -w @bill/cli run check-submission --" }, "devDependencies": { "typescript": "7.0.2", "v… [truncated 6182 chars]
- tool `Bash`: cd ~/dev/10pearls/challenges/bill-explainer/source; cat apps/cli/test/config.test.ts | head -30; ls ../data/train ../dat… [truncated 334 chars]
  - result: import { describe, expect, it } from 'vitest'; import { parseFallbackChain, specsFromEnv, buildProvidersFromEnv, buildAnswerProvidersFromEnv } from '../src/config.js'; import { fileCache } from '../src/llm/fileCache.js'; import { mkdtempSync } from 'node:fs'; import { tmpdir } from 'node:os'; import { join } from 'node:path'; describe('FALLBACK_CHAIN parsing', () => { it('splits on the first colon only', () => { expect(parseFallbackChain('gemini:gemini-3.8-flash,openrouter:google/gemma-4-31b-it:… [truncated 4298 chars]
- tool `Bash`: cd ~/dev/10pearls/challenges/bill-explainer/source; cat packages/core/src/extract/extract.ts | head -60; cat eval/ground… [truncated 299 chars]
  - result: import { z } from 'zod'; import { ExtendedBillSchema, Level1Schema, type ExtendedBill } from '../schema/index.js'; import { normalizeRawBill, providerFromBillId } from '../normalize/index.js'; import { SchemaInvalidError } from '../llm/errors.js'; import type { LlmRequest, Part, Provider } from '../llm/types.js'; import type { ImagePrep } from '../image/index.js'; import { getPrompt } from '../prompts/index.js'; import { checkConsistency, checksRun, fieldsFor, type ConsistencyIssue } from './con… [truncated 8242 chars]
- tool `Bash`: cd ~/dev/10pearls/challenges/bill-explainer/source; grep -n "export async function extractBill" -A12 packages/core/src/e… [truncated 555 chars]
  - result: 100:export async function extractBill(input: ExtractInput, deps: ExtractDeps): Promise<ExtractResult> { 101- const prompt = getPrompt('extract', deps.promptVersion); 102- const img = await deps.prep.prepare(input.bytes, input.mime); 103- const image: Part = { image: img.bytes, mime: img.mime }; 104- const hint = input.billId ? ` Provider: ${providerFromBillId(input.billId)}.` : ''; 105- const userParts: Part[] = [{ text: `Extract this bill as JSON.${hint}` }, image]; 106- const base: LlmRequest … [truncated 2827 chars]
- tool `Bash`: cd ~/dev/10pearls/challenges/bill-explainer/source/packages/core && python3 - <<'E' src=open('../../apps/cli/src/config.… [truncated 880 chars]
  - result: import type { Provider, Transport } from './types.js'; import { createChain } from './chain.js'; import { createGemini } from './gemini.js'; import { createOpenAICompat } from './openaiCompat.js'; export interface ProviderSpec { provider: string; model: string } /** Split on the FIRST ':' only: model ids may contain ':' (e.g. `...:free`). */ ../../apps/cli/src/index.ts:8:import { buildAnswerProvidersFromEnv, buildProvidersFromEnv, fetchTransport, loadEnv } from './config.js'; ../../apps/cli/src/… [truncated 335 chars]
## Assistant

Now the web app scaffold. Write files.

- tool `Bash`: cd ~/dev/10pearls/challenges/bill-explainer/source && mkdir -p apps/web/{src/{lib,screens,components},server,test,public… [truncated 1303 chars]
- tool `Bash`: cd ~/dev/10pearls/challenges/bill-explainer/source && python3 - <<'E' import json p=json.load(open('package.json'));p['s… [truncated 132 chars]
  - result: npm warn Ignoring workspaces for specified package(s) 8.0.0
  - result: (Bash completed with no output)
- tool `Bash`: cd ~/dev/10pearls/challenges/bill-explainer/source/apps/web && sed -i '/jest-dom/d;/user-event/d' package.json && cat > … [truncated 7876 chars]
  - result: sed: 1: "package.json ": extra characters at the end of p command
- tool `Bash`: cd ~/dev/10pearls/challenges/bill-explainer/source/apps/web && sed -i '' '/jest-dom/d;/user-event/d' package.json && sed… [truncated 96 chars]
  - result: "react": "19.3.1", "react-dom": "19.3.1" }, "devDependencies": { "@tailwindcss/vite": "4.3.5", "@testing-library/react": "16.3.3", "@types/node": "22.20.7", "@types/react": "19.3.3", "@types/react-dom": "19.3.0", "@vitejs/plugin-react": "6.3.1", "jsdom": "31.0.1", "vite": "8.4.1" } } browserProvider.test.ts llmProxy.test.ts noKeys.test.ts ui.test.tsx
- tool `Bash`: cd ~/dev/10pearls/challenges/bill-explainer/source/apps/web && cat > test/fixture.ts <<'E' import { readFileSync } from … [truncated 301 chars]
  - result: index.html package.json public server src test tsconfig.json vite.config.ts 29 packages are looking for funding run `npm fund` for details found 0 vulnerabilities │ ╰─────────── Module not found. ───╯ at aggregateBindingErrorsIntoJsError (file://~/dev/10pearls/challenges/bill-explainer/source/node_modules/rolldown/dist/shared/error-z4CTM_u3.mjs:110:18) at unwrapBindingResult (file://~/dev/10pearls/challenges/bill-explainer/source/node_modules/rolldown/dist/shared/error-z4CTM_u3.mjs:78:128) at #b… [truncated 1044 chars]
## Assistant

RED (modules missing). Now implement. Proxy first.

- tool `Bash`: cd ~/dev/10pearls/challenges/bill-explainer/source/apps/web && cat > server/llmProxy.ts <<'E' import { buildAnswerProvid… [truncated 5995 chars]
  - result: 6-/** Uint8Array to base64 without Buffer/btoa so it runs in browser and Node. */ 7:export function toBase64(bytes: Uint8Array): string { 8- let out = ''; 9- for (let i = 0; i < bytes.length; i += 3) { 10- const a = bytes[i]!; 11- const b = bytes[i + 1]; 12- const c = bytes[i + 2]; 13- out += B64[a >> 2]! + B64[((a & 3) << 4) | ((b ?? 0) >> 4)]!; 14- out += b === undefined ? '=' : B64[((b & 15) << 2) | ((c ?? 0) >> 6)]!; 15- out += c === undefined ? '=' : B64[c & 63]!;
- tool `Bash`: cd ~/dev/10pearls/challenges/bill-explainer/source/apps/web && cat > src/lib/browserPrep.ts <<'E' import { UnreadableIma… [truncated 12902 chars]
  - result: run `npm fund` for details found 0 vulnerabilities failed to load config from ~/dev/10pearls/challenges/bill-explainer/source/apps/web/vite.config.ts ⎯⎯⎯⎯⎯⎯⎯ Startup Error ⎯⎯⎯⎯⎯⎯⎯⎯ AggregateError: Failed to initialize projects. There were errors during projects setup. See below for more details. at resolveDeclaredProjectEntries (file://~/dev/10pearls/challenges/bill-explainer/source/node_modules/vitest/dist/chunks/index.6pLw0FLK.js:7193:27) at async resolveProjectEntries (file://~/dev/10pearls/c… [truncated 1739 chars]
- tool `Bash`: cd ~/dev/10pearls/challenges/bill-explainer/source/apps/web && python3 - <<'E' s=open('vite.config.ts').read() s=s.repla… [truncated 560 chars]
  - result: > bill-decoder@0.1.0 test > vitest run RUN v5.1.2 ~/dev/10pearls/challenges/bill-explainer/source ❯ |@bill/web| test/ui.test.tsx (0 test) ⎯⎯⎯⎯⎯⎯ Failed Suites 1 ⎯⎯⎯⎯⎯⎯⎯ FAIL |@bill/web| test/ui.test.tsx [ apps/web/test/ui.test.tsx ] TypeError: The URL must be of scheme file ❯ test/fixture.ts:5:3 3| 4| export const ke0008 = JSON.parse( 5| readFileSync(new URL('../../../eval/ground-truth/KESC_0008.json', im… | ^ 6| ) as ExtendedBill; 7| ❯ test/ui.test.tsx:9:1 ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[1/1]⎯ Test Fi… [truncated 139 chars]
## Assistant

Under jsdom import.meta.url isn't a file URL; use a relative JSON import.

- tool `Bash`: cd ~/dev/10pearls/challenges/bill-explainer/source/apps/web && cat > test/fixture.ts <<'E' import type { ExtendedBill } … [truncated 349 chars]
  - result: × renders the KE_0008 fixture 55ms ⎯⎯⎯⎯⎯⎯⎯ Failed Tests 1 ⎯⎯⎯⎯⎯⎯⎯ FAIL |@bill/web| test/ui.test.tsx > BillView > renders the KE_0008 fixture AssertionError: expected [ <tr><th …(1)></th> …(1)</tr>, …(7) ] to have a length of 7 but got 8 - Expected + Received - 7 + 8 ❯ test/ui.test.tsx:42:88 40| render(<BillView bill={ke0008} warnings={[]} imageUrl="blob:x" onR… 41| expect(screen.getAllByText('Rs 3,430').length).toBeGreaterThan(0); 42| expect(within(screen.getByRole('table', { name: 'Charges' }))… [truncated 1750 chars]
- tool `Bash`: cd ~/dev/10pearls/challenges/bill-explainer/source/apps/web && sed -i '' "s#import { defineConfig, loadEnv, type Plugin … [truncated 846 chars]
  - result: RUN v5.1.2 ~/dev/10pearls/challenges/bill-explainer/source Test Files 20 passed (20) Tests 265 passed (265) Start at 00:33:57 Duration 3.18s (import 83%, tests 8%, transform 6%, environment 3%) dist/assets/index-CyO5jC_A.js 992.31 kB │ gzip: 286.94 kB [plugin builtin:vite-reporter] (!) Some chunks are larger than 500 kB after minification. Consider: - Using dynamic import() to code-split the application - Use build.rolldownOptions.output.codeSplitting to improve chunking: https://rolldown.rs/ref… [truncated 127 chars]
- tool `Bash`: cd ~/dev/10pearls/challenges/bill-explainer/source && grep -c "GEMINI_API_KEY" apps/web/dist/assets/*.js; (npm -w @bill/… [truncated 251 chars]
  - result: 0 {"error":"BadRequest","message":"Malformed request."} 200 M source/apps/cli/src/config.ts M source/package-lock.json M source/package.json M source/packages/core/src/llm/index.ts ?? source/apps/web/ ?? source/packages/core/src/llm/config.ts
- tool `Bash`: git add source && git status --short | grep -v "^A\|^M" ; git status --short | grep -E "dist|\.env"; git commit -q -m "f… [truncated 1423 chars]
  - result: 439893c feat(web): upload and bill view with local llm proxy
- tool `SubagentHandback`: 
  - result: {"success":true,"message":"Report delivered to your caller."}
- tool `Bash`: cd ~/dev/10pearls/challenges/bill-explainer/source/apps/web && cat > src/lib/imageSize.ts <<'E' /** Read width/height fr… [truncated 4689 chars]
  - result: RUN v5.1.2 ~/dev/10pearls/challenges/bill-explainer/source Test Files 4 passed (4) Tests 15 passed (15) Start at 12:58:40 Duration 1.14s (import 68%, environment 19%, transform 7%, tests 5%) test/ui.test.tsx(71,31): error TS2493: Tuple type '[]' of length '0' has no element at index '1'. npm error Lifecycle script `typecheck` failed with error: npm error code 1 npm error path ~/dev/10pearls/challenges/bill-explainer/source/apps/web npm error workspace @bill/web@0.1.0 npm error location ~/dev/10p… [truncated 201 chars]
## Assistant

Fix the tuple typing in the test.

- tool `Bash`: cd ~/dev/10pearls/challenges/bill-explainer/source && sed -i '' "s/const cib = vi.fn(async () => { throw new Error('stop… [truncated 969 chars]
  - result: Test Files 20 passed (20) Tests 268 passed (268) Start at 12:58:49 Duration 3.15s (import 84%, tests 9%, transform 4%, environment 3%) ✓ built in 171ms 152d3dc fix(web): bounded-memory image prep
- tool `SubagentHandback`: 
  - result: {"success":true,"message":"Report delivered to your caller."}
- tool `Bash`: cd ~/dev/10pearls/challenges/bill-explainer/source/apps/web && cat > src/lib/imageSize.ts <<'E' /** EXIF orientation (1-… [truncated 4502 chars]
  - result: RUN v5.1.2 ~/dev/10pearls/challenges/bill-explainer/source Test Files 5 passed (5) Tests 19 passed (19) Start at 13:00:02 Duration 943ms (import 67%, environment 16%, transform 9%, tests 6%, worker 1%)
- tool `Bash`: git add source/apps/web && git commit -q -m "fix(web): respect EXIF orientation when pre-sizing Co-Authored-By: Claude O… [truncated 519 chars]
  - result: 81213a5 fix(web): respect EXIF orientation when pre-sizing
- tool `SubagentHandback`: 
  - result: {"success":true,"message":"Report delivered to your caller."}
- tool `Bash`: cd ~/dev/10pearls/challenges/bill-explainer/source/apps/web && python3 - <<'E' s=open('src/lib/imageSize.ts').read() s=s… [truncated 2575 chars]
  - result: 5: if (t + 8 > lim) return null; 7: && b[start + 4] === 0 && b[start + 5] === 0)) return null; 9: if (!le && !(b[t] === 0x4d && b[t + 1] === 0x4d)) return null; 16: if (ifd < 0) return null; 18: if (count < 0) return null; 27: return null; 39: if (!(b[12] === 0x49 && b[13] === 0x48 && b[14] === 0x44 && b[15] === 0x52)) return null; 58: return null; RUN v5.1.2 ~/dev/10pearls/challenges/bill-explainer/source Test Files 5 passed (5) Tests 20 passed (20) Start at 13:01:16 Duration 946ms (import 69%,… [truncated 990 chars]
## Assistant

The signature replace didn't match; fix and amend.

- tool `Bash`: cd ~/dev/10pearls/challenges/bill-explainer/source/apps/web && sed -i '' 's/end: number): number {/end: number): number … [truncated 270 chars]
  - result: /** EXIF orientation (1-8) from an APP1 segment starting at `start` (the TIFF data follows "Exif\0\0"). Bounds-checked. */ function exifOrientation(b: Uint8Array, start: number, end: number): number | null { const lim = Math.min(end, b.length); Tests 20 passed (20) 1d6d673 fix(web): keep Exif orientation across later APP1 segments
- tool `SubagentHandback`: 
  - result: {"success":true,"message":"Report delivered to your caller."}
