# Demo and acceptance guide · v0.16.5

**Current group rehearsal guide · Updated November 30, 2026**

Use fictional drafts and the current project folder on the presentation computer. Start with the [README walkthrough](README.md#try-the-demo); [release notes](docs/REVISION_0.16.5.md) explain the latest reminder. Copy temporary work before reloading or updating, then open a fresh wizard tab showing **PROTOTYPE 0.16.5**.

The extension is implemented, but installed behavior and user understanding still need observation. The software checks linked in [BUILD_STATUS](docs/BUILD_STATUS.md) are separate from class rehearsal, human review and measured prompt quality. Do not describe mocked API/model fixtures as successful live integrations.

## Core class walkthrough · about five minutes

1. **Orient briefly.** Start in Beginner view. Show **Quick tour**, then skip or finish it. Explain that Review starts only when chosen; the tour does not edit, capture, download or send anything.
2. **Choose focused practice.** Open **Try an example → Code → Choose hints or a full answer**. Read what it practices. **Show preview** is optional; **Use this example** loads it and **Review my prompt** starts the review.
3. **Inspect a conflict.** Choose **Show the problem** to locate hints-only versus corrected-code wording. Show that a manual edit is possible, then use **Help me resolve it → Hints only**. Inspect the resulting proposal, with the supplied code and chosen learning boundary retained.
4. **Add one useful detail.** Open **Add details**, select an audience or limit, enter fictional text and choose **Add detail**. Check the inclusion summary. Build again when ready; typing into an unadded field alone does not include it.
5. **Protect an edit.** Edit the full preview, then choose Build again. **Keep editing** must preserve that exact text. An explicitly approved rebuild replaces it from current inputs; Undo can recover the earlier workspace.
6. **Finish without a service.** **Copy revision** and paste into a local text editor. Contrast **Use this revision**, which replaces the wizard's draft with Undo. Neither submits a prompt to a model.

The focused example demonstrates one important choice. The original multi-conflict schoolwork draft remains available as combined practice. Optional advice can remain; the user does not have to complete every suggestion to finish.

## Optional browser continuation · no API setup

From a valid edited preview, choose **Open in an AI chat**, select a service and choose **Copy & open**. It should copy the exact preview and open the fixed service address. Sign in if needed, choose New chat if it resumes an older conversation, paste and inspect before sending. You can stop before sending for the class demo.

The seven destinations are ChatGPT, Claude, Gemini, Microsoft Copilot, Perplexity, DeepSeek and Qwen. Choosing a service does not choose an exact model or guarantee a new thread/account entitlement. This browser route needs no API key, native companion or local model. If the clipboard is blocked, the dialog has an error-only manual-copy field; if opening fails after a successful copy, the message must distinguish the outcomes.

## Optional quiet reminder

Open **Optional tools**, choose **More tools and references** if needed, then **Review preferences → Site reminder**. It must start off. Enable requests optional access to the seven canonical chat sites; do not approve it merely to claim the core offline demo works.

If demonstrating it, inspect the small static Librarian button on a chat page. It should not pop up, animate, read a draft, steal focus or start Review. **×** hides it for that loaded page, including in-page navigation; reload can show it again. Clicking it opens a wizard without importing text. **Turn off** removes existing buttons and withdraws this feature's optional site access. Check actual corner overlap and keyboard access on the presentation computer.

## Capture is a separate inbound check

On ChatGPT or Gemini, type a fictional unsent draft, click the extension toolbar button on that tab, then choose **Capture draft** in the wizard. Opening alone must not read it. A capture should preserve line breaks and read only the current visible composer, without history or model identification. Unsupported, closed, changed or ambiguous sources must offer paste recovery.

The seven outbound destinations do not add Capture adapters for the other five services. Live Capture remains unverified until this installed check is actually performed. Keep the paste-based core rehearsal ready if capture is unavailable.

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
| Exact use/copy/open | Use and Copy match the edited valid preview. Browser handoff opens only the chosen service and leaves the workspace intact. No automatic paste/send. |
| Optional recovery | Denied access, missing model/companion, clipboard failure and provider errors leave ordinary local review available. |
| Memory | Home preserves work; Start over asks before clearing. Closing/reloading clears prompt work, while explicit saved settings/model assets have their separate lifecycle. |
| Access | Real labels, focus, Escape/close, keyboard order, screen-reader announcements, zoom and narrow-window layout are usable on the installed build. |

## Heuristic review and evidence status

The [v0.16.2 evaluation](docs/HEURISTIC_REVIEW_V0.16.2.md) used three independent AI source/semantic reviewers. It produced six raw findings consolidated into five recommendations: none at 3/3, one at 2/3 and four at 1/3. [v0.16.3](docs/REVISION_0.16.3.md) implemented those corrections. Original reports and severity judgments remain historical; browser handoff and the reminder were added afterward.

For a human group walkthrough, inspect independently before discussing findings. Record concrete evidence, severity and a minimal recommendation; merge only matching problems/corrections, keeping disagreement visible. Reviewer overlap is not priority, frequency or a product score. No human group session, learning gain, external usability study or improved downstream output is claimed until recorded evidence exists.

The [testing guide](codex/PROMPT_WIZARD_TESTING_GUIDE.md) provides broader scenarios. The separate [assessment utility](data/assessments/README.md) can organize criterion-linked observations, but does not automatically run trials or certify a reviewer judgment. Preserve the source roles described in [START_HERE](START_HERE.md) when preparing the assignment report.
