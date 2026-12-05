---
name: check-submission
description: Validate output/level1.csv, output/level2.csv and the source/ docs against the challenge rules. Use before any commit that touches output/ and before submitting.
---

# check-submission

Run from `source/`:

```
npm run check-submission -- --root .. --templates ../data/test/csv
```

Exit code 0 means pass; 1 means at least one error. Warnings do not fail the run.

## Reading failures

- `level1.csv has N rows, expected M` / `row order differs from template`: regenerate from the template; never reorder or drop rows.
- `empty answer at row N` / `empty json at row N`: every cell must be filled; row N is the file line number (header is line 1).
- `invalid JSON for <bill_id>`: the json cell must parse; one line, no truncation.
- `schema error for <bill_id>`: keys must be exactly the 18 Level 1 keys in order and values must pass the Level1 schema.
- `possible identifier`: a CNIC pattern or a run of 10+ digits appeared. Remove account, reference, consumer, meter or CNIC numbers.
- `.env must not be committed`: delete or untrack `source/.env`; keep only `.env.example`.
- `README missing section: X`: add a heading for Setup, Run, AI usage, Design decisions and Limitations in `source/README.md`.

Fix the cause, rerun, and only commit once it passes.
