# Build and extend Taskmaster

## Reproduce the desktop build

Use an isolated working folder, Node.js 22.14.0 and npm 10.9.2 for the tested toolchain. Review the lockfile first. From the repository root run `npm ci`, then `npm test`. The first command installs locked development dependencies. The second compiles TypeScript, bundles the plugin with esbuild and runs Node tests. Use `npm run build` for a build alone. Neither command installs a plugin in a vault.

The build includes the [MIT notice](../LICENSE) in `main.js`. Keep it intact when distributing the plugin. The deliverable in `dist/plugin/` consists of `main.js`, `manifest.json` and `styles.css`. Copy those three together into a separate practice vault as described in the [manual guide](../README.md#from-a-github-release). Other files under `dist/` include compiled tests and synthetic fixtures. Keep them out of release uploads.

Tests use fake programs and local processes. They do not prove live authentication, plan eligibility or compatibility with the current provider release. Run the [first task](../README.md#try-one-task) with each supported program before shipping. Use fictional prompts and a fresh vault. Check a cancellation, a retry, a second turn, reopening the note, disabling the plugin and restoring a known working build.

## Read the code in order

1. [Note format](../src/note.ts) defines the state, message, outgoing prompt and answer. A valid response has exactly `reply` and `memory` as nonempty strings plus `state` as `request`, `proposal`, `task`, `done` or `null`. A null state keeps the current label.
2. [Core](../src/core.ts) selects an adapter by ID and creates a single-use run. The host supplies a `NotePort` with an atomic update over the latest contents. The adapter cannot choose a destination note.
3. [Providers](../src/providers.ts) translate the request into each program's arguments and validate its completion events. [Process execution](../src/cli.ts) limits the environment, time and output. Input travels through stdin without a shell.
4. [Setup](../src/setup.ts) collects the path, program, model, project and one-turn permission. [Workspace](../src/main.ts) owns the Obsidian lifecycle and recovery. [Editor checks](../src/editor.ts) protect generated sections and reject stale edits.

## Run the sample provider

Open [the complete example](../test/example.test.ts). After building, run `node --test dist/test/example.test.js`. It creates a practice note in memory, supplies a fixed question about a ride, saves a proposed state and queues “Thirty minutes.” for the next draft. The test checks replay and rejects a second start. Change the fixed question, run `npm test` again and inspect the answer in your debugger.

This teaching adapter ignores the prompt. It has no network or child process to interrupt. It is compiled as a test and never registered in the desktop build.

## Add a real adapter

- Implement `ProviderAdapter` with a unique ID and plain provider label. Declare access, models, additions, replay and quota honestly. Check availability without sending a task. Distinguish missing, signed-out, unsupported and unknown conditions. Report unknown usage as `null`.
- Use `createRun` to capture one `RunSpec`. Validate the selected executable, session, model and folder again at start. Never construct a shell command from a note. Treat project instructions and program output as untrusted.
- Wire both cancellation methods to real process termination. Reject partial output, errors, permission denials and additional completions. Validate before caching. Keep replay scoped to that adapter and run. Send additions to `saveAddition`.
- For the desktop UI, extend the program registry, sign-in checks, request and decoder branches, model handling and setup guide. Describe actual restrictions before permission is granted. Do not install executables or broker logins.
- Extend [contract tests](../test/core.test.ts) with the new program's fixtures and expected flags. Verify isolation, a missing executable, quota limits, cancellation, stale note recovery, retry and two turns on disk. Recheck [editor tests](../test/editor.test.ts). Review the publisher's terms and document any new file, account or network access.

## Dependency credits

Obsidian supplies its plugin API, Electron and CodeMirror state at runtime. Node built-ins are external. The [build configuration](../build.mjs) bundles the project's own modules. No AI program is distributed. The development toolchain uses the Obsidian API types, CodeMirror state, Node types and esbuild under MIT terms, and TypeScript under Apache-2.0. Exact packages and integrity values are in the [lockfile](../package-lock.json). Review notices again if you start bundling dependencies.

[Home](../README.md)
