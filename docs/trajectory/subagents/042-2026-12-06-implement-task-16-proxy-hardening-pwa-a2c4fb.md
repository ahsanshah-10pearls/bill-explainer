# Subagent 042: Implement Task 16: proxy hardening, PWA

Date: 2026-12-06

## User

You are implementing Task 16: Production proxy, PWA (code only — NOT the deploy).

## Task Description
Read this first: ~/dev/10pearls/challenges/bill-explainer/.superpowers/sdd/2026-12-05-bill-decoder/task-16-brief.md
Do Steps 1–2 and the PWA/Vercel config. Do NOT do Step 3–4 (creating keys/projects, `vercel` deploy, live URL check) — those need the user and the controller does them.

## Context
npm workspaces in `source/` (ESM, TS 7.0.2, Vitest 5.1.2). Read ~/dev/10pearls/challenges/bill-explainer/CLAUDE.md. `source/apps/web` (@bill/web, Vite 8 + React 19 + Tailwind 4). The proxy core is `apps/web/server/llmProxy.ts` exporting `handleLlmRequest(req: {body, ip}, env)` → {status, body}; it builds provider chains from env via core's `buildProvidersFromEnv` / `buildAnswerProvidersFromEnv` (packages/core/src/llm/config.ts) and routes promptVersion 'extract*' → extraction chain, else → answer chain. The Vite dev middleware loads it with ssrLoadModule (core's `.js` specifiers break static import in vite.config). The web client posts to `/api/llm` (src/lib/llmClient.ts).

