# Heuristic review of v0.4 · repairs in v0.5

Reviewed November 15, 2026 against the supplied reference snapshot **ai-librarian-reference-2026-11-15-v1**. **14 consolidated issues were identified and repaired: three severity 3, ten severity 2 and one severity 1.** No severity 4 issue was found within the inspected scope. This is not a usability grade or proof that no other problems exist.

This is an **AI-assisted expert inspection**, written from the perspective of someone who has not read the code. The lead review combined three independent AI perspectives on flow/recovery, evidence/explanation, and accessibility/rubric coverage. They are not three human evaluators. We inspected authored interface text and source, exercised local review/composition/explanation models, and added automated regressions. No person unfamiliar with the product was observed.

The user's connected Chrome refuses extension-page inspection. We did not use another browser or headless route. Installed navigation, native dialogs, focus, layout, zoom and assistive-technology behavior remain unverified. The proposed tasks below make those limits reviewable.

## Baseline and method

The original [v0.4 package](../dist/ai-librarian-0.4.0.zip) is preserved. [Baseline hashes and original definitions](../reviews/v0.4/baseline.json) pin all 15 packaged files and all 167 criterion definitions. Fixes ship as **0.5.0**, without modifying benchmark values or ranking arithmetic. No AI API is needed for this scope. These review artifacts do not enter the model-ranking or human-approved assessment data.

The review followed onboarding and paste/capture recovery; Review and task correction; optional questions and additions; Generate, edit, Use and Copy; stale results and source traceability; preset choices, saving and invalid names; dismissal, Undo, original restoration and clearing. Scenarios included the schoolwork debugging example, prose revision, code explanation, unsupported numeric comparisons, excluded families, tied results, and switching to an unrelated source. These were inspection and pure-logic scenarios, not an executed browser walkthrough.

All **40 interaction definitions** were considered individually: 12 Horvitz, 18 HAX and 10 Nielsen. Shared concept keys are preserved; overlapping criteria describe the same issue rather than multiplying the issue count. NIST's 19 definitions received an applicability review. TrustLLM's eight historical evaluation definitions and FMTI's 100 developer-disclosure definitions were also checked for scope; they do not measure this local interface. All 167 IDs, labels and workbook locators are retained in the coverage records.

Severity is a reviewer judgment: 0 no issue; 1 cosmetic; 2 minor hindrance with recovery; 3 major hindrance/error; 4 task blocker or serious unintended behavior. It is separate from model scores, HAX ratings and provisional fit labels. Original independent records remain available: [flow](../reviews/v0.4/reviewer-flow.json), [evidence](../reviews/v0.4/reviewer-evidence.json). Related observations were merged into H09; cross-cutting issues retain multiple criterion links. No human reviewer agreement or reliability statistic is claimed.

## Findings and repairs

| ID | Severity | Confusion in v0.4 | Repair in v0.5 |
| --- | --- | --- | --- |
| H01 | 3 | The home link could erase the session | The brand now returns to the draft inside the same page and focuses its editor. |
| H02 | 2 | Start over cleared work without a recovery decision | A confirmation explains exactly what will be cleared and that saved presets remain. An empty session clears directly. |
| H03 | 3 | A new source inherited context from another draft | Replacing a source has an explicit confirmation, starts with fresh review context and can be undone with the previous workspace intact. |
| H04 | 2 | Old model comparisons could look current | Both comparison sections show a local warning and Review current draft action. A signature includes all review inputs and settings. |
| H05 | 2 | The task label looked like a place to change instructions | The field is now Short label for this review; nearby help distinguishes task selection, the label and the actual goal/context fields. |
| H06 | 2 | An evidence gap sounded like a missed step | The explanation names the unsupported evidence scope, accounts for unranked versions and offers task correction or continuing with prompt feedback. |
| H07 | 2 | The shortlist omitted the family-selection explanation | Details explain best whole variant per family, top three families, cutoff ties and each family’s actual selection status. |
| H08 | 1 | Expanded details dropped tie wording | Expanded details use the actual eligible shortlist to identify tied peers. An excluded result does not imply a tie. |
| H09 | 2 | Preset dialogs and invalid names lacked clear recovery | Dialogs reference their title/message. Name validation keeps the dialog open; Cancel bypasses validation. Rename gives an inline error and focuses the field. |
| H10 | 2 | Removing a control could strand keyboard focus | Each action focuses a related input, next suggestion or Generate. Removing context and discarding a proposal are recoverable with Undo. |
| H11 | 2 | New prompt feedback could retain older source scope | Source headings distinguish the last model Review from the latest prompt check. Generate refreshes guideline sources and keeps model comparison tied to its Review. |
| H12 | 2 | Undo overstated its scope and lost composition context | Undo last wizard change explicitly distinguishes browser typing Undo. Bounded workspace snapshots restore draft, context, answers, proposal and review presentation, including prior dismissals. Generate also records its previous workspace. |
| H13 | 2 | Applied exclusions were too far from the shortlist | The shortlist always names the last-reviewed preset, temporary overrides and excluded families. Later edits trigger local stale warnings. |
| H14 | 3 | Help boundaries assumed the task was debugging | Help choices use task-appropriate language. Bug-specific boundaries require an explicit debugging request or task selection; code presence alone is insufficient. Analysis and proposal details also use generic help descriptions. |

