import { App } from 'obsidian';
import { join } from 'node:path';
import { mkdir } from 'node:fs/promises';
import { programs, provider, type ProviderId } from './providers.js';
import { workspace, type Availability } from './core.js';

export function button(parent: HTMLElement, text: string, click: () => void, primary = false) {
  const el = parent.createEl('button', { text, cls: primary ? 'mod-cta' : '' });
  el.onclick = () => click();
  return el;
}

export function field(parent: HTMLElement, text: string, placeholder = '') {
  const el = parent.createEl('label', { text }).createEl('input', { type: 'text', placeholder });
  el.spellcheck = false;
  return el;
}

export function caption(parent: HTMLElement, text: string) {
  return parent.createEl('p', { text, cls: 'tm-caption' });
}

const guides = {
  gemini: ['Antigravity CLI', 'https://antigravity.google/docs/getting-started/?tab=cli', 'Open Antigravity CLI and sign in with Google.'],
  claude: ['Claude Code', 'https://code.claude.com/docs/en/quickstart', 'Open Claude Code and sign in with Claude.ai.'],
  chatgpt: ['Codex CLI', 'https://learn.chatgpt.com/docs/codex/cli', 'Open Codex CLI and choose Sign in with ChatGPT.']
} as const;

const problems: Record<Exclude<Availability, 'ready'>, string> = {
  missing: 'Program not found. Install it or select the correct executable.',
  'signed-out': 'Sign in through the official program, then check again.',
  unsupported: 'Check the program name and sign in with the supported account instead of an API key.',
  unknown: 'Could not check access. Open the program, check permissions and try again.'
};

