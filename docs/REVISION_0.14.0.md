# Revision 0.14.0 · Guided setup inside the plugin

The home page now explains what is ready and offers **Set up optional features**. Basic prompt review needs no download, local server, terminal or API key. Optional task recognition and writing models can be downloaded directly inside Chrome on Windows or Mac.

## User flow

1. Load or reload the extension to **0.14.0**, then open its home page.
2. Choose **Set up optional features**. Ordinary review is already ready. **Understand the task** is about 23 MB; the separate **Suggest better wording** model is about 0.5 GB.
3. Choose Download for the feature you want. Chrome may ask for permission to download and store the model files. The request contains no prompt text, login or API key.
4. Keep the wizard tab open. Progress, Cancel and Retry are available. Closing the setup dialog itself lets you continue ordinary review while downloading.
5. After the download finishes, return to your draft without reloading. Task recognition is enabled for this session but still waits for Review. The writing feature waits for a valid preview and Suggest better wording.

Removing a browser download does not clear the draft or preferences and does not delete files installed separately into the project folder.

## Implementation boundaries

- Downloads come only from pinned Hugging Face model revisions and its allowed hf.co CDN. Weight checksums are checked while streaming; model files are not buffered in full for installation.
- A separate staging cache is marked active only after every file is checked. Failed and cancelled downloads do not become ready installations. An earlier valid installation survives a failed replacement.
- Chrome download hosts and model storage are optional permissions, requested only after Download. Remote scripts remain prohibited. The inference adapter rejects remote fetches and reads only known packaged or completed cached model assets.
- Setup checks file presence, not model inference or output quality. Model loading errors remain recoverable, and a previously missing model can be tried immediately after installation in the same tab.
- Browser downloads belong to this extension identity and Chrome profile. They are not included in Git, source snapshots or ZIPs. A different unpacked folder or a removed extension may need setup again.
- Existing Windows/Mac file installers are retained as an alternative; they are no longer the main user flow.

## Validation and manual retest

Local automated results belong to [v0.14 validation](../reviews/v0.14/validation.json). Tests use fictional streams and an in-memory Cache API, plus the actual bundled tokenizer with a tiny fictional vocabulary. They do not verify installed Chrome layout, real permission prompts, full model downloads or inference.

In installed Chrome, check the following before the class demo:

- Open and close setup while a draft is present. Confirm the draft and review remain intact and focus returns to the setup button.
- Decline download permission; ordinary review must still work. Retry and allow it deliberately.
- Download the small task model, observe progress, and finish without reloading. Review the draft with the task-model option enabled.
- Cancel a download, then retry. An unfinished download must not appear ready. Close the dialog while downloading, then reopen it to inspect progress.
- Restart the wizard and confirm the download is still available offline. Remove it from setup and confirm ordinary review still works.
- Treat the writing model as a separate, optional large download and verify actual output behavior independently.

The original rubric data, ranking policy, refinement flow, conflict controls and human choice over model suggestions remain in place. No hosted LLM API or local server was added.