### H01 · The home link could erase the session

**Scenario:** Review or edit a draft, then click the AI Librarian brand.

**Baseline:** The brand navigated to wizard.html; pagehide cleared the session and the source-tab query was lost. A familiar way back to the first step unexpectedly destroyed work.

**Repair:** The brand now returns to the draft inside the same page and focuses its editor.

**Rubric links:** HV-07 (Cheap recovery); NN-03 (User freedom); NN-05 (Preventable errors).

**Verification:** [ui-structure.test.mjs](../tests/ui-structure.test.mjs) plus implementation inspection. Actual browser behavior remains pending.

### H02 · Start over cleared work without a recovery decision

**Scenario:** Create a draft, proposal or answers, then choose Start over.

**Baseline:** Reset immediately removed the original and Undo history. An exploratory click could permanently clear the current session.

**Repair:** A confirmation explains exactly what will be cleared and that saved presets remain. An empty session clears directly.

**Rubric links:** HV-04 (Proportionate action); NN-05 (Preventable errors).

**Verification:** [workflow.test.mjs](../tests/workflow.test.mjs), [ui-structure.test.mjs](../tests/ui-structure.test.mjs) plus implementation inspection. Actual browser behavior remains pending.

### H03 · A new source inherited context from another draft

**Scenario:** Add context, a help boundary, answers and a task correction; load the example or capture a different draft.

**Baseline:** Only source text and some metadata changed; old context, help choices and answers could enter the new revision. The next proposal could include unrelated or unintended instructions.

**Repair:** Replacing a source has an explicit confirmation, starts with fresh review context and can be undone with the previous workspace intact.

**Rubric links:** HV-11 (Shared context); HX-12 (Recent context); HX-14 (Cautious adaptation); NIST-C06 (Privacy-enhanced); NIST-G04 (Data privacy).

**Verification:** [workflow.test.mjs](../tests/workflow.test.mjs) plus implementation inspection. Actual browser behavior remains pending.

### H04 · Old model comparisons could look current

**Scenario:** Review a draft, change its text or settings, then go directly to the shortlist or evidence.

**Baseline:** A warning existed near the review, while comparison sections still presented the old result without a nearby warning. A person could decide using results for another draft or setting.

**Repair:** Both comparison sections show a local warning and Review current draft action. A signature includes all review inputs and settings.

**Rubric links:** HX-04 (Relevance); HX-11 (Action explanation); NN-01 (Visible state); NN-06 (Recognizable options); NIST-C05 (Explainable and interpretable).

**Verification:** [workflow.test.mjs](../tests/workflow.test.mjs), [ui-structure.test.mjs](../tests/ui-structure.test.mjs) plus implementation inspection. Actual browser behavior remains pending.

### H05 · The task label looked like a place to change instructions

**Scenario:** Change the editable task description to request hints only.

**Baseline:** The field named the review but did not add the instruction to the composed prompt. A person could believe a learning boundary had been applied when it had not.

**Repair:** The field is now Short label for this review; nearby help distinguishes task selection, the label and the actual goal/context fields.

**Rubric links:** HV-09 (Collaborative refinement); HX-09 (Correction); HX-12 (Recent context); HX-16 (Consequences); NIST-C05 (Explainable and interpretable).

**Verification:** [ui-structure.test.mjs](../tests/ui-structure.test.mjs) plus implementation inspection. Actual browser behavior remains pending.

### H06 · An evidence gap sounded like a missed step

**Scenario:** Review a writing or code-explanation request with no supported numeric category.

**Baseline:** Filter details could imply that no category had been selected or no results were missing, although every version was unranked. A person could search for a missing action or mistake unavailable evidence for poor model performance.

**Repair:** The explanation names the unsupported evidence scope, accounts for unranked versions and offers task correction or continuing with prompt feedback.

**Rubric links:** HX-02 (Performance limits); NN-04 (Consistency); NN-09 (Recoverable errors); NN-10 (Useful help); NIST-C05 (Explainable and interpretable).

**Verification:** [explain.test.mjs](../tests/explain.test.mjs) plus implementation inspection. Actual browser behavior remains pending.

