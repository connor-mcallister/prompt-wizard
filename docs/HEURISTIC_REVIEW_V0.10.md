# Heuristic review · v0.10 optional details and final prompt

Recorded November 19, 2026. This is an AI-assisted source and interaction-state inspection of **v0.10.0**, focused on the optional form, the surrounding controls, and how selected details enter a proposal. It is not an installed-browser walkthrough, a human evaluation, or evidence of improved prompt quality. The connected Chrome URL policy blocks extension-page inspection; no alternate browser surface was used.

## Scope and method

Inspected `extension/wizard.html`, `extension/wizard.js`, `extension/ui/prompt-builder.js`, `extension/ui/guided.js`, `extension/core/prompt-builder.js`, guidance/composition records, and the focused regression checks. The companion [explanation requirements](../codex/librarian-reference/02_EXPLANATIONS_AND_USER_CONTROL.md) and [implementation boundaries](../codex/librarian-reference/05_IMPLEMENTATION_PLAN_AND_EVIDENCE.md) provide the design lenses, especially EXPL-02, EXPL-03, EXPL-08, IMPL-02 and IMPL-08.

The review asks whether an unfamiliar person can find an optional action, understand whether a detail will be included, and connect that detail to the generated text. It does not regrade all 167 source criteria or invent a numerical usability score. A proposed fix remains a design hypothesis until an appropriate observation tests it.

Priority **P1** identifies a path that can omit typed information without adequate explanation. **P2** identifies avoidable interpretation or navigation burden. The priorities are inspection judgments, not measured failure rates.

## Findings and v0.11 repair mapping

| ID / priority | v0.10 inspection finding | Consequence to investigate | v0.11 repair location and behavior |
| --- | --- | --- | --- |
| U10-01 / P2 | The optional builder is appended to `refinementCards` in `wizard.js`; `guidedCardState` counts every non-answer card. The seven-choice form therefore appears in the same Point N of N sequence as actual findings. | Optional additions can look like another required issue and postpone the primary Build action. | Remove the form from the findings sequence. Open its existing editors through **Add details** or **Optional tools**; keep the issue counter about findings. |
| U10-02 / P2 | `ui/prompt-builder.js` displays checked choices without an inclusion state. `buildPromptDetails` omits selected blank values. | A checked box may be mistaken for a detail that will appear in the final prompt. | Category buttons open one editor. Explicit Add/Remove actions and Added / Needs detail feedback distinguish draft editing from inclusion. The inclusion summary uses the same selected, nonblank content as composition. |
| U10-03 / P1 | The format-detail textarea is displayed while the format selector may still be blank. `core/prompt-builder.js` skips the format when no known choice is selected. | A person can type meaningful format text and not find it in the proposal, without an adjacent explanation. | Keep format details hidden until a format is chosen. A custom format needs supplied text; blank or unfinished choices are identified without adding a new proposal blocker. No default format is silently selected. |
| U10-04 / P2 | The main page offers a general-details shortcut, Extra refinements, More options, retained answers, review details, model comparisons and source disclosures through separate nested expanders. | A person must learn multiple optional-entry mechanisms and can expand several competing sections. | A single **Optional tools** button opens a bounded category menu. Show the chosen tool pane rather than expanding more main-page sections. Reuse existing fields and records. |
| U10-05 / P2 | Build collapses the form; the change record reports generic selected-block counts. Goal/background are composed separately from those blocks. | The person must read the entire proposal or reopen fields to determine which optional details were used. | Show a compact actual inclusion summary near Build and the preview. Preserve a snapshot for the generated proposal, mark it out of date when inputs change, and identify it as a build record after manual preview edits. It must not claim that later edited text still contains every generated addition. |

The baseline already preserves one editor per answer, opt-in additions, exact preview use/copy, current conflict recovery and an independent local workflow. These controls should remain while presentation changes. More accepted additions, longer prompts, and agreeing with the wizard are not success measures.

During v0.11 integration inspection, removal actions were adjusted to retain a visible target inside the tools dialog. A button routes back to the sole flagged help selector when it is mounted in the main card, and Restore original returns to the draft so its result is visible. Add/Remove also move focus away from a button that becomes hidden. These are implementation recovery checks, not observed native keyboard results or additional baseline v0.10 findings.

## Verification and remaining evidence

The v0.11 [revision account](REVISION_0.11.0.md) describes the implementation, and [release validation](../reviews/v0.11/validation.json) records executed software and package checks. Focused cases should cover menu routing, editor ownership, explicit Add/Remove, incomplete-format feedback, actual inclusion, stale build records, manual preview edits, retained selected instruction edits, Undo and reset/new-source boundaries.

Source inspection and semantic DOM tests can establish particular state transitions. They do not establish native focus/keyboard behavior, dialog layout, narrow display/zoom, capture, clipboard contents, or first-time comprehension. Those remain blocked or not observed through this chat. Ask an unfamiliar reviewer to add one useful detail, leave another unapplied, build, explain the summary and correct a mistaken selection. Record the assistance needed and recovery rather than treating completion as comprehension.

All 47 local checks, 13 task profiles, 167 criterion identities, source measurements and numerical ranking policy retain their existing scope. No API integration or remote evaluation is introduced by this review.
