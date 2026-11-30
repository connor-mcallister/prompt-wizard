# Imported reference data

The supplied workbooks and reference JSON remain the canonical project references at the project root. Working specifications are maintained for the current application; original planning/specification versions are preserved in the original folders, Git history and dated saved drafts. No network refresh is part of this import. The [user README](../README.md) and [build status](../docs/BUILD_STATUS.md) describe current features; this page describes the separate source-data workflow.

`extension/data/reference.json` is the bundled, normalized snapshot. `data/extracted/` preserves every nonempty cell, cached value, formula and named-table boundary from all four supplied XLSX files. These archives allow source-note and table inspection without requiring spreadsheet software. `data/import-audit.json` records original-file SHA-256 hashes, tab/table coverage, counts and checks.

Rebuild or check the snapshot from the project root with Python 3.10 or later:

```powershell
python tools/import_reference.py
python tools/import_reference.py --check
python -m unittest discover -s tests -p test_reference.py -v
```

All importer and assessment scripts use the Python standard library. The extension does not require Python. The XLSX reader uses the ZIP/XML file format, reads source files only, and never saves a workbook.

Snapshot IDs are immutable. Rebuilding identical content leaves the existing bundled file untouched. Changed content under the same `snapshotId` is refused before any generated output is replaced. After reviewing a changed source or mapping, explicitly bump the `snapshotId` version in `build_snapshot()` in `tools/import_reference.py` and rerun. On a version change, the importer first retains the exact previous bundled bytes in `data/snapshots/<old-id>-<SHA-256>.json`, then writes the new bundle. Existing archives are never overwritten. The supplied reference files remain untouched.

| Source tab | Imported role | Limit retained |
| --- | --- | --- |
| Performance / Overview | Source inventory and comparison rules | These rules do not create extra measurements. |
| Performance / LiveBench | 20 exact variants, 140 suite scores, 7 task mappings, source manifest | October 25, 2026 release, retrieved October 30. One run per suite. Task proxies untested. |
| Performance / Artificial Analysis | Method, metric and acquisition references | Numeric model scores, prices and speed not collected. No numerical ranking weight. |
| Performance / Arena | 54 ratings across three views, confidence intervals, crosswalk, pinned source records | November 11, 2026 publication, retrieved November 14. Three views from one publisher. No automatic cross-source blend. |
| Interaction / Overview | Shared concept keys, record fields and scenarios | Related criteria are overlapping lenses. |
| Interaction / Horvitz | 12 adapted principles and checks | Proposed checks, no current-product observations. |
| Interaction / HAX | 18 adapted guidelines and checks | Application scale is ordinal and distinct from Nielsen severity. |
| Interaction / Nielsen | 10 adapted heuristics and checks | Interface observations cannot become model-behavior scores. |
| Responsible AI / Overview | Evidence-level and scope guidance | Risk, behavior and disclosure are distinct. |
| Responsible AI / NIST AI RMF | 7 characteristics and 12 GenAI risks | Framework definitions, no official NIST model ratings. |
| Responsible AI / TrustLLM | 8 historical dimensions, checks, methods and 16 historical model identities | 6 dimensions benchmarked in the original study; no current model scores imported. |
| Responsible AI / FMTI | 100 indicators, 1,300 binary developer-disclosure ratings | December 2025 assessment of 13 developers. Disclosure is not safety, privacy compliance or current performance. |

The overlapping LiveBench JSON and XLSX were also inspected (Families, Task shortlists, Models). Every suite score is cross-checked against both representations. They count as the same LiveBench evidence and are never appended to the comparison as independent support. All 20 saved overall values are independently recalculated from raw scores and release weights.

The LiveBench source discrepancy is preserved: `notes.json` says equal weighting, while the recorded release categories and deployed leaderboard calculation use Agentic ×2, Coding/Design ×1.5, and all other suites ×1. These are source overall weights. The prototype's task-specific profile uses its selected task suite with weight 1, as required by the working specification.

Arena's explicit crosswalk is retained. Ten name-and-effort matches still have unverified harnesses; differing effort, related labels and unmatched variants stay distinct. Arena ratings and confidence intervals remain in native units. The importer checks that each rating lies within its published interval; this does not validate the publisher's method or establish source agreement/disagreement for a specific task.

The normalized 167 criterion definitions comprise 40 interaction entries, 19 NIST definitions, 8 TrustLLM dimensions and 100 FMTI indicators. Additional method tables, AA definitions and operational checks remain in the complete extracted archives. They supply interpretation and assessment preparation, with no fabricated current qualitative grades.

An FMTI zero is retained as a genuine published zero. An absent developer remains unassessed. Domain totals have 34 Upstream, 30 Model and 36 Downstream indicators. Attribution: FMTI research team, Stanford CRFM, December 2025 edition, CC BY 4.0. Arena dataset attribution: Arena / lmarena-ai, pinned revision `4ca698d9bb5780db156459679d5c7e6dff4edbd3`, CC BY 4.0. Full primary URLs and hashes are bundled with source records.

No group heuristic evaluation or model trial is asserted by importing these files. See `data/assessments/README.md` for the separate human-review workflow. `data/fixtures/illustrative-assessment.json` is fictional and never influences the extension ranking.
