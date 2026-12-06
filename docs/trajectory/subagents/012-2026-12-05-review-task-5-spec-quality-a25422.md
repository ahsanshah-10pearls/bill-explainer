# Subagent 012: Review Task 5 (spec + quality)

Date: 2026-12-05

## User

You are reviewing one task's implementation: first spec compliance, then quality. Task-scoped gate.

## What Was Requested
Task brief: ~/dev/10pearls/challenges/bill-explainer/.superpowers/sdd/2026-12-05-bill-decoder/task-5-brief.md (Step 1 was done by the controller — skip it).
Binding controller decisions:
- core stays browser-safe: fetch, crypto.subtle sha256, base64 helper working in browser+Node; no Node-only imports in packages/core/src.
- Gemini: POST https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent with key in header x-goog-api-key (never URL); systemInstruction; contents parts text|inline_data{mime_type,data}; generationConfig.responseMimeType 'application/json' when json; tools→functionDeclarations, functionCall parts→toolCalls; usageMetadata; ignore parts with thought:true.
- OpenAI-compatible (OpenRouter https://openrouter.ai/api/v1, Groq https://api.groq.com/openai/v1): /chat/completions, Bearer, system+user content [text, image_url data URL], response_format json_object when json, tools/tool_calls.
- 429→RateLimitedError(retryAfterMs) from retry-after header, else Gemini RetryInfo.retryDelay, else 0; 5xx→retryable ModelError; other 4xx→non-retryable ModelError; network→retryable ModelError.
- Chain: ≤3 tries/provider, backoff max(retryAfter, 1000·2^n) for retryable errors, then next provider; MissingApiKeyError skips immediately; injectable sleep; throw last error if all fail.
- withCache key = sha256 of {promptVersion, model, system, parts (images hashed), tools}; chain.model = joined member models.
- withLog emits {ts, promptVersion, provider, model, ms, usage, ok, error?}, never image bytes or keys; response.model = actual answering model.
- fileCache(dir) in apps/cli/src/llm/fileCache.ts; memoryCache in core.
- buildProvidersFromEnv(env, transport) in apps/cli/src/config.ts: MODEL_PROVIDER, MODEL_NAME, FALLBACK_CHAIN split on FIRST ':' only (model ids like google/gemma-4-31b-it:free), keys GEMINI_API_KEY/OPENROUTER_API_KEY/GROQ_API_KEY; process.loadEnvFile; parsing unit-tested.
- ping.ts pings each provider individually; prints ok/fail lines, never keys.
- All public LLM types/fns exported from core index.

Global constraints: free LLM tiers only; API keys never committed, logged or shipped; no personal identifiers in logs.

## Implementer's claims
~/dev/10pearls/challenges/bill-explainer/.superpowers/sdd/2026-12-05-bill-decoder/task-5-report.md

## Diff
Base 7b92666, Head d57e9be. Diff file: ~/dev/10pearls/challenges/bill-explainer/.superpowers/sdd/2026-12-05-bill-decoder/review-7b92666..d57e9be.diff
Read once. One focused check per named risk. Read-only (do not modify files or git state). Don't re-run the suite unless a specific doubt needs one focused test; never run ping (it uses real keys/quota). Don't dispatch subagents. Verify claims against the diff. Named risks: base64 of large images (stack overflow with String.fromCharCode spread?), retry/backoff correctness and that non-retryable errors move to next provider, cache key determinism, response parsing when Gemini returns only thought parts or empty candidates (should be a ModelError, not crash), tool call round-trip shape usable by a later free-form answering loop.

## Output
Begin directly: ### Spec Compliance (✅/❌ file:line; ⚠️) / ### Strengths / ### Issues (Critical/Important/Minor with file:line, what, why, fix) / ### Assessment — Task quality: Approved | Needs fixes, 1-2 sentences.

- tool `Bash`: cd ~/dev/10pearls/challenges/bill-explainer/.superpowers/sdd/2026-12-05-bill-decoder/ && cat task-5-brief.md task-5-repo… [truncated 43 chars](Read brief, report, and diff size)
  - result: ### Task 5: LLM layer (providers, fallback, cache, log) **Files:** - Create: `source/packages/core/src/llm/{types.ts,errors.ts,gemini.ts,openaiCompat.ts,chain.ts,cache.ts,log.ts}` - Create: `docs/research/free-models.md` - Test: `source/packages/core/test/llm.test.ts` **Interfaces:** - Produces: - `type Part = { text: string } | { image: Uint8Array; mime: string }` - `type LlmRequest = { system: string; parts: Part[]; json?: boolean; tools?: ToolDef[]; promptVersion: string }` - `type LlmRespons… [truncated 3980 chars]
- tool `Read`: ~/dev/10pearls/challenges/bill-explainer/.superpowers/sdd/2026-12-05-bill-decoder/review-7b92666..d57e9be.diff
  - result: 1 # Review package: 7b92666..HEAD 2 3 ## Commits 4 d57e9be feat(core): llm adapter with fallback chain, cache and log 5 6 ## Files changed 7 source/apps/cli/src/config.ts | 52 +++++++ 8 source/apps/cli/src/dev/ping.ts | 13 ++ 9 source/apps/cli/src/llm/fileCache.ts | 19 +++ 10 source/apps/cli/test/config.test.ts | 37 +++++ 11 source/packages/core/src/index.ts | 1 + 12 source/packages/core/src/llm/cache.ts | 38 ++++++ 13 source/packages/core/src/llm/chain.ts | 34 +++++ 14 source/packages/core/src/… [truncated 32218 chars]
- tool `Bash`: cd ~/dev/10pearls/challenges/bill-explainer/source && grep -rn "from 'node:\|require(\|Buffer\|btoa" packages/core/src |… [truncated 81 chars](Check core for Node-only imports and engines)
  - result: packages/core/src/llm/http.ts:6:/** Uint8Array to base64 without Buffer/btoa so it runs in browser and Node. */ packages/core/src/llm/cache.ts:5: const buf = await crypto.subtle.digest('SHA-256', bytes as BufferSource); package.json:10: "engines": { package.json:11: "node": ">=22"
- tool `SubagentHandback`: 
  - result: {"success":true,"message":"Report delivered to your caller."}
