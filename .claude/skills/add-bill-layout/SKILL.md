---
name: add-bill-layout
description: Use when a bill from a new provider or a new layout of a known provider (KE, LESCO, IESCO) extracts badly or needs support, e.g. "add a new layout", "this bill type fails", or after new sample bills arrive.
---

# Add a bill layout

Generalise from labelled samples. Never teach the prompt specific values.

## Steps

1. **Collect samples.** Put at least two bills of the new layout in `data/train/bills/` (images only; never commit names, addresses, CNIC or account, reference, consumer or meter numbers beyond what is already in the image files).
2. **Label ground truth.** Use the `label-ground-truth` skill to draft and have the human verify `source/eval/ground-truth/<bill_id>.json` for each sample. Do not run the extractor to draft labels.
3. **Baseline.** From `source/`: `npm run eval -- --prompt extract.vN --note "baseline: <layout>"` (live, uses the free tier). Note which fields fail and why.
4. **Add layout hints in a new prompt file.** Copy the current `packages/core/src/prompts/extract.vN.md` to `extract.vN+1.md` and add general guidance: where the field sits, how the layout names it, how its subtotals or split tables look. Hints describe structure and wording, never values from a specific bill. Never edit a released `extract.vN.md`. The bundle regenerates on `npm test`.
5. **Tune.** Follow the `eval-tune` skill (`/tune`): one change at a time, keep only changes that improve the score with no regressions. Record each run in `eval/HISTORY.md` through the eval command.
6. **Refresh the replay cache.** Once the new prompt is the one CI should score, run `npm run eval -- --prompt extract.vN+1 --snapshot` (see `eval/cache/manifest.json`), commit the new `eval/cache/` entries, and update the CI step in `.github/workflows/ci.yml`.
7. **Eye-check test bills.** Run extraction on the matching bills in `data/test/bills/` (`npm run generate`), open each bill image next to its Level 1 JSON and check every field by eye. Fix prompt hints, not outputs.
8. **Check the submission.** Run the `check-submission` skill (`npm run check-submission`) before committing anything in `output/`.
