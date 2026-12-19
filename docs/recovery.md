# Recover a task or an installation

**Copy any unsaved text before reloading, disabling or quitting.** In particular, copy **Unsaved response** and **Unsaved addition** to a safe note. Check the copy, then choose **I copied this text** for each box. Recovery boxes can disappear when the plugin unloads.

## When a turn fails

| What you see | What to do |
| --- | --- |
| The plugin is missing | Check Windows, the app version, the active vault and its configuration folder. Confirm that the plugin folder is named `taskmaster-ai-workspace` and contains the three files directly. Restart Obsidian and check **Community plugins**. |
| No task appears | Open **Open workspace or create a task** and create a new task with a short, unique file name. An ordinary note lacks the task structure. |
| Program not found or unsupported | Open the official program independently. Check the exact application file and the supported account in [the connection guide](tasks.md). Select the actual local executable again. |
| Sign in, no models or check failed | Finish sign-in in the official program, verify plan access and network availability, then **Check access** again. A program update may change its supported commands. |
| **Ready** but no reply | Check usage in the official program. A weekly limit can block a turn even if a shorter window has capacity. Wait for renewal if exhausted. Check access again. A failed turn never selects another service automatically. |
| Permission or folder error | Choose an existing trusted local folder, select a model, finish editing, then check the one-turn permission. Changes may clear consent. |
| Timeout, cancellation or incomplete response | Wait for the turn to stop. Review the saved draft, including queued text, and shorten it if necessary. Review access again and choose **Retry** or **Send**. Retrying starts a new request that can consume quota. |
| Note changed, moved or contains other edits | Copy pending text and recovered answers first. Let the editor save. Inspect the latest note. Use **Reload from disk** only when ready to discard unsaved panel edits. Reopen a moved note by its new name. Merge the copies manually before sending. |
| Task note format changed | Preserve a separate copy. Restore a known good note from backup or create a new task and copy only the needed text into Draft. Keep the generated headings and properties intact. |

The program check has a 30-second limit per command. A task command has a five-minute limit and an 8 MiB combined output limit. These are local process limits. A provider may have its own limits.

## Disable, update or roll back

1. Finish or cancel the turn, save Draft and copy recovery boxes. Back up the notes and the current plugin folder outside the vault. Use **Forget path** for each provider if you want to clear local paths.
2. Under **Settings → Community plugins → Installed plugins**, turn off **Taskmaster - AI Workspace**. Leave Settings open for a few seconds. In testing with Obsidian 1.13.7, closing Settings immediately let the plugin start again on the next launch. Reopen the vault and check that the switch is still off before replacing files. If it is on, turn it off again, wait and repeat the check. Open a saved note to confirm you can read it as Markdown. The editor protections are inactive while disabled.
3. For a directory update, follow [Obsidian's update instructions](https://help.obsidian.md/community-plugins). For a manual update, close the vault, move the old plugin folder outside the vault and follow the [manual installation steps](../README.md#from-a-github-release) using a single release. Keep the old copy.
4. To roll back, disable the new version and close the vault. Move its folder outside the vault. Restore the entire previously working folder from your backup. Reopen the vault, enable the plugin and verify an existing practice task before sending real work. Avoid mixing files across versions.
5. If this is the first installation and no working backup exists, leave the plugin disabled. The separate `Taskmaster` notes folder holds your work. Keep it in place.

## Report a problem

Reproduce the issue with invented data in a practice vault. Include Windows, Obsidian, plugin and program versions, the provider label, steps and a sanitized error. Review every visible path and account in screenshots. Exclude notes, executable paths, credentials, raw logs and private workspaces. For a suspected exposure, stop sending and use a private reporting channel if the maintainer provides one.

[Home](../README.md)
