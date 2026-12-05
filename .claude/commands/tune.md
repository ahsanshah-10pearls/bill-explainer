---
description: Run one eval-driven prompt tuning session on the bill extraction prompt
---

Use the `eval-tune` skill to improve extraction accuracy.

- Eval: `cd source && npm run eval -- --prompt extract.vN --note "<what changed>"`. Results go to `source/eval/runs/` and `source/eval/HISTORY.md`.
- Prompts: `source/packages/core/src/prompts/extract.vN.md`. Create a new version for every change, and never edit an existing one.
- Ground truth: `source/eval/ground-truth/`, verified by the user. Ask the user before changing any label.
- Rulings that apply to both the labels and the prompt: `source/eval/ground-truth/VERIFIED.md`.

$ARGUMENTS
