# Data and evidence specification · v0.16.8

**Current implementation description · Updated December 1, 2026**

This document describes the data used by the working extension. It replaces the November 15 proposed-schema description as the current guide; earlier source copies and the original references remain preserved. See [START_HERE](START_HERE.md) for provenance and [recommendation logic](RECOMMENDATION_LOGIC.md) for interpretation rules.

## Reference snapshot

The extension loads the bundled `extension/data/reference.json`, identified as `ai-librarian-reference-2026-11-15-v1`. Its top-level collections include sources, models, performance, Arena records/crosswalk, criteria, responsible-AI records, limitations, task mappings and approved assessments. It is a fixed reference snapshot, not a live leaderboard or scheduled refresh.

| Source group | Role and limit |
| --- | --- |
| LiveBench | Published October 25, 2026 exact-model/configuration category values used by the current single-category ranking. The alternate LiveBench JSON represents the same data, not an independent source. |
| Arena | Separate November 11, 2026 records and configurations. Three views from one publisher are not three independent experiments. No automatic numeric blend with LiveBench. |
| Artificial Analysis | Definitions and acquisition guidance; no collected model scores. |
| Horvitz, HAX, Nielsen | Forty interaction definitions, proposed checks, locators and overlap keys. They are not current-product ratings. |
| NIST, TrustLLM, FMTI | Framework, historical method and developer-disclosure roles. December 2025 disclosure ratings are not current model performance or safety scores. |

The source package has 167 criterion identities. Current local coverage distinguishes prompt-text cues, wizard controls and criteria needing external evidence; it does not produce 167 prompt grades. Workbook names and source locators remain attached to imported definitions. The [data README](data/README.md) and [local coverage guide](docs/LOCAL_CRITERIA_COVERAGE.md) retain the detailed import and applicability scope.

## Records and interpretation

| Record | What must stay distinguishable |
| --- | --- |
| Source | Publisher, source family, native purpose, snapshot/date, version and limitations. A framework and a measured result are different evidence. |
| Model/configuration | Exact ID, variant, version and settings. A family label or chat website does not verify the serving model. |
| Criterion | Source ID, criterion ID, meaning, native scale where present, source locator and shared concept keys. Several IDs can describe one observation. |
| Performance/evidence | Native value, unit, status, source snapshot, exact target/configuration and supporting record. Missing evidence is not zero. |
| Task mapping | A declared proxy between a task and a benchmark metric, including unsupported mappings and limits. |
| Ranking profile | Version, cohort, active metric, normalization, weight, filters, missing-data rule, ties and family grouping. All scored candidates use the same basis. |
| Label policy | Versioned, provisional band thresholds separate from score and evidence coverage. Current bands do not predict success. |
| Review audit | Current input revision, interpreted/corrected task, analysis, effective preferences/preset, model identity status, profile, filters, calculations, sources, missing records, suggestion basis and limitations. |
| Composition record | Supplied source, context, goal, kept answers, selected instructions, help resolution and recorded transformations used by the initial Build. Current edited text/validation can differ. |
| Assessment | Exact target, scenario, date, assessor/method, observation, interpretation, supporting artifacts, applicability, limitations, review state and tested-effect evidence if claimed. |

These are the concepts retained by runtime/import records, not a new substitute schema. The actual field definitions live in the source modules, imported JSON and assessment tools. Do not add invented fields or scores to fill a missing source.

## Missing and illustrative evidence

Unknown, not collected, not tested, not assessed, not applicable and not disclosed retain their different meanings. A real published zero remains zero. A developer absent from an FMTI assessment is unassessed, not a zero; an assessed disclosure zero is not direct proof of harmful model behavior.

Fictional evaluation prompts can exercise real rules and benchmark records. A fictional prompt does not make those records simulated. Conversely, a simulated result or rubric judgment must remain labeled and outside the evidence-backed ranking. The separate illustrative assessment fixture cannot enter the approved-evidence export.

## Prompt sessions and saved settings

