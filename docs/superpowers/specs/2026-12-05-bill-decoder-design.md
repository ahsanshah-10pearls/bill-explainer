# Utility Bill Decoder: Design

Date: 2026-12-05
Source spec: `specs/AI App Challenge — Participant Guide.md` (10P App Challenge 001)

## 1. Intent and the why

The challenge asks for an app that reads a K-Electric, LESCO or IESCO electricity bill image, extracts a fixed JSON (Level 1), answers 12 fixed questions per bill (Level 2), and offers a UI to upload a bill, see the details and ask questions.

The company's real purpose is to get engineers building **AI-assisted engineering workflows** they can reuse. The spec backs this: section 9 scores "how well you used AI to build it", and section 8.4 requires the LLM trajectory, the AI API prompts and the coding-agent prompts. So this project has two equal deliverables:

1. **The app and the two CSVs.** These are scored on accuracy, so the numbers must be right.
2. **A reusable workflow for building AI-powered apps.** It is proven on this project and later packaged as a personal Claude Code plugin.

## 2. Goals, non-goals, anti-goals

**Goals**
- Generate `output/level1.csv` (10 rows) and `output/level2.csv` (120 rows) from the test bills with one command.
- Build a web app (mobile-friendly PWA) covering spec section 7.1. Stretch goals:
  - Plain-English explanation of each line item.
  - A consumption-history chart.
  - Comparing two bills.
  - Mobile view.
  - A public URL.
- Use only free LLM tiers.
- Measure extraction accuracy against verified correct answers for the training bills, and let that score drive prompt changes.
- Make the build process visible and reusable: skills, commands, hooks, an eval loop, versioned prompts, and captured trajectories.

**Non-goals**
- A native mobile app (React Native or Flutter).
- User accounts, a database, or storing users' bills on a server.
- A self-hosted OCR pipeline as the main extraction path.
- Utilities other than KE, LESCO and IESCO.
- A generic workflow designed in the abstract before it has been used.

**Anti-goals (failure even if it "works")**
- CSV values edited by hand, or any CSV cell left empty.
- Numbers computed by the LLM in its head. All arithmetic runs in code.
- Invented values where the bill shows nothing. Use null and say so instead.
- An API key shipped in the browser bundle or committed to git.
- Personal identifiers (names, addresses, CNIC, account, reference, consumer or meter numbers) in any output.

## 3. Constraints

- **Submission deadline:** Sunday 2026-12-06, 11:59 PM PKT. The user has said time won't run short, so this doesn't set scope. The build order in section 10 still puts the required pieces first.
- **Prohibited:** prebuilt invoice or receipt extraction services (Azure prebuilt-invoice, Textract AnalyzeExpense, Mindee).
- **Disclosure:** every model and service must be listed in the README, and the list must match the code.
- **Free LLMs only, as a hard rule.** No card, no payment, no paid fallback, ever. Free tiers from any provider are allowed, including open-weight models (Chinese ones included, e.g. Qwen-VL or GLM vision models) hosted on free tiers.
  - Primary: Google AI Studio Gemini API, a current Flash vision model.
  - Fallback chain: free vision models on OpenRouter (`:free` models), Groq, and any other provider offering a free vision tier without a card. Confirm the exact models and limits at build time, using the browser for research.
  - The user creates the accounts and API keys themselves; Claude does not enter credentials.
  - Expect free-tier rate limits (requests per minute and per day). The call budget in section 11 and the response cache are the main defence.
- **Scope:** everything in this doc is in scope, and nothing is planned as a cut. The user confirmed time isn't the constraint.
- **Ground truth:** the user will verify all of it, field by field, including the history tables.
- **Submission structure (spec 8.1):** the repo root is the submission root:

```
/
├── output/level1.csv, level2.csv
├── source/            all code + README.md + .env.example
├── demo/demo.mp4      optional
├── docs/              specs, designs, plans, trajectory
├── .claude/           project skills, commands, hooks, agents
└── CLAUDE.md
```

- **Input bills:** PNG or JPG, from about 700 px wide (IESCO) to 1650×2340 (KE). Some are tilted phone photos (LESCO). They have Urdu text and grey redaction boxes. One training bill (LESCO_0005) is net-metered, with negative units and `CR` credit amounts.

