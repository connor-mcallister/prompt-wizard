# Interaction specification · Prompt Wizard v0.16.5

**Current implementation description · Updated November 30, 2026**

The Chrome extension supports a manual **Draft → Refine → Preview** workflow. Ordinary review uses local rules and the bundled reference data. Reading a draft, running a review, accepting wording, opening a site and submitting a prompt are separate choices. Start with [the README](README.md) for the user walkthrough.

## Main flow

1. **Bring a draft.** Paste text or choose **Try an example**. Seven task categories contain focused practice drafts; their purpose, action and observation appear before raw text is revealed with **Show preview**. **Use this example** explicitly loads the draft. Replacing existing work asks first and supports Undo.
2. **Review deliberately.** **Review my prompt** checks current inputs locally. A fresh Review starts at the first recommended point. Editing, opening tools or selecting a preset does not automatically rerun Review or send anything.
3. **Work through a point.** A flagged card explains the issue and places the answer field beside it. **Back** and **Next** navigate without pretending a question has been resolved. A bare “help” needs an intended task; skipping does not invent one. Optional details can be left blank when the task is already clear.
4. **Resolve conflicts with control.** **Show the problem** displays the competing wording. **Edit this part** supports manual correction; **Help me resolve it** offers a narrow supported proposal after an explicit choice. Hints-only and diagnosis-only limits must survive composition. Unknown custom conflicts can require a manual edit.
5. **Add useful details.** **Add details** opens the same general form available through Optional tools. Its seven categories include goal, background, audience, format, limits, desired result and evidence. Only selected, nonblank additions enter the next Build. Suggested instruction blocks are optional and editable.
6. **Build and inspect.** **Build revised prompt** rechecks current inputs and creates one editable proposal. It does not replace the source. Rebuilding a changed preview asks whether to keep editing or replace it from current inputs. The choice is bound to that preview; Undo can restore an earlier workspace.
7. **Continue deliberately.** **Use this revision** replaces the draft inside the wizard. **Copy revision** copies the exact usable preview. **Open in an AI chat** copies that preview and opens the selected web service; the person signs in, starts New chat if needed, pastes and sends there.

Use, Copy and browser handoff share the preview's readiness, conflict and freshness checks. A changed draft or added detail can make an existing preview stale. Selected instruction changes also mark the earlier model comparison out of date. Build does not rerank models; Review refreshes that separate result.

## Guidance without overload

Beginner is the fresh-page default. Intermediate and Experienced reveal more explanation without changing analysis, scores or requested help boundaries. Critical notices and access to deeper evidence remain available at every level. A skippable, replayable six-step **Quick tour** explains the existing controls without loading a sample, editing text, requesting site access, downloading a model or sending an API request.

**Optional tools** keeps extra details, answers, original/Undo, preferences, model comparison and sources out of the main flow. Beginner view can require **More tools and references** to reach Review preferences. Opening a tool is not consent to run it.

## Entering and leaving chat sites

| Control | Direction and scope |
| --- | --- |
| Chrome toolbar button | Opens the wizard from the current tab without reading its draft. |
| Capture draft | Imports the visible unsent composer once from ChatGPT or Gemini, when deliberately requested. No history or exact-model detection. Closed, unsupported, changed or ambiguous sources offer paste recovery. |
| Open in an AI chat | Opens ChatGPT, Claude, Gemini, Copilot, Perplexity, DeepSeek or Qwen through fixed HTTPS addresses. Prompt text is not put in the URL or injected into the site. Model choice and sending happen there. |
| Site reminder | Optional small launcher on those seven canonical sites. Off by default; Enable requests optional access. It opens the wizard without capture or review. No motion, pop-ups or typing detection. |

The reminder setting is under **Optional tools → More tools and references** if needed, then **Review preferences → Site reminder**. **×** hides it for the loaded page, including in-page navigation and reinjection, until reload. **Turn off** removes existing launchers, unregisters future injection and removes this feature's optional host grants. Withdrawing required site access also disables it. Toolbar use remains available.

Browser handoff handles clipboard failure with a readonly manual-copy field inside its dialog. If copying succeeds but opening fails, the message distinguishes those outcomes. Pending copy/open work is guarded against changed or closed previews and duplicate actions. Opening a site cannot guarantee a blank conversation, account access or a particular model version.

## Optional AI assistance

**Set up local AI helpers** downloads the task classifier or separate writing helper into Chrome storage. Download, inference and accepting a proposal remain explicit. A missing writing helper offers a direct route to its setup card. Ordinary review does not need either model.

**Connect AI service** uses the installed personal-key companion for OpenAI or Hicap. The user previews the complete request and separately chooses **Send this request**. Interpretation, deeper suggestions and wording stay proposed. One default connection covers all three stages; advanced settings can explicitly choose a connection/model per stage. This is not automatic routing. A matching API task clarification can reuse its existing local editor; unrelated background answers do not supply missing intent.

The explanation beside a preview distinguishes the initial local Build from later manual or AI wording. Provider feedback does not alter published benchmark evidence or ranking. Cancellation cannot recall text already sent to a provider. See [API setup](docs/API_SETUP.md).

## State, recovery and memory

| State | Current behavior |
| --- | --- |
| Ready | Paste, inspect an example or deliberately capture; nothing reviews automatically. |
| Clarification needed | The focused field asks for the missing task. Other optional details do not substitute for intent. |
| Preview current | Read, edit, Use, Copy or open a chat through the current validation boundary. |
| Preview stale/conflicted | Explain the blocker and offer the relevant editor/rebuild route. Old results do not silently become current. |
| Optional setup unavailable | Keep ordinary review usable and provide a deliberate retry/setup action. |
| Replacing/resetting work | Ask before consequential replacement or clearing. Undo restores wizard changes; native browser Undo handles typing. |

Drafts, context, answers, previews and up to twenty wizard Undo states live in the page's memory. Closing, reloading or navigating away clears that prompt session. Home preserves it. Saved presets, tour status, the reminder boolean, nonsecret API selections and optional model downloads have separate device-local lifecycles. No prompt history, typing monitor or automatic export is added.

## Verification and provenance

The current [build status](docs/BUILD_STATUS.md), [technical guide](docs/TECHNICAL_GUIDE.md) and [demo checks](DEMO_AND_ACCEPTANCE.md) distinguish software fixtures from installed observation. Actual layout, keyboard/focus, screen-reader behavior, permissions, live Capture, inference and authenticated API success remain to be checked. The source rubric and older design/evaluation documents retain their original scope; see [START_HERE](START_HERE.md) and the [source register](codex/librarian-reference/SOURCE_REGISTER.md).
