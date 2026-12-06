# Subagent 043: Review Task 16 (spec + quality)

Date: 2026-12-06

## User

Review one task: spec compliance then quality. Task-scoped gate.

## What Was Requested
Brief: ~/dev/10pearls/challenges/bill-explainer/.superpowers/sdd/2026-12-05-bill-decoder/task-16-brief.md (Steps 1–2 + PWA/Vercel config only; deploy NOT part of this task).
Binding rulings: (1) proxy hardening: per-IP 30 req/10 min in-memory with pruning → 429 {error:'RateLimited', retryAfterMs}; raw-body 6 MB cap → 413; promptVersion allow-list (only bundle-known versions) else 400; field whitelist {system, parts, json, tools, promptVersion, history} — never spread body; bounds parts ≤4, history ≤20, system ≤20000 chars, text part ≤50000, image parts ≤2; ModelError 502 returns generic message, detail logged server-side. (2) WEB_EXTRACT_MODEL_PROVIDER / _MODEL_NAME / _FALLBACK_CHAIN and WEB_LLM_TIMEOUT_MS (default 45000) override only the web proxy extraction chain; unset → normal chain; unit tests; documented in .env.example. (3) Vercel function apps/web/api/llm.ts (Node) wrapping handleLlmRequest with process.env, raw body cap, x-forwarded-for ip; vercel.json (output dist, maxDuration 120). (4) PWA via vite-plugin-pwa exact-pinned, manifest "Bill Decoder", icons 192/512, service worker never caches /api/*. (5) "FPA"/"GST" labels. (6) 31st request → 429 test.
Global constraints: keys never in client bundle or committed; no personal identifiers in logs; exact dependency pins; core browser-safe.

## Implementer's claims
~/dev/10pearls/challenges/bill-explainer/.superpowers/sdd/2026-12-05-bill-decoder/task-16-report.md

## Diff
Base 8b44c45, Head 3f12611: ~/dev/10pearls/challenges/bill-explainer/.superpowers/sdd/2026-12-05-bill-decoder/review-8b44c45..3f12611.diff (very large due to lockfile and binary icons — skip those hunks; read the source files). Read-only; no API calls; don't deploy; don't dispatch subagents. Named risks: x-forwarded-for spoofing (take the right-most/first appropriately for Vercel), rate-limit map growth, scripts/bundleApi.mjs deleting files in the working tree on non-Vercel builds (must only run when VERCEL is set), whether server-side logging could print request bodies (bill images) or keys, service-worker caching of /api.

## Output
Begin directly: ### Spec Compliance (✅/❌ file:line; ⚠️) / ### Strengths / ### Issues (Critical/Important/Minor with file:line, what, why, fix) / ### Assessment — Task quality: Approved | Needs fixes, 1-2 sentences.

- tool `Bash`: git diff --stat 8b44c45 3f12611 | grep -v lock | head -60; cat .superpowers/sdd/2026-12-05-bill-decoder/task-16-report.m… [truncated 12 chars]
  - result: .gitignore | 1 + source/.env.example | 9 + source/apps/web/api/llm.ts | 32 + source/apps/web/index.html | 3 + source/apps/web/package.json | 8 +- source/apps/web/public/icon-192.png | Bin 0 -> 2131 bytes source/apps/web/public/icon-512.png | Bin 0 -> 8880 bytes source/apps/web/scripts/bundleApi.mjs | 16 + source/apps/web/scripts/makeIcons.mjs | 12 + source/apps/web/server/llmProxy.ts | 114 +- source/apps/web/src/lib/format.ts | 3 +- source/apps/web/src/lib/llmClient.ts | 1 + source/apps/web/test… [truncated 2612 chars]
- tool `Bash`: cd ~/dev/10pearls/challenges/bill-explainer/source/apps/web && cat server/llmProxy.ts api/llm.ts scripts/bundleApi.mjs v… [truncated 144 chars]
  - result: import { buildAnswerProvidersFromEnv, buildProvidersFromEnv, getPrompt, specsFromEnv, webExtractEnv, webTimeoutEnv, MissingApiKeyError, ModelError, RateLimitedError, type LlmRequest, type LlmResponse, type Part, type Provider, type Transport, } from '@bill/core'; /** Parts as sent over the wire: images are base64 strings. */ export type PartWire = { text: string } | { image: string; mime: string }; export type LlmRequestWire = Omit<LlmRequest, 'parts' | 'history'> & { parts: PartWire[]; history?… [truncated 13755 chars]
- tool `Bash`: cd ~/dev/10pearls/challenges/bill-explainer/source && grep -rn "key=\|x-goog-api-key\|throw new ModelError" packages/cor… [truncated 276 chars]
  - result: packages/core/src/llm/http.ts:54: throw new ModelError(`${label}: network error: ${e instanceof Error ? e.message : String(e)}`, true); packages/core/src/llm/http.ts:60: throw new ModelError(`${label}: invalid JSON in response`, true); packages/core/src/llm/http.ts:65: throw new ModelError(`${label}: HTTP ${res.status} ${text.slice(0, 200)}`, res.status >= 500, res.status); packages/core/src/llm/gemini.ts:49: const data = (await postJson(transport, url, { 'x-goog-api-key': [redacted] }, body, `g… [truncated 4848 chars]
- tool `SubagentHandback`: 
  - result: {"success":true,"message":"Report delivered to your caller."}
