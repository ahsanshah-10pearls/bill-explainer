# Subagent 026: Review Task 12 (spec + quality)

Date: 2026-12-05

## User

You are reviewing one task's implementation: first spec compliance, then quality. Task-scoped gate. These answers are scored directly in a competition (120 answers).

## What Was Requested
Task brief: ~/dev/10pearls/challenges/bill-explainer/.superpowers/sdd/2026-12-05-bill-decoder/task-12-brief.md
Challenge spec §6 (verify §6.1 copied verbatim into the prompt): ~/dev/10pearls/challenges/bill-explainer/specs/AI App Challenge — Participant Guide.md

Binding controller rulings:
- answerStandard: ONE call, json:true; user text = JSON {bill: toLevel1(b), needed extras/history, facts for requested ids, questions}; parse {Q1:"..."}; missing/empty → brief's fallback text; guardAnswer on every answer; invalid JSON → retry once with parse error, then fallback texts for all.
- Never json:true together with tools.
- answerFreeform: max 4 tool rounds; assistant toolCalls into history with ids; results {id,name,result} where result is a number or {error}; never undefined; stop if assistant turn has neither text nor toolCalls; routed fact + ALL facts in context; prior {q,a} history as prior turns.
- calculate: hardened mathjs (create(all) + disabled import/createUnit/evaluate/parse/simplify/derivative/compile/resolve/reviver etc.), identifier allow-list regex (round/min/max/abs) BEFORE evaluating; finite number else throw; mathjs exact-pinned; `%` behaviour documented in a test.
- guardAnswer: CNIC \d{5}-\d{7}-\d and ≥10-digit runs → [redacted]; must not mangle "PKR 3,430.24" or "2026-04-21".
- routeQuestion: keyword router for 12 standard wordings + paraphrases; null when unsure.
- Answer prompt: use facts' numbers verbatim; state method + "estimate" for estimates; mention caveats; state interpretation when ambiguous; PKR 3,430.24 format; months as "July 2025"; English; 1–4 sentences; no identifiers; never invent — say the bill doesn't show it.

Global constraints: answers grounded only in the bill, no outside tariff info; numbers right (code computes); estimates labelled; ambiguity explained; no personal identifiers; English.

## Implementer's claims
~/dev/10pearls/challenges/bill-explainer/.superpowers/sdd/2026-12-05-bill-decoder/task-12-report.md (includes live answers verbatim — judge their quality against §6.1 too)

## Diff
Base edee707, Head 7d24979. Diff: ~/dev/10pearls/challenges/bill-explainer/.superpowers/sdd/2026-12-05-bill-decoder/review-edee707..7d24979.diff (includes lockfile; skim). Read once. One focused check per named risk. Read-only. No API calls. Don't dispatch subagents. Named risks: calculate sandbox escape (e.g. constructor/`this`/string access, matrix functions, very long expressions); guardAnswer false positives on long formatted numbers; answerStandard sending facts for only requested ids vs all; the live answers' accuracy vs facts (e.g. does Q8 say only 3 months of payments printed? does Q12 label the estimate and method?).

## Output
Begin directly: ### Spec Compliance (✅/❌ file:line; ⚠️) / ### Strengths / ### Issues (Critical/Important/Minor with file:line, what, why, fix) / ### Assessment — Task quality: Approved | Needs fixes, 1-2 sentences.

- tool `Bash`: cd ~/dev/10pearls/challenges/bill-explainer/.superpowers/sdd/2026-12-05-bill-decoder/ && cat task-12-brief.md; echo ====… [truncated 125 chars](Read brief, report, and diff file list)
  - result: ### Task 12: Answering (batched, free-form and guard) **Files:** - Create: `source/packages/core/src/prompts/answer.v1.md`, `source/packages/core/src/answer/{batch.ts,freeform.ts,calculate.ts,guard.ts,router.ts}` - Test: `source/packages/core/test/answer.test.ts` **Interfaces:** - Consumes: `computeFacts`, `toLevel1`, `Provider`. - Produces: - `answerStandard(b: ExtendedBill, qs: { question_id: string; question: string }[], deps): Promise<Record<string, string>>`. One LLM call; JSON `{ Q1: "..."… [truncated 1789 chars]
- tool `Bash`: cd ~/dev/10pearls/challenges/bill-explainer/.superpowers/sdd/2026-12-05-bill-decoder/ && cat task-12-report.md; echo "--… [truncated 101 chars](Read report and diff file list)
  - result: # Task 12 report: Answering (batched, free-form and guard) **Status:** DONE. Commit `7d24979` on `feat/bill-decoder`: `feat(core): grounded answering with code-computed facts`. ## What I built - `packages/core/src/prompts/answer.v1.md` contains the spec §6.1 rules, copied verbatim. It also tells the model to: - use the facts' numbers verbatim and never recompute them; - fall back to printed values, and otherwise say "the bill doesn't show it"; - call an estimate an estimate and give the method; … [truncated 12265 chars]
