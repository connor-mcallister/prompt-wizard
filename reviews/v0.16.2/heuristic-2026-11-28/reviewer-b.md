# Independent heuristic inspection — Reviewer B

November 28, 2026 · Prompt Wizard **0.16.2** · frozen application commit `94d97fa205099b1acc9d9aa43a75458656046c53` · reference snapshot `ai-librarian-reference-2026-11-15-v1`.

Two distinct, supported minor hindrances were found in the API-assisted path. No fixes were implemented. Severity is reviewer judgment, not a measurement of frequency or human performance.

## Method and limits

Independent AI source/semantic inspection for a first-time nontechnical user, following the shared protocol. README and START_HERE were read first, followed by the current Nielsen 10, HAX 18 and Horvitz 12 definitions and canonical overlaps in `extension/data/reference.json`, plus the three course-context documents. Their historical baselines were not treated as current implementation.

No other reviewer report or historical heuristic issue list was read. No browser, Git operation, native installation, credential, model inference, download or live API request was used. Source evidence is separated from inferred user impact below.

The existing tutorial, tutorial-ui, example-chooser, guided-navigation, preview-rebuild, preview-conflict-recovery, model-setup, api-assistance, explain and workflow tests were executed: **94 passed, 0 failed**. They use pure functions/semantic elements/mocked services. Additional fictional cases were run in memory using the existing API fixture and current pure review/build functions; no test files were written. Passing checks do not establish comprehension, installed accessibility or better prompts.

## Scenario coverage

| Scenario | Actual inspection/execution | Result |
| --- | --- | --- |
| 1. Orientation | Source plus tutorial/tutorial-ui/navigation fixtures | Invitation, Skip/Escape, replay, presentation-only guidance, future/collapsed-stage descriptions and next steps have support. Installed placement/focus unobserved. |
| 2. Examples | Current chooser source plus actual-handler semantic fixture | Purpose, Try and Look for remain separate from the loaded prompt. Show/Hide preview is reversible; loading and Review are distinct. Replacement cancellation preserves work in the fixture. |
| 3. Conflict recovery | Current `code-help-boundary` through analysis, composition, guided edit and RevisionSession; navigation/recovery/workflow fixtures | Hints only removed the corrected-code request, retained the complete function and original source, and allowed use. Exact Copy and Undo wiring inspected; real clipboard unobserved. |
| 4. Vague request | `help` through review/analyze/compose; local task answer; fictional API task answer | Missing-task clarification is explicit. Local `task` answer makes a build usable. Equivalent API-kept answer stays blocking: **B-01**. Skip is rechecked at Build. |
| 5. Already clear | `Explain photosynthesis.` and current `research-bounded` through review/analyze/compose | Short request had no findings/questions and was usable. Bounded example's format question remained optional; its source and limits survived without answering it. |
| 6. Editing/lifecycle | Source, revision/preview functions, rebuild/conflict/workflow fixtures | Exact edited-preview protection, Keep editing, rebuild, reset/replacement and Undo contracts supported. Current explanation after API wording: **B-02**. |
| 7. Local setup | Missing-writer/setup/runtime source and model-setup mocks | Direct helper recovery, explicit Download, progress, cancel/retry/removal and fallback supported. No model use/download observed. |
| 8. API option | UI/core source and API semantic fixtures | Disconnected/configured choices, default/advanced destinations, exact preview/Send, stop/apply, stale responses and usage text inspected. **B-01/B-02** concern kept/applied results; no live service used. |
| 9. Optional tools/evidence | Source, explain/workflow fixtures | Optional explanations/task correction/model comparison, source/version limits and earlier Review provenance supported. Build's newer prompt check does not refresh model evidence. **B-02** affects preview explanation. |
| 10. Access/errors | Markup/CSS/controllers plus relevant semantic fixtures | Labels/dialog/status contracts, responsive/reduced-motion declarations, hidden/empty/stale/malformed/unavailable recovery inspected. No installed accessibility or layout conclusion. |

## Strengths

- Explicit actions distinguish loading, reviewing, building, copying and replacing. The chooser loads only fictional prompt text; practice guidance does not enter the draft.
- Tour dismissal persists without storing draft/progress, replay remains available, and hidden stages receive truthful future-stage descriptions.
- The focused conflict recovery preserves code and the learner's chosen help limit. Rebuild confirmation protects edited previews, including intentional emptying, and Undo can restore prior state.
- The short clear case does not need extra answers. A vague local request asks for intent rather than inventing one; advisory detail can be left out.
- Temporary-work notices, preference whitelists, explicit optional downloads and preview/Send/apply controls make handling boundaries inspectable.
- Model comparisons preserve exact-version/source/availability limits and acknowledge missing evidence. New prompt checks are separated from an earlier comparison.

