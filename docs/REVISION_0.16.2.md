# Revision 0.16.2 · Protect work and clarify practice

November 28, 2026. This maintenance pass refines the existing prompt flow. Further feature expansion is on hold while the group tests it.

## Keep preview edits safe

Rebuilding from the draft and clarification answers can replace changes made directly in the preview. When the preview differs from its generated wording, the wizard now asks before rebuilding. **Keep editing** leaves the existing preview, answers and history intact. Explicitly choosing to rebuild replaces it using the current inputs; Undo can restore the earlier preview. Conflict-resolution actions that rebuild from the draft use the same protection. Approval for an earlier session or replaced preview cannot rebuild a different one.

Drafts and previews now have a visible reminder beside their text fields: copy anything you want to keep before closing or reloading the tab. Their existing memory-only lifecycle is unchanged. No prompt history, autosave, telemetry or automatic exports were added.

## Choose a focused practice example

The example chooser shows the skill being practiced and a short explanation before showing the draft text. **Show preview** reveals the selected sample; **Hide preview** collapses it. Switching examples/categories or reopening the chooser starts with the prompt hidden. Inspecting a sample does not load, review or send it. **Use this example** remains a separate action, with confirmation before replacing occupied work.

Samples identify a specific action to try and what to notice. The first Code sample focuses on the hints/full-answer conflict and supplies code and observed behavior. The original requested multi-conflict debugging draft remains available as combined practice. No example promises a better model response or a perfect prompt; some optional local suggestions can remain.

`START_HERE.md`, the README and the current setup/version pointers are aligned with 0.16.2. Historical design and release records stay labeled historical.

## Verification

496 JavaScript tests, 8 Python integrity tests and 121 script syntax checks passed. The extension ZIP contains 57 exact files; the Windows bundle contains 61. Twenty new checks cover rebuild protection and the example chooser. See [release validation](../reviews/v0.16.2/validation.json) and [interaction checks](../reviews/v0.16.2/interaction-validation.json). Installed Chrome inspection remains blocked by the connected browser's extension-protocol policy. Real model inference, authenticated API requests, native credential-store operation and the Mac companion build have not been verified by this maintenance pass. No model download, paid request or installation was performed.
