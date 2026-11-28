# Independent heuristic inspection protocol

Date: November 28, 2026. Product: Prompt Wizard 0.16.2. Frozen application commit: `94d97fa205099b1acc9d9aa43a75458656046c53`. Reference snapshot: `ai-librarian-reference-2026-11-15-v1`.

## Method and independence

Three separate AI reviewers inspect the same application, scenarios and rubrics before any findings are compared. They receive no previous conversation or candidate issue list. Each writes only its own reviewer JSON/Markdown and must not read or discuss the other reviews or the later synthesis. Independence means independently produced inspections, not three human participants, independent model training or statistical independence.

This is a source-based heuristic evaluation, with optional executions of pure local functions or existing semantic interface fixtures. The connected browser has already denied access to `chrome-extension://` pages. Do not retry the denied action through native apps, another browser, raw debugging, headless execution or a localhost mirror. Installed layout, real keyboard/screen-reader behavior, live capture, model inference and native credential behavior are unobserved. Do not install anything, access credentials, download models or send paid requests. Passing software tests is not evidence of user comprehension or improved prompt quality.

The task is evaluation and recommendations only. Do not change application code, data, examples, tests, versions or implementation documentation. Future product features are on hold; retain current behavior or recommend a smaller reversible correction when appropriate. It is acceptable to report no actionable defect.

## Rubrics

Read the current README and START_HERE first. Use the Nielsen 10, HAX 18 and Horvitz 12 definitions in `extension/data/reference.json` (source IDs `nielsen-1994`, `hax-2019`, `horvitz-1999`). Cite real criterion IDs such as `NN-01`, `HX-09`, `HV-02` and their canonical overlap keys where useful; do not count overlapping rubrics as separate findings.

Consult course context in `codex/librarian-reference/02_EXPLANATIONS_AND_USER_CONTROL.md`, `01_USER_BENEFIT_AND_EVALUATION.md` and `03_PRIVACY_AND_INCLUSIVE_REVIEW.md`. Their older baseline descriptions do not override the current implementation or latest accepted flow. Preserve evidence uncertainty and the user's right to reject advice. Apply NIST/other responsible-AI definitions only to an appropriate implementation or claim; this is not an audit or model-safety grade.

Do not read prior heuristic reports, historical issue lists, the recent conversation or another reviewer's files. Current source, examples, tests and release verification records are allowed.

## Shared scenarios — every reviewer covers the same scope

1. **Orientation:** first-use invitation, Skip/Escape, replay, guidance levels, visible next steps. Inspect how an empty/collapsed/unavailable stage is described.
2. **Examples:** choose categories/examples, read purpose/action/observation, reveal/hide prompt, cancel replacement, explicitly load. Inspect separation between learning text and the loaded draft.
3. **Conflict recovery:** use `code-help-boundary`, inspect competing instructions, choose hints, build/copy/use/Undo. Check source/code/help limits remain intact and point navigation is understandable.
4. **Vague request:** review `help`, supply a task clarification or skip, then inspect a build. Look for invented intent, confusing blockers and actionable recovery.
5. **Already clear request:** review `Explain photosynthesis.` and a bounded example. Inspect optional details and the ability to retain concise wording without completing every advisory item.
6. **Editing and lifecycle:** manually edit the preview, change details, Build, Keep editing, approve rebuilding, Undo, replace/reset. Inspect temporary draft handling, privacy boundaries, stale state and interruption recovery.
7. **Local setup:** inspect missing-writing-helper recovery, feature availability, explicit Download, progress/cancel/retry/removal and fallback. Do not download or run models.
8. **API option:** inspect disconnected/configured UI contracts, exact preview/Send/cancel/apply, default and advanced per-task selections, privacy and usage explanations. Use mocks/source only; no key entry, helper installation or live requests.
9. **Optional tools and evidence:** inspect access to explanations, task correction, model comparison, ranking/version/source limits and the distinction between the latest prompt check and an earlier comparison.
10. **Access and errors:** inspect semantic controls, focus/close handling, empty/stale/malformed/unavailable states and responsive declarations. Distinguish a code-supported defect from a visual/accessibility concern requiring an installed observation.

## Finding rules and record

Report distinct actionable problems supported by the current source or executed fictional case. Do not force a finding count, propose already-implemented features or turn every framework criterion into a feature. Prefer a few specific findings over broad redesign. Record strengths too. Verification gaps may be recorded separately; they are not automatically product defects.

Severity: 1 cosmetic; 2 minor hindrance with easy recovery; 3 major hindrance/error; 4 task prevented or serious unintended outcome. Severity is reviewer judgment, not a measured score. Include reproduction conditions, file/line evidence, observation separate from inference, affected criteria, a minimal recommendation, and a way to verify the proposed correction. State which scenarios were inspected statically versus actually exercised.

Each reviewer writes `reviewer-a.json` / `reviewer-b.json` / `reviewer-c.json` and the matching `.md`, using this JSON shape:

```json
{
  "reviewerId": "A",
  "build": "0.16.2",
  "commit": "94d97fa205099b1acc9d9aa43a75458656046c53",
  "method": "independent AI source/semantic inspection",
  "scenarios": [{"id": 1, "method": "source inspection", "notes": "..."}],
  "strengths": ["..."],
  "findings": [{
    "id": "A-01", "title": "...", "scenarioIds": [1], "severity": 2,
    "criteria": ["NN-01"], "evidenceType": "source_supported",
    "evidence": [{"file": "extension/wizard.js", "line": 1, "detail": "..."}],
    "steps": ["..."], "observation": "...", "userImpact": "...",
    "recommendation": "...", "acceptance": "...", "limitations": "..."
  }],
  "verificationGaps": ["..."]
}
```

## Synthesis rules

Only after all three independent reports are complete, the coordinator conservatively matches recommendations by the same interface condition, user impact and concrete corrective action. Preserve each original finding ID and severity. Broadly related concerns are not automatically the same recommendation. Different proposed solutions to one issue retain their disagreement. Do not manufacture unanimity; a 3/3 or 2/3 category may be empty.

Each reviewer contributes at most one vote to a consolidated recommendation. `3/3`, `2/3` and `1/3` mean reviewers who independently raised that recommendation, not likelihood of a defect, an estimate of user frequency or priority by themselves. A serious 1/3 finding can outrank a minor 3/3 issue. The coordinator may verify or reject a claim with evidence but does not become a fourth reviewer. Keep rejected/unverified items and reasons traceable. No recommended fixes are implemented by the evaluation.
