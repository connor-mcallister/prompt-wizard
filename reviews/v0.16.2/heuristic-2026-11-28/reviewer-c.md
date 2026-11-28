# Independent reviewer C

November 28, 2026 · Prompt Wizard **0.16.2** · supplied frozen commit `94d97fa205099b1acc9d9aa43a75458656046c53` · reference snapshot `ai-librarian-reference-2026-11-15-v1`.

This independent AI source/semantic inspection found **two actionable problems**: one minor task/evidence mismatch and one major generated change to the requested deliverable. Severity is reviewer judgment, not a measured score. No application changes were made.

## Method and boundaries

I read the current README and START_HERE first, then the protocol, all 10 shared scenarios, all Nielsen 10/HAX 18/Horvitz 12 definitions in the bundled reference and the three specified course-context documents. I inspected the present source and current fixtures without reading other reviewer files, earlier heuristic reports, historical issue lists or a candidate list. No coordination with other reviewers, Git commands, browser access, downloads, model execution, installation, credentials or paid requests occurred.

I executed 161 existing local tests across 18 files; all passed. The files were tutorial, tutorial-ui, example-chooser, preview-rebuild, model-setup, api-assistance, preview-conflict-recovery, guided-navigation, refinement-flow, workflow, preview-state, prompt-builder-rendering, tools, risk-checks, explain, experience, model-proposals and api-review (`tests/<name>.test.mjs`). These exercise pure functions and semantic element/controller mocks. They do not establish installed behavior, user comprehension or better prompts.

I also directly invoked the current pure `review`, `composePrompt` and `RevisionSession` functions for all 15 bundled examples plus the two separate controls `help` and `Explain photosynthesis.` (17 input cases total); compared corrected task interpretations for three examples; and independently exercised the focused hints-only repair, skipped-task recheck and edited-preview consumption/restoration. Outputs were inspected in memory/command output. All inputs were fictional. The JSON companion is the structured finding record.

## Shared scenario coverage

| Scenario | Actual method and observation |
| --- | --- |
| 1. Orientation | Source plus tour/guidance/navigation semantic fixtures. Six read-only steps, Skip/Escape, remembered dismissal, replay, guidance levels and collapsed/unavailable fallbacks are present. Actual popup placement and keyboard behavior remain unobserved. |
| 2. Examples | Source, chooser fixtures and direct pure execution of all 15 examples. Purpose/action/observation remains separate from raw draft text; reveal/hide and cancel preserve work. C-01 and C-02 occur with bundled examples. |
| 3. Conflict recovery | Source, semantic/pure fixtures and direct `code-help-boundary` hints repair. The exact fenced code and explicit learning sentence survived, the recognized corrected-code request was removed, the source remained unchanged and the candidate became usable. Copy/Use/Undo wiring was inspected; actual clipboard behavior was not exercised. |
| 4. Vague request | Source and pure execution. `help` needs one task clarification. A skipped task returns on recheck. Existing refinement-flow execution supplied the task rather than inventing it. Build's required-field recovery was inspected statically. |
| 5. Already clear request | Direct pure execution and source. `Explain photosynthesis.` had no findings/questions and a usable concise Task section. Bounded research/planning wording survived; optional format questions did not block. The bounded design example received an unintended instruction (C-02). |
| 6. Editing/lifecycle | Source, semantic/pure fixtures and direct edited-session execution. Input changes made the candidate stale; exact manual preview consumption/restoration worked. Rebuild confirmation, Keep editing, history, replacement/reset, unsent details and page-memory handling were inspected. |
| 7. Local setup | Source and mocked setup/missing-writer fixtures. Opening targets the writing card without downloading; Download is explicit. Progress/cancel/retry/removal/fallback contracts were exercised without downloading or running a model. |
| 8. API option | Source and mocked API controller/session fixtures. Disconnected/configured contracts, exact preview/Send, cancellation, default/per-task choices, usage/privacy text and explicit keep/apply were covered. No native companion or live request was used. |
| 9. Optional tools/evidence | Source, explanation/tools/workflow fixtures and direct correction comparisons. Controls expose interpretation correction and exact-version/source limits, keep the current model valid and mark last-Review comparison provenance. The summary example's coding shortlist disappears after explicit summarization correction (C-01). |
| 10. Access/errors | Source and semantic/pure fixtures. Inspected labels, dialogs/status regions, close/focus contracts, hidden/disabled stages, empty/stale/malformed/unavailable recovery, responsive and reduced-motion declarations. Installed focus, screen readers, zoom and layout were not observed. |

## Findings

### C-01 · Severity 2 · Quoted source material drives an unrelated debugging comparison and instruction

**Scenarios:** 2, 9. **Criteria:** HX-04 (IQ-08), HX-09 (IQ-07), HV-02 (IQ-02), HX-11 (IQ-14).

**Reproduction:** Load **Writing & summaries → Summarize supplied material**, then Review with ordinary defaults. Inspect **Compare models**, **Answers and help → Correct the task interpretation**, and **Suggested instructions**. In direct execution, pass the bundled example to `review({prompt: example.prompt}, snapshot)` and compare with explicit `taskOverride: 'summarization'`.

