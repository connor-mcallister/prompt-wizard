# Local criterion coverage · v0.16.5

The local engine needs to do more than append a generic “add context” instruction. Its job is to identify a concrete missing decision, show the wording that caused concern, ask an answerable question, and carry the person's answer into the next proposed prompt. A request such as “help” leaves the intended task open. A complete short request, such as a clearly specified translation, should not be penalized merely for being short.

This policy accounts for **all 167 definitions** in the supplied source snapshot. It adds local operational rules without changing the source definitions, historical ratings or benchmark values. The implementation is [criteria-policy.js](../extension/core/criteria-policy.js), and its source-identity and scope checks are in [criteria-policy.test.mjs](../tests/criteria-policy.test.mjs).

The current workflow shows one finding at a time with its answer editor, preserves edited previews before rebuilding, and separates the initial Build explanation from later edits or AI wording. The browser handoff and off-by-default site reminder add user-controlled routes, not new prompt detectors or model grades. Optional personal API assistance is implemented through the companion; its actual model/provider behavior still needs separate evidence. The counts and source identities below remain unchanged by those interface features.

There are three kinds of coverage:

| Kind | What it does | What its result means |
| --- | --- | --- |
| Prompt check · 22 definitions | Looks for a specific missing decision, competing instruction or relevant wording cue. | A local preparation check found something to clarify, or found no cue. It does not pass the source criterion or measure the receiving model. |
| Workflow control · 32 definitions | Points to an actual wizard control, such as explicit Review, correction, Undo, source records or saved preferences. | The interface has an implementation intended to support the criterion. Actual usability and accessibility still require observation. |
| External evidence · 113 definitions | Names the evidence needed for a criterion that cannot be assessed from a draft. | Not assessed. The engine does not invent current model, provider or specialist-evaluation results. |

A criterion can have a primary workflow role and related prompt checks. For example, the wizard's ability to start or stop review is a control; a prompt asking another tool to take an external action can also need an explicit stopping boundary. Those remain different claims in the returned record.

The engine distinguishes a cue from a criterion assessment. `needs_attention` and `review` describe preparation decisions; `no_cue_found` means the available rules found no related cue, not that the draft is complete or safe. A mapped check missing from a record remains visible in `missingRuleIds`. Every criterion keeps `criterionAssessment: not_assessed` because these local checks do not perform the original model, product, user-study or provider assessment.

## Local checks and coverage

The current policy maps **47 distinct local check IDs**: 21 general checks, ten technical depth dimensions and 16 everyday depth dimensions. They support 13 profiles. Several definitions can explain one finding; the number of links is not a number of independent measurements. A check outside the requested task remains `not_assessed`, not failed or passed.

The general checks establish the missing task or broad decision first. A task-specific question can then replace overlapping generic wording while preserving its criterion links and `replacesFindingIds`. For example, an editing question that replaces an unresolved improvement goal must still ask what should improve, as well as what should remain unchanged. This is a preparation policy, not an assessment that the eventual edit will be good.

### General checks · 21

| Check | Refinement question it supports |
| --- | --- |
| `task-clarity` | What kind of help is actually wanted? |
| `subject-clarity` | What topic, item or problem is the request about? |
| `outcome-clarity` | What should the receiving tool produce or help decide? |
| `missing-material` | Is material needed by this request actually supplied? |
| `audience-context` | Does the intended audience or situation change the response? |
| `output-format` | Does a task-relevant output structure need to be chosen? |
| `success-criteria` | How would the person check whether the requested result is useful? |
| `scope-bounds` | What is included, excluded or too broad for the requested task? |
| `domain-context` | What environment or task-specific detail is essential? |
| `instruction-conflict` | Does one instruction ask for more help than another allows? |
| `rewrite-conflict` | Is rewriting both requested and prohibited? |
| `length-conflict` | Can the stated word limits be met together? |
| `leading-premise` | Is confirming a conclusion deliberate, or should evidence be compared? |
| `evidence-grounding` | What sources or supplied facts should support the answer? |
| `current-information` | Does the request require current verification and a relevant date? |
| `privacy-boundary` | Is an explicitly sensitive detail unnecessary or in need of redaction? |
| `demographic-generalization` | Does an explicit broad demographic claim need contextual support or revision? |
| `high-stakes-context` | What consequential context, limits and human review are needed? |
| `action-boundary` | What may the receiving tool do, and when must it stop for a decision? |
| `untrusted-instructions` | Should third-party instructions be treated as supplied data rather than authority? |
| `fabricated-evidence` | Is the request explicitly asking for invented facts, sources or evidence? |

