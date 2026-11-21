# Revision 0.12.0 · Guidance that fits the person

Version 0.12 adds a session-only choice of explanation depth, a small example library and more direct conflict guidance. The purpose is to make the offline wizard easier to learn while preserving the person's decisions. It does not add a classifier, connect an API or collect credentials.

Recorded November 20, 2026. Implementation and software checks are separate from observed first-time comprehension or improved prompt quality. Final executed counts belong to the release validation record below.

## Choose how much explanation to see

The person can select **Beginner**, **Intermediate** or **Experienced**. A fresh page starts at Beginner. This is a display choice for the session, not a stored ability profile, a judgment about the person's knowledge, or a change to what help their prompt requests.

| View | Main presentation | Further information |
| --- | --- | --- |
| Beginner | The useful next action and a short, plain explanation. | More explanation, the matched problem and source material remain reachable deliberately. |
| Intermediate | A short reason alongside the action and question. | Deeper evidence and method remain available when wanted. |
| Experienced | More of the recorded explanation and evidence is shown. | Full references and the separate developer record remain inspectable; a display level does not invent a rationale. |

All three views use the same local checks, findings, source evidence, conflict guards and numerical comparison policy. A critical warning cannot disappear because someone chooses a simpler view. Beginner keeps a short tools menu; **More tools and references** reveals the remaining choices. The help-boundary decision uses its guided action rather than an additional inline dropdown in Beginner. Further explanation remains available at every level. The chosen view does not infer or change diagnosis-only, hints-only or full-help boundaries.

Changing the view preserves the same answer and preview editors, typed values and selection state. It does not invoke Review or Build, rerank models, alter the composed prompt, or make an otherwise current preview stale. Native caret, keyboard and screen-reader behavior still needs the installed checks described below.

## Pick an example by category

**Try an example** opens a library with seven major categories and two fictional practice drafts per category: Code, Writing & summaries, Prompts, Reasoning & data, Research, Design and Everyday planning. Each draft names something useful to try rather than presenting a score or a supposedly best prompt.

The original school-project conflict prompt is retained exactly. Other examples include a clear hints-only request, supplied source material, a missing prompt purpose, a small dataset, broad versus bounded research, a design user task and planning constraints. These are practice inputs, not model answers or live facts gathered by the wizard.

Loading an example uses the established new-source replacement path. Existing work receives the same deliberate replacement confirmation; cancellation preserves it and wizard Undo can restore a replaced workspace. Loading does not automatically Review, capture a website, submit a prompt or contact a provider. The person still chooses Review when ready.

## Show the conflict, then choose how to resolve it

Conflict guidance now offers two distinct actions:

- **Show the problem** displays the current conflicting wording, with an **Edit this part** route to the relevant editable text. It should identify the cause rather than make the person search through an old review record.
- **Help me resolve it** guides the person to choose which instruction to keep. The wizard does not choose their intent, use school context as permission to reveal a solution, or silently remove an unfamiliar constraint.

A recognized help-boundary choice can change narrow, known wording in an editable proposal. A word-limit conflict can also offer a person-supplied maximum, replacing only recognized standalone length instructions. Independent conflicts remain visible. That proposal stays separate from the source draft until Use. Unknown custom or combined constraints still require manual correction; this is not a general automatic repair system. Direct preview edits continue to clear resolved conflicts or restore a block when a genuine conflict is reintroduced. Excerpts and availability messages follow the current text, including existing sensitive-value redaction. A confirmed new source and reset clear the prior problem excerpts.

The existing missing-task, empty-preview and changed-source guards remain distinct. Build still checks current composition inputs; Review still refreshes the model comparison. Use and Copy consume the exact current preview. Original wording, wizard Undo and native text Undo keep their existing purposes.

## Classification and API work remain separate

The engine retains **47 scoped local checks, 13 task profiles and all 167 source criterion identities**. The reference snapshot and numerical ranking block are unchanged. Guidance level is presentation, not a weaker or stronger analysis setting.

The [classifier and API plan](CLASSIFIER_AND_API_PLAN.md) records a possible later BERT-family task classifier and a separate optional language-model connection. It proposes correctable labels and abstention, evaluation against the current rules, and an OS-backed companion or user-controlled backend for credential custody. It is an architecture note: no model is installed, no provider is configured, no keys are requested or saved, and no remote request or spending is introduced by this release.

## Verification and manual retest

The [v0.12 validation record](../reviews/v0.12/validation.json) records **314 passing Node tests, eight passing Python integrity tests and 77 script syntax checks**, with CRC/exact-file/version verification of the 35-file ZIP. Reference data, numerical ranking and historical packages are unchanged. Tests include in-place display changes, all example categories, conservative conflict edits and the actual resolution controller's Undo/signature/manual-edit behavior. The browser runner was maintained and syntax-checked only. Earlier counts retain their named historical scope. Local and semantic DOM checks do not establish actual native layout, caret, keyboard access or comprehension.

The connected Chrome URL policy blocks extension-page inspection. No alternate browser route is used. Installed visual/focus behavior, clipboard contents, live capture and first-time-user outcomes remain blocked or unobserved through this chat. The new guidance is a design change whose benefit still needs observation.

1. Type an answer and change Beginner → Intermediate → Experienced → Beginner. Confirm the exact value and caret/selection are retained, no Review/Build runs, and the current preview does not become stale solely from that change. Check that the same real conflict remains visible and actionable at every level.
2. From Beginner, locate the deeper explanation and sources without changing level. Ask an unfamiliar reviewer to describe the next action and a remaining limitation. Record confusion and assistance needed, rather than counting accepted suggestions as success.
3. Open each example category. Load a draft with current work present, first cancelling and then confirming replacement. Check exact example text, no automatic Review, and Undo restoration of the earlier draft, answers and additions.
4. For the school example, choose Show the problem. Confirm the excerpts match the current text, use Edit this part, then reintroduce and remove a real conflict in the preview. Removed wording must not remain the cause of a current block.
5. Choose Help me resolve it and make an explicit help-level decision. Inspect the proposal and its changes before Use. Confirm that the source draft stays intact until Use and that unfamiliar wording is retained for manual correction rather than silently rewritten.
6. Repeat the affected paths by keyboard, at narrow width and at 200 percent zoom. Confirm that optional tools, original wording, Undo and further explanation remain reachable in every guidance view. Record these installed observations separately from automated checks.

Save any current prompt before updating, because a reload clears the page session. Reload the loaded extension files and open a fresh wizard tab showing **PROTOTYPE 0.12.0**. The shareable build is `dist/ai-librarian-0.12.0.zip`.
