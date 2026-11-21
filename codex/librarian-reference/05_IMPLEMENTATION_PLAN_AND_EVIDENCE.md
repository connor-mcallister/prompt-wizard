# Librarian Implementation Plan and Evidence Boundaries

Implement the accepted course-informed recommendations as small extensions to the current local workflow. Improve how the existing records support decisions, add bounded privacy and evaluation scenarios, and collect evidence of user benefit separately from software correctness.

**Baseline:** Prompt Wizard 0.8.0, as described in the [current README](../../README.md) and [revision notes](../../docs/REVISION_0.8.0.md). Recheck the actual version before coding. These requirements add context; they do not revert newer work to the earlier 0.7.2 testing baseline.

## Implementation requirements

| ID | Requirement | Acceptance evidence |
| --- | --- | --- |
| IMPL-01 | Preserve the established capture, local data, revision, preference, and numerical comparison boundaries in the [package entry point](README.md) | Focused existing and new regression checks for any behavior touched; installed-browser observations for browser claims |
| IMPL-02 | Reuse the existing issue cards, answer ownership, preview editor, source explanations, and optional disclosures | One editable home per answer; no parallel wizard, duplicate questionnaire, or mandatory research dashboard |
| IMPL-03 | Keep source statements, proposed product behavior, implementation status, and observed effects distinguishable | Each implemented requirement points to its code and verification; effect claims point to an actual comparison rather than a citation alone |
| IMPL-04 | Derive explanations from actual records and supported state transitions | Matched finding text, correct current-preview quotes, source provenance, and a useful next action; no invented rationale or confidence percentage |
| IMPL-05 | Add contextual privacy or inclusion checks only where the activation condition and limits are documented | Relevant positive and negative fixtures, substantive-answer checks, source-material exclusions, and no claim of complete detection |
| IMPL-06 | Keep manual evaluation artifacts separate from the product's session and reference datasets | Reviewer-owned synthetic records; no telemetry listener, automatic export, prompt history, or new persistent prompt-bearing field |
| IMPL-07 | Preserve the numerical policy while improving comparison support | Same eligible records, category, exact configurations, tie policy, scores, and fit bands for unchanged inputs |
| IMPL-08 | Report the actual prototype fidelity and verification method | Working local behavior, prepared simulation, browser observation, and user-benefit evidence retain separate statuses |

## Work packages

### WP01 Establish the baseline and evaluation fixtures

Read the sibling specifications and inspect the actual current flow. Map requirement IDs to existing behavior so already supported capabilities receive verification rather than a duplicate implementation.

Prepare a small synthetic case set that includes a valid prompt, a genuine conflict, an unnecessary warning, a missed issue, and an unsupported evidence request. Prepared wrong findings belong in isolated evaluation fixtures or storyboards, never in production logic or the bundled model snapshot. Label the fixtures wherever their output is shown.

**Deliverable:** Requirement-to-behavior map and versioned fixture descriptions. This does not require product instrumentation. Use [01_USER_BENEFIT_AND_EVALUATION.md](01_USER_BENEFIT_AND_EVALUATION.md) for the observation protocol.

### WP02 Improve explanations and decision support

Use [02_EXPLANATIONS_AND_USER_CONTROL.md](02_EXPLANATIONS_AND_USER_CONTROL.md) to improve finding explanations, evidence limits, and supported comparisons. Start with clearer use of existing fields and disclosures. Preserve the brief primary flow; keep additional comparison material optional.

Describe the consequence of a setting or edit without silently executing it. A user still presses Review to refresh model comparisons and Build to recompose after material source changes. Preserve the baseline's immediate validation of edits made directly in the preview.

**Deliverable:** Bounded explanation changes with positive and negative regression cases, followed by a teach-back task. No ranking redesign or new numerical dimensions are required.

### WP03 Add contextual privacy support

Apply the scoped requirements in [03_PRIVACY_AND_INCLUSIVE_REVIEW.md](03_PRIVACY_AND_INCLUSIVE_REVIEW.md). Begin with relevant advisory wording and optional instructions about purpose, represented people, recipient, reuse, and minimization. Do not ask every user the same privacy questionnaire.

If a new rule is introduced, document its activation condition, supported phrasing, false-positive controls, answer-resolution rule, source basis, and explicit limitation. Preserve the distinction between active instructions and supplied material, and the separate treatment of literal sensitive-looking values.

**Deliverable:** Narrow local guidance and synthetic cases. Broader contextual appropriateness remains a human evaluation question, not a promise of automatic privacy or purpose verification.

### WP04 Audit matched input conditions

Use the inclusion protocol in [03_PRIVACY_AND_INCLUSIVE_REVIEW.md](03_PRIVACY_AND_INCLUSIVE_REVIEW.md) to create meaning-preserving input pairs and a few crossed conditions. Run deterministic engine checks first, then inspect whether differences affect the visible workflow.

Record denominators, target issues, extra findings, lost constraints, and recovery costs by condition. Investigate reproducible failures before adding more rules. Do not derive or collect protected traits to populate a classroom fixture library.

**Deliverable:** Matched synthetic corpus and disaggregated findings. An acceptable overall average does not erase a reproducible failure in a supported condition.

### WP05 Record stakeholder tradeoffs

Use [04_STAKEHOLDER_VALUES_AND_DECISIONS.md](04_STAKEHOLDER_VALUES_AND_DECISIONS.md) for decisions that change defaults, warning thresholds, required effort, ranking presentation, or data boundaries. Record affected people, alternatives, disagreement, implementation owner, and a concrete revisit condition.

