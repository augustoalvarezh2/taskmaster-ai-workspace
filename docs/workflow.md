# Why keep a task in a note?

A decision should still make sense when you reopen the project tomorrow. Taskmaster keeps the conversation in a readable file and gives the next turn a shorter, editable-by-request account of the work. You can check what carried forward before asking the next question.

## A small experiment

Ask for a 30-minute bike ride on quiet streets. Read the answer, then expand Memory. Close the workspace, reopen the task and ask about your two constraints. If the route matters and the summary missed it, include the route in Draft. For exact wording, quote the original passage yourself.

Each send starts a fresh run. The [prompt builder](../src/note.ts) supplies the latest summary, state, new message and optional context. A long Responses section stays available for you to read. The summary can still grow, omit details or contain mistakes. This design makes the input easier to inspect. It offers no measured guarantee about cost, speed or answer quality.

## Choose the right surface

The comparisons below describe these workflows. Provider features and defaults can change.

| Where you work | What it is good at | Why Taskmaster takes a different approach | What you give up |
| --- | --- | --- | --- |
| [Codex CLI](https://learn.chatgpt.com/docs/codex/cli) | Inspecting files, editing code and running tools in a project. | For planning, Taskmaster requests read-only, ephemeral Codex runs with the shell disabled. The note keeps the decisions across runs. | You supply the relevant material. Use the CLI directly to implement changes or run tests. |
| [Interactive Claude Code](https://code.claude.com/docs/en/interactive-mode) | Conversing in a terminal and reviewing changes with interactive controls. | Taskmaster sends one structured request through the official executable. It validates the result before replacing Memory. | No interactive tool approvals or terminal conversation controls in the task panel. An invalid structured answer may require a retry. |
| [Codex in an editor](https://learn.chatgpt.com/docs/codex/ide) | Using open files and selected code as context and reviewing edits in place. | An Obsidian task has explicit text fields, so another open note is never automatically attached by the plugin. | You must paste the excerpt you want considered. There is no editor selection handoff. |
| [Claude Code in VS Code](https://code.claude.com/docs/en/vs-code) | Reviewing plans and project edits beside source files. | The same Draft, Memory and Responses layout works for all three programs. Your notes remain readable after disabling Taskmaster. | There is no inline code comparison or accept-changes control. Review implementation separately. |
| [Antigravity CLI](https://antigravity.google/docs/cli/reference/?app=antigravity) | Working directly with the agent's own modes and commands. | Taskmaster lists Gemini models, requests plan mode and queues additions for the next draft so the sent request stays stable. | You cannot steer a running turn here. For a change of direction, cancel and review the draft before resending. |

## What stays under your control

The task state is a progress label. The one-turn permission is a separate decision. A model marking a task completed cannot authorize the next send. Taskmaster keeps the selected provider on failure, which avoids sharing a task with a different provider without your choice. It also means a service outage or quota limit can interrupt work.

The folder is where the official program runs. It can supply additional instructions independently of the text fields. Read [privacy and security](safety.md) before switching projects or providers.

[Use a task](tasks.md) · [Home](../README.md)