export function setup(app: App, parent: HTMLElement) {
  const box = parent.createDiv({ cls: 'tm-box tm-stack' });
  box.createEl('h3', { text: '1 · Connect a program' });
  const choices = box.createDiv({ cls: 'tm-columns' });
  const select = choices.createEl('label', { text: 'Provider' }).createEl('select');
  select.createEl('option', { text: 'Choose a provider', attr: { value: '' } });
  for (const [value, info] of Object.entries(programs)) select.createEl('option', { text: info.label, value });
  const model = choices.createEl('label', { text: 'Model' }).createEl('select');
  const details = box.createDiv({ cls: 'tm-stack' });
  const status = box.createDiv({ attr: { role: 'status' } });
  const localKey = (id: ProviderId) => 'taskmaster-ai-workspace:program:' + id;
  let connected: ReturnType<typeof workspace> | undefined;
  let pending: AbortController | undefined;
  function reset() {
    pending?.abort();
    connected = undefined;
    status.empty();
    model.empty();
    model.createEl('option', { text: 'Check access first', value: '' });
    model.disabled = true;
    permission.checked = false;
    permission.disabled = true;
  }

  const scope = parent.createDiv({ cls: 'tm-box tm-stack' });
  scope.createEl('h3', { text: '2 · Choose a project' });
  const project = field(scope, 'Trusted project folder on this PC', 'C:\\Projects\\Sample');
  caption(scope, 'For your first task, create an empty folder in File Explorer. Use Copy as path and paste it here. The program runs there.');
  const context = scope.createEl('label', { text: 'Project context (optional)' }).createEl('textarea', { attr: { rows: 2 } });
  const sharing = parent.createDiv({ cls: 'tm-stack' });
  sharing.createEl('h3', { text: '3 · Review access' });
  sharing.createEl('p', { text: 'The selected program receives Draft, Memory, task state and project context. It may send data to its online service and use your plan. The plugin does not include earlier responses.' });
  const limits = sharing.createDiv({ cls: 'tm-caption' });
  const permit = sharing.createEl('label', { cls: 'tm-permit' });
  const permission = permit.createEl('input', { type: 'checkbox' });
  permit.createSpan({ text: 'I trust this folder and program. Allow one restricted turn with the current account.' });
  for (const el of [project, context, model]) el.oninput = () => { permission.checked = false; };

  select.onchange = () => {
    reset();
    details.empty();
    limits.empty();
    if (!select.value) return;
    const id = select.value as ProviderId;
    const { file, access } = programs[id];
    limits.setText(access + ' Project files such as AGENTS.md or GEMINI.md can add instructions automatically. Use an empty folder if unsure. Full isolation is not guaranteed.');
    const [name, url, help] = guides[id];
    details.createEl('a', { text: 'Official installation guide for ' + name, href: url,
      attr: { target: '_blank', rel: 'noopener noreferrer' } });
    caption(details, help + ' After switching accounts, check again. Taskmaster never asks for your password.');
    const path = field(details, 'Full path to ' + file, 'Paste a path or browse');
    caption(details, 'In File Explorer, search for ' + file + ' in the installation folder. Choose the application, not a shortcut or a script.');
    const previous = app.loadLocalStorage(localKey(id));
    if (typeof previous === 'string') path.value = previous;
    path.oninput = reset;
    const actions = details.createDiv({ cls: 'tm-row' });
    const picker = actions.createEl('input', { type: 'file', attr: { accept: '.exe', hidden: '' } });
    button(actions, 'Browse…', () => picker.click());
    picker.onchange = () => {
      reset();
      const picked = picker.files?.[0];
      if (!picked) return;
      try { path.value = require('electron').webUtils.getPathForFile(picked); }
      catch { path.value = ''; status.setText('Use Copy as path in File Explorer and paste it above.'); }
    };
    const check = button(actions, 'Check access', async () => {
      reset();
      const exe = cleanPath(path.value);
      const local = process.env.LOCALAPPDATA;
      if (!local || process.platform !== 'win32') return status.setText('Windows desktop is required.');
      if (!localPath(exe)) return status.setText('Choose the installed ' + file + ' on a local drive.');
      const checkRun = pending = new AbortController();
      check.disabled = true;
      status.setText('Checking sign-in, models and quota…');
      try {
        const diagnosticsDir = join(local, 'Taskmaster', 'checks');
        await mkdir(diagnosticsDir, { recursive: true });
        const adapter = provider(id, { exe, diagnosticsDir });
        const state = await adapter.available(checkRun.signal);
        if (checkRun.signal.aborted) return;
        if (state !== 'ready') return status.setText(problems[state]);
        const [models, usage] = await Promise.all([adapter.listModels(checkRun.signal), adapter.usage(checkRun.signal)]);
        if (checkRun.signal.aborted) return;
        if (!models.length) return status.setText('No supported models. Check your plan and try again.');
        app.saveLocalStorage(localKey(id), exe);
        model.empty();
        if (models.length > 1) model.createEl('option', { attr: { value: '' }, text: 'Choose a model' });
        for (const entry of models) model.createEl('option', { value: entry.id, text: entry.label });
        model.disabled = false;
        connected = workspace([adapter]);
        permission.disabled = false;
        status.setText('Ready. ' + (usage?.length ? usage.map(u => u.window + ' · ' + u.usedPercent + '% used').join(' · ') : 'Quota unknown.'));
      } catch {
        if (!checkRun.signal.aborted) status.setText('Check failed. Confirm the program opens and try again.');
      } finally { check.disabled = false; }
    }, true);
    button(actions, 'Forget path', () => { reset(); path.value = ''; app.saveLocalStorage(localKey(id), null); });
    caption(details, 'Check access runs this executable without sending a task. Choose only the official program. Its path stays on this device.');
  };
  reset();
  return {
    permission, project, context, reset,
    selection() {
      if (!connected || !model.value) throw new Error('Check access and choose a model first.');
      const folder = cleanPath(project.value);
      if (!localPath(folder)) throw new Error('Choose an existing project folder on a local drive.');
      if (!permission.checked) throw new Error('Review access and allow this turn before sending.');
      permission.checked = false;
      return { client: connected, spec: { project: folder, model: model.value, context: context.value, provider: select.value } };
    }
  };
}

const cleanPath = (value: string) => value.trim().replace(/^"(.*)"$/, '$1');
const localPath = (value: string) => /^[a-z]:[\\/]/i.test(value) && !/[<>:"|?*\x00-\x1f]/.test(value.slice(2));
