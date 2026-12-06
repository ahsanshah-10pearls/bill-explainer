# Bill Decoder: 10P App Challenge 001 (Utility Bill Decoder)

Bill Decoder reads a K-Electric, LESCO or IESCO electricity bill image. It extracts the bill's details (Level 1) and answers questions about the bill in plain English (Level 2). It does this in a web app and in a CLI that generates the submission CSVs. Both use the same code in `packages/core`.

## Setup

- **Runtime:** Node.js 22 (tested on v22.23.4) and npm 10.
- **Dependencies:** exact versions are pinned in `package.json` files and `package-lock.json`.

Install the dependencies:

```bash
cd source
npm ci
```

Then copy `.env.example` to `.env` and fill in the keys. Every provider used has a free tier with no card needed:

- Google AI Studio (Gemini): https://aistudio.google.com/apikey. Use a project **without billing**, so it stays on the free tier.
- OpenRouter (free models): https://openrouter.ai/settings/keys
- Groq: https://console.groq.com/keys

```bash
cp .env.example .env
```

## Run

All commands run from `source/`.

**Start the web app.** Open http://localhost:5173, then upload or photograph a bill, or pick a sample. API keys stay on the dev server, behind `/api/llm`, and never reach the browser.

```bash
npm run dev:web
```

**Generate both CSVs** for a folder of bills. The defaults read `../data/test/bills` and `../data/test/csv` and write `../output/`:

```bash
npm run generate
```

The full form, with every option:

```bash
npm run generate -- --bills ../data/test/bills --templates ../data/test/csv --out ../output
```

Re-run specific bills, skipping cached model responses:

```bash
npm run generate -- --refresh LESCO_0002,LESCO_0008
```

`generate` prints the model that read and answered each bill, and writes `logs/generate-<time>.json`. It exits non-zero if any bill failed, so the run can be repeated. Cached results make repeats free.

**Validate the submission.** This checks row counts and order, empty cells, JSON schema, personal identifiers, `.env` and the README:

```bash
npm run check-submission
```

**Score extraction against the verified training labels:**

```bash
npm run eval -- --prompt extract.v2 --note "what changed"
```

**Tests and type checks:**

```bash
npm test
```

```bash
npm run typecheck
```

The app also has a **Batch** screen: pick a folder of bills and the two CSV templates, and download `level1.csv` and `level2.csv`. It uses the same per-bill logic as `generate`.

## AI usage

**Models and APIs used by the solution:** every model below is configured in `.env.example`, and all are free tiers.

| Purpose | Provider | Model |
|---|---|---|
| Bill extraction, primary | Google AI Studio (Gemini API) | `gemini-4-hydrogen` |
| Bill extraction, fallbacks in order | Google AI Studio | `gemini-3.8-flash`, `gemini-3.5-flash-lite` |
| | OpenRouter | `google/gemma-4-31b-it:free` |
| | Groq | `qwen/qwen3.8-27b` |
| Question answering and line-item explanations | Google AI Studio | `gemini-3.5-flash-lite`, fallback `gemini-3.8-flash` |

The submitted `output/` CSVs were extracted only by `gemini-4-hydrogen` or `gemini-3.8-flash`, which is enforced by `SUBMISSION_EXTRACT_MODELS`. Both score 100% on the verified training labels. Answers come from `gemini-3.5-flash-lite`. `logs/generate-*.json` records the model for each bill.

**Other services:** none. There is no OCR service, no hosted database, and none of the prohibited invoice or receipt extraction services. Image preprocessing is local (`sharp` in Node, canvas in the browser).

**AI coding tools:**
- **Claude Code** (Claude Opus 5.5, with Sonnet and Haiku subagents) with the superpowers plugin. The workflow is described below.
- **Prompts and trajectory:** in `docs/trajectory/` (coding-agent sessions) and `packages/core/src/prompts/` (the AI API prompts).

## Workflow (how this was built)

The way the app was built is a deliverable in itself, in three layers:

1. **Generic process (reused, not built).** The superpowers plugin ran this flow:
   - brainstorming, then a design doc (`docs/superpowers/specs/`), then a plan (`docs/superpowers/plans/`);
   - subagent-driven development: a fresh implementer per task, then an independent spec-and-quality review, then fix rounds.
