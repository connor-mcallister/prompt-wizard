# Revision 0.9.0 · A guided local workflow

Version 0.9 guides someone using Prompt Wizard for the first time through the existing offline workflow. It presents three stages—**Draft, Refine, Preview**—and one active refinement point at a time, with **Back** and **Next** controls. Explicit Review and Build actions advance the stage and collapse earlier work, which remains available to reopen and edit. Editing alone does not advance the stage or rerun a review. This is a bounded presentation change; it adds no AI service, new rubric checks or model scores.

## What changes for the person using it

1. **Draft:** paste or deliberately capture a request, then choose Review. The starting view explains the immediate next action without requiring preference or evidence settings.
2. **Refine:** read one active flagged point and supply the requested detail in its existing answer field. Back and Next move through active points while keeping previous answers. After a recheck resolves a point, its answer remains editable under **Your added details** instead of becoming a second editor. Explanations and sources remain optional. Navigation does not mark a point resolved, review or build automatically, submit a prompt or change the source draft.
3. **Preview:** choose Build at any point to recheck the current inputs and prepare an editable proposal. The last active point directs the person to Build; reaching it is not a prerequisite. Inspect the proposal, then Use or Copy the exact preview. Earlier stages can be reopened when details need changing; material composition edits still require rebuilding before using the proposal.

**Extra refinements** remains optional. Suggested instruction blocks start unselected, can be inspected and edited, and enter the proposal only when selected. Existing selected edits, Undo, original wording and current-draft copying remain available. A person can skip an advisory point or keep their wording; accepting every suggestion is not the goal.

The current help-conflict, missing-task, empty-preview and stale-input recovery rules remain. Editing a preview to remove a genuine conflict updates its availability immediately; reintroducing the conflict restores the current explanation. Model comparisons still belong to the last explicit Review. Build does not silently rerank models.

The engine continues to consider **47 scoped checks across 13 task profiles**, using the same **167 criterion identities** and the same numerical ranking policy. “No matching cue” means the local rules did not find that cue. It does not establish that a request is complete, true or safe. Supplied answers add context; the wizard does not verify their truth.

## Recent usability and accuracy work

| Release | Change | Practical purpose and limit |
| --- | --- | --- |
| [0.5](REVISION_0.5.0.md) | Recovery, preserved workspace state, clearer evidence and unavailable-action explanations following the heuristic inspection. | Make mistakes easier to recover from while keeping evidence limits visible. These were implementation repairs, not a completed user-benefit study. |
| [0.6](REVISION_0.6.0.md) | Broader local clarity/risk checks, substantive clarification answers, and explicit roles for all reference criteria. | Bare “help” and background alone no longer stand in for a requested action. Missing wording cues still do not establish a criterion pass. |
| [0.7](REVISION_0.7.0.md) | Flagged issues and their answer fields brought together; less important controls and explanations moved into optional disclosures. | Give each answer one editable home and reduce the search between separate sections. |
| [0.7.2](REVISION_0.7.2.md) | Fixed the false conflict caused by reading “my own solution” as a request for a supplied solution; current preview validation updates Use/Copy. | The corrected hints-only preview can recover without retaining an obsolete block. Genuine current conflicts remain distinct. |
| [0.8](REVISION_0.8.0.md) | Task-specific follow-ups across everyday, school and technical work; editable, opt-in Extra refinements. | Ask for concrete details such as expected/observed behavior, source standards or planning resources. More coverage is not proof of more accurate advice for every wording. |
| 0.9 | One point at a time and visible Draft / Refine / Preview stages. | Reduce simultaneous decisions while retaining the same answer ownership and revision controls. First-time comprehension still needs observation. |

## Design decision and new context

**Decision G01: Guide one refinement at a time.** Selected for 0.9 after the user reported that the page remained cumbersome and preferred a more guided flow. The affected people are new users learning the sequence, returning users revisiting answers, and maintainers preserving the recovery paths.

The tradeoff is fewer simultaneous decisions versus more navigation and less at-a-glance context. Alternatives were retaining all primary cards together, adding more explanatory text, or adding a separate tutorial/questionnaire. The selected option reuses existing cards and editors, with Back/Next and reopenable stages; it does not require a parallel questionnaire. Keep the alternative of a compact overview open if observations show it is needed.

The implementation owner is the Prompt Wizard maintainers. Revisit this decision if reviewers lose track of earlier answers, cannot find an unresolved point, confuse navigation with rechecking, or require repeated assistance to reach the preview. Reversal can restore the multi-card presentation without changing the underlying findings, answers, criteria or ranking policy. This is a design hypothesis, not a measured reduction in workload.

The new context package supports this scope through [EXPL-02](../codex/librarian-reference/02_EXPLANATIONS_AND_USER_CONTROL.md) (small ordinary explanations and one answer home), EXPL-03 (truthful limits), EXPL-08 (state-specific recovery), and [IMPL-02 / IMPL-08](../codex/librarian-reference/05_IMPLEMENTATION_PLAN_AND_EVIDENCE.md) (reuse current controls and distinguish verification methods). The original context documents remain unchanged. Their proposed evaluations and literature rationale are not completed implementation or study results.

