# Free vision models: research notes (2026-12-05)

Rule: free tiers only. No card and no payment, ever.

## Google AI Studio (Gemini API)

Sources: aistudio.google.com/docs/models, /docs/pricing, /docs/rate-limits, checked live on 2026-12-05.

| Model ID | Free tier? | Notes |
|---|---|---|
| `gemini-4-hydrogen` | Yes ("Free of charge" input and output) | Newest generation; text, image, PDF input. **Primary.** |
| `gemini-3.8-flash` | Yes | Previous-generation Flash. **First fallback**: same key, separate per-model quota |
| `gemini-3.5-flash-lite` | Yes | Fast and cheap. **Second fallback** |
| `gemini-4-neon`, `gemini-4-carbon` | No | Paid tier only; do not use |

- Limits apply **per project, not per key**. Requests per day reset at midnight Pacific time.
- The docs no longer list per-model free RPM/RPD; they're shown only in the AI Studio rate-limit console. **Action:** read them from the console once the key exists and record them here.
- A separate Google project for the public demo key gives it its own quota, as design §11 requires.
- Base URL: `https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent?key=...`, with JSON output via `generationConfig.responseMimeType`.

## OpenRouter (`:free` models with image input)

Source: `GET https://openrouter.ai/api/v1/models`, filtered to image input with prompt and completion price 0. 9 of 472 models qualify:

- `google/gemma-4-31b-it:free` (262K context). **Preferred open-weight fallback.**
- `google/gemma-4-26b-a4b-it:free` (MoE, faster)
- `nvidia/nemotron-3.5-super-vl:free` (vision-language)
- `nvidia/nemotron-3-nano-omni-30b-a3b-reasoning:free`
- `particle-ai/particle-1:free`, `stealth/tinsel-alpha` (stealth; prompts may be retained, so avoid)
- `openrouter/free` (random free router, so results aren't reproducible; avoid for CSV generation)

Free models rotate in and out, so the CLI should check that the configured ID still exists at startup. Free prompts may be logged by the providers. The bills are already redacted, but we still send only preprocessed images.

## Groq

Source: console.groq.com/docs/vision.

- `qwen/qwen3.8-27b`: an open-weight Qwen vision model with JSON mode. 20 MB request limit, 3 images per request, 2048 tokens per image.
- Free-tier RPM/RPD: third-party sources disagree, and one reports a reduction on 2026-12-14. Check in the Groq console once the key exists.

## Decision

```
MODEL_PROVIDER=gemini
MODEL_NAME=gemini-4-hydrogen
FALLBACK_CHAIN=gemini:gemini-3.8-flash,openrouter:google/gemma-4-31b-it:free,groq:qwen/qwen3.8-27b
```

The eval (Task 9) decides the final order. If a fallback scores much worse, a bill that hits it should be logged and re-run later rather than silently accepted.

## Keys needed (the user creates these, no card)

1. Google AI Studio API key: dev and CSV-generation project.
2. Google AI Studio API key: a **separate project** for the public demo proxy.
3. OpenRouter API key (free account).
4. Groq API key (free account).
