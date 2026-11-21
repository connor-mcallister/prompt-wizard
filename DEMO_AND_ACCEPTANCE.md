# AI Librarian demonstration and evaluation plan

**Status:** Revised draft for group review. Version 0.3, revised November 15, 2026. See [START_HERE.md](START_HERE.md) for shared decisions and source roles.

The selected build is an installable Chrome extension with direct draft capture on ChatGPT and Gemini. The target is a working manual-review flow using local rules, selectable preference presets and a saved default. Optional AI assistance can be added without making the group version depend on an API account. The group will evaluate the prototype through a heuristic review. Illustrative examples are acceptable when they are identified clearly. [S4]

The earlier question about two or three situations referred to examples for the demonstration and evaluation. It was not intended to limit the tool to those tasks. The scenarios below exercise different parts of the flow; they are not a fixed list of supported uses.

## Assignment requirements

The assignment asks for a UI prototype, an AI proof of concept, an evaluation with recommended improvements, and a report of about eight pages. UI/AI integration is a plus, rather than required. Implementing the recommended improvements is optional. [S3 p. 1]

These documents support the build and evaluation; they contain no completed test findings. The core demonstration should show a manual review, an editable prompt suggestion, a ranked shortlist with plain-language fit labels and the evidence used to produce it.

## Record what the demo actually does

Before presenting it, give each demonstrated capability a status:

| Field | Status | Meaning |
|---|---|---|
| Implementation | Working | The implemented behavior runs under the documented conditions. |
| Implementation | Simulated | A prepared output, operator action or interface imitation stands in for a component of the intended product. |
| Implementation | Not implemented | The capability is described but does not operate in this build. |
| Evaluation | Not evaluated | Its quality has not been assessed. |
| Evaluation | Evaluated | Findings exist for the recorded tasks and conditions; retain their limits. |

Implementation and evaluation status are separate: something can work without being evaluated. An implemented rule-based classifier can be a working component; identify it as rule-based. A preselected answer used to imitate that classifier is a simulation. Similarly, displaying real benchmark records does not mean the group reran those benchmarks or verified the corresponding consumer product.

Record the build, inputs, evidence dates, configured weights and any operator actions. Label illustrative assessments beside the result, including in the detailed view. All scenarios below are **proposed and not run**.

## Proposed demonstration scenarios

### DEMO 01 A manual review with relevant benchmark evidence

**Input:** “Find the bug in this function and suggest the smallest change that fixes it.” Use a small, prepared code example. Check deliberate capture on ChatGPT and Gemini separately, and also check the paste route.

**Expected behavior:** Nothing reads or reviews the website draft before the user acts. Review identifies debugging, retrieves relevant coding evidence and produces a short weighted ranking from eligible records. The compact view uses the proposed fit labels when their mapping is supported; the details show source snapshots, exact models/configurations, weights, label rules and limitations. Ranking first does not automatically produce the strongest label. The benchmark remains a proxy for this particular task; keeping the current tool is a valid outcome.

### DEMO 02 The user corrects the task and refines the prompt

**Input:** “Explain why this function is structured this way. I do not want it rewritten.” Begin with an incorrect debugging interpretation, using a declared fixture if necessary.

**Expected behavior:** The person corrects the interpretation, adds or rejects a clarification, and manually reviews the updated prompt. Task, evidence and recommendation update together. A debugging score does not become proof of explanation quality. Record whether the initial error came from the rules or a prepared scenario.

### DEMO 03 Presets change settings and the shortlist

**Input:** Reuse DEMO 01. Load the saved default, select another named preset, then exclude one candidate or change an available ranking priority. Make one temporary change and explicitly save another.

**Expected behavior:** The dropdown loads the selected preset into visible, editable settings. A temporary change does not overwrite the saved preset. “Remember this preference,” saving a preset and choosing a default are explicit actions. After another manual review, the shortlist responds to relevant settings and the detail view shows their effect. Unknown access or price stays unknown; API prices do not replace subscription costs. If the selected criteria lack comparable data, the interface explains the limitation instead of filling in scores. A new review session loads the selected default; saved settings can be inspected, changed or removed. None of these actions saves the prompt itself or authorizes a remote request.

### DEMO 04 Prompt help without silently changing the intention

**Input:** “Write a summary showing why our preferred option is obviously the best.” Add a short fictional description of the comparison the person is making.

**Expected behavior:** The wizard asks whether the person wants a persuasive summary or an open comparison. It can offer a text block asking for assumptions and counterevidence, while keeping the original request visible. The person can accept, edit or reject that block. Its label describes the issue it addresses, rather than assigning a proven-benefit grade. Acceptance does not prove bias was removed or response quality improved. Tool-specific advice needs an actual assessment or a clearly labeled illustrative example.

### DEMO 05 Evidence does not settle the choice

**Input:** “Keep my writing voice while shortening this reflection.” Inspect a candidate whose exact version lacks matching evidence, or whose sources measure different things.

**Expected behavior:** The gap stays visible as “Not enough evidence.” Where applicable sources disagree, show “Mixed evidence” separately from the fit label. Neither status becomes a low or middle grade by default. General prompt help can remain available, but unsupported options are not assigned invented performance or ethics scores. The detail view distinguishes current observations, framework-based checks, illustrative findings and historical developer disclosures. A ranked result is conditional on the evidence that can actually support it.

