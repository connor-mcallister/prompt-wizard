# Stakeholder Values and Decision Context

Use this context when Prompt Wizard's convenience, learning support, privacy, accessibility, and evidence limits pull in different directions. Record a reviewable team decision, including disagreement and a way to revisit it. This design practice does not automate judgments of a person's values or certify that a task is appropriate.

The baseline is version 0.8.0, with 47 scoped checks across 13 task profiles. Preserve deliberate Review and Build, three primary inline cards with more available, optional instruction additions, editable proposals, Undo, and separate Use and Copy. Read the [package overview](README.md), [source register](SOURCE_REGISTER.md), [current behavior](../../README.md), and [testing record template](../PROMPT_WIZARD_TESTING_GUIDE.md).

## Research basis and limits

[R07](SOURCE_REGISTER.md), Varanasi and Goyal, *It is currently hodgepodge* (2023), PDF pages 13 and 14, discusses unequal participation, explicit disagreement, and internal and external stakeholders. Benchmarked values can displace less measurable contextual concerns. This qualitative study supports attention to decision processes; it supplies neither universal value weights nor proof that a process will resolve disagreement.

[R02](SOURCE_REGISTER.md), Amershi and colleagues, *Guidelines for Human AI Interaction* (2019), PDF page 3, supports clear capabilities, user correction, and appropriate control. The decision fields, scenarios, and acceptance criteria below are project adaptations. Keep their implementation status separate from the source findings.

## Decision requirements

**VALUE-01 Name the decision and affected people.** Describe the concrete choice and its trigger. Include the person using the wizard, reviewers or maintainers doing extra work, and people represented in supplied material. Do not assume that the person entering a prompt speaks for everyone affected. For class review, fictional stakeholder scenarios can expose overlooked effects without mandatory external recruitment.

**VALUE-02 Review the purpose before optimizing the workflow.** In human design review, ask whether making a task easier could worsen a foreseeable problem. A clear prompt, a checked rubric item, or a high benchmark value does not establish that the objective is appropriate. Record questions and alternatives without introducing a broad automated ethics classifier or a new mandatory approval screen.

**VALUE-03 State the conflict in concrete terms.** Explain whose benefit competes with whose burden. Examples include fewer questions versus missing an important limit, a shorter explanation versus understanding its evidence, or broader context versus unnecessary personal information. Describe the consequence in the scenario rather than listing abstract values alone.

**VALUE-04 Compare feasible alternatives.** Include current behavior, a smaller reversible option, and any larger proposal. State benefits, burdens, and needed evidence. Retaining current behavior or deferring work are valid choices. Unknown cost, speed, availability, or learning benefit stays unknown; do not invent weights to force a winner.

**VALUE-05 Retain disagreement and uncertainty.** Record differing interpretations, their reasons, and the agreed next action even when consensus is incomplete. A majority preference does not erase a concern. Distinguish observed behavior, a plausible concern, and an untested proposed improvement. Do not convert value judgments into current model grades or claim that the selected option is universally ethical.

**VALUE-06 Assign ownership and revisit conditions.** Name the owner, affected build, implementation boundary, evidence needed, and reconsideration trigger. Triggers can include a reproducible false blocker, lost draft content, inaccessible controls, or a remote integration proposal. They do not require a monitoring service or scheduled task.

**VALUE-07 Keep decisions separate from product memory.** Decision records are manually maintained project artifacts containing synthetic scenarios and necessary implementation facts. They are not a new application log, prompt history, telemetry feed, or default export. Add no sensitive preference fields and do not infer identities, beliefs, disability, or ability from prompts. Reuse the existing record conventions and retain only the information needed to explain the team decision.

**VALUE-08 Preserve the operational contract.** A value deliberation does not authorize remote review, automatic capture, submitting a prompt, changing benchmark data, or adding new Use or Copy blockers. All new contextual guidance remains advisory unless a separately approved product change revises that contract. Keep the existing missing-task, help-conflict, empty-preview, and stale-input safeguards intact.

## Practical decision record

Use this short record beside an implementation proposal, issue, or class heuristic finding. Link to the existing test record rather than copying its entire prompt or screenshots. Store only synthetic examples in repository reviewer artifacts.

```text
Decision ID and title:
Status: proposed / selected / deferred / superseded
Date, application version, and decision owner:
Concrete trigger and affected interface state:

People affected, including represented people and maintainers:
Task purpose and foreseeable concern:
Competing benefits and burdens in this scenario:
Observed evidence and its source:
Assumptions and unknowns:

Alternatives considered, including current behavior:
Selected option and reason:
Disagreement retained and whose perspective it represents:
Implementation scope and preserved constraints:
Reversal or rollback approach:

Acceptance cases and evidence owner:
Revisit trigger or next review point:
Related heuristic finding, test result, and change reference:
Superseding decision if any:
```