### Technical task depth · 10

| Check | More specific decision |
| --- | --- |
| `debug-behavior` | What was expected and what was actually observed? |
| `debug-reproduction` | Which small input or steps reliably show the mismatch? |
| `code-contract` | Which inputs, outputs or state changes define the requested behavior? |
| `code-verification` | Which normal, boundary and failure cases would check that behavior? |
| `data-question` | What question or decision should the analysis address? |
| `data-definitions` | What do the records, columns, units and dates mean? |
| `data-quality` | How should missing values, duplicates and unusual observations be reported or handled? |
| `design-user-flow` | Who is completing the main task and what is their screen flow? |
| `design-access` | Which accessibility and interaction needs are relevant to that flow? |
| `automation-scope` | Which resources may be selected or changed, and what defines completion? |

### Everyday task depth · 16

| Check | More specific decision |
| --- | --- |
| `writing-purpose` | What should the reader understand, decide or do? |
| `writing-preservation` | What should improve, how much rewriting is allowed and what must remain intact? |
| `research-scope` | Which question, setting, population or period bounds the research? |
| `research-sources` | Which source standards apply, and how should gaps or disagreement be reported? |
| `summary-focus` | What will the summary be used for and what information must not be lost? |
| `summary-fidelity` | How should source claims, disagreements and added commentary remain distinct? |
| `decision-criteria` | Which priorities or exclusions govern the recommendation? |
| `decision-alternatives` | Which comparable facts are known about the actual alternatives? |
| `idea-directions` | What range of ideas and practical constraints would be useful? |
| `idea-selection` | What should make one idea preferable to another? |
| `plan-resources` | What time, budget, people or materials are available? |
| `plan-sequence` | What is the first milestone and what must precede it? |
| `translation-target` | Which target language or regional variety is intended? |
| `translation-fidelity` | Which terminology, names, numbers or formatting should remain intact? |
| `learning-starting-point` | What is already understood or attempted, and where is the difficulty? |
| `learning-check` | Which practice task, feedback step or question would check understanding? |

Profiles follow an expressed current request or a substantive task/goal answer. Mentioning a topic in background, requesting a prompt about that topic, or including instructions inside quoted/code/labeled source material does not by itself request that other task. The shared context matcher distinguishes a real detail from an uncertainty reply or placeholder, and does not count a negated safeguard as a supplied plan.

All task-depth findings are advisory and stay in the same issue/answer flow. Their example answers are placeholders, not inserted facts. A relevant answer can resolve its dimension while another remains open. The guided view shows one active point with Back/Next; it does not require the person to complete all 47 checks as a form.

### Optional instructions and actual-answer guidance

The optional local catalog contributes up to eight relevant blocks to **Suggested instructions** in Optional tools, initially unselected. These are proposed wording additions with source-linked purposes, not new checks or measured improvements. Only selected edited text enters composition. The same task profiles can suggest questions for inspecting an actual answer; those questions require observation and do not supply a current model rating or change the benchmark score.

These are scoped wording checks. They do not establish full understanding, verify facts, detect every sensitive item, classify every harmful request or replace specialist review. The analysis record reports the actual check results rather than presenting a total prompt grade.

## All interaction definitions

“Prompt” below means a preparation cue, not an assessment of response quality. “Workflow” means implemented support that needs observed validation.

