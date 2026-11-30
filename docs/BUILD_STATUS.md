# Build status · AI Librarian 0.16.5

**Documentation refresh, November 30:** current specifications, setup/team guides, class rehearsal and manual testing instructions now match v0.16.5. The six-step tour and bundled installer text were refreshed without changing functionality or the version. Current downloads were rebuilt and the same **567 JavaScript tests, 8 Python tests and 133 syntax checks passed**. The original v0.16.5 milestone remains preserved; see [documentation verification](../reviews/v0.16.5/documentation-2026-11-30/verification.json).

## Revision 0.16.5

Adds an off-by-default **Site reminder** within Optional tools → Review preferences. Explicit opt-in requests access to the seven canonical chat sites, then displays a compact dismissible Librarian launcher. It opens the wizard without reading page text or running Capture/Review. Page dismissal, full Turn off, permission withdrawal and late-operation cleanup keep it optional. Required permissions and existing capture/model/API flows remain separate. See [revision and manual check](REVISION_0.16.5.md).

**567 JavaScript tests, 8 Python integrity tests and 133 syntax checks passed**, including 36 new reminder checks. The extension archive contains 63 exact files; the Windows bundle contains 67. Execution results are recorded in [v0.16.5 validation](../reviews/v0.16.5/validation.json), [reminder checks](../reviews/v0.16.5/site-reminder-validation.json), [Windows bundle checks](../reviews/v0.16.5/windows-install-validation.json) and [companion/preservation checks](../reviews/v0.16.5/api-validation.json). Tests exercise fictional permission, registration, page and message boundaries; no actual site access, private page, live capture/model/API call or installation was used. Installed layout, permission prompts, keyboard/focus and screen-reader behavior still need observation.

## Revision 0.16.4

Adds **Open in an AI chat** beside a usable preview: a seven-service browser chooser, exact-preview copying, fixed HTTPS destination opening and a manual paste/send step on the chosen site. It is separate from API/model routing and leaves the draft, preview and Undo history intact. Capture help now clearly describes bringing an unsent draft in from ChatGPT or Gemini only. No new permissions, automatic submission or desktop-app handoff. See [revision and walkthrough](REVISION_0.16.4.md).

**531 JavaScript tests, 8 Python integrity tests and 127 syntax checks passed.** Seventeen new checks cover destinations, controller recovery and actual wizard wiring. The extension ZIP contains 60 exact files; the Windows bundle contains 64. Execution totals and package results belong to [v0.16.4 validation](../reviews/v0.16.4/validation.json), [handoff checks](../reviews/v0.16.4/browser-handoff-validation.json), [Windows verification](../reviews/v0.16.4/windows-install-validation.json) and [companion/preservation checks](../reviews/v0.16.4/api-validation.json). Public destination checks are recorded [separately](../reviews/v0.16.4/destination-sources.json). Installed Chrome interaction, actual clipboard/focus behavior, login/new-chat success and live Capture remain unobserved; no private accounts, authenticated model calls, credential storage or native installation were exercised. Earlier verification limits remain in place.

## Revision 0.16.3

Implements all five recommendations from the [independent three-reviewer inspection of v0.16.2](HEURISTIC_REVIEW_V0.16.2.md): scoped task interpretation, faithful prompt composition, selected-instruction comparison freshness, matching API task-answer reuse, and accurate initial-build explanations after preview changes. No feature expansion or new permissions. See [revision notes and the group walkthrough](REVISION_0.16.3.md).

**514 JavaScript tests, 8 Python integrity tests and 123 script syntax checks passed**, including 18 new regressions for the five recommendations. The extension ZIP contains 58 exact files; the Windows bundle contains 62. Executed verification is recorded in [v0.16.3 validation](../reviews/v0.16.3/validation.json), [fix traceability](../reviews/v0.16.3/heuristic-fixes.json), [Windows bundle checks](../reviews/v0.16.3/windows-install-validation.json) and [companion/preservation checks](../reviews/v0.16.3/api-validation.json). Browser inspection, real model/API use, native installation and Mac compilation retain their prior verification limits; mocked integration checks do not establish those outcomes.

## Revision 0.16.2

Protects changed previews before rebuilding, displays temporary-draft reminders beside the draft and preview, and aligns START_HERE with the current build. Examples explain what to practice before their draft text is expanded with **Show preview**. The original combined debugging sample remains available alongside more focused practice.

This is refinement of the existing flow; further feature expansion is on hold while the group tests it. **496 JavaScript tests, 8 Python integrity tests and 121 script syntax checks passed.** The extension ZIP has 57 exact files; the Windows bundle has 61. Twenty new regression checks cover preview protection and the example chooser. All 1,189 preserved original files and 333 files in the saved v0.16.1 milestone still match their hashes. See [v0.16.2 validation](../reviews/v0.16.2/validation.json) and [interaction checks](../reviews/v0.16.2/interaction-validation.json). [Revision notes](REVISION_0.16.2.md) retain the behavior and verification boundaries. No actual model download, paid API request, native installation or credential-store access is performed for this pass. Installed Chrome layout remains unobserved under the existing extension-page access restriction.

