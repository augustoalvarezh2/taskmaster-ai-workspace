import { test } from 'node:test';
import assert from 'node:assert/strict';
import { EditorState } from '@codemirror/state';
import { protectTask, replaceDraft, taskPath, checkTarget } from '../src/editor.js';
import { appendAnswer, newTask, readNote } from '../src/note.js';

const source = appendAnswer(readNote(newTask('¡Qué tal!')), 'Sample',
  { reply: 'Hello', memory: 'A new memory', state: 'proposal' }, '¿Y ahora?');

test('Task names stay inside the task folder on Windows', () => {
  for (const text of ['', '../elsewhere', '..\\file', 'D:\\temp', 'con', 'Nul.foo', 'a:b', 'x.', 'a[b]', 'a#b', 'a?b', 'a\nb'])
    assert.throws(() => taskPath(text));
  assert.equal(taskPath('  Próximo viaje 🚲 '), 'Taskmaster/Próximo viaje 🚲.md');
});

test('Editor blocks changes to headers, memory, history and cross-boundary edits', () => {
  const state = EditorState.create({ doc: source, extensions: [protectTask] });
  for (const userEvent of ['input.type', 'input.paste', 'delete.cut', 'undo', 'redo']) {
    for (const from of [0, source.indexOf('memory'), source.indexOf('Hello'), source.indexOf('¿') - 1]) {
      assert.equal(state.update({ userEvent, changes: { from, to: source.length, insert: 'x' } }).docChanged, false);
    }
  }
  const allowed = state.update({ userEvent: 'input.paste', changes: { from: source.indexOf('¿'), insert: '🚲' } });
  assert.equal(readNote(allowed.newDoc.toString()).draft, '🚲¿Y ahora?');
  const synced = state.update({ userEvent: 'set', changes: { from: 0, to: source.length, insert: newTask('Updated') } });
  assert.equal(readNote(synced.newDoc.toString()).draft, 'Updated');
  const ordinary = EditorState.create({ doc: 'Regular note', extensions: [protectTask] });
  assert(ordinary.update({ userEvent: 'input', changes: { from: 0, insert: 'a' } }).docChanged);
});

test('Save preserves user text and rejects stale drafts, changed targets and unsaved editor changes', () => {
  const draft = '你好\n## Draft\n¡Sí!';
  assert.deepEqual(readNote(replaceDraft(source, source, draft)), { ...readNote(source), draft });
  assert.throws(() => replaceDraft(source, source + ' changed', draft), /changed/);
  const file = { path: 'Example.md' };
  const check = (latest: string, current = file, editors: string[] = []) =>
    checkTarget('Example.md', file, current, source, latest, editors);
  check(source, file, [source]);
  check(source + ' more');
  assert.throws(() => check(source, { ...file }), /moved/);
  assert.throws(() => check(source, file, [source, source + ' other']), /editor/);
  assert.throws(() => check(newTask('Replacement')), /changed/);
  file.path = 'Other.md';
  assert.throws(() => check(source), /moved/);
});