## 4. Approaches considered

**Application architecture**

| Option | Trade-offs | Verdict |
|---|---|---|
| Python backend (FastAPI) + React frontend | Best image and OCR tools (OpenCV, PaddleOCR), but needs a long-running server and uses two languages | Rejected |
| Full-Python UI (Streamlit, Gradio, Reflex) | Quickest to build, but needs a server, looks generic and is weak on mobile | Rejected |
| **TypeScript throughout: shared core + static React PWA + Node CLI + one small serverless function that adds the API key** | One language, free static hosting, no server to run, same logic in the app and the CLI. Gives up Python's image tools, which the vision model makes mostly unnecessary | **Chosen** |

The user chose the serverless key proxy so that visitors to the public demo don't need their own key.

**Workflow**

| Option | Trade-offs | Verdict |
|---|---|---|
| Design a generic "any app" workflow first | Abstract, untested, likely wrong | Rejected |
| Download a third-party workflow | Unknown quality. Hooks run code on the machine | Rejected, beyond what's already installed |
| **Three layers: reuse superpowers for process, build the AI-app layer during this project in a reusable form, keep bill-specific parts separate** | Builds only the missing part and proves it on real work | **Chosen** |

## 5. System design

### 5.1 Code layout (`source/`, npm workspaces)

```
source/
├── packages/core/       pure TS, runs in both browser and Node
│   ├── schema/          zod schemas: Level1, ExtendedBill (Level1 + history + extras)
│   ├── prompts/         versioned prompt files, e.g. extract.v1.md, answer.v1.md
│   ├── llm/             provider adapter + transports
│   ├── extract/         extractBill(image) -> ExtendedBill
│   ├── facts/           deterministic calculators over ExtendedBill
│   ├── answer/          answerQuestion(bill, question) -> text
│   └── csv/             template read/write, JSON-in-CSV quoting
├── apps/web/            Vite + React + Tailwind PWA
├── apps/cli/            Node CLI: generate, eval, check-submission
├── api/                 serverless function(s) for the key proxy
├── eval/                ground truth, scoring, run history
├── README.md
└── .env.example
```

`core` has no browser-only or Node-only imports. Image bytes come in as `Uint8Array` plus a MIME type. Network access goes through an injected transport.

### 5.2 LLM layer

- Interface: `generate({ system, parts: (text | image)[], responseSchema?, tools? }) -> { text | json, usage, raw }`.
- Providers:
  - Gemini (primary).
  - OpenRouter / Groq (fallback, OpenAI-compatible).
  - Selected by `MODEL_PROVIDER` and `MODEL_NAME`.
- Transports:
  - **Node (CLI):** calls the provider directly, with keys from `.env`.
  - **Browser:** calls `/api/llm`. In production that's the serverless function. In local dev, a Vite middleware does the same job by reading `.env` server-side. The key never reaches the bundle.
- Reliability:
  - Exponential backoff on 429 and 5xx errors.
  - Fall over to the fallback provider after N failures.
  - Clear error types: `MissingApiKey`, `RateLimited`, `ModelError`, `UnreadableImage`, `SchemaInvalid`.
- **Response cache:** keyed by the hash of (image, prompt version, model).
  - The CLI stores it on disk (`.cache/llm/`).
  - The web app stores it in memory.
  - This lets the eval and CI replay responses for free.
- **Call log:** every call is written as JSONL with timestamp, prompt version, model, input reference, output and token usage (`logs/llm/`). This feeds the "AI API prompts" deliverable.

### 5.3 Image preprocessing

- Apply EXIF orientation.
- Downscale the longest side to about 2000 px.
- Re-encode as JPEG at about 85% quality to stay under payload limits.
- Node uses `sharp`; the browser uses canvas. Both sit behind one small interface.
- No deskewing, since the vision model handles tilt. Revisit only if the eval shows tilt-related failures.

### 5.4 Extraction (Level 1 + extended data)

One vision call per bill returns an **ExtendedBill**:

