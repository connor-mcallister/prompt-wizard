# What works without an AI service

The current prototype does not need an API account or paid AI service. The project's working specifications deliberately choose local rules and bundled reference data for the main flow. A clearer explanation screen also does not require AI: it can describe the actual checks, source records and calculations in ordinary language.

The extension already has a structured copy of the supplied references. It does not reread every PDF, workbook or specification each time someone reviews a prompt. The development importer prepares the reference records; the review code applies the checks and comparison rules the project has implemented. Adding a document alone does not automatically add new reasoning abilities or new assessment evidence.

## What the documents support locally

| Part of the review | How it works | What the explanation should tell someone |
| --- | --- | --- |
| Understand a supported task | Local text rules propose a task; the person can correct it. | “We read this as a debugging request. You can change that interpretation.” |
| Flag an instruction conflict | Rules look for supported patterns, such as asking for a fix while also asking for no fix. | Show both pieces of wording, explain the conflict and offer a focused next step. |
| Connect a finding to a rubric | The finding links to the relevant imported criterion, its meaning and its source location. | Explain what the criterion asks the Librarian to do. A rubric reference is not an official grade for the prompt or model. |
| Compare model options | The chosen task category retrieves matching published results for exact model configurations. The recorded formula orders eligible options. | Name the comparison, the source date, any active exclusions and the limits of that comparison. |
| Build a revised prompt | Local templates combine the supplied task, context, selected additions and explicit choices into an editable proposal. | Say what was added or replaced, preserve the original, and let the person use or reject the proposal. |
| Explain missing evidence | The data records distinguish unavailable information from a genuine score of zero. | “We do not have matching evidence for this task,” rather than assigning a low rating. |

These explanations can be produced from the decision record directly. They do not need a language model to invent a reason after the comparison has happened.

## Task-specific local refinement in v0.8

Version 0.8 considers 47 scoped checks: the 21 general checks across clarity, conflicting directions, evidence and relevant risk boundaries, plus ten technical and 16 everyday depth dimensions. Thirteen profiles connect the questions to the expressed task. Debugging can ask for expected versus observed behavior and a reproducing case; research can ask for a bounded question and suitable sources; planning can ask about resources and a first milestone. Writing, summaries, comparisons, ideas, translation, learning, coding, data, design and automation have their own dimensions.

Task-dependent checks wait for an intended task rather than inventing one. A project description supplies background; a meaningful task/goal answer can supply a requested action or deliverable. Nested topics, quoted/code material and labeled source instructions do not automatically activate a different task. Answers are checked for actual relevant content; an uncertainty reply or placeholder is not a completed clarification. Illustrative answer placeholders are never supplied facts. A specialized question can replace an overlapping generic one while retaining its source links, and at most three primary cards appear before additional points.

All new depth findings are advisory. Existing missing-task, unresolved-conflict and stale-proposal restrictions keep their recovery behavior, and copying the current draft remains possible. Unrecognized but potentially concrete phrasing is a limitation of the rules rather than proof of absent intent. Complete short requests and later answers have positive and negative regression cases.

**Extra refinements · optional** offers up to eight relevant, editable instruction blocks. The person chooses whether to include one; it is not inserted automatically or treated as a fact. Selected edits survive Build and Undo even if a later catalog no longer offers them. A different source starts fresh. Task-specific guidance can also identify what to check in an actual answer, without claiming that any model has met those checks.

Every supplied criterion has a [coverage policy](LOCAL_CRITERIA_COVERAGE.md): 22 primarily support prompt checks, 32 correspond to wizard controls, and 113 need other evidence. The full set contains 167 definitions, not 167 independent detectors. Current model response quality, provider disclosures, specialist risks and observed usability cannot be established by a draft-text rule. No-cue results therefore do not become passes, scores or current model ratings. The underlying source snapshot, measured values and ranking calculation are unchanged. See [the v0.8 revision notes](REVISION_0.8.0.md) for examples and manual retest tasks.

## What the sources establish

The performance workbook supplies measured results and their recorded configurations/dates. The first real numerical comparison uses one relevant LiveBench category with weight 1. Its score is a benchmark result used as a broad task comparison, not a prediction that a particular reply will succeed. Ranking first does not automatically produce the strongest fit label.

The interaction workbook supplies Horvitz, HAX and Nielsen criteria and proposed checks. The responsible-AI workbook supplies NIST criteria, historical TrustLLM methods and historical developer-disclosure assessments from FMTI. These have different purposes. They do not supply current model safety grades, current interface ratings, or nine interchangeable scores.