## Revision 0.16.1

Corrects the Chrome warning that `unlimitedStorage` cannot be optional. Local model-storage capacity is declared at installation, while Download requests only the existing optional Hugging Face origins. Native companion access stays optional. The storage allowance does not trigger downloads or extend website/capture access. The previous permission assertion was wrong and has been corrected along with the implementation and current setup instructions. 476 JavaScript tests, 8 Python integrity tests and 118 script syntax checks passed. The extension ZIP has 56 exact files; the Windows bundle has 60. See [v0.16.1 results](../reviews/v0.16.1/validation.json) and [permission correction](../reviews/v0.16.1/permission-fix-validation.json); installed Chrome inspection remains blocked. See [patch notes](REVISION_0.16.1.md).

## Revision 0.16.0

The source adds a skippable first-use walkthrough and a permanent **Quick tour** replay button. Six short pop-ups explain Draft, Review, Refine, Preview, Optional tools and Optional AI. They highlight visible controls or an appropriate visible stage marker when a later stage is unavailable. The invitation remembers dismissal, skipping or completion using tutorial status only; prompt content is not part of that preference.

The tour is explanatory: it does not load an example, edit a prompt, run a review, capture site content, download a model or send an API request. Existing work and user decisions remain in the regular prompt flow. **476 JavaScript tests, 8 Python integrity tests and 118 script syntax checks passed.** This includes 21 tutorial checks and four new writing-setup recovery/focus checks. The extension ZIP has 56 exact files; the Windows bundle has 60. All 1,189 preserved original files and 303 files in the saved v0.15 milestone still match their hashes. See [validation](../reviews/v0.16/validation.json), [tour checks](../reviews/v0.16/tutorial-validation.json) and [package checks](../reviews/v0.16/windows-install-validation.json). Installed Chrome positioning, focus, screen-reader behavior, zoom and narrow-window use still require observation; simulated checks do not establish those results.

Local-model setup is labeled **Set up local AI helpers** with **Runs on this computer**, separate from the **Optional tools** menu. When the local writer is missing, its inline recovery action opens the writing-model setup card without starting a download or changing the preview. Download and generation remain separate user actions.

See [tour revision notes](REVISION_0.16.0.md). Personal API and Mac companion verification limits from v0.15 remain unchanged.

## Revision 0.15.0

The working source adds optional personal-key API assistance for interpretation, deeper recommendations and wording proposals. One default connection keeps setup simple; advanced settings can assign explicit connections/models to each task, including a single Hicap key with multiple model IDs. This does not implement automatic model routing or an owner-funded shared testing service.

The companion owns credential entry and storage. The extension requests narrowly defined native actions and receives connection status rather than keys. Request preview includes the selected destination/model, common guidance, draft, current preview, included context, answers, additions and help boundary. Explicit Send is separate from setup and preview. Responses remain proposed feedback and wording, with freshness and existing local conflict checks retained.

Daily local attempt counting, request/output bounds, serialized provider requests and no automatic paid retry are accident-prevention controls, not a provider-account dollar ceiling. Keys and prompt content are sent to the selected API service; Hicap forwards inference content to its model backend. No project-author server is involved in personal mode.

**451 JavaScript tests, 8 Python integrity tests, 114 script syntax checks and 23 Windows native protocol checks passed.** The extension ZIP has 54 exact files; the Windows bundle has 58. Both companion archives passed CRC, exact source-byte and file-list checks, including executable permissions for Mac commands. All 1,189 preserved original files still match their recorded hashes. See [validation](../reviews/v0.15/validation.json) and [API/package checks](../reviews/v0.15/api-validation.json). Native protocol, provider handling and UI checks use fictional keys/responses. No real API key was accessed and no live provider request or paid test was performed during implementation. Windows install/credential behavior and installed Chrome interaction require deliberate verification; Mac source/build behavior requires a Mac test. Security properties remain implementation claims subject to review, not an independent audit. See [setup and rehearsal](API_SETUP.md).

**Earlier overview, recorded November 20, 2026:** Source snapshot: `ai-librarian-reference-2026-11-15-v1`. Version 0.12 adds variable explanation depth, category examples and more direct conflict guidance to the local workflow. Recommendation quality, prompt-edit benefit and human group evaluation remain **not evaluated**. Implementation checks do not establish those outcomes.

## Revision 0.14.0

The home page now provides guided optional-feature setup. Models download directly into Chrome storage with progress, cancellation, retry and removal; no server, terminal or OS installer is required. Ordinary review is ready without any download. Optional permissions are requested only from a Download click, and inference remains restricted to local assets or completed managed installations.

The browser downloader uses pinned revisions, streamed weight checksums and an atomic completion marker. Model availability after setup is a file/storage check, not a claim of successful inference. Existing project-folder installations remain supported. Model loader failures can be retried in the same wizard without clearing the draft.

