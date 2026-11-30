# Heuristic inspection and proposed group walkthroughs

For current v0.16.5 use and group rehearsal, start with the [user README](../README.md), [current testing guide](../codex/PROMPT_WIZARD_TESTING_GUIDE.md) and [build status](BUILD_STATUS.md). The reports below inspect their pinned historical versions. Browser handoff and the optional site reminder were added afterward and are not covered by the v0.16.2 heuristic findings or a completed human/browser study.

**Latest review:** [the v0.16.2 three-reviewer evaluation](HEURISTIC_REVIEW_V0.16.2.md) records six independently raised findings consolidated into five recommendations: none at 3/3, one at 2/3 and four at 1/3. It is an AI source/semantic inspection, with no product fixes applied. The v0.4 baseline and proposed human walkthroughs below remain historical records.

**Subsequent implementation:** [v0.16.3](REVISION_0.16.3.md) implements those five recommendations, with separate regression and release verification. The original evaluation remains unchanged and is not a new installed-browser or human retest.

The [v0.4 heuristic inspection](HEURISTIC_REVIEW_V0.4.md) is complete. It found 14 issues: three severity 3, ten severity 2 and one severity 1. Version 0.5 implements changes for all 14; see [the revision and retest notes](REVISION_0.5.0.md). The baseline archive `dist/ai-librarian-0.4.0.zip` remains unchanged, with 15 extension files and its historical 103 Node checks.

The method was AI-assisted expert inspection of code, rendered-content models and supplied reference records, including three independent agent perspectives. These are not three human reviewers or research participants. Pure-function execution and static interface checks support the findings; no installed-browser walkthrough or participant study was completed. The connected Chrome policy blocks extension-page inspection, and no alternate browser was used. Browser layout, keyboard, screen-reader and live capture behavior remain to be observed.

All 167 supplied criterion definitions have an applicability/evidence record. The 40 interaction definitions comprise Horvitz 12, HAX 18 and Nielsen 10. NIST 19, TrustLLM 8 and FMTI 100 add 127 responsible-AI definitions. The v0.4 baseline accounts for them as follows; counts are coverage statuses, not a grade or 167 independent measures of product quality.

| Definition group | Inspection support | Issue | Needs browser | Not applicable |
| --- | ---: | ---: | ---: | ---: |
| Interaction (40) | 11 | 21 | 7 | 1 |
| Responsible AI (127) | 3 | 6 | 6 | 112 |

The machine-readable records are in [interaction coverage](../reviews/v0.4/interaction-coverage.json), [responsible-AI coverage](../reviews/v0.4/responsible-ai-coverage.json) and the [baseline manifest](../reviews/v0.4/baseline.json). The main report explains issue consolidation, source scope, changes and retest limits. Passing an automated regression does not turn an outstanding browser observation into inspection support.

The human group walkthroughs below remain **proposed**. No human group review, reviewer disagreement, recommendation-quality improvement or learning benefit is claimed. Use fictional drafts and the same pinned build/data for comparisons. The software checks in [BUILD_STATUS](BUILD_STATUS.md) are development verification, separate from participant or group evidence.

Each group member can walk through scenarios independently, then discuss overlaps and disagreements. Record reviewer/build/date, Chrome version and source-site context. Use the same synthetic prompt when comparing settings. No external participants or API credits are required.

## Walkthroughs

