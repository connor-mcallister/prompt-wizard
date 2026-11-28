# AI Librarian data and evidence specification

**Status:** Revised working draft for group review. Version 0.3, revised November 15, 2026. See [START_HERE.md](START_HERE.md) for settled decisions, remaining questions and source roles.

The target is a Chrome extension with local rules, manually requested draft capture from ChatGPT and Gemini, paste input, local preference presets and optional API assistance. Recommendations use plain-language labels over the recorded comparison. The data structure below is proposed for that build. It preserves the meaning of the reference material and keeps demonstration fixtures distinguishable from actual findings. [S4]

## Inputs currently available

| Reference file | Included material | Import interpretation |
| --- | --- | --- |
| `01_Performance_Benchmarks.xlsx` | LiveBench snapshot, Arena records, Artificial Analysis methodology and common comparison guidance | Import published results separately from metric definitions and proposed task mappings. |
| `02_Interaction_Quality.xlsx` | Horvitz, HAX and Nielsen criteria, shared concept keys, proposed checks and evaluation scenarios | Import definitions and assessment templates. No current-product ratings are supplied. |
| `03_Responsible_AI.xlsx` | NIST criteria, TrustLLM methods and historical context, FMTI indicators and published ratings | Preserve the difference between a framework, a model-behavior test and a developer-disclosure assessment. |

LiveBench retains the October 25, 2026 release with 20 model variants and 140 suite scores. Arena contributes 54 records across three views published November 11, 2026. These are separate snapshots. Artificial Analysis model values are not collected. FMTI contains 1,300 binary ratings from the December 2025 assessment; those values do not describe current model performance. [S5]

The earlier `AI_Librarian_LiveBench_Reference.json` contains the same LiveBench snapshot. Importing both files must not double-count results. For the prototype, a bundled, versioned data snapshot is proposed. A scheduled refresh service is outside the settled scope.

## Proposed record groups

**Source snapshot.** Keep source ID, title, URL, release/version, publication and retrieval dates, scope, and any supplied hash or pinned revision. A newer retrieval date does not change an older assessment date.

**Model variant.** Keep a stable internal ID, source-specific label, family, developer, version and relevant settings. Record the serving or API provider separately where known. An API call identifier is separate from a leaderboard identifier. Unverified API identifiers, consumer availability and settings remain unknown. Family labels support navigation; a finding about one variant does not automatically apply to the family.

**Product context.** Record app, platform, relevant account tier, displayed model label and identity status: detected, user-supplied or unknown. Keep this separate from benchmark configuration. A provider's website alone does not identify the exact model being used. Store only context needed for the requested review; no browser-history inventory is required.

**Criterion definition.** Keep source ID, criterion ID, meaning, applicable target, native scale if any, and source locator. Shared concept keys such as `IQ-02` connect overlapping frameworks without counting one observation repeatedly.

**Evidence record.** Keep evidence ID, target level and identity, metric or criterion, native value when present, unit, scale, preferred direction and evidence status. Attach source snapshot, configuration and limitations. An assessment also needs its scenario, date, assessor and supporting artifact reference. Preserve the observation separately from its interpretation. Record whether it is published data, a group observation, an unreviewed automated draft or an illustrative fixture.

**Task mapping.** Connect a task ID to relevant metrics, with a status of proposed proxy or evaluated mapping. Keep its limits: `debugging` mapped to `coding` does not cover every coding-related request. The example tasks selected for a demo do not define the product's full scope.

**Ranking profile.** Keep profile ID/version, task, comparison cohort, eligibility rules, active metric IDs, normalizations, weights, tie handling and missing-data rule. Preserve the fixed reference cohort for any rank-based conversion. Every candidate in one numerical ranking uses the same active metric basis. Keep evidence coverage separate from score. See [RECOMMENDATION_LOGIC.md](RECOMMENDATION_LOGIC.md) for the proposed calculation.

**Label policy.** Keep policy ID/version, applicable ranking profile, provisional band labels, conversion rules and evidence requirements. Record its status, such as proposed, used in the prototype or evaluated. Store the derived fit label separately from the underlying score and from evidence signals such as mixed or insufficient evidence. The current proposed bands are Very strong fit, Strong fit, Moderate fit and Limited fit. Their presence does not establish validated thresholds. A default label for the highest-ranked candidate must not silently imply an absolute Very strong fit.

**Intervention and comparison.** Keep an intervention ID, the issue or evidence it addresses, its type—prompt, interface, workflow or tool choice—and its suggested content. Distinguish general guidance from a tool-specific suggestion. A short purpose label can identify clarification, missing context or output format; it is not a grade for expected benefit. Track the candidate's test status separately. A claimed benefit needs a comparison record with the baseline, changed condition, relevant measures, run count and observed outcome.

**Review session and decision.** Keep a session ID, input revision, original prompt, current editable draft, task interpretation, corrections, effective preference preset ID/version, a snapshot of the settings actually used, temporary setting changes, candidate IDs, evidence IDs, ranking profile, calculations, label-policy version and displayed result. Include whether local rules or optional AI helped with interpretation. These records are session-only by default and support the visible account of how the result was produced.

**Support preference.** Keep preference ID, plain-language description, value, task/general scope, explicit-save status and last update. Examples might include “ask before rewriting,” “help me specify the output format,” or a preferred degree of explanation. These are proposed examples, not established user traits. Make each saved item visible, editable and removable. Do not infer or store sensitive personal characteristics from a prompt.

**Preference preset.** Keep preset ID, name, version, saved settings and last update. Settings may include support preferences, tool filters and supported ranking priorities. A separate `default_preset_id` points to one saved preset. Keep this user-facing preset distinct from the research ranking profile and label policy. The dropdown loads its settings visibly; session overrides remain separate until explicitly saved. Presets contain no prompt history, credentials or permission to send future prompts to a service.

