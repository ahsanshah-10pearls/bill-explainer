---
name: export-trajectory
description: Use when a project must ship its AI interaction history (coding-agent prompts, LLM trajectory), e.g. "export the trajectory", "dump session history", at milestones, or before submission. Exports Claude Code session transcripts as redacted Markdown.
---

# Export trajectory

Turns Claude Code session transcripts (`~/.claude/projects/<project-dir>/*.jsonl`, plus `<session>/subagents/*.jsonl`) into redacted, reviewable Markdown under `docs/trajectory/`.

## When to run

- At each milestone, and always again right before submitting (history keeps growing).
- Whenever someone asks for the "LLM interaction history", "trajectory" or "coding agent prompts".

## Command

Run from the repo root (needs `tsx`, which is available through the project's workspace deps):

```sh
npx tsx scripts/export-trajectory.ts \
  --project ~/.claude/projects/<project-dir> \
  --out docs/trajectory \
  --prompts source/packages/core/src/prompts \
  --llm-logs source/logs/llm
```

The project dir name is the absolute repo path with `/` replaced by `-`. `--prompts` and `--llm-logs` are optional: they copy the application's API prompt files and a scrubbed sample (max 50 lines) of the newest LLM call log into `docs/trajectory/api-prompts/`. Add `--max-text 4000` to shorten long assistant texts if the output gets too big.

Output: `NNN-<date>-<title>.md` per main session, `subagents/` for subagent sessions, `INDEX.md` listing all of them with date, first prompt and a one-line outcome. User prompts are verbatim, assistant text is kept, tool calls are one line each, tool results are cut to 500 characters. Thinking blocks and images are never exported. The output directory is wiped and rewritten on each run.

## What it redacts

API keys (`AIza...`, `sk-or-v1-...`, `gsk_...`, `api_key=`/`token:`/`secret=` values), email addresses, CNIC numbers, digit runs of 10 or more, base64 blobs (`data:image/...` and any 200+ char base64 run), and absolute home paths (`/Users/<name>/` becomes `~/`).

## After running

1. Eyeball `docs/trajectory/INDEX.md` and skim a few session files for anything personal that the patterns missed (names, addresses, account numbers, private URLs).
2. Grep the output: `grep -rEn 'AIza|gsk_|sk-or-|@gmail|/Users/' docs/trajectory` must return nothing.
3. Commit `docs/trajectory/`.
