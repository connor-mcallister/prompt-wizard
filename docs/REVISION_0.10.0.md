# Revision 0.10.0 · Start at the first point and shape the prompt

Version 0.10 fixes reviews that sometimes opened at point 2 or 3 and adds the missing optional form for general prompt improvements. The local analysis, editable preview and optional task-specific instructions remain available without an API.

## Review starts at the first recommendation

The earlier review renderer could select a clarification before the current analysis had installed its higher-priority findings. When the final list appeared, that clarification remained selected farther down the list. The school-project example could therefore open at point 3 even though no navigation had occurred.

The current analysis and questions are now installed together before the guided cards are rendered. A fresh Review explicitly starts at the first point in the final ordered list. Build and Undo retain a deliberately visited point when it still exists; if it has disappeared, navigation falls back to an available point. Moving with Back and Next still does not resolve a finding, recheck inputs, or change a draft.

## Optional form for general prompt improvements

The final guided point, **Shape your prompt**, offers seven choices. **Choose optional prompt details** opens the same form directly; it does not create a second editor.

| Choice | Detail it asks for |
| --- | --- |
| Clarify the goal | What the prompt should help accomplish. |
| Add useful background | Relevant facts, material or previous attempts. |
| Tailor it to the reader | Audience, knowledge level or style. |
| Choose the answer format | Bullet points, numbered steps, a table, short paragraphs, one question at a time, or a supplied custom format. |
| Set limits and boundaries | Required content, exclusions, limits or details to preserve. |
| Describe a useful result | How the person will check whether the response meets the goal. |
| Ask for evidence | Appropriate sources, dates and handling of uncertainty. |

Selecting a choice reveals its relevant field. Goal and background reuse the existing editors. Other details become clearly labeled selected instructions in the proposal. Known formats add only the instruction explicitly chosen; a custom format needs the person's own detail. Placeholder examples never become supplied information.

The form starts with nothing selected. Only selected choices with usable content enter the next proposal. Turning a choice off omits its content while retaining the editable value for this session. Selecting it again restores that value. The selected state and values survive Build and wizard Undo; a confirmed new source, Start over, or page-session clearing removes them. No prompt-bearing form data is saved as a preference or sent remotely.

Build remains available before the final optional point. The existing **Extra refinements** disclosure also remains optional: its task-specific instruction blocks can be inspected, edited and selected independently. A person can use either form of assistance, both, or neither.

## Preserved boundaries and verification

This release changes presentation, state installation and optional composition inputs. It retains **47 local checks, 13 task profiles and all 167 source criterion identities**. The supplied reference snapshot and numerical ranking policy are unchanged. General advice and selected detail do not add a model score or establish a better prompt. The local rules still may miss or misinterpret wording, and supplied facts are not independently verified.

The current missing-task, actual help-conflict, empty-preview and stale-input guards remain. Directly editing the preview continues to update its current conflict availability. Use and Copy consume the exact edited preview; Build rechecks supplied inputs without silently reranking the last Review's model comparison.

The changes follow the new context package's [EXPL-02 / EXPL-08](../codex/librarian-reference/02_EXPLANATIONS_AND_USER_CONTROL.md) requirements for one answer home and state-specific recovery, and [IMPL-02 / IMPL-08](../codex/librarian-reference/05_IMPLEMENTATION_PLAN_AND_EVIDENCE.md) for reusing controls and reporting verification honestly. The new general-choice form is optional. It does not introduce a mandatory questionnaire or alter the original context documents.

| Implementation | Local verification location |
| --- | --- |
| First-point selection and ordered review installation | `extension/wizard.js`; `tests/review-start.test.mjs`. |
| Seven general choices and selected-only composition | `extension/core/prompt-builder.js`; `tests/prompt-builder.test.mjs`. |
| Conditional fields and reuse of the existing goal/background controls | `extension/ui/prompt-builder.js` and the current wizard integration; focused semantic rendering checks. |
| Retained state, new-source clearing and preview safeguards | Current workflow, composition and revision-session regression suites. |

The [v0.10 validation](../reviews/v0.10/validation.json) records **273 passing Node tests, eight passing Python integrity tests and 66 script syntax checks**, plus CRC, exact-file and version checks for the 30-file ZIP. Source data, ranking policy and historical packages remain unchanged. The connected Chrome's URL policy blocks extension-page inspection. No browser execution or alternate browser route is claimed for this release. Installed layout, keyboard/caret behavior, clipboard, capture and first-time comprehension remain unobserved or blocked. Passing local checks does not establish improved prompt quality or downstream answer quality.

No API provider, recipient, credential or remote call is added. Offline operation remains independent of any future integration.

## Update and manual retest

Copy any edited prompt before updating, since reloading clears the page session. Update the loaded extension files, reload it, and open a fresh wizard tab showing **PROTOTYPE 0.10.0**. The shareable build is `dist/ai-librarian-0.10.0.zip`.

1. Load the school-project example and Review several times, including after navigating to a later point. Confirm every fresh Review starts at point 1 and shows the first ordered recommendation. Build and Undo should retain an intentionally visited point when it remains in the new list.
2. Open **Choose optional prompt details**, or reach **Shape your prompt** with Next. Select goal, audience and format. Confirm the relevant fields appear, entered values survive Back/Next, and goal/background each have one editor.
3. Supply distinct details, turn one selected choice off, and Build. Confirm the selected details appear once, the deselected detail and placeholder examples are absent, and the exact edited preview remains the text Use/Copy consumes. Reopen the form and confirm the deselected value remains available to edit or select again.
4. Change a choice and rebuild, then use wizard Undo. Confirm its earlier selection and details return. Load a different source, first cancelling replacement and then confirming it; cancellation should preserve the current work, while a confirmed replacement or Start over should clear the optional form for the new draft.