For example, “support correction” can guide the Librarian to show an uncertain interpretation and let the person change it. That criterion alone cannot establish that a particular model handles corrections well. Likewise, a coding benchmark does not establish that a model respects hints-only requests or improves learning. Those claims need relevant observed evidence.

The plain-language explanation should preserve these distinctions while keeping the source title, date, criterion meaning and relevant record available to inspect. Technical field names and raw data formatting are not needed to understand the normal flow.

## Where local rules remain limited

The current rules cover a useful subset of cases. They can miss unfamiliar phrasing, implied intent, sarcasm, complicated negation or instructions spread across several paragraphs. They can also flag a conflict that the person intended. Code and quoted examples are excluded from instruction matching, but this is still a limited text check rather than complete understanding.

Prompt composition is also bounded. It organizes supplied content and makes narrow supported wording changes. It does not know unstated project requirements, judge every rubric criterion automatically, or produce an unrestricted creative rewrite. Unknown custom conflicts remain available for the person to correct instead of being silently removed.

The document-based implementation can improve without adding an API: add a clearly scoped check, link it to the relevant criterion, test cases where it should and should not trigger, and have a group member review the interpretation. More coverage needs that deliberate implementation and review work; the presence of more documents is not itself proof of broader capability.

## When optional AI could help

An optional service could help interpret a difficult request, suggest a focused clarification or offer more natural wording. That would be a separate enhancement. The local evidence lookup, filters, numerical comparison and source account should remain inspectable and independent of the service's suggestions.

Before any remote review, the person should see the named recipient and the exact text/context to be sent, then deliberately choose that action. A failed or cancelled call should leave the local review and original usable. Hicap's protocol and authentication have not been supplied, so this build leaves an integration boundary rather than assuming an endpoint or using personal credits.

No AI service is currently configured. The main flow must continue to work in that state.

## Plain-language acceptance walkthrough for the 0.4 polish pass

The later [v0.4 heuristic inspection](HEURISTIC_REVIEW_V0.4.md) led to repairs in [v0.5](REVISION_0.5.0.md). The tasks below remain proposed human checks; the inspection does not replace them.

Status: proposed manual checks, not completed evaluation findings. Use fictional prompts. Ask a group member who has not read the code to try the flow and explain what they understand in their own words.

| Situation | What the reviewer should be able to understand or do |
| --- | --- |
| Ordinary debugging request | Explain what task the wizard inferred and how to correct it. Find the source and date behind one recommended option. |
| The reported schoolwork/no-fix conflict | Identify the two competing instructions from the displayed excerpts. Choose diagnosis-only or hints-only deliberately, then explain what the proposed revision changed. The Librarian should not disclose the code's actual fix. |
| Rubric explanation | Open the reason for a finding and explain the criterion in ordinary language, without reading JSON or understanding a record identifier. Distinguish a project check from a measured result. |
| Recommendation explanation | Explain why an option is included, what result supports its band, and what that result does not establish. Notice tied options and unknown access/cost. |
| Unsupported writing task | Understand that missing task evidence is not a low score. Continue with available prompt help or keep the existing model. |
| Revised-prompt explanation | Identify the supplied context and selected additions that entered the proposal. Compare any replaced wording with the original, reject an unwanted change and use Undo/Restore. |
| No provider configured | Complete a local review and revision. Understand that no service received the prompt and that AI assistance is optional. |
| Reset and a new session | Clear prompt/review content while retaining only deliberately saved preferences. Recognize the active preset and any temporary changes. |

Record observed confusion, the affected screen/state, the relevant heuristic, impact, proposed improvement and reviewer disagreements. Automated checks establish software behavior under their test conditions. The group's heuristic review is still needed to assess whether people understand the explanations. Improved prompts, learning outcomes and lower cognitive load are not established by passing code tests or by adding an AI service.

This method follows the supplied [prototype brief](../START_HERE.md), [interaction specification](../INTERACTION_SPEC.md), [recommendation logic](../RECOMMENDATION_LOGIC.md), [data specification](../DATA_SPEC.md) and [demo/evaluation plan](../DEMO_AND_ACCEPTANCE.md). The files in `extension/core/` implement the local task rules, prompt analysis, prompt composition, comparison and optional-provider boundary described here.
