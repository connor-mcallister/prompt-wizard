# Revision 0.16.4 · Continue in a browser chat

November 30, 2026. This edition adds a small browser handoff beside the finished preview. It retains the v0.16.3 heuristic fixes and keeps model routing separate from opening a website.

## How to use it

1. Review and refine your draft, then **Build revised prompt**.
2. Read or edit the preview. Choose **Open in an AI chat**.
3. Choose a service, then **Copy & open**. The wizard copies that exact valid preview and opens the service in a new browser tab.
4. Sign in if needed. If the site resumes an older conversation, choose **New chat**. Choose a model there if available, paste the prompt, review it and send when ready.

This route needs no API key, local model download or companion installation. Opening the website needs an internet connection and may require that service's account. It does not automatically paste, send a message, create an account or guarantee a blank conversation. The wizard's **Use this revision** action still means replacing the draft inside the wizard; the browser action leaves that workspace intact.

Seven destinations are available through one chooser; the page does not display seven additional controls. These are service websites, not guarantees about a specific model/version, subscription, price or published benchmark configuration.

| Service | Web destination | Public source check, November 30 |
| --- | --- | --- |
| ChatGPT | [ChatGPT](https://chatgpt.com/) | Public chat/sign-in page |
| Claude | [Claude](https://claude.ai/new) | App route returned a cookie screen; logged-in thread creation unobserved |
| Gemini | [Gemini](https://gemini.google.com/app) | Public sign-in screen |
| Microsoft Copilot | [Copilot](https://copilot.com/) | The [Microsoft address](https://copilot.microsoft.com/) redirects here |
| Perplexity | [Perplexity](https://www.perplexity.ai/) | Public app shell; logged-in interaction unobserved |
| DeepSeek | [DeepSeek Chat](https://chat.deepseek.com/) | Linked by the [official homepage](https://www.deepseek.com/); chat fetch returned 403, with no bypass attempted |
| Qwen | [Qwen Chat](https://chat.qwen.ai/) | Public chat/sign-in page |

The [destination-source record](../reviews/v0.16.4/destination-sources.json) preserves the scope of these checks. Account availability, login redirects, current page layout and model choices can change.

## Recovery and data handling

Browser handoff uses the same current-preview readiness, conflict and freshness checks as Use/Copy. A changed draft or missing clarification cannot silently become a browser handoff. The exact edited preview is the text copied; context and selected instructions reach it through the normal Build process.

If clipboard access is blocked, the dialog offers a manual copy route. If copying succeeds but opening fails, the message distinguishes those outcomes and supports deliberate recovery. Pending copying is checked again before opening so a closed/reset/discarded or changed preview cannot complete an old handoff. Opening the dialog or changing a service does not copy or open anything.

The extension opens a fixed HTTPS address. Prompt text is not placed in the URL, inserted into a website or submitted by the extension. After you paste, that service handles the text under its own policies. The feature needs no new manifest permission and does not save drafts, add prompt history, change the selected comparison model or call an API. Existing browser clipboard behavior still applies when you copy.

## Capture brings a draft in

**Capture draft** is a separate inbound action, currently implemented for **ChatGPT and Gemini only**. Type a draft in that site's message box without sending it, click the extension toolbar button in that tab, and then choose Capture draft in the wizard. It reads the visible composer once, leaves the source unchanged and does not import conversation history or identify the exact model.

The nine existing local capture checks passed during this review. They cover visible-editor selection, supported HTTPS hosts, explicit toolbar/source access, single capture, ambiguous/empty/missing editor recovery and unavailable tabs. They use fictional page/API fixtures. Actual live selectors and the installed Chrome permission lifecycle remain unverified. If capture fails, copy and paste the draft instead; outbound links do not expand Capture to the other five services.

## Verification and updating

Current execution totals and exact archive checks belong to [release validation](../reviews/v0.16.4/validation.json), [browser handoff checks](../reviews/v0.16.4/browser-handoff-validation.json), [Windows bundle checks](../reviews/v0.16.4/windows-install-validation.json) and [companion/preservation checks](../reviews/v0.16.4/api-validation.json). Controller and wizard fixtures do not establish installed layout, actual clipboard permissions, focus, screen-reader behavior, login success, site thread creation or successful model output.

**531 JavaScript tests, 8 Python integrity tests and 127 syntax checks passed.** This includes 17 new browser-handoff regressions. The extension package contains 60 exact files; the Windows bundle contains 64. The companion archives retain exact source/file-set and CRC verification, with Mac command executable bits checked separately from compilation.

No authenticated provider interaction, real prompt submission, local model inference, credential access or installation was performed. The existing extension-page browser restriction was not bypassed. Mac compilation retains its earlier unverified status. Earlier versions, original evaluation reports and saved source copies are preserved.

Copy any temporary work before updating. Replace the extracted folder if that is what Chrome loads, click **Reload** on the extension card and open a fresh wizard tab. Confirm **PROTOTYPE 0.16.4**. For a group rehearsal, use a fictional prompt, check that the copied text matches the edited preview, and observe the actual destination tab and manual paste before sending anything.
