# Prototype implementation choices

**Current working source: v0.16.8 · December 2, 2026.** These reversible choices implement the current specifications. They describe source behavior and recorded local verification, not validated prompt benefit or a security/usability certification. Earlier release notes preserve the decisions as they stood at those versions.

## Guidance and editing

| Choice | Current behavior and purpose |
| --- | --- |
| Extension surface | A full-page wizard tab opened from Chrome's toolbar or the optional site launcher. Opening never captures or reviews a draft. No framework or bundler is required to run it. |
| Guided stages | Draft → Refine → Preview. Review/Build advances the visible stage; earlier stages remain available. One active point uses Back/Next, and optional tools are separate from the findings count. |
| Explanation depth | Beginner starts each page; Intermediate/Experienced reveal more detail. These presentation choices do not alter checks, critical warnings, source policy or prompt content. |
| Quick tour | A skippable, replayable orientation explains the current controls without loading an example, editing work, downloading models or sending requests. Only dismissal/completion preference is retained. |
| Practice | Fifteen fictional examples across seven categories describe a skill, action and observation. Show preview starts collapsed; Use this example loads only its draft through confirmed replacement/Undo. Review is separate. |
| Clarification | Findings and questions share one editor. Explicit task/goal answers can supply intent; background cannot. Skipping does not fill missing information. A concise complete request can finish without every advisory answer. |
| Optional details | Seven categories show one editor at a time. Add/Remove is explicit. Only selected, nonblank content enters Build; unselected values stay editable in the current session. |
| Conflict recovery | Show the problem exposes current excerpts; Help me resolve it asks which instruction to keep. Recognized wording can be changed in a proposal after an explicit choice, preserving code/source; custom conflicts can need manual edits. |
| Preview | Build organizes supplied material and makes only bounded changes. Use replaces the draft; Copy copies the exact current preview; browser handoff leaves the candidate unconsumed. Empty, stale, missing-task or conflicting previews retain their guards. |
| Edited-preview protection | A rebuild asks before replacing text changed directly in the preview. Keep editing preserves it. Approval belongs to that exact candidate/text; Undo can restore a replacement. |
| Explanation | What changed, and why? records supplied inputs and changes from the initial local Build. Later manual/AI wording can differ; current validation is distinguished from the initial record. |
| Recovery | Source replacement confirms clearing unrelated context. Start over confirms clearing occupied prompt work. Up to 20 wizard actions can be undone; native browser Undo handles typing. |

The v0.16.3 repairs keep source/quoted/code material from changing the active task, share explicit prompt-deliverable detection between Review and Build, mark comparisons stale when selected instructions change, reuse a matching API task answer, and qualify preview-origin explanations. Original inspection and repair record are separate evidence.

## Capture, handoff and optional access

| Route | Implemented authority |
| --- | --- |
| Capture draft | One explicit import from a visible top-frame ChatGPT/Gemini composer, using the original toolbar/source tab or already-approved access. No chat history, background typing monitor or automatic read. Unknown model identity stays unknown. |
| Browser handoff | A bounded chooser for ChatGPT, Claude, Gemini, Copilot, Perplexity, DeepSeek, Qwen and Grok. Copy & open retains manual paste. A separate Fill empty chat box action requests selected-site access and uses prepare/commit with current-preview, empty/unique composer, interaction, navigation, cancellation and complete-text checks. No generic fallback, overwrite, prompt query or Send. Service scripts can access placed text before sending; exact backend/account behavior is not guaranteed. |
| Site reminder | Off by default. A closed setting inside Review preferences requests seven existing optional canonical chat origins on Enable. Dynamic top-frame injection adds its own static isolated widget; no editor, history, typing or model-selector reads. Clicking opens the wizard only. |
| Dismiss/disable | The widget's × lasts for the loaded page, including reinjection and in-page navigation. Turn off unregisters, removes mounted widgets and withdraws reminder grants. Revocation clears the opt-in. Cleanup after revocation uses tab IDs to message existing listeners, not page URLs/text or new injections. |
| Permission split | Required activeTab, scripting, storage and unlimitedStorage; optional nativeMessaging; optional Hugging Face download origins and seven reminder origins plus the independent Grok autofill origin. No required host grants or static content-script declarations. Enabled reminders do have optional persistent site access and dynamic scripts. |