| Location/lifecycle | Current contents and controls |
| --- | --- |
| Wizard page memory | Original/current draft, supplied context, answers, selected additions, analysis, comparison audit, editable preview and up to twenty wizard Undo states. Separate wizard tabs have separate sessions. |
| Session end | Closing, reloading or navigating away clears prompt work. Home preserves it. Start over asks before clearing consequential work and clears Undo. Copy anything needed before updating. |
| Chrome local settings | Whitelisted review preferences, named presets/default metadata, tutorial dismissal/completion, one site-reminder boolean and nonsecret API connection/model selections. No prompt or review history. |
| Local model assets | Optional browser downloads in extension-managed Chrome storage, or separately installed project-folder assets. Model weights are excluded from shared source snapshots and release ZIPs. Removing a browser download and resetting a prompt are different actions. |
| API credential store | Personal keys belong to the native companion's OS credential store, not the extension's local settings, prompt, repository or exported reference data. |
| Clipboard | Copy and browser handoff deliberately place selected text on the system clipboard. Normal browser/OS clipboard behavior applies outside the page's memory lifecycle. |

Initial presets include Balanced review, Writing help and Coding help. Temporary edits do not silently overwrite a saved preset. Explicit Remember identifies the field/preset being changed; Save and Save as support whole-preset changes. Presets are visible, editable and removable. Removing the default returns future sessions to neutral settings until another default is chosen. Saving settings does not authorize remote review or infer sensitive traits from prompts.

## Site reminder and browser handoff

The reminder starts off. Its preference is a strict boolean; page dismissal is held only in that document's isolated script memory. Enabling requests the seven existing canonical chat-origin grants. Dynamic top-frame injection adds the widget without querying draft fields or conversations. The worker derives its source tab from authenticated sender metadata; it does not trust an arbitrary tab ID supplied by a page. Cleanup can use tab IDs to message this extension's existing listeners after access withdrawal, without reading tab URLs/titles or injecting into other sites.

Turn off removes existing widgets, unregisters future reminder injection and withdraws only the reminder origins. Model-download hosts and native API permissions remain separate. A browser permission withdrawal disables the reminder rather than silently re-requesting access. These optional grants are broader platform capabilities than the widget's implemented behavior; the reminder does not read page text or collect browsing history. Autofill uses the selected origin's grant for the separately requested placement; disabling the reminder can therefore require granting that origin again for autofill.

The reminder's original seven-origin list is explicit and independent of the eight-service handoff registry. Existing enabled preferences remain compatible on upgrade. Grok autofill access is separate and is not removed by reminder Turn off.

Browser handoff uses fixed HTTPS service addresses for eight destinations, including Grok and Qwen. Prompt text is copied from the current valid preview, never placed in the destination URL. Copy & open keeps paste manual. The separate optional Fill empty chat box action requests access to the selected origin and places the current exact preview only after preparation of one empty composer. No prompt is needed during preparation; transient operation state is cleared on completion/cancellation/disconnection. Pending interaction guards do not retain typed text or collect conversations. Once placed, the destination can access the prompt before Send under its own policies. Site access persists until removed, and the seven reminder-site grants can also be withdrawn through the reminder's Turn off action. Grok's independent grant is not affected. The person always sends on the service. Opening a link does not verify a model, create a guaranteed new thread or change the benchmark comparison.

## Personal API boundary

OpenAI, Google Gemini and Hicap connections are implemented through the optional native companion. The extension receives connection status/identifiers, not keys. Before every explicit Send, the request preview captures destination/model, stage, common review policy, draft, included context/answers/instructions, requested outcome, current preview and help boundary. Input or setting changes invalidate an earlier preview/result. No automatic paid retry or owner-funded shared gateway is provided.

The companion persists local usage attempts and bounds request/output sizes. Its default allowance is twenty attempted requests per UTC day on this machine, including failed submitted attempts, with no automatic paid retry. These are accident-prevention limits, not an account-wide dollar cap. Provider authentication and inference necessarily send approved data to the selected service; a local reset cannot recall a request or establish provider deletion. See [API setup](docs/API_SETUP.md) for current installation, privacy and cost scope.

## Import, assessment and verification

The import/validation tools preserve workbook tables, native values, IDs, source dates, configuration joins and missing-data distinctions. The [assessment utility](data/assessments/README.md) prepares records and records explicit review before exporting approved observations. It makes no automatic qualitative ratings or model trials; a named approval entry does not itself prove someone inspected its evidence.

Current execution and package checks are linked from [BUILD_STATUS](docs/BUILD_STATUS.md). Actual permission prompts, live Capture, native credential-store behavior, authenticated API requests, local inference and Mac compilation retain their unverified scope. Pure-function tests and fictional API/DOM fixtures are not participant evidence, certification or proof that prompt wording improves a model's response.
