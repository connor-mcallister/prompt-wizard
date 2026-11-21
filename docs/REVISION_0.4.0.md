# Revision 0.4.0 · Explain the breakdown without code

The previous interface exposed internal records under everyday menu labels. This pass changes the presentation while keeping the same local checks and evidence calculations.

## What people now see

| Question | Readable breakdown |
| --- | --- |
| Why was this part of my prompt flagged? | The matched wording, an explanation, a next step and the related guideline written out in words. Source references are secondary details. |
| How did you compare the models? | The task category, published result, weight, simple calculation, provisional fit-label rule and tie explanation. |
| Which version are you talking about? | A labeled model/version/settings description and the source date, without a configuration object. |
| Why was an option left out? | A table distinguishing a preference exclusion from missing matching evidence. Missing does not become a low score. |
| Where did this information come from? | Source cards with title, purpose, dates, coverage, links and limits. Frameworks and historical disclosures remain distinct from measured model results. |
| What changed in my prompt? | Supplied context, selected additions, actual recorded changes, before/after wording and whether the preview was edited afterwards. |

The raw record is retained behind a single **Technical data for developers · optional** disclosure. It starts closed and is unnecessary for the normal flow. Other breakdowns use ordinary text and tables, not JSON, status codes or property names.

Review and Generate focus the newly shown result for keyboard users. Use, Dismiss and Start over return to the draft. Unavailable Use/Copy actions explain why. Later sidebar steps remain disabled until there are results to inspect. Reduced-motion preferences are respected.

## AI is optional for the current scope

The core can run against the prepared document records without an API: selected rubric criteria become explicit checks, benchmark records support the documented comparison, and local templates compose reversible proposals. These explanations are built from the actual process record, so they do not need an AI-written justification.

Adding an arbitrary document does not automatically add a new capability. A person still needs to extract/review the relevant records and implement or approve their use. More flexible AI interpretation and wording could be added later; missing measurements, current product ratings and research findings cannot be supplied by an AI guess. See LOCAL_METHOD.md for the boundaries and proposed evaluation tasks.

## Update and check

Reload AI Librarian on `chrome://extensions`, then open a fresh wizard tab. Confirm **PROTOTYPE 0.4.0**. If using an extracted copy rather than the workspace's extension folder, update that folder from `dist/ai-librarian-0.4.0.zip` first.

Ask a group member who has not read the code to:

1. Review the example and explain the interpreted task in their own words.
2. Open **Why was this flagged?** and say which wording caused the flag, what change is proposed and which reference supports the check.
3. Open **Why these options?** and explain what contributed to the ranking and what did not.
4. Find the exact compared version, source date and original published result without opening developer data.
5. Try an excluded family or an unsupported task; distinguish “not included” from “not enough evidence” and a genuine low score.
6. Generate a revision and open **What changed, and why?**. Compare the actual before/after text and identify any manual edits.
7. Use only the keyboard to Review, read results, Generate, Use and Start over. Check that focus moves appropriately and blocked actions have a visible explanation.
8. Confirm ordinary breakdowns remain readable with technical data closed. Open/close that developer view separately, then Start over and confirm session text is removed while saved preferences remain.

Record observed confusion, missed source/limit information, severity and proposed changes. These tasks are proposed; no nontechnical-user study, heuristic findings, reduced mental workload or grade is claimed. Node tests verify explanation content/rendering/structure, not actual Chrome layout. New installed-browser testing is pending under the connected browser's extension-page restriction.
