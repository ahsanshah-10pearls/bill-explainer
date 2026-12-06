# Utility Bill Decoder: project rules

Repo root = submission root. All code lives in `source/`. `README.md` and `.env.example` go in `source/`.

## Layout (`source/`, npm workspaces: `packages/*`, `apps/*`)

```
source/
├── packages/core/       pure TS, runs in both browser and Node (@bill/core)
│   ├── schema/          zod schemas: Level1, ExtendedBill (Level1 + history + extras)
│   ├── prompts/         versioned prompt files, e.g. extract.v1.md, answer.v1.md
│   ├── llm/             provider adapter + transports
│   ├── extract/         extractBill(image) -> ExtendedBill
│   ├── facts/           deterministic calculators over ExtendedBill
│   ├── answer/          answerQuestion(bill, question) -> text
│   └── csv/             template read/write, JSON-in-CSV quoting
├── apps/web/            Vite + React + Tailwind PWA
│   ├── server/          LLM key proxy (llmProxy.ts) + Vercel handler source
│   └── api/llm.js       prebuilt Vercel function: regenerate with `npm -w @bill/web run bundle:api`
├── apps/cli/            Node CLI: generate, eval, check-submission
├── eval/                ground truth, scoring, run history, replay cache
├── README.md
└── .env.example
```

Submission root: `output/level1.csv`, `output/level2.csv`, `source/`, `demo/demo.mp4` (optional), `docs/`, `.claude/`, `CLAUDE.md`.

## Commands (run from `source/`)

- `npm test`: vitest run (projects `packages/*`, `apps/*`)
- `npm run typecheck`: tsc in every workspace
- `npm run generate`: write `output/level1.csv` and `output/level2.csv`. Use `--refresh id,...` to bypass the cache. Only models in SUBMISSION_EXTRACT_MODELS are accepted.
- `npm run eval -- --prompt extract.vN`: score against the verified ground truth. Use `--replay` for an offline, cache-only run (as CI does).
- `npm run check-submission`: validate the submission.
- `npm run dev:web`: the web app on http://localhost:5173.

## Architecture rules

- `@bill/core` has no browser-only or Node-only imports (no `fs`, `path`, etc. in `packages/core/src`). Image bytes come in as `Uint8Array` plus a MIME type. Network access goes through an injected transport.
- All arithmetic lives in `facts/`, never in prompts. The model writes words; code does the maths.
- Prompts: the `.md` files in `packages/core/src/prompts` are the source of truth. A script generates `src/prompts/bundle.generated.ts`; never edit the generated file by hand.
- Prompt versioning: never edit a released `*.vN.md`. Add `vN+1` instead.
- Pin dependency versions exactly (no `^` or `~`). ESM only.

## Global constraints (from the challenge spec)

- Level 1 keys, in this order: `provider, tariff, sanctioned_load_kw, bill_month, reading_date, issue_date, due_date, previous_reading, current_reading, units_consumed, charges, total_charges, taxes, total_taxes, current_bill, arrears, payable_within_due_date, payable_after_due_date`. Every key is present, using null when unavailable.
- `provider` is one of `KE | LESCO | IESCO`. A bill_id prefix `KESC` maps to `KE`.
- Charge types: `energy | fixed | fpa | quarterly_adjustment | surcharge | meter_rent | subsidy | other`.
- Tax types: `gst | electricity_duty | income_tax | municipal_tax | other_tax`.
- "Extract values as printed. Don't recalculate, round or correct bill amounts."
- Amounts are numbers in PKR: `Rs. 19,964` becomes `19964`.
- Credits are negative: `38209CR` becomes `-38209`.
- Dates: `22nd Sep 2026` becomes `2026-09-22`; `MAR 2026` becomes `2026-03`.
- Use null for not printed, blank, grey-boxed or unreadable values. Use `[]` for an empty list.
- If only a combined tax amount is printed, `taxes` is `[]` and the amount goes in `total_taxes`.
- `payable_after_due_date`: if several are shown, use the highest.
- Never output names, addresses, CNIC, or account, reference, consumer or meter numbers.
- CSVs:
  - UTF-8, written with a CSV library.
  - Original columns and row order.
  - `bill_id`, `question_id` and `question` unchanged.
  - No empty `json` or `answer` cell.
  - JSON on one line.
  - Output to `output/level1.csv` (10 rows) and `output/level2.csv` (120 rows).
- Answers are in English, grounded only in the bill. Estimates are labelled with their method. Ambiguous readings are stated.
- Free LLM tiers only. No paid keys. Every model and service named in the README must match the config.
- Prebuilt invoice extraction services (Azure prebuilt-invoice, Textract AnalyzeExpense, Mindee) are prohibited.