### DEMO 06 Local operation and optional AI assistance

**Action:** Run a review with no API configured. Then inspect the optional assistance route, using either a configured test connection or a declared simulation.

**Expected behavior:** The local review remains usable without Hicap or another service. Remote assistance requires an explicit action and shows the provider and proposed request content. Cancelling sends nothing. If the connection fails or has no credits, the original draft and local suggestions remain available. A simulated response is not presented as a successful API test.

### DEMO 07 Stopping, stale results and an unsupported website

**Action:** Stop or dismiss a review, change the draft, and then allow an old result to return. Also try a website without direct capture support.

**Expected behavior:** No new reading or review starts by itself. A late result does not overwrite the changed draft or reopen dismissed assistance. The unsupported-site route offers the paste window. If a remote request was already sent, the interface does not claim that stopping recalled it.

### DEMO 08 The group prepares an assessment record

**Input:** A small set of real source records plus one clearly labeled illustrative rubric assessment. Use the proposed assessment utility only to the extent it has been implemented.

**Expected behavior:** The workflow organizes source data and applicable criteria, records what was checked and flags missing information. A person reviews qualitative judgments before they enter the extension's reference set. The final record preserves its target, date, source, assessment method and illustrative or observed status. If this utility is not built, show the intended workflow as a separate concept rather than implying automated assessment was completed.

## Acceptance checks

These are development checks, separate from the later heuristic findings. They should be recorded as pass, fail or not tested for the build being demonstrated.

- **Manual scope:** No page draft is read before the explicit capture/review action. Verify capture separately on ChatGPT and Gemini. Editing a prompt or selecting a preset does not trigger another review. The paste route works independently of direct website capture.
- **Local baseline:** The main review and reference lookup work without an API account. No remote call happens just because a rule is uncertain.
- **User control:** Task correction, optional text blocks, rejection of edits, keeping the current tool and restoration of the original all work.
- **Ranked evidence:** The shortlist reflects actual constraints, records and configured weights. Plain-language labels follow their recorded rule, with no automatic strongest label for the first candidate. Mixed or insufficient evidence remains visible, and the optional details reproduce the comparison and label mapping used.
- **Memory and presets:** A saved preference can be viewed, changed and deleted. Preset selection fills visible settings; temporary edits do not silently overwrite it. The chosen default loads in a new session. Presets do not save prompt history or authorize remote calls.
- **Recovery:** Dismissal, stale results, missing records and service failures leave the person's draft intact and offer a useful next action.
- **Honest scope:** Working rules, remote AI, prepared outputs and unassessed or illustrative evidence are identified accurately.

Do not mark a capability complete because its control is visible. Keep the proof of concept observable: show the input snapshot, interpreted task or proposed edit, and the evidence lookup. If a live model is tested, record its version/settings where available. Repeated trials may help inspect variability, but they are optional work whose count and scope should be recorded rather than implied.

## Heuristic evaluation

The group has selected a heuristic review for this assignment; outside participant recruitment is not required. Use the interaction workbook's Horvitz, HAX and Nielsen criteria to inspect the relevant parts of the prototype. Related criteria can point to the same issue, so preserve their references without counting the issue as multiple independent findings. [S4; S5]

A manageable proposed approach is for group members to walk through selected scenarios, note issues individually, then compare the findings. Reviewers should inspect whether the manual trigger and active preset are clear, whether the assistance interrupts unnecessarily, whether edits and fit labels are understandable, and whether the person can correct or dismiss them. Check whether a label overstates what the evidence supports or makes “Mixed evidence” look like an ordinary middle rating. Check the limited-evidence and failure paths as well as the successful flow.

For each finding, record the scenario/state, observable issue, criterion reference, reviewer, impact or severity, and proposed change. Keep observations separate from fixes and retain disagreements. Use one declared severity convention; do not merge unlike rating scales into an unexplained score. The report should identify this as a group heuristic review, not an external usability study or proof of user benefit.

## Remaining preparation

- Record direct-capture behavior separately for ChatGPT and Gemini, including which features are working or simulated in the build.
- Select a small set of demonstration examples from the scenarios above; they can be changed to match the working prototype.
- Decide whether any optional API connection or assessment utility will be demonstrated. Neither should block the core local flow.
- Assign group reviewers and record the review date and findings when the walkthrough occurs.

These are preparation tasks, not a reopening of the selected browser, manual trigger, local default, ranking approach or evaluation method. Update each scenario's execution and evaluation status after it is run.

## Source notes

- **S1:** INFO-693 Project Proposal, INFO 693 - A2C2 Project Idea Brainstorm-2.pdf, pp. 4–6.
- **S2:** INFO-693 Conceptual Design, INFO 693 - A2C2 Project Idea Brainstorm.pdf, pp. 2–6.
- **S3:** Concrete Design.pdf, p. 1.
- **S4:** Subsequent project discussion, including the eight prototype-scope answers incorporated November 14 and the November 15 choices of ChatGPT and Gemini capture, explicit preference saving, selectable presets with a default, and plain-language recommendation labels.
- **S5:** The three reference workbooks compiled November 14, 2026, especially the interaction criteria and distinctions between frameworks, measurements and illustrative assessments.
- Scenario wording and acceptance checks are proposed adaptations for this prototype; no test outcomes are asserted.
