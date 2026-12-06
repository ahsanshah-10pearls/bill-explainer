| date | prompt | model | L1 % | history % | note |
|---|---|---|---|---|---|
| 2026-12-05 | extract.v1 | gemini-4-hydrogen\|gemini-3.8-flash\|google/gemma-4-31b-it:free\|qwen/qwen3.8-27b | 100 | 99.5 | baseline |
| 2026-12-05 | extract.v1 | gemini-4-hydrogen\|gemini-3.8-flash\|google/gemma-4-31b-it:free\|qwen/qwen3.8-27b | 100 | 100 | upscale small images to 1600px long side |
| 2026-12-05 | extract.v1 | gemini-4-hydrogen\|gemini-3.8-flash\|google/gemma-4-31b-it:free\|qwen/qwen3.8-27b | 100 | 100 | repeat run of the same config (determinism check) |
| 2026-12-05 | extract.v1 | gemini-3.5-flash-lite | 96.7 | 99.5 | candidate: gemini-3.5-flash-lite alone (500 RPD free) |
| 2026-12-05 | extract.v2 | gemini-3.5-flash-lite | 97.8 | 100 | v2: LESCO layouts A/B split, subtotal + annotation rules (flash-lite) |
| 2026-12-06 | extract.v2 | gemini-3.8-flash | 98.9 | 100 | v2 on gemini-3.8-flash (approved extraction model) |
