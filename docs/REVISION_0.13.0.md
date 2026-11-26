# Revision 0.13.0 · Working Draft

This revision starts from Aishwarya's supplied local-model version. **First Draft** and **Aishwarya Edit** remain preserved outside this working copy. The separate **working-draft** branch keeps the import as a checkpoint before the changes below.

## What changed

- Optional MiniLM task suggestions now belong to the exact draft and review inputs that produced them. Edits, changed context or turning the model off invalidate displayed and pending suggestions. Accept checks freshness again.
- Local writing proposals now become unavailable when their source preview or review inputs change. Copy and Apply both check freshness. Async results from earlier requests cannot replace current work.
- Rewrite validation compares fenced code content, quoted/inline text, repeated number occurrences and common numeric limits, ranges and quantities. Recognized help boundaries remain checked. These checks are conservative and do not prove that all meaning is preserved.
- Previews longer than 2,400 characters receive a clear message before loading the writing model. The source is no longer silently truncated.
- `npm run save:draft` creates a dated, verified source copy in the sibling Saved Drafts folder. It omits the Git link, downloaded models, local output and common temporary/credential files. See [Saving drafts](SAVING_DRAFTS.md).
- Package, manifest and visible sidebar now agree on 0.13.0. The new ZIP contains this source version and the inference runtime, with model weights installed separately. Historical archives remain intact.
- Documentation distinguishes current conservative classifier settings from the earlier reported experiment. No model thresholds were loosened, models downloaded or live API connected.
- Git attributes keep text consistent across Windows and Mac. Mac ZIP metadata is excluded; shell helpers use LF line endings.

## Try it manually

1. Load Working Draft's `extension` folder in Chrome. Open a fresh wizard tab and check **PROTOTYPE 0.13.0**. The usual rules-only example still works without model installation.
2. If the classifier is installed, enable it and review a draft. Once a task suggestion appears, edit the draft or its context. The old suggestion must disappear and must not apply to the new draft. Review again for a fresh suggestion.
3. If the writing model is installed, build a valid preview and request better wording. Edit the source preview while the request is loading or after the proposal appears. The old proposal must not remain usable or copyable; the manual edit must remain.
4. Try a preview longer than 2,400 characters. It should explain the limit without loading the writer or changing the preview.
5. Run `npm run save:draft -- --label class-demo`. Open the new Saved Drafts folder: it should have required `extension/data`, a snapshot manifest and no `.git` link or downloaded models. Continue editing Working Draft.

## Verification and limits

Automated results and exact package contents are recorded in [v0.13 validation](../reviews/v0.13/validation.json). The new tests use controlled model responses and a simulated UI controller; they are not installed Chrome observations. Real classifier performance, writing-model output quality, memory/speed, Mac installation, keyboard/focus and live-site capture still need manual checks. The [model setup guide](LOCAL_CLASSIFIER_SETUP.md) retains the earlier reported classifier trial separately.

The original reference values, criterion identities, wording-rule engine and numerical model-ranking policy are retained. This revision does not claim that the writing model always keeps every fact or improves the eventual answer.