## Binding controller rulings (from reviews + live check)
1. Proxy hardening (review finding, Important): (a) per-IP rate limit 30 requests / 10 min (in-memory Map, prune old entries) → 429 `{error:'RateLimited', retryAfterMs}`; (b) body byte cap enforced on the raw request (6 MB) → 413; (c) promptVersion allow-list: only versions that exist in the prompt bundle (`getPrompt` succeeds; i.e. extract.*, answer.*, explain.*) else 400; (d) field whitelist: build the LlmRequest from {system, parts, json, tools, promptVersion, history} only — never spread the body; (e) bounds: parts ≤ 4, history ≤ 20 turns, system ≤ 20000 chars, text part ≤ 50000 chars, image parts ≤ 2; (f) ModelError 502 responses return a generic message ("The AI service failed; please retry.") and log the detail server-side only.
2. Interactive speed (live check): extraction through the proxy took ~2.5 min because gemini-4-hydrogen hangs until the 60 s timeout before falling back. Add optional env overrides for the web proxy's extraction chain: WEB_EXTRACT_MODEL_PROVIDER, WEB_EXTRACT_MODEL_NAME, WEB_EXTRACT_FALLBACK_CHAIN (same format as FALLBACK_CHAIN), and WEB_LLM_TIMEOUT_MS (default 45000). When unset, use the normal extraction chain. Implement via core's config builder (e.g. `buildProvidersFromEnv(env, transport, { prefix: 'WEB_EXTRACT_' })` or a small helper) with unit tests. Document them in source/.env.example (append a "Web app" section) and append to source/.env WITHOUT printing it: WEB_EXTRACT_MODEL_PROVIDER=gemini, WEB_EXTRACT_MODEL_NAME=gemini-3.5-flash-lite, WEB_EXTRACT_FALLBACK_CHAIN=gemini:gemini-3.8-flash, WEB_LLM_TIMEOUT_MS=45000.
3. Vercel function: `source/apps/web/api/llm.ts` (Node runtime) wrapping handleLlmRequest with `process.env`, reading the raw body with the byte cap, x-forwarded-for for ip. `source/apps/web/vercel.json` (build command, output dist, function config: maxDuration 120). If importing core from the function needs bundling config, add it and verify `npx tsc` / a local invocation test (call the exported handler with a mock req/res) works.
4. PWA: vite-plugin-pwa (exact-pinned) — manifest name "Bill Decoder", short_name "Bill Decoder", theme color matching the app, icons (generate simple PNG icons 192/512 with sharp from an SVG in a small script, commit the PNGs), offline shell; ensure /api/* is never cached by the service worker (navigateFallbackDenylist /^\/api\//, no runtime caching for /api).
5. UI polish: charge/tax type labels display as "FPA", "GST" (and "ED" not needed — "Electricity duty" fine); add a capitalization map for types.
6. Rate-limit test per brief (31st request from same IP within 10 min → 429).

## Your Job
TDD (RED then GREEN), `cd source && npm install && npm test && npm run typecheck && npm -w @bill/web run build`. Commit (brief's message + blank line + `Co-Authored-By: Claude Opus 5.5 <[redacted]>`). Repo ~/dev/10pearls/challenges/bill-explainer, branch feat/bill-decoder; don't switch branches/push; never stage source/.env, .cache, logs, output/. No live API calls. Never dispatch subagents/reviewers. Ask (NEEDS_CONTEXT) if unclear.

## Report
Full report to ~/dev/10pearls/challenges/bill-explainer/.superpowers/sdd/2026-12-05-bill-decoder/task-16-report.md. Reply ONLY (<15 lines): Status, commits, one-line test summary, build result, what the controller must do to deploy, concerns, report path.

- tool `Read`: ~/dev/10pearls/challenges/bill-explainer/.superpowers/sdd/2026-12-05-bill-decoder/task-16-brief.md
  - result: 1 ### Task 16: Production proxy, PWA and deploy 2 3 **Files:** 4 - Create: `source/apps/web/api/llm.ts` (Vercel function wrapping `handleLlmRequest`), `source/apps/web/vercel.json` 5 - Modify: `vite.config.ts` (add `vite-plugin-pwa` with manifest name "Bill Decoder", icons and offline shell) 6 - Test: `source/apps/web/test/llmProxy.test.ts` (add rate-limit test) 7 8 - [ ] **Step 1:** Write a test: the 31st request from the same IP within 10 minutes returns 429 (limit: 30 per 10 min per IP, kept … [truncated 512 chars]
- tool `Bash`: cd ~/dev/10pearls/challenges/bill-explainer/source && git status --short | head; ls apps/web apps/web/server apps/web/sr… [truncated 134 chars]
  - result: M ../.DS_Store apps/web: dist index.html node_modules package.json public server src test tsconfig.json vite.config.ts apps/web/server: llmProxy.ts apps/web/src: App.tsx components index.css lib main.tsx screens apps/web/src/lib: browserPrep.ts errors.ts format.ts imageSize.ts llmClient.ts retry.ts import { buildAnswerProvidersFromEnv, buildProvidersFromEnv, specsFromEnv, MissingApiKeyError, ModelError, RateLimitedError, type LlmRequest, type LlmResponse, type Part, type Provider, type Transport… [truncated 8285 chars]
- tool `Bash`: cd ~/dev/10pearls/challenges/bill-explainer/source && cat apps/web/test/llmProxy.test.ts; ls apps/web/test apps/web/publ… [truncated 449 chars]
  - result: Exit code 1 import { describe, expect, it } from 'vitest'; import { handleLlmRequest, MAX_BODY_BYTES } from '../server/llmProxy'; const body = { system: 's', parts: [{ text: 'hi' }], promptVersion: 'extract.v2' }; describe('handleLlmRequest', () => { it('returns MissingApiKey when no key is configured', async () => { const r = await handleLlmRequest({ body, ip: '1.1.1.1' }, {}); expect(r.status).toBe(500); expect((r.body as { error: string }).error).toBe('MissingApiKey'); }); it('rejects bodies … [truncated 2352 chars]
- tool `Bash`: cd ~/dev/10pearls/challenges/bill-explainer/source && grep -rn "getPrompt" packages/core/src | grep -v generated | head … [truncated 297 chars]
  - result: packages/core/src/explain/lineItems.ts:4:import { getPrompt } from '../prompts/index.js'; packages/core/src/explain/lineItems.ts:18: const prompt = getPrompt('explain', deps.promptVersion); packages/core/src/answer/freeform.ts:4:import { getPrompt } from '../prompts/index.js'; packages/core/src/answer/freeform.ts:38: const prompt = getPrompt('answer', deps.promptVersion); packages/core/src/answer/batch.ts:4:import { getPrompt } from '../prompts/index.js'; apps/web/src/App.tsx:24: const r = await… [truncated 2130 chars]
- tool `Bash`: cd ~/dev/10pearls/challenges/bill-explainer/source && cat packages/core/src/index.ts; cat apps/web/src/lib/llmClient.ts … [truncated 237 chars]
  - result: export const VERSION = '0.1.0'; export * from './schema/index.js'; export * from './normalize/index.js'; export * from './csv/index.js'; export * from './llm/index.js'; export * from './image/index.js'; export * from './prompts/index.js'; export * from './extract/index.js'; export * from './eval/index.js'; export * from './facts/index.js'; export * from './answer/index.js'; export * from './generate/index.js'; export * from './explain/lineItems.js'; import { MissingApiKeyError, ModelError, RateL… [truncated 2352 chars]
- tool `Bash`: cd ~/dev/10pearls/challenges/bill-explainer/source && ls packages/core/test | head -30; grep -rln "specsFromEnv" package… [truncated 11 chars]
  - result: answer.test.ts csv.test.ts explain.test.ts extract.test.ts facts fixtures grounding.test.ts llm.test.ts normalize.test.ts schema.test.ts score.test.ts smoke.test.ts
## Assistant

Tests first.

- tool `Bash`: cd ~/dev/10pearls/challenges/bill-explainer/source && head -12 packages/core/test/llm.test.ts && cat > packages/core/tes… [truncated 4478 chars]
  - result: import { describe, expect, it } from 'vitest'; import { createGemini, createOpenAICompat, createChain, withCache, withLog, memoryCache, MissingApiKeyError, RateLimitedError, ModelError, postJson, type Transport, type LlmRequest, type LogEntry, type Provider, } from '../src/index.js'; type Call = { url: string; init: RequestInit }; function fake(responses: (Response | Error)[]): Transport & { calls: Call[] } { const calls: Call[] = []; let i = 0; return {
- tool `Bash`: cd ~/dev/10pearls/challenges/bill-explainer/source && npx vitest run packages/core/test/webEnv.test.ts 2>&1 | tail -8; c… [truncated 65 chars]
  - result: ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[3/3]⎯ Test Files 1 failed (1) Tests 3 failed (3) Start at 13:18:51 Duration 465ms (import 86%, transform 12%, tests 1%) ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[7/7]⎯ Test Files 1 failed (1) Tests 10 failed (10) Start at 13:18:52 Duration 497ms (import 81%, transform 18%, tests 1%)
## Assistant

RED. Implement core helpers and proxy.

- tool `Bash`: cd ~/dev/10pearls/challenges/bill-explainer/source && cat >> packages/core/src/llm/config.ts <<'EOF' type Env = Record<s… [truncated 6897 chars]
  - result: RUN v5.1.2 ~/dev/10pearls/challenges/bill-explainer/source/apps/web stderr | test/llmProxy.test.ts > hardening > rejects unknown prompt versions [llm proxy] ModelError: No providers configured ❯ test/llmProxy.test.ts (10 tests | 1 failed) 24ms ❯ hardening (6) × rejects unknown prompt versions 3ms ⎯⎯⎯⎯⎯⎯⎯ Failed Tests 1 ⎯⎯⎯⎯⎯⎯⎯ FAIL test/llmProxy.test.ts > hardening > rejects unknown prompt versions AssertionError: expected 502 to be 500 // Object.is equality - Expected + Received - 500 + 502 ❯ t… [truncated 564 chars]
- tool `Bash`: cd ~/dev/10pearls/challenges/bill-explainer/source/apps/web && sed -i "s/promptVersion: 'explain.v2' })).status).toBe(50… [truncated 3413 chars]
  - result: sed: 2: "test/llmProxy.test.ts ": undefined label 'est/llmProxy.test.ts' sed: 1: "src/lib/llmClient.ts ": unterminated substitute pattern (eval):3: no such file or directory: apps/web/test/vercelApi.test.ts RUN v5.1.2 ~/dev/10pearls/challenges/bill-explainer/source/apps/apps/web No test files found, exiting with code 1 include: **/*.{test,spec}.?(c|m)[jt]s?(x) exclude: **/node_modules/**, **/.git/**
- tool `Bash`: cd ~/dev/10pearls/challenges/bill-explainer/source && ls apps; rm -rf apps/apps; git status --short
  - result: apps cli web M ../.DS_Store M apps/web/server/llmProxy.ts M apps/web/test/llmProxy.test.ts M packages/core/src/llm/config.ts ?? packages/core/test/webEnv.test.ts
## Assistant

Redo from `source/`.

- tool `Bash`: cd ~/dev/10pearls/challenges/bill-explainer/source && sed -i '' "s/promptVersion: 'explain.v2' })).status).toBe(500)/pro… [truncated 3462 chars]
  - result: 2: MissingApiKeyError, ModelError, RateLimitedError, RequestTimeoutError, toBase64, 34: case 'RateLimited': 35: case 'RateLimitedError': throw new RateLimitedError(err.retryAfterMs ?? 30_000, msg); RUN v5.1.2 ~/dev/10pearls/challenges/bill-explainer/source/apps/web Test Files 9 passed (9) Tests 45 passed (45) Start at 13:19:37 Duration 1.82s (import 58%, transform 20%, environment 15%, tests 7%)
- tool `Bash`: cd ~/dev/10pearls/challenges/bill-explainer/source && ls node_modules/.bin | grep -iE "esbuild|rolldown|tsx|vite"; ls no… [truncated 148 chars]
  - result: esbuild rolldown tsx vite vitest esbuild rolldown sharp version = '2.0.0' peerDependencies = { vite: '^3.1.0 || ^4.0.0 || ^5.0.0 || ^6.0.0 || ^7.0.0 || ^8.0.0', 'workbox-build': '^7.4.1', 'workbox-window': '^7.4.1', '@vite-pwa/assets-generator': '^1.0.0 || ^2.0.0' } v22.23.4
- tool `Bash`: cd ~/dev/10pearls/challenges/bill-explainer/source && node_modules/.bin/esbuild --version; npm view workbox-build versio… [truncated 213 chars]
  - result: 0.28.2 7.4.1 To address all issues (including breaking changes), run: npm audit fix --force Run `npm audit` for details. diff --git a/source/apps/web/package.json b/source/apps/web/package.json index 1ee85c6..f402de9 100644 --- a/source/apps/web/package.json +++ b/source/apps/web/package.json @@ -22,7 +22,12 @@ "@types/react": "19.3.3", "@types/react-dom": "19.3.0", "@vitejs/plugin-react": "6.3.1", + "esbuild": "0.28.2", "jsdom": "31.0.1", - "vite": "8.4.1" + "sharp": "0.35.6", + "vite": "8.4.1"… [truncated 91 chars]
## Assistant

Now icons script, PWA config, vercel build script, UI labels.

- tool `Bash`: cd ~/dev/10pearls/challenges/bill-explainer/source/apps/web && mkdir -p scripts && cat > scripts/makeIcons.mjs <<'EOF' /… [truncated 3569 chars]
  - result: Exit code 1 icon-192.png icon-512.png samples /** Exact decimals for tables, e.g. "1,054.00". */ export function amount(n: number | null | undefined): string { return n == null ? '—' : n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); } export const label = (s: string): string => s.replace(/_/g, ' ').replace(/^./, (c) => c.toUpperCase());
