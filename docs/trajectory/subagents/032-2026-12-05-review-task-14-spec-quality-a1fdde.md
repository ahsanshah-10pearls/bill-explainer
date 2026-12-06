# Subagent 032: Review Task 14 (spec + quality)

Date: 2026-12-05

## User

You are reviewing one task's implementation: first spec compliance, then quality. Task-scoped gate.

## What Was Requested
Task brief: ~/dev/10pearls/challenges/bill-explainer/.superpowers/sdd/2026-12-05-bill-decoder/task-14-brief.md
Binding controller rulings: browserPrep uses core targetLongSide (1600 min, 2000 max long side), canvas JPEG ~0.85, createImageBitmap failure → UnreadableImageError with brief message. Env-agnostic provider config moved to packages/core/src/llm/config.ts (plain env object, no process access), re-exported; apps/cli/src/config.ts thin wrapper keeping exports/tests. Wire format: images base64 in LlmRequestWire; errors {error: ClassName, message, retryAfterMs?} with status 500 MissingApiKey, 429 RateLimited, 413 too large, 400 bad request, 502 ModelError/Timeout; browserProvider maps back to core error classes. handleLlmRequest picks extraction chain for promptVersion starting 'extract', else answer chain; body limit 6 MB. Vite dev middleware POST /api/llm; env server-side from source/.env; never expose keys to client (test). Training samples only in public/samples. Root script dev:web. Mobile-first UI, inline errors with retry, Tailwind; summary cards "Rs 3,430", tables exact decimals.
Global constraints: API keys never shipped in browser bundle or committed; no personal identifiers; app must show the bill image and Level 1 fields readably; errors handled clearly (unreadable image, missing key, model error).

## Implementer's claims
~/dev/10pearls/challenges/bill-explainer/.superpowers/sdd/2026-12-05-bill-decoder/task-14-report.md

## Diff
Base ca17953, Head 439893c. Diff: ~/dev/10pearls/challenges/bill-explainer/.superpowers/sdd/2026-12-05-bill-decoder/review-ca17953..439893c.diff (large: lockfile + sample images; skip binary/lockfile hunks). Read once. One focused check per named risk. Read-only. No API calls. Don't dispatch subagents. Named risks: key leakage (any env forwarded to client, error messages echoing keys/URLs with keys), proxy as an open relay (it accepts arbitrary system prompts and forwards to providers — note for Task 16 rate limiting), CORS/same-origin, canvas memory on huge phone photos, base64 encoding of large images in the browser (stack overflow with spread?).

## Output
Begin directly: ### Spec Compliance (✅/❌ file:line; ⚠️) / ### Strengths / ### Issues (Critical/Important/Minor with file:line, what, why, fix) / ### Assessment — Task quality: Approved | Needs fixes, 1-2 sentences.

- tool `Bash`: cd ~/dev/10pearls/challenges/bill-explainer/.superpowers/sdd/2026-12-05-bill-decoder; wc -l review-ca17953..439893c.diff… [truncated 152 chars]
  - result: 3020 review-ca17953..439893c.diff ### Task 14: Web app (upload, bill view and local LLM proxy) **Files:** - Create: `source/apps/web/` (Vite React TS + Tailwind) - Create: `src/lib/{browserPrep.ts,llmClient.ts,errors.ts}`, `src/screens/{Upload.tsx,BillView.tsx}`, `src/components/{SummaryCards,ChargesTable,TaxesTable,Readings,Warnings,ErrorBanner}.tsx` - Create: `source/apps/web/server/llmProxy.ts` (shared handler) and `vite.config.ts` (mounts the handler as dev middleware at `/api/llm`) - Test: … [truncated 5535 chars]
