# AI Librarian recommendation and prompt review logic

**Status:** Revised working draft for group review. Version 0.3, revised November 15, 2026. See [START_HERE.md](START_HERE.md) for settled decisions, remaining questions and source roles.

The prototype will review a prompt when the user asks, offer help refining it, and show a small, weighted shortlist with plain-language fit labels. Direct draft capture will initially support ChatGPT and Gemini, with paste input available too. Local rules are the default. Optional AI assistance can help with a harder interpretation or wording decision, but the group version must work without an API account or Hicap. The implementation below is proposed; these documents do not claim it has been built or evaluated. [S4]

## Evidence available to the prototype

The nine source families have different roles. LiveBench and Arena contain published model results; Artificial Analysis numeric results have not been imported. Horvitz, HAX and Nielsen supply criteria and proposed checks without current-product ratings. NIST supplies a risk framework, TrustLLM supplies methods and historical context, and FMTI supplies December 2025 developer-disclosure ratings. [S5]

Three-source triangulation remains an aim. A particular recommendation may have relevant results from fewer sources. Show that coverage. Framework agreement does not create additional observations, and the three Arena views reuse observations from one publisher. Keep a source's methods, actual findings and the project's interpretation separate.

## Proposed review process

1. **Accept an explicit review request.** Use the prompt pasted into the wizard, or the draft deliberately captured from ChatGPT or Gemini. Record the product and available model label. Do not monitor typing or read the conversation in the background. A known website with an unknown model version remains an unknown version.

2. **Interpret the task locally.** Use a small rule set for task cues, requested output, constraints and possible missing information. Show the interpretation so the user can correct it. Distinguish debugging from explaining code, for example. A rule match is not a numerical confidence estimate. When ambiguity changes the recommendation, ask a focused question rather than guessing through a longer interview.

3. **Offer optional AI help when useful.** A user can request deeper review if the local rules are insufficient. Before sending anything, identify the configured service and the prompt/context it would receive. The proposed default is an explicit action for each remote review. An AI response may suggest a task label, question or wording change; the evidence lookup and score calculation still use the recorded data and rules. A missing provider or failed call leaves the local review usable. Hicap is an optional personal integration, with its connection details still unknown.

4. **Apply constraints and retrieve evidence.** Load the selected preference preset and any visible changes made for this review. Respect the user's included/excluded tools and any verified access requirements. Unknown availability or cost cannot be described as satisfying a requirement. API prices cannot stand in for subscription prices. Match the task to relevant metrics and preserve source, date, exact model and settings. A category match is a proposed proxy for the user's task, not proof of suitability for every request in that category.

5. **Refine the prompt or compare tools.** These are related options, not mandatory steps in a fixed order. The user can improve a prompt for the current tool, inspect alternatives, or do both. A corrected task or changed draft triggers a new review when requested; earlier results belong to the earlier input.

6. **Leave the decision with the user.** Show a short ranked list with a plain-language fit label, a brief reason and a meaningful difference for each option. Keep numerical scores and weights in the optional details. Include keeping the current tool where appropriate. The user can accept, edit or reject prompt suggestions. Opening a tool, copying a prompt and submitting it remain separate actions.

## Proposed weighted ranking

The user selected a weighted shortlist, with an abstracted presentation using words rather than letter grades or prominent numerical ratings. The scoring method and label conversion still need group review. They should be simple enough to inspect and explicit about what the data can support. [S4, D07]

**Choose the comparison basis first.** A versioned ranking profile names the task, exact model/configuration cohort, required metrics, normalization method and weights. All scored candidates need values for the same active metrics. An option missing required evidence can remain visible as an unranked, limited-evidence option; missing coverage is not poor performance. Do not calculate each candidate from whichever sources happen to cover it.

**Use a recorded calculation.** For candidate `m`, calculate `score(m) = sum(weight[i] * normalized_value[m,i]) / sum(weight[i])` over the profile's fixed active metrics. Weights are nonnegative and their total must be positive. Native values remain available beside derived values. A conversion to a common numerical range does not establish that two metrics measure the same thing.

