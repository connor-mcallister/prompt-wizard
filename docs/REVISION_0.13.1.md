# Revision 0.13.1 · Windows setup helpers

Windows users can now install the optional local models by double-clicking a helper, matching the Mac setup route. Node, Python and administrator installation are not required. Internet is needed for the initial model download; inference remains local after setup.

## Get started on Windows

1. Extract the complete `prompt-wizard-windows-0.13.1.zip` bundle, or use the current source project folder. Keep its `extension` and `tools` folders beside the helper files.
2. Double-click **Install model (Windows).cmd** for task recognition, about 23 MB. **Install writing model (Windows).cmd** adds the separate optional writing model, about 0.5 GB.
3. In Chrome, open `chrome://extensions`, enable Developer mode and choose **Load unpacked**, selecting the package's `extension` folder. If that exact folder is already loaded, use **Reload** instead. Open a fresh wizard tab showing **PROTOTYPE 0.13.1**. Copy any prompt work you need before reloading.

The helpers install model files. Chrome's extension installation is still an explicit user action. The ordinary rules-only review also works without either model download.

## Scope and verification

- Downloads go only into `extension/models`, which is excluded from Git commits, source snapshots and the normal release ZIPs.
- The Windows bundle includes the required reference data, inference runtime, helpers and instructions. It excludes model downloads, Git metadata, personal configuration and unrelated project materials.
- Installer checks are exercised with local fictional download fixtures, including installation from paths containing spaces and unsuccessful downloads. No live model weights are downloaded as part of release checks.
- Real model inference quality and first-time Chrome installation remain separate manual checks. See the [setup and limits](LOCAL_CLASSIFIER_SETUP.md), [release validation](../reviews/v0.13.1/validation.json) and [Windows package verification](../reviews/v0.13.1/windows-install-validation.json).

The original model-proposal safeguards from [0.13.0](REVISION_0.13.0.md), rubric values and ranking behavior are retained. The previous archives and the two supplied source folders remain preserved.
