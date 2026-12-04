# Work on Prompt Wizard together

Each person keeps a copy on their own computer. GitHub stores the shared versions; GitHub Desktop helps you send and receive changes. It does not update everyone's files as they type.

[Run the extension](../README.md#get-started) · [First upload](#owner-first-upload-only) · [Make a change](#make-a-change) · [Receive updates](#receive-updates)

## Working Draft on this computer

The development folder **Working Draft** is connected to the existing repository on the separate **working-draft** branch. The original GitHub clone remains on **main**. These are two working folders with shared Git history, not two online repositories. **First Draft** and **Aishwarya Edit** are preserved source copies.

In GitHub Desktop, select `prompt-wizard`, then use the **Worktree** dropdown to select Working Draft. If the dropdown has not appeared, focus the Desktop window again. Check that the branch says **working-draft** before sharing changes. GitHub documents [switching between connected working folders](https://docs.github.com/en/desktop/making-changes-in-a-branch/managing-worktrees-in-github-desktop).

The branch stays local until you choose **Publish branch**. Publishing sends its saved commits to the existing repository; a pull request can then propose them into main. Ordinary main-branch instructions below apply to the original clone or teammates' own clones. Avoid switching the same branch into two folders simultaneously.

Use [Save a dated draft](SAVING_DRAFTS.md) for extra manual copies. It removes the Git link from the saved copy, while Working Draft retains the connection for future edits.

## Set up once

1. Install [GitHub Desktop](https://desktop.github.com/) and sign in with your own GitHub account.
2. For a private repository, the owner invites group members through **Settings → Collaborators → Add people**. Accept the invitation before cloning. See [GitHub's invitation guide](https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/repository-access-and-collaboration/inviting-collaborators-to-a-personal-repository).
3. In Desktop, choose **File → Clone repository**, select the project or use its URL, and choose a new local folder. **Clone** makes a connected copy on your computer; it does not create another online repository. See [GitHub's cloning guide](https://docs.github.com/en/desktop/adding-and-cloning-repositories/cloning-and-forking-repositories-from-github-desktop?platform=windows).
4. Open that cloned folder in your editor or coding assistant. Use this same folder for future work.

If the owner has only uploaded some files so far, they should finish the next section before the group starts editing.

## Owner: first upload only

Keep the original working project as a backup during this step.

1. Clone the existing online repository into a **new folder**, separate from the original project.
2. Open the clone in File Explorer. Copy the **contents** of the prepared clean project folder into it, including the `.gitignore`. Merge folders and replace matching project files with the current local versions. Leave the clone's `.git` folder alone. Do not put the whole project inside another folder in the clone.
3. Return to Desktop and review **Changes**. Include all intended project files. Type a short summary such as `Add complete working prototype`, choose **Commit to main** (or the displayed default branch), then **Push origin**. A commit saves a version locally; pushing uploads it. See [GitHub's commit and push guide](https://docs.github.com/en/desktop/making-changes-in-a-branch/committing-and-reviewing-changes-to-your-project-in-github-desktop?platform=windows).
4. Check the repository website: `README.md`, `extension/`, `docs/`, `tests/` and `tools/` should be at its top level. Confirm `extension/manifest.json` and `extension/data/reference.json` are present.

Existing partial uploads can stay: cloning preserves them, and this step adds the missing files. These instructions assume those uploads came from the same project and nobody else has started changing them.

**After this step, work from the clone.** Open it in your coding assistant and load its `extension` folder in Chrome. Keep the old project as a backup rather than editing both copies. Prepared upload folders are snapshots, so use the connected clone for future changes.

## Run the extension

Open `chrome://extensions`, turn on **Developer mode**, choose **Load unpacked**, and select the clone's **`extension` folder** containing `manifest.json`. No Node, Python or API key is needed to use it.

Keep that folder on your computer. Chrome reads the files from it. See the [README walkthrough](../README.md#get-started) for the demo.

The current edition is **v0.16.8**. Check that the sidebar shows that version after updating. Ordinary review and the browser **Open in an AI chat → Copy & open** route need no API key or helper installation. Optional **Fill empty chat box** asks for the selected site's access; **Copy & open** keeps working without it. Each group member chooses their own optional model downloads, chat-site access and personal API connection on their computer; those settings, permissions and credentials do not travel through Git.

## Make a change

For group work, give each change its own **branch**: a named set of changes that can be reviewed before joining the shared version.

1. Select **main** in Desktop, click **Fetch origin**, then **Pull origin** if offered. Start with no unfinished local edits.
2. Choose **Current Branch → New Branch** and use a short name such as `clearer-feedback`. See [GitHub's branch guide](https://docs.github.com/en/desktop/making-changes-in-a-branch/managing-branches-in-github-desktop).
3. Edit files in the cloned folder, save, and try the affected flow. Reload the extension to try code changes.
4. Review Desktop's **Changes**, write a summary of what changed, and **Commit**. Choose **Publish branch** the first time, then **Push origin** for later commits.
5. Use Desktop's pull request option to propose the branch into **main**. A pull request is a page where the group can inspect the changes, discuss them and combine them with the shared version. Ask a teammate to review it before merging.

Small, focused changes are easier to combine. If two people need to edit the same part, coordinate first. When Git reports a conflict, the overlapping edits need review before they can be combined.

## Receive updates

In Desktop, select **main**, click **Fetch origin**, then **Pull origin** if updates are available. This downloads changes already merged into main. It does not automatically update a separate branch you are still working on. See [GitHub's sync guide](https://docs.github.com/en/desktop/working-with-your-remote-repository-on-github-or-github-enterprise/syncing-your-branch-in-github-desktop).

To try updated extension files, copy any prompt work you want to keep, click **Reload** on the extension's card at `chrome://extensions`, then open a fresh wizard tab. If Chrome is still loading an old downloaded folder, load the clone's `extension` folder instead.

Record the exact build when sharing feedback. For the reminder, open Optional tools, **More tools and references** if needed, then **Review preferences → Site reminder**. It starts off and requires optional site access. Its button opens the wizard without capturing text; **×** hides it for the page and **Turn off** removes reminder access. Do not share API keys or assume another member's browser/model setup is already available.

## Which files belong together?

| Folder or file | Purpose |
| --- | --- |
| `extension/` | The complete runnable extension, including required bundled data. |
| `docs/`, root documents, `data/`, `codex/` and reference workbooks | Shared guidance, specifications and development inputs. |
| `tests/` and `tools/` | Checks and development utilities. |
| `dist/` and `reviews/` | Packaged versions and saved review evidence. A ZIP is a release snapshot; it does not update when source files change. |
| `.gitignore` | Excludes local output, temporary files and local credentials from new Git commits. |
| `output/` | Local working material and prepared upload copies; excluded from sharing. |

Do not remove `extension/data/` just because some data is generated: Chrome needs it. Git follows `.gitignore` automatically, but it does not remove a file that was already committed. Empty folders are not stored; folders containing tracked files are preserved.

## Just want to try it?

Group members with repository access can choose **Code → Download ZIP**, extract it and load `extension/`. This gives a snapshot. Desktop is easier for people who will keep contributing or receiving updates.
