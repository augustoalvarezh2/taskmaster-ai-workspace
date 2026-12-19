# Connect a program and work on a task

[Install Taskmaster and create a practice note](../README.md) first. You only need one of the programs below. A command-line program runs in Windows Terminal. The browser chat and a code editor extension alone cannot run a Taskmaster turn.

## Connect one account

Use the publisher's Windows instructions linked below. If the guide asks you to open PowerShell, open Start, search for **PowerShell** and launch it as your normal user. Run setup only from a publisher you trust. Open the program in a trusted empty folder for its first sign-in. Complete any browser prompts there.

| Provider in Taskmaster | Install and open | Sign in | Application file to select | What to expect |
| --- | --- | --- | --- | --- |
| Gemini | [Antigravity CLI](https://antigravity.google/docs/getting-started/?tab=cli), then `agy` | Google | `agy.exe` | Choose an available Gemini model. Check the weekly and shorter usage windows when shown. |
| Claude | [Claude Code](https://code.claude.com/docs/en/quickstart), then `claude` | Claude.ai in Claude Code | `claude.exe` | Claude default. Check limits in the official program. |
| ChatGPT | [Codex CLI](https://learn.chatgpt.com/docs/codex/cli), then `codex` | Sign in with ChatGPT in Codex | `codex.exe` | ChatGPT default. Check limits in the official program. |

For Claude, sign in directly in the official, unmodified Claude Code program using your own account. Taskmaster checks for a Claude.ai session there. It cannot use an API key or cloud account in this version. Review [Anthropic’s conditions](https://code.claude.com/docs/en/legal-and-compliance) before use.

1. Return to the task. Under **Connect a program**, choose **Provider**. You can also open its official guide here.
2. Choose **Browse…** and select the installed application. Alternatively, locate it in File Explorer, right-click **Copy as path** and paste into **Full path**. Search the installation folder for the exact file name above. For Antigravity try `%LOCALAPPDATA%\agy\bin` in the address bar. Use a native Windows application on a local drive. Shortcuts, scripts and Linux paths will not work.
3. Select **Check access**. This runs the file you chose. It checks the account, supported models and available usage information without sending your draft. Wait for **Ready**. If there are several models, choose one. **Quota unknown** means no reliable reading is available. A successful check does not reserve capacity.
4. Under **Choose a project**, paste the path to your empty practice folder. Optional context is text you type yourself, such as *The park closes at dusk*. It can reach the service and become part of Memory.
5. Return to the [practice exercise](../README.md#try-one-task). Repeat with a separate task name for each provider you want to compare. This keeps the earlier provider's memory out of the new test.

## What a turn changes

| Area | What you do | After a successful turn |
| --- | --- | --- |
| Draft | Write one request. Use **Save draft** to keep it without sending. | Your message moves into Responses. The next draft starts empty unless you queued text. |
| Responses | Review the conversation and the provider label. | The new message and answer are appended. |
| Memory | Expand the summary and check decisions and open questions. | A new summary replaces the previous one. Correct omissions in the next draft. |

The model can suggest a state. **Existing tasks** shows Requests (`request`), Proposals (`proposal`), Queue (`task`) or Completed (`done`). A new note starts as a request. These labels describe progress. Verify the work yourself before relying on a completion label.

## Pause, add a thought or return tomorrow

- While waiting, use **Add to the next draft**. That text is saved when the current turn ends. It cannot steer the running request.
- **Cancel turn** requests a stop. Closing the workspace can leave the turn running. Reopen it to cancel. Wait for completion and check the draft before exiting Obsidian.
- Save before switching notes. Right-click a task note and choose **Open in Taskmaster**, use **Open current task** from the command palette or select it in **Existing tasks → Open task**. You can also reach the workspace via **Settings → Taskmaster - AI Workspace → Open setup and tasks**.
- Recheck access after closing the panel or switching accounts. Choose the project again after loading a task and re-enter relevant context. Review the permission after changes and before every send.
- Use the workspace or edit below **Draft** in the Markdown note. Keep headings and properties intact. Avoid editing the same task in two places during a turn.

[If something goes wrong](recovery.md) · [Privacy and security](safety.md) · [Home](../README.md)
