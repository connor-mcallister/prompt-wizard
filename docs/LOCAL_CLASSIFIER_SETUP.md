# Optional local task classifier (BERT-family) · setup and limits

Status: **working in Chrome and evaluated once on a small set.** On 2026-11-24 the model loaded in Chrome and produced a suggestion banner for "my python script crashes with a keyerror". The same model files were then run on the 40 held-out requests in `tests/fixtures/classifier-heldout.json` (results below). The test requests and the example wordings were written by the same author, so the numbers are likely optimistic and the thresholds remain provisional.

## What it does

After the person presses **Review** (and only if they ticked **Also suggest the task with the local model**), a small sentence-embedding model (`all-MiniLM-L6-v2`, a BERT-family encoder, quantized) compares the draft with a few example requests for each of the wizard's tasks. If one task is clearly closest, the wizard shows a banner: *"The local model suggests X instead."* The person chooses **Use this task** or **Keep the current reading**.

- It only **suggests** a task label. The wording rules, conflict checks, help boundary, preview and ranking are unchanged.
- It **abstains** when no task is close enough or two are tied, and says so.
- It does not write or improve prompts, infer skill level, or send anything anywhere. The model runs inside the extension page, offline.
- Only the opening text of the draft is compared (code blocks removed, capped at 1,200 characters).
- It is off by default. If the model files are missing or fail to load, the wizard reports that in one line and rules-only review continues.

## One-time setup

The runtime (Transformers.js + ONNX Runtime WebAssembly) is already bundled in `extension/vendor/`. Only the model files (about 23 MB) must be downloaded once, because they are not stored in the repository:

- **Mac, easiest:** double-click `Install model (Mac).command` in the project folder (if macOS blocks it, right-click → Open). It uses the built-in `curl`; no Node needed.
- **Any OS with Node 20+:** `npm run setup:model`.

Both place the files in `extension/models/all-MiniLM-L6-v2/` (git-ignored). Then in `chrome://extensions` click **Reload** on the extension, open a fresh wizard tab, tick the checkbox and press Review.

## Manifest change

`script-src 'self' 'wasm-unsafe-eval'` (was `'self'`). This allows the bundled WebAssembly runtime only. It does not allow `eval`, remote scripts or any new network host; `connect-src 'self'` is unchanged and no new permissions were added.

## Measure it before trusting it

```
npm run evaluate:classifier            # real model; downloads once into a temp folder
npm run evaluate:classifier -- --mock  # logic dry run only; accuracy numbers are meaningless
npm run evaluate:classifier -- --module path/to/embed.mjs   # use your own embed function
```

### Results so far (40 fictional requests, real `all-MiniLM-L6-v2`, quantized)

| | Wording rules alone | Local model (minScore 0.33, minMargin 0.04) |
| --- | --- | --- |
| Correct task label | 16 of 40 (40%) | answered 20 of 40; 17 of those 20 correct (85%) |
| Vague requests (8, should stay unknown) | 8 of 8 | 8 of 8 abstained |
| Suggestion differs from the rules | n/a | 16 shown: 13 fixed a wrong rules reading, 0 contradicted a correct one |

The original placeholder cutoff (0.45) was always right when it answered (7 of 7) but answered only 7 of 40, so it was loosened. Lower cutoffs answer more and make more mistakes (0.25 gave 5 wrong answers and 1 harmful suggestion). Wrong or missed examples at the chosen setting include "make this paragraph sound less robotic" (model said prompt drafting) and "code for a calculator" (said explain code); many short or indirect requests such as "tl;dr this long email thread" stay unanswered. A similarity score is not a probability, and the interface deliberately shows no percentage.

Forty requests is a smoke test, not proof. Add more requests, written by other people and separately from `extension/core/task-examples.js`, before relying on `minScore` and `minMargin` in `extension/core/classifier.js`.

## Known gaps

- Load time, memory and first-Review delay in Chrome have not been measured (only that it starts and returns a suggestion).
- The example wordings and thresholds were tuned on one small, same-author set.
- No first-time-user walkthrough has checked whether people notice and correct a wrong suggestion.
- The live LLM/API stage is still not connected.

## Optional: "Suggest better wording" (local writing model)

- Model: Qwen2.5-0.5B-Instruct, 8-bit ONNX (about 0.5 GB), run offline with WebAssembly. Verify the model license before redistributing it.
- Install: `bash "Install writing model (Mac).command"` or `npm run setup:model -- --writing`, then reload the extension.
- Use: Review, build the preview, open "Suggest better wording", click the button. Expect 15-60 seconds on a laptop CPU.
- Safety: output is a proposal only. It is rejected if it drops numbers, quoted text, code blocks or a "hints only / no answer" limit. "Put this in the preview" refuses if the preview changed meanwhile.
- Status: logic and UI are covered by mock-generator tests. Generation with the real model has NOT been verified yet; a 0.5B model may still word things badly.