**Observed:** The request explicitly asks for a two-sentence summary. Its labeled source quotes an activity card that says to research prices and debug a script. `review` nevertheless returns `debugging`, the `coding` metric and three coding-ranked families: Claude, DeepSeek and GPT / OpenAI. It also offers the optional repair instruction beginning “Identify the likely cause, propose the smallest targeted change”. The ordinary analysis correctly concerns summary focus. Correcting the task to summarization removes the numerical shortlist.

**Evidence:** `extension/core/examples.js:29` supplies the case and `:131` explains that the quotation is material. `extension/core/review.js:79` gives debugging precedence over summarization; `:91` applies it to the full unscoped prompt; `:100` chooses the first match; `:180` adds the repair instruction. `extension/wizard.js:798` presents the resulting shortlist as a guide for the task.

**Inferred impact:** A novice may accept an unrelated model comparison or repair instruction and must discover the mismatch and the optional correction route. The comparison is optional and correction works, supporting severity 2.

**Minimal recommendation:** Restrict task matching to active request prose, preserving deliverable priority over cues inside labeled source material/quotations. Reuse the existing scoped segmentation where practical. Retain manual correction and the present evidence limits.

**Verify:** The unchanged summary example is interpreted as summarization and produces no coding shortlist or repair instruction. Changing only the quoted technical words does not alter its task. Direct debugging requests retain their current behavior; source text stays exact.

**Limit:** Reproduced through pure functions and traced to UI source. Installed presentation, user response and model outcomes were not observed.

### C-02 · Severity 3 · Build changes the bounded screen-design example into a prompt-writing request

**Scenarios:** 2, 5, 6. **Criteria:** HV-02 (IQ-02), HV-04 (IQ-04), HX-09 (IQ-07), HX-11 (IQ-14), NN-05 (IQ-06).

**Reproduction:** Load **Design → Describe a guided user flow**. Review, leave all additions unselected, then Build. Read the final Output section and the change explanation. Independently generate the example using `RevisionSession` with only its prompt.

**Observed:** The input asks for a screen design and flow description. Build adds:

> Return one self-contained, ready-to-copy prompt. If the prompt's intended task is unclear, ask one focused question before drafting it.

The text describes a user adding “a draft” in a “fictional prompt tool”; it does not request writing a prompt. `RevisionSession.canUse` returns true. The change explanation says an existing request for a draft prompt was made explicit, which misdescribes the actual input.

**Evidence:** `extension/core/examples.js:85` supplies the screen-design request; `:169` calls its practice “Leave an already specific request concise”. `extension/core/compose.js:87` matches noun `draft` followed within 80 characters by `prompt`; `:282` uses that match and `:284–287` adds the Output instruction automatically. `extension/wizard.js:552` connects this composer to Build without requiring any optional selection.

**Inferred impact:** A novice can copy a request for a prompt instead of the intended screen/flow description. The misleading change explanation makes this introduced requirement harder to recognize. The preview is editable, but the generated task change is a major error, supporting severity 3.

**Minimal recommendation:** Narrow prompt-drafting detection to an explicit request whose deliverable is a prompt. Exclude noun/product mentions such as “add a draft” and “prompt tool”; align with the existing anchored deliverable rule where practical. Keep the existing preview/editor and genuine prompt-drafting behavior.

**Verify:** Build the unchanged design example with no additions: preserve screen design and flow description, add no prompt-writing Output section, and make no claim that it requested a draft prompt. The genuine “Draft a prompt to compare two study plans” example must still get the existing ready-to-copy-prompt output. Retain code/source/number preservation.

**Limit:** Reproduced through composition/session functions and traced to Build. No actual copying or downstream model response was observed; harm frequency was not measured.

## Strengths to preserve

- The tour is skippable, replayable and read-only; guidance levels alter explanation presentation while retaining the same checks.
- Example learning text stays outside the loaded draft, with separate reveal, load and Review actions and a cancelled-replacement recovery path.
- The focused hints-only repair preserves supplied code and learning limits. Unknown custom wording retains a manual route.
- Vague requests receive a focused task question, while concise clear requests can proceed without completing advisory items. No-cue wording avoids claiming quality or safety.
- Preview edits, source staleness, deliberate rebuilding, exact Copy/Use, Undo and session reset have distinct meanings and recovery messages.
- Setup and API help remain optional; opening does not download/send, stale proposals are rejected and acceptance is explicit. Inspected persistent settings exclude prompt content and credentials.
- Evidence retains version/date/configuration and unknown-access limits. Build does not silently refresh model rankings, and keeping the current model remains valid.

## Verification gaps

This is one AI inspection, not a human session, usability measurement or statistically independent model sample. The supplied commit identifies the target; it was not rechecked using Git. Browser access was not retried or bypassed. Actual layout, tab order, focus/caret, screen-reader output, clipboard permissions, narrow-window behavior and 200 percent zoom require installed observation.

Live capture, model downloads/inference, companion installation, credential storage and provider calls remain untested. Mocked manager/client success establishes interface contracts only. Passing 161 tests does not establish comprehension, prompt improvement, learning, model quality, fairness or safety; both reported problems were present despite those passing tests. The review used only fictional inputs, added no telemetry/history and wrote no implementation changes or remediation tests. Recommendations preserve the feature freeze through narrow deterministic corrections.
