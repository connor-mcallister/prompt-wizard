# AI Librarian prototype brief and reading guide

**Current working edition: 0.16.5.** Start with the [user README](README.md). Ordinary review works locally without model downloads or an API account. A skippable **Quick tour**, focused practice examples and visible temporary-draft notices explain the flow. Rebuilding asks before replacing an edited preview; examples explain what to practice while their prompt text stays behind **Show preview**.

After building a valid preview, **Open in an AI chat** lets the person choose from seven browser services, copy the exact preview and open the chosen site. They paste and send there, starting a new chat if needed. This route needs no API key or companion. **Capture draft** is the opposite direction: bringing an unsent draft in from ChatGPT or Gemini only; live capture remains unverified.

Version 0.16.5 adds an opt-in **Site reminder** under Optional tools → Review preferences. It displays a small dismissible Librarian launcher on the seven canonical chat sites after the person explicitly grants optional site access. The launcher opens the wizard without reading or capturing draft text. It is off by default, with page dismissal and full Turn off controls.

Optional personal-key assistance connects OpenAI or Hicap through an installed companion, with exact request preview and editable proposals. See [personal API setup](docs/API_SETUP.md), [current revision](docs/REVISION_0.16.5.md) and [build status](docs/BUILD_STATUS.md) for scope and verification. Advanced per-task connections are explicit choices; automatic routing and owner-funded shared testing remain separate work. Model output quality, real API connections and installed-platform behavior still need hands-on checks. Other feature expansion is on hold while the group tests this flow.

Version 0.16.3 implemented the five heuristic-review corrections: source-aware task interpretation, faithful output instructions, accurate comparison freshness, reuse of matching API task answers, and clearer explanations of the initial Build versus later preview changes. See its [revision and group walkthrough](docs/REVISION_0.16.3.md); the original [three-reviewer evaluation](docs/HEURISTIC_REVIEW_V0.16.2.md) is preserved separately.

The brief below is retained as the historical November 15 design record; later implementation notes and user decisions supersede proposed details.

**Status:** Revised working draft for group review. Version 0.3, November 15, 2026. The build direction below incorporates the user's answers. Details labeled proposed still need to be tried or reviewed; no feature is being reported as implemented.

## What we are making

The Librarian/Operator will be an installable browser extension, with Chrome as the first test browser. Direct draft capture will initially support ChatGPT and Gemini; a paste window remains available for other tools or when capture fails. Somebody can bring a prompt into the tool, ask for a review, and work through changes that make the request clearer. The tool can offer small blocks of text to add, help reconsider leading or unsupported phrasing, or suggest a different model for the task. The person keeps control over their wording and which tool they use. [S2; S4]

The prototype uses a manual Review button. It does not monitor typing or collect prompts in the background. Local rules are the default, with optional AI assistance when a request needs more interpretation. The group version should work without an API account, personal credits, or Hicap. A separate optional provider connection could support the user's personal Hicap access later. [S4]

Recommendations should be a short ranked list with plain-language fit labels, a brief explanation of the differences, and optional detail about how the result was reached. The main view should use words rather than letter grades or prominent numeric scores. The under-the-hood view shows the actual task interpretation, evidence records, filters, weights, and limits used. It should help somebody inspect the process without requiring them to do the whole comparison themselves. [S4]

## Read the package in this order

| File | What it contributes |
| --- | --- |
| [START_HERE.md](START_HERE.md) | Project purpose, settled choices, scope, and remaining questions. |
| [INTERACTION_SPEC.md](INTERACTION_SPEC.md) | Manual review, the prompt wizard, user controls, interface states, and reading boundaries. |
| [RECOMMENDATION_LOGIC.md](RECOMMENDATION_LOGIC.md) | Local rules, optional AI assistance, weighted recommendations, prompt advice, and assessment logic. |
| [DATA_SPEC.md](DATA_SPEC.md) | Source records, model identities, imports, local preferences, support memory, and assessment records. |
| [DEMO_AND_ACCEPTANCE.md](DEMO_AND_ACCEPTANCE.md) | Example walkthroughs, observable checks, implementation status, and the heuristic review plan. |

Keep the three reference workbooks beside these documents, or record their actual paths in the project folder. The workbooks retain the source detail. These five files tell Codex how that information should influence the prototype.

## How to read the status labels

- **Established intent:** Chosen in the proposals or clarified in the later discussion. It describes what the group wants, not proof that it works.
- **Proposed implementation:** A concrete starting point that the group can change. This includes exact scoring rules, interface layout, and support-memory controls.
- **Open decision:** A choice that still affects the build. The decision IDs below keep related questions together.
- **Evidence status:** Published data, a proposed check, an illustrative example, and a completed observation are different kinds of information. Preserve those distinctions in the data and interface.

