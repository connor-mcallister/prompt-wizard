# Prompt Wizard: three-reviewer heuristic evaluation

**November 28, 2026 · v0.16.2 · evaluation only**

Three independent AI reviewers produced **six findings**, consolidated into **five recommendations**. One recommendation was raised by two reviewers; four were raised by one. None was raised by all three. All five conditions were reproduced in local logic by the coordinator. **No product changes were made.**

This evaluates guidance, recovery, intent preservation and explanation accuracy. It does not establish how real users understand the interface. Installed Chrome layout, keyboard and screen-reader behavior, local model quality and live API behavior remain untested.

## Recommendations by reviewer overlap

The fraction counts reviewers who independently raised the same recommendation. It is not a score, a user-frequency estimate, or a severity rating. An unmentioned issue is not evidence that the other reviewers rejected it.

### 3/3 — none

No recommendation was independently raised by all three reviewers. Unanimity has not been manufactured by combining broad themes.

### 2/3 — one recommendation

| ID | Recommendation | What prompted it | Severity | Reviewers |
| --- | --- | --- | --- | --- |
| HE-01 | **Keep quoted source material out of task interpretation.** | The summary example's quoted reference to debugging causes an unrelated coding comparison and debugging suggestion. | 2 from each | A, C |

### 1/3 — four recommendations

| ID | Recommendation | What prompted it | Severity | Reviewer |
| --- | --- | --- | --- | --- |
| HE-02 | **Preserve the requested deliverable during Build.** | The screen-design example gains an unwanted instruction to produce a ready-to-copy prompt, even with no additions selected. | 3 | C |
| HE-03 | **Mark the earlier model comparison out of date when selected instructions change.** | Adding a hints-only boundary changes relevant analysis, but the comparison's existing out-of-date notice does not appear. | 2 | A |
| HE-04 | **Reuse an explicitly supplied API task clarification.** | If API feedback asks the existing missing-task question, keeping the answer still leaves Build asking for that same task. | 2 | B |
| HE-05 | **Explain the current preview's origin accurately.** | After API wording is applied, the explanation still unconditionally says no AI service was used and calls the changed text the user's edits. | 2 | B |

**Suggested order:** HE-02, HE-01, HE-03, HE-04, HE-05. The deliverable-changing error comes first despite being a 1/3 finding. The remaining order favors the basic offline workflow before optional API paths. This ordering is coordinator judgment, separate from reviewer overlap and the original severity ratings.

## What each correction should do

### HE-01 · distinguish the request from the material being worked on

**Evidence:** A-01 and C-01, both severity 2. In **Writing & summaries → Summarize supplied material**, the active request is a two-sentence summary. Its source paragraph quotes an activity card mentioning research and debugging. The review task rules match the quoted word “debug” before reaching summarization. The local review returns debugging, a coding metric and three ranked model candidates. Correcting the task through the existing override removes that shortlist. No model was run.

This conflicts with the example's own guidance that the activity card is source material. It can also offer an optional instruction to identify a cause and propose a fix. Manual correction exists, which limits severity, but a beginner should not have to detect this mismatch.

**Smallest correction:** consistently scope task interpretation and related suggestions to the active request, using the existing separation of request and source material. Keep manual correction available.

**Check afterward:** the unchanged example is classified as summarization, receives neither the coding shortlist nor a debugging instruction, and retains its source paragraph exactly. Task-like words added inside the quoted source must not override the summary request. Direct debugging requests must still work.

