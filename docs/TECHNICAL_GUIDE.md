# Technical guide · AI Librarian / Prompt Wizard

For the short setup and class demo, start with the [main README](../README.md). Run development commands below from the project root.

Working local-first Chrome extension prototype for INFO 693, version **0.16.8**. Choose how much guidance to see, review a request, work through one point at a time and inspect an editable revised prompt. Optional tools keep extra details and evidence available without expanding the main page. Ordinary review needs no API account, build step or paid service. Personal-key API assistance is a separate, optional connection through an installed companion; see [setup](API_SETUP.md).

## Choose the route you need

| Route | Setup | What it does |
| --- | --- | --- |
| Ordinary review | Load the extension | Applies local checks and builds an editable prompt from supplied details. |
| Capture draft | Open from the source ChatGPT/Gemini tab | Deliberately imports one unsent draft; other sites use paste. |
| Open in an AI chat | A usable preview | Offers eight web services. Copy & open keeps paste manual; optional Fill empty chat box uses selected-site access. Sending is always manual. No key or companion needed. |
| Site reminder | Explicit opt-in and optional chat-site access | Adds a small dismissible launcher. Opening it does not capture or review text. |
| Local AI helpers | Separate model downloads | Offers a correctable task suggestion or local wording proposal. |
| Personal API assistance | Companion plus own OpenAI/Google Gemini/Hicap API connection | Previews and sends a deliberate request for interpretation, suggestions or wording. |

## Load into Chrome

1. Open `chrome://extensions` in Chrome.
2. Turn on **Developer mode** and choose **Load unpacked**.
3. Select the project's `extension` folder (the folder containing `manifest.json`).
4. Pin **AI Librarian · Prompt Wizard** in the extensions menu if useful.
5. Click its toolbar icon to open the wizard in its own tab. Opening does **not** read a page draft.

Extract the group ZIP and use Load unpacked on its extension folder. Copy temporary drafts before updating. Click Reload on the extension card, open a new tab and check **PROTOTYPE 0.16.8**. Developers can run npm run package to generate an extension-only ZIP.

The current flow has session-only **Beginner**, **Intermediate** and **Experienced** explanation views, 15 fictional examples across seven categories, and focused conflict actions. A fresh page starts in Beginner. All levels retain the same **47 scoped checks**, **13 task profiles**, critical warnings and access to deeper information. Changing the view does not rewrite a prompt or rerun analysis. The optional classifier and separate writer need model assets; the browser handoff and reminder do not. See [local model setup](LOCAL_CLASSIFIER_SETUP.md), [current architecture](CLASSIFIER_AND_API_PLAN.md), [criterion coverage](LOCAL_CRITERIA_COVERAGE.md) and [current revision notes](REVISION_0.16.8.md).

Use **Set up local AI helpers** on the wizard home page for browser-managed installation. The included standalone Windows model helpers also work from the extracted project folder, and npm run package:windows generates a separate setup ZIP. Basic review needs no local server or model download.

## Preview and example refinements

Changed preview wording is protected before a rebuild: the person can keep editing or explicitly replace it using current inputs. Confirmation does not authorize rebuilding another session or a subsequently replaced preview. Existing Undo retains the earlier artifact. Visible notices beside draft/preview fields explain that text stays in this tab and should be copied before closing or reloading; no prompt persistence was introduced.

The category-based example chooser describes a focused editing skill, a suggested action and an observation. Raw sample prompts start hidden behind **Show preview**, reset on category/example changes and reopen, and are loaded only after **Use this example**. The original multi-conflict code sample remains combined practice. No example inspection starts Review, inference, capture, installation or an API send. See [current revision notes](REVISION_0.16.8.md).

## In-plugin model setup

**Set up local AI helpers** opens model downloads. **Optional tools** remains the menu for extra prompt controls, saved preferences and evidence. If the local writer is absent, **Add the local writing helper** shows the same setup button beside the missing-model message; it opens the writing card without downloading. Download and generation each require a separate user action, and the existing preview is retained.

