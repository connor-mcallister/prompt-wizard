# Reviewer A — independent heuristic inspection

November 28, 2026 · Prompt Wizard **0.16.2** · protocol-frozen application commit `94d97fa205099b1acc9d9aa43a75458656046c53` · reference snapshot `ai-librarian-reference-2026-11-15-v1`.

This is one independently produced AI source/semantic inspection for a first-time nontechnical user. I read the current README/START_HERE, the supplied Nielsen 10, HAX 18 and Horvitz 12 definitions, and the three course-context documents. I did not read other reviewers or prior heuristic reports. The two findings below are distinct conditions, each counted once across overlapping criteria. Severity is reviewer judgment, not a measured score.

The extension browser restriction was respected. No browser or bypass, real capture, downloads, model inference, native installation, credential access, live API calls or Git operations were performed. Only these two reviewer files were written; application behavior remains unchanged.

## Coverage and method

| Scenario | Inspection and execution |
| --- | --- |
| 1. Orientation | Read invitation, Skip/Not now/Escape, replay, remembered dismissal, guidance levels, navigation and future-stage fallbacks. Executed the existing tutorial UI semantic fixtures. |
| 2. Examples | Read category/selection, separate teaching text and draft, reveal/hide, load and cancellation. Executed example chooser fixtures and called `review` on all 15 built-in examples. A-01 arose from the unchanged summary example. |
| 3. Conflict recovery | Read excerpts, manual correction, hints choice, point navigation, Copy/Use/Undo contracts. Pure execution of `code-help-boundary` removed the full-fix request while preserving its original function, input, behavior and hints boundary. Review-start/workflow fixtures exercised recovery contracts. Real copying was not observed. |
| 4. Vague request | Pure execution of `help` yielded a required task question and an unusable raw candidate. An explicit task-role answer, “Explain photosynthesis.”, made it usable without invented intent. Read actual Build's earlier clarification gate and Skip/recheck behavior. Skip was not separately executed. |
| 5. Already clear | `Explain photosynthesis.` produced no questions/findings and a usable concise preview. Bounded research/planning examples retained their text with optional unanswered format advice. Read unchecked optional additions and the keep-draft routes. |
| 6. Editing/lifecycle | Read manual preview validation, stale sources, rebuild warning, Keep editing, explicit rebuild, use, Undo, replacement, reset and temporary storage. Existing semantic fixtures exercised cancellation, rebuild and snapshots. Pure execution established A-02. |
| 7. Local setup | Read missing-writing-helper recovery, writing-card targeting, explicit Download, progress, cancel/retry/removal and fallback. Executed model-setup fixtures with in-memory managers; no real models or storage changed. |
| 8. API | Read disconnected/configured contracts, default/per-task settings, shared data/policy, exact preview, Send, Stop, malformed/stale reply handling and application. Executed API-assistance fixtures with fictional simulated connections/replies. |
| 9. Tools/evidence | Read explanations, task correction, optional comparison, retained current model, exact versions, source dates and unavailable mappings. Examined last-Review versus latest-check provenance. Pure executions established A-01/A-02. No external links opened. |
| 10. Access/errors | Read semantic controls, labels/statuses, focus/close queues, empty/stale/startup/API error paths, malformed reply rejection, media queries and reduced-motion declarations. Tools/tutorial/preview/setup/API mocks exercised controller semantics; installed access and layout remain unobserved. |

Eight existing test files ran successfully: `tutorial-ui`, `example-chooser`, `review-start`, `preview-state`, `model-setup`, `api-assistance`, `tools` and `workflow` (85 checks). Passing these checks establishes only their functional contracts. It does not measure comprehension, prompt benefit, downstream answers or learning.

## Strengths

- Skippable/replayable orientation, future-stage descriptions and visible temporary-draft notices support orientation without starting other actions (`extension/core/tutorial.js:3`, `extension/wizard.html:34`, `extension/wizard.html:76`).
- Example learning text is separate from the loaded draft; replacement asks first and preserves a recovery snapshot (`extension/wizard.js:78`, `extension/wizard.js:371`, `extension/wizard.js:1099`).
- The exercised hints-only example preserves code and supplied behavior. The original remains unchanged until Use. Clear requests can finish without optional questions or instructions.
- Edited-preview rebuild protection offers Keep editing and Undo; executed semantic cases retained exact text and recovery state (`extension/wizard.js:506`, `extension/core/revision-session.js:89`).
- Local setup and API assistance have explicit actions and ordinary-review fallback. Exact API preview, stale-response rejection and deliberate application are existing safeguards (`extension/core/api-review.js:74`, `extension/core/api-review.js:114`).
- Comparison text makes saved-source, version, access and untested-proxy limits inspectable. Current-model retention and task correction remain valid choices (`extension/wizard.js:798`, `extension/wizard.js:813`).

## A-01 — quoted summary source changes the interpreted task to debugging

