import { App, MarkdownView, Modal, Notice, Plugin, PluginSettingTab, TFile } from 'obsidian';
import { states, newTask, readNote, restoreGenerated, type TaskNote } from './note.js';
import { checkTarget, protectTask, replaceDraft, taskPath } from './editor.js';
import { setup, button, field, caption } from './setup.js';
import type { NotePort, workspace } from './core.js';

type Turn = Awaited<ReturnType<ReturnType<typeof workspace>['send']>>;

export default class Taskmaster extends Plugin {
  onload() {
    const desk = new Desk(this.app);
    const open = (file?: TFile) => {
      if (process.platform !== 'win32') {
        new Notice('Taskmaster requires Windows desktop.');
        return;
      }
      desk.open();
      if (file) void desk.load(file);
      else desk.reopen();
    };
    this.register(() => desk.shutdown());
    this.registerEditorExtension(protectTask);
    this.addRibbonIcon('notebook-pen', 'Open Taskmaster', () => open());
    this.addCommand({ id: 'open', name: 'Open workspace or create a task', callback: () => open() });
    this.addCommand({ id: 'current', name: 'Open current task', checkCallback: checking => {
      const file = this.app.workspace.getActiveFile();
      if (!file || !isTask(this.app, file)) return false;
      if (!checking) open(file);
      return true;
    } });
    this.registerEvent(this.app.workspace.on('file-menu', (menu, file) => {
      if (file instanceof TFile && isTask(this.app, file))
        menu.addItem(item => item.setTitle('Open in Taskmaster').setIcon('notebook-pen').onClick(() => open(file)));
    }));
    this.addSettingTab(new Settings(this.app, this, open));
  }
}

function isTask(app: App, file: TFile) {
  return file.extension === 'md' && app.metadataCache.getFileCache(file)?.frontmatter?.taskmaster === 1;
}

class Settings extends PluginSettingTab {
  constructor(app: App, plugin: Plugin, private launch: () => void) { super(app, plugin); }
  display() {
    const el = this.containerEl;
    el.empty();
    el.createEl('h3', { text: 'Getting started on Windows' });
    el.createEl('p', { text: 'Create a task, follow the official installation guide and check access. Choose an empty folder for your first test. No installer, account or API key is managed here.' });
    el.createEl('p', { text: 'The workspace remembers checked program paths on this device for this vault. Use Forget path under each provider to clear them.' });
    button(el, 'Open setup and tasks', this.launch, true);
  }
}

class Desk extends Modal {
  private root = createDiv({ cls: 'tm-workspace' });
  private picker = this.root.createDiv({ cls: 'tm-stack' });
  private title = field(this.picker, 'New task name', 'Plan a bike ride');
  private list = this.picker.createEl('label', { text: 'Existing tasks' }).createEl('select');
  private note = this.root.createDiv({ cls: 'tm-stack' });
  private heading = this.note.createEl('h3');
  private memory = this.note.createEl('details');
  private history = this.note.createDiv({ cls: 'tm-box' });
  private draft = this.note.createEl('label', { text: 'Draft' }).createEl('textarea', { attr: {
    rows: 5, placeholder: 'Example: Suggest a short bike ride. Remember that I prefer quiet streets.'
  } });
  private config = this.root.createDiv({ cls: 'tm-stack' });
  private connection = setup(this.app, this.config);
  private actions = this.root.createDiv({ cls: 'tm-row' });
  private status = this.root.createDiv({ attr: { role: 'status', 'aria-live': 'polite' } });
  private recovery = this.root.createDiv({ cls: 'tm-stack' });
  private extra = this.root.createEl('label', { text: 'Add to the next draft' }).createEl('textarea', { attr: { rows: 3 } });
  private sendButton = button(this.actions, 'Send', () => this.send(), true);
  private saveButton = button(this.actions, 'Save draft', () => this.save());
  private stopButton = button(this.actions, 'Cancel turn', () => this.turn?.stop());
  private file?: TFile;
  private source = '';
  private turn?: Turn;
  private busy = false;
  private closed = false;
  private disposed = false;

