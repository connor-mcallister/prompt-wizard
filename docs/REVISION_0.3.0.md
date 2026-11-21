# Revision 0.3.0 · Explain the issue and respect the help boundary

The reported example contains three different things the analysis should distinguish: a real conflict between “suggest the smallest change” and “not explain how to fix it”; an explicit wish to do one's own work; and a performance snapshot that does not measure whether a model respects that learning boundary. Merely mentioning schoolwork is not enough to infer a hints-only preference.

## What changed

The main review now shows up to three priority findings. Each finding quotes the relevant input, explains the issue and proposes a next step. **Rubric basis & limits** opens the actual imported criterion definition/check, source link and workbook locator. The full analysis/check coverage and input record remain inspectable. Findings about staged context are computed only on manual Review or Generate; editing marks the existing analysis stale.

For the reported case, the local checks flag:

| Finding | Source lenses and meaning |
| --- | --- |
| Limited help conflicts with a fix request | HV-02/HV-05: clarify uncertain intent economically; HX-09: support correction; NN-05: prevent an unwanted change before commitment. |
| Keep the learning boundary visible | HV-04/HV-09, HX-04 and NIST-G07: proportionate assistance, collaborative refinement, relevance and human–AI configuration. These links guide the Librarian's response, rather than establish a prompt/model grade. |
| Coding scores do not assess this help style | HV-08/HX-02/NIST-C05: bound the advice and expose evidence limits. There is no supplied tutoring-quality or hint-compliance measurement. |

The flags are project rule interpretations of supplied prose. Framework links are **adapted design lenses**, not independent experimental findings, official prompt grades, completed product observations or a combined nine-source score. Proposed prompt edits still have untested effects.

## Resolve the conflict explicitly

**How much help should the prompt request?** offers four choices: keep wording pending resolution, find the problem without fixes, hints only, or allow a full explanation/fix. The original remains unchanged until Use.

With the reported template and an explicit diagnosis-only choice, the proposal replaces the competing Task request and generic debugging block. It asks for locating the problem while withholding replacement code and repair instructions. Hints-only additionally avoids revealing the exact bug. A full-help choice explicitly allows a fix in the proposal; it is never inferred from the academic setting. Every recognized replacement records its before/after text.

Unrecognized custom conflicting instructions stay intact and block Use/Copy. Correct them in the source and generate again, or edit the preview; preview edits are checked again for conflicts. These limited rules can still miss or misread complex language. The wizard does not solve the supplied function or claim the resulting prompt improves learning.

## Fewer choices together

- Task correction is behind one disclosure: seven task areas, each with 1–3 exact tasks. All existing backend task IDs remain reachable.
- Preset menus show up to six saved presets plus Neutral. Previous/Next browse without changing active settings; the active name remains visible even when browsing another page.
- The active support settings are summarized. Saving/managing preferences, ranking constraints and current-model identity are expandable. Family exclusions open in groups of four; the twenty-item model datalist is removed.
- Three findings and three suggestions lead the view; more are accessible on request. Material conflicts/evidence gaps remain in the main view.

Seven is a chosen UI budget for this prototype, not a claim that every person has a fixed short-term-memory capacity of seven or that the new layout has already reduced workload.

## Try this build

Reload AI Librarian on `chrome://extensions`, then open a fresh wizard tab. If using an extracted archive, update that folder from `dist/ai-librarian-0.3.0.zip` first. Confirm **PROTOTYPE 0.3.0** in the sidebar.

1. Paste the reported prompt and Review. Confirm conflict, learning-boundary and benchmark-gap findings, with source excerpts and rubric details. The code's actual bug/fix must not be disclosed by the Librarian.
2. Leave the help choice unresolved and Generate: Use/Copy should be blocked because the contradictory requests remain.
3. Choose **Find the problem only · no fixes**, then Generate. Inspect the Task/Selected instructions/Help boundary and before/after records. Supplied code/context must remain intact; no fix request should remain in recognized template text.
4. Use and Review that revision. The help conflict should disappear, and the debugging interpretation should remain correct despite negated explanation wording.
5. Repeat with hints-only, then deliberately allow full help. Confirm that the chosen mode is respected and the original is recoverable.
6. Add a contradictory repair request to the preview: Use/Copy should block again. Remove that request and confirm use is available when no local conflict remains.
7. Inspect grouped task choices and a library with more than seven presets. Paging must preserve active settings and unsaved changes. Check Reset clears analysis/context/proposals while retaining saved preferences.

The Node tests verify local analysis/composition/state/choice behavior; static checks verify markup/bindings. New installed UI and layout are not browser-verified because the user's connected browser blocks `chrome-extension://` inspection. Earlier browser screenshots/reports describe 0.1.0. Group heuristic review, measured cognitive load, intervention benefit and live capture verification remain separate pending work.
