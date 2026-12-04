# Group contribution integration · v0.16.6

## What was reused

The supplied `prompt-wizard-main.zip` contributed the browser-composer prefill idea and an initial implementation organized around destination metadata, a background handler and a self-contained injected filler. Its textarea native-setter and rich-editor input approach informed the adapted filler. Grok was also present in its destination list. Credit for that starting work belongs to the supplied group contribution; the ZIP contained no Git history that would independently establish individual line authorship.

The inspected archive's SHA-256 was `c95a1795972174168dfcb34ca8ff945a519e237867b3788907b9e58495d0eee7`. Against our known shared starting tree (`6bc210d`), 214 files were identical, nine changed and six added. The local classifier, model runtime, Mac model installers, workbooks and benchmark records were already shared; they are not new v0.16.6 integrations.

Our authoritative baseline for this adaptation was v0.16.5 at `74a27334994d4ffe527766988b9bd5182986217a`. The earlier source versions and supplied archive remain separate. The contribution was not merged wholesale, and its dormant hosted-provider helper and stale release package were not imported.

## How it fits our current architecture

| Component | Responsibility |
| --- | --- |
| `extension/core/browser-handoff.js` | Fixed service metadata and destination validation, retaining all seven existing services and adding Grok. No prompt-bearing URLs. |
| `extension/ui/browser-handoff.js` | Existing current-preview, clipboard, cancellation and recovery controls, with an explicit optional autofill action. Manual Copy & open stays the default. |
| `extension/core/chat-autofill.js` and `extension/background.js` | Wizard-authenticated extension-port operation, bounded opening/preparation, permission and destination checks, commit/cancel lifecycle. This port is a Chrome extension channel, not the native API companion. |
| `extension/fill.js` | Self-contained composer preparation, exact empty-field placement, interaction/cancellation cleanup and full-text verification. No Send, network, history collection or generic editable-field fallback. |
| `extension/core/site-reminder.js` | Existing opt-in launcher on the original seven sites, kept independent of the eight-service handoff registry so existing enabled settings survive upgrades. Turning it off withdraws those seven grants, not Grok autofill access; autofill never enables it. |

Preparation receives no prompt. Text is supplied only for the commit after the wizard verifies that its preview is still current. Operation state is transient, not a saved prompt history. Strict known start-page paths and site-specific selectors favor refusal and manual paste over writing into a resumed conversation or unrelated field.

The destination's own scripts can see placed text before submission. Optional host grants are persistent Chrome permissions until removed, not one-time authorizations. These boundaries are explained at the handoff and in the user guide; neither a fixed URL nor an empty box identifies the exact model behind a service.

Keeping the reminder's original seven-origin list separate is a compatibility safeguard: the new Grok handoff option does not invalidate an already enabled reminder. Turning off reminders withdraws the seven existing origins; it leaves a separately granted Grok autofill origin unchanged.

## What changed from the contributed approach

We retained our explicit handoff and exact-preview boundary instead of opening a modal after Use or substituting the original draft. The adaptation adds refusal for nonempty/ambiguous fields, cancellation and duplicate-operation controls, interaction/navigation checks, complete-text verification and accurate error recovery. A partial or uncertain result must not be reported as a complete placement. Existing destination text is not erased to make a failed attempt look successful.

No direct browser-key API flow, provider pricing claim or benchmark/model-family join was added. Our native credential and API approval architecture remains separate.

## Evidence to keep separate

Software tests should cover authenticated versus rejected messages, allowed destinations and redirects, permission denial, closed tabs, bounded waits, duplicate/retired jobs and commit ordering. Real-DOM fixtures should cover exact multi-line text, nonempty/ambiguous/hidden/wrong fields, late composers, user interaction, cancellation and framework rejection. Existing manual-handoff tests continue to cover clipboard failure, retry, source changes and Undo preservation.

Executed counts and package checks belong in [BUILD_STATUS](BUILD_STATUS.md) and their versioned records. A passing local fixture does not prove that a signed-in ChatGPT, Claude, Gemini, Copilot, Perplexity, DeepSeek, Qwen or Grok page currently accepts autofill. Rehearse each intended demo service, retaining **Copy & open** as the fallback. No live model-quality or usability improvement is claimed from this integration alone.
