# Recommendation and prompt-review logic · v0.16.5

**Current implementation description · Updated November 30, 2026**

The wizard has two related functions: help refine a request and optionally compare published model evidence. Local review does not call a model or a provider. A person can use the prompt guidance while keeping their current tool; a model shortlist is not required to finish a prompt. See [interaction behavior](INTERACTION_SPEC.md) and [data scope](DATA_SPEC.md).

## Local review and composition

1. **Accept deliberate inputs.** Review uses the current draft and the context, answers and instruction blocks explicitly included for it. Capture is a separate one-shot import from ChatGPT or Gemini. Opening the wizard, typing, choosing guidance depth or opening a menu does not start Review.
2. **Scope the request.** The existing prose boundary separates active task directions from source material, quotations and code. Task interpretation uses that boundary, with a manual correction available. A quoted activity card mentioning debugging must not replace an actual summary request. The rules remain English heuristics that can miss or misinterpret wording.
3. **Flag actionable cues.** Forty-seven local checks across thirteen task profiles cover task clarity, missing material/context, requested outcome, audience, scope, format/length, consistency, learning boundaries, assumptions, evidence and other relevant risks. A finding gives its reason, useful next step and criterion links. No cue found is not proof of completeness, accuracy, safety or model compliance.
4. **Ask without inventing.** Missing intent requires a task answer; general background alone does not supply it. Clear, concise requests can proceed without completing optional advice. Answers stay in the existing editor. Add-details selections and optional instruction blocks enter the next proposal only when selected and nonblank.
5. **Compose a proposal.** Build combines supplied information into an editable prompt, retaining source material and help limits. Review and Build share the anchored prompt-deliverable rule; a screen description mentioning a draft in a prompt tool does not become a request to write a prompt. Recognized conflict corrections require the person's explicit choice. Unknown custom conflicts may need manual editing.
6. **Validate the current preview.** Use, Copy and browser handoff require a current, usable candidate. Recognized unresolved conflicts or missing task information can block use. The person can edit the preview directly; changed previews are protected before a rebuild. A proposal never replaces the draft until Use is chosen.

The explanation describes the initial local Build, recorded inputs and changes separately from current preview validation. Later manual edits or optional AI wording can replace that initial text; it must not claim all later changes were typed by the user or that the current preview never involved AI.

## Optional model comparison

The implemented ranking is deliberately narrower than the original broad multi-source concept. It uses one mapped LiveBench category from the fixed October 25, 2026 snapshot, on its native 0–100 scale with weight 1. The arithmetic is `sum(weight × normalized_value) / sum(weight)`; identity normalization and a single active metric make the score equal to that exact category value.

Every scored candidate requires the same active metric, source snapshot and exact model configuration. Published zero values remain zero. Missing, ambiguous, duplicate, invalid, simulated or configuration-mismatched evidence is not imputed and does not become a low score. Tasks without a supported metric can still receive prompt guidance while remaining unranked.

Exact variants are ranked before family grouping. Each family displays its best whole exact variant for that metric; values from different variants are not combined. Equal scores receive tied competition ranks. The top three families are shown with ties retained at the cutoff, so a tied shortlist can contain more than three families. Keeping the current model remains valid; a website name alone does not establish its exact served version.

Exclusions and verified-access requirements act as filters. Unknown access, price and speed stay unknown. Choosing an unsupported priority does not fabricate a cost/speed calculation. Arena records remain separate, not a numeric blend or automatic declaration of disagreement. Artificial Analysis has no collected model values. Interaction criteria and responsible-AI sources do not enter this performance score.

### Provisional fit bands

The implemented policy is `livebench-absolute-bands`, version `1.0`, marked `provisional_unvalidated`:

| Native category value | Display band |
| --- | --- |
| 85–100 | Very strong fit |
| 70 to below 85 | Strong fit |
| 50 to below 70 | Moderate fit |
| 0 to below 50 | Limited fit |

These are project-defined benchmark-proxy bands, not probabilities of success, tutoring-quality ratings or validated personal-fit measures. Ranking first does not automatically produce Very strong fit. Insufficient evidence is a separate status, not a lower band. The profile, calculation, exact source records, dates, configuration, filters, missing evidence and policy remain inspectable in Optional tools.

## Freshness and preferences

Review captures the inputs and effective settings used for the comparison. Changing the draft, included answers, selected instructions, help level, task correction or relevant preferences marks that earlier comparison out of date. Build rechecks prompt inputs but does not silently rerank models. Review is the explicit way to refresh the comparison.

Balanced review, Writing help and Coding help are initial preference presets. Visible temporary changes remain separate from saved settings. Save, Save as and Remember this preference have explicit destinations; deleting the default falls back to neutral settings. Presets are not hidden profiles inferred from prompt contents, and selecting one does not authorize a remote request.

## Optional AI assistance

The optional local task classifier and separate writing model propose interpretations or wording after a deliberate request. Files must be downloaded first. Their availability is not proof of correct inference, useful wording or acceptable performance on the person's computer.

Personal API assistance is implemented for OpenAI and Hicap through the native companion. The three stages are **Understand my request**, **Find ways to improve it**, and **Suggest better wording**. One default connection covers them; advanced users can explicitly assign different connection/model choices. No automatic model routing or owner-funded shared gateway is implemented.

Before Send, the request preview binds the destination, model, stage, common review policy and complete included input snapshot. Stale results cannot be applied to changed work. Kept details enter the local composition path; an exact matching required task question retains its local identity and task role, while unrelated answers cannot invent intent. Wording enters the preview only after an explicit choice and remains subject to existing checks. AI feedback does not change benchmark evidence, rankings or grades. See [API setup](docs/API_SETUP.md).

Browser handoff is different: it copies a valid preview and opens one of seven fixed web destinations, with manual paste/send there and no API connection. The optional Site reminder only opens the wizard; neither action supplies a model-quality claim or automatically executes the draft's task.

## Evidence and evaluation boundaries

An issue, a proposed mitigation and a tested benefit are separate records. Criterion links explain the lens behind guidance; overlapping frameworks do not create independent observations. FMTI disclosure findings retain their assessed developer/date scope and are not current model-safety scores. A prompt cannot add missing interface controls or change provider retention practices.

The implemented [assessment utility](data/assessments/README.md) prepares, validates, submits, records human review and exports approved criterion-linked observations. It does not run model trials or automatically judge product quality. Approved qualitative observations remain separate from numerical ranking; illustrative fixtures cannot enter its approved export.

The v0.16.2 heuristic evaluation and v0.16.3 corrections are recorded [separately](docs/HEURISTIC_REVIEW_V0.16.2.md). Current software results belong to [BUILD_STATUS](docs/BUILD_STATUS.md). No user-frequency estimate, measured learning gain, improved prompt outcome or independent model-safety audit is established by those checks. Historical source roles and planning provenance are retained in [START_HERE](START_HERE.md) and the [source register](codex/librarian-reference/SOURCE_REGISTER.md).