- **All Level 1 fields**, exactly as in spec 5.1.
- **`history[]`:** `{ month: "YYYY-MM", units: number|null, bill_amount: number|null, payment_amount: number|null, payment_date: string|null, status: string|null }` for every month the bill prints. KE prints 13 months of units but only 3 months of payments; IESCO and LESCO print 12 months of both.
- **`extras`:**
  - `net_metering`: the evidence text, e.g. "NET METERING CONNECTION", import/export meter rows, or negative units.
  - `fpa_reference_month`: e.g. "FCA :Feb-26".
  - `late_surcharges[]`: `{ label, amount, applies_from }`.
  - `meter_rows[]`: multiple register rows on net-metered bills.
  - `printed_split`: e.g. KE's 83.39% / 16.61%.
  - `notes[]`: other relevant printed text, translated to English.

Pipeline:

1. Preprocess the image.
2. Call the model with `prompts/extract.vN.md`, which contains:
   - Spec rules 5.2–5.4 verbatim.
   - Per-provider layout hints (where each value sits on KE, LESCO and IESCO bills).
   - The JSON schema, enforced with the provider's structured output where available.
3. Validate with zod. On failure, retry once, feeding back the validation errors.
4. **Consistency checks:**
   - `current - previous ≈ units`
   - Sum of charges ≈ `total_charges`
   - Sum of taxes ≈ `total_taxes`
   - Payable amounts are ≥ the current bill where expected

   These produce warnings only; values are never "corrected", because the spec says to extract as printed. If any check fails, run one targeted re-read of just the inconsistent fields. Keep the re-read value only if it resolves the inconsistency.
5. Normalise: `CR` becomes a negative number, commas are removed, dates become YYYY-MM-DD, and KESC becomes provider `KE`.
6. Project the result down to the Level 1 JSON for the CSV, keeping exact key order and all fields (nulls included).

### 5.5 Level 2 answers: code does the maths, the model writes the words

- **`facts/`:** pure, unit-tested calculators over ExtendedBill, one module per question family:

