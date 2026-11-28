# Local classification and optional API assistance

**Current working edition 0.15:** optional local classification, separate local writing proposals, guided browser-managed model downloads and personal-key API assistance. The API path uses an installed native companion, OS credential storage, a complete request preview and explicit Send; one default connection covers all three assistance tasks, with optional per-task connection/model choices. Automatic routing and a hosted shared-testing service remain separate work. See [local setup](LOCAL_CLASSIFIER_SETUP.md), [personal API setup](API_SETUP.md) and [build status](BUILD_STATUS.md). Source implementation and simulated tests do not establish live provider success, installed cross-platform behavior, model quality or an independent security audit.


Original planning note from November 20, 2026. **Status at that time: architecture proposal, not an implemented integration.** No model was downloaded or trained, no credential field or secret store was added, and no provider request was made for this plan. At that point, the offline wording rules and user-controlled guidance were the working baseline. The implementation status above supersedes that historical note; statements below about a future connection describe the earlier proposal.

## Three separate responsibilities

| Layer | Proposed responsibility | Authority it should retain |
| --- | --- | --- |
| Local rules and composition | Explain recorded wording cues, collect clarifications, assemble an editable prompt, check current conflicts and source freshness. | Existing deterministic checks, preview guards, Undo and the fixed evidence policy. |
| Optional local classifier | Suggest a task/category label when wording rules cannot recognize a useful paraphrase. | A correctable suggestion with an unknown/abstain route. It does not choose the person's intent or experience level. |
| Optional remote language model | Suggest more flexible questions, explanations or wording after an explicit request. | A separate proposal for the person to inspect. It cannot silently apply a draft or change benchmark data/ranking. |

Beginner, Intermediate and Experienced are presentation choices made by the user. They do not need a classifier, and they should not alter which critical conflicts are checked. Keep all levels' further explanations available on demand.

## Where BERT could help

BERT has an encoder implementation with a sequence-classification head. A trained classifier can map text to a defined set of labels; selecting a general pretrained BERT checkpoint does not provide this project's labels or evidence of accuracy. The recommendation here is to test a small BERT-family classifier for task categorization, rather than treating it as the component that writes a complete revised prompt. This separation is an application design judgment, supported by the documented classification interface. [Hugging Face BERT documentation](https://huggingface.co/docs/transformers/model_doc/bert#transformers.BertForSequenceClassification)

Start with expressed task labels aligned with the application's existing task IDs. Keep prompt drafting distinct from the nested topic of that prompt. Allow ambiguous, mixed and unsupported requests to remain unknown or to ask the person. A model score is not a calibrated probability that an interpretation is correct. Never use the classifier to infer a person's skill, protected traits, consent or intended help boundary.

The classifier should run only after the person's deliberate Review action. Its optional output can propose a task category and explain that it is a suggested interpretation. Keep correction easy. Existing rules still check actual contradictions, missing intent, empty previews and stale inputs. A classifier prediction must not bypass those guards or invent a model-comparison metric for an unsupported task.

## What offline model execution requires