**Provider configuration.** Keep optional service name, connection type, endpoint configuration and available identifiers separately from benchmark records. The selected service's model identifier needs verification before use. Hicap is one possible personal adapter; its protocol and authentication are not specified in this historical data specification. The current [personal API setup](docs/API_SETUP.md) documents OpenAI/Hicap connections through the native companion. The reference package and group extension must remain usable without it. Credentials must not be bundled into shared source files, fixtures, reference exports or review logs.

**Assessment run.** Keep run ID, target type and exact identity, criterion/scenario IDs, date, method, input/setting references, trial count when relevant, output references, limitations, reviewer and review status. Use separate stages such as `draft`, `needs_review` and `approved`. Automation status describes how a record was produced; it does not establish that its conclusion is correct.

## Missing values and evidence status

Use an empty numeric value with an explicit status when a number is unavailable. Suggested statuses are `not_collected`, `not_tested`, `not_assessed`, `not_applicable`, `not_disclosed` and `unknown`. Their meanings should remain distinct in both storage and the interface.

A genuine published zero remains zero. For example, an official FMTI zero means the criterion was not met in that source assessment. It is not a missing-data marker or direct proof of harmful behavior. A developer absent from that assessment is unassessed. [S5]

Prepared demonstration records need a simulation flag and scenario ID. Keep them outside the collection of published or observed results. A fictional prompt may use real benchmark records. If simulated scores or findings change the result, label that result as illustrative rather than merging it into an evidence-backed ranking.

## Proposed import and assessment procedure

1. Read the named workbook tables and source registers, retaining the originals as references.
2. Import actual data rows separately from headings, methods and calculated summaries. Preserve native units and source identifiers.
3. Validate required fields, numeric types, ranges and duplicate keys. Keep unknown values explicit. Preserve the LiveBench weighting discrepancy already documented in the reference workbook rather than silently replacing it.
4. Match model identities conservatively. Record name, version and effort differences; related labels are not automatic joins.
5. Recalculate derived summaries from recorded inputs. Export task mappings and ranking profiles separately from the evidence they interpret.
6. Generate assessment worksheets from the rubrics. Optional test runs can add outputs and proposed findings, with the target, conditions and method recorded. Automated or AI-assisted interpretations remain unreviewed until checked.
7. Have a group member review conclusions before they affect recommendations. A response test cannot establish product-interface controls, and a framework cannot substitute for observing a particular tool.
8. Export the approved evidence snapshot and a separate illustrative fixture set. Retain earlier snapshots and review affected mappings when new evidence is added.

The small assessment utility can run as a development script or local workspace task; its final interface is an implementation choice. It is separate from the browser user's prompt-review session. Import checks verify faithful handling of sources, not the validity of the sources or recommendations.

## Prompt handling, preferences and memory

Manual review and local-first processing are settled. Capture only the prompt the user explicitly submits for review, with any additional context they deliberately supply. No continuous typing capture or automatic conversation-history collection is part of the prototype. [S4, D02/D04]

Persist the user's chosen tool filters, support preferences, named presets and default selection locally in the extension. Keep prompt text, revisions and decision records in memory or session-scoped storage. The proposed reset behavior clears those records when the user chooses Reset or closes the review session; implementation must define and verify what counts as closing a session. Do not write prompt contents into routine logs or background exports. A separately chosen export should make its contents clear.

The user approved “Remember this preference,” a selectable library of presets and a saved default. The proposed first version loads the default for a new review and lets the person select another preset from a dropdown that fills in the controls. Show temporary changes as unsaved; use explicit Save or Save as to update a preset or create another. Remembering a single preference should identify its destination preset. Accepting one prompt edit does not authorize permanent memory.

Provide controls to inspect, rename, change and delete presets or choose a new default. If the default is removed, fall back to neutral base settings until another default is selected. Switching presets changes the visible review settings; it does not silently review a prompt, save its contents or authorize an API call. Prompt-session reset and removal of saved presets are separate actions.

For optional remote review, identify the service and the exact input to be sent before the user chooses that action. Send only the selected prompt and necessary context or preferences. Local session deletion does not establish deletion at an external service. Provider handling must be checked for whichever integration is selected; no remote provider is assumed by this specification.

## Remaining implementation choices

- **D01:** ChatGPT and Gemini are the selected direct-capture sites; site-specific capture details remain implementation work. The paste-based wizard operates independently of site detection.
- **D02:** Optional provider details and credential setup. Local-only operation must not depend on this choice.
- **D05:** Initial preset names/settings and final session-reset behavior. Explicit remembering, a preset dropdown, a saved default and session-only prompt content are settled.
- **D06:** The small assessment sample and supporting artifacts to include. Illustrative cases are allowed and must remain labeled.
- **D07:** Review of ranking profiles, weights, later normalization and the provisional label policy. Plain-language ratings are selected; a missing source is not a zero score or a Limited fit label.

## Source notes

- **S2:** Conceptual design, pp. 2–4, supplied as `INFO 693 - A2C2 Project Idea Brainstorm.pdf`; later choices in S4 supersede its continuous-review proposal.
- **S4:** Later project discussion: the eight prototype-scope answers incorporated November 14, 2026, and the November 15 choices of ChatGPT/Gemini capture, remembered preference presets with a default, and plain-language recommendation ratings.
- **S5:** The three reference workbooks: Performance Benchmarks, Interaction Quality and Responsible AI. Relevant sections include source provenance, field dictionaries, the interaction criterion crosswalk and FMTI raw ratings.
