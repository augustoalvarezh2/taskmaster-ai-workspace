import assert from 'node:assert/strict';
import { test } from 'node:test';
import { workspace, type NotePort, type ProviderAdapter, type ProviderRun } from '../src/core.js';
import { newTask, readNote, type Answer } from '../src/note.js';

// Offline teaching example. No filesystem, command execution or account access.
function exampleProvider(): ProviderAdapter {
  const results = new WeakMap<ProviderRun, Answer>();
  return {
    id: 'example', label: 'Example',
    capabilities: {
      access: 'Fixed offline answer', models: 'default',
      additions: 'next-draft', replay: 'in-memory', quota: 'unknown'
    },
    async available() { return 'ready'; },
    async listModels() { return [{ id: 'demo', label: 'Demo' }]; },
    async usage() { return null; },
    replay(run) {
      const answer = results.get(run);
      return answer ? { ...answer } : null;
    },
    createRun(spec) {
      let started = false;
      let cancelled = false;
      const cancel = () => { cancelled = true; };
      const run: ProviderRun = {
        async start() {
          if (started) throw new Error('Already started.');
          started = true;
          if (cancelled) throw new Error('Cancelled.');
          if (spec.model !== 'demo') throw new Error('Unknown model.');
          const answer: Answer = {
            reply: 'How long is the ride?', memory: 'Ride duration undecided.', state: 'proposal'
          };
          results.set(run, { ...answer });
          return answer;
        },
        add: text => spec.saveAddition(text),
        stop: cancel, kill: cancel
      };
      return run;
    }
  };
}

test('Example provider updates an in-memory task and isolates replay', async () => {
  let note = newTask('Help me plan a ride.');
  const file: NotePort = {
    key: 'Ride.md', async read() { return note; },
    async update(change) { note = change(note); }
  };
  const adapter = exampleProvider();
  const turn = await workspace([adapter]).send(file, {
    provider: 'example', model: 'demo', project: 'Practice', context: ''
  });
  const answer = await turn.result;
  assert.deepEqual(turn.replay(), answer);
  assert.equal(readNote(note).state, 'proposal');
  assert.equal(readNote(note).memory, answer.memory);
  await turn.add('Thirty minutes.');
  assert.equal(readNote(note).draft, 'Thirty minutes.');
  const run = adapter.createRun({
    model: 'demo', project: 'Practice', prompt: 'Test', saveAddition: async () => {}
  });
  await run.start();
  assert.equal(exampleProvider().replay(run), null);
  await assert.rejects(run.start(), /Already started/);
});
