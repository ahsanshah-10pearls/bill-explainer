# Subagent 040: Review Task 13b (answer quality)

Date: 2026-12-06

## User

Review one task: spec compliance then quality. Task-scoped gate.

## What Was Requested
A. Q10 forecast (packages/core/src/facts/q10Forecast.ts): YoY method (same month last year × current/same-month-last-year) unless ratio outside [0.5, 2.0] or either base < 50 units → fall back to average of last 3 printed months incl. current (via unitsSeries), with caveat naming why (e.g. "year-over-year ratio unstable (Sep 2025 had only 30 units), so used the average of the last 3 months"). KE_0008 still 147.79 → ~148. LESCO_0002-like history (Sep25 30, Oct25 829, …, Jul26 327, Aug26 426, current Sep26 417) → ≈390.
B. Number-grounding guard: pure exported `ungroundedNumbers(answer, b, facts)`; pool = numeric values of toLevel1(b), history, extras, all facts values recursively incl. absolute values; equal after rounding to 0/1/2 decimals; allow years 2000–2035, day-of-month 1–31, small counts ≤12, question ids. answerStandard: collect ungrounded answers → ONE follow-up json:true call for just those ids listing ungrounded numbers + "Use only numbers present in the facts or bill; copy them exactly"; accept correction only if grounded, else keep original. answerFreeform final text too. Tests: "PKR 3,430.24" grounded; "197" ungrounded when facts have 1973; positive difference when fact negative → grounded; "July 2025" grounded; 16.61 → "16.6" grounded.
Global constraints: answers grounded only in the bill; numbers right; estimates labelled with method; core browser-safe.

## Implementer's claims
~/dev/10pearls/challenges/bill-explainer/.superpowers/sdd/2026-12-05-bill-decoder/task-13b-report.md

## Diff
Base 9b26be0, Head c838450: ~/dev/10pearls/challenges/bill-explainer/.superpowers/sdd/2026-12-05-bill-decoder/review-9b26be0..c838450.diff
Read once; one focused check per named risk; read-only; no API calls; don't dispatch subagents. Named risks: number extraction regex on things like "1,973.50", "PKR 3,430", "13.9×", "-45", "Q10", ranges "June-August", "2nd"; percentages computed by the model (e.g. "about 16.6%" when facts hold 16.61 vs a model-computed 7.1% when facts hold 7.09 → 7.1 allowed by 1-decimal rounding: fine) ; whether the retry call could loop or exceed one extra call; whether the freeform follow-up keeps tool history consistent.

## Output
Begin directly: ### Spec Compliance (✅/❌ file:line; ⚠️) / ### Strengths / ### Issues (Critical/Important/Minor with file:line, what, why, fix) / ### Assessment — Task quality: Approved | Needs fixes, 1-2 sentences.

- tool `Bash`: cd ~/dev/10pearls/challenges/bill-explainer/.superpowers/sdd/2026-12-05-bill-decoder; cat task-13b-report.md | head -60;… [truncated 51 chars]
  - result: <persisted-output> Output too large (39.7KB). Full output saved to: ~/.claude/projects/-~-<user>-dev-10pearls-challenges-bill-explainer/3daef64d-b69f-4157-8a80-2919ef0992dc/tool-results/bnckib97i.txt Preview (first 2KB): # Task 13b report Implemented: Q10 falls back to last-3-month average when YoY ratio outside [0.5,2] or a base < 50 (caveat names month/units); new answer/grounding.ts (ungroundedNumbers, numbersIn) exported; answerStandard does one json follow-up for ungrounded ids, accepting o… [truncated 1544 chars]
- tool `Bash`: cd ~/dev/10pearls/challenges/bill-explainer/.superpowers/sdd/2026-12-05-bill-decoder; cat review-9b26be0..c838450.diff |… [truncated 10 chars]
  - result: # Review package: 9b26be0..c838450 ## Commits c838450 fix(core): robust Q10 forecast; number-grounding retry for answers ## Files changed source/packages/core/src/answer/batch.ts | 34 ++++++++++ source/packages/core/src/answer/freeform.ts | 19 +++++- source/packages/core/src/answer/grounding.ts | 43 ++++++++++++ source/packages/core/src/answer/index.ts | 1 + source/packages/core/src/facts/q10Forecast.ts | 19 +++++- source/packages/core/test/facts/q10robust.test.ts | 37 +++++++++++ source/package… [truncated 18309 chars]
- tool `Bash`: cd ~/dev/10pearls/challenges/bill-explainer/source/packages/core/src/answer; sed -n 25,60p freeform.ts; sed -n 25,60p ba… [truncated 41 chars]
  - result: if (name !== 'calculate') throw new Error(`Unknown tool: ${name}`); const expr = (args as { expression?: unknown } | null)?.expression; if (typeof expr !== 'string') throw new Error('expression must be a string'); return calculate(expr); } catch (e) { return { error: e instanceof Error ? e.message : String(e) }; } } /** Answer one free-form question, with a calculate tool (at most MAX_TOOL_ROUNDS rounds) and prior Q&A as context. */ export async function answerFreeform( b: ExtendedBill, question… [truncated 3048 chars]
- tool `SubagentHandback`: 
  - result: {"success":true,"message":"Report delivered to your caller."}