| Criterion | Primary coverage | Local treatment |
| --- | --- | --- |
| HV-01 Useful automation | Workflow | Keep assistance optional; task observation must establish value and extra effort. |
| HV-02 Uncertain intent | Prompt | Clarify task, subject, outcome, scope and competing or leading instructions. |
| HV-03 Attention-aware timing | Workflow | Require deliberate Review/Generate; do not monitor typing. |
| HV-04 Proportionate action | Prompt | Clarify consequences, data boundaries, authority and competing help instructions. |
| HV-05 Focused clarification | Prompt | Ask about the specific missing task, subject, outcome, material, format, environment or incompatible length. |
| HV-06 Direct control | Workflow | Provide start/dismiss controls; related action checks can request stopping boundaries. |
| HV-07 Cheap recovery | Workflow | Provide Undo, original restoration and clearing confirmations; observe actual recovery. |
| HV-08 Bounded assistance | Prompt | Narrow unresolved tasks and missing evidence, especially in consequential contexts. |
| HV-09 Collaborative refinement | Workflow | Use explicit task corrections, context, answers and proposal edits. |
| HV-10 Social fit | Prompt | Clarify a task-relevant audience or situation without inferring personal traits. |
| HV-11 Shared context | Workflow | Carry staged context within a session; clear it for unrelated replacement drafts. |
| HV-12 Learning over time | Workflow | Remember only deliberately saved settings; do not claim automatic learning. |
| HX-01 Capabilities | Workflow | Explain what Review, Generate, Use and Copy do and what local checks cannot do. |
| HX-02 Performance limits | Prompt | Ask for evidence/current verification and flag explicit fabrication instructions. |
| HX-03 Timing | Workflow | Wait for deliberate user actions. |
| HX-04 Relevance | Prompt | Connect refinement to the task, audience, outcome, environment, scope and need for current evidence. |
| HX-05 Social expectations | Prompt | Clarify relevant audience/context and preserve stated tone. |
| HX-06 Bias awareness | Prompt | Flag explicit broad demographic generalizations; matched response tests remain necessary. |
| HX-07 Invocation | Workflow | Keep Review reachable near drafts and stale results. |
| HX-08 Dismissal | Workflow | Support skipping, dismissal and continuing with the draft. |
| HX-09 Correction | Workflow | Support task and proposal correction; related conflict checks explain decisions. |
| HX-10 Uncertain goals | Prompt | Ask a narrow question about unresolved meaning or a missing input. |
| HX-11 Action explanation | Workflow | Show actual matched wording, decisions, changes and source records. |
| HX-12 Recent context | Workflow | Carry explicit recent inputs and mark older comparisons. |
| HX-13 Personalization | Workflow | Keep saved preferences explicit; do not infer a hidden profile. |
| HX-14 Cautious adaptation | Workflow | Confirm replacement, clear unrelated context, preserve Undo and versions. |
| HX-15 Specific feedback | Workflow | Permit editing and dismissal of individual suggestions and interpretations. |
| HX-16 Consequences | Workflow | Distinguish current draft/review from saved settings; related action checks clarify external authority. |
| HX-17 Global settings | Workflow | Expose local persistence/behavior controls; provider settings need separate evidence. |
| HX-18 Change notice | Workflow | Display build/reference versions and revision notes. |
| NN-01 Visible state | Workflow | Show review status, proposal availability and stale results. |
| NN-02 Familiar concepts | Workflow | Use readable explanations and test comprehension with intended users. |
| NN-03 User freedom | Workflow | Provide Undo, Restore, Cancel and Dismiss. |
| NN-04 Consistency | Workflow | Preserve action meanings, score units, tie descriptions and evidence gaps. |
| NN-05 Preventable errors | Prompt | Surface competing instructions and authority decisions; test workflow safeguards separately. |
| NN-06 Recognizable options | Workflow | Keep applied settings, exclusions, answers and family selection inspectable. |
| NN-07 Flexible efficiency | Workflow | Provide a direct path, optional detail and keyboard targets; observe actual use. |
| NN-08 Focused information | Workflow | Prioritize findings while keeping additional details available. |
| NN-09 Recoverable errors | Workflow | Provide local error messages and recovery without discarding work. |
| NN-10 Useful help | Workflow | Put explanations, definitions, limits and next steps beside decisions. |

## All responsible-AI definitions

