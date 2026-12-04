# Optional AI help · Personal connections

**Start with ordinary review. Connect an AI service when you want extra help.**

The wizard's local checks, questions and prompt builder work without an account or API key. An optional personal connection adds more flexible interpretation, deeper suggestions and wording proposals. Every response stays a suggestion for you to review.

The home page separates **Set up local AI helpers** (**Runs on this computer**) from **Connect AI service**, the personal API connection described here. **Optional tools** opens extra prompt controls and explanations; it does not install either kind of AI help.

**Current edition: v0.16.8.** If you only want to continue with a finished prompt on ChatGPT, Claude, Gemini, Copilot, Perplexity, DeepSeek, Qwen or Grok, use **Open in an AI chat → Copy & open** beside the preview. Paste and send on that site; no API key, model download or companion is needed. The separate **Fill empty chat box** action can place a current preview after optional selected-site access; existing text or an uncertain field falls back to paste. It never presses Send. A service can access placed text before sending, and the browser site grant remains until removed. The optional **Site reminder** is a launcher setting under Review preferences, not an API connection. See [the README](../README.md) for these simpler routes.

## What you need

- The Chrome extension loaded from a folder you will keep.
- API access to **OpenAI**, **Google Gemini** or **Hicap**, including an available model and usage allowance.
- The optional **Prompt Wizard companion**, installed once on your computer.

Your API key is entered in the companion's own window. Do not paste it into a prompt, this project, a screenshot or a shared chat.

## Install the companion

The companion connects the extension to your computer's credential store. Chrome starts it when needed; you do not keep a terminal or local web server running.

### Windows

1. Extract the complete project or Windows setup download into a folder you will keep.
2. Open `chrome://extensions` and find **AI Librarian · Prompt Wizard**. Turn on **Developer mode** if needed and copy its **ID**.
3. Run **Install API companion (Windows).cmd** from the extracted folder. Supply that extension ID when asked.
4. Return to the wizard and choose **Connect AI service**. Allow Chrome's companion-app permission if requested.

The extension ID identifies the extension allowed to contact the companion. It is not your API key. Moving to a different unpacked extension folder can change the ID; repeat companion registration for the new ID if needed.

The installer uses Windows' built-in .NET Framework compiler and installs for the current Windows user. It does not install downloaded model weights or send a provider request. The companion is a class prototype, not an independently audited or code-signed product.

### Mac

1. Extract the complete project or companion download into a folder you will keep.
2. Copy the extension ID from the wizard's API setup or `chrome://extensions`.
3. Open **Install API companion (Mac).command** and enter that extension ID when asked.
4. Return to the wizard and choose **Connect AI service → Check connection setup**.

The Mac companion builds from Swift source and requires Apple's command-line developer tools once. If they are missing, the installer explains that requirement and stops. A teammate with those tools can prepare and test a Mac build for the demo. This route has not been compiled or executed on this Windows development machine.

## Make your first connection

1. Choose **Connect AI service** to open **AI assistance**.
2. Choose **Add a connection**. In the companion's separate window, select **OpenAI**, **Google Gemini** or **Hicap**, then enter a friendly name, an exact available model ID and your masked API key. For your own Hicap setup, select Hicap here; it is not baked into the shared release.
3. Save it. Saving establishes local credential storage; it does not prove that the provider accepts the key or that a selected model is available.
4. Choose that connection as your default. One connection can cover the complete review cycle. **Check connection setup** reads the local setup only; it does not make a paid test request.

Start with one connection and one model; leave advanced settings alone until a first deliberate request works. Everyone installs the same release, which contains no personal key, connection preset or account-specific model default. Saved connections belong to the current computer user, with only nonsecret selections in this Chrome extension. They do not travel to group members through Git or the release ZIP.