**410/410 JavaScript tests and 8/8 Python integrity tests pass**, with 105 script syntax checks, exact-byte/CRC verification of 48 extension files and the 52-file Windows bundle. [Current validation](../reviews/v0.14/validation.json) and [model setup checks](../reviews/v0.14/model-setup-validation.json) record the executed scope. [Release notes](REVISION_0.14.0.md) include the installed Chrome retest, which remains pending. Real Chrome permission prompts, Cache Storage with full-size models, and model inference/quality have not been independently exercised here. Earlier results retain their historical scope.

## Revision 0.13.1 (historical)

Added double-click Windows helpers for both optional models and a Windows setup ZIP containing the extension, bundled runtime and instructions. The helpers use built-in Windows tools; model files are downloaded separately into the ignored models folder. Chrome Load unpacked or Reload remains a deliberate user step.

**369/369 JavaScript tests and 8/8 Python integrity tests passed**, including eight Windows installer fixture cases. Checks also cover 97 script syntax checks, Windows PowerShell 5.1 parsing, the 45-file extension ZIP and the 49-file Windows setup ZIP. [Current validation](../reviews/v0.13.1/validation.json) and [Windows package verification](../reviews/v0.13.1/windows-install-validation.json) record the local checks. Model-download tests use local fixtures rather than real weights; real inference quality and installed Chrome behavior have not been revalidated. See [0.13.1 setup notes](REVISION_0.13.1.md).

## Revision 0.13.0 (historical)

Current development lives in Working Draft on the separate working-draft branch. Aishwarya's supplied source is saved as an earlier Git checkpoint; both supplied folders remain preserved.

This revision fixes displayed and pending model-proposal freshness, strengthens common code/numeric rewrite checks, refuses oversized writer input without truncation, adds dated local source snapshots, and identifies/packages the working edition as 0.13.0. Optional model weights are installed separately; model tests use simulated outputs. The core rubric data and ranking policy are unchanged.

Executed for v0.13: **357/357 JavaScript tests and 8/8 Python integrity tests pass**, with 94 script syntax checks and ZIP CRC/exact-file/version verification of all 45 extension files. Historical packages, reference values and the numerical ranking block remain preserved. Executed totals and exact ZIP verification are recorded in [v0.13 validation](../reviews/v0.13/validation.json). [Revision notes](REVISION_0.13.0.md) include a manual retest. Real model quality and installed Chrome/Mac behavior have not been revalidated in this revision. The older results below retain their original scope.

## Revision 0.12.0 (historical)

Executed for v0.12: **314/314 Node tests and 8/8 Python integrity tests pass**, plus 77 script syntax checks and CRC/exact-file/version verification of 35 extension files. Source data, the ranking block and historical packages remain unchanged. Actual controller tests verify candidate-only conflict changes, preserved manual edits and signatures, pre-choice Undo, manual fallback and independent remaining conflicts. Browser execution and human benefit remain unverified.

The person chooses Beginner, Intermediate or Experienced explanation depth for the current page session. Beginner is the fresh-page default; deeper information remains available at every level. The choice changes presentation without changing checks, conflict guards, requested help boundaries or scores. Changing view preserves the existing editors and does not trigger analysis, change composition inputs or stale a preview.

Try an example now offers seven major categories and two fictional drafts per category. The exact original school-project example is retained. Loading uses the existing confirmed replacement/Undo path and requires a separate Review action.

Conflict guidance offers Show the problem, Edit this part and Help me resolve it. Current excerpts support manual correction; an explicit instruction choice can revise narrow, recognized wording in a proposal. Unknown custom contradictions remain for manual editing. Preview changes, source staleness, exact Use/Copy and Undo retain their prior boundaries.

The engine retains 47 scoped checks, 13 profiles, all 167 criterion identities, the source snapshot and numerical ranking policy. No BERT runtime, API provider or credential storage is added. [Revision notes](REVISION_0.12.0.md) describe the local change; the [classifier and API plan](CLASSIFIER_AND_API_PLAN.md) is a proposed architecture rather than a live feature. Final execution and package results belong to [v0.12 validation](../reviews/v0.12/validation.json). Earlier totals below remain historical.

Connected Chrome extension-page inspection remains blocked. No alternate browser route is used. Installed visual/caret/keyboard behavior, live capture, first-time comprehension and prompt/answer benefit remain unobserved or not tested. Local tests cannot establish those outcomes.

## Revision 0.11.0 (historical)

The [scoped v0.10 heuristic inspection](HEURISTIC_REVIEW_V0.10.md) records five source-based findings about optional-step counting, checked-but-empty details, format omissions, overlapping expanders and weak selection-to-output feedback. It is an inspection record, not an installed-browser or human evaluation.

Optional details are no longer counted in the findings sequence. An **Optional tools** button opens a bounded category menu; **Add details** goes directly to the same general form. Seven category buttons show one editor at a time, with explicit Add/Remove and inclusion feedback. Draft input remains separate from added content, and the existing goal/context editors are reused. Task-specific instructions, saved answers, help/task controls, guidelines and comparison/source records remain reachable through the tools menu.

A compact inclusion summary accounts for selected, nonblank content before Build. The preview retains the actual generation record, marks stale inputs, and distinguishes that record from manually edited preview text. The established exact Use/Copy, Undo, first-point Review, conflict and source-reset semantics remain.

