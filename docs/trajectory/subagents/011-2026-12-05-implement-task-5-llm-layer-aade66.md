# Subagent 011: Implement Task 5: LLM layer

Date: 2026-12-05

## User

You are implementing Task 5: LLM layer (providers, fallback, cache, log).

## Task Description
Read this first — it is your requirements, with the exact values to use verbatim: ~/dev/10pearls/challenges/bill-explainer/.superpowers/sdd/2026-12-05-bill-decoder/task-5-brief.md

**Step 1 (research + keys) is ALREADY DONE by the controller — skip it.** Results: ~/dev/10pearls/challenges/bill-explainer/docs/research/free-models.md (read it). Keys are set in `source/.env` (gitignored; never print, log, commit or echo key values).

## Context
TypeScript in `source/` (npm workspaces packages/* + apps/*, ESM, TS 7.0.2, Vitest 5.1.2, zod 4.6.7). Read ~/dev/10pearls/challenges/bill-explainer/CLAUDE.md. @bill/core (packages/core) must stay browser-safe: use only `fetch`, `crypto.subtle` (for sha256 — async; Node 22 has globalThis.crypto), `TextEncoder`, `btoa`-safe base64 (write a small Uint8Array→base64 helper that works in both). @bill/cli exists at apps/cli (tsx, index.ts with a check-submission command, src/io/csv.ts).

Provider decisions (binding):
- Gemini: POST `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, key in header `x-goog-api-key` (never in the URL). Body: `systemInstruction: {parts:[{text: system}]}`, `contents:[{role:'user', parts:[{text}|{inline_data:{mime_type, data: base64}}]}]`, `generationConfig.responseMimeType:'application/json'` when json:true. Tools → `tools:[{functionDeclarations:[...]}]`; parse `functionCall` parts into toolCalls. Usage from `usageMetadata.promptTokenCount/candidatesTokenCount`. Note: some models return "thought" parts — ignore parts with `thought: true` when building text.
- OpenAI-compatible (OpenRouter base `https://openrouter.ai/api/v1`, Groq base `https://api.groq.com/openai/v1`): POST `${baseUrl}/chat/completions`, `Authorization: Bearer`, messages [{role:'system'},{role:'user', content:[{type:'text'},{type:'image_url', image_url:{url:'data:<mime>;base64,...'}}]}], `response_format:{type:'json_object'}` when json:true, tools → OpenAI `tools` format; parse `tool_calls`.
- 429 → RateLimitedError(retryAfterMs) using `retry-after` header (seconds) if present, else Gemini's `RetryInfo.retryDelay` in the error body if present, else 0. 5xx → ModelError (retryable). 4xx other → ModelError (not retryable). Network failures → ModelError (retryable).
- Chain: up to 3 tries per provider with backoff max(retryAfter, 1000·2^n) for retryable errors; then next provider. MissingApiKeyError is not retried — skip to next provider. Make the sleep function injectable (opts.sleep) so tests don't actually wait. If all fail, throw the last error.
- withCache key = sha256 hex of JSON of {promptVersion, model, system, parts (images as sha256 of bytes), tools}. Note the chain's model varies — wrap each provider with the cache individually is NOT required; wrap the chain and use `p.model` of the chain (define chain.model as a joined string of member models). Simpler and deterministic.
- withLog emits `{ ts, promptVersion, provider, model, ms, usage, ok, error? }` — never image bytes, never keys. Response's `model` field is the actual provider model that answered.
- fileCache(dir) lives in apps/cli/src/llm/fileCache.ts (node fs, JSON files named by key). memoryCache() in core.
- Put a small `buildProvidersFromEnv(env: Record<string,string|undefined>, transport): Provider` in `apps/cli/src/config.ts` that reads MODEL_PROVIDER, MODEL_NAME, FALLBACK_CHAIN (comma list of `provider:model`, model may itself contain ':' e.g. `google/gemma-4-31b-it:free` — split only on the FIRST ':'), and GEMINI_API_KEY / OPENROUTER_API_KEY / GROQ_API_KEY, returning createChain(...). Load .env with Node's built-in `process.loadEnvFile` (Node 22) — no dotenv dep. Unit-test the FALLBACK_CHAIN parsing.
- Step 6 live smoke: `apps/cli/src/dev/ping.ts` runs from `source/` (loads source/.env) and pings each configured provider individually (not via the chain) with a text prompt, printing `ok <provider> <model>` or `fail <provider> <model> <ErrorClass>`. A free OpenRouter model may return 429 upstream — that's acceptable as long as the error classifies as RateLimitedError; report what you saw. Pinging must not print keys.
- Export all public LLM types/functions from core src/index.ts.

## Your Job
TDD (RED then GREEN) for steps 2-5, then step 6 live smoke, run `cd source && npm test && npm run typecheck`, commit with the brief's message + blank line + `Co-Authored-By: Claude Opus 5.5 <[redacted]>`. Repo ~/dev/10pearls/challenges/bill-explainer, branch feat/bill-decoder; don't switch branches or push; never stage source/.env. Never dispatch subagents/reviewers. Ask (NEEDS_CONTEXT) if unclear.

## Report
Full report to ~/dev/10pearls/challenges/bill-explainer/.superpowers/sdd/2026-12-05-bill-decoder/task-5-report.md (implemented, tests+results, TDD RED/GREEN evidence, live ping output, files, self-review, concerns). Reply ONLY (<15 lines): Status, commits, one-line test summary, concerns, report path.

- tool `Read`: ~/dev/10pearls/challenges/bill-explainer/.superpowers/sdd/2026-12-05-bill-decoder/task-5-brief.md
  - result: 1 ### Task 5: LLM layer (providers, fallback, cache, log) 2 3 **Files:** 4 - Create: `source/packages/core/src/llm/{types.ts,errors.ts,gemini.ts,openaiCompat.ts,chain.ts,cache.ts,log.ts}` 5 - Create: `docs/research/free-models.md` 6 - Test: `source/packages/core/test/llm.test.ts` 7 8 **Interfaces:** 9 - Produces: 10 - `type Part = { text: string } | { image: Uint8Array; mime: string }` 11 - `type LlmRequest = { system: string; parts: Part[]; json?: boolean; tools?: ToolDef[]; promptVersion: stri… [truncated 2599 chars]
- tool `Read`: ~/dev/10pearls/challenges/bill-explainer/docs/research/free-models.md
  - result: 1 # Free vision models: research notes (2026-12-05) 2 3 Rule: free tiers only. No card and no payment, ever. 4 5 ## Google AI Studio (Gemini API) 6 7 Sources: aistudio.google.com/docs/models, /docs/pricing, /docs/rate-limits, checked live on 2026-12-05. 8 9 | Model ID | Free tier? | Notes | 10 |---|---|---| 11 | `gemini-4-hydrogen` | Yes ("Free of charge" input and output) | Newest generation; text, image, PDF input. **Primary.** | 12 | `gemini-3.8-flash` | Yes | Previous-generation Flash. **Fir… [truncated 2638 chars]
- tool `Bash`: cd ~/dev/10pearls/challenges/bill-explainer/source && cat package.json packages/core/package.json apps/cli/package.json … [truncated 173 chars]
  - result: { "name": "bill-decoder", "private": true, "version": "0.1.0", "type": "module", "workspaces": [ "packages/*", "apps/*" ], "engines": { "node": ">=22" }, "scripts": { "test": "vitest run", "typecheck": "npm run typecheck --workspaces --if-present", "generate": "echo 'generate: not implemented yet' && exit 1", "eval": "echo 'eval: not implemented yet' && exit 1", "check-submission": "npm -w @bill/cli run check-submission --" }, "devDependencies": { "typescript": "7.0.2", "vitest": "5.1.2" } } { "… [truncated 1259 chars]
- tool `Bash`: cd ~/dev/10pearls/challenges/bill-explainer/source && cat apps/cli/src/index.ts | head -30; cat apps/cli/tsconfig.json p… [truncated 115 chars]
  - result: #!/usr/bin/env tsx import { parseArgs } from 'node:util'; import { resolve } from 'node:path'; import { checkSubmission } from './submission/check.js'; async function main(argv: string[]): Promise<number> { const [cmd, ...rest] = argv; if (cmd === 'check-submission') { const { values } = parseArgs({ args: rest, options: { root: { type: 'string' }, templates: { type: 'string' } } }); const base = process.env.INIT_CWD ?? process.cwd(); const root = resolve(base, values.root ?? '..'); const templat… [truncated 2919 chars]
- tool `Bash`: cd ~/dev/10pearls/challenges/bill-explainer/source/packages/core && mkdir -p src/llm && cat > test/llm.test.ts <<'EOF' i… [truncated 9213 chars]
  - result: ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[15/15]⎯ Test Files 1 failed (1) Tests 15 failed (15) Start at 23:06:57 Duration 185ms (import 53%, transform 37%, tests 8%, worker 2%)
- tool `Bash`: cd ~/dev/10pearls/challenges/bill-explainer/source/packages/core/src/llm && cat > types.ts <<'EOF' export type Part = { … [truncated 11381 chars]
  - result: RUN v5.1.2 ~/dev/10pearls/challenges/bill-explainer/source Test Files 1 passed (1) Tests 15 passed (15) Start at 23:07:24 Duration 194ms (import 44%, transform 43%, tests 11%, worker 2%) > npm run typecheck --workspaces --if-present > @bill/core@0.1.0 typecheck > tsc -p tsconfig.json > @bill/cli@0.1.0 typecheck > tsc -p tsconfig.json
- tool `Bash`: cd ~/dev/10pearls/challenges/bill-explainer/source/apps/cli && mkdir -p src/llm src/dev && cat > src/llm/fileCache.ts <<… [truncated 4641 chars]
  - result: RUN v5.1.2 ~/dev/10pearls/challenges/bill-explainer/source Test Files 7 passed (7) Tests 84 passed (84) Start at 23:07:38 Duration 518ms (import 38%, tests 34%, transform 26%, worker 2%) ok gemini gemini-4-hydrogen ok gemini gemini-3.8-flash fail openrouter google/gemma-4-31b-it:free RateLimitedError ok groq qwen/qwen3.8-27b M packages/core/src/index.ts ?? apps/cli/src/config.ts ?? apps/cli/src/dev/ ?? apps/cli/src/llm/ ?? apps/cli/test/config.test.ts ?? packages/core/src/llm/ ?? packages/core/t… [truncated 15 chars]
- tool `Bash`: git add source/packages source/apps && git commit -q -m "feat(core): llm adapter with fallback chain, cache and log Co-A… [truncated 1620 chars]
  - result: d57e9be feat(core): llm adapter with fallback chain, cache and log
- tool `SubagentHandback`: 
  - result: {"success":true,"message":"Report delivered to your caller."}
- tool `Bash`: cd ~/dev/10pearls/challenges/bill-explainer/source/packages/core/src/llm && python3 - <<'EOF' import re p='types.ts'; s=… [truncated 6563 chars]
  - result: openaiCompat.ts:49: messages: toMessages(req), gemini.ts:44: contents: toContents(req), import type { CacheStore, LlmRequest, Part, LlmResponse, Provider } from './types.js'; export async function sha256Hex(data: Uint8Array | string): Promise<string> { const bytes = typeof data === 'string' ? new TextEncoder().encode(data) : data; const buf = await crypto.subtle.digest('SHA-256', bytes as BufferSource);
## Assistant

Now tests: update existing toolCalls expectations and add new ones.

- tool `Bash`: cd ~/dev/10pearls/challenges/bill-explainer/source && python3 - <<'EOF' p='packages/core/test/llm.test.ts'; s=open(p).re… [truncated 4933 chars]
  - result: RUN v5.1.2 ~/dev/10pearls/challenges/bill-explainer/source Test Files 1 passed (1) Tests 21 passed (21) Start at 23:10:34 Duration 199ms (import 44%, transform 42%, tests 13%, worker 2%) Test Files 7 passed (7) Tests 90 passed (90) Start at 23:10:34 Duration 537ms (import 37%, tests 36%, transform 26%, worker 2%)
- tool `Bash`: git add source/packages source/apps && git commit -q -m "fix(core): fail on empty llm responses; support tool-call histo… [truncated 1140 chars]
  - result: bb9c7b9 fix(core): fail on empty llm responses; support tool-call history
- tool `SubagentHandback`: 
  - result: {"success":true,"message":"Report delivered to your caller."}
