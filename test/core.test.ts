import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, writeFileSync, readFileSync } from 'node:fs';
import { resolve, join } from 'node:path';
import { workspace, type NotePort, type RunSpec } from '../src/core.js';
import { newTask, readNote, renderNote, validateAnswer } from '../src/note.js';
import { provider, type ProviderId } from '../src/providers.js';
import { execute, type Command, type Execute } from '../src/cli.js';

const root = resolve('dist', 'fixtures');
const project = join(root, 'Selected project');
const vaultA = join(root, 'Vault A');
const vaultB = join(root, 'Vault B');
for (const path of [project, vaultA, vaultB]) mkdirSync(path, { recursive: true });
const files = { gemini: 'agy.exe', claude: 'claude.exe', chatgpt: 'codex.exe' };
for (const name of Object.values(files)) writeFileSync(join(root, name), '');
writeFileSync(join(vaultB, 'private.md'), 'PRIVATE_VAULT');
writeFileSync(join(root, 'profile.md'), 'PRIVATE_PROFILE');
writeFileSync(join(project, 'AGENTS.md'), 'PRIVATE_RULES');

const answer = { reply: 'First response\n## Draft\n> [!memory]- Memory', memory: 'Next\nstep', state: 'task' };
const message = 'A & B | <input> $HOME\n## Draft\n🚲';
const credentials = JSON.stringify({ loggedIn: true, authMethod: 'claude.ai' });
const ok = (out: string) => ({ code: 0, out, err: '' });
const json = JSON.stringify;
function response(id: ProviderId, value: unknown) {
  switch (id) {
    case 'claude': return json({ type: 'result', subtype: 'success', is_error: false, result: json(value) });
    case 'gemini': return json({ event: 'result', result: { status: 'SUCCESS', structured_output: value } });
    case 'chatgpt': return json({ type: 'item.completed', item: { type: 'agent_message', text: json(value) } }) +
      '\n' + json({ type: 'turn.completed' });
  }
}
function mock(id: ProviderId, send: Execute, login = true) {
  const calls: Command[] = [];
  const install = { exe: join(root, files[id]), diagnosticsDir: root };
  const adapter = provider(id, install, async command => {
    calls.push(command);
    if (command.input) return send(command);
    if (!login) return { code: 1, out: '', err: '' };
    if (command.args[0] === 'models') return ok('gemini-test\tExample\nclaude-other\tOther');
    if (command.args[0] === 'usage') return ok('{}');
    return ok(id === 'claude' ? credentials : 'Logged in using ChatGPT');
  });
  const selection = { provider: id, project, model: id === 'gemini' ? 'gemini-test' : id + ':default', context: 'Chosen' };
  const spec: RunSpec = { ...selection, prompt: 'Hello', saveAddition: async () => {} };
  return { adapter, calls, selection, spec };
}
function noteFile(draft = message) {
  let source = newTask(draft);
  return {
    key: 'Task.md',
    read: async () => source,
    update: async transform => { source = transform(source); }
  } satisfies NotePort;
}

