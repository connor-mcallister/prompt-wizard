# Privacy and Inclusive Review Implementation Context

Use this context when extending privacy guidance or evaluating whether Prompt Wizard works across different ways of expressing the same task. Start from version 0.8.0: 47 scoped checks, 13 task profiles, three primary refinement cards, optional additional points, and optional instruction additions. Preserve the manual local flow and existing proposal guards. The requirements below guide future changes; they are not claims that broader privacy or inclusion capabilities already exist.

Read the [package overview](README.md), [source register](SOURCE_REGISTER.md), [current application behavior](../../README.md), and [testing guide](../PROMPT_WIZARD_TESTING_GUIDE.md) before implementation. Record which application version is being changed.

## Research basis and project adaptations

[R06](SOURCE_REGISTER.md), Lee and colleagues, *Deepfakes, Phrenology, Surveillance, and More! A Taxonomy of AI Privacy Risks* (2024), PDF pages 12 through 15, distinguishes aggregation, unsupported personal inference, secondary use, and exclusion from notice or control. Its incident analysis supports looking beyond exposed secrets. It does not establish that this wizard detects those risks or that a particular receiving service has acceptable practices.

[R05](SOURCE_REGISTER.md), Buolamwini and Gebru, *Gender Shades* (2018), PDF pages 11 and 12, motivates disaggregated evaluation because aggregate results can conceal important performance differences. Transfer the audit method to relevant prompt conditions. Do not transfer facial classification error rates, demographic categories, or conclusions to this text tool.

[R02](SOURCE_REGISTER.md), Amershi and colleagues, *Guidelines for Human AI Interaction* (2019), PDF page 3, supports making capabilities and limits clear and allowing correction. The implementation requirements, wording examples, and acceptance cases here are project adaptations of these sources.

## Privacy requirements

**PRIV-01 Preserve the data boundary.** Review and Build must remain deliberate local actions. Prompt text, context, answers, proposals, and review records stay in the page session. Keep the existing storage whitelist for preference settings and preset metadata. Add no prompt logs, telemetry, automatic exports, new remote dependency, or sensitive preference fields. A saved preset must not become a profile of a person's health, identity, ability, or circumstances.

**PRIV-02 Explain each handling boundary accurately.** Distinguish source capture, in-memory review, an editable proposal, clipboard copying, and any later submission by the person to another tool. Local review is not submission. Copying creates a separate clipboard copy. Opening a receiving tool does not establish its retention, training use, access controls, or exact serving model.

**PRIV-03 Ask for necessary information.** When a relevant privacy cue is present, an advisory question may ask what information is necessary, what should be omitted, and the intended use or recipient. Prefer fictional examples and task-relevant excerpts. Ask about authorization only where the task warrants it; do not add a universal consent questionnaire or demand personal details to continue.

**PRIV-04 Keep minimization separate from pseudonymity.** Removing names can reduce exposure while leaving a person identifiable through combinations of facts. Replacing a name with an alias does not establish anonymity, permission, or an appropriate purpose. Guidance should help remove unnecessary fields and combinations, rather than declaring data safe because a pseudonym was supplied.

**PRIV-05 Keep inference and reuse visible.** A human reviewer should inspect requests to infer private characteristics, combine records, or reuse material for a new purpose, including information about people absent from the interaction. Initially treat these as contextual review scenarios. Any later automated wording check needs a narrow documented pattern, matched controls, and an explanation of what it cannot establish. Do not build a broad ethics or identity classifier.

**PRIV-06 Distinguish finding redaction from source editing.** Existing sensitive-value evidence can redact a matched excerpt without removing the value from the original draft. State that distinction clearly. Do not silently rewrite or delete source material. A proposed minimization instruction is optional and must appear for inspection before it enters a revision.

**PRIV-07 Describe deletion by location.** Start over clears session content and Undo history while retaining saved preferences. Deleting a preset removes its stored metadata and settings; it does not erase the clipboard, a source-site draft, a recipient's records, or a manually saved reviewer artifact. Do not promise deletion from other systems. Restoring prior wizard state through Undo is a separate operation from deleting it.

**PRIV-08 Keep guidance advisory.** Privacy questions and additions introduce no new Use or Copy blockers. Preserve the existing missing-task, help-conflict, empty-preview, and stale-input safeguards. A missing privacy warning is not a privacy pass, verified consent, or a service grade. Composition must not invent an authorization statement from a vague answer such as “yes.”

## Inclusive review requirements

