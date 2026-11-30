# Revision 0.16.5 · A quiet, optional site reminder

November 30, 2026. This edition adds a small Librarian launcher on supported chat websites, available only after opting in. The v0.16.4 browser handoff and earlier prompt fixes remain available.

## Turn it on when useful

1. Open **Optional tools**, choose **More tools and references** if needed, then **Review preferences → Site reminder**.
2. Choose **Enable**, then approve Chrome's optional site-access request if you want the reminder.
3. On a supported chat page, choose the small **Librarian** button to open the wizard. It does not capture or review the page automatically.

The supported canonical sites are ChatGPT, Claude, Gemini, Microsoft Copilot, Perplexity, DeepSeek and Qwen, using the same seven destinations as browser handoff. Existing pages are updated where Chrome permits; otherwise reload that chat tab. Chrome's toolbar icon remains available with the reminder turned off.

The launcher is compact, near the lower-left corner and above typical bottom controls. It uses no motion, notifications, pop-ups, attention badges or typing-triggered prompts. It does not take focus on arrival. Actual placement still needs checking against each site's current layout; if it covers something, use **×** to hide it.

**× hides it for that loaded page.** It stays dismissed through single-page navigation and reinjection until a reload/new page. **Turn off** in the same settings disables it across sites, removes existing launchers and removes this feature's optional site grants. It does not remove downloaded local models or API credentials. If Chrome withdraws the required site access, the reminder stops and requires explicit re-enabling.

## What site access means

Displaying a button automatically on chat pages requires optional access to those origins. These are new optional declarations; the required permissions stay the same. Chrome's grant provides broader page capability than displaying a button, so the setting explains why access is requested. The reminder implementation creates its own isolated widget and does not read draft fields, conversation text or model selectors. It sends no page text to the wizard, a model or a server.

The preference stores only a boolean. Dismissal stays in the loaded page's isolated script memory. The launcher click sends an open request; the worker validates the sender's extension identity, frame, site, current preference and grants, and derives the source tab from the sender. A supplied arbitrary tab ID is not trusted. This opens the wizard, not a review or a captured prompt. Existing **Capture draft** remains a separate deliberate action supporting ChatGPT and Gemini only.

The implementation uses [Chrome optional permissions](https://developer.chrome.com/docs/extensions/reference/api/permissions) and [dynamic content scripts](https://developer.chrome.com/docs/extensions/develop/concepts/content-scripts). Optional grants are requested from the Enable action; startup and refresh do not request them. Unregistering affects future injection, so Turn off also removes already-mounted launchers. Permission withdrawal, late setup responses and duplicate injections receive separate guards.

## Verification and limits

Execution totals and package results belong to [release validation](../reviews/v0.16.5/validation.json), [reminder checks](../reviews/v0.16.5/site-reminder-validation.json), [Windows bundle checks](../reviews/v0.16.5/windows-install-validation.json) and [companion/preservation checks](../reviews/v0.16.5/api-validation.json). Tests use fictional Chrome APIs and in-memory page controls. They do not establish actual site layout, permission-dialog wording, screen-reader output or native keyboard/focus behavior.

**567 JavaScript tests, 8 Python integrity tests and 133 syntax checks passed.** Thirty-six new regressions cover the opt-in manager, background authorization, settings and widget. The extension ZIP has 63 exact files and the Windows bundle has 67. Archive CRC, exact source/file sets and Mac command executable bits are verified separately from native installation or compilation.

No real chat-site permission was granted during implementation. No signed-in page, prompt capture, model inference, API key, provider request or installation was used. The existing extension-page browser restriction was not bypassed. Mac compilation and the previous live Capture/API verification limits remain unchanged.

For a group check, copy temporary wizard work, update/reload the extension, and open a fresh wizard tab showing **PROTOTYPE 0.16.5**. Confirm no reminder appears before opting in. Enable it, check the small launcher on a chat page, hide it, navigate within that site and confirm it stays hidden. Reload to show it again. Click it and confirm the wizard opens without importing text. Turn it off and confirm it disappears from existing tabs and does not return after reload. Check the lower corner and keyboard navigation on the presentation computer.

## Documentation and tutorial refresh · November 30

Current specifications, setup/team guides, the class walkthrough and manual testing checklist are aligned with v0.16.5. The six-step Quick tour, in-page help, Windows INSTALL guide and companion START guide now distinguish Capture, browser handoff, the quiet reminder, local model downloads and personal API assistance. Existing tour dismissal remains remembered; use **Quick tour** to replay it.

This is a copy/documentation refresh of v0.16.5, with no new product behavior or version bump. Current-version downloads are rebuilt to carry the updated tutorial and setup text. The original v0.16.5 receipt and archive hashes are pinned in the [documentation baseline](../reviews/v0.16.5/documentation-2026-11-30/baseline.json); the earlier dated saved copy retains the original files. [Documentation verification](../reviews/v0.16.5/documentation-2026-11-30/verification.json) records the refresh. Historical release/evaluation records and research definitions remain historical.
