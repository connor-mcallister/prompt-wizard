# AI Librarian interaction specification

**Status:** Revised draft for group review. Version 0.3, revised November 15, 2026. See [START_HERE.md](START_HERE.md) for shared decisions and source roles.

The prototype will be an installable Chrome extension with a manual Review action and direct draft capture on ChatGPT and Gemini. Local rules are the default. The person can ask for additional AI assistance when it is available, but the group version should remain usable without an API account or Hicap. These decisions come from the latest project discussion and supersede the earlier suggestion to monitor a draft while someone types. [S4]

## Established design intent

The Librarian works around a task the person is already trying to do. It identifies what it thinks that task is, offers relevant model information and can suggest changes to the prompt. The person can correct its interpretation, keep their existing tool, reject a change or stop the assistance. A recommendation should remain useful even when the person chooses not to follow it. [S2 pp. 1–5]

The user wants a short ranked list with plain-language fit labels, brief reasons and differences, plus a detailed view for inspecting the evidence. They also want a prompt-refinement loop: clarification, optional changes or add-on text, then another review if needed. Qualitative interaction and responsible-AI findings may influence those suggestions where the available evidence supports them. [S4]

## Proposed main flow

1. **Bring a draft to the wizard.** The person can paste text into the extension. On a supported website, a manual action can copy the current draft into the wizard. Read only that draft when the person asks; do not collect surrounding conversation or continue watching the input field. ChatGPT and Gemini are the selected initial websites; the paste window remains available when direct capture is unavailable. A website may identify the product without identifying its exact model, so allow an unknown value or a user correction.
2. **Start the review.** Show what will be reviewed, the active preference preset and its editable settings, then let the person press Review. Load the saved default for a new review session; a dropdown lets them choose another preset. Changing settings or selecting a preset does not start a review by itself. Use local rules and the bundled reference data first. The interface should make clear whether it is working locally or using an optional service. Availability of an API must not turn a local review into an undisclosed remote request.
3. **Check the task interpretation.** Show a short, editable description. Ask a brief question when a missing detail would materially change the advice. Someone asking how code works should be able to correct a debugging interpretation. They can also skip a question or continue with a limited review.
4. **Offer useful prompt help.** Show possible edits or small blocks of text the person can add, such as an output format or an instruction to distinguish facts from assumptions. Keep the original available. The person chooses which suggestions to use and can edit them before reviewing again. Do not quietly add facts, change the goal or rewrite everything by default.
5. **Show the ranked shortlist.** A proposed compact view is up to three eligible options, the current tool when relevant, a plain-language fit label and a short explanation of the main differences. Keep numerical calculations in the optional details. Show active preferences and any limitation that affects the ranking. Familiar family names can make the view easier to scan; the backing records retain exact models and settings. Keeping the current tool is a valid outcome.
6. **Let the person continue.** A proposed first handoff is to copy the chosen prompt and open a destination link. Copying, opening a page and submitting a prompt are separate actions. The person decides when to send it. Another review should happen only when requested, not because the text changed.

Prompt advice and model choice can be used independently. Someone may want help with their wording while staying in the same tool, or may already be satisfied with their prompt and only want to compare models. These are routes through the same prototype, rather than separate products.

## Proposed recommendation labels

The labels describe how well a recommended tool fits the current task and settings. They are not grades for the company or promises about the next response. A proposed set is **Very strong fit**, **Strong fit**, **Moderate fit** and **Limited fit**. The label mapping must be recorded in the ranking profile; thresholds and wording are not calibrated or finalized. A candidate does not automatically receive “Very strong fit” because it ranks first.

Keep **Mixed evidence** and **Not enough evidence** as separate status signals. Mixed evidence means applicable findings point in different directions; it is not a middle point on the fit scale. Not enough evidence means the available records cannot support the assessment. A result may have a fit label based on one defined comparison and a visible evidence limitation, but the limitation must not disappear behind the label. If there is no supported basis for a fit label, show the evidence status and a short explanation instead.

This draft applies the proposed ratings to model recommendations. Individual prompt adjustments should have short descriptions of what they address, such as “clarifies the task” or “adds an output format,” plus their source and test status where relevant. Their usefulness is still something to assess; a strong-sounding grade would not demonstrate that the edit helps.

## Prompt refinement and user phrasing

The loop should help make the request more specific without becoming an interview. Useful questions concern details that change the task: what the result is for, what should stay unchanged, or what form the answer should take. Stop when there is enough information for a useful suggestion, and let the person continue despite remaining ambiguity.

The user also wants help with bias introduced by phrasing. A proposed behavior is to flag a leading question or unsupported assumption and offer a more open version. Show what changed and let the person decide whether it fits their intention. Do not label a preference or writing style as bias, silently reverse their position, or claim that a wording change removes all bias from the model's response.

Tool-specific text blocks need a basis in the reference records or a clearly labeled illustrative example. Separate the observed issue, the suggested adjustment and any evidence that the adjustment helped. A prompt cannot supply missing interface controls or change a provider's data-retention practices. [S4; S5]