- tool `Bash`: cd ~/dev/10pearls/challenges/bill-explainer/source/apps/web && cat > test/format.test.ts <<'EOF' import { describe, expe… [truncated 1620 chars]
  - result: return n == null ? '—' : n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); } -export const label = (s: string): string => s.replace(/_/g, ' ').replace(/^./, (c) => c.toUpperCase()); +const ACRONYMS: Record<string, string> = { fpa: 'FPA', gst: 'GST' }; +export const label = (s: string): string => ACRONYMS[s] ?? s.replace(/_/g, ' ').replace(/^./, (c) => c.toUpperCase()); Run `npm audit` for details. RUN v5.1.2 ~/dev/10pearls/challenges/bill-explainer/source Test Fi… [truncated 956 chars]
- tool `Bash`: cd ~/dev/10pearls/challenges/bill-explainer/source/apps/web && S=/private/tmp/claude-502/-~-<user>-dev-10pearls-challeng… [truncated 746 chars]
  - result: ...xplainer/3daef64d-b69f-4157-8a80-2919ef0992dc/scratchpad/llm.mjs 2.1mb ⚠️ ⚡ Done in 71ms 500 {"error":"MissingApiKey","message":"The server has no API key configured."} M .DS_Store M .gitignore M source/.env.example M source/apps/web/index.html M source/apps/web/package.json M source/apps/web/server/llmProxy.ts M source/apps/web/src/lib/format.ts M source/apps/web/src/lib/llmClient.ts M source/apps/web/test/llmProxy.test.ts M source/apps/web/tsconfig.json M source/apps/web/vite.config.ts M so… [truncated 349 chars]