A decision can be validly documented while its benefit remains untested. Do not mark related acceptance cases passed until the relevant behavior has been observed under recorded conditions. A later selection should preserve the superseded record and the reason for changing course.

## Worked decision scenarios

### Learning support and fast completion

A fictional student requests hints to solve a bug independently. A corrected solution might look more complete while defeating that goal. Compare preserving the hint boundary, offering a smaller diagnostic question, and inviting an explicit help-level change. A coding benchmark measures neither the student's understanding nor boundary compliance.

The near-term choice should preserve the explicit help level and require no new learner profile. Evaluate the proposal's instructions and the person's understanding of the available choice. Any claim of improved learning would require separate evidence about actual learning, beyond the class heuristic review.

### Fewer interruptions and necessary context

A complete short request should not acquire a long questionnaire merely because more details could be asked. An open-ended research task may need a bounded question and source standard. Compare a new mandatory question, an advisory inline card, and an optional instruction addition. Observe completion, confusion, unnecessary questions, and missed decisions for matched tasks.

Keep the three primary cards policy and the ability to reach additional points. Record whose effort is reduced and whether important concerns become harder to find. Do not equate fewer clicks with better understanding or adopt a universal question count as proof of usability.

### Helpful context and information about others

A fictional manager wants a summary of support problems. Full employee records may make analysis easier while exposing unrelated personal information about people absent from the interaction. Compare issue-category excerpts, pseudonymous records with unnecessary details removed, and the original broader material. Consider whether remaining combinations still identify people.

Use the [privacy and inclusive review requirements](03_PRIVACY_AND_INCLUSIVE_REVIEW.md) to define the advisory guidance. No local warning can establish permission for a new use or guarantee anonymity. Record the intended purpose and recipient without collecting real staff information or storing authorization claims as a preference.

## Acceptance matrix

These cases evaluate proposed implementation choices and the decision process. They are not completed evaluations.

| Case | Requirements | Procedure | Acceptance evidence |
| --- | --- | --- | --- |
| Clear ownership | VALUE-01, VALUE-03 and VALUE-06 | Review a proposed change that adds a clarification card. | The record names affected roles, specific effort or risk, an owner, and a revisit trigger. No unowned follow-up is presented as completed work. |
| Purpose review | VALUE-02 and VALUE-05 | Discuss a synthetic scenario whose objective is questionable even when its instructions are clear. | Human reviewers distinguish improving wording from endorsing purpose. Their reasons and disagreement remain visible without a universal wrongdoing or safety label. |
| Matched burden | VALUE-03 to VALUE-05 | Compare a complete short task and an open-ended task under the proposed refinement behavior. | Evidence covers unnecessary interruption and missed context separately. The decision does not rely on a single unexplained score. |
| Learning boundary | VALUE-04 and VALUE-08 | Compare hints-only guidance with a deliberately conflicting full-solution request. | Preserve the person's explicit choice and the existing conflict guard. No learning-quality grade is inferred from coding performance. |
| Representation | VALUE-01, VALUE-05 and VALUE-07 | Add a fictional affected nonuser to a discussion initially framed only around the operator. | Record the additional concern and any remaining disagreement. No real personal data, sensitive profile, or inferred identity is required. |
| Reversible delivery | VALUE-06 to VALUE-08 | Review the proposed change and its test evidence before implementation. | Scope, rollback, record links, and preserved local behavior are explicit. No new telemetry, default export, remote dependence, or blocker follows from this document. |

## Delivery phases and code context

**Near term:** use the decision record for substantive changes to defaults, card priority, optional instructions, explanations, and persistence. Reuse [heuristic finding conventions](../../docs/HEURISTIC_EVALUATION.md) and the testing guide. A classroom group can inspect the scenarios independently and compare interpretations; outside recruitment is optional rather than a prerequisite.

Implementation touchpoints include [criterion policy](../../extension/core/criteria-policy.js), [refinement presentation](../../extension/core/refinement-view.js), [revision sessions](../../extension/core/revision-session.js), and [wizard behavior](../../extension/wizard.js). Inspect the current code before translating a decision into a change. The framework definitions do not themselves implement new behavior or provide current product assessments.

**Later when separately requested:** revisit decisions before expanding stored preferences, introducing a remote service, or personalizing recommendations. Define purpose, consent, and failure recovery for the concrete capability. The existing prototype does not authorize these additions.

**Human review throughout:** evaluate purpose, competing interests, affected nonusers, and legitimacy in context. Preserve unresolved concerns and avoid claiming that a completed record proves fairness, safety, consent, or the absence of wrongdoing.