## Optional AI assistance

For harder cases, a proposed control is “Use AI for this review.” Before sending anything, show which service will receive the request and what text or context will be included. Allow the person to cancel or continue locally. The exact provider and connection details can be configured later; Hicap is an optional personal integration, not a dependency of the group build. [S4]

AI output remains a suggestion. It can help interpret a request or propose wording, but the displayed evidence and ranking should still come from the recorded sources and comparison rules. Failure or unavailable credits should leave the local review and original prompt usable.

## Proposed interface states

These are proposed behaviors; visual designs and button labels remain open.

| State | What the person should understand or be able to do |
|---|---|
| Ready | No review is running. Inspect or change the active preset, paste a prompt or deliberately capture a ChatGPT or Gemini draft. |
| Reviewing locally | The selected snapshot is being checked with local rules; the original remains available. |
| Clarification needed | Correct an interpretation, answer a short question or skip it. |
| Optional AI assistance | Inspect what would be sent and choose whether to send it. |
| Suggestions available | Review edits or text blocks, compare the ranked options and their fit labels, or keep the current approach. |
| Limited evidence | See what is missing; unsupported options are not assigned invented scores. |
| Stopped or dismissed | No new reading or review starts until the person asks again. |
| Error or unsupported website | Keep the draft and offer a practical recovery, including the paste window. |

## Detailed evidence view

Show the actual information used: interpreted task, user corrections, active constraints, candidate records, source dates, configuration matches, weights and applied comparison rules. If a model was excluded, show the relevant filter. If a score was transformed, show the transformation. Keep evidence coverage and missing information visible. This is a record of how the result was produced, rather than an AI-written justification added afterward. [S4; S5]

Keep performance evidence, interaction observations and responsible-AI findings distinguishable. A framework describes what we want to inspect; it does not itself establish that a particular tool has a weakness. A high-level rating should summarize only the evidence actually used. The methods and missing-data rules belong in [RECOMMENDATION_LOGIC.md](RECOMMENDATION_LOGIC.md).

## Reading, memory and interruption

**Selected scope:** Manual review, local preferences and session-only prompt/review content by default. There is no continuous prompt capture, keystroke monitoring or automatic review when typing pauses. The user can supply additional context deliberately if that feature is added. [S4]

The user has selected an explicit “Remember this preference” control and a library of preference presets. A dropdown should load a named preset into visible, editable settings, with one saved default for new review sessions. Small support preferences might include “offer output-format suggestions” or “show suggestions before rewriting.” The initial preset names and settings remain proposed. [S4]

A proposed save flow distinguishes temporary changes from “Save changes” and “Save as new preset.” Switching presets should not silently overwrite the saved version or discard unsaved edits; give the person a clear way to keep or discard those changes. Let them choose the default, inspect the settings, and edit or remove saved preferences. Keep the active preset visible, and mark existing results for another manual review if a relevant setting changes.

Presets contain settings, not full prompts or hidden profiles inferred from drafts. Selecting one does not authorize remote review, enable background capture or change the session-only prompt policy. See [DATA_SPEC.md](DATA_SPEC.md) for the proposed records and retention rules.

For this prototype, the extension's ordinary availability is enough of a reminder. Additional reminders can remain a later option; they should not depend on reading unsubmitted text, repeatedly interrupt someone or revive assistance they dismissed. This follows the project's intended application of the Horvitz and HAX criteria. [S4; S5]

Stopping a review prevents further processing requests. If a remote request has already been sent, the interface must not claim that stopping recalled or deleted it. Late results should not overwrite a changed draft or reopen a dismissed panel. A copied result should always come from the version the person actually selected.

## Implementation details

- **D01:** ChatGPT and Gemini are selected. Verify direct capture separately on each site and retain the paste fallback.
- **D02:** The optional API connection can be chosen when that route is implemented. Local operation does not depend on it.
- **D05:** Explicit saving, selectable presets and a saved default are selected. Initial preset names, settings and save controls are proposed implementation details.
- **D07:** Plain-language recommendation labels are selected as the presentation direction. The exact vocabulary and mapping to the recorded comparison remain proposed.

Panel layout, exact button labels and copy/open handoff behavior remain implementation proposals. The separate group assessment workflow supplies reviewed reference records; it is not something an ordinary user has to run before reviewing a prompt.

## Source notes

- **S1:** INFO-693 Project Proposal, INFO 693 - A2C2 Project Idea Brainstorm-2.pdf, pp. 2–5.
- **S2:** INFO-693 Conceptual Design, INFO 693 - A2C2 Project Idea Brainstorm.pdf, pp. 1–5.
- **S4:** Subsequent project discussion, including the eight prototype-scope answers incorporated November 14 and the November 15 choices of ChatGPT and Gemini capture, explicit preference saving, selectable presets with a default, and plain-language recommendation labels.
- **S5:** The three reference workbooks compiled November 14, 2026; proposed checks remain distinct from collected evidence.
