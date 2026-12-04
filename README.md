![A green book and the three steps: Draft, Refine, Preview.](docs/assets/readme-banner.svg)

# AI Librarian · Prompt Wizard

**Bring a rough request. Find a clearer way to ask.**

Spot missing details, untangle conflicting instructions, and shape a prompt you can review, edit and copy. The wizard guides you through one point at a time. You decide what stays.

Drafts and previews are temporary. Copy anything you want to keep before closing or reloading the wizard tab.

**Chrome extension** · **Review works offline** · **Optional personal AI connection** · **Class prototype v0.16.8**

[Get started](#get-started) · [Try the demo](#try-the-demo) · [Review with your group](#review-with-your-group)

| Draft | Refine | Preview |
| --- | --- | --- |
| Bring your request or choose an example. | Consider a question, clarification or conflict. | Read, edit and copy your chosen wording. |

## Get started

Load this working draft's `extension` folder in Chrome. The included Windows and Mac helpers are optional. [VERSION_HISTORY.txt](VERSION_HISTORY.txt) summarizes the earlier releases.

1. **Download the project.** Extract it first if you received a ZIP.
2. **Open Chrome's extensions page:** `chrome://extensions`.
3. Turn on **Developer mode**, choose **Load unpacked**, and select the project's **`extension` folder**—the one containing `manifest.json`.
4. Open **AI Librarian · Prompt Wizard** from Chrome's extensions menu. Pin it for easy access.
5. Check that the sidebar shows **PROTOTYPE 0.16.8**.

No coding setup or API account is required for ordinary review.

> **Start simple.** Choose **Beginner**. **Intermediate** and **Experienced** add explanation; the checks stay the same. **Why this point?** and deeper tools remain available at every level.

### What needs setup?

| What you want to do | What you need |
| --- | --- |
| Review, refine and build a prompt | Nothing extra; works offline. |
| Copy a prompt and open a browser chat | Internet and the chosen site's access; no API key or helper. You paste and send there. |
| Fill an empty chat box for me | Optional selected-site access through **Fill empty chat box**. You inspect the placed text and send it yourself. |
| Show the quiet Librarian reminder on chat sites | Optional site access through **Site reminder → Enable**. Starts off; no API key or model download. |
| Use local task or wording suggestions | Optional model downloads through **Set up local AI helpers**. |
| Ask an API service for feedback inside the wizard | Your API key, the companion and **Connect AI service** setup. Each send is deliberate and may cost credits. |

### Take a quick tour

New here? Choose **Start tour** when **A quick look around?** appears, or use **Quick tour** in the header whenever you want a refresher.

Six small pop-ups point out your draft, local review, refinements, the revised-prompt preview, optional tools and optional AI features. Use **Back** and **Next**, then **Finish tour**. **Not now**, **Skip tour** or **Escape** lets you leave at any point. The invitation remembers that choice; **Start over** does not make it appear again.

The tour shows where features fit without changing your draft, loading an example, running a review, downloading models or sending an API request. If Refine or Preview is not open yet, the tour explains that upcoming stage instead. You choose when to try it.

### Set up local AI helpers · optional

Basic review is ready immediately. **No local server, terminal, Node, Python or API key is needed to use the plugin.**

1. On the home page, choose **Set up local AI helpers**. The description **Runs on this computer** distinguishes these downloads from **Optional tools**, which holds extra controls and explanations.
2. Download **Understand the task** (about 23 MB) for task suggestions. The separate **Suggest better wording** download is optional and larger (about 0.5 GB).
3. If Chrome asks, allow access to the model download sites. Keep the wizard tab open until it finishes. Return to your draft; no reload is needed after this setup. The extension declares its model-storage allowance during installation.

Downloads come from Hugging Face and stay in this extension's Chrome storage. Your prompt is not sent. You can cancel, retry or remove browser downloads in the same setup area. Once downloaded, model use works offline. Suggestions still need your review; model quality and speed remain experimental.

The [setup guide](docs/LOCAL_CLASSIFIER_SETUP.md) covers details and the older Windows/Mac file installers, which remain an alternative.

If the writing helper is missing when you ask for **Suggest better wording**, the **Add the local writing helper** message includes **Set up local AI helpers**. That button opens the writing-model setup card. You still choose **Download**; opening setup does not start a download or change your preview. After installation, return and request the wording suggestion again.

### Connect your own AI service · optional

Want more flexible feedback? Choose **Connect AI service**. A small companion app handles your personal OpenAI, Google Gemini or Hicap key through your computer's credential store. One connection can cover all three tasks: **Understand my request**, **Find ways to improve it**, and **Suggest better wording**.

Choose **Preview request** to inspect what will be shared, then **Send this request** when ready. Feedback stays a proposal. Advanced users can choose a different connection or model for each task; ordinary review still works with no connection.

Everyone uses the same release. On a fresh install, choose **Add a connection**, select **OpenAI**, **Google Gemini** or **Hicap**, and start with one available model. Your own Hicap choice is saved locally; it does not create a different shared version or preconfigure teammates. Keys and personal connection choices are not embedded in the download.

The companion needs a one-time installation. Keys are entered in its own window and are not returned to the extension. API mode sends the approved prompt information to the selected service and can incur provider charges. [Set up a personal connection](docs/API_SETUP.md).

## Try the demo

Allow about five minutes. A useful introduction for the class:

> “The wizard helps us decide what to ask. We inspect its suggestions and choose what to keep.”

### 1 · Draft — choose something to practice

Choose **Try an example → Code → Choose hints or a full answer**. Read what the example practices; **Show preview** reveals its draft if you want to inspect it. Choose **Use this example**, then **Review my prompt**. The combined multi-conflict debugging draft remains available as **Combined practice: conflicting instructions**.

Choose a guidance level, briefly show how another level changes the explanation, then return to **Beginner**. Loading alone does not run a review.

### 2 · Refine — make your choices

1. **See the issue.** Choose **Show the problem** and find the competing hints-only and corrected-code requests. **Edit this part** offers a manual route; for now, choose **Close**.
2. **Add useful context.** Choose **Add details → Tailor it to the reader**. Enter **“A beginner JavaScript student. Use plain language.”** Choose **Add detail → Close**. The inclusion summary shows what will enter the preview; typing without Add leaves a new detail out.
3. **Choose the help you want.** Select **Help me resolve it → Hints only**. The preview removes the recognized corrected-code request; the original draft stays unchanged.

### 3 · Preview — check it before you use it

In **Full revised prompt**, try adding a wording preference, such as:

> Use plain language when offering each hint.

To rehearse rebuild protection, change a draft detail, choose **Refine and rebuild** beside the preview, then choose **Build revised prompt**. **Keep editing** retains your exact preview. If you approve rebuilding, **Undo** can restore the previous preview.

Choose **Copy revision** and paste into a text editor to finish the demo. To continue in a browser chat, choose **Open in an AI chat**, select a service, then **Copy & open**. On that site, sign in if needed, choose **New chat** if it resumes an old conversation, and paste your prompt. Review it there before sending. No API key or companion installation is needed for this route.

| Choose… | What happens |
| --- | --- |
| **Copy revision** | Copies the exact preview; your draft stays unchanged. |
| **Use this revision** | Replaces the draft inside the wizard and supports Undo. |
| **Open in an AI chat** | Offers eight web services, including Grok and Qwen. **Copy & open** keeps manual paste; **Fill empty chat box** offers protected placement after optional site access. You send there. |

For less pasting, choose **Fill empty chat box** in that same dialog. Chrome may ask for access to the selected site. It opens a new tab and tries to place the exact current preview into one clearly identified, empty message box. Existing text, uncertain fields or page interaction stop the attempt; use **Copy & open** and paste instead. It never presses Send. Once text is placed, the site can access it even before you send. Site access stays granted until you remove it in Chrome; it is not a one-time permission. Real signed-in site compatibility still needs rehearsal.

These actions do not automatically submit a prompt to an AI service. Both browser routes use only the service address; neither puts prompt text in the link. You choose the actual model on that site. If copying is blocked, the dialog provides a manual copy route. The focused Code example supplies its code and behavior so you can practice the help-boundary choice. Other optional suggestions may remain; you do not need to answer every question to finish.

### Bring in a draft from a chat site

**Capture draft** brings an unsent draft into the wizard from **ChatGPT or Gemini only**. Type in that site's message box without sending, click this extension's toolbar button in that same tab, then choose **Capture draft** in the wizard. It reads the visible message box once. If capture is unavailable, copy and paste instead. Live capture still needs testing on the intended computer; the outbound service links do not add capture support for other sites.

### A quiet reminder on chat pages · optional

The reminder stays on the original seven sites; Grok is available for handoff/autofill only. Existing reminder settings stay compatible. Turning off the reminder withdraws those seven site grants, so autofill there may ask again; it does not remove Grok's separate autofill grant.

Want a small shortcut on those sites? Open **Optional tools**, choose **More tools and references** if needed, then **Review preferences → Site reminder → Enable**. Chrome asks for optional access to the seven existing supported chat sites. It starts off; ordinary review and the toolbar button work without enabling it.

The small **Librarian** button opens the wizard. It does not read your draft, start a review or submit anything. There are no pop-ups, animation or reminders triggered by typing. Its **×** hides it for that loaded page; it stays hidden through in-page navigation and reinjection until you reload. **Turn off** in the same settings removes the buttons and withdraws those seven site grants, so a later autofill there may ask for access again. Grok's independent autofill grant is unchanged.

## Review with your group

Try another example category or a fictional request of your own. As you explore, consider:

- Is the next step clear without someone explaining it?
- Does the final prompt keep the details and boundaries you chose?
- Where would you want more—or less—guidance?
- Did the tool flag something unnecessary or miss a real problem?

For feedback, include **version, guidance level, input, action, expected result and actual result**. Use fictional inputs in shared screenshots.

### Ready for the class demo?

Rehearse on the presentation computer. Check the version, text size and copying. The built-in example avoids dependence on a live ChatGPT or Gemini page.

> **Keep a copy.** Closing or reloading clears prompt work in that tab; saved review preferences remain. To update, replace the loaded files if needed, click **Reload** on the extension's Chrome card, and open a fresh wizard tab.

## Share the project

**Working on this draft?** Make changes in **Working Draft**. Keep **First Draft** and **Aishwarya Edit** as the supplied originals. [Save a dated draft](docs/SAVING_DRAFTS.md) before experimenting; the saved copy excludes the Git connection and downloaded models.

**Working on it together?** Use [GitHub Desktop](https://desktop.github.com/) to keep the folders intact and share changes. Each person clones the repository once, then pulls updates and commits and pushes their own changes. The [group workflow](docs/GROUP_WORKFLOW.md) walks through setup, the first upload and working on separate changes.

The project already includes a `.gitignore` for local output, temporary files and local credentials. Keep `extension/` intact, including its bundled `data/` folder. It contains everything Chrome needs to run the prototype.

**Just trying the tool?** Download the repository with **Code → Download ZIP**, extract it and follow **Get started** above. A private repository requires access from the owner. No coding setup is needed to use the extension.

## A few things to know

Local wording rules and model suggestions can miss or misread a request; a quiet review is not a quality or safety grade. Optional MiniLM task classification and Qwen writing assistance run locally when their model files are installed. Personal-key API assistance uses a separately installed companion; keys and prompts do not pass through the project authors' servers. Provider policies still apply, and local credential storage cannot guarantee protection against every compromised computer.

Live provider calls and installed companion behavior need a deliberate rehearsal on the demo computer. Simulated-provider checks do not establish model quality or a successful real connection. Do not share your paid API key in the project or demonstration recording.

Looking for more detail?

- [Technical guide](docs/TECHNICAL_GUIDE.md) — development, capture, preferences and evidence.
- [Personal API setup](docs/API_SETUP.md) — optional connections, sharing and usage limits.
- [Release notes](docs/REVISION_0.16.8.md) — preview protection, API recovery and keyboard improvements.
- [Group testing checklist](codex/PROMPT_WIZARD_TESTING_GUIDE.md) — current walkthroughs and a results template.
- [Build status](docs/BUILD_STATUS.md) — what has been checked and what remains unverified.
- [BERT and API design](docs/CLASSIFIER_AND_API_PLAN.md) — implementation boundaries and earlier planning.