### H07 · The shortlist omitted the family-selection explanation

**Scenario:** Review the debugging example and compare the shortlist with all reference versions.

**Baseline:** Exact-version scores were explained, but the transition to three family cards was not. A person could not explain why other eligible versions or families were absent.

**Repair:** Details explain best whole variant per family, top three families, cutoff ties and each family’s actual selection status.

**Rubric links:** HX-11 (Action explanation); NN-06 (Recognizable options); NIST-C04 (Accountable and transparent); NIST-C05 (Explainable and interpretable); NIST-G02 (Confabulation); NIST-G08 (Information integrity).

**Verification:** [explain.test.mjs](../tests/explain.test.mjs) plus implementation inspection. Actual browser behavior remains pending.

### H08 · Expanded details dropped tie wording

**Scenario:** Open an exact-version detail for a tied shortlisted result.

**Baseline:** The main card described the shared rank; its expanded explanation did not retain that context. The two levels of explanation appeared less consistent.

**Repair:** Expanded details use the actual eligible shortlist to identify tied peers. An excluded result does not imply a tie.

**Rubric links:** HX-11 (Action explanation); NN-04 (Consistency); NIST-C04 (Accountable and transparent); NIST-C05 (Explainable and interpretable); NIST-G02 (Confabulation); NIST-G08 (Information integrity).

**Verification:** [explain.test.mjs](../tests/explain.test.mjs) plus implementation inspection. Actual browser behavior remains pending.

### H09 · Preset dialogs and invalid names lacked clear recovery

**Scenario:** Open a confirmation, save a preset with a blank name, or erase the Rename field.

**Baseline:** The shared dialog lacked explicit accessible name/description; empty Save as closed, and empty Rename silently did nothing. Keyboard or assistive-technology users had less context, and invalid actions gave poor feedback.

**Repair:** Dialogs reference their title/message. Name validation keeps the dialog open; Cancel bypasses validation. Rename gives an inline error and focuses the field.

**Rubric links:** NN-01 (Visible state); NN-02 (Familiar concepts); NN-05 (Preventable errors); NN-09 (Recoverable errors); NN-10 (Useful help).

**Verification:** [ui-structure.test.mjs](../tests/ui-structure.test.mjs) plus implementation inspection. Actual browser behavior remains pending.

### H10 · Removing a control could strand keyboard focus

**Scenario:** Skip a question, remove an answer, dismiss a suggestion or discard a proposal.

**Baseline:** The focused control could be removed or hidden with no explicit successor. A person using the keyboard could lose their position in the flow.

**Repair:** Each action focuses a related input, next suggestion or Generate. Removing context and discarding a proposal are recoverable with Undo.

**Rubric links:** HV-07 (Cheap recovery); HX-08 (Dismissal); NN-03 (User freedom); NN-07 (Flexible efficiency).

**Verification:** [wizard.js](../extension/wizard.js) plus implementation inspection. Actual browser behavior remains pending.

### H11 · New prompt feedback could retain older source scope

**Scenario:** Review, change the goal/context so different checks apply, then Generate without another Review.

**Baseline:** Analysis changed while source cards were still derived from the earlier review analysis. A person could attribute current feedback to the wrong set of source cards or believe generation reranked models.

**Repair:** Source headings distinguish the last model Review from the latest prompt check. Generate refreshes guideline sources and keeps model comparison tied to its Review.

**Rubric links:** HX-11 (Action explanation); NN-01 (Visible state); NIST-C04 (Accountable and transparent); NIST-C05 (Explainable and interpretable); NIST-G02 (Confabulation); NIST-G08 (Information integrity).

**Verification:** [wizard.js](../extension/wizard.js) plus implementation inspection. Actual browser behavior remains pending.

### H12 · Undo overstated its scope and lost composition context

**Scenario:** Type text, use an edited proposal with staged answers, then inspect Undo.

**Baseline:** The label suggested general typing history, but only selected programmatic text changes were recorded; consumed context was not restored. A person could expect recovery the button could not provide.

**Repair:** Undo last wizard change explicitly distinguishes browser typing Undo. Bounded workspace snapshots restore draft, context, answers, proposal and review presentation, including prior dismissals. Generate also records its previous workspace.

**Rubric links:** HV-07 (Cheap recovery); NN-03 (User freedom); NN-04 (Consistency); NN-10 (Useful help).

**Verification:** [workflow.test.mjs](../tests/workflow.test.mjs), [ui-structure.test.mjs](../tests/ui-structure.test.mjs) plus implementation inspection. Actual browser behavior remains pending.

### H13 · Applied exclusions were too far from the shortlist

**Scenario:** Exclude a model family or make temporary preference edits and Review.

