---
name: eval-tune
description: Use when improving an LLM extraction or answering prompt against an eval, e.g. "tune the prompt", "accuracy is low on field X", "/tune", or after adding new ground truth. Runs a measured, one-change-at-a-time loop and keeps only changes that improve the score without regressions.
---

# Eval-driven prompt tuning

Guessing at prompt edits feels productive and usually isn't. This loop makes each change answer to the scoreboard.

## Prerequisites

- **Verified ground truth** for the eval set. If labels aren't verified, use `label-ground-truth` first.
- **An eval command** that prints per-field accuracy and records each run (run file plus a history log).
- **Versioned prompts** (`name.vN.md`). Never edit a published version in place.
- **A response cache** keyed by prompt version, so re-running unchanged prompts costs nothing.

## The loop

1. **Run the eval** on the current best prompt version and note its overall and per-field scores. This is the baseline to beat.
2. **Group the failures** by field across documents. A field failing on several documents points at a rule problem; one failing on a single document may be a reading problem.
3. **Pick the top failure group.** For each failing case, open the source document, look at the exact region, and compare it with the prediction and the label.
4. **Diagnose one cause**, and name it before changing anything:
   - **Reading error:** the model misread printed text, e.g. a digit or a minus sign. Prompt hints rarely fix this; try image preprocessing, a crop or zoom pass, or a better model.
   - **Classification error:** a value landed in the wrong field or type. Fix it with a clearer, general rule in the prompt.
   - **Normalisation error:** the value was read correctly but formatted wrong. Fix it in code, with a unit test, not in the prompt.
   - **Label error:** the ground truth is wrong. Stop and ask the human; never "fix" a label yourself.
5. **Make one change.** Either create `name.vN+1.md` from the best version with a single rule change, or make a code fix with a test.
6. **Re-run the eval** with the new version.
7. **Keep it or revert it.** Keep the change only if the total improves and no field that passed before now fails. Otherwise revert: delete the new prompt version or the code change.
8. **Log it.** Append to the history log the date, version, model, scores, and a one-line note of what changed and why (kept or reverted).
9. **Stop** when there are no failures, or after 3 rounds in a row without improvement. Report the final scores and remaining failures to the human.

## Rules

- Write rules that describe layouts in general. **Never put eval values into prompts.** That's overfitting, and it hides failures on unseen documents.
- Change one thing per round. Two changes at once make the result unreadable.
- Free-tier models are rate-limited, so lean on the cache, and only bust it (via a new prompt version) when the prompt actually changed.
- If scores swing between identical runs, the model is non-deterministic. Run twice before trusting a small gain.
