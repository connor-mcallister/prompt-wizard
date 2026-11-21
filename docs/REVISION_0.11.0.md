# Revision 0.11.0 · Optional tools and clearer inclusion

Version 0.11 simplifies the optional work around the offline review. The main flow stays **Draft → Refine → Preview**. Actual findings remain one point at a time; optional prompt details no longer count as another issue. The [v0.10 heuristic inspection](HEURISTIC_REVIEW_V0.10.md) records the five source-based findings behind this change, separately from browser or human observations.

## A button opens optional work

**Optional tools** opens seven choices: Add prompt details, Suggested instructions, Review preferences, Answers and help, Original and Undo, Compare models, and Sources and guidelines. The chosen pane uses the existing controls and records. **Add details** opens the prompt-detail pane directly. Preferences, recovery controls and evidence no longer expand alongside the main flow.

The general form still has seven categories: goal, background, reader/style, format, limits, useful result and evidence. Choose a category, edit its field, then choose **Add detail**. Only one category editor is shown at a time. Once added, edits update that detail for the next build without another Save action. **Remove from prompt** omits it while keeping its draft value for this session. Opening, closing or typing does not apply an unadded detail. **Close** returns to the main page without erasing unfinished input or adding it on the person's behalf.

Goal and context reuse their existing editors. Examples remain placeholders. Format details appear after an explicit format choice; a custom format needs the person's text. Added / Needs detail feedback distinguishes what is included from unfinished work. These optional states do not add a new blocker to the preview.

Task-specific suggested instructions remain editable and opt-in. The user's edited selected wording, clarification answers, original draft, Undo and exact preview actions retain their established purposes. The optional menu is navigation, not another review or automatic prompt submission.

## From additions to the final prompt

A compact summary near Build reports which selected, nonblank optional details and instructions will enter the next proposal. Goal and background are accounted for alongside other selected instructions; an empty field is not counted as included.

The preview summary describes the inputs captured for that build. If composition inputs change, the old preview and its record are marked out of date until rebuilt. If the person edits the preview directly, the build summary remains a historical account of the generated additions; it does not claim to parse or guarantee the exact content of those manual edits. Use and Copy continue to consume the exact current preview, with the existing current-conflict, missing-task, empty-preview and source-staleness safeguards.

The source draft stays separate until Use. Review remains the deliberate action that refreshes model comparisons; opening tools or building a new prompt does not silently rerank them. Additions are instructions and supplied context, not facts verified by the wizard or evidence of a better answer.

## Scope and verification

This is a bounded usability and inclusion-accounting revision. It keeps **47 local checks, 13 task profiles and all 167 source criterion identities**. Source records, historical packages and the numerical comparison policy are preserved. No API provider, recipient, credentials or remote calls are added.

| Change | Relevant implementation / verification |
| --- | --- |
| Optional button/menu and one chosen pane | Wizard markup, tool navigation and focused UI state checks. |
| One category editor with explicit Add/Remove | Prompt-builder renderer and focused rendering/composition tests. |
| Actual selected-content summary | Prompt-builder/composition helpers and inclusion regression cases. |
| Current inputs versus a captured build record | Wizard preview state, stale-input and manual-edit cases. |
| Existing recovery and data boundaries | Full local regression, source integrity and package checks. |

The [v0.11 validation](../reviews/v0.11/validation.json) records **287 passing Node tests, eight passing Python integrity tests and 70 script syntax checks**, with a verified 32-file ZIP, unchanged reference data/ranking policy and preserved historical packages. The browser runner was maintained and syntax-checked only; the v0.10 scenarios are retained as unexecuted legacy cases pending adaptation. The connected Chrome URL policy blocks extension-page inspection; no alternate browser route is used. Installed dialog layout, focus, keyboard/caret, narrow display/zoom, clipboard, live capture, first-time comprehension and prompt/answer benefit remain unobserved or blocked. Automated checks do not establish those outcomes.

These changes follow EXPL-02/03/08 and IMPL-02/08 in the [new context package](../codex/librarian-reference/README.md): keep ordinary explanations small, reuse editors, explain current state truthfully and distinguish implementation from benefit evidence. Original context documents remain unchanged.

## Update and manual retest

Save any edited prompt before updating, because reloading clears the page session. Update the loaded files, reload the extension and open a fresh wizard tab showing **PROTOTYPE 0.11.0**. The shareable build is `dist/ai-librarian-0.11.0.zip`.

1. Review the example repeatedly, including after visiting a later finding. Confirm fresh Review starts at point 1, and the optional form is not counted as another flagged point.
2. Choose **Add details**, select a category, type a distinctive detail, choose **Add detail**, then **Close** and Build. Check that the summary names the addition and its exact supplied text appears once in the proposal. Repeat with a suggested instruction whose wording you edit and select.
3. Open another category, type without Add, close and reopen the tools view. Confirm the draft value is retained but absent from composition. Add it deliberately, remove it, then rebuild; confirm the removed value remains editable but is omitted. For format, try the blank choice and an empty custom format; unfinished text must not be silently presented as included.
4. Change an added detail after building and inspect the stale record. Rebuild, then edit the preview manually and check that its inclusion record is identified as historical. Correct/reintroduce a real conflict directly in the preview and verify current availability remains independent of the historical summary.
5. Use wizard Undo after a build or Use. Check restored additions, selected edited instructions and answers. Load a different source with Cancel and then confirmed replacement, and test Start over. Cancellation must preserve work; confirmed replacement/reset clears unrelated form state. Complete the same path by keyboard and at narrow width/200 percent zoom, recording actual observations separately.