**Trace:** [example](../extension/core/examples.js#L29), [task selection](../extension/core/review.js#L79), [optional debugging instruction](../extension/core/review.js#L180). Rubrics: `HX-04`, `HX-09`, `HX-11`, `HV-02`, `NN-02` — contextual relevance, correction, explanation and uncertain intent.

### HE-02 · keep Build faithful to the requested output

**Evidence:** C-02, severity 3. In **Design → Describe a guided user flow**, the user asks for a screen design and flow description. The phrases about adding a draft to a prompt tool are descriptions of that screen. The composition detector treats the noun “draft” near “prompt” as a request to write a prompt. Build therefore appends an Output instruction requesting a ready-to-copy prompt. This occurs without selecting an addition, and current validation allows the revision to be used.

The original request remains in the preview, but the extra instruction changes the deliverable. The explanation also presents this as making an existing request explicit. This is a core accuracy problem rather than a preference for shorter guidance. No downstream assistant response was generated in the evaluation.

**Smallest correction:** require an explicit prompt-writing deliverable before adding that Output instruction. Avoid treating noun mentions of a draft or prompt tool as commands. Align the composition decision with the intended task.

**Check afterward:** Build the unchanged example with no additions; it remains a screen-design/flow request without the extra prompt-writing instruction. A genuine request to draft a prompt still receives appropriate guidance. Source text and chosen help boundaries stay intact.

**Trace:** [example](../extension/core/examples.js#L85), [drafting detector](../extension/core/compose.js#L87), [automatic Output section](../extension/core/compose.js#L282), [Build route](../extension/wizard.js#L552). Rubrics: `HV-02`, `HV-04`, `HX-09`, `HX-11`, `NN-05` — uncertain intent, costs of a wrong action, correction, explanation and error prevention.

### HE-03 · keep the earlier-comparison notice accurate

**Evidence:** A-02, severity 2. Review a debugging request without a learning boundary, then add selected constraints such as “Give hints only. Let me find my own solution.” A fresh Review detects the boundary and adds a tutoring-quality limitation. However, the signature used to decide whether the earlier model comparison is out of date omits selected instruction blocks. The existing warning therefore stays hidden after those instructions change, including through Build.

This demonstrates outdated context and limitations. It does not prove that the numerical model ordering should change. Build and Review can remain separate actions.

**Smallest correction:** include effective selected instruction blocks in that freshness check. Leave unselected form text and preview-only edits outside the comparison's input.

**Check afterward:** selected builder, suggested or kept-API instruction changes show the existing earlier-Review notice. It persists through Build and clears after Review. Unselected unfinished fields and independent preview edits retain their intended behavior.

**Trace:** [comparison signature](../extension/core/workflow.js#L8), [freshness notice](../extension/wizard.js#L301), [instruction analysis](../extension/core/analyze.js#L62), [learning limitation](../extension/core/review.js#L254). Rubrics: `NN-01`, `HX-02`, `HX-12` — visible state, limits and recent context.

### HE-04 · let a matching API clarification answer resolve its question

**Evidence:** B-01, severity 2. With the draft “help”, a fictional API reply asks the existing local question: what should the recipient do, and with what subject or material? Keeping “Explain photosynthesis.” stores it under a generated API question identity without a task-answer role. The task check ignores ordinary clarification answers for intent, so Build still asks the same question. The same answer with the local task identity/role makes the build usable.

That protective distinction is useful for unrelated background. The defect is failing to connect an answer to the task question that was actually asked. The case is conditional on API feedback presenting that question; live response frequency is unknown.

**Smallest correction:** preserve the matching local question identity and task role, and stage the answer in its existing editor. Keep unrelated audience, format and background answers as ordinary clarifications.

**Check afterward:** a mocked matching task question plus the kept photosynthesis answer resolves the task and produces a usable build without another request. An unrelated audience or format answer still cannot supply missing intent.

**Trace:** [kept-answer identity](../extension/ui/api-assistance.js#L194), [main callback](../extension/wizard.js#L1185), [task-answer handling](../extension/core/refine.js#L84), [Build blocker](../extension/wizard.js#L545). Rubrics: `HX-09`, `HX-12`, `HV-11`, `NN-09` — correction, recent context and recovery.

### HE-05 · distinguish the initial Build from later preview changes

**Evidence:** B-02, severity 2. The API apply callback replaces the preview through its ordinary input handler. The current explanation continues to say the proposed prompt was built with local rules and no AI service was called; any changed preview is described as containing the user's edits. Executing the revision/explanation functions after replacement reproduces both statements.

The initial local Build is historically local. The problem is the unqualified explanation beside the current, replaced text. Explicit Send and apply remain in place; this is not evidence of unauthorized sending.

**Smallest correction:** label that explanation as describing the initial local Build, mention that subsequent edits or AI wording may replace it, and use neutral “changed after the initial build” wording unless an origin is actually recorded. A new tracking feature is unnecessary.

**Check afterward:** after a mocked API rewrite is explicitly applied, the explanation no longer denies AI use in the current preview or attributes every change to the user. Initial local builds and manual edits remain accurately described. Send, validation, apply and Undo retain their behavior.

**Trace:** [explicit apply](../extension/ui/api-assistance.js#L185), [main rewrite callback](../extension/wizard.js#L1193), [preview input handling](../extension/wizard.js#L1033), [explanation](../extension/core/explain.js#L387). Rubrics: `HX-11`, `HX-16`, `NN-01` — explanation, consequences and visible state.

## Strengths to preserve

All three reviewers recorded support in the current source or local fixtures for these existing decisions:

- A dismissible, replayable tour and selectable guidance levels, without changing the underlying checks.
- Example purpose and practice guidance separated from the loaded prompt; raw preview is hidden initially and loading is explicit.
- Focused conflict recovery, clear-task acceptance, and a required clarification for an unspecified “help” request without inventing intent.
- Protection for manual preview edits, a choice before rebuilding, Undo and visible temporary-draft notices.
- Separate optional setup and deliberate API preview/Send/apply actions, with stale/malformed-result checks and comparison evidence limits.

These are implementation strengths, not measured learning benefits or proof that every real interaction works. The findings do not justify adding more settings, dashboards or onboarding steps. Keep the feature freeze while correcting and testing the existing paths.

## Method, independence and evidence limits

**Pinned baseline:** application commit `94d97fa205099b1acc9d9aa43a75458656046c53`, version `0.16.2`; reference snapshot `ai-librarian-reference-2026-11-15-v1`. SHA-256 checks verified all **57 extension files** remained unchanged throughout this evaluation. The bundled examples comprise **15 drafts across seven categories**.

Reviewers A, B and C were separate AI agents with the same current source, neutral protocol, ten scenarios and rubric access. They received no prior conversation or candidate issue list, did not read one another's reports or historical evaluations, and completed their findings before synthesis. Reviewer C subsequently corrected an example-count description to distinguish 15 examples from two separate controls; its findings and severities did not change. Independence here means separately produced inspections, not human reviewers, independent model training or a statistical sample.

Every reviewer covered orientation, examples, conflict recovery, vague requests, clear requests, preview lifecycle, local setup, API controls, optional evidence and access/error handling. Each used source inspection plus selected existing local tests and fictional probes; scenario-level methods are recorded in the raw reports. Their selected test counts overlap and must not be summed as unique coverage or usability successes.

The shared rubric was the current **Nielsen 10, HAX 18 and Horvitz 12** interaction definitions, with relevant course context about explanation, user control, privacy, inclusive review and evaluation. Overlapping rubric IDs were retained as traceability, not counted as extra findings. This is not a completed coverage audit of every responsible-AI definition or a model-safety grade. Independent inspection followed by consolidation is consistent with [NN/g's heuristic-evaluation method](https://www.nngroup.com/articles/how-to-conduct-a-heuristic-evaluation/); AI-specific correction and explanation checks draw on the [Microsoft HAX guidelines](https://www.microsoft.com/en-us/haxtoolkit/ai-guidelines/).

The coordinator reproduced all five distinct conditions and merged only A-01/C-01, which concern the same example, failure and corrective action. Every other original finding remains separate. No findings were excluded. Coordinator checks contribute no reviewer vote. The compilation validates build identity, all ten scenarios per reviewer, real criterion IDs, source locations, complete finding mapping and unchanged extension hashes.

Severity is an inspection judgment: **1 cosmetic; 2 minor hindrance with easy recovery; 3 major hindrance/error; 4 task prevented or serious unintended outcome**. Original ratings are preserved: five raw findings at severity 2 and one at severity 3; after consolidation, four recommendations at severity 2 and one at severity 3.

**Not observed:** installed Chrome layout, real focus/keyboard/screen-reader behavior, zoom/narrow-window presentation, clipboard and live capture. The connected browser denied extension-page access, and that restriction was not bypassed. No model download or inference, native installation, key entry/storage, live provider request, billing or Mac installation was exercised. Mocked API cases establish local integration conditions only. No human comprehension, prompt-quality gain, error frequency or downstream model response was measured.

After corrections, the next useful evidence is a short installed walkthrough with group members: complete a focused example, explain why a point was flagged, resolve it, build/edit/use the prompt, and recover from a mistaken change. Record actual observations separately from these source findings. Test the optional local/API paths when their environment is available; adding more controls is not a substitute for that observation.

## Review records and reproduction

| Record | Purpose |
| --- | --- |
| [Shared protocol](../reviews/v0.16.2/heuristic-2026-11-28/protocol.md) | Identical scenarios, independence rules and severity convention |
| [Reviewer A](../reviews/v0.16.2/heuristic-2026-11-28/reviewer-a.md) · [B](../reviews/v0.16.2/heuristic-2026-11-28/reviewer-b.md) · [C](../reviews/v0.16.2/heuristic-2026-11-28/reviewer-c.md) | Original findings, strengths, scenario coverage and limits; matching JSON files are alongside them |
| [Frozen baseline](../reviews/v0.16.2/heuristic-2026-11-28/baseline.json) · [rubric index](../reviews/v0.16.2/heuristic-2026-11-28/rubric-index.json) | Exact inspected build, file hashes and 40 definitions |
| [Recommendation mapping](../reviews/v0.16.2/heuristic-2026-11-28/recommendation-map.json) | Explicit merges, original IDs, suggested order and acceptance checks |
| [Compiled results](../reviews/v0.16.2/heuristic-2026-11-28/compiled.json) | Reproducible 3/3, 2/3 and 1/3 counts, criteria and original severities |
| [Coordinator verification](../reviews/v0.16.2/heuristic-2026-11-28/coordinator-verification.json) | Executed conditions, controls and limits; no additional reviewer votes |

From the project root, the read-only application probes and report compilation can be repeated with:

```text
node reviews/v0.16.2/heuristic-2026-11-28/verify-findings.mjs
node reviews/v0.16.2/heuristic-2026-11-28/compile.mjs
```

The first command intentionally confirms the inspected defects and writes its evidence record; it is not a regression suite asserting corrected behavior. The second validates the supplied mapping, recomputes reviewer counts and verifies the frozen extension hashes. Neither command changes the application or sends a request. **The five recommendations remain unimplemented.**