For the first real profile, use the relevant LiveBench task category on its published 0–100 scale, with weight 1. This gives a working ranked result while the other evidence remains incomplete. If the group approves a mixed-task profile, its category weights should be explicit and editable in configuration. Do not reuse LiveBench's overall leaderboard weights as if they represented the user's particular task.

Before adding a differently scaled source such as Arena to a numerical blend, define and review the shared task mapping, compatible cohort and conversion. One possible conversion is within-source rank percentile over a fixed comparison cohort, using average ranks for ties. That would measure relative position, not the size of a performance advantage. It is a proposed extension, not an approved default or a calibrated prediction.

**Keep the current limits visible.** Relevant, compatible Arena findings can corroborate or conflict with the primary result. Unmatched versions or effort settings stay separate. Artificial Analysis contributes no numerical weight until values are collected. Horvitz, HAX, Nielsen and the responsible-AI references do not currently supply comparable ratings of these products; they must not be assigned invented numbers to fill the remaining slots. [S5]

**Use preferences carefully.** Exclusions act as filters. Cost, speed and other weighted priorities should affect the score only after comparable values and a stated conversion are available. Until then, preserve a preference as a visible condition or question rather than pretending it changed the calculation. Comparable, human-reviewed qualitative observations may later support a separate scoring profile; this is not established by having a rubric alone.

**Present the result modestly.** Rank exact variants first, then group them under familiar family names without mixing different variants' best scores. Name the underlying variant and settings in the detail view. Use tied ranks for equal scores. A numerical lead without uncertainty evidence should not be described as a reliable or meaningful advantage. Rank, prototype score and evidence coverage are different things; none is a probability that the tool will succeed.

### Proposed labels for the shortlist

The proposed fit labels are **Very strong fit**, **Strong fit**, **Moderate fit** and **Limited fit**. They describe suitability for the interpreted task and selected preferences. Their exact wording and thresholds are prototype choices, not validated measures of success or confidence.

Keep **Mixed evidence** and **Not enough evidence** as separate signals. Mixed means applicable findings disagree about a comparable task/model question; it is not a lower rung on the fit scale. Differences between priorities, such as performance and cost, should be described as trade-offs rather than source disagreement. Missing information should not become Limited fit. A candidate can have a fit label from the available comparison and a separate mixed-evidence note, provided the note explains the disagreement.

Implement the conversion as a versioned label policy attached to a ranking profile. Record its input metric, provisional thresholds or decision rules, evidence requirements and review status. A declared prototype policy can be used before formal validation; describe the resulting bands as provisional. Weaker candidates can all receive lower bands, and the first-ranked candidate is not automatically Very strong. Where no conversion rule has been set, a real-data result can say **Best match in this shortlist** or **Also worth considering**; a staged example can demonstrate the proposed bands with an illustrative label. The configuration should make its choices visible rather than inventing cutoffs separately for each result.

### Saved preference presets

The user approved an explicit “Remember this preference” action and a dropdown of named presets that fills in the settings, with one saved default. The proposed behavior is to load that default when starting a new review, show the active preset and settings, and let the person select another. A preset can contain support needs, tool filters and supported ranking priorities. Unsupported priorities remain visible as unmet or unmeasured preferences.

Changes made during a review are temporary until the person chooses Save or Save as. Remembering an individual preference should identify which preset it updates. Switching presets does not submit a prompt or trigger remote review; it updates the visible settings for the next manually requested review. Store the effective preset version and temporary changes in the decision record so its influence can be inspected.

## Prompt refinement and reusable text blocks

The wizard can offer a short question, an editable wording change, or a block the user can add to the prompt. Possible local checks include an unclear intended output, missing context, competing requirements, or a leading premise that treats an unsupported claim as settled. These checks are proposed heuristics, not reliable detection of every bias or ambiguity.

For leading wording, show the concern and offer a more open formulation while preserving the user's underlying task. Do not silently change their position, invent facts or label a reasonable preference as a bias. The user can explain why the original wording was intentional. Support preferences such as “ask before rewriting” can shape this interaction.

