# Revision 0.16.3 · Five heuristic-review corrections

November 28, 2026. This maintenance release implements all five recommendations from the [three-reviewer v0.16.2 evaluation](HEURISTIC_REVIEW_V0.16.2.md). The original independent reports, overlap counts and severity judgments are preserved. These are corrections to existing behavior; further feature expansion remains on hold while the group tests the flow.

## What changed

| Recommendation | Result in v0.16.3 |
| --- | --- |
| HE-01 · source versus instructions | Task interpretation uses the existing scoped prose boundary. Quoted activity cards, supplied source material and code no longer turn the summary example into debugging or add an unrelated coding comparison. The original material stays intact. |
| HE-02 · intended deliverable | Review and Build share the existing anchored prompt-deliverable rule. Describing a screen that accepts a draft in a prompt tool no longer adds a request to write a prompt. Genuine prompt-writing requests retain their output guidance. |
| HE-03 · earlier comparison | Changing selected, nonblank instructions now marks the previous model comparison as out of date. Build keeps that notice; Review refreshes the comparison. Unchecked form contents and edits made only in the preview remain separate. |
| HE-04 · API clarification | An answer to the same required task question can retain its local identity and task role, reusing the existing editor and resolving the missing-task question. Matching uses the complete question with only case/whitespace normalization. Unrelated API background or audience answers cannot invent a task. |
| HE-05 · preview explanation | The explanation explicitly describes the initial local Build and notes that later edits or AI wording may replace its text. Changed previews are no longer automatically attributed to the user's edits. |

This does not add automatic model routing, new API providers, prompt history, storage permissions or background requests. Keys remain outside the extension's prompt flow. API regressions use fictional responses; no live provider request is needed to exercise these fixes.

## Quick group check

Before updating, copy any draft or preview you want to keep: tab work remains temporary. Update the extracted folder if that is the copy Chrome loads, click **Reload** on the extension card, and open a fresh wizard tab. The sidebar should read **PROTOTYPE 0.16.3**.

1. Choose **Writing & summaries → Summarize supplied material** and Review. The task should be summarization; the quoted activity card should not produce coding rankings or debugging advice.
2. Choose **Design → Describe a guided user flow**, load and Review, then Build without adding details. The preview should request a screen design and flow description, without an extra request for a ready-to-copy prompt.
3. Review a debugging request, then add selected **Limits** asking for hints only. Open the comparison: its earlier-Review notice should appear. Build should leave it visible, and a fresh Review should clear it.
4. When a configured API service asks the identical required task question for “help”, answer it and keep the details. The same local editor should contain the answer; Build should use it once. Different wording or unrelated questions remain ordinary clarifications and may need the local task field. Do not make a paid request just to run the offline checks.
5. Inspect **What changed, and why?** after editing a preview or explicitly applying optional AI wording. It should distinguish the initial Build from the current text without claiming all changes were typed by you.

The first three cases are fully offline. A short, clear request such as “Explain photosynthesis.” should still be usable without completing optional advice. Existing Use, Copy, conflict validation, rebuild confirmation and Undo remain part of the regression scope.

## Verification and limits

Executed totals and archive checks are recorded in [release validation](../reviews/v0.16.3/validation.json), [five-fix traceability](../reviews/v0.16.3/heuristic-fixes.json), [Windows bundle verification](../reviews/v0.16.3/windows-install-validation.json) and [companion/preservation checks](../reviews/v0.16.3/api-validation.json).

**514 JavaScript tests, 8 Python integrity tests and 123 syntax checks passed.** Eighteen new regressions cover these fixes. The extension archive contains 58 exact files; the Windows bundle contains 62. Both companion downloads match their source and packaged file sets, with CRC checks and Mac command executable bits verified.

Local regressions cover the exact reported conditions and controls for source preservation, genuine prompt drafting, selected-only freshness, matching versus unrelated API questions, the actual wizard callback/Build/Undo path, and local/manual/API-replaced explanation states. These checks establish local behavior, not user comprehension or better downstream model answers.

Installed Chrome layout, keyboard/screen-reader behavior and clipboard/capture still need observation under the existing extension-page access restriction. No model download or inference, key entry, live authenticated API request, credential-store access or native installation was performed for this release. Mac compilation remains unverified. The saved originals and earlier milestone are checked without modification; the v0.16.2 evaluation remains an inspection of its original frozen build.

To rerun the original inspection's frozen-build probes, use the saved v0.16.2 copy. Those probes intentionally reproduce the old defects and are separate from the corrected-behavior tests in this release.