for (const id of Object.keys(files) as ProviderId[]) {
  test(id + ' | installation, sign-in, model list, unknown quota and invalid selection', async () => {
    const never = async () => assert.fail('Unexpected prompt');
    assert.equal(await provider(id, { exe: '', diagnosticsDir: root }, never).available(), 'missing');
    const signedOut = mock(id, never, false).adapter;
    assert.equal(await signedOut.available(), 'signed-out');
    assert.deepEqual(await signedOut.listModels(), []);
    const { adapter, spec, calls } = mock(id, never);
    assert.equal(await adapter.available(), 'ready');
    assert.deepEqual((await adapter.listModels()).map(m => m.id), [spec.model]);
    assert.equal(await adapter.usage(), null);
    await assert.rejects(adapter.createRun({ ...spec, model: '--unsafe' }).start(), /model/);
    await assert.rejects(adapter.createRun({ ...spec, project: 'relative' }).start(), /folder/);
    assert(!calls.some(c => c.input));
  });

  test(id + ' | two sends, explicit context, fresh session and reopen', async () => {
    const { adapter, selection, calls } = mock(id, async () => ok(response(id, answer)));
    const file = noteFile();
    const first = await workspace([adapter]).send(file, selection);
    await first.result;
    const reopened = readNote(await file.read());
    assert.equal(reopened.memory, answer.memory);
    assert.equal(reopened.state, 'task');
    assert(reopened.history.includes('🚲'));
    assert.equal(reopened.draft, '');
    await first.add('Second');
    const next = await workspace([adapter]).send(file, selection);
    await next.result;
    const sent = calls.filter(c => c.input);
    assert.equal(sent.length, 2);
    for (const { args, input, cwd } of sent) {
      assert.equal(cwd, project);
      assert.doesNotMatch(args.join(' '), /dangerously|--resume|--continue|--trust|Chosen|🚲/);
      assert.match(input!, /Chosen/);
      assert.doesNotMatch(input!, /PRIVATE_|First response/);
      if (id === 'claude') assert(args.includes('--restricted') && args[args.indexOf('--tools')+1] === '');
      if (id === 'chatgpt') {
        assert(args.includes('read-only') && args.includes('--ephemeral'));
        assert(!args.includes('--no-subagents'));
        for (const flag of ['multi_agent', 'multi_agent_v2', 'shell_tool'])
          assert.equal(args[args.indexOf(flag) - 1], '--disable');
      }
      if (id === 'gemini') assert(args.includes('plan') && args.includes('--sandbox'));
    }
    assert.match(sent[0]!.input!, /🚲/);
    assert.match(sent[1]!.input!, /Second/);
    assert.match(sent[1]!.input!, /Next/);
    assert.doesNotMatch(sent[1]!.input!, /🚲/);
    const final = await file.read();
    assert.equal(renderNote(readNote(final)), final);
    assert.equal(readNote(final).history.split('> [!answer]').length, 3);
  });

  test(id + ' | incomplete output, permissions, interruption and retry', async () => {
    const file = noteFile();
    await file.update(text => renderNote({ ...readNote(text), memory: 'Keep this' }));
    const before = await file.read();
    const failures = [
      ok(response(id, { reply: 'No memory' })), ok(response(id, answer).slice(0, -2)),
      { code: 1, out: response(id, answer), err: 'Permission denied: PRIVATE_PROFILE' },
      { code: null, out: '', err: 'Interrupted' }
    ];
    const { adapter, selection } = mock(id, async () => failures.shift() ?? ok(response(id, answer)));
    const app = workspace([adapter]);
    while (failures.length) {
      const turn = await app.send(file, selection);
      await assert.rejects(turn.result, error => !String(error).includes('PRIVATE_'));
      assert.equal(turn.replay(), null);
      assert.equal(await file.read(), before);
    }
    const retry = await app.send(file, selection);
    await retry.result;
    assert.deepEqual(retry.replay(), answer);
  });

  test(id + ' | cancellation, forced stop, duplicate send and queued text', async () => {
    for (const action of ['stop', 'kill'] as const) {
      const file = noteFile();
      const { adapter, selection } = mock(id, async () => ok(response(id, answer)));
      const app = workspace([adapter]);
      const run = await app.send(file, selection);
      const duplicate = app.send(file, selection);
      const addition = run.add('Late');
      run[action]();
      await Promise.all([assert.rejects(duplicate, /already/), addition, assert.rejects(run.result, /cancelled/)]);
      assert.equal(readNote(await file.read()).draft, message + '\nLate');
    }
  });

  test(id + ' | replay is scoped to the original adapter and run', async () => {
    const send = async () => ok(response(id, answer));
    const { adapter, spec } = mock(id, send);
    const run = adapter.createRun(spec);
    await run.start();
    await assert.rejects(run.start(), /already/);
    assert.deepEqual(adapter.replay(run), answer);
    assert.equal(mock(id, send).adapter.replay(run), null);
    assert.equal(mock(id === 'claude' ? 'gemini' : 'claude', send).adapter.replay(run), null);
  });
}

test('A single fenced JSON answer is accepted, partial fences and surrounding text are not', async () => {
  const code = '\u0060\u0060\u0060';
  const block = code + 'json\n' + JSON.stringify(answer) + '\n' + code;
  for (const result of [block, block.slice(0, -1), 'Extra text\n' + block, block + '\n' + block]) {
    const { adapter, spec } = mock('claude', async () =>
      ok(json({ type: 'result', subtype: 'success', is_error: false, result })));
    const run = adapter.createRun(spec);
    if (result === block) assert.deepEqual(await run.start(), answer);
    else await assert.rejects(run.start(), /complete/);
  }
});

test('Strict contract and structural markers', () => {
  for (const invalid of [null, {}, { ...answer, state: 'constructor' }, { ...answer, state: 'Task' },
    { ...answer, memory: ' ' }, { ...answer, reply: '' }, { ...answer, path: 'unexpected' }])
    assert.throws(() => validateAnswer(invalid));
  assert.throws(() => readNote('ordinary note'));
  assert.throws(() => readNote(newTask().replace('## Responses', '## Response')));
  assert.equal(readNote(newTask(message).replaceAll('\n', '\r\n')).draft, message);
});

test('A changed note is never overwritten. A completed answer is recoverable.', async () => {
  const file = noteFile();
  const { adapter, selection } = mock('claude', async () => {
    await file.update(() => newTask('Edited'));
    return ok(response('claude', answer));
  });
  const app = workspace([adapter]);
  await assert.rejects(app.send(file, { ...selection, provider: 'other' }), /Choose/);
  const run = await app.send(file, selection);
  await assert.rejects(run.result, /changed/);
  assert.equal(await file.read(), newTask('Edited'));
  assert.deepEqual(run.replay(), answer);
});