The engine keeps 47 local checks, 13 task profiles, 167 criterion identities, the supplied reference snapshot and numerical ranking policy. No API connection or remote call is introduced. [Revision notes](REVISION_0.11.0.md) record the flow and proposed manual checks; final executed totals and package checks belong to [v0.11 validation](../reviews/v0.11/validation.json). Historical results below retain their original scope.

Executed for v0.11: **287/287 Node tests and 8/8 Python integrity tests pass**, with 70 script syntax checks and CRC/exact-file/version verification of 32 extension files. New checks cover optional-menu routing, editor preservation, explicit inclusion, incomplete format feedback, captured build summaries and stale/manual-edit limits. Native browser behavior remains outside those semantic checks. Historical packages, source data and the numerical ranking block remain unchanged.

Connected Chrome extension-page inspection remains blocked by URL policy. No alternate browser route is used. Installed dialog layout, focus/keyboard, narrow display/zoom, clipboard, live capture, first-time comprehension and prompt/answer benefit remain unobserved or not tested. Passing local checks cannot establish those outcomes.

## Revision 0.10.0 (historical)

Fresh Review now installs the current analysis and questions together before selecting the first ordered point. This fixes reviews that opened at point 2 or 3 after a clarification had been selected before the higher-priority findings appeared. Build and Undo preserve a deliberately visited point when it remains in the current list.

The final optional **Shape your prompt** point, also reachable through **Choose optional prompt details**, provides seven general choices with conditional fields: goal, background, audience, answer format, limits, a useful result and evidence. Goal/background reuse the existing editors. Only selected, nonblank information enters composition; deselected values remain available to edit during the session. Build and Undo retain the form state, while confirmed new-source replacement and reset clear it. Task-specific Extra refinements remains optional and independent.

The release retains 47 local checks, 13 task profiles, all 167 source criterion identities, the reference snapshot and the numerical ranking policy. Existing preview safeguards and exact Use/Copy behavior remain. No API provider, recipient, credentials or calls are added. [Revision notes](REVISION_0.10.0.md) describe the change and four-step manual retest; final executed software and package results belong to [v0.10 validation](../reviews/v0.10/validation.json).

Executed for v0.10: **273/273 Node tests and 8/8 Python integrity tests pass**, with 66 script syntax checks and ZIP CRC/exact-file/version checks for all 30 extension files. Controller regressions reproduce the reported starting positions and verify first-point recovery, deliberate Build position, selected-only detail inclusion and stale-preview recovery. Semantic rendering checks cover conditional fields, reused editors and checkbox focus. Source data, numerical ranking and historical release archives remain unchanged.

Installed Chrome inspection remains blocked by the connected browser's extension-page URL policy. No browser execution or alternate route is claimed. Keyboard/caret/layout, clipboard, capture, first-time comprehension and downstream prompt/answer benefit remain unobserved or not tested; local checks do not establish those outcomes.

## Revision 0.9.0 (historical)

The local workflow now presents one active refinement point at a time, with Back and Next. These controls move between points without declaring an answer resolved or running Review/Build. Build is available at any point and becomes the primary next action on the last active point. Resolved answers stay editable in the closed **Your added details** section, with one editor per answer.

Explicit Review and Build actions guide the person through **Draft, Refine and Preview**, collapsing earlier stages while keeping them available to reopen and edit. Editing alone does not advance the stage or rerun analysis. Extra refinements remains optional and unselected by default; the existing draft, proposal, exact preview, current conflict/staleness guards, Undo and model-comparison boundaries remain.

This is a presentation change. The engine retains 47 scoped checks, 13 task profiles, 167 criterion identities, the supplied reference snapshot and the existing numerical ranking policy. No API connection, recipient, credentials or calls are added. [Revision notes](REVISION_0.9.0.md) record the bounded design decision, recent usability/accuracy history, and offline readiness acceptance cases. Final software execution and package checks belong to [v0.9 validation](../reviews/v0.9/validation.json); earlier totals below retain their original scope.

Executed for v0.9: **253/253 Node tests and 8/8 Python integrity tests pass**, with 61 script syntax checks and ZIP CRC/exact-file/version verification for all 28 extension files. Semantic DOM checks cover editor/text/selection preservation across navigation, the shared help selector, zero/single-point completion and reopening collapsed recovery targets. The reference snapshot, historical packages and numerical ranking block remain unchanged. These simulations do not establish native focus, selection or layout behavior.

The connected Chrome policy still blocks extension pages; installed layout, keyboard/focus, live capture and clipboard behavior remain blocked or not tested through this chat. No alternate browser route is used. First-time comprehension and prompt/answer benefit remain **not tested**. Passing local tests cannot establish those outcomes. The next integration step can follow recorded offline smoke and relevant installed/manual failure cases; provider choice is not needed for this release.

## Revision 0.8.0 (historical)

The engine now considers **47 scoped checks**: the existing 21 checks plus ten technical and 16 everyday depth dimensions. They support 13 profiles: debugging, coding, data analysis, interface design, automation, writing/editing, research, summarization, comparison, brainstorming, planning, translation and learning. Profile selection follows the expressed current task or a meaningful task/goal answer; a nested topic, quoted/code example or labeled source instruction does not automatically activate a different task.