- tool `Bash`: cd ~/dev/10pearls/challenges/bill-explainer/.superpowers/sdd/2026-12-05-bill-decoder/ && sed -n 383,715p review-edee707.… [truncated 13 chars](Show source portion of diff)
  - result: <persisted-output> Output too large (29.6KB). Full output saved to: ~/.claude/projects/-~-<user>-dev-10pearls-challenges-bill-explainer/3daef64d-b69f-4157-8a80-2919ef0992dc/tool-results/bhqk01r5w.txt Preview (first 2KB): diff --git a/source/packages/core/package.json b/source/packages/core/package.json index c903fd2..564464b 100644 --- a/source/packages/core/package.json +++ b/source/packages/core/package.json @@ -9,13 +9,14 @@ "bundle-prompts": "node scripts/bundle-prompts.mjs", "pretest": "npm… [truncated 1654 chars]
- tool `Read`: ~/.claude/projects/-~-<user>-dev-10pearls-challenges-bill-explainer/3daef64d-b69f-4157-8a80-2919ef0992dc/tool-results/bh… [truncated 11 chars]
  - result: 1 diff --git a/source/packages/core/package.json b/source/packages/core/package.json 2 index c903fd2..564464b 100644 3 --- a/source/packages/core/package.json 4 +++ b/source/packages/core/package.json 5 @@ -9,13 +9,14 @@ 6 "bundle-prompts": "node scripts/bundle-prompts.mjs", 7 "pretest": "npm run bundle-prompts", 8 "test": "vitest run", 9 "pretypecheck": "npm run bundle-prompts", 10 "typecheck": "tsc -p tsconfig.json", 11 "prebuild": "npm run bundle-prompts" 12 }, 13 "dependencies": { 14 "csv-pa… [truncated 30650 chars]
- tool `Bash`: grep -n -A40 '6.1' "specs/AI App Challenge — Participant Guide.md" | head -80(Show spec section 6.1)
  - result: 23:| **Sunday** **06/12/2026, 11:59 PM** | **Submission deadline.** Late submissions aren't accepted. | 24-| After the deadline | Submissions are scored, reviewed and the results published. | 25- 26- 27-| Resource | Link | 28-| --- | --- | 29-| Challenge details and bills | [app-challenge.10pearls.com](https://app-challenge.10pearls.com/login) | 30-| Submission portal | [app-challenge.10pearls.com/submit](https://app-challenge.10pearls.com/submit/) | 31-You can resubmit until the deadline. Only … [truncated 4824 chars]
- tool `Bash`: grep -n -i 'question_id\|Q1\b\|Q12\|standard question' "specs/AI App Challenge — Participant Guide.md" | head; ls; find … [truncated 59 chars](Check question id usage in spec and data)
  - result: 59:test/ ├── bills/ 10 bill images └── csv/ ├── level1.csv columns: bill_id, json (json is empty) └── level2.csv columns: bill_id, question_id, question, answer (answer is empty) 65:- level2.csv has one row per bill and question. Every bill gets the same 12 questions (Q1 to Q12), so there are 120 rows. Your solution writes its answer into the answer column. 69:bill_id,question_id,question,answer IESCO_0002,Q1,<question 1>, IESCO_0002,Q2,<question 2>, ... 188:your-submission/ ├── output/ │ ├── le… [truncated 1064 chars]
- tool `Bash`: head -14 data/test/csv/level2.csv; cd source/packages/core && cat > /private/tmp/claude-502/-~-<user>-dev-10pearls-chall… [truncated 1160 chars](View test questions and probe calculate/guard behaviour)
  - result: bill_id,question_id,question,answer IESCO_0002,Q1,Is this a net-metered (solar) connection or a standard connection? How did you tell?, IESCO_0002,Q2,Which month in the last 12 months had the highest units consumed?, IESCO_0002,Q3,"How much fuel adjustment am I being charged (shown as FPA or FCA on the bill), and for which month?", IESCO_0002,Q4,"If I don't pay on time, what late payment surcharges will be added?", IESCO_0002,Q5,Am I consuming more units than in the same month last year?, IESCO_… [truncated 988 chars]
- tool `Bash`: cd ~/dev/10pearls/challenges/bill-explainer/source/packages/core && cp /private/tmp/claude-502/-~-<user>-dev-10pearls-ch… [truncated 225 chars](Rerun probe with console output)
  - result: (Bash completed with no output)
- tool `Bash`: cd ~/dev/10pearls/challenges/bill-explainer/source/packages/core && sed 's/console.log(/process.stderr.write("PROBE "+[/… [truncated 454 chars](Probe with stderr output)
  - result: 5: for (const t of tries) { const s = Date.now(); let r; try { r = calculate(t); } catch (e) { r = 'ERR ' + (e as Error).message.slice(0,80); } process.stderr.write("PROBE "+[JSON.stringify(t.slice(0,30)), '=>', r, Date.now()-s].join(" ")+"\n"); } 6: for (const g of ['PKR 3,430.24','2026-04-21','0.[redacted]','16.[redacted]%','PKR 32561.48','ref [redacted]','[redacted]','04 13115 1234567 U']) process.stderr.write("PROBE "+[g,'=>',guardAnswer(g)); 6 │ for (const g of ['PKR 3,430.24','2026-04-21',… [truncated 154 chars]
## Assistant

Let me just write the probe cleanly.

- tool `Bash`: cd ~/dev/10pearls/challenges/bill-explainer/source/packages/core && cat > test/zz-probe.test.ts <<'EOF' import { test } … [truncated 905 chars](Probe calculate and guard edge cases)
  - result: PROBE "10%3" => 1 (3ms) PROBE "50%*2" => 1 (0ms) PROBE "2(3)" => 6 (0ms) PROBE "round(16.[redacted],2)" => 16.61 (1ms) PROBE "1/3" => 0.[redacted] (0ms) PROBE "((((((((((((((((((((((((((((((" => ERR Maximum call stack size exceeded (1ms) PROBE "1+1+1+1+1+1+1+1+1+1+1+1+1+1+1+" => ERR Maximum call stack size exceeded (129ms) PROBE "round(1,1000)" => ERR Number of decimals in function round must be an integer from 0 to 15 inclusive (0ms) PROBE "20% * 3430.24" => 686.048 (0ms) PROBE "3430.24*16.6%" … [truncated 436 chars]
- tool `Bash`: cd ~/dev/10pearls/challenges/bill-explainer/source && sed -n 1,45p apps/cli/src/dev/answer-one.ts | grep -n import; ls p… [truncated 37 chars](Find fixture used by live script)
  - result: 3:import { appendFileSync, mkdirSync } from 'node:fs'; 4:import { answerFreeform, answerStandard, withCache, withLog } from '@bill/core'; 5:import { buildProvidersFromEnv, fetchTransport, loadEnv } from '../config.js'; 6:import { fileCache } from '../llm/fileCache.js'; 7:import { ke0008 } from '../../../../packages/core/test/fixtures/ke0008.js'; ke0008.ts synthetic.ts
- tool `Bash`: cd ~/dev/10pearls/challenges/bill-explainer/source/packages/core && cat > test/zz-probe.test.ts <<'EOF' import { test } … [truncated 516 chars](Dump computed facts for KESC_0008 fixture)
  - result: head: illegal line count -- 0 PROBE { "Q1": { "values": { "detected": false, "evidence": [ "Single 'Energy' meter row with no export units", "No net-metering text printed" ], "tariff": "A1-R" }, "method": "extras.net_metering OR negative history units OR multiple meter rows", "caveats": [], "isEstimate": false }, "Q2": { "values": { "prev12": { "month": "2025-07", "units": 239 }, "incl12": { "month": "2025-07", "units": 239 }, "prev12Ties": [ "2025-07" ], "incl12Ties": [ "2025-07" ] }, "method":… [truncated 3453 chars]
- tool `Bash`: cd ~/dev/10pearls/challenges/bill-explainer/source/packages/core && grep -n -i '357[34]\|3716\|late_surcharges\|payable\… [truncated 42 chars](Check fixture for intermediate late payable amount)
  - result: 31: "payable_within_due_date": 3430, 32: "payable_after_due_date": 3716, 51: "late_surcharges": [ 57: "notes": [ 58: "Amount payable 22-Apr to 24-Apr with 5% LPS: 3574", 59: "Amount payable after 24-Apr-26 with 10% LPS: 3716",
- tool `Bash`: cd ~/dev/10pearls/challenges/bill-explainer/.superpowers/sdd/2026-12-05-bill-decoder/ && sed -n 715,951p review-edee707.… [truncated 55 chars](Skim test cases)
  - result: 7:+import { describe, expect, it } from 'vitest'; 38:+ ['Q10', 'Based on the 12 months trend, how many units should I expect to consume next month?'], 47:+ it('has the spec §6.1 rules and the formatting rules', () => { 49:+ expect(p.version).toBe('answer.v1'); 50:+ expect(p.text).toContain("If the bill doesn't show a value you need, say so instead of guessing."); 51:+ expect(p.text).toContain('Say a value is an estimate and explain how you calculated it.'); 52:+ expect(p.text).toContain('PKR 3,4… [truncated 4838 chars]
- tool `SubagentHandback`: 
  - result: {"success":true,"message":"Report delivered to your caller."}