test('Additions survive successful completion and failed writes', async () => {
  const file = noteFile();
  const { adapter, selection } = mock('gemini', async () => ok(response('gemini', answer)));
  const app = workspace([adapter]);
  const run = await app.send(file, selection);
  await run.add('Queued');
  await run.result;
  assert.equal(readNote(await file.read()).draft.trim(), 'Queued');
  const before = await file.read();
  const failure = await app.send({ ...file, update: async () => { throw new Error('Disk full'); } }, selection);
  await assert.rejects(failure.result, /Disk full/);
  assert.equal(await file.read(), before);
  assert.deepEqual(failure.replay(), answer);
});

test('Controlled end-to-end run with child processes, file storage and two vaults', async () => {
  const key = join(vaultA, 'Test task.md');
  const file: NotePort = {
    key, read: async () => readFileSync(key, 'utf8'),
    update: async change => writeFileSync(key, change(readFileSync(key, 'utf8')))
  };
  writeFileSync(key, newTask(message));
  const script = [
    "let input = ''; process.stdin.setEncoding('utf8');",
    "process.stdin.on('data', text => input += text);",
    "let sent = false; function reply() { if (sent) return; sent = true;",
    "if (!input.includes('🚲') || input.includes('PRIVATE_') || process.env.TEST_PRIVATE) process.exit(2);",
    "console.log(process.argv[1]); }",
    "process.stdin.on('data', () => { if (input.endsWith('\\n')) reply(); });",
    "process.stdin.on('end', reply);"
  ].join('\n');
  process.env.TEST_PRIVATE = 'PRIVATE_PROFILE';
  try {
    for (const id of Object.keys(files) as ProviderId[]) {
      const { adapter, selection } = mock(id, cmd => execute({ ...cmd,
        exe: process.execPath, args: ['-e', script, response(id, answer)] }));
      const run = await workspace([adapter]).send(file, selection);
      await run.result;
      assert.equal(readNote(await file.read()).memory, answer.memory);
      await run.add(message);
    }
    assert.equal(readFileSync(join(vaultB, 'private.md'), 'utf8'), 'PRIVATE_VAULT');
  } finally { delete process.env.TEST_PRIVATE; }
});

test('Generated embeds and HTML stay inert, with lossless memory round trip', async () => {
  const unsafe = '![image](https://example.org/image) ![[Local]] <img src=x> &lt; &#33;[';
  const file = noteFile('Hello');
  const { adapter, selection } = mock('claude', async () =>
    ok(response('claude', { reply: unsafe, memory: unsafe, state: null })));
  await (await workspace([adapter]).send(file, selection)).result;
  assert.doesNotMatch(await file.read(), /!\[|<img/);
  assert.equal(readNote(await file.read()).memory, unsafe);
  assert.equal(readNote(await file.read()).state, 'request');
});

test('Unavailable program after selection keeps the draft, without switching providers', async () => {
  const file = noteFile();
  const { selection } = mock('gemini', async () => assert.fail());
  let disappeared = false;
  const selected = provider('gemini', { exe: join(root, files.gemini), diagnosticsDir: root }, async command => {
    if (disappeared) throw new Error('Missing');
    return ok(command.args[0] === 'models' ? 'gemini-test\tExample' : '');
  });
  assert.equal((await selected.listModels()).length, 1);
  disappeared = true;
  const other = mock('claude', async () => assert.fail());
  const run = await workspace([selected, other.adapter]).send(file, selection);
  await assert.rejects(run.result, /not ready/);
  assert.equal(other.calls.length, 0);
  assert.equal(await file.read(), newTask(message));
});

test('Consecutive turns have separate callouts in the preview', async () => {
  const file = noteFile('Help me plan a short bike ride for Saturday.');
  const replies = [
    { state: 'proposal', memory: 'Plan a short Saturday ride. Route undecided.',
      reply: 'Would you prefer a riverside path or a loop around the park?' },
    { state: 'task', memory: 'Saturday ride in the park. Allow 30 minutes. Start time undecided.',
      reply: 'Plan on 10 minutes out, 10 minutes back and a 10-minute break. What time would you like to start?' }
  ];
  const { adapter, selection } = mock('chatgpt', async () => ok(response('chatgpt', replies.shift())));
  const first = await workspace([adapter]).send(file, selection);
  await first.result;
  await first.add('The park. I have 30 minutes.');
  const next = await workspace([adapter]).send(file, selection);
  await next.result;
  await next.add('Let’s start at 9 a.m.');
  const text = await file.read();
  assert.match(text, /park\?\n\n> \[!user\]/);
  assert.equal(readNote(text).draft, 'Let’s start at 9 a.m.');
  writeFileSync(resolve('dist', 'Taskmaster preview.md'), text);
});

test('Process unavailable and cancelled child', async () => {
  await assert.rejects(execute({ exe: join(root, 'missing.exe'), args: [], cwd: root }));
  const controller = new AbortController();
  const task = execute({ exe: process.execPath, args: ['-e', 'setTimeout(()=>{},10000)'],
    cwd: project, signal: controller.signal });
  setTimeout(() => controller.abort(), 200);
  await assert.rejects(task, /cancelled/);
});