Feedback asks for concrete, task-relevant decisions rather than a generic request for more context. Answers can resolve one dimension while leaving a different follow-up open. A specialized question can replace an overlapping generic one while retaining the source links and replacement metadata. Placeholders illustrate the kind of detail requested and are not inserted as facts. Three primary cards plus optional additional points keep the main flow bounded.

**Extra refinements · optional** exposes up to eight relevant, editable instruction blocks. They begin unselected and enter the proposal only when chosen. Selected edited blocks survive Build and Undo even if a refreshed catalog no longer offers them; loading an unrelated source clears them. Suggested questions for inspecting an actual model answer are separate from benchmark scores and do not establish response quality.

All new depth findings are advisory. Existing missing-task, unresolved-conflict and stale-proposal restrictions remain, as does the current-draft copy path. All 167 criterion identities and their 22 prompt / 32 workflow / 113 external-evidence primary roles remain unchanged. Supplied reference values and numerical ranking policy are preserved. [Revision notes](REVISION_0.8.0.md) describe the behavior and manual retest; [v0.8 validation](../reviews/v0.8/validation.json) records the final execution totals and package checks. Historical releases and verification below retain their original scope.

Executed for v0.8: **238/238 Node tests and 8/8 Python integrity tests pass**, with 57 script syntax checks and ZIP CRC/exact-file/version verification for all 26 extension files. The example set exercises all 13 task profiles. The reference snapshot, historical archives and numerical ranking block remain unchanged.

The connected Chrome policy still blocks extension pages. No alternate browser or headless route was used. Installed layout, keyboard, screen-reader, live-capture and first-time-user observations remain unverified; passing local tests does not establish those outcomes.

## Revision 0.7.2 (historical)

Fixed the false hints/solution conflict caused by matching “Give hints” to the later phrase “my own solution.” The exact corrected preview from the report now enables Use/Copy and retains its wording. Genuine conflicts still block, with current conflicting excerpts shown beside the preview. [Revision notes](REVISION_0.7.2.md) and [release validation](../reviews/v0.7.2/validation.json) retain the cause, recovery and checks. Copy edited preview text before updating, since the session clears on reload. Installed-browser confirmation remains pending under the connected Chrome restriction.

Executed for v0.7.2: **189/189 Node tests and 8/8 Python integrity tests pass**, with 47 script syntax checks and ZIP CRC/exact-file/version verification for 22 extension files. This includes the full pasted preview, clearing original flags after manual correction, real remaining conflicts and relocking after a conflicting instruction is reintroduced. The reference snapshot and ranking block remain unchanged. The maintained browser recovery scenario was syntax-checked only.

## Revision 0.7.1 (historical)

Replaced the built-in example with the supplied four-paragraph school-project prompt, preserving its wording and leaving out code as requested. Reload the extension and open a fresh tab showing **PROTOTYPE 0.7.1**. This is an example-copy update; the earlier v0.7 verification below retains its original build scope.

Checked exact example text and paragraph breaks, wizard JavaScript syntax and all eight interface-structure tests. The v0.7.1 ZIP passes CRC, exact-byte/file-set and manifest-version checks for 21 extension files; the v0.7.0 archive remains unchanged. No browser was run for this copy update.

## Revision 0.7.0 (historical)

The flagged point and its clarification field now share one card. Answers have one editable home, including after the related point resolves. The main view prioritizes the first useful refinements and one **Build revised prompt** action. Additional points, optional additions/background, research explanations and model comparisons remain accessible through closed disclosures. Help-boundary choices appear with the relevant conflict instead of requiring a separate form search.

The screenshot's request for help coming up with an idea for testing the Prompt Wizard is recognized as an expressed brainstorming task. Bare help and project background alone still need clarification. This is a local wording-rule repair, not general language understanding.

The 21 text checks, 167 criterion policies, original references, saved preferences, proposal safeguards and Undo behavior remain available. [Revision notes](REVISION_0.7.0.md) describe the simplified flow and proposed manual checks. Current execution totals and package results belong to [v0.7 validation](../reviews/v0.7/validation.json); historical results below retain their original scope.

Executed for v0.7: **176/176 Node tests and 8/8 Python integrity tests pass**, with 44 script syntax checks and ZIP CRC/exact-file/version verification for all 21 extension files. New tests exercise one editor per issue, retained answers, in-place typing, help-selector reuse, secondary disclosures and the screenshot's request. Clear requests no longer acquire a redundant legacy task/context form. The reference snapshot, ranking block and historical v0.4/v0.5/v0.6 packages are unchanged. Semantic DOM simulation is separate from browser execution.

The connected Chrome policy still blocks extension pages. No alternate browser or headless route was used, and no installed visual, keyboard or accessibility pass is claimed. Source, local planning and structural checks cannot establish first-time-user comprehension.

## Revision 0.6.0 (historical)