The home-page setup dialog downloads the chosen pinned model assets into Cache Storage, verifies JSON and model-weight checksums, and marks a model ready only after its entire installation finishes. Temporary caches are separate from the active installation. The manifest declares `unlimitedStorage` as an install-time permission for large model files. Chrome rejects it as optional. Download host access remains optional and is requested only after an explicit Download click. Download requests contain no prompt, credentials or referrer. The allowed download origins are Hugging Face and its hf.co CDN. The storage allowance does not start downloads or add website access. See [Chrome storage guidance](https://developer.chrome.com/docs/extensions/develop/concepts/storage-and-cookies).

Inference uses packaged local model files first, then the completed browser-managed installation. The inference adapter rejects remote URLs even though setup has a bounded network allowance. A failed model load can be retried after installation without reloading or losing the draft. Setup status checks files; it does not load a model or prove its output quality. The writing model remains resource-intensive and optional.

Browser downloads belong to this extension identity in this Chrome profile. They are not copied into Git, release ZIPs or saved draft folders. Removing or reinstalling the extension, or loading a different project folder as another extension, can require another download. Removing a browser download does not delete model files installed separately in the source folder.

## Try the complete flow

1. Choose an explanation view if useful, then paste a draft or open **Try an example** and select a category and practice draft. Loading an example uses the existing replacement confirmation and Undo path; it does not review automatically. Press **Review my prompt** when ready. The display choice stays in this session and is separate from saved review preferences.
2. In **Refine**, read a flagged point and answer in that same card. Every fresh Review starts at the first point. Use **Back** and **Next** to move between points; previous answers remain editable. A conflict offers **Show the problem** and **Help me resolve it** so the person can inspect current wording or choose the intended instruction. Known wording can be revised in a proposal after that choice; custom wording can still need manual correction. Questions depend on the requested task and supplied details. Placeholders are never facts added to the prompt. A bare “help” still needs an intended action; background alone does not supply it.
3. Optionally choose **Add details**, or open it from **Optional tools**. Select a category, edit its field and explicitly Add it. Only added, nonblank information enters composition; unadded or removed values stay editable in this session. Suggested instructions remain optional in the same tools menu. Check the inclusion summary, then choose **Build revised prompt** whenever ready. Build rechecks the current inputs; existing missing-task, conflict and stale-proposal guards remain. Values and edited selected instructions survive rechecking and Undo; an unrelated new source starts fresh.
4. In **Preview**, inspect and edit the proposal, then choose **Use this revision**, **Copy revision** or **Open in an AI chat**. Use replaces the draft with Undo / Restore available. Copy uses the exact preview. Browser handoff uses that same valid preview and opens a selected service. Copy & open keeps paste manual; the separate Fill empty chat box action offers protected placement after site access. The person inspects and sends there. It does not consume the proposal. The inclusion record describes that build and is marked when inputs change or the preview is edited manually; it does not certify the content of later edits. Earlier stages and answers remain available to edit. **Copy current draft** remains available if you want to keep your wording.
5. Open **Optional tools** for added details, instructions, answers, preferences and evidence. In Beginner, choose **More tools and references** to reach Review preferences, Compare models and Sources and guidelines. Building does not rerank models; selected instruction changes mark an earlier comparison out of date until Review. Copy & open does not insert text. Optional Fill empty chat box can place the approved preview in an empty composer; neither route presses Send.

The current workflow can use the supplied documents without an API. It uses prepared rubric records, benchmark data and deliberately implemented checks; it does not reread or understand every document on each review. Composition organizes and lightly rephrases supplied text. Conflicting recognized template instructions change only after your explicit help-level choice. **What changed, and why?** shows the actual changes in plain language. A separate, closed **Technical data for developers** control retains the machine-readable record; it is not needed to use or understand the result.

The local coverage policy has 22 criteria primarily supported by prompt checks, 32 by wizard controls and 113 requiring external evidence. Several criteria can explain the same finding; these are not 167 independent tests or a numerical prompt grade. “No cue found” does not establish that a prompt is complete, safe or accurate. The original reference data and historical measurements remain unchanged.

See [what the local method can do](LOCAL_METHOD.md) and [earlier release changes](../VERSION_HISTORY.txt).

For direct capture, first open ChatGPT or Gemini in a normal Chrome tab and put a draft in its composer. Click the extension toolbar icon on **that source tab**, then click **Capture draft** in the wizard. Capture reads the visible composer once, without conversation history. If the tab was closed, access expired, the site changed, or the composer is ambiguous, paste the draft instead. Live-site capture still needs manual verification; see the checklist below.

**Browser handoff is separate from Capture and API assistance.** The preview action offers ChatGPT, Claude, Gemini, Microsoft Copilot, Perplexity, DeepSeek, Qwen and Grok. **Copy & open** remains the default manual-paste route and needs no chat-site grant. **Fill empty chat box** is an explicit per-launch alternative: request only the selected origin, open its fixed HTTPS start page, prepare one strictly identified empty composer on an allowed start/new-chat route, recheck the preview, then commit the exact text. Conversation/login/unknown redirects, nonempty or ambiguous fields, navigation and user interaction refuse placement. There is no generic editable-field fallback. Complete text is verified after insertion; partial or uncertain results offer manual recovery. No prompt is placed in the URL, logged or retained as history.

Pending permission/copy/fill work is retired on changed or closed previews; duplicate launches are blocked. Preparation receives no prompt. The wizard port owns the operation, so disconnect cancels pending work and clears temporary page guards. Opened tabs remain after cancellation; closing cannot recall text already placed. The destination can observe inserted text before Send. Grants persist until removed in Chrome; disabling the reminder withdraws its seven site grants, after which autofill on those sites can ask again without enabling the reminder. Grok's independent grant is unaffected. Neither route sends automatically or guarantees account access, a blank conversation or exact model identity. Clipboard/open/fill failures are reported separately with manual copy/paste available. See browser handoff release notes and [integration decisions](CONTRIBUTION_INTEGRATION.md).

The exact current model starts unknown. Under **Current tool & exact model**, you can enter a label or exact benchmark ID. This is your selection; it does not verify which configuration the website serves.

## Optional site reminder

Open **Optional tools**, then **More tools and references** if needed, and **Review preferences → Site reminder**. An explicit Enable action requests optional access to the seven existing canonical chat origins. No chat-site grant is required during installation, and the reminder starts off. After the grant, a dynamic top-frame script adds only its own compact, dismissible launcher. It does not query editors, conversations or model selectors, and does not watch typing or page mutations. Clicking it asks the background worker to open the wizard using the authenticated sender tab; it never runs Capture or Review automatically.

The reminder's seven-origin list remains independent of the eight-service handoff registry. Upgrading does not clear a valid existing reminder opt-in or require Grok access. Grok has autofill only, and its independent grant is not removed by reminder Turn off.

Hide dismisses it for the loaded document, including in-page navigation and script reinjection. Turn off unregisters the reminder, removes existing widgets and withdraws the seven existing optional chat-origin grants. Model-download hosts and native API access are separate. Browser withdrawal of reminder access also disables it, with no automatic permission re-request. See v0.16.5 for scope, verification and the manual check.

## Preferences and session behavior

- Initial presets: **Balanced review**, **Writing help**, **Coding help**. Active settings are summarized; **Adjust & save preferences** opens the editable controls. These support settings are separate from the research scoring profile. Longer preset libraries page through six saved presets plus Neutral, without changing the active settings when paging.
- **Save** updates all settings in the active preset. **Save as…** creates another. Selecting a preset does neither; switching with temporary edits offers Cancel or explicit discard.
- **Remember this preference** saves only the field selected in **Preference to remember**, to the named active preset. With neutral settings, it offers a new preset built from neutral settings plus that one field. Other edits remain temporary.
- Rename, set one default, or delete presets under **Manage saved presets**. Deleting the default returns new sessions to neutral settings until another default is selected.
- Only whitelisted preference settings, preset metadata, tutorial dismissal/completion flags, the site-reminder boolean and nonsecret API connection/model selections use `chrome.storage.local`. Prompts, review records, revisions, context and credentials are never written there or logged. Provider credentials belong to the native companion's OS credential store, not Chrome storage.
- Prompt and review content, clarification answers and generated proposals live in the wizard page's memory. **Home** preserves the draft. **Start over** asks before clearing existing work; navigation away, closing that wizard tab or reloading clears the session. Closing the *source website tab* does not clear an already open wizard. Separate wizard tabs have separate prompt sessions. Start over preserves saved preferences and reloads the saved default.
- **Undo last wizard change** restores the draft, context and proposal state for up to 20 wizard actions. Use the browser's native Undo, such as Ctrl+Z, for text you typed. Loading an example or capturing a replacement draft asks before replacing existing work and clears the old draft's added context; Undo can restore that workspace. Clearing the session also clears its Undo history.
- There is no background typing monitor, prompt history, scheduled refresh or analytics. Optional API assistance runs only after an exact request preview and separate Send action. Installing the companion, opening setup and reading connection status do not submit prompts.

## Optional personal API assistance

**Connect AI service** opens a separate assistance dialog. Supported personal providers are OpenAI, Google Gemini and Hicap. A fresh shared release includes no personal connection, key or model preset: each person creates their own connection in the native companion. Hicap can be one person's local default without changing anyone else's setup. One default connection covers interpretation, recommendations and rewriting. Advanced settings can explicitly assign a connection/model to each stage; automatic model redirection remains separate work.

The extension communicates with the installed `org.promptwizard.companion` native host. The host allows specific extension identities, accepts narrowly defined actions, owns masked credential entry, and keeps keys in Windows Credential Manager or macOS Keychain. Provider destinations are fixed in the companion. API keys are sent only to the chosen service for authentication and are never returned to the extension. A compromised computer remains outside that guarantee. See [setup and data flow](API_SETUP.md).

Direct Gemini uses the fixed Google `https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent` endpoint with the key in the `x-goog-api-key` header, not a query string or browser field. Its native request adapter maps the same stage policy, input and output limit to Google's content format. See [Google generateContent](https://ai.google.dev/api/generate-content) and [API-key guidance](https://ai.google.dev/gemini-api/docs/api-key). OpenAI and Hicap keep their existing native request paths. Model IDs must actually be available and compatible; a syntactically valid name does not establish that.

Direct Anthropic/Claude is not implemented. Account-supported Claude access through Hicap is a gateway route, not native Anthropic authentication. Per-stage connection/model overrides remain explicit choices and add no provider privileges, browser-host grants or automatic task routing.

Every preview binds the complete current input snapshot, common review policy, assistance stage, connection, provider and model. Drafts, included context, clarification answers, selected instructions, desired outcome, current edited preview and help boundary must match at Send and before a response can be used. Provider errors are reduced to safe categories; untrusted model output is parsed, bounded and rendered as text. API feedback does not modify benchmark records, rankings or grades.

Interpretation and suggestions appear one point at a time. Kept answers and selected instructions join the existing local composition workflow; wording proposals enter the editable preview only after an explicit choice. Existing local conflict checks, exact Use/Copy and Undo continue to apply.

The local companion persists daily attempts, serializes provider requests and bounds input/output. Each submitted attempt consumes allowance even when a reply fails; there are no automatic paid retries. This limits accidental use on one machine and is not an account-wide monetary ceiling. A hosted gateway holding the owner's paid key is not implemented in this edition. Live provider success, installed Chrome interaction and Mac behavior still need explicit rehearsal on their target machines.

## How recommendations work

Prompt-refinement suggestions and the model shortlist serve different purposes. Deeper questions and optional instructions help you specify and check a task; they do not change the benchmark values or create evidence that a model is better for that task.

The bundled snapshot retains the supplied October 25, 2026 LiveBench release. An eligible variant needs a valid published result for the task's fixed category and exact recorded configuration. The initial profile uses that category's native 0–100 value with weight 1: `sum(weight × value) / sum(weight)`. Exclusions filter candidates. Unknown cost, speed or access cannot become an invented score; a strict verified-free requirement excludes candidates with unknown access.

Exact variants are ranked first; the family view shows each family's best *whole variant* for that one metric. Ties share a rank and remain visible at the cutoff. The current exact variant can be inspected separately. Links do not establish consumer access to these variants.

The provisional `livebench-absolute-bands` v1.0 policy maps ≥85 to **Very strong fit**, ≥70 to **Strong fit**, ≥50 to **Moderate fit**, and lower valid values to **Limited fit**. These are unvalidated class-prototype thresholds for a benchmark proxy, not success probabilities. A winner receives no special label merely for ranking first. Missing evidence gets **Not enough evidence**, with no score or fit band. **Mixed evidence** is reserved for comparable conflicting findings; the current source/configuration gaps do not justify asserting such conflict.

Arena is retained separately, with conservative configuration matches and no numerical blend. Artificial Analysis has no collected model values. Horvitz/HAX/Nielsen are criteria, NIST is a framework, TrustLLM is historical methodology, and FMTI concerns December 2025 developer disclosures. They do not supply current product ratings or a nine-source model score. General prompt additions are proposed interventions whose benefit has not been tested.

## Development and verification

Node 20+ is needed only for the development commands; Python 3.10+ is needed only for importing references and preparing assessments. No `npm install` is needed for the core prototype.

```powershell
npm test
python tools/import_reference.py --check
python -m unittest discover -s tests -p 'test_*.py' -v
npm run preview
npm run package
npm run save:draft -- --label before-feedback
```

The development preview runs at `http://127.0.0.1:4173` and exercises local review without Chrome APIs; its saved presets use that origin's local storage. Capture, automatic chat-tab opening, site reminders and native-companion operations require the installed extension. It is a development aid, not an installed-browser verification substitute. Browser fixture/UI regression scripts additionally require Playwright and Chrome; use an existing installation or set `CODEX_NODE_MODULES` to the bundled Node package directory. No Playwright dependency is required to install/use the extension.

```powershell
node tests/capture-browser.mjs
node tests/ui-browser.mjs
```

Browser test scripts use fictional local fixtures and an isolated headless browser. They do not access a personal browser profile or authenticate to live ChatGPT/Gemini. The earlier v0.12 browser smoke runner was maintained and syntax-checked but was not executed under that review's extension-page inspection restriction. Subsequent standalone fixture checks, when executed, are recorded separately in build status; they are not observations of a personal signed-in site or the installed wizard. Earlier browser reports/screenshots describe 0.1.0. Node explanation/rendering/structure tests and the proposed manual walkthrough are separate checks; they do not establish installed layout, keyboard or screen-reader behavior. The historical v0.16.5 execution totals and package checks are retained in its validation. Use [build status](BUILD_STATUS.md) for later validation; do not treat that historical total as current-release execution. Model tests use simulated embeddings and writing outputs. Actual model loading and writing quality have not been revalidated; the supplied earlier classifier trial is described separately in the model setup guide.

Reference rebuilding and review workflow: [data notes](../data/README.md), [human-reviewed assessments](../data/assessments/README.md). The importer uses only Python's standard library and preserves the original XLSX files. To rebuild after an intentional reference update: `python tools/import_reference.py`.

The [manual saved-draft guide](SAVING_DRAFTS.md) explains dated copies. The release ZIP includes required reference data and the local inference runtime, but excludes downloaded model weights and Mac metadata. Models can be installed separately from the source project. The recorded v0.16.5 checks passed **567 JavaScript tests, 8 Python integrity tests and 133 syntax checks**, with 63 exact extension files and 67 Windows bundle files. These totals are software verification, not user or model-quality outcomes.

## Manual Chrome integration checklist

Record each site separately with Chrome version, date, page/account context and exact visible composer state. Use fictional prompts.

| Check | ChatGPT | Gemini |
| --- | --- | --- |
| Opening the wizard alone does not read/review the draft | Not tested live | Not tested live |
| Capture reads only the current visible composer, preserving line breaks | Not tested live | Not tested live |
| Editing after capture does not change the wizard snapshot | Not tested live | Not tested live |
| Capturing again requires a deliberate click | Not tested live | Not tested live |
| Empty/ambiguous composer offers paste recovery | Not tested live | Not tested live |
| Origin navigation or closed source tab fails without losing wizard text | Not tested live | Not tested live |
| Exact model remains unknown after capture | Not tested live | Not tested live |

The adapters' synthetic DOM checks and mocked background checks are separate from these live checks. Installation and `activeTab` permission lifecycle in an actual loaded extension also require a manual pass.

For each of the eight browser destinations, separately record whether **Copy & open** copies the exact edited preview, opens the chosen site, and permits a deliberate New chat/paste step. Do not infer logged-in success or exact model selection from the fixed link. For optional Fill empty chat box, separately test empty, existing-draft, multiple-field, sign-in/redirect, permission-denied and cancelled cases. Compare the complete placed prompt, including line breaks; ensure no Send occurs. Record any refused placement as fallback, not verified autofill success. Then test the optional reminder: absent before Enable; no automatic capture when clicked; **×** stays hidden through in-page navigation; reload allows it again; Turn off removes it from existing tabs and after reload. Check layout, keyboard navigation and screen-reader labels on the actual presentation machine. All of these installed observations remain pending.

## Project records

- [Build status and test limits](BUILD_STATUS.md)
- [v0.16.8 oversight fixes and verification](REVISION_0.16.8.md)
- [Earlier releases and changes](../VERSION_HISTORY.txt)
- [Contribution integration decisions](CONTRIBUTION_INTEGRATION.md)
- [Implementation defaults and deferred work](IMPLEMENTATION_NOTES.md)
- [Inspection status, proposed group walkthroughs and finding template](HEURISTIC_EVALUATION.md)

Implementation lives under extension, current development utilities under tools, and reference data under data. The original reference workbooks and overlapping JSON are included for reproducible checks. See [VERSION_HISTORY.txt](../VERSION_HISTORY.txt) for earlier releases.
