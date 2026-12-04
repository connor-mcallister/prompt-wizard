# Local models, personal API assistance and browser routes

**Current architecture: v0.16.8.** This page replaces the November 20 architecture proposal as a description of the working source. Earlier planning and release records remain historical; they are not instructions to implement features that are already present.

Start with the [README](../README.md) for the guided flow, [local model setup](LOCAL_CLASSIFIER_SETUP.md) for optional downloads, or [personal API setup](API_SETUP.md) for the companion. Ordinary review, browser handoff and the optional site launcher do not require a paid API account.

## Responsibilities and authority

| Layer | Implemented responsibility | Boundary |
| --- | --- | --- |
| Local rules and composition | Detect supported wording cues, collect explicit clarifications, assemble a preview and check conflicts/freshness. | No hidden model call or invented missing intent. The person can correct, edit, reject and Undo. |
| Optional local classifier | The quantized MiniLM BERT-family encoder compares an opening draft excerpt with task examples after deliberate Review. | Correctable suggestion with abstention. It does not write a prompt, infer experience or select a help boundary. |
| Optional local writer | Qwen2.5-0.5B-Instruct proposes wording from a current preview, using separately installed assets. | Explicit request and apply; bounded preservation checks and the existing conflict guards. Real quality/speed remain unverified. |
| Personal API assistance | Native-companion requests for interpretation, deeper suggestions or wording, using the person's OpenAI/Gemini/Hicap connection. | Exact request preview, separate Send and explicit keep/apply. Keys stay outside the extension. |
| Browser handoff | Offers eight fixed service addresses. Copy & open uses manual paste; optional Fill empty chat box prepares a verified empty composer before placing the exact current preview. | Selected-site access is explicit and persistent until removed. No overwrite, generic-field fallback, prompt URL, automatic routing or Send. The person inspects and sends. |
| Optional site reminder | Adds a small dismissible launcher after opt-in and optional site grants. | Opens the wizard only; no editor/history reads, typing monitor or automatic Capture/Review. |

Beginner, Intermediate and Experienced are user-selected presentation levels. The same critical checks remain available at every level, with deeper information on demand. No classifier decides a person's experience.

## Local model setup and execution

Executable JavaScript and WASM runtime assets are bundled. The manifest permits bundled WASM execution. Models are separate downloads through **Set up local AI helpers**, or the alternative file installers. Browser-managed setup uses pinned assets, staged caches, checksums and a completion marker. Inference accepts completed local assets and refuses remote model URLs; setup's network allowance does not turn inference into a remote request.

The classifier needs about 23 MB; the separate writer about 0.5 GB. The storage allowance is declared at installation. Optional Hugging Face download access is requested only by Download and is separate from reminder-site access. No terminal server is required to use the extension or its browser-managed setup.

The classifier remains a suggestion and can abstain. The supplied earlier same-author 40-request trial is historical, uses different thresholds, and is not a validation of the current model. The current implementation uses minScore 0.45 and minMargin 0.03; similarity is not a success probability. See [the trial and current limits](LOCAL_CLASSIFIER_SETUP.md).

Before relying on these models, use held-out requests written by other people, include ambiguous/quoted/code/hints-only cases, compare with rules alone, and observe whether users can recognize and correct mistakes. Real loading, latency, memory, output quality and learning benefit remain separate measurements.

## Personal-key request cycle

The implemented path is **wizard → installed native companion → selected API service → proposed response**. The companion owns credential entry and stores keys in Windows Credential Manager or macOS Keychain. The extension receives nonsecret connection metadata. Keys are sent to the selected service to authenticate requests; they are not included in prompts, previews, logs, source folders or distribution files.

One default connection can cover all three tasks. Advanced settings explicitly assign a connection/model to each task; a Hicap connection can use several supported model IDs. This is user-directed configuration, not automatic task-to-model redirection. No project-author server, owner-funded gateway or shared paid key is deployed.

Preview includes the actual destination/model, policy, draft, current preview, included context, goal, answers, instructions and help boundary. Send and later keep/apply recheck that snapshot. Responses are parsed, bounded and rendered as text; malformed, stale or failed replies cannot silently replace current work. A matching required API task question can reuse the local editor; unrelated questions cannot invent intent. Applying API wording retains current-preview validation, and the explanation distinguishes it from the initial local Build.

The companion serializes provider requests, bounds input/output, counts submitted attempts and performs no automatic paid retry. The initial allowance is 20 submitted attempts per UTC day across saved connections. A request already sent may be processed and charged after local cancellation. This is an accidental-use control, not an account-wide dollar ceiling. Provider controls and data policies still apply. See [setup, usage and removal](API_SETUP.md).

## Browser and reminder authority

**Open in an AI chat** uses the same usable-preview boundary as Use/Copy. It copies the exact edited text and opens only the selected fixed HTTPS site. Clipboard failure has a manual copy field inside the dialog; opening failure after copying has an explicit retry. Retired clipboard operations cannot overlap a new handoff from that controller. A website link does not verify a model, account or blank thread.

The reminder starts off. Under Optional tools, choose **More tools and references** if needed, then **Review preferences → Site reminder**. Enable requests the seven existing canonical chat origins. Dynamic top-frame registration and a small isolated widget follow only after the opt-in and current grants. The widget's open message is authenticated and uses the sender's tab. Dismissal lasts for the loaded page; Turn off removes mounted widgets, unregisters and withdraws the seven reminder-site origins, so a later autofill there may ask again. Grok has an independent autofill origin and no reminder. Keeping the original reminder list preserves existing enabled preferences on upgrade. It never enables the reminder automatically. Revocation clears the opt-in without automatically requesting access again.

The required permission list is unchanged. There are no required host grants or static content scripts, but an enabled reminder does use persistent optional grants and dynamic content scripts. Do not describe the current extension as having no site scripts under all settings. Capture remains separate and supports deliberate one-shot imports from ChatGPT/Gemini only.

## Deferred work and verification

| Item | Current state |
| --- | --- |
| Ordinary local review and guided editing | Implemented; local tests are not comprehension or quality evidence. |
| Local classifier/writer | Implemented optional loaders/proposals; real current-model behavior still needs testing. |
| Personal API connection | Implemented native path and mocked tests; authenticated provider and credential-store rehearsal still pending. |
| Browser chat handoff and site reminder | Implemented with simulated boundaries; installed layout, actual clipboard/grants, login and site behavior still pending. |
| Automatic model routing | Deferred; no hidden task-dependent redirection. |
| Shared owner-funded testing gateway | Not implemented; would require separate deployment, allowance and data-handling decisions. |
| Human usability/model-quality evaluation | Not completed by passing software tests. Three AI source inspections are not three human reviewers. |

The recorded v0.16.5 release passed 567 JavaScript tests, 8 Python integrity tests and 133 syntax checks. No private chat session, real API key/request, model inference or native installation was used for that release. Mac compilation remains unverified. [Build status](BUILD_STATUS.md) separates current checks from historical results.
