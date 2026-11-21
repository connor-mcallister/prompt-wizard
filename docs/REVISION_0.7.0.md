# Revision 0.7.0 · Clarify each issue in one place

Version 0.7 brings the issue and its clarification field together. Previously, a person read a finding, scrolled to a separate question, and could see another editor for the same answer. The main flow now shows the flagged point beside the small form that addresses it, followed by one action to build the revised prompt.

The first view emphasizes the most useful points to resolve. Additional points, optional instructions, background fields and research details remain available through closed disclosures. Rubric traceability and all 167 source definitions are retained without making them required reading for the next step.

## Working through a point

1. Read the short issue title and explanation.
2. Add the requested detail in that same card, or skip it deliberately.
3. Build the revised prompt. The wizard checks the current draft and answers again before showing the proposal.
4. Inspect the proposal and choose Use or Copy. Your current draft remains available until you choose Use.

An answer has one editable home in this flow. Answers remain available after a point resolves, and removing or changing one makes the proposal out of date until it is checked again. Undo still restores the draft, answers and proposal together. No prompt is inserted into or submitted to another site.

If the intended task is still missing, Build returns focus to that card's clarification field. It does not present a partial “Task: Help” proposal as the next screen. Once the answer supplies a concrete task, Build can show the editable proposal.

The screenshot's request—“I would like help coming up with a new idea for how to test the prompt wizard”—already expresses an intended action. The local interpretation has been adjusted for this form of brainstorming request while keeping bare “help” and project background alone unresolved. Local wording rules still have a limited scope; unfamiliar phrasing can require review.

## What stays available

The local engine still considers 21 scoped text checks and accounts for all 167 supplied criterion definitions. The numerical comparison policy and supplied benchmark values remain separate from prompt refinement. Detailed matched wording, source definitions, criterion coverage and developer records remain inspectable, with no missing warning treated as a criterion pass or model grade.

The core remains local and requires no AI service. Saved presets, deliberate capture, original wording, Undo, stale-proposal safeguards and the current-draft copy path are retained. Capture still requires a deliberate action.

## Update and verification

Reload the extension in Chrome and open a fresh wizard tab showing **PROTOTYPE 0.7.0**. If Chrome loads an extracted copy, update that folder from `dist/ai-librarian-0.7.0.zip` first.

Current execution totals and package checks belong to [v0.7 validation](../reviews/v0.7/validation.json). Earlier release archives and review records are historical and remain separate.

The final run passed **176 Node tests and 8 Python integrity tests**, plus 44 script syntax checks and exact package/CRC/version checks for 21 extension files. [Executable examples](../reviews/v0.7/examples.json) retain the actual issue-to-editor plans, including the screenshot request. Node rendering tests check that an editor stays in its card and is retained while typing; they do not establish installed focus or layout behavior.

The user's connected Chrome does not allow extension-page inspection. No alternate browser or headless route was used. Local content, planning and structural checks do not establish installed layout, focus, keyboard behavior or first-time-user comprehension.

## Proposed manual retest

Use fictional text and keep detailed evidence closed:

1. Review “help.” Find the issue and its answer field together. Add a concrete task, build the proposal and confirm there is no second editor for that same answer elsewhere.
2. Review the brainstorming request above. Check that it does not ask you to invent an intended task already present in the wording.
3. Review a draft with several distinct missing details. Work through the first points, reveal additional ones, then build the proposal. Check that all answers are retained and easy to locate.
4. Change or remove an answer after generation. Confirm the proposal is marked out of date, recheck, then Undo. Check that unrelated answers remain intact.
5. Review a conflicting help boundary. Change its inline choice and build again. Confirm the choice remains available in the relevant place and is not duplicated.
6. Use the keyboard through a field, Skip, further details, the main action and the proposal. Check that typing retains focus/caret, removed controls have a useful successor and the next action is understandable without opening source data.