The prototype now considers **21 local text checks**: nine for task/subject/outcome/material/audience/output/success/scope/environment, eight for evidence and relevant risk boundaries, and the four existing instruction/rewrite/length/leading-premise checks. Checks that depend on the intended task wait until it is supplied. Learning-boundary findings remain additional interpretations of supplied constraints rather than independent measurements. Findings give a specific next step and, where useful, a staged clarification question.

The readiness note distinguishes an unexpressed task from advisory refinement and from no local cue. Generic “help,” project context alone or a generic artifact without its topic/function now lead to clarification. Real task/subject/goal answers change later checks; ordinary uncertainty replies do not count as supplied details. Concrete short requests and named concepts are regression cases. Unrecognized but potentially concrete phrasing gets a review question without an automatic missing-task block. Only unequivocally missing task intent adds a proposal Use/Copy restriction; existing conflict/staleness safeguards remain. The current-draft copy path stays available.

All **167 supplied definitions** now have explicit policy records: **22 primarily prompt checks, 32 workflow controls and 113 external-evidence requirements**. This differs from the historical v0.4 inspection dispositions below: it describes how the current implementation uses each criterion, not a new usability grade. All original labels, source IDs, shared concepts and workbook locators are retained. A no-cue result and an implemented control do not pass a source criterion or rate a current model/provider. See [the full policy](LOCAL_CRITERIA_COVERAGE.md).

Current execution totals, source consistency, syntax and package results are recorded in [v0.6 validation](../reviews/v0.6/validation.json). The v0.6 package contains 19 extension files. Automated coverage includes a new independent 14-case refinement-quality suite, staged-answer/composition flow, scoped risk checks and exact all-definition policy identity. The original source snapshot, measured values, v0.4 review records and v0.4/v0.5 archives are preserved.

Executed for v0.6: **157/157 Node tests and 8/8 Python integrity tests pass**. Source import consistency, 39 script syntax checks, ZIP CRC/exact contents/version and the unchanged ranking block pass. The [fictional executable examples](../reviews/v0.6/examples.json) record actual local outputs, and the [runtime coverage record](../reviews/v0.6/criteria-coverage.json) accounts for all 167 definitions. These are local execution records, not browser or participant observations.

Installed-browser checks remain pending under the connected Chrome policy that blocks extension pages; no headless or alternative browser route was used. The new [revision notes](REVISION_0.6.0.md) include a short manual retest. These local checks do not establish comprehension, reduced workload, safer responses or improved learning.

## Revision 0.5.0 (historical)

The [v0.4 heuristic review](HEURISTIC_REVIEW_V0.4.md) records 14 findings: three severity 3, ten severity 2 and one severity 1. This was AI-assisted expert inspection of code, presentation models and supplied evidence, with three independent agent perspectives. It was not three human reviewers, a participant study or a browser walkthrough. All 14 findings have implementation changes in v0.5; installed-browser retesting remains pending.

The review accounts for all 167 supplied criterion definitions without treating overlapping criteria as independent scores. The 40 interaction definitions are Horvitz 12, HAX 18 and Nielsen 10. The other 127 are NIST 19, TrustLLM 8 and FMTI 100. Baseline coverage is recorded below; these statuses describe v0.4 inspection evidence, not a post-fix product grade.

| Definition group | Inspection support | Issue | Needs browser | Not applicable | Total |
| --- | ---: | ---: | ---: | ---: | ---: |
| Interaction | 11 | 21 | 7 | 1 | 40 |
| Responsible AI | 3 | 6 | 6 | 112 | 127 |
| Total | 14 | 27 | 13 | 113 | 167 |

The implementation now preserves work when returning Home, confirms clearing/replacing an occupied session, clears old context for a fresh source draft and supports Undo across up to 20 wizard changes. Native browser Undo handles typed text. Model and evidence views show local stale-result notices and Review actions; source cards distinguish current prompt feedback from the last model Review. Task-description scope, evidence gaps, exclusions, family selection and ties are explained more precisely. Dialog names, error feedback and focus recovery have been improved, and non-debugging help uses a task-appropriate boundary. See [the revision notes and proposed manual retest](REVISION_0.5.0.md).

Node regression checks cover workspace restoration, explanation fidelity, safe rendering and interface structure, alongside the retained logic checks. Final execution totals and package verification are recorded in the [review report](HEURISTIC_REVIEW_V0.4.md). The v0.5 package is `dist/ai-librarian-0.5.0.zip`, containing 16 extension files. The historical v0.4 archive remains unchanged with 15 files and its recorded 103 Node checks.

Executed for v0.5: **120/120 Node tests and 8/8 Python integrity tests pass**. Source import consistency, 31 script syntax checks, all 167 coverage identities/finding links, and ZIP CRC/exact contents/version pass. The reference snapshot and ranking module match the original v0.4 hashes. [Post-fix verification and logs](../reviews/v0.4/validation.json) retain the scope and exact packaged file hashes. Browser runners are maintained and syntax-checked only.

The connected Chrome's policy blocks extension-page inspection. No alternate browser was used, and no installed v0.5 layout, keyboard, screen-reader, permission-lifecycle or live capture pass is claimed. Static semantics and Node checks reduce uncertainty but leave those observations pending. Historical browser reports belong to v0.1.0.

