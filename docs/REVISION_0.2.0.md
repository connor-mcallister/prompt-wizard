# Revision 0.2.0 · Complete prompt proposals

The reported behavior was real: the first version's clarification button only appended `Additional context: <answer>`. It had no step that composed a complete new prompt. Version 0.2.0 adds that step while keeping the local baseline, selective changes and original/Undo controls.

## Update the installed extension

1. Open `chrome://extensions` in Chrome and find AI Librarian.
2. If you loaded `C:\dev\Prompt Wizard\extension`, click **Reload** on its extension card. If you loaded an extracted archive elsewhere, replace that folder with the contents of `dist/ai-librarian-0.2.0.zip` first.
3. Open a fresh wizard from the toolbar. Existing wizard tabs can retain old JavaScript. Keep any text you need before closing them; prompts are session-only.
4. Confirm the sidebar says **PROTOTYPE 0.2.0**. Under Review & refine, look for **Build the full revised prompt** and **Generate revised prompt**.

## Try the reported case

Paste either the original short request or the already appended version:

```text
okay, can you give me a draft prompt to send to the wizard?

Additional context: i am working within codex on the AI librarian plugin!
```

Press Review, then Generate revised prompt. The local composer recovers the legacy context and produces one full proposal:

```text
Task:
Draft a prompt I can submit to the wizard.

Context:
i am working within codex on the AI librarian plugin!

Output:
Return one self-contained, ready-to-copy prompt that uses the context above. If the prompt's intended task is unclear, ask one focused question before drafting it.
```

That input identifies the project and a destination, but does not specify the task the requested prompt should accomplish. The wizard shows a purpose question rather than inferring that the user wants code implementation, a test plan or a model comparison. For example, deliberately enter **Ask for a step-by-step test plan for the plugin's review flow** as the goal (or answer the purpose question), then generate again. The supplied outcome appears in the complete proposal and the missing-purpose condition is removed.

For a substantive task prompt, the composer preserves the task/code/source text and combines it with context and selected edited instructions. It lightly converts supported conversational openings to direct instructions. It is a local template system, not an API-backed paraphraser; the resulting wording remains a proposal to evaluate.

## Controls to verify manually

- Typing answers, context or a goal leaves the source draft unchanged. Staged answers remain visible/removable across Review.
- Generate creates a separate full preview from current inputs; only checked additions enter. The original remains available.
- Edit the preview, then Copy revision: it copies the full edited preview. Copy current draft remains separate.
- Change context, the source draft, task correction or a selected addition: the old proposal becomes stale and Use/Copy are disabled until regeneration.
- Use this revision replaces the editable draft only after the explicit click. It clears consumed context/answers/selections, leaves the original intact, and marks recommendations for another manual Review.
- Undo and Restore original recover the earlier wording. Generate/Use do not submit to a website or call an AI service.
- Regenerating an adopted structured prompt does not multiply context or selected instructions. A newly supplied purpose updates recognized generated output; custom edited output remains intact.
- Reset/reload clears prompt, candidate, answers and the composition record. Saved preference presets remain local and do not contain any of these texts.

## Verification limits

The Node tests exercise the exact reported case, purpose clarification, repeated generation, selected-only instructions, protected code/quotes/negation, stale proposal state, exact edited consumption and reset. Syntax checks and archive checks cover delivery. The connected Chrome extension permits HTTP/HTTPS browser control but blocks observing the installed `chrome-extension://` wizard, so the new installed UI and layout were not browser-tested in this revision. Historical browser reports/screenshots belong to 0.1.0. No remote provider, new benchmark evidence or evaluated prompt benefit is claimed.