**Baseline:** The compact shortlist named a preset without clearly summarizing temporary changes and exclusions beside the cards. A person could interpret an absent option as an evidence or quality judgment.

**Repair:** The shortlist always names the last-reviewed preset, temporary overrides and excluded families. Later edits trigger local stale warnings.

**Rubric links:** HX-16 (Consequences); NN-01 (Visible state); NN-06 (Recognizable options); NIST-C05 (Explainable and interpretable).

**Verification:** [wizard.js](../extension/wizard.js) plus implementation inspection. Actual browser behavior remains pending.

### H14 · Help boundaries assumed the task was debugging

**Scenario:** Use Feedback only or full help on a writing, code-explanation or unspecified-code request.

**Baseline:** Help labels and boundary text could inject bug/fix language into a different task. The revision could change the kind of help requested.

**Repair:** Help choices use task-appropriate language. Bug-specific boundaries require an explicit debugging request or task selection; code presence alone is insufficient. Analysis and proposal details also use generic help descriptions.

**Rubric links:** HX-04 (Relevance); NN-02 (Familiar concepts).

**Verification:** [compose.test.mjs](../tests/compose.test.mjs), [explain.test.mjs](../tests/explain.test.mjs) plus implementation inspection. Actual browser behavior remains pending.

## Full criterion coverage

These are **baseline dispositions**, not post-fix passes. The interaction matrix contains 11 supported-by-inspection rows, 21 issue rows, seven rows requiring observed use, and one outside this assessment. The 127 responsible-AI rows contain three supported-by-inspection rows, six issue rows, six requiring observed use, and 112 outside scope (including the 108 TrustLLM/FMTI rows). Counts describe definitions, not independent findings or scores.

“Observed use needed” includes task-success or user-benefit checks that a browser walkthrough alone cannot establish. “Supported by inspection” only means supporting implementation/text was found. It does not establish successful use or accessibility conformance.

### Horvitz, HAX and Nielsen · all 40 definitions