| Q | Calculator output |
|---|---|
| Q1 net-metered? | verdict + the evidence it relied on |
| Q2 highest month | month and units over the last 12 months; ties listed |
| Q3 FPA/FCA | amounts (incl. GST on FPA if printed) + reference month |
| Q4 late surcharges | each surcharge amount + date window, the highest payable-after amount |
| Q5 vs same month last year | current vs same month last year: difference and percentage; states if not printed |
| Q6 average vs current | 12-month average (states whether the current month is included), difference, % |
| Q7 summer vs winter | Jun–Aug and Dec–Feb totals and averages, difference; flags months not printed |
| Q8 paying every bill? | per-month bill vs payment, any missing or partial; states how many months of payments are actually printed |
| Q9 last 3 months trend | the three values + direction |
| Q10 next month estimate | labelled estimate; method stated (e.g. same month last year, adjusted by the year-over-year trend, or 12-month average when that's unavailable) |
| Q11 monthly set-aside | average of printed bill amounts over 12 months; labelled as an estimate |
| Q12 bill at last month's units | labelled estimate, scaled from this bill's per-unit charges and taxes; method stated |

- **`answer/`:**
  - The question goes to a router. Known questions (matched by `question_id` in the CLI, or a light classifier in the app) map to their calculator.
  - The model then gets the fact bundle, the Level 1 JSON and `prompts/answer.vN.md`. That prompt contains the spec 6.1 rules: grounded, estimates labelled, ambiguities explained, English only, no identifiers.
  - The model's job is to phrase the answer, not to calculate.
- **Free-form app questions:** the model gets the full ExtendedBill, all precomputed facts, and a `calculate(expression)` tool (a safe evaluator with no `eval`), so any new arithmetic still runs in code.
- **Output guard:** a regex pass blocks long digit runs and CNIC-like patterns, then answers are trimmed to plain text.

### 5.6 CLI (`apps/cli`)

- `npm run generate -- --bills <dir> --templates <dir> --out output/`
  - Reads the templates and keeps row order and the original columns.
  - Fills `json` and `answer`.
  - Writes UTF-8 using a CSV library.
  - Never leaves a cell empty: on a hard failure it writes a schema-valid all-null JSON or an explicit "could not read this bill" answer, and logs the failure.
- `npm run eval`: scores extraction and answers against `eval/ground-truth/` (section 6).
- `npm run check-submission`: checks the spec 9.1 checklist (section 7.3).

### 5.7 Web app (`apps/web`)

Screens:

1. **Upload:**
   - File picker plus camera capture (`<input accept="image/*" capture>`).
   - Image preview, with zoom.
   - Sample-bill buttons for the demo.
2. **Bill view:**
   - The image beside summary cards: payable by due date, after due date, units, due date, provider/tariff.
   - Dates and readings.
   - Charges and taxes tables, with a plain-English explanation per line item (English/Urdu toggle as a stretch goal).
   - Consumption-history chart.
   - Warnings from the consistency checks.
3. **Ask:**
   - Chat-style questions about the current bill.
   - The 12 standard questions offered as one-tap suggestions.
4. **Batch:** pick a folder of bills, show per-bill progress and rate-limit state, then download `level1.csv` and `level2.csv`.
5. **Compare (stretch):** two bills side by side, with differences highlighted.

General behaviour:
- Errors appear inline in plain language for: unreadable image, missing key on the proxy, rate limited (with a retry countdown), and model or schema failure (with a retry button).
- It's a PWA: manifest, installable, responsive from 360 px wide.
- It's deployed to Vercel: the static site plus `api/llm`. The proxy holds the key and applies a basic per-IP rate limit and a request-size limit.

### 5.8 Configuration (`.env.example`)

```
MODEL_PROVIDER=gemini
MODEL_NAME=<current gemini flash model>
GEMINI_API_KEY=your-api-key-here
FALLBACK_CHAIN=openrouter:<free vision model>,groq:<free vision model>
OPENROUTER_API_KEY=your-api-key-here
GROQ_API_KEY=your-api-key-here
LLM_CACHE=on
LLM_LOG_DIR=logs/llm
```

## 6. Evaluation (drives all prompt work)

- **Ground truth (`eval/ground-truth/<bill_id>.json`):** ExtendedBill for all 5 training bills.
  - Drafted by Claude Code from the images, then checked field by field by the user.
  - Records who verified it and when.
  - Spec 5.5 gives part of the KE_0008 answer, so check against that.
- **Level 1 scoring:**
  - Per field: numbers must match exactly, strings match after trimming, and a null is correct only if the truth is null.
  - `charges` and `taxes` are scored as multisets of (type, amount).
  - Report per-field and per-bill accuracy.
- **Level 2 scoring:**
  - Unit tests on `facts/` using the ground-truth data. These are exact and deterministic.
  - A short checklist per answer: contains the expected key numbers, labels estimates, no identifiers.
  - The checklist is checked by code, with a model judge as an optional extra.
- **Run history:** each eval writes `eval/runs/<timestamp>-<promptver>-<model>.json` and appends a line to `eval/HISTORY.md` (date, prompt version, model, score, note).
- **Overfitting guard:** with only 5 training bills, layout hints must describe layouts in general, never specific values. The 10 test bills have no ground truth, so check a few test-bill outputs by eye (unscored) before submitting.

## 7. The workflow (three layers)

### 7.1 Layer 1: generic process (reuse, don't build)

- The superpowers plugin covers: brainstorming, specs, plans, TDD, subagent-driven development, code review and verification before completion.
- Claude Code built-ins: `/code-review`, `/simplify`, `/security-review`.

This design doc, the plan and the execution follow that flow, and every artifact is kept in `docs/`.

### 7.2 Layer 2: AI-app workflow (build now, reusable)

Lives in `.claude/` and is written with **no bill-specific content**, so it can later become a plugin.

| Piece | Kind | What it does |
|---|---|---|
| `label-ground-truth` | skill | Drafts ground-truth JSON from source documents against a given schema, then walks the human through verifying it field by field. Records the verification |
| `eval-tune` | skill + `/tune` command | Runs the eval, groups failures by field, shows the source image region and the model output, proposes one prompt or code change, creates a new prompt version, reruns, and keeps the change only if the score improves without regressions. Logs to HISTORY |
| prompt versioning | convention + helper | Prompts are files (`name.vN.md`). Code references them by version. Changing a prompt means a new version, never an edit in place |
| LLM call logging | core helper | JSONL logging plus caching by (input hash, prompt version, model) |
| `export-trajectory` | skill + script | Copies the Claude Code session transcripts for this project into `docs/trajectory/`, removes secrets and personal data, and writes an index of sessions and what each one achieved |

### 7.3 Layer 3: project-specific

- **`CLAUDE.md`:**
  - Spec rules: extract as printed, null over guessing, no identifiers, code does arithmetic.
  - Repo layout and commands.
  - The submission structure.
- **`check-submission` skill and `npm run check-submission`:**
  - 10 and 120 rows, original order and columns, no empty cells.
  - Every JSON parses, has all fields in the right types, and is on one line.
  - No identifier patterns.
  - `.env.example` exists, no `.env` committed.
  - README sections present.
  - The models named in the README match the code's config.
- **`add-bill-layout` skill:** how to add hints for a new provider layout and ground truth for it.
- **Hooks:**
  - A Claude Code PostToolUse hook runs `tsc --noEmit` on the edited workspace.
  - A git pre-commit hook (simple-git-hooks) runs lint, tests and `check-submission` when `output/` changes.
- **Reviewer subagent:** checks diffs against the spec rules in `CLAUDE.md`.

### 7.4 CI (GitHub Actions)

Type-checks, unit tests, the eval replayed from the committed cache (no API calls), and `check-submission`.

## 8. Privacy and security

- Bills are processed in memory. Nothing is stored server-side.
- The proxy never logs image bodies.
- API keys live only in `.env` (gitignored) and in Vercel environment variables.
- The output guard (5.5) plus prompt rules keep identifiers out.
- Committed trajectory and LLM logs are scrubbed by `export-trajectory`.

## 9. Decided vs left to the builder

**Decided:**
- TypeScript throughout: Vite React PWA, Node CLI, Vercel key proxy.
- Gemini free tier as primary with an OpenRouter/Groq fallback.
- A single extraction call returning ExtendedBill.
- Code calculators + the model for wording.
- The eval-first prompt loop.
- The three-layer workflow.
- Repo root = submission root.

**Builder's calls (marked as Claude's choices, open to correction):**
- Exact Gemini model name.
- Chart library: Recharts is suggested.
- UI layout and styling details.
- Retry and backoff numbers.
- Wording of the prompts.
- Q10 and Q12 estimation methods, as long as they're labelled and explained.
- Test framework: Vitest is suggested.

