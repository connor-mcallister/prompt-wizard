# Revision 0.5.0 · Heuristic review and recovery

Version 0.5.0 implements changes for all 14 findings from the [v0.4 heuristic inspection](HEURISTIC_REVIEW_V0.4.md): three severity 3, ten severity 2 and one severity 1. The review focused on someone who has not read the code. It used AI-assisted expert code/presentation-model inspection, pure-function execution and three independent agent perspectives against the supplied rubric definitions. It was not a review by three humans, a participant study or an installed-browser pass.

The review accounts for all 167 supplied definitions: Horvitz 12, HAX 18, Nielsen 10, NIST 19, TrustLLM 8 and FMTI 100. It records applicability and evidence limits rather than treating all definitions as product ratings. The [main report](HEURISTIC_REVIEW_V0.4.md) and [coverage records](HEURISTIC_EVALUATION.md) retain the baseline results, issue mappings and verification scope.

## What changed

- **Recovery covers the workspace.** Undo restores the draft, added context, answers, selected additions and proposal state for up to 20 wizard actions. The interface explains that native browser Undo, such as Ctrl+Z, handles typed edits. Returning Home preserves the draft. Start over asks before clearing existing work; a confirmed reset also clears Undo history.
- **A replacement draft starts with its own context.** Loading an example or capturing a new source asks before replacing existing work and clears the prior draft's added context. Undo can restore the previous workspace. This keeps unrelated instructions from silently carrying into a new prompt.
- **Older comparisons are visible where they matter.** Model and evidence views show a stale-result notice and a Review action after relevant inputs change. The last Review's settings and excluded families stay adjacent to its results. Source cards separate the latest prompt analysis from the last model comparison; Generate checks prompt feedback without silently reranking models.
- **The evidence explanation matches the calculation.** Unsupported tasks explicitly say that the supplied snapshot lacks a suitable numerical comparison and offer ways to continue. Unranked models are accounted for. Supported comparisons explain exact versions, the best whole version per family, the top-three-family shortlist and ties at the cutoff. The family table gives the actual selection reasons without inventing model strengths.
- **Controls explain their scope.** Editing the task description changes its label; the selected task determines the benchmark category. Analysis labels use ordinary wording for the amount of help and doing your own work. Non-debugging prompts use a general help boundary rather than bug-specific directions.
- **Dialogs and feedback are clearer.** Dialogs have accessible names and descriptions. Error feedback and focus recovery support cancellation and failed actions. These semantics have static checks; keyboard and assistive-technology behavior still need direct observation.

The local method still runs without an API. It applies prepared guideline records, benchmark data and implemented checks from the supplied documents. It does not automatically understand every source document or use all 167 criteria as automatic prompt detectors. The review does not establish better prompts, improved learning, validated fit bands or current consumer-model access.

## Update the installed prototype

Use the workspace's `extension` folder or extract `dist/ai-librarian-0.5.0.zip`, which contains 16 extension files. Open `chrome://extensions` in Chrome, Reload the existing extension, then open a fresh wizard tab. If the installation points at an extracted archive, replace that folder's files first. The sidebar should show **PROTOTYPE 0.5.0**. Existing wizard tabs can retain older code.

The historical `dist/ai-librarian-0.4.0.zip` remains unchanged with 15 files and its recorded 103 Node checks. Current automated execution counts and packaging results are recorded in [Build status](BUILD_STATUS.md) and the [review report](HEURISTIC_REVIEW_V0.4.md).

## Proposed manual retest

These are pending checks, not observations already made. The connected Chrome policy blocks extension-page inspection; no alternate browser was used. Record the build, Chrome version, exact state and actual result for each check. Use fictional drafts.

1. Load an example, add context and answers, select an instruction and generate a revision. Apply it, Undo, discard a proposal and Undo again. Check that the draft, context and proposal return together. Type in a text field and use Ctrl+Z to check the separate native editing behavior.
2. Return Home and reopen the draft. Try Start over, cancel, then confirm. Check that cancelling preserves work, confirming clears session content and Undo history, and saved preferences remain. Try replacing work with an example or fresh capture; cancel first, then accept and check that old context is cleared. Undo the replacement.
3. Review a debugging draft, edit its wording or settings and open both model and evidence views. Check the local stale notice, preserved comparison settings/exclusions and Review action. Generate a revision and distinguish updated prompt-feedback sources from the last model Review's sources. Review again and check that the comparison updates.
4. Review a writing or code-explanation prompt. Check that missing task evidence has a plain explanation and practical continuation options. Then review a supported debugging prompt, inspect exact-version and family-selection tables, and verify that tied positions match the shortlist. Change the task description and check that its label-only scope is clear.
5. Use the keyboard to open, complete and cancel named dialogs. Check visible focus and where it returns. Exercise an empty required name, failed clipboard access and unavailable capture; check that the message and recovery step are understandable. Observe screen-reader announcements with an actual reader if available; static semantics alone are insufficient.
6. Repeat the README's separate live ChatGPT/Gemini capture checklist. Confirm one deliberate composer read, unchanged wizard snapshots after source edits, recoverable empty/ambiguous/closed sources and an unknown exact model unless explicitly entered.

The proposed [human group walkthroughs and finding template](HEURISTIC_EVALUATION.md) remain available for a later review. Keep human observations, browser execution, automated checks and recommendation-quality evidence distinct in the follow-up report.
