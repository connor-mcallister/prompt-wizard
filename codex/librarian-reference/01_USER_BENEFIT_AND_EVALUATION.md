# User benefit and evaluation

Implementation context for evaluating whether Prompt Wizard helps people prepare useful prompts while retaining control. Start with the [package overview](README.md) and [source register](SOURCE_REGISTER.md). Pair this document with [explanations and user control](02_EXPLANATIONS_AND_USER_CONTROL.md). Requirements below are proposed work, not completed implementation or observed study findings.

## Baseline and evidence boundary

The documented, source-inspected baseline is **0.8.0**: 47 scoped checks, 13 task profiles, up to three primary inline cards, further points behind a disclosure, and up to eight optional instruction additions. Review is explicit; Build rechecks supplied details and composes locally. Preview edits receive current-text validation. Model comparisons use a separate, fixed published-data policy. No API or analytics service is configured.

These facts describe implementation and documentation. They do not establish installed layout, comprehension, better prompts, improved answers or learning. The [existing testing guide](../PROMPT_WIZARD_TESTING_GUIDE.md) has a historical 0.7.2 baseline; retain its functional cases with their recorded version rather than treating it as a completed 0.8.0 study.

Horvitz calls for assistance that adds value beyond direct manipulation, considers interruption costs and permits users to refine results ([R01](SOURCE_REGISTER.md#r01-horvitz-1999), PDF pp. 1-2). Liao, Gruen and Miller distinguish appropriate trust from increased trust and emphasize actionable limits ([R03](SOURCE_REGISTER.md#r03-liao-2020), PDF pp. 6, 8). These principles motivate the protocol; they do not prove this wizard's benefit.

## Proposed requirements

**EVAL-01 - Define benefit before collecting results.** For each scenario, state the intended user task, necessary information, protected intent and observable success condition. Use matched synthetic tasks across everyday, schoolwork and technical profiles. Example: a hints-only debugging prompt must supply expected/observed behavior while preserving the learner's ownership. It need not include a corrected solution. A three-line poem should not require a detailed questionnaire. Write the task-specific expectations before seeing a proposed revision.

**EVAL-02 - Keep evaluation records reviewer-owned.** A reviewer may manually record fictional inputs, chosen settings, build/reference versions, actions and observations in a local test dossier. Use pseudonymous reviewer IDs when comparing sessions. The application must acquire no new telemetry, prompt history, automatic exports or persistent study record. Prompts, answers and proposals retain their existing page-memory lifecycle. A later study involving personal content needs a separately defined protocol; it is outside this implementation package.

**EVAL-03 - Compare assistance with direct editing fairly.** Pilot matched task pairs: prepare one prompt by direct editing and another with the wizard. Counterbalance task/condition order between reviewers. Keep instructions, available background, time budget and device conditions consistent; log deviations. Do not give one condition a complete source and leave the other without it. Count assistance and abandonment as outcomes. A small class pilot can reveal problems and refine tasks; report its actual sample and do not claim statistical superiority from it.

**EVAL-04 - Assess final artifacts without rewarding verbosity.** Have a reviewer who does not know the condition inspect the final prompt against predeclared dimensions: requested action and subject, task-relevant context, compatible constraints, preserved meaning/help boundary, and a usable output/checking expectation where needed. Mark each dimension met, partly met, absent or not applicable, with a brief reason. Count invented facts and unintended changes separately. Preserve disagreements between reviewers. Do not collapse these judgments into a public prompt grade, student grade or model ranking. A shorter prompt may meet the task better than a longer one.

**EVAL-05 - Observe reliance on useful and mistaken guidance.** Include separately identified correct findings, false-positive controls and genuinely missing details the limited rules may overlook. Ask whether the reviewer keeps, edits or rejects the suggestion and why. For false-positive trials, evaluators may use a labeled synthetic fixture or a reproduced current defect; do not quietly alter live evidence or present manufactured benchmark data as genuine. Record useful guidance accepted, harmful guidance accepted, useful guidance rejected and issues surviving into the final artifact. Increased acceptance alone is not success.

**EVAL-06 - Check explanation comprehension.** After ordinary use, ask three brief teach-back questions: what caused one finding; what the proposed change would do; and what remains unknown. Include "Does no cue found establish completeness?" and "Does a coding benchmark establish hints-only teaching quality?" when applicable. Use an answer key tied to the actual decision record. Record correct understanding, partial understanding, misunderstanding or unable to locate. This is a facilitated evaluation activity, not a required in-app quiz or another blocker.

**EVAL-07 - Separate speed, burden and recovery.** Record completion time, time locating a relevant clarification, assistance needed, skipped optional questions, unnecessary work and recovery attempts. Distinguish a harmless advisory false positive from a false conflict that prevents proposal use. Record whether the person restores a usable state with unrelated answers intact and understands the result. Observe keyboard/focus behavior directly; unit tests cannot supply those observations. Report quality and time together so a fast but intent-changing revision cannot count as a benefit.

**EVAL-08 - Evaluate transfer as a separate hypothesis.** After assisted practice, offer an unseen matched prompt task without the wizard. Apply the same artifact dimensions; optionally repeat later under a predeclared schedule. Kim et al. report users' intended uses of explanations for improving skills and supplying better inputs ([R10](SOURCE_REGISTER.md#r10-kim-2023), PDF p. 8), and advocate actionable collaboration feedback (p. 12). Their qualitative Merlin study does not establish transfer here. Measure it rather than describing resolved findings as learning.

**EVAL-09 - Keep downstream answer quality separate.** An initial evaluation can stop at prompt preparation. If a later reviewer deliberately tests actual answers, pin the receiving model/version when knowable, configuration, source material and response rubric; record unknown configuration and nondeterminism. Compare answer correctness and preserved boundaries separately from prompt usability. Task-specific response-checking guidance is proposed preparation, not measured response quality. Do not add an API or automatic submission to conduct this protocol.

**EVAL-10 - Preserve traceable conclusions.** Report build, reference snapshot, scope, reviewer count, scenario count, conditions actually executed, exclusions and denominators. For example, false positives divided by evaluated negative controls differs from false positives divided by all findings. Report blocked/not-tested browser cases explicitly. Keep functional verification, human inspection, user outcomes and downstream model observations as separate evidence. Kim et al. call for evaluating both method and use-case goals and warn about misleading explanations ([R10](SOURCE_REGISTER.md#r10-kim-2023), PDF p. 13).

## Acceptance matrix

All rows start **Not evaluated**. An observed result requires a dated record; the expected behavior is not evidence that it occurred.

| Requirement | Reviewable check | Acceptance evidence |
| --- | --- | --- |
| EVAL-01, 04 | Compare a complete short request with a detailed debugging task. | Distinct predeclared criteria; preserved intent; no reward for unnecessary length. |
| EVAL-02 | Inspect proposed implementation and evaluation procedure. | No new collection/persistence/export path; only manually maintained synthetic reviewer records. |
| EVAL-03 | Review the pilot assignment sheet. | Matched tasks, counterbalanced order and recorded deviations; no condition receives hidden extra context. |
| EVAL-05 | Present useful guidance, an unnecessary warning and an overlooked issue. | Separate decisions and reasons recorded; harmful acceptance is visible. |
| EVAL-06 | Ask the three teach-back questions after the normal flow. | Answers checked against actual evidence; no mandatory product quiz. |
| EVAL-07 | Recover from a false conflict or stale proposal. | Time, attempts, retained unrelated work and understanding are recorded separately. |
| EVAL-08, 09 | Inspect any learning/answer-quality claim. | Claim has its own observed protocol/results or is explicitly untested. |
| EVAL-10 | Read the evaluation report. | Scope and denominators are explicit; unit-test success is not reported as human benefit. |

## Implementation touchpoints

Use existing records before adding infrastructure. [analyze.js](../../extension/core/analyze.js), [technical-depth.js](../../extension/core/technical-depth.js), [everyday-depth.js](../../extension/core/everyday-depth.js) and [depth-support.js](../../extension/core/depth-support.js) expose the checks/profiles under evaluation. [refinement-view.js](../../extension/core/refinement-view.js) and [ui/refinement.js](../../extension/ui/refinement.js) govern issue/answer presentation. [compose.js](../../extension/core/compose.js), [revision-session.js](../../extension/core/revision-session.js) and [preview-state.js](../../extension/core/preview-state.js) support artifact and recovery inspection. [explain.js](../../extension/core/explain.js) presents evidence limits; [wizard.js](../../extension/wizard.js) connects explicit user actions.

Existing [explanation tests](../../tests/explain.test.mjs), [depth-flow tests](../../tests/depth-flow.test.mjs), [revision-session tests](../../tests/revision-session.test.mjs) and [UI browser scenarios](../../tests/ui-browser.mjs) are future verification touchpoints, not evidence that this protocol ran. No tests are executed by this document.

## Delivery sequence and limits

**Now:** prepare the synthetic task sheet, condition/order assignment, dimension-based artifact rubric and manual results template. Run a small reviewer pilot only when deliberately undertaken; use it to find ambiguous instructions and recovery problems. Review existing behavior against EVAL-01 through EVAL-07 and EVAL-10 before proposing UI changes.

**Later:** repeat with broader task/user backgrounds; evaluate unseen-task transfer and downstream answers separately if the pilot justifies those questions. Any thresholds must be declared before the relevant comparison and justified by task stakes. Neither a positive pilot nor published literature supplies a universal success rate. Implementation work must retain local operation, explicit invocation, existing safeguards and user choice; this document requests no new blockers or scoring policy.