## 10. Build order

The layer-2 workflow pieces are built at the moment they're first needed, not at the end. That's how they get proven on real use.

1. Repo skeleton, `CLAUDE.md`, `check-submission`, CSV I/O. A first end-to-end `generate` run, even with placeholder answers. Trajectory capture is on from the start: sessions are exported at each milestone.
2. LLM layer (with cache and logging) + extraction. **Build the `label-ground-truth` skill and use it** to create ground truth for the 5 training bills. Add `eval`.
3. **Build the `eval-tune` skill and use it** for the first prompt-improvement rounds. Then the `facts/` calculators with unit tests, then `answer/`.
4. Web app: upload → view → ask → batch.
5. Key proxy + deployment.
6. Finish `export-trajectory`, hooks, reviewer subagent, CI.
7. Stretch goals, README, demo video, final `check-submission`.

## 11. LLM call budget (Claude's call)

Free tiers have daily limits, so calls are kept low:

- **Level 2 answers are batched:** one call per bill answers all 12 questions from the fact bundle, returning JSON keyed by `question_id`. That's 10 answer calls per full run, not 120. The app's free-form questions stay one call each.
- **A full test run** is about 10 extraction calls + up to 10 re-reads + 10 answer calls, so 30 calls or fewer.
- **Tuning runs** on the training bills reuse cached extractions whenever only the answer prompt changed.
- **The public demo proxy uses its own API key**, separate from the development and CSV-generation key, so demo traffic can't use up the quota for the final run.