- tool `Bash`: cd ~/dev/10pearls/challenges/bill-explainer/.superpowers/sdd/2026-12-05-bill-decoder; sed -n 45,124p review-ca17953..439… [truncated 148 chars]
  - result: diff --git a/source/apps/cli/src/config.ts b/source/apps/cli/src/config.ts index 04932f8..ea2e0bf 100644 --- a/source/apps/cli/src/config.ts +++ b/source/apps/cli/src/config.ts @@ -1,70 +1,16 @@ -import { - createChain, createGemini, createOpenAICompat, - type Provider, type Transport, -} from '@bill/core'; - -export interface ProviderSpec { provider: string; model: string } +import type { Transport } from '@bill/core'; -/** Split on the FIRST ':' only: model ids may contain ':' (e.g. `...:free`… [truncated 15787 chars]
- tool `Bash`: cd ~/dev/10pearls/challenges/bill-explainer/.superpowers/sdd/2026-12-05-bill-decoder; sed -n 611,716p review-ca17953..43… [truncated 313 chars]
  - result: diff --git a/source/apps/web/src/screens/BillView.tsx b/source/apps/web/src/screens/BillView.tsx new file mode 100644 index 0000000..bb6fee3 --- /dev/null +++ b/source/apps/web/src/screens/BillView.tsx @@ -0,0 +1,34 @@ +import { useState } from 'react'; +import type { ExtendedBill } from '@bill/core'; +import { SummaryCards } from '../components/SummaryCards'; +import { ChargesTable } from '../components/ChargesTable'; +import { TaxesTable } from '../components/TaxesTable'; +import { Readings } … [truncated 5987 chars]
- tool `Bash`: cd ~/dev/10pearls/challenges/bill-explainer/source; sed -n 1,30p packages/core/src/llm/http.ts; grep -n "ModelError(" pa… [truncated 104 chars]
  - result: import { ModelError, RateLimitedError, RequestTimeoutError } from './errors.js'; import type { Transport } from './types.js'; const B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz[redacted]+/'; /** Uint8Array to base64 without Buffer/btoa so it runs in browser and Node. */ export function toBase64(bytes: Uint8Array): string { let out = ''; for (let i = 0; i < bytes.length; i += 3) { const a = bytes[i]!; const b = bytes[i + 1]; const c = bytes[i + 2]; out += B64[a >> 2]! + B64[((a & 3… [truncated 2057 chars]
## Assistant

### Spec Compliance
- ✅ `llmProxy.ts:35-66`: `handleLlmRequest` has the specified signature. It picks the extraction chain when `promptVersion` starts with `extract` and the answer chain otherwise. Status mapping is 500 MissingApiKey, 429 RateLimited (with `retryAfterMs`), 413, 400, and 502 for ModelError and unknown errors. It builds the chain server-side from env. The body limit is 6 MB.
- ⚠️ `llmProxy.ts:51`: the 413 check uses `JSON.stringify(body).length` (characters, after parse), as the report says. The raw 9 MB guard in `vite.config.ts:9` sits in front of it, so this is acceptable. Task 16 should enforce the real byte limit at the platform level.
- ⚠️ Timeout is not mapped to 502 with its own name. `ModelError` subclasses keep `e.name` (`llmProxy.ts:65`), and `llmClient.ts:35` maps `RequestTimeoutError` back. This works only if `RequestTimeoutError` extends `ModelError` and sets `name`. I did not confirm that.
- ✅ `config.ts` (core): env-agnostic config is moved to core and re-exported, and the CLI wrapper keeps `loadEnv`, `fetchTransport` and its exports.
- ✅ `browserPrep.ts:5-31`: uses `targetLongSide`, JPEG quality 0.85, and `createImageBitmap` failure throws `UnreadableImageError` with the HEIC message.
- ✅ `vite.config.ts:14-39`: POST `/api/llm` middleware with env loaded server-side from `source/.env`. `loadEnv(mode, dir, '')` is not exposed to the client because it is not put through `define` or `VITE_`.
- ✅ `noKeys.test.ts` covers the client source, and the report says the built bundle was checked for `GEMINI_API_KEY`.
- ✅ `Upload.tsx:13-59`: `capture="environment"`, drag-and-drop, sample buttons, and the exact NOT_IMAGE text.
- ✅ Samples are the 5 training images in `public/samples`. The `dev:web` script is in the root package.json (not inspected line by line).
- ⚠️ I did not verify the UI test details (`Rs 3,430`, charges 6 rows, taxes 3 rows, retry countdown). The report claims 265 tests pass, and I did not re-run them.

### Strengths
- Keys are sent upstream only in headers (Gemini uses `x-goog-api-key`, not a URL query), so URL-with-key leakage in error messages does not occur.
- `toBase64` is a plain loop with string concatenation (`http.ts:7-18`), so there is no `String.fromCharCode(...spread)` stack overflow. It is the same code on both sides, and the server decodes with a loop.
- The proxy has no CORS headers, so it is same-origin only.
- The middleware caps the raw body before parsing and uses a `tooBig` flag, so it stops buffering.
- Object URLs are revoked in a cleanup effect.
- Error messages are friendly and each case is mapped.

### Issues
**Critical:** none.

**Important**
1. `llmProxy.ts:47-61` and `vite.config.ts:19`: the proxy is an open relay. The client controls `system`, `parts`, `history` and `promptVersion` (and any other field via `...body`), and the server forwards them to paid and free-tier providers. The `ip` argument is accepted but unused. This is dev-only today. Task 16 must add per-IP rate limiting, a hard body cap enforced at the platform, an allow-list of `promptVersion` values, and a field whitelist instead of spreading `...body`. It should also bound `parts` and `history` counts and the `system` length.
2. `browserPrep.ts:13`: `createImageBitmap(blob)` fully decodes the original, for example a 48 MP phone photo of roughly 190 MB of RGBA, before downscaling. That can OOM or fail on low-end phones. Fix: pass `{ resizeWidth, resizeHeight, resizeQuality: 'high' }`, which needs the dimensions first (or use a two-step approach). At minimum, catch the failure. Today a decode failure is already mapped to `UnreadableImageError`, but an OOM on the canvas allocation or on `toBlob` is not caught by the same try/catch.

**Minor**
3. `browserPrep.ts:14`: because of the controller's 1600 min long side, small images are upscaled. This follows the ruling and is not a bug.
4. `llmProxy.ts:66`: the fallback `ModelError` surfaces raw `e.message` to the client. Provider errors include up to 200 chars of the upstream body (`http.ts:65`). That body contains no key (the key is in a header), but it could leak provider internals or request details. For production, consider logging it and returning a generic message for 502.
5. `vite.config.ts:19`: the proxy only runs via `configureServer`, so `vite preview` has no `/api/llm`. This is fine as a dev tool, but Task 16 should note it.
6. `llmClient.ts:30`: `res.json()` on a non-JSON 413 or 502 from a platform falls back to `Server error N`. This is acceptable. A 413 from the platform is shown as a generic ModelError, though, rather than "image too large".
7. `Upload.tsx:21`: the test for "empty type + unknown extension" shows NOT_IMAGE for extensionless HEIC. This is rare.

### Assessment
Task quality: Approved. The spec and rulings are met and no key leakage is found. Fix the canvas memory risk on huge photos (Important 2) soon, and carry the open-relay hardening (Important 1) into Task 16.

- tool `SubagentHandback`: 
  - result: {"success":true,"message":"Report delivered to your caller."}