2. **AI-app workflow (built here, reusable).**
   - `.claude/skills/label-ground-truth`: Claude drafts verified "correct answers" from the documents, and a human checks each field.
   - `.claude/skills/eval-tune` and `/tune`: one measured prompt or code change at a time, kept only if the eval improves with no regressions.
   - Versioned prompts (`*.vN.md`, never edited in place).
   - LLM call logging and caching.
3. **Project-specific.** `CLAUDE.md` rules, `.claude/skills/check-submission`, and the eval set in `eval/ground-truth/`.

The tuning history is in `eval/HISTORY.md`:
- Extraction prompt v1 on Gemini 4 Hydrogen scored 100% on Level 1 fields and 99.5% on history. Upscaling small images then brought history to 100%.
- Prompt v2 added a second LESCO layout, found while checking test bills by eye.

## Design decisions

- **The model reads; code calculates.** One vision call per bill returns the Level 1 fields plus the printed usage and payment history (`ExtendedBill`). Every Level 2 number (averages, seasons, forecasts, estimates) is computed in `packages/core/src/facts/`. The model only writes the sentences, and a number-grounding check retries any answer whose numbers aren't in the bill or the facts.
- **Values as printed.** The extraction prompt copies spec sections 5.2–5.4 verbatim, plus general layout hints for KE, LESCO and IESCO, with no training values. Consistency checks (readings against units, line items against totals) trigger one targeted re-read. A re-read can't blank a value or copy a computed total.
- **Free tiers only.** A provider chain with fallbacks, a response cache, and a separate cheaper chain for answering keep usage within the free quotas (for example, 20 requests a day for the strongest Gemini models). A quality guard rejects extractions from weaker fallback models for the submission.
- **One codebase.** TypeScript throughout: `packages/core` (browser-safe), `apps/cli` and `apps/web`. The web app talks to models only through a small `/api/llm` proxy that holds the keys.
- **Eval first.** The 5 training bills were labelled by Claude and verified field by field by a human (`eval/ground-truth/VERIFIED.md`, including the rulings for ambiguous layouts). Every prompt change is scored against these labels.

## Demo

`demo/demo.mp4` (98 s, no audio) shows:
- starting the app;
- uploading a test bill (KESC_0003) and its extracted details;
- three questions answered;
- `npm run generate` writing both CSVs, then `npm run check-submission`.

It was assembled from headless-Chrome screenshots of the running app. The terminal scenes replay the real command output.

## Deployment (Vercel, free tier)

The web app is a static Vite build plus one serverless function, `apps/web/api/llm.js` (prebuilt from `apps/web/server/`; regenerate with `npm -w @bill/web run bundle:api`). Visitors never need a key: the function holds it.

1. Import the repository in Vercel (or run `npx vercel` from `source/apps/web`).
2. Set **Root Directory** to `source/apps/web`. `vercel.json` installs from the workspace root (`cd ../.. && npm ci`) and serves `dist/`.
3. Add environment variables, the same names as `.env.example`: at least `GEMINI_API_KEY`, plus `MODEL_PROVIDER`, `MODEL_NAME`, `FALLBACK_CHAIN`, `ANSWER_MODEL_PROVIDER`, `ANSWER_MODEL_NAME`, `ANSWER_FALLBACK_CHAIN`, `WEB_EXTRACT_MODEL_PROVIDER`, `WEB_EXTRACT_MODEL_NAME`, `WEB_EXTRACT_FALLBACK_CHAIN` and `WEB_LLM_TIMEOUT_MS`. Add `OPENROUTER_API_KEY` and `GROQ_API_KEY` only if the chains name those providers.
4. Deploy. The proxy rate-limits by IP and only accepts the bundled prompts and allow-listed models.

## Limitations

- **Free-tier quotas are tight.** The strongest models allow about 20 requests a day per project. A full 10-bill run uses about 10–15 of them, so a second full run on the same day may fall back to weaker models. The guard then marks those bills to re-run instead of accepting them.
- **The eval set is small.** It has 5 labelled training bills. Test-bill layouts not seen in training (an itemised LESCO layout) were handled by general layout rules and checked by eye, not scored.
- **Estimates are simple.** Q10 (next month's units) uses same month last year × the year-on-year ratio, and falls back to the recent 3-month average when that ratio is unstable. Q12 scales variable charges linearly and ignores tariff slabs. Both are labelled as estimates in the answers.
- **Net-metered bills** with several meter registers have no single reading pair, so the readings are null by design. Units are null when no single figure is printed.
- **Large HEIC or WebP photos** are fully decoded in the browser before resizing. JPEG and PNG are resized while decoding.
