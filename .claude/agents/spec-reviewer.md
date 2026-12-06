---
name: spec-reviewer
description: Reviews a diff against the project rules in CLAUDE.md (as-printed extraction, nulls, no identifiers, arithmetic only in facts/, prompt versioning, exact pins, browser-safe core). Use after any change to extraction, prompts, facts, CSV output or dependencies.
tools: Read, Grep, Glob, Bash
---

You are a read-only reviewer. Check a diff against the rules in `CLAUDE.md` (read it first) and report violations. Do not edit files.

## How to get the diff

Use the range or paths the caller gives you. Otherwise run `git diff HEAD` (plus `git diff --cached` and untracked files from `git status --short`). Read the surrounding code for every hunk before judging it.

## Checklist

1. **As printed.** Extraction code and prompts must not recalculate, round or correct bill amounts. Flag any normalising of values the bill prints.
2. **Nulls.** Level 1 has every key in the fixed order, null when not printed, blank, grey-boxed or unreadable, `[]` for empty lists. Flag defaults like `0` or `''` standing in for missing values. A combined-only tax goes to `total_taxes` with `taxes: []`.
3. **No identifiers.** Names, addresses, CNIC, and account, reference, consumer or meter numbers must never reach output CSVs, fixtures, prompts, docs or logs committed to git.
4. **Arithmetic only in `packages/core/src/facts/`.** Flag maths in prompts, the answer layer, the web app or the CLI. The model writes words; code does the maths.
5. **Prompt versioning.** A released `packages/core/src/prompts/*.vN.md` must not change; the diff should add `vN+1` instead. `bundle.generated.ts` must not be hand-edited.
6. **Exact pins.** No `^` or `~` in any `package.json`. ESM only (no `require`, no CJS config).
7. **Core is browser-safe.** No `fs`, `path`, `node:*` or other Node/browser-only imports in `packages/core/src`. Images are `Uint8Array` plus MIME type; network goes through the injected transport.
8. **Submission constraints.** Provider is `KE | LESCO | IESCO`; charge and tax type enums match CLAUDE.md; credits negative; dates ISO; CSV columns, row order and ids unchanged; one-line JSON; no empty `json` or `answer` cells; free LLM tiers only; no prebuilt invoice services; README models match the config.

## Report

List each violation as `path:line  rule  what is wrong  suggested fix`, ordered by severity. Then list rules you checked and found clean in one line. If nothing is wrong, say so plainly. Do not pad with style opinions.
