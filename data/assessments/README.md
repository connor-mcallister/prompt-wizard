# Group assessment workflow

The extension uses the supplied measured LiveBench snapshot. This utility prepares criterion-linked observations for later human review. It makes no API calls, executes no model trials, and assigns no automatic qualitative ratings. Approved observations stay separate from the weighted performance ranking until the group defines a compatible scoring profile.

From the project root with Python 3.10 or later:

```powershell
python tools/assessments.py prepare --target-type librarian --target "Prompt Wizard 0.16.5" --scenario DEMO-02 --criterion HX-09 --criterion NN-03 --output data/assessments/demo02.json
```

Omit `--criterion` to prepare all 40 Horvitz/HAX/Nielsen entries. Other IDs from `extension/data/reference.json` may be selected explicitly. Review applicability for the actual target before judging it.

Edit the generated JSON. Supply an exact target and its relevant configuration, observation date, assessor, method, scenario, concrete observation, interpretation, supporting artifact paths, and limitations. Product UI observations need platform/tier. Model-response observations need configuration. Use synthetic prompts for evaluation when possible. Support files can live under `data/assessments/artifacts/`. Relative artifact paths resolve from the project root.

Use one `observationId` for a single observed event even when several framework criteria describe it. Keep all applicable `canonicalKeys`; overlapping entries are related lenses, not independent experiments. An unsupported criterion should have `applicability: "not_applicable"` and a reason, not a zero rating. There is deliberately no common numeric scale across HAX application and Nielsen issue severity.

Set `applicability` to `applicable` or `not_applicable` after inspection. `effectStatus` remains `not_tested` unless a recorded comparison and positive trial count support a tested-effect claim. Ordinary observations do not establish a prompt adjustment's benefit.

```powershell
python tools/assessments.py submit data/assessments/demo02.json --id DEMO-02:HX-09
```

A person now inspects the linked artifact, exact target, applicability and conclusion. Only after that inspection, record the review:

```powershell
python tools/assessments.py approve data/assessments/demo02.json --id DEMO-02:HX-09 --reviewer "Reviewer name" --note "Checked the recorded task correction; applies only to this build and scenario."
python tools/assessments.py export-approved data/assessments/demo02.json --output data/assessments/approved-demo02.json
```

The CLI records a named review; it cannot itself verify that a human performed one. Do not use it to manufacture approval. Changing an approved record invalidates its content digest. Keep amendments as new versioned records. Unreviewed drafts, missing artifacts and illustrative fixtures cannot enter the approved export.

`data/fixtures/illustrative-assessment.json` is a separate fictional teaching example. It is never loaded into the extension or accepted by the approved-evidence exporter.
