---
name: label-ground-truth
description: Use when an AI extraction feature needs verified "correct answers" for its eval, e.g. before tuning a document-extraction prompt, when adding a new document layout, or when eval scores look wrong. Drafts ground-truth JSON from source documents against a schema, then walks the human through verifying it.
---

# Label ground truth

Ground truth is what every prompt change is scored against. A wrong label teaches the tuning loop to make the model wrong. So the human verifies every value, and Claude never skips that step.

## Inputs (ask if not obvious from the repo)

- **Documents folder:** the source images or PDFs, e.g. training samples.
- **Schema:** the zod or JSON schema the labels must satisfy.
- **Output folder:** one `<doc_id>.json` per document.
- **Rules:** the spec's extraction rules, e.g. "values as printed", "null when not printed".

## Process

1. **Draft without the pipeline.** Read each document yourself (not through the app's extractor, which would only grade the model against itself). Zoom into dense regions by cropping and enlarging them (e.g. with sharp) instead of guessing from a downscaled view. Write drafts to a scratch folder, not the output folder.
2. **Validate against the schema.** Fix every draft until it parses.
3. **Collect the judgement calls.** List every place where the rules don't settle a value: layout ambiguity, multiple candidates, misprinted or overlapping text, values that look odd but are printed that way. For rule-level questions (which apply to every document of that kind), ask the human once with concrete options and a recommendation. Then apply the answer everywhere, *including the extraction prompt*, so the labels and the prompt follow the same rule.
4. **Human verification.** Build a local review page with each document image beside its drafted values (embed images as data URIs so it works from `file://`), and open it for the human. Point out the specific values you were least sure of. The human confirms or corrects, section by section.
5. **Write the labels.** Copy verified drafts to the output folder, adding a top-level `"_verified": { "by": "<name>", "date": "YYYY-MM-DD" }`. Record the judgement-call rulings in `VERIFIED.md` next to the labels.
6. **Re-validate** with the schema check, and confirm that `N/N valid, N/N verified`.

## Rules

- Never put label values into prompts. Labels measure the prompt and must not train it.
- Never mark a label verified that the human hasn't confirmed.
- When the human later corrects a label, re-run the eval, because earlier scores were measured against the wrong answer.