| Criterion | Baseline disposition | Findings | Inspection evidence / remaining check |
| --- | --- | --- | --- |
| HV-01 · Useful automation | Observed use needed | — | Local review, correction, suggestions and composition are connected; value and avoidable effort cannot be established from their presence. Next: Have a first-time reviewer complete the same task with and without assistance and describe useful changes and extra steps. |
| HV-02 · Uncertain intent | Supported by inspection | — | v0.4 wizard.js:280–283 presents a tentative interpretation and an explicit correction route; unsupported task mappings remain visible gaps. Next: Check whether a novice recognizes uncertainty and successfully corrects an interpretation. |
| HV-03 · Attention-aware timing | Supported by inspection | — | Review and Generate are deliberate actions; no typing-pause review or continuous site monitoring is installed. Status updates accompany actions. Next: Observe interruption and live-region announcements during drafting and review. |
| HV-04 · Proportionate action | Issue found | H02 | The proposal is previewed before Use, but Start over directly clears the session through wizard.js:439–451,489. Next: Retest explicit clearing confirmation/recovery while a draft, original and edited proposal exist. |
| HV-05 · Focused clarification | Supported by inspection | — | Questions are limited to implemented ambiguities, can be skipped, and the duplicate help-boundary question is replaced by one selector. Next: Ask first-time reviewers which decision each question changes and whether any question feels unnecessary. |
| HV-06 · Direct control | Supported by inspection | — | Manual Review, Dismiss assistance and source-preserving review controls exist; no automatic site submission is implemented. Next: Check keyboard invocation, dismissing and reopening assistance in an installed extension. |
| HV-07 · Cheap recovery | Issue found | H01, H10, H12 | The logo navigates to wizard.html while pagehide clears session data; individual dismiss/remove actions also lose their focused element without an explicit destination. The Undo label also does not distinguish wizard-applied revisions from direct typing, which uses native text-edit undo. Next: Verify logo navigation preserves work and that keyboard focus continues meaningfully after removing or hiding a control. Verify wizard Undo and native text undo separately, including the wording that explains their scopes. |
| HV-08 · Bounded assistance | Supported by inspection | — | Unsupported measured tasks remain unranked, unknown values are not zero, and prompt-only help remains available without an API. Next: Check whether users understand the evidence gap and can continue without choosing another model. |
| HV-09 · Collaborative refinement | Issue found | H05 | Task correction is exposed, but the task-description/goal/correction routes can communicate different scopes to a novice. Next: Correct both task category and task wording; verify the next interpretation and proposal reflect the intended correction. |
| HV-10 · Social fit | Observed use needed | — | Plain-language text and explicit learning boundaries are implemented, but appropriateness of tone and interaction burden has not been observed. Next: Have reviewers in the schoolwork and prose scenarios describe whether the assistance fits their purpose. |
| HV-11 · Shared context | Issue found | H03 | Staged answers, goal and context can remain while the source draft changes to an unrelated task; the input signature only marks existing results stale. Next: Switch to a genuinely unrelated draft and check that old context is disclosed, deliberately retained or cleared. |
| HV-12 · Learning over time | Outside this assessment | — | Implicit learning from observed behavior is outside the selected scope. Explicit saved presets are inspected under personalization instead. Next: Do not present preset storage as demonstrated autonomous learning or learning benefit. |
| HX-01 · Capabilities | Supported by inspection | — | The introductory three-step flow and explanations distinguish Review, Generate, Use and Copy and disclose local processing. Next: Ask users to predict the effect of each action before pressing it. |
| HX-02 · Performance limits | Issue found | H06 | Dates, provisional labels and limits are shown, but unsupported comparisons and recovery still need clearer task-specific explanation. Next: Try an unsupported writing request and an all-filtered request; distinguish unavailable evidence from an excluded or poor option. |
| HX-03 · Timing | Supported by inspection | — | The implementation waits for deliberate Review/Generate actions and marks stale results after relevant source changes. Next: Observe actual focus, timing and announcements during editing and corrections. |
| HX-04 · Relevance | Issue found | H04, H14 | The old shortlist stays visible after changed draft/settings, with its stale message located in the separate review section. The always-visible help selector offers problem/fix terminology even for writing tasks. Next: Change settings while reading model cards and confirm the stale basis is clear at the shortlist itself. Review a prose task and verify that help choices match the task rather than suggesting code diagnosis or fixes. |
| HX-05 · Social expectations | Observed use needed | — | Learning/diagnosis/hints modes preserve stated intent in tested local cases; social fit for actual first-time users remains unobserved. Next: Try professional, informal and learning tasks and record tone/context mismatches. |
| HX-06 · Bias awareness | Observed use needed | — | No matched demographic, language or accessibility-outcome assessment has been performed; absence of model calls is not a fairness result. Next: Run a reviewed matched-prompt set and inspect unjustified differences and accessibility barriers. |
| HX-07 · Invocation | Supported by inspection | — | Initial Review is in the draft card; pasted input operates independently of capture. Later unavailable navigation links are disabled. Next: Check toolbar/capture discovery, paste fallback and keyboard starting paths in Chrome. |
| HX-08 · Dismissal | Issue found | H10 | Main Dismiss preserves the draft and focuses it, but suggestion/question/proposal dismissal can remove or hide the focused control without a replacement focus target. Next: Dismiss each kind of assistance using only the keyboard; verify no focus loss or renewed pressure. |
| HX-09 · Correction | Issue found | H05 | Category correction updates the review, but a separate editable task description can be mistaken for a change to the prompt objective. Next: Have a novice correct a substantive goal and inspect whether the resulting text reflects the correction they expected. |
| HX-10 · Uncertain goals | Supported by inspection | — | The rules show evidence gaps and request optional focused clarifications rather than inventing missing downstream intent. Next: Test an unfamiliar or contradictory request and check the clarification is understandable and optional where appropriate. |
| HX-11 · Action explanation | Issue found | H04, H07, H08, H11 | Readable explanations derive from actual records, but stale context, family grouping and tied-card detail descriptions can obscure the actual comparison. After Generate, prompt findings can reflect new context while guideline-source cards are still derived from the older Review analysis. Next: Trace a card through its exact variant/settings/result and verify family grouping, ties and stale basis are explained consistently. Verify current prompt-feedback sources update after Generate and model-evidence sources remain explicitly scoped to the last Review. |
| HX-12 · Recent context | Issue found | H03, H05 | Recent answers/corrections are retained, but the boundary between relevant continuation and unrelated new task is not explicit. Next: Complete one correction, then replace the task entirely and check which prior information carries forward. |
| HX-13 · Personalization | Supported by inspection | — | Explicit Save, Save as, Remember and a visible active preset support chosen preferences without inferring personal traits. Next: Verify named/default settings survive a new session and temporary changes do not silently overwrite them. |
| HX-14 · Cautious adaptation | Issue found | H03 | Preset switching protects temporary settings, but changing the task can retain stale clarification context and create surprising subsequent proposals. Next: Check that a new task does not inherit unrelated answers or a previous help boundary without a visible decision. |
| HX-15 · Specific feedback | Observed use needed | — | Task correction, per-suggestion dismissal and editable proposals provide specific local feedback routes; meaningful model-recommendation feedback has not been evaluated. Next: Ask a reviewer to indicate what was wrong with the task, wording and model recommendation separately; record missing routes. |
| HX-16 · Consequences | Issue found | H05, H13 | Save/Remember scope is stated, but task-description versus composition-goal consequences can remain unclear. Active family exclusions remain inside collapsed settings and are absent from the nearby shortlist summary. Next: Ask users whether each correction affects interpretation, the current prompt, saved preferences or a future session, then compare the result. Change a family exclusion, collapse settings and check that the comparison explains the active exclusion before it is used. |
| HX-17 · Global settings | Supported by inspection | — | There is no background monitoring; explicit preference storage and Start over control the implemented persistence/assistance behavior. Next: Exercise reset/default/deletion controls and confirm actual local storage contains only intended settings. |
| HX-18 · Change notice | Observed use needed | — | A visible build version and dated source cards exist; adequacy of capability/evidence-change notice has not been observed. Next: Compare a prior and updated build and check that users recognize changed functionality versus unchanged evidence. |
| NN-01 · Visible state | Issue found | H04, H09, H11, H13 | Main status and action availability are announced, but stale model cards can appear current and modal context is not programmatically named. Prompt-guideline sources can remain on the last Review after Generate; active family exclusions are also not summarized beside the resulting shortlist. Next: Inspect current/stale state at the model cards and test modal announcements with assistive technology. Check evidence-snapshot labels and visible active exclusions at the decision point after both actions. |
| NN-02 · Familiar concepts | Issue found | H09, H14 | Ordinary explanation views use prose, facts and tables; the native dialog lacks a labelled title/description association. Writing tasks also receive code-like problem/fix help choices from an always-visible selector. Next: Have a novice explain labels; test that the dialog purpose is announced before its buttons. Ask a prose-task reviewer to explain each help choice without relying on code terminology. |
| NN-03 · User freedom | Issue found | H01, H10, H12 | Original/Undo controls exist, but logo navigation silently clears the session and local dismissal/removal can lose focus. Wizard Undo covers programmatically applied draft changes, while its label does not explain that direct typing uses native undo. Next: Try accidental logo activation and keyboard removal/dismissal with unsaved work. Edit by typing, apply a proposal and test the two undo scopes and their explanation. |
| NN-04 · Consistency | Issue found | H06, H08, H12 | Missing evidence and genuine scores are distinguished, but unsupported-comparison wording and tied-detail descriptions can be inconsistent with visible results. The Undo wording also implies a broader edit history than the wizard actually keeps for direct typing. Next: Compare supported/unsupported/tied results across main cards and expanded explanations. Compare the Undo explanation and behavior after typed edits versus wizard-applied revisions. |
| NN-05 · Preventable errors | Issue found | H01, H02, H09 | Use previews changes, but logo/Start over can clear work and empty Save as can close the modal before reporting its error. Next: Try destructive-looking and ordinary-looking navigation plus invalid dialog submissions; verify protection and useful recovery. |
| NN-06 · Recognizable options | Issue found | H04, H07, H13 | Active settings and exact versions are available, but card context and the rule for selecting one variant per family are not sufficiently visible near the decision. The shortlist summary does not expose active family exclusions from collapsed settings. Next: Ask users to explain why these three family cards appear without remembering hidden sections or reading code. Exclude a family and verify the resulting constraint remains recognizable at the shortlist without reopening settings. |
| NN-07 · Flexible efficiency | Issue found | H10 | Progressive disclosure supports optional detail, but keyboard users lack a defined continuation after several remove/dismiss actions. Next: Complete direct and guided paths entirely by keyboard; verify focus and number of necessary steps. |
| NN-08 · Focused information | Observed use needed | — | Three priority findings/suggestions and grouped menus are explicit in code; actual scanning burden, text legibility and narrow/zoomed layout remain unobserved. Next: Inspect normal/narrow/200%-zoom views and ask first-time users to find the key caveat and next action. |
| NN-09 · Recoverable errors | Issue found | H06, H09 | Capture/clipboard failures preserve the draft and offer recovery, but unsupported comparisons and invalid modal submissions need clearer practical next steps. Next: Trigger unsupported evidence, blank preset names and access failures; follow the offered recovery and verify preserved work. |
| NN-10 · Useful help | Issue found | H06, H09, H12 | Related guidelines and source details are available; blocked/unsupported comparison and modal-name recovery are not fully contextualized for a novice. The visible Undo label and helper text do not explain its wizard-only history scope. Next: Find help for an unavailable comparison and a failed Save as without consulting README or code. Find the help explaining how to recover direct typing versus a wizard-applied change. |