Preserve the original and show changes before applying them. A block might ask the selected tool to distinguish given facts from assumptions or to request missing information before completing a task. General suggestions should be labeled general; a tool-specific suggestion needs applicable evidence about that tool. Accepting an edit does not establish that it improved the result. [S1, pp. 2–5; S4]

The fit labels above are currently interpreted as labels for model recommendations. For individual prompt adjustments, the proposed labels identify their purpose, such as **Clarify the task**, **Add missing context** or **Specify the format**. Keep their evidence and test status available. A suggested edit should not receive a proven-benefit grade before its effect has been tested.

## Using interaction and responsible AI findings

Keep three links separate: an observed issue, a proposed mitigation and a tested effect. An observed tendency to add unsupported assumptions could motivate a candidate instruction to identify missing information. Until compared with the original prompt under recorded conditions, its benefit remains a hypothesis.

A framework alone cannot establish that a particular tool has a weakness. Provider-disclosure findings apply to the assessed developer and period; interface findings apply to the observed product. A prompt cannot create a missing undo control or change a provider's retention policy. Such findings may support a caution, a workflow adjustment or choosing a different tool. [S5]

Illustrative cases are acceptable for this prototype. If a simulated finding changes a ranking, mark that entire result as an illustrative demonstration and keep it separate from the evidence-backed ranking. A fictional user prompt can still be evaluated against real benchmark records without making those records fictional.

## Proposed assessment workflow for the group

Keep this as a small development utility alongside the extension. End users should receive the reviewed reference snapshot rather than having to run an assessment themselves.

- Import the workbook records, check their fields and identities, and flag missing or conflicting evidence.
- Generate a worksheet for selected tools, criteria and scenarios. Reuse the criteria's shared concept keys so overlapping frameworks do not multiply the same observation.
- Where practical, run explicitly selected local checks or optional API trials and retain their conditions and outputs. API testing needs a chosen provider, run count and spending limit; it is not a prerequisite for the local prototype.
- Let an AI assist with locating relevant evidence or drafting a rubric interpretation if configured. Keep those drafts unreviewed until a person checks their support and target.
- Have a group member review qualitative findings and any proposed intervention. Export only approved records into the extension's evidence set; keep simulated fixtures in a separate set.

Import validation can be automated. Assessing a real product's interaction quality still requires observing that interface. Reading a framework or scoring an API response does not establish what controls exist on a website.

## What the expanded view should show

Expose the task interpretation and corrections, active constraints, selected preference preset/version and temporary changes, candidate identities, evidence IDs, exclusions, ranking profile, weights and calculation actually used. Include the label-policy version and rule that produced any fit label. Show source dates, configuration mismatches, coverage and missing evidence. Prompt suggestions should identify whether their basis is a general rule, an applicable observation or an illustrative fixture, and whether their effect has been tested.

The visible explanation should summarize this record. It should not add a convincing reason, score or causal claim that the process did not use. [S4]

## Remaining implementation choices

- **D02:** Optional provider connection details and the final remote-review control. Local-only operation is settled.
- **D05:** The initial preset names and setting values. Explicit remembering, selectable presets and a saved default are settled.
- **D06:** Which small set of actual observations or illustrative assessment cases the group will prepare.
- **D07:** Review of the initial ranking profile, any additional weights and the proposed fit-label policy. Weighted shortlist with a plain-language presentation is settled.

## Source notes

- **S1:** Exploratory project proposal, pp. 2–5, supplied as `INFO 693 - A2C2 Project Idea Brainstorm-2.pdf`.
- **S2:** Conceptual design, supplied as `INFO 693 - A2C2 Project Idea Brainstorm.pdf`; later choices in S4 supersede its continuous-review proposal.
- **S4:** Later project discussion: the eight prototype-scope answers incorporated November 14, 2026, and the November 15 choices of ChatGPT/Gemini capture, remembered preference presets with a default, and plain-language recommendation ratings.
- **S5:** The three reference workbooks: Performance Benchmarks, Interaction Quality and Responsible AI; compiled November 14, 2026.