The reminder intentionally keeps the original seven-origin list, independent of the expanded handoff registry. Existing enabled preferences remain compatible; Grok autofill uses a separate origin that reminder Turn off does not withdraw.

For Beginner, **More tools and references** reveals Review preferences inside Optional tools. The reminder introduces no new main-screen popup or typing nudge. Native layout, overlap, keyboard and screen-reader behavior still require installed checks.

## Optional AI helpers

The bundled Transformers.js/ONNX WebAssembly runtime uses separately installed MiniLM classifier or Qwen writer assets. Browser-managed downloads are pinned, staged and checksum checked; file-based installers remain alternatives. Installation is separate from inference. The classifier is a correctable/abstaining suggestion after Review; the writer is an explicitly requested proposal from a current preview. Inference refuses remote model URLs. Missing or failed helpers leave ordinary review available.

Personal API assistance is implemented separately through the installed native companion. It owns masked key entry and OS credential storage, validates allowed extension identities and sends authorized requests to fixed OpenAI/Gemini/Hicap destinations. One default connection covers interpretation, recommendations and wording; advanced per-task overrides are explicit. Preview/Send/keep/apply are distinct. No automatic routing or owner-funded gateway is implemented. Daily attempt limits and bounded requests prevent some accidental use but are not dollar caps. [API setup](API_SETUP.md) retains the real-provider/Mac verification limits.

## Data, evidence and persistence

Local analysis has **47 scoped checks across 13 profiles**. The policy retains all **167 criterion identities**: 22 prompt-check definitions, 32 workflow controls and 113 requiring external evidence. Shared concepts are not independent observations. A missing warning is not a criterion pass, model-safety grade or prompt score.

The fixed benchmark comparison uses one relevant LiveBench category at weight 1 for supported tasks, with native values and exact configurations retained. Exact variants are ranked before a family's best whole variant is shown. Ties stay tied at the cutoff; missing evidence is not zero. Provisional absolute bands use 85/70/50/0 and are not success probabilities. Unsupported tasks remain unranked. Arena is separate; historical disclosure criteria are not current model ratings. No nine-source numerical blend is invented.

Prompt/review/context/answer/preview and Undo content stays in wizard memory and clears on pagehide/reset. Explicit Copy places text on the normal system clipboard; explicit API Send transmits its previewed payload. After manual paste or explicitly requested autofill, the destination can access text under its own policies, even before Send. Site grants remain until removed; turning off the reminder withdraws its seven site grants and a later autofill there may request them again. Grok's independent grant is unchanged. Chrome storage retains whitelisted preferences, preset metadata, tour flags, nonsecret API selections, local model assets and the reminder boolean; credentials belong to the companion's OS store. No prompt history or telemetry is added.

The CSP allows bundled scripts/WASM and bounded Hugging Face setup connections, not remote executable libraries or arbitrary extension-side API endpoints. Drafts and proposed responses are rendered as text/textarea values. The local development server is a loopback aid; no server must stay running for users. Release ZIPs exclude downloaded weights and credentials.

## Recorded verification and remaining observation

The v0.16.5 record contains **567 passing JavaScript tests, 8 Python integrity tests, 133 syntax checks**, a 63-file extension archive and 67-file Windows bundle with exact bytes/CRC checks. The independent v0.16.2 AI source inspection produced six raw findings and five recommendations; v0.16.3 implemented them. That inspection is not a human walkthrough or measured learning outcome.

Installed browser layout/focus/clipboard, live Capture selectors, login/new-chat behavior, actual model loading/quality, authenticated API/credential operation and Mac compilation still need deliberate target-machine observation. Existing browser restrictions were not bypassed to claim those results. Source and simulated checks do not establish lower cognitive load, better prompts, fairness, security certification or improved learning.

Codex generated implementation, tests and documentation with parallel agents under the user's direction. v0.16.6 selectively adapts the supplied group contribution's filler/destination idea within our current architecture; see [integration and attribution](CONTRIBUTION_INTEGRATION.md). The original source definitions and earlier supplied versions remain preserved. [Build status](BUILD_STATUS.md), [current architecture](CLASSIFIER_AND_API_PLAN.md) and [criterion policy](LOCAL_CRITERIA_COVERAGE.md) provide the current evidence boundaries.