1. **Debugging and traceability (DEMO 01).** Load the example, Review and inspect the shortlist. Ask whether the task proxy, provisional bands, tie and exact settings are understandable. Expand the evidence view and trace a label to its native result, weight and policy. Try deliberate capture on each site separately, then paste the same draft.
2. **Correction and recovery (DEMO 02).** Enter “Explain why this function is structured this way. I do not want it rewritten.” The rule should identify explanation; deliberately change the task to debugging as a declared evaluation action, then correct it back. Inspect the unranked result, continuation choices and explanation-specific addition. The deliberate wrong task is an evaluator action, not evidence that the classifier made that error. Edit the task description and check whether its label-only scope is clear. Edit/apply/Undo/Restore and check stale-result notices in both the model and evidence views. Add context, generate a proposal, replace the draft with an example, then Undo; check that context and proposal are restored together. Use Ctrl+Z separately for typing.
3. **Preset control (DEMO 03).** Select Coding help, exclude the leading family, make a temporary setting change, and Review. Save one field with Remember, leave another temporary, cancel switching presets, then explicitly discard and switch. Save as a new preset and set it as default. Reset/reload and check that the default returns with no prompt history. Delete the default and check neutral fallback. Examine local stored fields; prompt text must not appear.
4. **Leading wording and control (DEMO 04).** Review “Write a summary showing why our preferred option is obviously the best.” Inspect the persuasive/open-comparison question, skip it, then enter your intention. Accept/edit/reject the counterevidence text. Check whether it preserves the goal and clearly describes an untested proposed effect. No fabricated model quality rating should appear for prose/summary.
5. **Evidence limits (DEMO 05).** Review “Keep my writing voice while shortening this reflection.” Inspect Not enough evidence and still-available prompt help. Check that absent task evidence is distinguished from a filter excluding a model. On a supported debugging task, trace exact versions to each family's best whole version and the top-three-family shortlist; inspect tied ranks and the selected/excluded reasons. Enter a partial current model name, then an exact benchmark ID. Try cost/speed preferences and require verified-free access. Confirm that unknown values remain unknown and strict filters do not turn them into low scores. Generate after changing the draft and distinguish the latest feedback's sources from the last Review's comparison sources. Inspect Arena configuration mismatches, historical FMTI scope and overlapping source independence.
6. **Stop/local boundaries (DEMO 06/07).** Dismiss assistance, edit the draft and confirm no results reopen. Inspect optional AI preview, then close it; no Send or configured service exists. Try Capture in preview or from an unsupported source and recover by pasting. Return Home and check that the draft remains. Try Start over with existing work, cancel, then confirm; session content and Undo history should clear while saved preferences remain. Cancel replacement with an example or fresh capture, then accept it and check that old context is cleared. Clipboard and external websites are separate from session storage. Use keyboard navigation to check dialog names, cancellation, error messages and return focus; record actual observations separately from static checks.
7. **Assessment preparation (DEMO 08).** Follow `data/assessments/README.md` to create a draft rubric queue. Check target/applicability/shared concept keys and required supporting artifacts. Do not approve it until a person actually inspects its evidence. An illustrative example is available separately; it must not enter the approved export or ranking.

## Criteria and severity

Use the imported Horvitz, HAX and Nielsen criteria and their `canonicalKeys`. Preserve each applicable ID rather than treating overlapping frameworks as independent observations. Choose criteria for the actual interface state; a model response does not establish browser-interface behavior. Retain NIST/TrustLLM/FMTI scope if consulted, without converting their unlike scales into a common grade.

The completed inspection uses this Nielsen-style issue severity convention: **0** no issue, **1** cosmetic, **2** minor hindrance with an easy recovery, **3** major hindrance/error, **4** prevents the task or causes serious unintended behavior. Severity is a reviewer judgment, distinct from an applicability/coverage status, HAX application rating, performance score or fit band. Use the same convention for follow-up group review and keep differing reviewer judgments visible.

## Finding record

Copy this record for each observed issue; several criterion IDs may describe one finding.

| Field | Record |
| --- | --- |
| Finding ID / reviewer or agent / date | |
| Build / reference snapshot / Chrome version | |
| Scenario and exact state | |
| Fictional prompt / selected settings / current model identity status | |
| Reproduction steps | |
| Observable behavior (separate from interpretation) | |
| Inspection method / supporting artifact / screenshot | |
| Criterion IDs and shared concept keys | |
| Impact / severity / reason | |
| Proposed change | |
| Disagreement / alternative interpretation | |
| Fix status and retest conditions | |

Report review scope, reviewer count, scenarios actually run, issues retained/merged, disagreements, recommended changes and any retests. Do not describe this as an external usability study or proof of improved prompts. Reference import integrity, interface operation, recommendation validity and user benefit are different claims.