The latest project instructions take precedence over older proposals. In particular, the earlier live monitoring idea is superseded by manual review. Research criteria can guide design and assessment without turning every criterion into a separate feature.

## Settled direction and proposed implementation

| ID | Settled direction from the latest answers | Detail still proposed or unresolved |
| --- | --- | --- |
| D01 | Build an installable Chrome extension with manual direct capture on ChatGPT and Gemini. JavaScript is the proposed starting point. | Implement and check both site adapters; keep the paste fallback. Panel layout remains an implementation choice. |
| D02 | Run local rules by default; allow optional AI help for harder decisions. The group version must not need Hicap or the user's credits. | The provider adapter and remote-call setup are not chosen. Proposed default: explicitly request each remote review and show what it will send. |
| D03 | Support prompt clarification, optional add-on blocks, review of leading phrasing, and model recommendations. | The walkthroughs are suggested test examples. They do not limit the product to two or three kinds of task. |
| D04 | Review starts with a manual action. No continuous prompt capture. | Proposed inputs: paste a prompt, or deliberately capture the draft from a supported site. Additional context must be deliberately included. |
| D05 | Use an explicit “Remember this preference” action, a dropdown of saved preference presets, and one saved default. Keep settings local and prompt/review content within the session. | Proposed controls: select a preset to fill visible settings, edit temporarily, then explicitly Save or Save as. Initial preset names and fields can be chosen during the build. |
| D06 | An illustrative prototype is acceptable, grounded in actual analysis where available. Add a way for the group to automate part of the assessment work. | Begin with imports and validation; optional test execution can follow. Human review is needed before drafted assessments become recommendation evidence. |
| D07 | Use a weighted shortlist with brief differences and plain-language fit labels in the main view. | Exact label wording and band rules remain proposed. Keep evidence disagreement and insufficient evidence separate from the fit scale. Weight profiles and evidence blending remain the documented methodology proposal. |
| D08 | Evaluate through a group heuristic review. External/client research is not required for this submission. | Assign reviewers and record observations when the prototype is available. Reviewer count and session timing can be settled then. |

The original eight answers and the three November 15 follow-ups are reflected here. The remaining details should not reopen those decisions. [S4]

## Two related workflows

### Using the extension

A person opens the prompt wizard, pastes a draft or deliberately captures it from ChatGPT or Gemini, and asks for a review. The extension shows what it thinks the task is, offers relevant questions or changes, and allows another review after the person makes adjustments. It can also show a ranked shortlist when enough relevant evidence exists. Keeping the current model and keeping the original wording are both valid outcomes. [S4]

The selected default preference preset fills the settings for a new review. A dropdown lets the person switch to another saved set, inspect its settings, and adjust them. Temporary edits do not silently change the saved preset. Examples such as “Writing help” or “Coding help” are possible starting names, not fixed task categories. [S4]

A proposed low-interruption starting point is a toolbar entry and help inside the opened wizard. Any later reminder should be optional and should not depend on reading drafts in the background. Prompt changes remain suggestions: the user chooses what to use and submits the final prompt themselves. [S1; S2; S4]

### Preparing assessments for the extension

The group also wants a development utility that can work from the spreadsheets and rubric. The first useful version would import source records, check model/configuration matches, flag missing information, and prepare an assessment queue. Where access and time allow, it could run shared test prompts and keep their outputs for review. [S4]

An AI assistant may help organize evidence or draft a criterion-linked observation, but a person reviews the supporting record and the target before publishing it into the reference data. Qualitative judgments about an interface, a model response, and a provider's disclosures need to stay separate. The everyday extension can read a small reviewed snapshot; it does not need to run benchmarks for each user.

## Proposed technical starting point

Use JavaScript, HTML, and CSS for the extension, with a Manifest V3 package and a bundled reference-data snapshot. Chrome documents those web technologies as its extension building blocks. No particular UI framework or general AI provider is required by this specification. [S6a]

For deliberate site capture, investigate temporary `activeTab` access with a programmatically invoked content script. Chrome grants this access following user invocation; it is not itself a one-shot-read guarantee. The implementation must still restrict capture to the requested draft and avoid listeners that keep reading afterward. Keep paste input usable when a site adapter cannot find the draft. [S6b]

Use extension-local storage for saved preferences. Keep prompt/review content in memory or session storage with an explicit clear action and a defined expiry. Chrome's session storage can outlive an individual popup, so closing that popup must not be described as deleting everything unless the implementation actually does so. [S6c]

An optional AI adapter should be separate from task mapping, evidence retrieval, and ranking. Provider setup can be added without making the local workflow dependent on it. At the time of this brief, Hicap's endpoint, authentication and supported API format had not been supplied. The current personal-connection implementation follows the [provider documentation](https://docs.hicap.ai/quickstart); credentials must remain outside shared files.

## Evidence currently available