  constructor(app: App) {
    super(app);
    this.modalEl.addClass('tm-window');
    this.setTitle('Taskmaster · AI Workspace');
    const actions = this.picker.createDiv({ cls: 'tm-row' });
    button(actions, 'Create task', () => this.load(), true);
    button(actions, 'Open task', () => {
      const file = this.app.vault.getFileByPath(this.list.value);
      if (file) void this.load(file);
      else this.message('Choose an existing task.', true);
    });
    caption(this.picker, 'Tasks are Markdown notes in Taskmaster. Edit Draft here or in the note. Memory and Responses are protected in the editor.');
    this.note.hide();
    this.extra.parentElement!.hide();
    this.draft.oninput = () => {
      this.connection.permission.checked = false;
      this.message('Unsaved draft. Save it before leaving Obsidian.');
    };
    button(this.actions, 'Reload from disk', () => {
      if (!this.file || this.busy) return;
      if (this.dirty() && !confirm('Discard unsaved draft changes and reload the note?')) return;
      void this.load(this.file, true);
    });
    this.lock(false);
  }

  onOpen() {
    this.closed = false;
    this.contentEl.append(this.root);
    this.refresh();
    if (!this.busy) (this.file ? this.draft : this.title).focus();
  }

  reopen() {
    if (this.file && !this.busy && !this.dirty() && !this.recovery.childElementCount)
      void this.load(this.file);
  }

  onClose() {
    this.closed = true;
    this.connection.reset();
    if (this.turn && !this.disposed) new Notice('Taskmaster is still running. Reopen the workspace to cancel.');
    if (!this.busy && this.dirty()) void this.save();
  }

  shutdown() {
    this.disposed = true;
    this.turn?.kill();
    if (!this.closed) this.close();
    this.connection.reset();
  }

  private refresh() {
    this.list.empty();
    this.list.createEl('option', { attr: { value: '' }, text: 'Choose a task' });
    for (const file of this.app.vault.getMarkdownFiles().filter(f => isTask(this.app, f) || f === this.file)
      .sort((a, b) => b.stat.mtime - a.stat.mtime)) {
      const state = this.app.metadataCache.getFileCache(file)?.frontmatter?.state;
      const group = Object.hasOwn(states, state) ? states[state as TaskNote['state']] : 'Tasks';
      this.list.createEl('option', { value: file.path, text: group + ' · ' + file.path });
    }
    this.list.value = this.file?.path ?? '';
  }

  private message(text: string, error = false) {
    this.status.toggleClass('tm-alert', error);
    this.status.setText(text);
    if (this.closed) new Notice('Taskmaster · ' + text);
    else if (error) this.status.scrollIntoView({ block: 'nearest' });
  }

  private lock(value: boolean) {
    this.busy = value;
    this.picker.inert = this.config.inert = value;
    this.draft.readOnly = value;
    this.sendButton.disabled = this.saveButton.disabled = value || !this.file;
    this.stopButton.toggle(!!this.turn);
    if (this.turn) this.stopButton.focus();
    this.extra.parentElement!.toggle(!!this.turn || !!this.extra.value);
  }

  private dirty() {
    return !!this.file && this.draft.value !== readNote(this.source).draft;
  }

  async load(file?: TFile, discard = false) {
    if (this.busy) return this.message('Wait for the current operation to finish.', true);
    if ((!discard && this.dirty()) || this.extra.value || this.recovery.childElementCount)
      return this.message('Save or copy your pending text before changing tasks.', true);
    this.lock(true);
    try {
      const vault = this.app.vault;
      if (!file) {
        const path = taskPath(this.title.value);
        if (!vault.getFolderByPath('Taskmaster')) await vault.createFolder('Taskmaster');
        if (vault.getAbstractFileByPath(path)) throw new Error('That task name is taken. Choose another name.');
        file = await vault.create(path, newTask());
      }
      const source = await vault.read(file);
      const data = readNote(source);
      this.file = file;
      this.source = source;
      this.title.value = '';
      this.sendButton.setText('Send');
      this.connection.project.value = this.connection.context.value = '';
      this.connection.permission.checked = false;
      this.paint(data);
      this.message('Task open. Save your draft or review access to send.');
      this.draft.focus();
    } catch (error) { this.fail(error); }
    finally { this.lock(false); }
  }

