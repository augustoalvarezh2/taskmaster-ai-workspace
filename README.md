# Taskmaster - AI Workspace for Obsidian

**Taskmaster is an AI workspace inside Obsidian.** Plan a feature, compare designs or write a test plan in a Markdown note. Connect Claude Code for Claude, Codex CLI for ChatGPT or Antigravity CLI for Gemini.

**The memory belongs to the task, not the chat.** Switch assistants without copying a transcript or explaining the project all over again.

## Why Taskmaster?

- **Start fresh on every send.** Taskmaster sends your new message, the latest task summary, the task status and any project context you provide. It leaves the conversation history out.
- **See what carries over.** After each successful turn, **Memory** summarizes decisions, progress and open questions. Check it before you switch assistants and add any missing detail to your next message.
- **Keep the original answers.** The full history stays in **Responses** in your Markdown note. You can search it in Obsidian and read it even with Taskmaster disabled.

For example, ask Claude to design a checkout that lets customers buy without an account. Tomorrow, check that **Memory** includes guest checkout, switch to ChatGPT and ask *“Which edge cases should we test?”* ChatGPT gets the decision without the entire design discussion.

[Install on Windows](#install-on-windows) · [Try a practice task](#try-one-task)

## Requirements and privacy

**Windows desktop only.** Taskmaster requires Obsidian 1.13.0 or later. The manual package was tested with Obsidian 1.13.7 and 1.15.1. You can create tasks and save drafts offline. AI replies require an internet connection, an eligible account and [one separately installed AI program](docs/tasks.md). Your provider may require payment and each retry can count toward your limits.

**Before connecting**, know what leaves your PC. Taskmaster launches your chosen executable outside the vault. That program can contact Google, Anthropic or OpenAI to check access and process your task. It runs in a folder you choose and may load files, instructions or tools. Checks use `%LOCALAPPDATA%\Taskmaster\checks`. The plugin sends Draft, Memory, state and optional context to the program. It has no telemetry, installer or account manager. [Read the privacy and security guide](docs/safety.md) before using real data.

## Install on Windows

1. Get [Obsidian for Windows](https://obsidian.md/download). Open it and create a new vault for practice. A vault is a folder of notes. Remember its location.
2. In **Settings → Community plugins**, review the warning and allow community plugins only in this practice vault if you trust the code. They can run with your user permissions. See [Obsidian's instructions](https://help.obsidian.md/community-plugins).
3. Use one installation route below. Start with the manual route if there is no directory entry yet.

### From a GitHub release

1. On this repository's GitHub page, open **Releases** and choose a published version. Under **Assets**, download `taskmaster-ai-workspace-0.1.0.zip` for version 0.1.0. GitHub's **Source code** archives are for developers. If there is no release, wait for one.
2. Close the practice vault. In File Explorer, right-click the download and choose **Extract All**. Open the extracted folder until you see `main.js`, `manifest.json` and `styles.css` together.
3. In the vault folder, open `.obsidian`. Enable **View → Show → Hidden items** if necessary. Create a folder named `plugins` inside it if missing. If you changed the vault configuration folder, use that folder in place of `.obsidian`.
4. Copy the folder containing the three files into `plugins`. Its name must be `taskmaster-ai-workspace`. Check that `.obsidian\plugins\taskmaster-ai-workspace\main.js` exists without an extra folder level. Keep the ZIP outside the vault.
5. Reopen the vault. Under **Settings → Community plugins → Installed plugins**, enable **Taskmaster - AI Workspace**. Leave Settings open for a few seconds so Obsidian can save the change. If it is missing, [check the installation](docs/recovery.md).

### From Community plugins once listed

In **Settings → Community plugins → Browse**, search for **Taskmaster - AI Workspace**. Check that the author is **Token Devourer** and the source points to this repository. Choose **Install**, then **Enable**. Listing depends on [Obsidian review](https://docs.obsidian.md/Plugins/Releasing/Submit%20your%20plugin).

## Try one task

1. In File Explorer, create an empty local folder called **Ride practice** outside the vault. Right-click it and choose **Copy as path**. This is where the AI program runs. Your note stays in the vault.
2. In Obsidian press **Ctrl+P**. Search for **Open workspace or create a task**. In **New task name**, type **Saturday ride** and select **Create task**.
3. In **Draft**, enter *I have 30 minutes for a Saturday bike ride. Remember that I prefer quiet streets. Ask me one question about the route.* Select **Save draft**.
4. [Connect one official program](docs/tasks.md) and check access. Paste the folder path in **Trusted project folder on this PC**. Leave **Project context** empty.
5. Read **Review access**. Allow one turn only if you trust the program and folder. Select **Send**. Wait for **Response saved**.
6. Read **Responses**, then expand **Memory**. Look for the 30-minute limit and quiet streets. If either is missing, restate it in Draft. Otherwise try *What were my two constraints?* Review access again and send. Check both details in the second reply.

Find the saved note in `Taskmaster/Saturday ride.md`. You can read it with the plugin disabled.

## Go further

- [Choose a provider, save work and resume a task](docs/tasks.md)
- [How task memory works across assistants](docs/workflow.md)
- [What gets shared, permissions and account changes](docs/safety.md)
- [Fix a failed turn, disable the plugin or roll back](docs/recovery.md)
- [Build, test and write an example provider](docs/development.md)

## License

Copyright © 2026 Token Devourer. Taskmaster is distributed under the [MIT License](LICENSE).

This is an independent community project. Obsidian and the AI programs are separate products supplied by their respective publishers.