## Revision 0.4.0 (historical)

Replaced code-like breakdowns with readable explanations, facts, comparison tables, source cards and actual before/after edits. Main wording explains the result without internal field names. Exact model/version/settings, source dates, native values, calculations, filters and evidence limits remain inspectable. Raw data is behind one closed developer-only disclosure. Navigation/focus and unavailable-action explanations were tightened. The local baseline still needs no API; see LOCAL_METHOD.md for the supported document/rule workflow and its limits.

The v0.4 automated checks included the existing logic regressions plus explanation fidelity, safe semantic rendering, no raw-data dumps in ordinary views, structure/binding checks and focus/disabled-action wiring. The installed 0.4.0 layout and interaction flow remained manually unverified because the user's connected Chrome blocks extension pages; no alternative browser was used. Historical browser reports belong to 0.1.0. Its proposed nontechnical acceptance walkthrough is retained in REVISION_0.4.0.md. The later v0.4 inspection and fixes are recorded above.

Executed for 0.4.0: **103/103 Node tests pass**, including eight readable-explanation, five safe-rendering and four interface-structure tests. Source import consistency passes. JavaScript syntax checks pass. The maintained UI browser runner has been updated for the new controls, developer-data opt-in and readable text assertions, with a syntax pass only; it was not browser-executed. The package contains 15 extension files; ZIP CRC, exact current bytes and manifest version 0.4.0 are checked separately.

## Revision 0.3.0 (historical)

Added rubric-linked prompt findings (matched wording, explanations, actions, imported criterion IDs/definitions/source locators), constraint-aware suggestions, explicit diagnosis/hints/full-help resolution and blocked use of unresolved help-boundary conflicts. Code, originals and source snapshots remain preserved. Grouped task correction, paged presets and progressively disclosed settings reduce choices shown together. This is a local rule/template revision; no model safety/interaction rating or improved-learning outcome is inferred.

Current regression coverage includes the reported schoolwork prompt, schoolwork without an explicit help restriction, code/quotation exclusions, diagnosis/hints/full-help roundtrips, stale and manually edited candidate checks, rubric identity/scope and choice reachability. HTML/control-binding structure and JavaScript syntax are checked. The installed UI/layout remains manually unverified: the connected Chrome browser's policy blocks extension-page inspection, and no alternate browser was used. See REVISION_0.3.0.md for the exact manual walkthrough. Prior test counts below are historical for their named builds.

Executed for 0.3.0: **88/88 Node tests pass** (12 analysis, 25 composition, 8 revision-state, 5 choice-group/paging, 2 interface-structure, plus the 36 retained capture/core/intent/preview checks). Source import consistency passes. `npm run package` produces `dist/ai-librarian-0.3.0.zip`; ZIP CRC, exact current file bytes and manifest version pass for all 13 extension files. Structural checks are not a visual or installed-browser pass. The new analysis-to-revision workflow still requires the manual walkthrough.

## Revision 0.2.0 (historical)

The first version only appended clarification answers/selected blocks. This revision adds a full local prompt composer, staged context/answers, editable proposal, explicit Use/Copy/Discard, stale-proposal protection and prompt-drafting intent handling. Original/Undo and the same recommendation evidence are retained. The manifest/sidebar/package identify version 0.2.0; see REVISION_0.2.0.md for updating the installed extension.

Current verification: **58/58 Node tests pass**, including 16 composer, 6 revision-state and 8 task-intent checks alongside the existing 28 checks. The user's exact reported input is a test fixture. Source import consistency passes, and ZIP CRC/exact current contents/version 0.2.0 pass (11 extension files). JavaScript syntax checks pass. Browser interaction was kept to the user's connected Chrome: its URL policy blocks `chrome-extension://` pages, so the installed revision could not be opened/reloaded/visually inspected through that connection. No alternate browser surface was used to bypass that restriction. The new UI and installed-extension flow therefore need the manual revision walkthrough; the earlier 15 browser checks below describe **version 0.1.0**, not a pass for 0.2.0.