  private paint(data: TaskNote) {
    this.note.show();
    this.heading.setText(this.file!.basename + ' · ' + data.state);
    this.memory.empty();
    this.memory.createEl('summary', { text: 'Memory' });
    this.memory.createDiv({ cls: 'tm-content', text: data.memory || 'No memory yet.', attr: { tabindex: '0' } });
    this.history.empty();
    this.history.createEl('h3', { text: 'Responses' });
    const log = this.history.createDiv({ cls: 'tm-content', attr: { tabindex: '0', role: 'region', 'aria-label': 'Responses' } });
    if (!data.history) caption(log, 'Your conversation will appear here.');
    for (const turn of data.history.trimEnd().split(/\n\n/).filter(Boolean)) {
      const [label, ...lines] = turn.split('\n');
      const card = log.createDiv({ cls: 'tm-turn' });
      card.createEl('strong', { text: label!.replace(/^> \[!(user|answer)\] /, '') });
      const content = lines.map(line => line.slice(2)).join('\n');
      card.createDiv({ text: label!.startsWith('> [!answer]') ? restoreGenerated(content) : content });
    }
    log.scrollTop = log.scrollHeight;
    this.draft.value = data.draft;
    this.refresh();
  }

  private port(): NotePort {
    const file = this.file!;
    const vault = this.app.vault;
    const key = file.path;
    const check = (text: string) => {
      const editors = this.app.workspace.getLeavesOfType('markdown').flatMap(leaf => {
        const view = leaf.view;
        return view instanceof MarkdownView && view.file === file ? [view.editor.getValue()] : [];
      });
      checkTarget(key, file, vault.getFileByPath(key), this.source, text, editors);
    };
    return {
      key,
      read: async () => {
        const latest = await vault.read(file);
        check(latest);
        if (latest !== this.source) throw new Error('The note changed. Reopen it before sending.');
        return latest;
      },
      update: async transform => {
        this.source = await vault.process(file, latest => { check(latest); return transform(latest); });
      }
    };
  }

  private async flush(port: NotePort) {
    const draft = this.draft.value;
    if (this.dirty()) await port.update(latest => replaceDraft(this.source, latest, draft));
  }

  private async save() {
    if (!this.file || this.busy) return;
    this.lock(true);
    try {
      await this.flush(this.port());
      this.message('Draft saved.');
    } catch (error) { this.fail(error); }
    finally { this.lock(false); }
  }

  private async send() {
    if (!this.file || this.busy) return;
    if (this.recovery.childElementCount || this.extra.value)
      return this.message('Copy the recovered text and dismiss it before retrying.', true);
    this.lock(true);
    this.message('Saving draft…');
    try {
      const { client, spec } = this.connection.selection();
      const port = this.port();
      await this.flush(port);
      if (this.closed || this.disposed) return;
      this.turn = await client.send(port, spec);
      if (this.disposed || this.closed) this.turn.kill();
      this.lock(true);
      this.message('Waiting for the selected program. Additions go to the next draft.');
      await this.turn.result;
      this.paint(readNote(this.source));
      this.message('Response saved. Review Memory and Responses before your next turn.');
      this.history.scrollIntoView({ block: 'nearest' });
      this.sendButton.setText('Send');
    } catch (error) {
      const answer = this.turn?.replay();
      if (answer) this.recover('Unsaved response', JSON.stringify(answer, null, 2));
      if (this.turn) this.sendButton.setText('Retry');
      this.fail(error);
    } finally {
      const extra = this.extra.value;
      this.extra.readOnly = true;
      if (extra && this.turn) {
        try {
          await this.turn.add(extra);
          this.paint(readNote(this.source));
        } catch {
          this.recover('Unsaved addition', extra);
          this.message('Could not save your addition. Copy it before leaving.', true);
        }
        this.extra.value = '';
      }
      this.extra.readOnly = false;
      this.turn = undefined;
      this.lock(false);
    }
  }

  private recover(label: string, text: string) {
    const panel = this.recovery.createDiv({ cls: 'tm-box tm-stack' });
    const area = panel.createEl('label', { text: label + ' · Copy before closing Obsidian' })
      .createEl('textarea', { attr: { rows: 5, readonly: '' } });
    area.value = text;
    button(panel, 'I copied this text', () => panel.remove());
  }

  private fail(error: unknown) {
    const text = error instanceof Error && !('code' in error) ? error.message : 'Cannot access the note or program. Check permissions and try again.';
    this.message(text, true);
  }
}
