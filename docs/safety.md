# Privacy and security

**Use a practice vault, an empty project folder and invented data first.** A local executable can reach online services. Treat the selected program, the project and the provider as separate trust decisions. See [Obsidian's plugin security guidance](https://help.obsidian.md/plugin-security).

## Follow the data

| Action | What Taskmaster reads or writes | What may leave the device |
| --- | --- | --- |
| Open the workspace | Uses vault metadata to list Markdown tasks. Reads the selected task when you open it. | Listing tasks requires no AI request. Your own backup and sync settings still apply. |
| Create or save | Writes a Markdown note under `Taskmaster/` with the state, Memory, Responses and Draft. | Anyone with access to the vault or its synced copies may read all four. Collapsed Memory is plain text. |
| Check access | Starts the selected executable in `%LOCALAPPDATA%\Taskmaster\checks`. Saves a validated program path locally per vault and provider. | The program may contact its service for account status, models and usage. No task message is included in this check. |
| Send or retry | Saves the draft, checks access again and runs the selected program in the project folder. Passes instructions, a response format, task state, Memory, Draft and typed context through standard input. | Depending on your choice, the program may send data to Google, Anthropic or OpenAI. Local instructions, policies, tools or program settings may affect the request. |
| Save a response | Checks the answer structure and the note before updating it. Keeps an unsaved completed answer available for copying while the workspace instance survives. | A cancellation or a local save failure cannot recall data already submitted. |

Taskmaster does not attach the entire Responses section, scan the project for prompt content or include the task name as a separate prompt field. **Memory may repeat anything from earlier messages.** Switching providers on an existing task can share those details with a different service. Start a new task to leave that memory behind.

## What the restrictions cover

Every turn asks the program to use only supplied information, avoid tools and leave files alone. The controls in [the adapters](../src/providers.ts) differ.

- **Gemini** uses Antigravity plan mode, requests sandboxing and denies named write, edit and command tools. Additional instructions and tools may load.
- **Claude** requests safe, restricted operation, disables built-in tools, uses strict MCP configuration without supplied servers and requests no session persistence. Managed policies may still apply.
- **ChatGPT** uses ephemeral Codex execution with a read-only sandbox, ignores user configuration and disables the shell tool and multi-agent features. Folder instructions may still apply.

These controls do not isolate the program from Windows. In local tests, project instructions in `AGENTS.md` and `GEMINI.md` influenced Codex and Gemini replies. The absence of that effect in one Claude run cannot establish isolation. A folder name or a matching executable name does not prove trust. Avoid untrusted downloads, repositories and shared folders. Keep the project separate from the vault and sensitive files.

## Account and device checklist

- Use the publisher's own sign-in. Never paste a password, API key or session token into a note, executable field or support report. Taskmaster does not manage credentials. An executable may access its own local account files.
- Close active turns before changing accounts. Open the official program, confirm the account, then **Check access** again. The checkbox applies to one turn with the current account. It does not bind a specific identity.
- To clear a saved path, choose that provider and select **Forget path**. Repeat for each provider. Sign out in the official program separately. Copies of notes, provider activity and backups have their own retention policies.
- Review your plan and organization rules before sending confidential material. Consult the publisher's current terms and controls for [Google](https://antigravity.google/docs/getting-started/?tab=cli), [Claude Code](https://code.claude.com/docs/en/legal-and-compliance) or [Codex](https://learn.chatgpt.com/docs/codex/cli). The plugin makes no promise about provider retention or training.
- Treat generated links, instructions and summaries as untrusted. The plugin escapes embedded images and HTML in generated text. Other renderers and plugins may handle Markdown differently. Check links before following them.

[Recover safely](recovery.md) · [Home](../README.md)