| Capability | Implementation | Verification / limit |
| --- | --- | --- |
| MV3 extension package and standalone wizard | Working files/package | Manifest checks and ZIP integrity/exact-file check pass. Actual unpacked installation and Chrome permission lifecycle need manual verification. |
| Paste → local Review → interpretation → prompt help → shortlist → evidence | Working | Current core/presentation and static UI checks; historical browser execution covers v0.1.0 only. Current installed flow awaits manual verification. No API needed. |
| Correct task/description; optional answers and editable additions | Working | Explicit actions only; changed results require another Review. General additions have untested effects. |
| Full revised-prompt composition and proposal state | Implemented; local logic verified | Regression tests cover complete output, exact supplied context, selected-only additions, protected code/constraints, repeated generation, stale sources, edits and reset. Installed UI checks pending. |
| Original, workspace Undo, Restore, copy, dismiss, keep model | Implemented; local logic verified | Up to 20 wizard changes restore draft/context/proposal state. Native Undo handles typing; explicit session clearing clears history. Clipboard failure offers manual copying. Installed interaction remains unverified. |
| Named presets, temporary edits, Save/Save as, selected-field Remember, one default, rename/delete | Working | Preference-only persistence; storage failure preserves temporary controls/draft. Neutral fallback if the default is removed. |
| Manual ChatGPT capture | Implemented; live behavior unverified | Separate DOM fixture and mocked-background checks pass. No claim of current live-site compatibility. |
| Manual Gemini capture | Implemented; live behavior unverified | Separate DOM fixture and mocked-background checks pass. Paste recovery retained. |
| Evidence ranking and fit labels | Working rule-based computation | Fixed task metric, native scale, weight 1, exact variants, ties, exclusions, missing-data handling. Threshold policy is provisional/unvalidated. |
| Detailed evidence and source library | Working | Actual input/settings/profile/calculations/native evidence/locators; source roles and historical/framework limits retained. |
| Source import/validation | Working | All workbook tabs extracted read-only; duplicate representations cross-checked once; provenance/counts/ranges/values verified. |
| Assessment draft/submit/human-review/export utility | Working | Integrity/review-gate tests pass. No human-approved group assessment is claimed; qualitative exports remain separate from numerical ranking. |
| Optional AI/Hicap | Adapter boundary and local preview only | No remote connection, endpoint, credentials, live response or spending. No protocol assumed. |
| Automatic monitoring, automatic submission, broad site coverage, live evidence refresh | Not implemented | Outside the current prototype scope. |

## Initial 0.1.0 development checks (historical)

Executed in this workspace:

- `npm test`: **28/28 pass** (local review rules, missing vs zero, fixed evidence basis/configuration, labels, ties, filters, unsupported priorities, current-model ambiguity, optional-provider boundary, independent capture adapters, background/manual authority, manifest permissions, preview handler and path boundaries).
- `python tools/import_reference.py --check`: **pass**. Independently matches all 140 suite values against both overlapping representations, recalculates 20 saved overall results, checks all 54 Arena intervals, and retains 1,300 binary historical disclosure cells and 167 criterion definitions. No source workbook written.
- Python reference/assessment tests: **8/8 pass** (source hashes, duplicate handling, ranges, true zero, draft review gate, changed content/artifacts, illustrative/missing-artifact rejection and immutable snapshot/version archival).
- `tests/capture-browser.mjs`: **pass for both sites' synthetic HTML fixtures**, using an isolated headless Chrome and intercepted origins. Real DOM/layout behavior is checked; these are not live ChatGPT/Gemini sessions.
- UI browser regression: **15/15 pass**, zero page errors and zero external requests. Results: `output/verification/ui-browser-report.json`. Covers the full flow, preset/default persistence, field-only remembering (including neutral settings), stale/late-result protection, session reset/reload and mocked capture recovery/context updates. Desktop and 430px screenshots were visually inspected. These are development QA artifacts, not heuristic-study findings.
- `npm run package`: produces `dist/ai-librarian-0.1.0.zip`; ZIP CRC integrity and exact extension-only file contents checked with Python `zipfile`.

The in-app browser could not reach the sandbox's loopback server; the installed personal Firefox was unavailable to computer use. Browser regression checks use isolated test contexts with locally served/intercepted files, without personal profiles or remote requests. Preview handler behavior is checked without requiring external network access. Actual Chrome installation and each live-site capture case remain on the README's manual checklist.

## Evidence and illustrative content

The reference snapshot uses the supplied records and preserves their dates. No benchmark was rerun and no current consumer model, price, speed or availability was verified. The import audit retains the source's LiveBench weighting discrepancy; task ranking uses only its selected category at weight 1. Arena configurations/harnesses are not assumed comparable enough for a blend or a Mixed evidence claim. Frameworks are not current-product findings; FMTI measures historical developer disclosures.

**Try an example** loads a fictional user prompt against real supplied benchmark records. `data/fixtures/illustrative-assessment.json` is a separate fictional teaching record, excluded from extension evidence. No simulated qualitative rating changes a recommendation. Provisional label thresholds, task mappings and proposed prompt additions need human evaluation. The completed heuristic inspection examines interface behavior and evidence explanations; it does not validate those thresholds or demonstrate better prompts.

## Remaining work

1. Reload the installed extension to 0.14.0, open a fresh wizard tab and run [REVISION_0.14.0.md](REVISION_0.14.0.md). Check explanation-level changes while typing, category-example replacement, conflict inspection/choice, selected-only composition, keyboard/focus, dialog and recovery behavior. Complete the separate ChatGPT/Gemini live checklist, including origin changes, empty/ambiguous composer and source-tab loss.
2. Run the proposed human group's [heuristic walkthroughs](HEURISTIC_EVALUATION.md) and record participants, observations, disagreements and recommended changes. Keep that evidence separate from the completed AI-assisted v0.4 inspection.
3. Review/calibrate task mappings and fit-band policy before interpreting labels as recommendation-quality evidence.
4. Add a provider only after its real protocol, authorization, payload/handling and limits are chosen. The local prototype remains independent of it.

The supplied reference files and original working specifications were preserved. Build defaults, source scope and AI-assistance disclosure are recorded in IMPLEMENTATION_NOTES.md.
