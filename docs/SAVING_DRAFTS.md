# Keep a manual saved draft

**Edit Working Draft. Save a dated copy when you want a milestone you can open later.**

The original **First Draft** and **Aishwarya Edit** folders stay as supplied. Working Draft is the connected Git working copy. Saved Drafts contains extra local copies you create deliberately.

## Save a copy

On Windows, double-click **Save a draft (Windows).cmd** inside Working Draft. On Mac, use **Save a draft (Mac).command**. Each creates a dated copy with the default label `manual-save` and shows where it was saved. Node 20 or newer must already be installed. The Mac helper has not been tested on a Mac in this revision; the command below uses the same cross-platform saving tool.

To choose your own label, run this from a terminal in **Working Draft**:

```sh
npm run save:draft -- --label before-feedback
```

Use any short label, such as `class-demo` or `after-review`. The tool creates a folder beside Working Draft, inside **Saved Drafts**. Its name includes the computer's local date, time and your label. It checks each copied file and never replaces an existing saved folder.

Node 20 or newer is needed for this development helper. People who only run the extension do not need Node.

## What is included?

The saved copy includes the source, documentation, tests, packaged releases and the complete `extension/data` directory that Chrome needs. A `snapshot-manifest.json` records the source version, file checksums and the current Git checkpoint when one is available. It copies the files currently on disk, including work you have not committed; the checkpoint is a reference, not a claim that the copy matches a clean commit.

It leaves out Git metadata, local output, caches, Office lock files, common local credential files, Mac ZIP metadata and downloaded models. Linked files and folders are skipped rather than followed. Exclusion rules do not inspect ordinary documents for personal information.

The basic extension works from the saved source. Optional model files can be downloaded through **Set up local AI helpers** on the plugin home page; follow the [model setup guide](LOCAL_CLASSIFIER_SETUP.md). Browser downloads belong to the loaded extension identity in this Chrome profile, so loading a saved folder as a different extension may require downloading them again. Saved copies do not include that profile's saved preferences, site-reminder opt-in/grants, browser model caches or operating-system API credentials. Personal Hicap/default-model choices also stay local; the shared source does not configure another person's API account. Common private JSON, key and environment files are excluded, but arbitrary documents are not scanned for secrets. A new extension identity also needs separate native-companion registration if you use personal API help.

The current **Open in an AI chat** route needs no model or API key, and the Site reminder is an optional permission-backed setting rather than a downloadable model. A source snapshot does not grant site access or enable the reminder by itself. Optional Fill empty chat box likewise asks for the selected origin on that computer; it does not make grants, prompt sessions or credentials portable.

## Use a saved copy

- **Keep making changes in Working Draft.** Opening an old saved folder for reference is fine; editing several copies makes it harder to know which is current.
- To try a saved version in Chrome, load its `extension` folder through **Load unpacked**. Load Working Draft's `extension` folder again when you return to the current version.
- A snapshot has no Git connection and does not upload itself. Use the Working Draft branch in GitHub Desktop to share changes with the group. See the [group workflow](GROUP_WORKFLOW.md).
- If saving fails, the new folder keeps a `SNAPSHOT_INCOMPLETE.txt` notice. Do not treat that folder as a finished copy. Completed saves contain `snapshot-manifest.json` and no incomplete notice.

Manual folders are convenient milestones. Git commits provide the detailed change history; keep using both when they help.

If you copy the folder yourself in File Explorer, leave out the hidden **`.git` file**, downloaded `extension/models`, and local output. Working Draft uses a `.git` file to connect to the shared repository; carrying that file into another folder does not create an independent repository. The save helper leaves it out for you.
