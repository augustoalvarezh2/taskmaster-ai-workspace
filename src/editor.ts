import { EditorState, Transaction } from '@codemirror/state';
import { readNote, renderNote } from './note.js';

export function taskPath(name: string) {
  const title = name.trim();
  if (!title || title.length > 120 || /[<>:"/\\|?*#^[\]\x00-\x1f]|[. ]$/.test(title) ||
      /^(con|prn|aux|nul|com[1-9]|lpt[1-9])(\.|$)/i.test(title)) {
    throw new Error('Choose a short file name without special characters or a trailing dot.');
  }
  return 'Taskmaster/' + title + '.md';
}

export function replaceDraft(snapshot: string, latest: string, draft: string) {
  if (snapshot !== latest) throw new Error('The note changed. Copy your draft and reopen the note.');
  return renderNote({ ...readNote(latest), draft });
}

// The host must still be able to refresh a document from disk. Filter editor actions only.
export const protectTask = EditorState.changeFilter.of(tr => {
  const event = tr.annotation(Transaction.userEvent);
  if (!tr.docChanged || !event || event === 'set') return true; // Obsidian uses 'set' for disk refreshes.
  const doc = tr.startState.doc;
  if (doc.lines < 10 || doc.line(1).text !== '---' || doc.line(2).text !== 'taskmaster: 1') return true;
  for (let i = 3; i < doc.lines; ++i) {
    if (doc.line(i).text === '## Draft') {
      const boundary = doc.line(i + 1).from;
      let safe = true;
      tr.changes.iterChangedRanges(from => { if (from < boundary) safe = false; });
      return safe;
    }
  }
  return true;
});

export function checkTarget(key: string, file: { path: string }, current: { path: string } | null,
  snapshot: string, latest: string, editors: string[]) {
  if (file.path !== key || current !== file)
    throw new Error('The task moved or closed. Reopen it before trying again.');
  if (!latest.startsWith(snapshot))
    throw new Error('The note changed. Copy your draft and reload the note.');
  if (editors.some(text => text !== latest.replaceAll('\r\n', '\n')))
    throw new Error('The editor has other changes. Save the note and reopen it.');
}
