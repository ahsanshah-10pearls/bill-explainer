# Subagent 009: Review Task 4 (spec + quality)

Date: 2026-12-05

## User

You are reviewing one task's implementation: first spec compliance, then quality. Task-scoped gate.

## What Was Requested
Task brief: ~/dev/10pearls/challenges/bill-explainer/.superpowers/sdd/2026-12-05-bill-decoder/task-4-brief.md
Binding controller rulings that OVERRIDE the brief's file locations:
- @bill/core stays browser-safe: core/csv exposes only pure fns parseLevel1Template(text), parseLevel2Template(text), level1Csv(rows): string, level2Csv(rows): string (csv-parse/sync, csv-stringify/sync, exact-pinned); tests in packages/core/test/csv.test.ts.
- File I/O in source/apps/cli/src/io/csv.ts (readLevel1Template, readLevel2Template, writeLevel1, writeLevel2, UTF-8).
- checkSubmission(root, templatesDir) in source/apps/cli/src/submission/check.ts; tests + fixtures in source/apps/cli/test/ (good, bad-rowcount, bad-order, bad-empty, bad-json, bad-schema, bad-pii, bad-env, bad-readme) with small templates; error text patterns per brief with real counts.
- bad-env fixture's .env force-added.
- Root script "check-submission": "npm -w @bill/cli run check-submission --"; CLI entry with --root and --templates, exit 1 on errors.
- Schema check: each json cell parses, passes Level1Schema, keys exactly the 18 in order. PII check scans answers and json cells.
- .claude/skills/check-submission/SKILL.md exists per brief.

Global constraints: CSVs UTF-8, written with a CSV library, original columns and row order, bill_id/question_id/question unchanged, no empty json/answer cell, JSON on one line with doubled quotes inside the quoted cell (e.g. KESC_0008,"{""provider"":""KE"",...}"); output/level1.csv 10 rows, output/level2.csv 120 rows; no personal identifiers; .env must never be committed; README needs sections Setup, Run, AI usage, Design decisions, Limitations. Level 1 key order: provider, tariff, sanctioned_load_kw, bill_month, reading_date, issue_date, due_date, previous_reading, current_reading, units_consumed, charges, total_charges, taxes, total_taxes, current_bill, arrears, payable_within_due_date, payable_after_due_date.

## Implementer's claims
~/dev/10pearls/challenges/bill-explainer/.superpowers/sdd/2026-12-05-bill-decoder/task-4-report.md

## Diff
Base 5016b3f, Head 6227e4d. Diff file: ~/dev/10pearls/challenges/bill-explainer/.superpowers/sdd/2026-12-05-bill-decoder/review-5016b3f..6227e4d.diff (includes lockfile; skim it). Read once. One focused check per named risk. Read-only. Don't re-run the suite unless a specific doubt needs one focused test. Don't dispatch subagents. Verify claims against the diff. Named risks to consider: does the PII check flag legitimate numbers in json cells (e.g. readings, or amounts like [redacted]?) causing false failures; does the .env check look only in source/ or anywhere; does the real templates path work.

## Output
Begin directly: ### Spec Compliance (✅/❌ file:line; ⚠️) / ### Strengths / ### Issues (Critical/Important/Minor with file:line, what, why, fix) / ### Assessment — Task quality: Approved | Needs fixes, 1-2 sentences.

- tool `Bash`: cd ~/dev/10pearls/challenges/bill-explainer/.superpowers/sdd/2026-12-05-bill-decoder; cat task-4-brief.md | head -150; c… [truncated 71 chars]
  - result: ### Task 4: CSV I/O and the submission checker **Files:** - Create: `source/packages/core/src/csv/{templates.ts,write.ts}`, `source/packages/core/src/submission/check.ts` - Create: `source/apps/cli/{package.json,src/index.ts,src/commands/check-submission.ts}` - Create: `.claude/skills/check-submission/SKILL.md` - Test: `source/packages/core/test/csv.test.ts`, `source/packages/core/test/check.test.ts`, fixtures in `source/packages/core/test/fixtures/submission/{good,bad-*}/` **Interfaces:** - Pro… [truncated 15524 chars]
- tool `Bash`: cd ~/dev/10pearls/challenges/bill-explainer/.superpowers/sdd/2026-12-05-bill-decoder; sed -n 1,350p review-5016b3f..6227… [truncated 102 chars]
  - result: # Review package: 5016b3f..HEAD ## Commits 6227e4d feat: csv io and submission checker ## Files changed .claude/skills/check-submission/SKILL.md | 26 + source/apps/cli/package.json | 18 + source/apps/cli/src/index.ts | 23 + source/apps/cli/src/io/csv.ts | 24 + source/apps/cli/src/submission/check.ts | 106 ++++ source/apps/cli/test/check.test.ts | 56 ++ .../submission/bad-empty/output/level1.csv | 3 + .../submission/bad-empty/output/level2.csv | 5 + .../submission/bad-empty/source/.env.example | … [truncated 21442 chars]
- tool `Bash`: cd ~/dev/10pearls/challenges/bill-explainer; ls data/test/csv 2>&1 | head; ls data | head; head -c 300 data/test/csv/lev… [truncated 71 chars]
  - result: level1.csv level2.csv test train bill_id,json IESCO_0002, IESCO_0003, IESCO_0005, KESC_0002, KESC_0003, KESC_0005, KESC_0006, LESCO_0001, LESCO_0002, LESCO_0008, 31:source/apps/cli/test/fixtures/submission/bad-empty/source/.env.example 35:source/apps/cli/test/fixtures/submission/bad-env/source/.env 36:source/apps/cli/test/fixtures/submission/bad-env/source/.env.example 40:source/apps/cli/test/fixtures/submission/bad-json/source/.env.example 44:source/apps/cli/test/fixtures/submission/bad-order/s… [truncated 445 chars]
- tool `SubagentHandback`: 
  - result: {"success":true,"message":"Report delivered to your caller."}
