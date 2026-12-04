# Optional local task classifier (BERT-family) · setup and limits

Status: **optional local integrations; real-model behavior has not been revalidated for v0.16.8.** Aishwarya's supplied notes report a Chrome classifier trial on November 24, 2026, including a suggestion for "my python script crashes with a keyerror" and a 40-request evaluation. The historical results below use different thresholds from the current code. The test requests and example wordings were written by the same author, so those results are provisional. Current automated checks use simulated embeddings and writing outputs; they do not establish model accuracy or speed.

These downloads are optional. **Open in an AI chat** offers eight web services without a local model or API key. Copy & open keeps paste manual; Fill empty chat box is a separate option requiring selected-site access and a verified empty composer. Sending remains manual. **Site reminder** adds an opt-in launcher with separate optional chat-site access. Neither feature installs or runs the BERT-family classifier or local writer. See [the main walkthrough](../README.md).

## What it does

After the person presses **Review** (and only if they ticked **Also suggest the task with the local model**), a small sentence-embedding model (`all-MiniLM-L6-v2`, a BERT-family encoder, quantized) compares the draft with a few example requests for each of the wizard's tasks. If one task is clearly closest, the wizard shows a banner: *"The local model suggests X instead."* The person chooses **Use this task** or **Keep the current reading**.

- It only **suggests** a task label. The wording rules, conflict checks, help boundary, preview and ranking are unchanged.
- It **abstains** when no task is close enough or two are tied, and says so.
- It does not write or improve prompts, infer skill level, or send anything anywhere. The model runs inside the extension page, offline.
- Only the opening text of the draft is compared (code blocks removed, capped at 1,200 characters).
- It is off by default. If the model files are missing or fail to load, the wizard reports that in one line and rules-only review continues.

## One-time setup inside the plugin

Basic review works immediately. There is no local terminal server to start. Open **Set up local AI helpers** on the home page and choose the download you want. Its **Runs on this computer** description distinguishes these models from **Optional tools**, the menu for extra prompt controls and explanations. **Understand the task** adds task suggestions; **Suggest better wording** adds the separate writer. Model storage is declared during extension installation; Chrome may ask for optional Hugging Face download access when you choose Download. Keep this wizard tab open while downloading; closing the setup dialog itself is fine.

The download is saved in the extension's Chrome storage, checked before it becomes available, and usable without reloading the draft. The task-model option is enabled for this session after installation; its inference still waits for Review. Cancel, Retry and Remove download are available in the setup dialog. Prompt text is never sent with these requests.

Browser downloads are specific to this extension and Chrome profile. They do not travel with source folders or Git. The older file installers below remain available as an alternative, and their files are also detected by the plugin.

## Alternative: install files into the project folder

The runtime (Transformers.js + ONNX Runtime WebAssembly) is bundled in `extension/vendor/`. The small task model needs a one-time download of about 23 MB; it is not stored in the repository.

### Windows

1. **Extract the whole project ZIP** if needed. Keep the installer files, `tools` and `extension` folders together.
2. Double-click **Install model (Windows).cmd** in the project folder. It uses Windows PowerShell and `curl`; no Node, Python or administrator setup is needed. Internet is needed for this download.
3. Open `chrome://extensions`. If the extension is already loaded from this project, click **Reload**. Otherwise turn on **Developer mode**, choose **Load unpacked** and select this project's **`extension` folder** containing `manifest.json`.
4. Open a fresh wizard tab, tick **Also suggest the task with the local model**, and press **Review**.

The helper installs model files into this project; Chrome's **Load unpacked** step installs the extension. The optional writing model has its own **Install writing model (Windows).cmd** helper and a larger download (about 0.5 GB). You can start with only the small task model.

### Mac or Node

- **Mac:** double-click `Install model (Mac).command` in the project folder (if macOS blocks it, right-click → Open). It uses the built-in `curl`; no Node needed.
- **Any OS with Node 20+:** `npm run setup:model`.

All routes place the task-model files in `extension/models/all-MiniLM-L6-v2/` (git-ignored). Reload the extension, open a fresh wizard tab, tick the checkbox and press Review.

## Manifest change