| Reference file | What is populated | Limit to retain |
| --- | --- | --- |
| `01_Performance_Benchmarks.xlsx` | October 25 LiveBench snapshot with 20 models in 8 display families; November 11 Arena data; Artificial Analysis definitions and acquisition guidance. | No imported AA model scores. Exact versions, configurations, dates, and scales need separate treatment. |
| `02_Interaction_Quality.xlsx` | Horvitz, HAX, and Nielsen criteria, proposed checks, source links, scenarios, and overlap mappings. | These are not current-product ratings. Proposed checks are not completed observations. |
| `03_Responsible_AI.xlsx` | NIST framework, TrustLLM methods and historical scope, and December 2025 FMTI disclosure data. | FMTI describes assessed disclosures, not current model safety or proof that a prompt adjustment helps. |

The optional `AI_Librarian_LiveBench_Reference.json` is another representation of the same LiveBench snapshot, not another independent source. [S5]

The intended three-by-three structure remains useful for organizing analysis. It does not mean nine comparable numeric grades already exist. The proposed first evidence-based ranking uses relevant measured performance, with other supported findings shown alongside it. Broader weighted calculations can be demonstrated in an explicitly illustrative mode. The logic document explains how to avoid treating unknown values as zero or comparing candidates on different scoring bases. [S4; S5]

## Assignment and scope

The supplied Concrete Design brief asks for a UI prototype, an AI proof of concept, evaluation, recommended changes, and a formal report of about eight pages. It permits rule lists and decision trees for the AI component, as well as Wizard-of-Oz methods. UI/AI integration is a plus; implementing every change found during evaluation is optional. A functioning local rule system therefore fits the permitted proof-of-concept approach. Its recommendation quality still needs evaluation. [S3]

This build concentrates on manual prompt help, a ranked shortlist, an inspectable process, local preferences, and a small assessment workflow. The earlier router, CLI, automatic model switching, and prompt splitter remain background ideas. Broad website coverage, automated benchmark refresh, and unreviewed personalized learning are later possibilities. [S1; S2; S4]

The working package is not the assignment report. Record what the group actually builds, which examples are illustrative, what reviewers find, and how AI assistance was used. These documents do not report implementation or evaluation as complete. [S2, p. 6; S3]

## Ready for the prototype build

The selected sites, explicit memory controls, preset library, and plain-language recommendation display are now part of the working scope. There is enough direction to begin the local prototype. Optional provider setup can wait until that connection is implemented.

The proposed fit labels are **Very strong fit**, **Strong fit**, **Moderate fit**, and **Limited fit**. They describe suitability for the current task and settings. **Mixed evidence** describes disagreement; **Not enough evidence** describes a gap. Neither belongs on the strength scale. The logic document records how labels should relate to the actual comparison and how an unset or illustrative label rule should be handled.

These labels are currently interpreted as ratings of model recommendations. Individual prompt adjustments can be labeled by what they address, such as “Clarify the task” or “Add missing context,” with their evidence and test status available. Their expected benefit remains a proposal unless it has been tested.

Specific weights, label rules, initial preset contents, and panel layout remain ordinary implementation proposals. The latest answers settle the recommendation presentation; they do not establish a new numerical blend of all nine sources. Keep evidence-based and illustrative results distinguishable as described in the logic and data documents.

## Source register

- **S1 — Exploratory proposal:** `INFO 693 - A2C2 Project Idea Brainstorm-2.pdf`, titled INFO-693 Project Proposal. Eight pages; original problem, interaction intentions, and earlier testing ideas.
- **S2 — Conceptual design:** `INFO 693 - A2C2 Project Idea Brainstorm.pdf`, titled INFO-693 Conceptual Design. Six pages; selected extension concept and use of published benchmarks.
- **S3 — Assignment brief:** `Concrete Design.pdf`. Supplied page covering the UI prototype, AI proof of concept, evaluation, and report.
- **S4 — Later project discussion:** Includes the eight scope answers incorporated November 14, 2026, plus the November 15 follow-ups selecting ChatGPT and Gemini capture, explicit saved preferences with selectable presets and a default, and plain-language recommendation labels. Earlier choices include local rules with optional AI, manual review, a prompt wizard, assessment assistance, weighted shortlists, and heuristic evaluation.
- **S5 — Reference package:** The three workbooks above, compiled November 14, 2026. Their source registers, snapshot dates, and interpretation limits remain attached to imported records.
- **S6 — Chrome implementation references:** Official documentation checked November 14, 2026: [S6a: Getting started](https://developer.chrome.com/docs/extensions/get-started), [S6b: activeTab](https://developer.chrome.com/docs/extensions/develop/concepts/activeTab), and [S6c: extension storage](https://developer.chrome.com/docs/extensions/reference/api/storage). These support the proposed technical approach, not a claim that the prototype has been built or tested.

The original proposals have not been edited. This package records their current direction and the proposed details needed for the prototype.
