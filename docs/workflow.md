# Why keep a task in a note?

A decision should still make sense when you reopen the project tomorrow. Taskmaster keeps the conversation in a readable file and gives the next turn a shorter, editable-by-request account of the work. You can check what carried forward before asking the next question.

## A small experiment

Ask for a 30-minute bike ride on quiet streets. Read the answer, then expand Memory. Close the workspace, reopen the task and ask about your two constraints. If the route matters and the summary missed it, include the route in Draft. For exact wording, quote the original passage yourself.

Each send starts a fresh run. The [prompt builder](../src/note.ts) supplies the latest summary, state, new message and optional context. A long Responses section stays available for you to read. The summary can still grow, omit details or contain mistakes. This design makes the input easier to inspect. It offers no measured guarantee about cost, speed or answer quality.

## What Taskmaster adds to your AI tools

**One task across assistants.** The same Draft, Memory and Responses follow you from Claude to ChatGPT to Gemini. You can switch without moving a conversation between a terminal, an editor and a chat window.

**Control over what goes into the next turn.** Instead of relying on which files are open or selected in [VS Code](https://code.claude.com/docs/en/vs-code) or [another editor](https://learn.chatgpt.com/docs/codex/ide), you can check the task summary and paste the exact excerpt you want to discuss. Taskmaster never attaches another note just because it is open.

**A consistent planning workflow.** Taskmaster checks the structure of each reply before replacing Memory. It also sets up each program for planning:

- [Codex CLI](https://learn.chatgpt.com/docs/codex/cli): Taskmaster requests a temporary, read-only run with the shell disabled.
- [Claude Code](https://code.claude.com/docs/en/interactive-mode): Taskmaster sends a single request with tools and session persistence disabled.
- [Antigravity CLI](https://antigravity.google/docs/cli/reference/?app=antigravity): Taskmaster requests plan mode and denies file writes, edits and shell commands in the permission settings.

The panel is for planning, not applying code changes. Additions made during a run go into the next draft. To change the current request, cancel it and review the draft before resending.

## What stays under your control

The task state is a progress label. The one-turn permission is a separate decision. A model marking a task completed cannot authorize the next send. Taskmaster keeps the selected provider on failure, which avoids sharing a task with a different provider without your choice. It also means a service outage or quota limit can interrupt work.

The folder is where the official program runs. It can supply additional instructions independently of the text fields. Read [privacy and security](safety.md) before switching projects or providers.

[Use a task](tasks.md) · [Home](../README.md)