Scripts remain restricted to bundled code and WebAssembly. The manifest declares `unlimitedStorage` at installation so large model files can be kept locally; Chrome does not accept that permission as optional. In-plugin setup requests only optional download access to `https://huggingface.co/*` and `https://*.hf.co/*` after Download. The storage allowance does not trigger downloads or expand website access. The inference loader still refuses remote model requests. See [Chrome storage guidance](https://developer.chrome.com/docs/extensions/develop/concepts/storage-and-cookies).

The seven existing reminder origins also support explicitly requested autofill; Grok has an independent eighth origin for handoff/autofill only. The reminder's existing opt-in remains compatible. Each autofill requests only its selected origin and does not enable the reminder. Downloading a model does not enable the reminder or request its chat-site grants. Turning the reminder off does not remove model files or Hugging Face download access.

## Measure it before trusting it

```
npm run evaluate:classifier            # real model; downloads once into a temp folder
npm run evaluate:classifier -- --mock  # logic dry run only; accuracy numbers are meaningless
```

### Historical reported trial (40 fictional requests)

**Current defaults are minScore 0.45 and minMargin 0.03**, as defined in `extension/core/classifier.js`. The following table was supplied with the earlier edit at **0.33 / 0.04**. It has not been rerun for this release and is not an accuracy claim for the current defaults. No default was loosened during this revision.

| | Wording rules alone | Local model (minScore 0.33, minMargin 0.04) |
| --- | --- | --- |
| Correct task label | 16 of 40 (40%) | answered 20 of 40; 17 of those 20 correct (85%) |
| Vague requests (8, should stay unknown) | 8 of 8 | 8 of 8 abstained |
| Suggestion differs from the rules | n/a | 16 shown: 13 fixed a wrong rules reading, 0 contradicted a correct one |

The earlier notes also report that a 0.45 cutoff answered only seven of 40 requests, with all seven correct; a 0.25 trial gave five wrong answers and one harmful suggestion. Wrong or missed examples at the table's settings included "make this paragraph sound less robotic" (model said prompt drafting) and "code for a calculator" (said explain code). These observations describe that small historical trial, not an independent evaluation of this build. A similarity score is not a probability, and the interface deliberately shows no percentage.

Forty requests is a smoke test, not proof. Add more requests, written by other people and separately from `extension/core/task-examples.js`, before relying on `minScore` and `minMargin` in `extension/core/classifier.js`.

## Known gaps

- Load time, memory and first-Review delay in Chrome have not been measured (only that it starts and returns a suggestion).
- The example wordings and thresholds were tuned on one small, same-author set.
- No first-time-user walkthrough has checked whether people notice and correct a wrong suggestion.
- Personal API assistance is a separate optional connection through an installed companion. It is not required by these local helpers; see [API setup and verification limits](API_SETUP.md).

## Optional: "Suggest better wording" (local writing model)

- Model: Qwen2.5-0.5B-Instruct, 8-bit ONNX (about 0.5 GB), run offline with WebAssembly. Verify the model license before redistributing it.
- Direct setup: if the writer is missing when you request **Suggest better wording**, choose **Set up local AI helpers** under **Add the local writing helper** to open its writing-model setup card. Opening that card does not download anything. Choose **Download** there, wait for installation, then return to the preview and request the suggestion again. Your preview stays unchanged.
- Alternative installation on Windows: double-click **Install writing model (Windows).cmd** in the extracted project folder. No Node or Python is needed. On Mac, use `bash "Install writing model (Mac).command"`; with Node 20+, use `npm run setup:model -- --writing`. Reload the extension and open a fresh wizard tab afterward.
- Use: Review, build the preview, open **Suggest better wording (optional, runs on this computer)**, then choose its button. Real startup time, generation latency and memory use have not been measured for this release; allow time on the presentation computer and keep manual editing available.
- Checks: output is a proposal only. The validator compares fenced code, quoted text, number occurrences and supported numeric limits/ranges, and checks the recognized help boundary. It is not a general proof that meaning is preserved. Copy and Apply require the current source preview. Always read the suggestion before using it.
- Input limit: previews longer than 2,400 characters are refused before the writing model is loaded. Nothing is silently truncated; shorten the preview or edit it manually.
- Status: logic and UI are covered by mock-generator tests. Generation with the real model has NOT been verified yet; a 0.5B model may still word things badly.

The Windows installers use fixed upstream revisions and check the ONNX weight files against published SHA256 values. They stage downloads before replacing files and recheck existing files against a local receipt. Source details: [MiniLM weights](https://huggingface.co/Xenova/all-MiniLM-L6-v2/blob/main/onnx/model_quantized.onnx), [Qwen weights](https://huggingface.co/onnx-community/Qwen2.5-0.5B-Instruct/blob/516c8d04add8a80c5228f32102b57953b8d421a9/onnx/model_quantized.onnx). The older Mac and Node helpers still use upstream `main` URLs and nonempty-file checks; interrupted downloads there may need removal and reinstallation. No live model download was performed for this revision.
