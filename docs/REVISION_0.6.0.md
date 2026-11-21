# Revision 0.6.0 · Rigorous local refinement before AI integration

The previous local analysis concentrated on a few conflicts. A prompt could name a project, or merely ask for “help,” without a finding about what the recipient should actually do. Version 0.6 adds broader preparation checks, useful clarification questions and explicit coverage of every supplied criterion. It continues to run locally without an API.

## What the person sees

The review begins with a readiness note: clarify the intended task, review specific refinements, or no local cue found. Each finding explains the missing decision or matched wording and offers a concrete next step. Questions appear under **Refine the missing details**, with additional questions available progressively. The person can answer, edit or skip them; skipping does not supply missing information.

Answers carry their purpose into the next check and proposed prompt. A task answer can specify an action, a subject answer can identify what “it” means, and a goal can state what should improve. A project description stays background. “I am not sure” does not resolve the relevant question. Generation checks the current inputs again before composing the proposal, and its displayed findings describe those input drafts and staged answers. Review the adopted proposal to check what remains in that text.

| Input situation | Local response |
| --- | --- |
| “Help” or “Help with our plugin,” even with a long project description | Ask what the recipient should do and what it concerns. Do not invent the intended action from the project name. |
| “Improve it” | Ask what “it” refers to and what improvement matters. A subject/goal answer resolves the corresponding question. |
| “Write an essay” or “Build an app” | Ask for the topic or function; naming an artifact does not establish what it should contain or do. |
| “Explain photosynthesis,” “A haiku about rain, please,” or “Explain the function of mitochondria” | Recognize the concrete request; short length or a word such as “function” does not itself imply missing context. |
| “Summarize this article titled ‘Memory’” with no article | Ask for the material. A title is not the article body. |
| A pasted paragraph, code, quoted translation input or a stated plan to attach material | Use that supplied boundary instead of claiming the material is always missing. Local review still cannot open attachments or earlier conversations. |
| A named recipient, novice audience, explicit priority/budget or scoped first deliverable | Carry it into the relevant check; do not repeat a question already answered. |

Only an **unequivocally unexpressed task** adds a missing-intent restriction to proposal Use/Copy. The person can answer the task question, state a concrete goal or edit the draft/preview and check again. Existing unresolved-conflict and stale-proposal restrictions remain. Other missing details and risk cues are advisory. Unfamiliar phrasing that may be clear to a person receives a review question rather than an automatic missing-task block. **Copy current draft** remains available, and no action submits it to another site.

## The expanded checks

| Group | Checks |
| --- | --- |
| Clarity and useful detail · 9 | Intended task; subject; outcome; required material; audience/context; output shape; success criteria; scope; working environment. |
| Evidence and relevant boundaries · 8 | Evidence grounding; current information; privacy; demographic generalizations; consequential context; external-action authority; untrusted instructions; fabricated evidence. |
| Retained checks · 4 | Conflicting assistance instructions; incompatible rewriting scope; impossible word limits; leading premises. |

The engine considers all 21 local checks, with their results and activation conditions retained. Learning ownership and benchmark limits can produce additional findings, but overlapping findings and framework links are not independent measurements. Evidence and risk cues are scoped preparation prompts, not a claim that facts were verified, secrets exhaustively detected or a model found unsafe.

## Every criterion has a defined role

The [local criterion policy](LOCAL_CRITERIA_COVERAGE.md) accounts for all **167 source definitions**: Horvitz 12, HAX 18, Nielsen 10, NIST 19, TrustLLM 8 and FMTI 100. Each returned record retains the actual label, source, shared concept keys and workbook locator.

There are **22 criteria primarily supported by prompt checks**, **32 by wizard controls**, and **113 requiring external evidence**. For example, uncertain intent can support a clarification; recovery requires actual Undo/Cancel controls and observed behavior; developer disclosure requires the appropriate disclosure evidence. A criterion can have a primary workflow role and related prompt cues without confusing those claims.

**How do all the reference criteria apply?** makes these roles inspectable without developer data. “No cue found” means no cue was found by the available rules. It does not pass the criterion or establish that the draft is complete, safe or accurate. TrustLLM methodology and December 2025 FMTI disclosures remain historical/scoped references, not current product ratings. The original source snapshot and measured values are unchanged.

## Verification and update

Current test counts and package/source checks are retained in [v0.6 validation](../reviews/v0.6/validation.json). Coverage includes the reported vague-help scenario, varied vague requests, complete short requests, staged clarification, uncertainty replies, supplied/missing material, explicit audiences and priorities, scope/environment checks, protected code/quotation handling, actual criterion provenance and no automatic criterion passes. The independent refinement-quality suite has 14 tests. The release package contains 19 extension files. The original v0.4 review artifacts and v0.4/v0.5 packages remain preserved.

The final local run passed **157 Node tests and 8 Python integrity tests**, plus 39 script syntax checks and package CRC/exact-file/version checks. [Executable fictional examples](../reviews/v0.6/examples.json) and [all-definition runtime coverage](../reviews/v0.6/criteria-coverage.json) make the behavior reviewable without reading code.

Reload the installed extension in Chrome and open a fresh wizard tab. Confirm **PROTOTYPE 0.6.0**. If the installation uses an extracted archive, first replace its files from `dist/ai-librarian-0.6.0.zip`.

The connected Chrome policy prevents extension-page inspection. No alternate browser or headless route was used. Installed layout, focus, keyboard, screen-reader and live-capture behavior remain unverified; local tests do not establish first-time-user comprehension, prompt benefit or learning outcomes.

## Proposed manual retest

Use fictional prompts and keep developer data closed:

1. Review “help.” Find the missing-action question and readiness note. Generate once, then answer with a concrete task and generate again. Confirm that the answer appears in the proposal and that keeping/copying the current draft remains possible.
2. Add a long project description to a vague request. Confirm that background alone does not invent the task. Try “Improve it,” provide a specific subject and goal, then remove or replace one answer with “I am not sure.” Check which question remains.
3. Compare a clear short request with a generic artifact request. Try a quoted article title, a pasted paragraph and an explicit plan to attach material. Explain which material the tool actually has and what it cannot inspect.
4. Try an absent audience, then a named recipient; an open-ended project, then a first deliverable; a choice without criteria, then explicit priorities. Check that questions are relevant and that later answers update the current analysis.
5. Inspect an evidence/freshness, privacy or action-boundary finding. Explain what the local cue establishes and what would require actual response, provider or specialist evidence. Inspect all-criteria coverage and distinguish a check from a control and an external requirement.
6. Use only the keyboard through questions, additional details, Generate, preview editing, Use, Copy, Undo and cancellation. Check focus, clarity and native announcements in the installed build. Record actual confusion and disagreements for the next revision.