**Severity 2 · Scenarios 2, 9 · HX-04, HV-02, NN-02.** Canonical overlaps: IQ-08, IQ-02, IQ-09. This is one issue, not three framework votes.

**Reproduction:** Load **Writing & summaries → Summarize supplied material**, then Review. Inspect the task, Compare models and Suggested instructions. Selecting its returned **Clarify the task** instruction and building reveals the proposed task change. I exercised the current `review` and `composePrompt` functions directly with the unchanged built-in text; no model ran.

**Observed:** The review returns `debugging`, “Find or fix a code defect,” `coding`, and three ranked coding candidates. It offers a block asking for a cause, targeted change and confirming check. Pure composition with that selected block appends this debugging instruction to the summary prompt. Meanwhile, the deeper analysis supplies summary-related advice.

**Evidence:** `extension/core/examples.js:29` contains an explicit two-sentence summary request and a quoted activity card mentioning research/debugging. Its teaching text explicitly distinguishes that source from a new task at `extension/core/examples.js:131`. The broad debugging rule precedes summarization at `extension/core/review.js:79`; matching uses the full source at line 91 and chooses the first match at line 100. The resulting optional fix instruction is created at `extension/core/review.js:180`.

**Inferred impact:** A novice following this example's teaching goal can encounter a comparison for the wrong task or voluntarily add an unrelated fix instruction. Task correction and leaving the block unchecked offer easy recovery; this does not prevent completion or prove that a user will accept it.

**Minimal recommendation:** Restrict interpretation to the active request while excluding quoted/source/code material consistently with the existing parser. Use that interpretation for task-specific optional instructions and retain explicit task correction.

**Verify:** The unchanged example should select summarization, avoid debugging instructions and have no coding ranking (summarization has no measured mapping). Altering task words inside its source must not change its task. Direct debugging and explicit overrides should continue to work. Then inspect the displayed example in an installed session when available.

**Limit:** Source/pure outputs establish the condition; installed presentation, user confusion and downstream answers were not observed. One reproduced example is not a false-positive rate.

## A-02 — selected instructions do not stale the earlier comparison

**Severity 2 · Scenarios 6, 9 · NN-01, HX-02, HX-12.** Canonical overlaps: IQ-17, IQ-12, IQ-10. One provenance condition is counted once.

**Reproduction:** Review a concrete debugging prompt without a hints boundary. Use **Add details → Set limits and boundaries**, enter “Give hints only. Let me find my own solution.” and explicitly **Add detail**. Leave the separate help-level selector unchanged. Build, then inspect Compare models/Sources before another Review. I independently exercised `buildPromptDetails`, `comparisonSignature` and reviews of the respective complete inputs.

**Observed:** The before/after comparison signatures are identical. A review with the selected boundary reads `hints_only`, gains `learning-ownership`/`learning-evidence-gap` and adds the tutoring-quality limitation; the earlier review lacks those. The inspected controller consequently keeps its existing earlier-Review notices hidden after this input change and Build. The numeric order need not change for provenance to matter.

**Evidence:** `extension/core/workflow.js:8` omits selected `suggestions` from its signature. `extension/wizard.js:301` supplies complete analysis inputs, but lines 306–308 use that reduced signature for all three stale notices. Selected blocks really are analyzed (`extension/core/analyze.js:62`). Learning intent changes review limitations at `extension/core/review.js:254`; visible comparison caveats use the older `result.analysis` at `extension/wizard.js:821`.

**Inferred impact:** The comparison can look current while newer prompt feedback uses a relevant instruction absent from that comparison's recorded limits. Explicit Review is an easy recovery. This is not a claim that its old numerical order is wrong.

**Minimal recommendation:** Include effective selected instruction blocks in the existing stable comparison signature. Use the existing stale notice and explicit Review. Keep Build from reranking automatically; leave unfinished/unselected detail text and preview-only edits outside that signature.

**Verify:** Adding, removing or editing included builder/suggested/API instructions should show the stale notice immediately and preserve it after Build. Review should refresh the record and clear it. Unselected typing and preview-only edits should retain their separate semantics. Verify pure/controller behavior, then observe the installed notice when available.

**Limit:** The signature collision and changed review records were executed; notice behavior follows directly from source, not browser observation. Model hints compliance was not tested.

## Remaining verification gaps

Real keyboard/screen-reader operation, native dialog focus, caret/browser Undo, clipboard, capture, zoom, narrow layouts and contrast require installed observation. Semantic mocks do not establish accessible interaction. Actual model downloads/storage/permissions, runtime speed and model quality were not tested. API tests did not establish native installation, credential security, a successful real connection, cost or cancellation at a provider. There were no human participants, comparative usability measures, learning/answer-quality results, population estimates or responsible-AI/model-safety audit. Both recommendations preserve the feature freeze and existing manual control; neither was implemented.
