# Demo and acceptance guide · v0.16.8

**Current group rehearsal guide · Updated December 2, 2026**

Use fictional drafts and the current project folder on the presentation computer. Start with the [README walkthrough](README.md#try-the-demo); the [release notes](docs/REVISION_0.16.8.md) describe the current preview, API and keyboard refinements. Copy temporary work before reloading or updating, then open a fresh wizard tab showing **PROTOTYPE 0.16.8**.

The extension is implemented, but installed behavior and user understanding still need observation. The software checks linked in [BUILD_STATUS](docs/BUILD_STATUS.md) are separate from class rehearsal, human review and measured prompt quality. Do not describe mocked API/model fixtures as successful live integrations.

## Current recording plan · Windows first

Use a PC for the main recording. Prioritize **ChatGPT and Gemini** for browser continuation; add Claude only if it rehearses easily. Keep **Copy & open** ready when autofill refuses a page. The plan is not a record that any installed check passed.

1. **Record the basic flow first.** Follow the focused hints-only example below through clarification, an added detail, preview editing and Copy. This gives the video a complete working path without optional AI.
2. **Keep the comparison fair.** Save one fictional input, context, selected additions, help boundary and starting preview in a local text file. Restore those same inputs between modes; keep the same guidance level and chosen stage. For wording, contrast the rules-built proposal, local Qwen wording and the personal API's **Suggest better wording** stage. Inspect what each retains or changes; this small demonstration is not a quality benchmark. Record any additional request instructions or context rather than implying identical payloads.
3. **Separate the two local helpers.** MiniLM is the BERT-family task classifier: it suggests a task label and can abstain. Qwen is the separate writing model. A task-label suggestion is not a prompt rewrite and should not be ranked against one.
4. **Rehearse Hicap with one connection and model first.** Enter the API key only in the companion's own window, off camera. Use the exact nonsecret model ID available in the user's Hicap account; do not invent a default or assume availability. Keep advanced per-stage routing out of the initial demo. Personal API assistance runs inside the wizard through that connection and an explicitly previewed and approved request. The same Hicap connection can later try another model if the account actually offers it, with its model ID and result recorded separately. Opening ChatGPT or Gemini in a browser is a continuation route: it does not prove API assistance works or identify which backend Hicap serves. Keep account details and balances out of the video. A direct Google Gemini API check uses a separate **Google Gemini** connection and Google AI Studio key, not the Hicap key or the Gemini website login. Other users choose OpenAI, Google Gemini or Hicap in the same shared release; no personal configuration is distributed.
5. **Use honest fallback clips.** If local inference or the personal API is unavailable, show its setup/recovery path and discuss the intended role. Label any illustrative mock **“Wizard-of-Oz — simulated output, not a live model result.”** Label reused output **“Previously recorded”**, with its actual build/model/date if known. Do not invent results, timings or successful connections, or imply a simulated clip ran through the current tool.
6. **Keep Mac scope small.** A Mac clip may show basic review and browser continuation after those paths are actually checked there. Do not present Mac local/API installation or inference as working until that installation is verified. Use the PC recording for the main three-mode sequence.

Before recording, reload the installed build and open a fresh wizard tab. Rehearse the exact path once, then fill in the evidence table. Leave entries blank until observed; an unavailable path can be recorded as **not tested**, not converted into a pass.

| Clip or check | Machine / build | Inputs / stage / model | Observed result and fallback | Live / previously recorded / simulated |
| --- | --- | --- | --- | --- |
| Basic review, hints boundary and exact edited preview | | | | |
| MiniLM task suggestion or abstention | | | | |
| Qwen wording with the same starting preview | | | | |
| Hicap API wording with the same starting preview; exact available model ID | | | | |
| Direct Google Gemini API connection, if included; separate Google key and model ID | | | | |
| ChatGPT and Gemini: copy/open, optional fill, existing-draft refusal | | | | |
| Claude, only if included | | | | |
| Mac basic review and browser continuation, only if included | | | | |

## Core class walkthrough · about five minutes

1. **Orient briefly.** Start in Beginner view. Show **Quick tour**, then skip or finish it. Explain that Review starts only when chosen; the tour does not edit, capture, download or send anything.
2. **Choose focused practice.** Open **Try an example → Code → Choose hints or a full answer**. Read what it practices. **Show preview** is optional; **Use this example** loads it and **Review my prompt** starts the review.
3. **Inspect a conflict.** Choose **Show the problem** to locate hints-only versus corrected-code wording. Show that a manual edit is possible, then use **Help me resolve it → Hints only**. Inspect the resulting proposal, with the supplied code and chosen learning boundary retained.
4. **Add one useful detail.** Open **Add details**, select an audience or limit, enter fictional text and choose **Add detail**. Check the inclusion summary. Build again when ready; typing into an unadded field alone does not include it.
5. **Protect an edit.** Edit the full preview, change a detail, choose **Refine and rebuild**, then choose **Build revised prompt**. **Keep editing** must preserve that exact text. If you approve rebuilding, Undo can recover the earlier workspace.
6. **Finish without a service.** **Copy revision** and paste into a local text editor. Contrast **Use this revision**, which replaces the wizard's draft with Undo. Neither submits a prompt to a model.

The focused example demonstrates one important choice. The original multi-conflict schoolwork draft remains available as combined practice. Optional advice can remain; the user does not have to complete every suggestion to finish.

## Optional browser continuation · no API setup

From a valid edited preview, choose **Open in an AI chat**, select a service and choose **Copy & open**. It should copy the exact preview and open the fixed service address. Sign in if needed, choose New chat if it resumes an older conversation, paste and inspect before sending. You can stop before sending for the class demo.

The eight destinations are ChatGPT, Claude, Gemini, Microsoft Copilot, Perplexity, DeepSeek, Qwen and Grok. Choosing a service does not choose an exact model or guarantee a new thread/account entitlement. This browser route needs no API key, native companion or local model. If the clipboard is blocked, the dialog has an error-only manual-copy field; if opening fails after a successful copy, the message must distinguish the outcomes.

### Optional placement instead of paste

In the same dialog, select a service and choose **Fill empty chat box**. Allow only that site if Chrome asks. It should open a fixed start page and place the complete current preview only when one empty composer is identified. Inspect the text there; the tool never presses Send. Do not type or click in the destination while waiting: interaction stops the attempt. Existing drafts, ambiguous/hidden fields, conversation/login redirects or unsupported layouts must fall back to manual paste rather than guessing.

Also try denying access, closing the dialog or changing the preview during a controlled pending attempt. No retired preview should be placed. Tabs already opened remain, and closing cannot recall text already placed. The site can access inserted text before Send. Access stays granted until removed; turning off the reminder withdraws its seven site grants, while Grok's autofill grant remains separate. Record actual results per service, not one general pass. Real signed-in compatibility remains unverified until rehearsed.

## Optional quiet reminder

Open **Optional tools**, choose **More tools and references** if needed, then **Review preferences → Site reminder**. It must start off. Enable requests optional access to the seven existing canonical chat sites; do not approve it merely to claim the core offline demo works.

Confirm an already enabled seven-site reminder remains enabled after upgrading. Grok is handoff/autofill only, so no Grok reminder is expected. Reminder Turn off withdraws those seven grants and leaves any separate Grok autofill grant unchanged.

If demonstrating it, inspect the small static Librarian button on a chat page. It should not pop up, animate, read a draft, steal focus or start Review. **×** hides it for that loaded page, including in-page navigation; reload can show it again. Clicking it opens a wizard without importing text. **Turn off** removes existing buttons and withdraws this feature's optional site access. Check actual corner overlap and keyboard access on the presentation computer.

## Capture is a separate inbound check

On ChatGPT or Gemini, type a fictional unsent draft, click the extension toolbar button on that tab, then choose **Capture draft** in the wizard. Opening alone must not read it. A capture should preserve line breaks and read only the current visible composer, without history or model identification. Unsupported, closed, changed or ambiguous sources must offer paste recovery.

The eight outbound destinations do not add Capture adapters for the other six services. Live Capture remains unverified until this installed check is actually performed. Keep the paste-based core rehearsal ready if capture is unavailable.

## Optional AI demonstration

| Route | What may be shown | What must be recorded |
| --- | --- | --- |
| Local helpers | Explicit model download/setup, a requested task suggestion or wording proposal, and accept/reject. | Actual model identity/assets, computer, timing, success/failure and any changed facts/help limits. No quality claim from file availability alone. |
| Personal API | Connect AI service, chosen stage/model, exact Preview request, separate Send, and explicit keep/apply. | Real versus simulated connection, approved content, provider/model, usage/error and result. A key goes only in the companion window; do not expose it in a recording. |
| No optional setup | Inspect the recovery/setup explanation, then continue locally. | Label setup or inference as not performed. Do not substitute a fixture for a live success. |

Actual provider use can incur charges. Stopping does not recall data already sent. Automatic routing, desktop-app handoff and owner-funded shared testing are not part of this edition. Use [API setup](docs/API_SETUP.md) or [local-model setup](docs/LOCAL_CLASSIFIER_SETUP.md) for an intentional rehearsal of those paths.

## Record acceptance observations

Use **pass**, **fail** or **not tested** with build, guidance level, date, computer/Chrome version, fictional input, action, expected result and actual result. A pass is specific to those conditions.

| Check | What to observe |
| --- | --- |
| Clear and vague requests | “Explain photosynthesis.” can finish without optional details; “help” asks for an intended task and does not invent one. |
| Task/source boundary | The supplied summary example stays summarization despite quoted debugging words. The screen-design example does not acquire a prompt-writing Output request. |
| Help boundaries | Hints-only/diagnosis-only wording survives Build and direct edits are checked against the current preview. |
| Included details | Only added, selected, nonblank inputs enter the proposal; source/code/text are retained and repeated Build does not duplicate answers. |
| Edit protection | Keep editing preserves the preview; explicit rebuild uses current inputs; Undo restores earlier work. |
| Freshness | Changed source/details block stale preview use. Selected-instruction changes mark the earlier comparison stale; Build does not clear it, Review does. |
| Exact use/copy/open | Use and Copy match the edited valid preview. Browser handoff opens only the chosen service and leaves the workspace intact. Copy & open keeps paste manual; explicitly chosen autofill refuses nonempty/uncertain fields. No automatic Send. |
| Autofill protection | Empty unique composer only; unchanged complete text; no overwritten draft, wrong field, stale placement or Send. Test denial, navigation, cancellation and partial acceptance separately. |
| Optional recovery | Denied access, missing model/companion, clipboard failure and provider errors leave ordinary local review available. |
| Memory | Home preserves work; Start over asks before clearing. Closing/reloading clears prompt work, while explicit saved settings/model assets have their separate lifecycle. |
| Access | Real labels, focus, Escape/close, keyboard order, screen-reader announcements, zoom and narrow-window layout are usable on the installed build. |

## Heuristic review and evidence status

The v0.16.2 evaluation used three independent AI source/semantic reviewers. It produced six raw findings consolidated into five recommendations: none at 3/3, one at 2/3 and four at 1/3. v0.16.3 implemented those corrections. Original reports and severity judgments remain historical; browser handoff and the reminder were added afterward.

For a human group walkthrough, inspect independently before discussing findings. Record concrete evidence, severity and a minimal recommendation; merge only matching problems/corrections, keeping disagreement visible. Reviewer overlap is not priority, frequency or a product score. No human group session, learning gain, external usability study or improved downstream output is claimed until recorded evidence exists.

The [testing guide](codex/PROMPT_WIZARD_TESTING_GUIDE.md) provides broader scenarios. The separate [assessment utility](data/assessments/README.md) can organize criterion-linked observations, but does not automatically run trials or certify a reviewer judgment. Preserve the source roles described in [START_HERE](START_HERE.md) when preparing the assignment report.