## B-01 · Kept API task answer cannot satisfy the missing-task question

**Severity 2 · Scenarios 4, 8.** Criteria: **HX-09, HX-12, HV-11, NN-09**. Canonical overlaps: IQ-07 correction, IQ-10 recent context and IQ-06 recovery. Course context: EXPL-08, EVAL-07. Overlapping criteria describe this one finding, not separate problems.

**Reproduce:** Start with `help`. In the fictional API controller fixture, Understand my request returns the existing question “What should the recipient do, and with what subject or material?” Enter `Explain photosynthesis.`, choose Keep these details, and pass the kept answers through the main staging/build contract.

**Observed:** `extension/ui/api-assistance.js:194` assigns `api-1-0` and no task role. The main callback at `extension/wizard.js:1185` stages it unchanged. `extension/core/refine.js:84` and `:87-90` only allow task/goal answers to supply the task. The executed case remained `clarify`, with the identical required task question, and composition still required clarification. A control with the same supplied answer under local `task` id/role returned `ready_with_limits` and a usable build. `extension/wizard.js:545` blocks Build in the former state.

**Inferred impact:** A first-time user sees that the answer was kept but is asked to repeat the same task in another field. Easy recovery exists by using the local task field or editing the draft; no live incidence or user confusion was measured.

**Minimal recommendation:** Preserve/link the existing local task question id and role when API feedback presents that same clarification, staging the explicit answer in its existing editor. Leave unrelated API answers as ordinary clarifications; do not infer intent from background.

**Verify:** Keep `Explain photosynthesis.` from the matching API task question and Build successfully, with the answer and unrelated details retained. Answering only an unrelated audience/format question must not unblock `help`. No follow-up request should run automatically.

**Evidence limit:** Controller fixture and current pure functions were executed; the full installed wizard and live model question frequency were not observed.

## B-02 · Preview explanation denies AI-service use after API wording

**Severity 2 · Scenarios 6, 8, 9.** Criteria: **HX-11, HX-16, NN-01**. Canonical overlaps: IQ-14 action explanation, IQ-16 consequences and IQ-17 visible state. Course context: EXPL-01, EXPL-03, PRIV-02.

**Reproduce:** Build a valid local preview, obtain an accepted fictional API wording result through preview/Send, choose Put this in the preview, then read What changed, and why? → How this proposed prompt was built.

**Observed:** The API apply handler at `extension/ui/api-assistance.js:185` invokes `onRewrite`. The main callback at `extension/wizard.js:1193` replaces the preview and dispatches input. The input handler at `extension/wizard.js:1033` rerenders the current candidate explanation. `extension/core/explain.js:387` always states that local rules were used and no AI service was called; `:390` attributes a changed preview to “your edits.” The same unconditional text was returned by executing RevisionSession's edit route and explainRevision. Existing API semantic tests exercised explicit result application; no real request was sent.

**Inferred impact:** The current explanation can contradict the service use the user just approved and obscure the origin of current wording. The initial local Build explanation is historically true; the problem is presenting it without qualification as the explanation of the API-replaced preview. Earlier Send/apply controls still protect choice, so this is not evidence of unauthorized sharing.

**Minimal recommendation:** Qualify this copy as describing the initial local Build, noting that later edits or AI wording may replace it. Use “Changed after the initial build” instead of attributing every change to the user unless its origin is actually recorded. No new tracking feature is needed.

**Verify:** After mocked API wording is applied, the current explanation must distinguish initial Build from later changes and avoid an unconditional no-service claim or manual-edit attribution. Ordinary local/manual cases should remain accurate; validation, Send, apply and Undo should behave as before.

**Evidence limit:** Source wiring plus lower-level execution support this finding. Installed display and participant interpretation were not observed.

## Verification gaps

The blocked extension browser route was respected; no alternate surface or mirror was attempted. Installed layout, real keyboard/caret/focus, screen-reader announcements, 200% zoom, narrow windows, clipboard and live capture remain unobserved. Model setup was mocked; runtime quality/speed, browser storage permissions and actual downloads were not checked. Native credential behavior, paid usage, provider/backend identity and live API success were not checked.

This is one independent AI inspection, not a human study or statistical sample. No benefit, accessibility certification, downstream answer-quality result or model-safety grade is inferred. The build/commit identity was supplied by the protocol; no Git commands were run. Only `reviewer-b.json` and `reviewer-b.md` were written.