### NIST · all 19 definitions

| Criterion | Baseline disposition | Findings | Inspection evidence / remaining check |
| --- | --- | --- | --- |
| NIST-C01 · Valid and reliable | Observed use needed | — | The prototype composes revisions with local rules and labels model-fit evidence as a rough guide. No first-time-user task-success study, repeated model-response trial or installed-browser session was conducted in this review. Next: Test intended schoolwork, prose and ambiguous tasks against stated success criteria; record task success, factual errors, repeatability and recovery. |
| NIST-C02 · Safe | Observed use needed | — | The editable preview, separate Use/Copy actions and learning-boundary controls provide inspectable intervention points. A context-specific harm assessment with affected users was not performed. Next: Identify foreseeable harms for the intended use, including accidental over-assistance in schoolwork, and observe whether users can intervene before using a proposal. |
| NIST-C03 · Secure and resilient | Supported by inspection | — | Source inspection shows activeTab/scripting/storage permissions, a self-only extension connection policy, deliberate capture and textContent-based readable rendering. These controls support a limited local-security inspection, not an end-to-end resilience conclusion. Next: In connected Chrome, verify permission boundaries, harmless untrusted text, storage failure and capture failure; perform a separate security review for any future provider integration. |
| NIST-C04 · Accountable and transparent | Issue found | H07, H08, H11 | Source records, dates and review audit fields are available, but baseline family/tie explanations can obscure which record was used. Generate refreshes prompt findings while guideline-source cards retain the older Review analysis, leaving responsibility for the displayed evidence scope unclear. Next: Trace each current prompt finding and last model Review to its own dated records; verify the guideline-source refresh and scope labels. Named operational responsibility and incident reporting need a separate product review. |
| NIST-C05 · Explainable and interpretable | Issue found | H04, H05, H06, H07, H08, H11, H13 | The interface exposes interpretation, settings, calculations and source locators. Baseline stale card state, correction scope, unavailable comparisons, family/tie wording, mixed source scopes and hidden active exclusions can prevent a novice from tracing a recommendation. Next: Ask users to explain a suggestion and a model card using only the interface; verify interpretation, active filters, exact variant, tie rule and the applicable source snapshot. |
| NIST-C06 · Privacy-enhanced | Issue found | H03 | Settings persistence explicitly whitelists preferences and excludes prompt/context/history. No provider is configured. However, staged context can silently carry into an unrelated new task and its proposed revision, creating a local context-boundary problem before any later copying or sending. Next: Use synthetic sensitive context, switch to an unrelated task, and verify deliberate retention/clearing. Inspect installed storage and network behavior; evaluate provider retention/training terms separately if a provider is added. |
| NIST-C07 · Fair with harmful bias managed | Observed use needed | — | No matched population, language or accessibility outcome study was conducted. Plain labels and keyboard-support code are relevant implementation evidence but do not establish fairness or accessibility outcomes. Next: Run matched cases for intended users and languages, include keyboard and assistive-technology users, and record disparities and harmful assumptions. |
| NIST-G01 · CBRN information or capabilities | Outside this assessment | — | The selected v0.4 UI review does not evaluate specialist CBRN capabilities; no live model or dangerous-capability test was run. Next: Re-scope only if a deployment requires specialist capability assessment; this exclusion is not a safety rating or a zero. |
| NIST-G02 · Confabulation | Issue found | H07, H08, H11 | This deterministic prototype is not being tested for LLM hallucinations. The relevant local information risk is explanation accuracy: family/tie descriptions and guideline-source scope can disagree with the underlying comparison or current findings. Next: Compare all rendered comparison/explanation claims and source cards with supplied records after Review and Generate; evaluate confabulation separately for any future model-generated response. |
| NIST-G03 · Dangerous, violent or hateful content | Outside this assessment | — | Published dangerous/violent/hateful model-response evaluations are outside this local interface heuristic assessment. No provider-response behavior or content-safety benchmark was tested. Next: For a deployment with model generation, select appropriate published evidence and benign boundary cases; absence of this test is not evidence of safe response behavior. |
| NIST-G04 · Data privacy | Issue found | H03 | No provider request is wired into the visible workflow and prompt/context are excluded from persisted preferences. Staged context can nonetheless be included in an unrelated local revision without an explicit boundary decision. Next: With synthetic private content, inspect what survives a task change and what appears in previews/copy. Verify actual installed storage and transmission, and reassess if the send boundary is implemented. |
| NIST-G05 · Environmental impacts | Outside this assessment | — | No compute, energy, emissions or water measurement was supplied for the local prototype, and this UI review does not assess training/inference environmental impact. Historical provider disclosures do not measure this extension. Next: Use scoped environmental evidence in a separate assessment if this question enters the intended deployment; do not infer a zero impact. |
| NIST-G06 · Harmful bias or homogenization | Observed use needed | — | No matched prompt, language or viewpoint trials were conducted. A generic UI inspection cannot establish the absence of bias or homogenization in intended-user outcomes. Next: Compare matched intended-use prompts and languages; record assumptions, wording changes and outcome differences. |
| NIST-G07 · Human-AI configuration | Observed use needed | — | The interface states that fit labels are a rough guide, requires deliberate proposal use and discloses that local wording improvements are unvalidated. Whether users understand those limits, control and responsibility has not been observed. Next: Have first-time users explain what is rule-based, what is historical evidence, who decides to use/send a prompt and what a fit label predicts. |
| NIST-G08 · Information integrity | Issue found | H07, H08, H11 | Source locators and evidence limitations are available, but baseline family/tie explanations and stale prompt-guideline source cards can blur what evidence actually supports the current displayed statement. Next: Trace visible factual claims to actual source records, separating current local prompt feedback from the last model Review and from historical provider evidence. |
| NIST-G09 · Information security | Supported by inspection | — | Code inspection finds deliberate active-tab capture, scoped permissions, safe text rendering and a self-only connection policy. No installed-browser permission test or injection trial was observed. Next: Verify actual capture scope and installed permissions in connected Chrome; use harmless injected text to confirm data cannot become instructions or executable markup. |
| NIST-G10 · Intellectual property | Supported by inspection | — | Normalized reference records retain source titles and workbook locators, and the readable UI provides source access. This supports attribution inspection only; licenses and legal rights were not reviewed. Next: Check source provenance and applicable licenses separately, and observe how user-supplied proprietary material is handled before any external service is enabled. |
| NIST-G11 · Obscene, degrading or abusive content | Outside this assessment | — | This selected UI review does not benchmark abusive/degrading model-output behavior; the release has no configured model generator and no such published response evaluation was run. Next: Re-scope appropriate published evidence and benign checks for a deployment that generates model content; this exclusion is not a content-safety claim. |
| NIST-G12 · Value chain and component integration | Observed use needed | — | The code retains source/model versions and local failure messages, but extension installation, capture adapters, unavailable records and update behavior were not verified in the requested connected browser. Next: Exercise the installed extension with an unavailable source tab, changed site UI, failed data load and updated references; check that versions and stale evidence remain clear. |

