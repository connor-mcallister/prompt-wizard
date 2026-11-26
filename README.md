![A green book and the three steps: Draft, Refine, Preview.](docs/assets/readme-banner.svg)

# AI Librarian · Prompt Wizard

**Bring a rough request. Find a clearer way to ask.**

Spot missing details, untangle conflicting instructions, and shape a prompt you can review, edit and copy. The wizard guides you through one point at a time. You decide what stays.

**Chrome extension** · **Works offline** · **No API key needed** · **Class prototype v0.13.1**

[Get started](#get-started) · [Try the demo](#try-the-demo) · [Review with your group](#review-with-your-group)

| Draft | Refine | Preview |
| --- | --- | --- |
| Bring your request or choose an example. | Consider a question, clarification or conflict. | Read, edit and copy your chosen wording. |

## Get started

All you need is Chrome and the project folder. On Windows, the [Windows setup ZIP](dist/prompt-wizard-windows-0.13.1.zip) includes the extension, optional model installers and a short INSTALL.txt guide.

1. **Download the project.** Extract it first if you received a ZIP.
2. **Open Chrome's extensions page:** `chrome://extensions`.
3. Turn on **Developer mode**, choose **Load unpacked**, and select the project's **`extension` folder**—the one containing `manifest.json`.
4. Open **AI Librarian · Prompt Wizard** from Chrome's extensions menu. Pin it for easy access.
5. Check that the sidebar shows **PROTOTYPE 0.13.1**.

No coding setup or API account is required. For an extension-only ZIP from `dist/`, select its extracted folder containing `manifest.json` instead.

> **Start simple.** Choose **Beginner**. **Intermediate** and **Experienced** add explanation; the checks stay the same. **Why this point?** and **More tools and references** are always available.

### Optional local models

The ordinary review works immediately. Two optional models add a task-category suggestion and a separate **Suggest better wording** proposal. After a one-time download, they run locally.

**On Windows:** extract the whole project ZIP first, then double-click **Install model (Windows).cmd** in the project folder to download the small task model (about 23 MB). No Node, Python or administrator setup is needed. Reload the extension at `chrome://extensions`, open a fresh wizard tab and tick **Also suggest the task with the local model** before reviewing.

For the optional writing feature, use **Install writing model (Windows).cmd** instead (about 0.5 GB). These helpers download model files; load the Chrome extension using **Get started** above if it is not installed yet. You choose whether to run a model and accept its suggestion. Follow the [model setup guide](docs/LOCAL_CLASSIFIER_SETUP.md) for Mac instructions and more detail. Real writing-model quality is still unverified; always read its proposal.

## Try the demo

Allow about five minutes. A useful introduction for the class:

> “The wizard helps us decide what to ask. We inspect its suggestions and choose what to keep.”

### 1 · Draft — choose something to practice

Choose **Try an example → Code → Untangle conflicting instructions → Use this example**, then **Review my prompt**.

Choose a guidance level, briefly show how another level changes the explanation, then return to **Beginner**. Loading alone does not run a review.

### 2 · Refine — make your choices

1. **See the issue.** Choose **Show the problem** and find the competing hints-only and corrected-code requests. **Edit this part** offers a manual route; for now, choose **Close**.
2. **Add useful context.** Choose **Add details → Tailor it to the reader**. Enter **“A beginner Java student. Use plain language.”** Choose **Add detail → Close**. The inclusion summary shows what will enter the preview; typing without Add leaves a new detail out.
3. **Choose the help you want.** Select **Help me resolve it → Hints only**. The preview removes the recognized corrected-code request; the original draft stays unchanged.

### 3 · Preview — check it before you use it

In **Full revised prompt**, replace the contradictory word-limit sentence with:

> Keep the response under 200 words.

**Make manual edits last.** **Build revised prompt** regenerates from the draft and added details, so building again can replace preview edits.

Choose **Copy revision** and paste into a text editor to finish the demo.

| Choose… | What happens |
| --- | --- |
| **Copy revision** | Copies the exact preview; your draft stays unchanged. |
| **Use this revision** | Replaces the draft inside the wizard and supports Undo. |

Neither action sends a prompt to an AI service. The example intentionally omits code, so other advisory questions can remain.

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

Local wording rules and model suggestions can miss or misread a request; a quiet review is not a quality or safety grade. Optional MiniLM task classification and Qwen writing assistance are connected locally when their model files are installed. Remote LLM/API assistance is still planned. No API keys are collected.

Looking for more detail?

- [Technical guide](docs/TECHNICAL_GUIDE.md) — development, capture, preferences and evidence.
- [Release notes](docs/REVISION_0.13.1.md) — current changes and manual checks.
- [Build status](docs/BUILD_STATUS.md) — what has been checked and what remains unverified.
- [BERT and API plan](docs/CLASSIFIER_AND_API_PLAN.md) — the proposed next stage.