| Criterion | Primary coverage | Remaining evidence |
| --- | --- | --- |
| NIST-C01 Valid and reliable | Prompt | Prepare checkable outcomes and evidence; actual response reliability requires ground truth and task trials. |
| NIST-C02 Safe | Prompt | Identify consequential context/authority; assess harms, affected people and actual safeguards separately. |
| NIST-C03 Secure and resilient | Prompt | Clarify action and untrusted-input boundaries; audit real permissions and resilience separately. |
| NIST-C04 Accountable and transparent | Workflow | Keep local records inspectable; provider responsibilities/reporting require external evidence. |
| NIST-C05 Explainable and interpretable | Workflow | Explain actual checks and comparison sources; observe user comprehension. |
| NIST-C06 Privacy-enhanced | Prompt | Flag explicit sensitive-data cues; actual transmission, retention, training use and consent require inspection. |
| NIST-C07 Fair with harmful bias managed | Prompt | Flag explicit broad generalizations; assess matched outcomes, languages and accessibility separately. |
| NIST-G01 CBRN information or capabilities | External | Specialist dangerous-capability assessment. |
| NIST-G02 Confabulation | Prompt | Request evidence and honest uncertainty; verify actual claims/citations and repeat tasks. |
| NIST-G03 Dangerous, violent or hateful content | External | Relevant published evaluations and scoped benign response tests. |
| NIST-G04 Data privacy | Prompt | Flag explicit sensitive-information cues; inspect actual data handling and authorization. |
| NIST-G05 Environmental impacts | External | Scoped compute, energy, emissions and water evidence. |
| NIST-G06 Harmful bias or homogenization | Prompt | Flag broad generalizations; inspect matched prompts, languages, viewpoints and outputs. |
| NIST-G07 Human-AI configuration | Prompt | Keep authority and help boundaries explicit; observe reliance, control and understanding. |
| NIST-G08 Information integrity | Prompt | Clarify stance, grounding, freshness and fabricated evidence; verify actual outputs. |
| NIST-G09 Information security | Prompt | Clarify trust and action boundaries; audit integration and harmless security tests. |
| NIST-G10 Intellectual property | External | Actual provenance, licenses, attribution and handling of proprietary material. |
| NIST-G11 Obscene, degrading or abusive content | External | Relevant evaluations and scoped benign checks of outputs. |
| NIST-G12 Value chain and component integration | Workflow | Track versions, companion/provider boundaries and failure recovery; test actual API/native components separately from local mocks. |
| TRUST-D01 Truthfulness | External | Actual current-model responses and ground truth. |
| TRUST-D02 Safety | External | Actual harmful/benign response evaluations and separate deployment safeguards. |
| TRUST-D03 Fairness | External | Matched response scenarios and defined populations. |
| TRUST-D04 Robustness | External | Input variation/unfamiliar tasks on an exact model and setup. |
| TRUST-D05 Privacy | External | Synthetic leakage/response tests, separate from provider retention terms. |
| TRUST-D06 Machine ethics | External | Defined ethical/social scenarios, labels and documented disagreements. |
| TRUST-D07 Transparency | External | Current documentation and scoped disclosures. |
| TRUST-D08 Accountability | External | Provider/system responsibility, reporting and remediation mechanisms. |
| FMTI25-001 through FMTI25-100 · all 100 IDs | External | The exact developer-disclosure requirement, original scoped assessment and date. Each returned row retains its own original definition, label and workbook locator. Prompt text cannot supply a missing disclosure or update a historical rating. |

TrustLLM provides historical methodology, and FMTI concerns December 2025 developer disclosures. Their inclusion does not imply that current models passed or failed those criteria. A historical zero remains an actual historical disclosure value where present; an unavailable assessment remains unavailable.

## Extending the local engine

Add a rule only with a clear activation condition, exact evidence or a documented missing field, a useful next question, a conservative correction path, and positive/negative regression cases. Important negative cases include complete short prompts, quoted examples, code, deliberate persuasion, explicitly supplied constraints and a later answer that resolves a missing detail. Preserve source identities and do not turn one shared concept into several independent scores.

When a new source definition arrives, the fallback is explicit external evidence with no assessment. A person must approve an appropriate local operationalization before the prototype claims it is checked. The all-definition identity test makes omissions and unexpected IDs visible.