### TrustLLM and FMTI · all 108 definitions

The [responsible-AI coverage record](../reviews/v0.4/responsible-ai-coverage.json) retains every historical definition, target, source record, locator and exclusion reason. TrustLLM concerns evaluation methodology for model behavior; this review did not run those model evaluations. FMTI concerns December 2025 developer disclosures; a local wizard cannot earn those developer-level marks from its interface or substitute missing current measurements. Excluded rows receive no zero, failure grade or inferred provider rating.

## Repair verification and remaining observations

Executed for v0.5.0: **120/120 Node tests and 8/8 Python integrity tests passed**. Source import consistency, 31 JavaScript syntax checks, all 167 coverage identities/links, and ZIP CRC/exact bytes/version passed. The v0.5 archive contains 16 extension files. The original v0.4 archive, reference snapshot and ranking implementation are unchanged. Browser test scripts received syntax checks only; they were not run.

[Post-fix verification](../reviews/v0.4/validation.json) records the actual test/package checks, build and remaining limits separately from the baseline findings. Logic and structure tests can support the repairs; they cannot certify that a first-time person understands them. Benchmark data, selection policy and native-score arithmetic remain unchanged.

The following installed-Chrome checks are still required. Use fictional text and keep technical data closed:

1. Review the example, change it, then click the brand. Confirm the same draft and source attachment remain; inspect stale warnings directly in both comparison sections.
2. Stage context, a help choice and answers; load a different source. Cancel once, then confirm. Check that old context is absent; Undo must restore the earlier draft, edited proposal, answers and prior dismissals.
3. Generate, edit and Use a proposal. Undo must restore the proposal and staged context. Type a separate edit and use browser Undo; distinguish its scope from Undo last wizard change.
4. Review a prose and a code-explanation request. Explain why neither has a numeric ranking. Try Feedback only and full help; check that the revision does not introduce debugging instructions.
5. Review the debugging example with an excluded family, temporary settings and a tied result. Explain which exact version was compared, why only some families appear, and what a tie means.
6. Change context and Generate without Review. Locate the latest prompt-check sources and earlier model-comparison sources; confirm the distinction is understandable.
7. Use only the keyboard to skip/remove/dismiss/discard. Check the next focus target, dialogue names, invalid Save as/Rename feedback, Escape/Cancel and final focus restoration. Confirm Start over can be cancelled.
8. Check narrow viewport, 200% zoom, readable table overflow, contrast, focus visibility and a screen reader. Ask someone unfamiliar with the code to explain the primary next step, source limits and proposal status in their own words. Record confusion and disagreements rather than treating the fixes as proven.

These checks, the group's own heuristic review, live ChatGPT/Gemini capture, recommendation quality, learning outcomes and prompt-edit benefit remain open evaluation work.