Transformers.js supports browser inference and text classification through ONNX Runtime. That makes an in-browser classifier technically plausible; it does not establish that a particular trained model is fast, accurate or compatible with this extension. Evaluate its actual size, load time, latency and memory on the intended machines. [Transformers.js overview](https://huggingface.co/docs/transformers.js/en/index)

Hosted model files and runtime binaries are defaults that need explicit configuration. A first-run download followed by caching should be described as a download-dependent feature, not an installation that works offline immediately. For a fully packaged offline option, pin and bundle the compatible model, tokenizer/configuration, JavaScript and WASM assets, set local paths, and disable remote model loading. Test with networking unavailable, including missing assets and interrupted loads. [Custom model configuration](https://huggingface.co/docs/transformers.js/custom_usage), [environment configuration](https://huggingface.co/docs/transformers.js/en/api/env)

The current manifest permits local scripts and same-origin connections and does not enable WASM compilation. Any ONNX/WASM integration needs a reviewed manifest/build change. Chrome documents how `wasm-unsafe-eval` affects extension-page execution; do not solve a load failure by enabling arbitrary evaluation or a remote script host. [Chrome extension CSP](https://developer.chrome.com/docs/extensions/reference/manifest/content-security-policy)

Bundle executable library/runtime code rather than loading it from a CDN. Manifest V3's remote-code rules include JavaScript and WASM; model distribution, licensing and packaging should be assessed separately for the selected artifact. [Chrome remote hosted code policy](https://developer.chrome.com/docs/extensions/develop/migrate/remote-hosted-code)

Keep a rules-only fallback if the classifier is absent, disabled, too slow or fails. Model assets are persistent application data; prompts, predictions and corrections should remain in session memory unless a separate, explicit evaluation workflow authorizes retaining particular fictional or consented cases.

## Verify a classifier before making it authoritative

1. Prepare labeled synthetic/consented requests using the existing taxonomy, including ambiguous and unsupported cases. Split evaluation from training by underlying scenario so minor paraphrases cannot leak between sets.
2. Compare the existing rules, classifier alone and the proposed combined route on the same held-out set. Record task/category errors, abstention, unnecessary questions and missed conflicts separately.
3. Include short requests, conversational phrasing, negation, quotes/code/source material, prompt-drafting requests about technical work, mixed tasks and hints-only schoolwork. Examine condition-specific failures, not just an overall average.
4. Select any confidence/abstention policy using held-out validation. Do not display an arbitrary confidence percentage to the person or choose a threshold merely because it sounds reassuring.
5. Run an actual first-time task walkthrough. Record whether people understand and correct the interpretation, preserve their intent and recover from an incorrect suggestion. Software test results do not establish that benefit.

The existing source records and numerical ranking policy remain independent of these experiments. A better label prediction does not add new benchmark results or a new model-quality grade.

## User-provided API keys

**A browser key field cannot guarantee secure custody.** Chrome's privacy guidance warns against keeping sensitive information in extension storage because that storage is not encrypted. Current storage documentation distinguishes persistent/local or synced data from in-memory session storage; a shorter lifetime still does not make a browser-held credential a secret vault. Never put provider keys in presets, extension/local web storage, prompt records, exports, URLs, console/error logs or source code. [Chrome privacy guidance](https://developer.chrome.com/docs/extensions/develop/security-privacy/user-privacy), [Chrome storage API](https://developer.chrome.com/docs/extensions/reference/api/storage)

OpenAI explicitly recommends keeping secret API keys out of browser code and routing requests through a backend. That supports choosing a credential boundary before implementing a Bring Your Own Key interface. Other providers' supported authentication and client restrictions must be checked when a provider is actually selected. [OpenAI API-key safety](https://help.openai.com/en/articles/5112595-best-practices-for-api-key-safety), [OpenAI credential lifecycle](https://developers.openai.com/api/docs/guides/api-keys)

### Recommended desktop route

Use an optional local companion that accepts the user's key through its own credential setup and keeps it in an operating-system credential store. The extension sends only an authorized, validated request to that companion; the companion sends HTTPS requests to the chosen provider. The key is not returned to the extension. On Windows, Credential Manager or a reviewed DPAPI-based implementation provides an OS-backed storage option; this reduces exposure but does not protect against every compromise of the user's account or device. [Microsoft credential-handling guidance](https://learn.microsoft.com/en-us/windows/win32/secbp/handling-passwords)

Chrome Native Messaging is a possible transport: an installed native host declares the allowed extension origins. This requires a companion installation and an additional reviewed permission; it is not currently configured. Avoid turning a helper into an arbitrary command runner or an unauthenticated localhost proxy. Validate the extension identity, message schema, request identifier, provider destination and bounded request size, and reject replayed or unexpected actions. These validation requirements are proposed design controls, not a completed security assessment. [Chrome Native Messaging](https://developer.chrome.com/docs/extensions/develop/concepts/native-messaging)

### Alternative deployment

A user-controlled backend can hold the provider credential and authenticate the extension with a short-lived application session. A team-hosted backend would create an additional key-custody and data-retention responsibility; it should not be assumed without an explicit deployment decision. In either route, allowlist provider destinations so a supplied URL cannot redirect a stored key to a different service. Encrypting a key in browser storage while shipping its decryption secret in the same extension is not the credential boundary proposed here.

An extension-only, memory-only key experiment would still expose the credential to the client runtime and would conflict with the cited OpenAI client-side guidance. Do not label that option secure production key storage or make it the default architecture.

## Explicit remote request and recovery

Before adding a live adapter, select the provider, authentication/deployment route, endpoint, model and supported limits. The person should then see the actual destination and exact prompt/context/answers/instructions to be sent, choose Send separately, and retain their local work if they cancel or the service fails. Do not ask someone to paste a key into chat or commit one to the project.

Freeze the complete composition payload for preview; the existing `buildRemotePreview` boundary needs extending if the live feature will use staged goals, answers or selected instructions. Revalidate the destination and exact content at Send. Keep credentials outside that preview, prompt and Undo records. Review the current provider error path before use: raw exception messages could contain sensitive request information, so return sanitized error categories and redact diagnostics instead.

Add cancellation/timeouts, bounded output and retries, provider-available permission/usage controls, and a clear way to disconnect/delete local credential access. Explain that cancelling after transmission cannot recall a request. Remote output remains untrusted proposed text: render it safely, validate its structure, preserve the current intent/help boundaries, and require an explicit Use action. Test unauthorized sends, changed previews, unavailable credentials, destination mismatch, malformed responses and service failure. The offline flow must continue to work throughout.

## Implementation order and current boundary

| Stage | Concrete deliverable | Status of this plan |
| --- | --- | --- |
| Human guidance | Selectable explanation depth, useful examples, actionable conflict recovery, and a first-time walkthrough. | Local UI work is separate from this architecture note. |
| Classification experiment | Labeled held-out corpus, explicit abstention, pinned model/runtime assets and rules fallback. | Proposed; no model selected, trained or installed here. |
| Credential/deployment choice | Local companion or user-controlled backend, provider-specific threat model and reviewed permission changes. | Proposed; no keys collected or stored. |
| Optional generation | Exact request preview, separate Send, safe response proposal, failure recovery and end-to-end checks. | Proposed; no live provider request or spending. |

The classifier and API features should be optional enhancements to the user's decisions, not prerequisites for understanding or using the Librarian.