| Implemented requirement | Location | Verification |
| --- | --- | --- |
| EXPL-02 / IMPL-02: one point, one existing editor, optional depth | `extension/ui/guided.js`, `extension/wizard.js`, `extension/wizard.html`, `extension/wizard.css` | `tests/guided-navigation.test.mjs`, inline rendering and UI structure checks; no installed layout claim. |
| EXPL-03 / EXPL-08: state-specific guidance without a new grade | `extension/core/guidance.js`, current preview-state integration | `tests/guidance.test.mjs` plus existing preview conflict and staleness tests. |
| IMPL-01 / IMPL-08: preserved source and comparison boundaries | Existing engine, workflow and package checks | Final validation records unchanged source/ranking bytes and historical archives; manual/human outcomes remain separate below. |

Executed for this build: **253 Node tests and eight Python integrity tests passed**, with 61 script syntax checks and a verified 28-file extension ZIP. The browser runner was maintained and syntax-checked only. The connected Chrome extension-page read was attempted and rejected by its URL policy; no alternate surface was used.

## Offline readiness before API integration

“Offline ready” should cover the normal path and recovery when the tool is wrong. Use fictional inputs from the [testing guide](../codex/PROMPT_WIZARD_TESTING_GUIDE.md), adapted to the actual build, and the [new evaluation protocol](../codex/librarian-reference/01_USER_BENEFIT_AND_EVALUATION.md). Keep these evidence types separate:

| Acceptance area | Concrete check | Status for this release account |
| --- | --- | --- |
| Local engine and composition | Missing intent versus a valid short request; real and false help conflicts; current edited-preview recovery; source/quotation exclusions; meaningful answers; selected-only additions; exact Use/Copy; Undo and stale inputs. | Automated checks and package integrity are recorded in the final v0.9 validation record. Earlier passing counts remain evidence for their named builds. |
| Guided state and preservation | Back/Next retains typed answers; a single answer editor exists; earlier stages reopen; Build and Review remain distinct; all recovery paths retain unrelated work. | Automated state/structure checks support only the behavior they exercise. Installed interaction still requires observation. |
| Reference and data boundaries | Same criteria, source snapshot and numerical ranking; deliberate capture; preference-only persistence; no remote submission. | Verify touched paths locally and retain the actual release results. Local review needs no provider or API credits. |
| Installed Chrome, capture and clipboard | Keyboard/focus/caret, 200 percent zoom, narrow layout, exact clipboard contents, permission lifecycle, and separate live ChatGPT/Gemini capture/recovery cases. | **Blocked or not tested through this chat:** the connected Chrome policy blocks extension-page inspection. No alternate browser route is used. A structure test is not an installed-interface pass. |
| First-time comprehension | An unfamiliar reviewer completes a task and explains the flagged issue, next action, preview change and recovery route without reading the code. Record assistance, confusion and preserved intent. | **Not tested.** Button clicks and passing automation do not establish comprehension. |
| Prompt quality, workload and downstream benefit | Compare matched tasks with direct editing; assess relevance, compatible constraints and preserved meaning without rewarding length. Evaluate actual model answers separately if deliberately undertaken. | **Not tested.** No claim of improved prompt quality, learning or answer quality follows from this release. |

After the local smoke cases and the relevant installed/manual failure cases are recorded, API work can build on the same optional workflow. A concrete integration should identify its recipient and exact shared content, require deliberate sending, preserve local use when disconnected, and recover without losing the draft if the service fails or is cancelled. Provider choice is not required to complete this offline pass. No provider, credential, recipient or API call is added by 0.9.

## Update and manual retest

Copy any edited prompt before updating, since reloading clears the page session. Update the loaded extension files, reload the extension and open a fresh tab showing **PROTOTYPE 0.9.0**.

1. Try a clear short request, bare “help,” and the supplied conflicting school-project example. Confirm the next action fits each case.
2. Enter a long clarification; use Back/Next, revisit it and build. Check its exact text and that each answer has one editor.
3. Reopen Draft or Refine from Preview, change a composition input and confirm the proposal requires rebuilding. Move between stages without editing and confirm work is preserved.
4. Correct a conflict directly in the preview, reintroduce it and remove it again. Check that the explanation and Use/Copy state follow the current text.
5. Select and edit an Extra refinement; build, revisit answers, rebuild and Undo. Then try a new source and confirm unrelated context clears only after the chosen replacement.
6. Complete the flow by keyboard and at narrow width/200 percent zoom. Have an unfamiliar reviewer explain what happened and how to recover. Record these observations separately from local checks.

The shareable build is `dist/ai-librarian-0.9.0.zip`. Final software execution and package details belong to [v0.9 validation](../reviews/v0.9/validation.json); unavailable interface and human checks retain their stated limits.