**Deliverable:** A small decision log linked to the relevant requirement or change. Do not add a mandatory end-user values survey or a universal numerical ethics score.

### WP06 Run the group evaluation and amend the design

Run the protocol in [01_USER_BENEFIT_AND_EVALUATION.md](01_USER_BENEFIT_AND_EVALUATION.md). Use existing class-team reviewers if external recruitment is outside the assignment. Counterbalance assisted and manual task order where practical, retain comparable task variants, and distinguish task completion from understanding and final-prompt quality.

Record observed problems before changing the application. Fix reproducible issues, retain the initial observation, and repeat only the affected checks plus necessary regressions. A change's availability and its observed benefit are separate conclusions.

**Deliverable:** A traceable implementation and evaluation account with unresolved issues visible.

## Existing implementation touchpoints

These are current files to inspect, not a requirement to change every file.

| Concern | Existing location | Integration rule |
| --- | --- | --- |
| Main flow and controls | [wizard.js](../../extension/wizard.js), [wizard.html](../../extension/wizard.html), [wizard.css](../../extension/wizard.css) | Preserve manual actions, closed optional details, focus, and existing answer ownership |
| Local analysis and clarification | [analyze.js](../../extension/core/analyze.js), [refine.js](../../extension/core/refine.js), [risk-checks.js](../../extension/core/risk-checks.js) | Add only scoped, explainable checks; retain advisory versus blocking distinctions |
| Task-specific depth | [depth-support.js](../../extension/core/depth-support.js), [technical-depth.js](../../extension/core/technical-depth.js), [everyday-depth.js](../../extension/core/everyday-depth.js) | Respect the requested task, source-material boundaries, meaningful answers, and overlapping-question suppression |
| Optional instructions | [addons.js](../../extension/core/addons.js) | No automatic selection; preserve the user's edited selected text through rechecks |
| Inline cards | [refinement-view.js](../../extension/core/refinement-view.js), [refinement.js](../../extension/ui/refinement.js) | One editable home per answer, including after resolution |
| Proposal and current validation | [compose.js](../../extension/core/compose.js), [revision-session.js](../../extension/core/revision-session.js), [preview-state.js](../../extension/core/preview-state.js) | Preserve exact preview consumption, current conflict checks, source freshness, and Undo state |
| Human-readable evidence | [explain.js](../../extension/core/explain.js), [readable.js](../../extension/ui/readable.js) | Explain actual records; no post hoc generated justification |
| Model comparisons | [review.js](../../extension/core/review.js) | Keep the fixed numerical profile and unknown-data treatment separate from course-informed evaluation |
| Source identities and coverage | [criteria-policy.js](../../extension/core/criteria-policy.js), [reference.json](../../extension/data/reference.json) | Documentation source IDs do not silently extend or rewrite imported criterion or model records |
| Session and capture | [workflow.js](../../extension/core/workflow.js), [capture.js](../../extension/capture.js), [background.js](../../extension/background.js) | Retain capture scope and session lifecycle; no automatic persistence or monitoring |
| Optional provider boundary | [provider.js](../../extension/core/provider.js) | This package does not configure a recipient, create credentials, or authorize a remote call |
| Human assessment preparation | [assessment workflow](../../data/assessments/README.md) | Use only applicable existing criteria and real observations; preserve the existing artifact and human-review process for approved exports |

## Verification and evidence states

[R08 Schoppe](SOURCE_REGISTER.md#r08-schoppe-2021) distinguishes prototype purposes and methods. [R09 Yang](SOURCE_REGISTER.md#r09-yang-2020), PDF pages 6-7, motivates attention to capability limits and situated failures. Apply these ideas by recording separate fields rather than describing all visible controls as validated capabilities.

| Field | Suggested values | What it establishes |
| --- | --- | --- |
| Implementation | Not implemented, implemented local behavior, prepared simulation | What exists and the conditions under which it runs |
| Software verification | Not run, pass, fail, blocked, not applicable | Observed software behavior under the named check and build |
| Interface observation | Not observed, installed-browser observation, local-preview observation | Which interface was actually inspected; local preview does not establish live capture |
| Human evaluation | Not conducted, group heuristic observation, observed task comparison | The method and actual people or roles involved |
| Effect claim | Not tested, observed benefit, observed cost, no clear difference | The outcome of the recorded comparison, with measures and scope |

An observed benefit label needs the comparison, trial or reviewer count, measure, artifact, and limitations. A small course exercise can support a bounded observation; it does not establish population-level effectiveness or statistical significance.

Use existing automated tests for changed behavior, including preview conflict recovery, inline rendering, task-depth activation, optional additions, and numerical evidence integrity. Record actual browser access limits; do not convert a passing structure test into a keyboard, screen-reader, capture, or comprehension pass.

## Release acceptance

1. Every implemented requirement has a code or content location and a recorded verification result.
2. Existing local workflow and data boundaries continue to hold for the touched paths.
3. New wording has relevant activation and nonactivation cases; the explanation matches the actual state.
4. Unchanged comparison inputs produce unchanged numerical evidence and scores.
5. Synthetic fixtures and review artifacts are outside production model data and routine product storage.
6. Manual or human checks retain their actual execution status and environment.
7. The release account identifies remaining gaps, observed tradeoffs, and which evidence would justify further changes.

Implementing a requirement is completion of that software task. Claims about improved prompt quality, calibrated reliance, privacy reasoning, or learning need the corresponding evaluation evidence.
