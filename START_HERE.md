# Start here · AI Librarian / Prompt Wizard

**Current working edition: v0.16.5 · Updated November 30, 2026**

Start with the [user README](README.md) for installation and the class walkthrough. This is a working Chrome-extension prototype for helping a person clarify a prompt, inspect proposed changes and choose what to keep. Ordinary review works locally without a model download, API key or companion installation.

## What is available now

| Part | Current behavior |
| --- | --- |
| Draft → Refine → Preview | Paste a request or choose a practice example, press Review, work through one point at a time, then build an editable revision. |
| Guidance and tour | Beginner, Intermediate and Experienced change explanation depth. A skippable six-step Quick tour can be replayed. Critical checks remain available at every level. |
| Prompt checks | Forty-seven local checks across thirteen task profiles flag missing details, conflicts and other cues. Their reference links are explanations, not numerical prompt grades or guarantees of completeness. |
| Preview control | Manual edits are protected before rebuilding. Use replaces the draft with Undo; Copy leaves the draft unchanged. Drafts, previews and Undo are temporary tab work. |
| Browser handoff | Open in an AI chat copies the valid preview and opens one of seven service websites. The person starts New chat if needed, pastes and sends there. It needs no API setup. |
| Capture | A separate deliberate action imports an unsent visible draft from ChatGPT or Gemini only. Opening the wizard does not capture text. Paste remains the fallback. |
| Site reminder | An off-by-default, dismissible Librarian launcher can appear on the seven canonical chat sites after optional access is granted. It opens the wizard without reading drafts or starting Review. |
| Optional AI help | Local task/writing models can be downloaded separately. Personal OpenAI or Hicap API assistance uses an installed native companion, exact request preview and explicit Send. |
| Model evidence | Optional comparison uses a fixed published benchmark proxy with provisional fit bands, exact-version records and evidence limits. It does not select the model served by a chat website. |

The seven browser destinations are ChatGPT, Claude, Gemini, Microsoft Copilot, Perplexity, DeepSeek and Qwen. These links do not expand Capture support or guarantee a particular model, account entitlement or blank thread.

For the reminder, open **Optional tools**, choose **More tools and references** if needed, then **Review preferences → Site reminder → Enable**. **×** hides it for the loaded page, including in-page navigation; **Turn off** removes it across sites and withdraws its optional chat-site access.

## Read next

| File | Purpose |
| --- | --- |
| [README](README.md) | Friendly setup, focused examples and the short demo. |
| [Interaction specification](INTERACTION_SPEC.md) | Current controls, transitions, recovery and consent boundaries. |
| [Recommendation logic](RECOMMENDATION_LOGIC.md) | What local checks, composition and model comparison actually do. |
| [Data specification](DATA_SPEC.md) | Source records, provenance, session content and saved-setting boundaries. |
| [Demo and acceptance](DEMO_AND_ACCEPTANCE.md) | Rehearsal paths and checks to record on the demo computer. |
| [Technical guide](docs/TECHNICAL_GUIDE.md) | Loading, development commands, evidence and verification limits. |
| [Current release notes](docs/REVISION_0.16.5.md) | Optional reminder and manual retest. |
| [Build status](docs/BUILD_STATUS.md) | Versioned execution results and links to the underlying records. |

[Local-model setup](docs/LOCAL_CLASSIFIER_SETUP.md), [personal API setup](docs/API_SETUP.md) and [saving drafts](docs/SAVING_DRAFTS.md) cover the optional paths. Keep API credentials and downloaded weights out of shared source copies.

## What the evidence supports

The imported reference snapshot is `ai-librarian-reference-2026-11-15-v1`. It retains the source workbooks' identities, dates and limits. LiveBench supplies the fixed October 25 performance data used for ranking; Arena is separate evidence. Artificial Analysis has no collected model scores. Horvitz, HAX and Nielsen provide interaction criteria. NIST, TrustLLM and FMTI retain their framework, historical-method and developer-disclosure roles. Having a rubric is not evidence that a model or interface passed it.

The [three independent AI inspections of v0.16.2](docs/HEURISTIC_REVIEW_V0.16.2.md) produced five consolidated recommendations. [v0.16.3](docs/REVISION_0.16.3.md) implemented those corrections; [v0.16.4](docs/REVISION_0.16.4.md) added browser handoff and v0.16.5 added the reminder. These are source/semantic inspections and software checks, not three human participants or a measured improvement in prompt quality.

Installed layout, real permission prompts, keyboard/screen-reader behavior, live Capture, real model inference and authenticated API use still need hands-on checks. Mac companion compilation remains unverified. See the current build records rather than treating historical test totals as the latest result.

## Scope and provenance

Automatic model routing, owner-funded shared API testing, background typing capture and automatic prompt submission are not implemented. The browser user chooses when to review, apply, copy, open and send. Other feature expansion remains on hold while the group tests these paths.

This guide supersedes the November 15 v0.3 planning brief as the current implementation description. Earlier planning text and original versions remain in Git and saved source copies; the original proposal documents, imported definitions and historical evaluation reports are unchanged.

The supplied project sources were the exploratory **INFO-693 Project Proposal** (`INFO 693 - A2C2 Project Idea Brainstorm-2.pdf`), **INFO-693 Conceptual Design** (`INFO 693 - A2C2 Project Idea Brainstorm.pdf`), **Concrete Design.pdf**, later group/user decisions, and the three reference workbooks. The assignment brief permits a rule-based AI proof of concept and asks for a prototype, evaluation, recommended changes and report. The working repository is not itself the assignment report. Preserve what was actually built, observed, simulated and not tested when describing it in class. Source roles and locators are retained in the [reference source register](codex/librarian-reference/SOURCE_REGISTER.md).
