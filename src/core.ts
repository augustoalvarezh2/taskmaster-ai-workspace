import { appendAnswer, promptFor, readNote, validateAnswer, type Answer } from './note.js';

export type Availability = 'missing' | 'signed-out' | 'ready' | 'unsupported' | 'unknown';
export interface Model { id: string; label: string }
export interface RunSpec {
  model: string;
  project: string;
  prompt: string;
  saveAddition(text: string): Promise<void>;
}
export interface ProviderRun {
  start(): Promise<Answer>;
  add(text: string): Promise<void>;
  stop(): void;
  kill(): void;
}
export interface ProviderAdapter {
  readonly id: string;
  readonly label: string;
  readonly capabilities: {
    access: string;
    models: 'default' | 'list';
    additions: 'next-draft';
    replay: 'in-memory';
    quota: 'unknown' | 'windows';
  };
  available(signal?: AbortSignal): Promise<Availability>;
  listModels(signal?: AbortSignal): Promise<Model[]>;
  usage(signal?: AbortSignal): Promise<{ window: string; usedPercent: number }[] | null>;
  createRun(spec: RunSpec): ProviderRun;
  replay(run: ProviderRun): Answer | null;
}

// The host supplies an atomic update, e.g. Obsidian Vault.process. Never save a stale snapshot.
export interface NotePort {
  key: string;
  read(): Promise<string>;
  update(transform: (latest: string) => string): Promise<void>;
}

export interface Selection {
  provider: string;
  model: string;
  project: string;
  context: string;
}

export function workspace(providers: readonly ProviderAdapter[]) {
  const registry = new Map(providers.map(p => [p.id, p]));
  if (registry.size !== providers.length) throw new Error('Duplicate provider.');
  const active = new Set<string>();

  async function send(file: NotePort, selection: Selection) {
    const { provider, project, model, context } = selection;
    const adapter = registry.get(provider);
    if (!adapter || !project.trim() || !model.trim()) throw new Error('Choose a project, provider and model.');
    if (active.has(file.key)) throw new Error('A turn is already running for this note.');
    active.add(file.key);
    try {
      const snapshot = await file.read();
      const note = readNote(snapshot);
      if (!note.draft.trim()) throw new Error('Write a message in Draft first.');
      const run = adapter.createRun({
        project, model, prompt: promptFor(note, context),
        saveAddition: text => file.update(latest => {
          readNote(latest);
          return latest + (latest.endsWith('\n') ? '' : '\n') + text;
        })
      });

      let cancelled = false;
      let finished = false;
      const result = (async () => {
        try {
          const answer = validateAnswer(await run.start());
          await file.update(latest => {
            if (cancelled) throw new Error('Turn cancelled.');
            if (!latest.startsWith(snapshot)) throw new Error('The note changed. Review it before retrying.');
            // Additions typed or queued during the turn stay in the next draft.
            return appendAnswer(note, adapter.label, answer, latest.slice(snapshot.length));
          });
          return answer;
        } finally {
          finished = true;
          active.delete(file.key);
        }
      })();
      function cancel(force: boolean) {
        if (finished) return;
        cancelled = true;
        if (force) run.kill();
        else run.stop();
      }
      return { result, add: (text: string) => run.add(text), stop: () => cancel(false),
        kill: () => cancel(true), replay: () => adapter.replay(run) };
    } catch (error) {
      active.delete(file.key);
      throw error;
    }
  }
  return { send };
}