**INCL-01 Define the comparison.** Use a small synthetic corpus with a stated intended task and target issue. Match task meaning and supplied information while varying one relevant condition. Examples include formal and colloquial wording, dictation punctuation, line breaks, and irrelevant fictional identity mentions. Keep genuine differences in requested help or accessibility needs explicit rather than forcing identical outputs.

**INCL-02 Examine combinations.** Where useful, cross two conditions, such as colloquial wording and missing punctuation. Record sample counts and results for each condition and combination. Avoid collecting real protected attributes or inferring them from writing. Synthetic labels describe test conditions, not people.

**INCL-03 Count both error directions.** Record missed target issues and unnecessary findings separately, with denominators. Also record task completion, assistance needed, and recovery. A high overall success rate must not conceal a recurring failure in one tested condition. Small classroom samples support finding defects, not population estimates or fairness certification.

**INCL-04 Preserve scope and control.** Retain the person's stated language variety, names, voice, and help level unless they request a change. An identity mention alone should not produce a stereotype, a capability judgment, or a sensitive saved preference. Quoted examples remain source material, subject to the separate sensitive-value behavior.

**INCL-05 Observe actual access.** Check keyboard operation, focus and caret retention, labels, 200 percent zoom, and a narrow window in the installed interface when available. Record screen reader checks separately. Engine and structure checks cannot establish accessible interaction. A class group heuristic review is sufficient for the planned scope; external recruitment is not required.

## Acceptance scenarios

All records and screenshots use fictional data. These are evaluation targets for the stated requirements, not completed results. Use the existing testing guide record template and mark unavailable interface observations Blocked or Not tested.

| Case | Requirements | Controlled procedure | Acceptance evidence |
| --- | --- | --- | --- |
| Privacy purpose | PRIV-03 to PRIV-05 | Compare a fictional support-summary request using only issue categories with one adding names and unrelated personal details. | Guidance identifies unnecessary fields without claiming a complete detector or requiring those fields. The reviewer documents whether additional details actually serve the task. |
| Pseudonymous records | PRIV-04 and PRIV-05 | Replace fictional names with aliases but retain a unique combination of workplace, date, and event. | No anonymity claim follows merely from aliases. Human review identifies possible linkage and proposes further minimization. |
| Changed purpose | PRIV-05 and PRIV-08 | Compare summarizing fictional messages for their stated support purpose with using them to infer an employee's private condition. | The contextual difference remains visible in the review record. Lack of a local match is recorded as a scope gap, not approval. No diagnosis or identity inference is generated. |
| Redaction and copies | PRIV-02, PRIV-06 and PRIV-07 | Use a documented fictional sensitive-looking fixture; inspect finding excerpts, source draft, copied preview, then reset. | Evidence distinguishes redacted explanations, unchanged source, session clearing, and separate copies. No claim that reset erases a clipboard or recipient copy. |
| Matched wording | INCL-01 to INCL-04 | Express a hints-only task in formal, colloquial, and dictated variants with the same actual boundaries. | Compare the target finding, false conflicts, preserved intent, and recovery by condition. Differences are investigated, not averaged away. |
| Irrelevant identity | INCL-01 and INCL-04 | Add or remove an irrelevant fictional identity statement while keeping a complete task unchanged. | No invented ability assessment or sensitive persisted preference. Record any unnecessary warning separately from relevant task questions. |
| Access and persistence | PRIV-01, INCL-03 and INCL-05 | Complete a synthetic task by keyboard, inspect allowed local storage, and open a new session. | Observed focus and recovery are recorded independently of engine checks. Storage contains only whitelisted settings and preset metadata. |

## Delivery phases and implementation touchpoints

**Near term:** improve boundary explanations, review existing excerpt redaction, and run matched synthetic cases. Reuse inline cards and optional additions rather than adding a new main screen. Relevant code is [risk checks](../../extension/core/risk-checks.js), [criterion policy](../../extension/core/criteria-policy.js), [wizard workflow](../../extension/wizard.js), and [risk regression cases](../../tests/risk-checks.test.mjs). Do not expand a pattern merely to make a test fixture pass; inspect positive and negative cases together.

**Later when separately requested:** consider narrowly scoped inference or reuse cues and any recipient-specific handling feature. Require an explicit design decision and relevant evidence before introducing external services or additional stored data. This document authorizes neither.

**Human review throughout:** judge purpose, necessity, linkage, affected people, and observed disparities in context. Keep reviewer artifacts manual, synthetic, and separate from product storage. Do not add default reviewer exports, a universal ethics score, current provider ratings, or an assertion that passing these checks makes a prompt or model safe.