Use an exact model ID available to your account. A ChatGPT or Gemini website login/subscription is not an API key or an automatic API connection. Any eligible ChatGPT-linked API credits need to be activated for the API organization you use. [OpenAI API credits benefit](https://help.openai.com/en/articles/20001626-api-credits-benefit-for-eligible-chatgpt-subscriptions)

For direct Google Gemini access, create or select a Gemini API key in [Google AI Studio](https://aistudio.google.com/apikey), following [Google's key guidance](https://ai.google.dev/gemini-api/docs/api-key). Select **Google Gemini** in the companion; do not use a Hicap key for that connection.

Hicap uses its own key and gateway. Its supported model features can differ from the provider's native API. [Hicap developer setup](https://hicap.ai/for-developers)

| Service | Where to prepare your connection |
| --- | --- |
| **OpenAI** | Create a dedicated key in [API keys](https://platform.openai.com/api-keys), check your API billing allowance, and choose a supported ID from the [model documentation](https://developers.openai.com/api/docs/models). |
| **Google Gemini** | Use [Google AI Studio](https://aistudio.google.com/apikey) for your Gemini API key, and an exact model ID supported by your account. |
| **Hicap** | Use the [Hicap dashboard](https://platform.hicap.ai/) for your own key and its available model IDs. Check [developer setup](https://hicap.ai/for-developers) for its gateway instructions. |

Direct Anthropic/Claude API keys are not supported by this edition. A Hicap connection can request a Claude model only if that account and gateway actually offer it. The separate **Open in an AI chat → Claude** website link does not configure an API connection or verify which backend responds.

## Use extra AI help

Bring a draft and complete as much of the ordinary review as you find useful. Choose one kind of extra help:

| Help | What to expect |
| --- | --- |
| **Understand my request** | A suggested reading of your intent and focused questions where the request is unclear. |
| **Find ways to improve it** | Specific refinements connected to the supplied guidance and current findings. |
| **Suggest better wording** | A revised prompt proposal using your selected details and help boundaries. |

Choose **Preview request**, then inspect the destination, model and exact information to be sent. A separate **Send this request** action submits that request. Opening setup, adding a connection and changing settings do not submit your draft.

Feedback appears one point at a time with Back and Next. Answer useful questions, select any instructions you want to include, then choose **Keep these details**. A wording proposal can be placed in the existing editable preview with **Put this in the preview**; read it before choosing the usual Use or Copy action.

A response presenting the same required local task question retains that editor and answer role when kept; unrelated background questions do not supply missing intent. Build includes the kept answers and selected instructions once. If a provider paraphrases the task question, it remains an ordinary clarification, so the local task field may still need your answer. After API wording replaces a preview, **What changed, and why?** distinguishes the initial local Build from the current text rather than attributing every change to you.

If you change the draft, answers, additions, help boundary, model or connection, create a fresh request preview. A response based on earlier inputs should not replace current work. Wording proposals require your review and an explicit apply action; copying or using a local revision does not automatically submit it to an AI service.

Cancel stops waiting locally. A request already sent can still be processed and charged by the provider.

## Advanced · Different models for different steps

Most people can keep one connection for all three tasks. Choose **Advanced: use different models for each task** to select a different connection or model for interpretation, suggestions and rewriting.

- **One routing-service key:** reuse the same Hicap connection with different supported model IDs.
- **Separate personal keys:** add separate named connections, then select the connection for each task.
- **One default:** leave a task on the default connection when you do not need a special choice.

These are explicit choices of saved connection and supported model ID, not additional API privileges, automatic routing or extra browser-site access. A Hicap override reuses the saved Hicap credential; a direct Gemini request uses its separate Google connection. Automatic task-to-model routing remains separate work. Changing models does not change the wizard's core guidance: preserve the person's intent, ask about missing details, respect help boundaries, avoid inventing facts, explain recommendations and keep changes reviewable. Settings cannot eliminate a model's biases; the same examples still need comparison across models.

## Where your key and prompt go

The intended personal-connection path is:

**Wizard → installed companion → selected API service → response proposal.**

The companion keeps the key in **Windows Credential Manager** or **macOS Keychain**. The extension receives connection details, not the secret key. Keys must stay out of Chrome storage, prompts, exports, logs, Git and distribution ZIPs. The companion sends the key to the selected API service over HTTPS to authenticate requests; do not interpret local storage as "the key never leaves the computer." Direct Gemini calls go to Google's fixed API endpoint, not Hicap; Hicap calls use the gateway. Provider selection adds no browser key field or arbitrary-endpoint setting.

This personal mode does not route keys or prompts through the project authors' servers. With Hicap, Hicap receives the prompt and forwards inference content to its selected model backend. Provider retention and logging policies still apply; the app cannot promise zero retention across every model. [Hicap data handling](https://docs.hicap.ai/faq)

Operating-system storage reduces exposure without protecting against every compromised device or account. You can remove a saved connection. If you suspect a key was exposed, revoke it at the provider too; deleting a local connection does not revoke the provider's key.

## Keep usage predictable

The companion starts with **20 submitted attempts per UTC day across all saved connections**. Its connection window lets you change that personal allowance, including setting it to zero. The counter survives restarts. It permits one provider request at a time, bounds input and response sizes, and does not automatically retry a failed paid request. Failed or cancelled attempts can still consume allowance because the provider may have received them.

A local request allowance is an accident-prevention measure, not an account-wide dollar ceiling. Other apps and computers can use the same API account. Use a dedicated, restricted project key and provider spending controls where available. OpenAI distinguishes spend alerts from enforced limits and notes that enforcement can lag. [OpenAI spending controls](https://help.openai.com/en/articles/9186755-managing-projects-in-the-api-platform)

Do not put your own paid key in the shared extension to let a friend try it. For a demo on their computer, they can connect their own key. Owner-funded remote testing would need a separate service with centrally enforced allowances; that service is not part of this personal-key edition.

## Remove a connection or the companion

Remove a saved connection from **AI assistance** when you no longer want the companion to use its key. **Remove API companion (Windows).cmd** or **Remove API companion (Mac).command** offers removal of this companion and its saved keys/Chrome registration. Provider accounts and provider-issued keys remain active until you revoke them in the provider's dashboard.

## Before the demo

Source checks and simulated-provider tests do not establish a successful live connection, reliable model interpretation, or secure operation on every computer.

The recorded v0.16.5 release passed 567 JavaScript tests, 8 Python integrity tests and 133 syntax checks. API tests use fictional requests/responses; browser handoff and reminder tests also use simulated boundaries. Those totals do not establish real credential-store operation, provider billing behavior or Mac compilation. See [build status](BUILD_STATUS.md) and release validation.

Rehearse on the actual demo machine:

1. Confirm ordinary review still works with the companion missing or unavailable.
2. Install and connect using a dedicated test key; keep it out of recordings.
3. Submit one small fictional request deliberately and inspect the provider's usage dashboard.
4. Change the input while a request is pending and confirm its earlier proposal cannot overwrite the new work.
5. Try an invalid model or unavailable connection and confirm the draft remains editable.
6. Remove the connection and confirm it is no longer offered.

Record which platform, provider and model were actually tried. A successful connection is not evidence that every model or route works.
