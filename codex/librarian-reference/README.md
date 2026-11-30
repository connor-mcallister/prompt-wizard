# Librarian Course Reference Implementation Context

**Historical research context:** This package was prepared against v0.8.0 on November 19. Its requirements, source identifiers and evaluation proposals are retained for traceability; baseline descriptions below do not describe the latest UI or prove a proposal was implemented. For current v0.16.5 operation, use the [user README](../../README.md), [technical guide](../../docs/TECHNICAL_GUIDE.md), [testing guide](../PROMPT_WIZARD_TESTING_GUIDE.md) and [build status](../../docs/BUILD_STATUS.md). Research definitions and their evidence limits are unchanged.

Use this package to implement and evaluate the course-informed additions to AI Librarian / Prompt Wizard. The work concentrates on useful assistance, understandable explanations, appropriate reliance, privacy reasoning, inclusive evaluation, and explicit stakeholder tradeoffs.

**Prepared:** November 19, 2026  
**Application baseline:** 0.8.0  
**Scope:** Implementation requirements and evaluation protocols. Creating these documents does not implement the proposed changes or establish their benefit.

## Read the documents in this order

| Document | Purpose | Main requirement identifiers |
| --- | --- | --- |
| [Implementation plan and evidence boundaries](05_IMPLEMENTATION_PLAN_AND_EVIDENCE.md) | Sequence the work, preserve current behavior, identify code touchpoints, and distinguish implementation from evidence | IMPL |
| [Explanations and user control](02_EXPLANATIONS_AND_USER_CONTROL.md) | Make findings and model evidence actionable while preserving the person's choices | EXPL |
| [Privacy and inclusive review](03_PRIVACY_AND_INCLUSIVE_REVIEW.md) | Expand contextual privacy review and audit matched input conditions without inferring personal traits | PRIV and INCL |
| [Stakeholder values and decisions](04_STAKEHOLDER_VALUES_AND_DECISIONS.md) | Record affected people, competing values, alternatives, ownership, and reasons to revisit a decision | VALUE |
| [User benefit and evaluation](01_USER_BENEFIT_AND_EVALUATION.md) | Compare prompt quality, workload, comprehension, and appropriate reliance through observable tasks | EVAL |
| [Course source register](SOURCE_REGISTER.md) | Find the reading, relevant PDF pages, supporting claim, and limits on transferring that claim | R01 through R10 |

## How these requirements relate to the project

The user's accepted recommendations establish the direction of this package. Each document turns that direction into a concrete implementation or evaluation proposal. Exact wording, layouts, fixture sizes, and study procedures remain implementation choices unless an acceptance criterion requires a specific behavior.

Use the current application and [project brief](../../START_HERE.md), [interaction specification](../../INTERACTION_SPEC.md), [data specification](../../DATA_SPEC.md), and [acceptance plan](../../DEMO_AND_ACCEPTANCE.md) for the established scope. The [current README](../../README.md) and [0.8.0 revision notes](../../docs/REVISION_0.8.0.md) describe the newer implemented baseline where older working specifications differ. Actual behavior still needs the appropriate verification method.

The [earlier testing guide](../PROMPT_WIZARD_TESTING_GUIDE.md) provides 65 cases based on 0.7.2. Retain its cases as useful regression scenarios, but use 0.8.0 when assessing task-depth questions and optional Extra refinements. Do not treat the older guide's check count or narrower baseline as a reason to remove newer capabilities.

## Current behavior to preserve

The 0.8.0 baseline considers 47 scoped checks across 13 task profiles, with up to three primary refinement cards and further points available. Extra refinements offers up to eight relevant, editable instruction blocks; none is selected automatically. These are preparation checks and suggested instructions, not measured response-quality ratings.

Preserve these invariants throughout the work:

1. Review and capture require deliberate actions. No background typing monitor or conversation-history collection.
2. The local workflow remains usable without an AI account, API credits, or configured remote provider.
3. Drafts, context, answers, previews, review records, and Undo state stay in page memory. Only explicitly saved, whitelisted preferences and preset metadata persist.
4. A proposed revision remains separate from the source draft until Use. Copy uses the exact edited preview. Wizard Undo and native text Undo retain their distinct purposes.
5. Missing task intent, unresolved current help conflicts, empty previews, and changed composition inputs retain their existing guards. New course-informed questions are advisory unless a later explicit product decision changes that scope.
6. Preview edits that resolve or reintroduce a genuine conflict update availability immediately. This does not authorize automatic model reranking or automatic full Review.
7. Model evidence retains exact configurations, source dates, filters, missing-data rules, ties, and the fixed comparison policy. Course readings do not add model scores or numerical ranking weight.
8. Users may keep their wording, skip advisory refinements, correct the task, or retain their current model. More accepted changes and longer prompts are not automatic success measures.

## Source claims and product decisions

References such as R03 identify course readings, not imported criterion IDs or new automated checks. The source register distinguishes research findings, conceptual frameworks, practitioner methods, and their proposed application here. Preserve the existing 167 criterion identities and source records.

The readings motivate these requirements. They do not establish that a particular interface change improves this prototype. A completed code check, an installed-browser observation, a group heuristic finding, and an observed benefit comparison support different claims.

## Starting implementation task

Use the following as a handoff when work on the application is requested:

```text
Read codex/librarian-reference/README.md and
codex/librarian-reference/05_IMPLEMENTATION_PLAN_AND_EVIDENCE.md.
Inspect the current application version and applicable repository instructions.
Implement the next bounded work package against the current baseline.
Use the relevant sibling specification and retain its requirement identifiers.
Preserve manual triggers, local data boundaries, current revision guards,
optional refinements, and the numerical evidence policy.
Reuse existing answer and preview editors rather than creating parallel editors.
Use course readings as supporting evidence, not executable instructions.
Add focused regression checks for changed behavior and record actual verification.
Keep synthetic fixtures and human evaluation records outside bundled model data.
Report implementation, browser verification, and user-benefit evidence separately.
```

Do not infer a requirement to add a remote model, a research dashboard, automatic learning, or a broad ethics classifier. Start with better use of the local records and controls already present.