## Assistant

Bundled handler works. Commit and write report.

- tool `Bash`: git add .gitignore source/.env.example source/apps/web source/package-lock.json source/packages/core && git reset -q sou… [truncated 2699 chars]
  - result: 3f12611 feat(web): vercel proxy, rate limit, pwa
- tool `SubagentHandback`: 
  - result: {"success":true,"message":"Report delivered to your caller."}
- tool `Bash`: cd ~/dev/10pearls/challenges/bill-explainer/source && grep -rn "CALCULATE_TOOL" packages/core/src | head -5; grep -n "in… [truncated 148 chars]
  - result: packages/core/src/answer/freeform.ts:13:export const CALCULATE_TOOL: ToolDef = { packages/core/src/answer/freeform.ts:56: ...(final ? {} : { tools: [CALCULATE_TOOL] }), packages/core/src/answer/freeform.ts:72: ...(turns.length ? { tools: [CALCULATE_TOOL] } : {}), 18- | { role: 'assistant'; text?: string; toolCalls?: ToolCall[] } 19- | { role: 'tool'; results: ToolResult[] }; 20:export interface LlmRequest { 21- system: string; 22- /** Earlier turns; `parts` stays the newest user turn. */ 23- his… [truncated 978 chars]
- tool `Bash`: cd ~/dev/10pearls/challenges/bill-explainer/source/apps/web && sed -n 1,16p ../../packages/core/src/llm/types.ts; git mv… [truncated 2033 chars]
  - result: export type Part = { text: string } | { image: Uint8Array; mime: string }; export interface ToolDef { name: string; description: string; /** JSON-schema object describing the arguments. */ parameters: Record<string, unknown>; } export interface ToolCall { id: string; name: string; args: unknown; /** Opaque Gemini thought signature; must be echoed back with the call. */ thoughtSignature?: string; } export interface ToolResult { id: string; name: string; result: unknown } export type Turn = { "$sc… [truncated 1393 chars]
- tool `Bash`: cd ~/dev/10pearls/challenges/bill-explainer/source/apps/web && python3 - <<'EOF' p='server/llmProxy.ts' s=open(p).read()… [truncated 6881 chars]
  - result: > @bill/web@0.1.0 bundle:api > node scripts/bundleApi.mjs wrote api/llm.js │ 108 │ }); │ │ │ ╰─ `}` expected ─────╯ Plugin: vite:oxc File: ~/dev/10pearls/challenges/bill-explainer/source/apps/web/test/llmProxy.test.ts ❯ transformWithOxc ../../node_modules/vite/dist/node/chunks/node.js:7061:19 ❯ TransformPluginContext.transform ../../node_modules/vite/dist/node/chunks/node.js:7135:26 ❯ TransformPluginContext.<anonymous> ../../node_modules/vite/dist/node/chunks/node.js:34638:27 ❯ EnvironmentPlugin… [truncated 1092 chars]
## Assistant

My test splice cut too much; inspect.

- tool `Bash`: cd ~/dev/10pearls/challenges/bill-explainer/source/apps/web && sed -n 56,75p test/llmProxy.test.ts
  - result: const t = { text: 'x' }; expect((await ok({ parts: [t, t, t, t, t] })).status).toBe(400); expect((await ok({ system: 'x'.repeat(20_001) })).status).toBe(400); expect((await ok({ parts: [{ text: 'x'.repeat(50_001) }] })).status).toBe(400); const img = { image: 'AAAA', mime: 'image/png' }; expect((await ok({ parts: [img, img, img] })).status).toBe(400); expect((await ok({ history: Array.from({ length: 21 }, () => ({ role: 'model', text: 'x' })) })).status).toBe(400); }); it('returns a generic mess… [truncated 698 chars]
- tool `Bash`: cd ~/dev/10pearls/challenges/bill-explainer/source/apps/web && sed -i '75a });' test/llmProxy.test.ts && cd ../.. && npm… [truncated 153 chars]
  - result: sed: 2: "test/llmProxy.test.ts ": undefined label 'est/llmProxy.test.ts' test/llmProxy.test.ts(109,1): error TS1005: '}' expected. npm error Lifecycle script `typecheck` failed with error: npm error code 1 npm error path ~/dev/10pearls/challenges/bill-explainer/source/apps/web npm error workspace @bill/web@0.1.0 npm error location ~/dev/10pearls/challenges/bill-explainer/source/apps/web npm error command failed npm error command sh -c tsc -p tsconfig.json npm error location ~/dev/10pearls/challe… [truncated 393 chars]
- tool `Bash`: cd ~/dev/10pearls/challenges/bill-explainer/source && python3 - <<'EOF' p='apps/web/test/llmProxy.test.ts' L=open(p).rea… [truncated 206 chars]
  - result: Test Files 31 passed (31) Tests 333 passed (333) files generated dist/sw.js dist/workbox-9c191d2f.js
- tool `Bash`: git add .gitignore source/apps/web && git status --short | grep -E "dist|\.env$"; git commit -q -m "fix(web): prebuilt v… [truncated 1138 chars]
  - result: bc95c86 fix(web): prebuilt vercel function; validate tools and history
- tool `SubagentHandback`: 
  - result: {"success":true,"message":"Report delivered to your caller."}
