# Revision 0.8.0 · More specific feedback across more tasks

Version 0.8 expands the local prototype from generic clarity questions into task-specific preparation. It covers everyday work, schoolwork and technical projects while keeping the issue and answer in one card. No AI account or remote service is required.

The engine considers **47 scoped checks**: 21 existing checks, ten technical depth dimensions and 16 everyday depth dimensions. Checks that do not apply remain explicitly unassessed. The 13 profiles are debugging, coding, data analysis, interface design, automation, writing/editing, research, summarization, comparison, brainstorming, planning, translation and learning.

## What deeper feedback means

| Request | More specific refinement |
| --- | --- |
| Debug a function | Compare expected with observed behavior and supply a small reproducing case. A request for hints does not become permission to provide a fix. |
| Write or change code | Define inputs, outputs or side effects; choose representative checks and edge cases. |
| Analyze data | State the question, column meanings/units and how missing or unusual records should be handled. |
| Design an interface | Identify the main user task and flow, plus relevant accessibility or interaction needs. |
| Automate work | Specify selected resources, intended changes and the completion condition; keep approval boundaries explicit. |
| Write or edit prose | State the intended effect on the reader and the limits on rewriting or changing meaning, facts and voice. |
| Research a topic | Narrow the question and choose appropriate source standards, including how gaps or disagreement should be reported. |
| Summarize material | Identify what the summary is for; separate source claims from commentary when combining or evaluating sources. |
| Compare alternatives | Name priorities, exclusions and comparable known facts rather than an unexplained universal “best.” |
| Brainstorm | Choose a useful range and practical constraints, then say how ideas should be shortlisted or tested. |
| Make a plan | Ground the plan in available time/resources and identify the first milestone and dependencies. |
| Translate | Name the target language or variety and any terms, names, numbers or formatting to preserve. |
| Learn something | Start from what is already known or attempted, then choose a small way to check understanding. |

The next check uses the actual answer. For example, stating the resources for a garden launch can resolve the resource question while leaving its first milestone open. A placeholder, “idk,” or a quoted instruction in supplied material does not count as the missing decision. A deliberate request to propose an unknown can be retained instead of inventing a fact.

Specialized questions replace overlapping generic ones where they address the same decision. Their original criterion links remain attached. The main view still shows at most three primary cards, with further points available. Complete short requests such as a haiku, a brief factual explanation or a one-sentence summary do not automatically acquire a long questionnaire.

## Optional extra refinements

**Extra refinements · optional** offers up to eight relevant instruction blocks for the current task. Examples include checking normal and edge cases, tracing claims to sources, preserving meaning and voice, comparing tradeoffs, testing ideas, adding plan checkpoints or preserving translation terms.

Nothing is selected or inserted automatically. Inspect and edit a block, select it, then Build. Its wording is an instruction, not a fact about the task or a measured improvement. Edited selected instructions survive rechecking and Undo even when the refreshed catalog no longer offers them. A different source draft starts fresh.

Optional guidance for checking an actual answer names observable questions, such as whether claims have sources or whether a response respects the chosen hint boundary. These are proposed evaluation tasks, not new model ratings, benchmark values or evidence of improved learning.

## Scope and update

All new depth findings are advisory. Missing task intent, an unresolved help conflict, empty previews and stale source inputs keep their existing recovery behavior. Copying the current draft and keeping one's wording remain available. The reference snapshot, all 167 criterion identities, primary coverage roles (22 prompt / 32 workflow / 113 external evidence) and numerical comparison policy remain unchanged.

Copy any edited preview before reloading, because page sessions clear on reload. Reload the extension and open a fresh tab showing **PROTOTYPE 0.8.0**. If using an extracted installation, first replace its files from `dist/ai-librarian-0.8.0.zip`.

The [release validation](../reviews/v0.8/validation.json) records **238 passing Node tests, eight passing Python integrity tests and 57 passing script syntax checks**. The 26-file ZIP passes CRC, exact-file and version checks; examples exercise all 13 profiles. Local cases cover task-specific activation, later answers, complete short requests, nested prompt topics, quoted/code/source instructions, opt-in additions and preservation of source identities. The connected Chrome still blocks extension pages; no alternative browser or headless route was used. Installed layout, focus, screen-reader behavior, live capture and human comprehension remain to be observed.

## Proposed manual retest

1. Try a debugging, writing/research and everyday planning request. Confirm that each question names a relevant missing decision rather than just asking for more context.
2. Supply one detail, Build, and check that the resolved question stays editable once while a genuinely different follow-up can remain.
3. Compare a complete short request with an open-ended one. Try a prompt-drafting request about research and a summary containing source instructions; check that the main requested task stays distinct from its material or downstream topic.
4. Select and edit an Extra refinement, Build, edit an answer and Build again. Check that the selected wording remains intact, then use Undo and load a different source to verify the intended boundaries.
5. Keep all optional refinements unselected and confirm none enters the proposal. Inspect actual-answer guidance and distinguish it from model-fit evidence.
6. Use the keyboard through primary cards, more points, extra instructions, Build, preview edits, Use/Copy and Undo. Record actual confusion and focus behavior separately from local test results.
