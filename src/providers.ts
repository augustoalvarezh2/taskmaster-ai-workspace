import { stat } from 'node:fs/promises';
import { basename, isAbsolute } from 'node:path';
import { execute, type Execute } from './cli.js';
import { schema, validateAnswer, type Answer } from './note.js';
import type { Availability, ProviderAdapter, ProviderRun, RunSpec } from './core.js';

export const programs = {
  gemini: {
    file: 'agy.exe', label: 'Gemini', auth: ['login', '--status'],
    access: 'Plan mode with terminal restrictions. Antigravity may still load local instructions and tools.'
  },
  claude: {
    file: 'claude.exe', label: 'Claude', auth: ['auth', 'status'],
    access: 'Restricted mode with built-in tools and MCP disabled. Managed policies can still apply.'
  },
  chatgpt: {
    file: 'codex.exe', label: 'ChatGPT', auth: ['login', 'status'],
    access: 'Read-only sandbox with shell commands disabled. Codex may still load local instructions.'
  }
};
export type ProviderId = keyof typeof programs;

function request(id: ProviderId, spec: RunSpec) {
  const input = spec.prompt;
  switch (id) {
    case 'gemini':
      return {
        args: ['--no-server', '--mode', 'plan', '--sandbox', '--disable-slash-commands',
          '--settings', JSON.stringify({ permissions: { deny: ['write_file', 'edit_file', 'run_command'] } }),
          '--model', spec.model, '--input-format', 'stream-json', '--output-format', 'stream-json',
          '--json-schema', JSON.stringify(schema)],
        waitForResult: true,
        input: JSON.stringify({ event: 'user', message: { content: input } }) + '\n'
      };
    case 'claude':
      return {
        args: ['--print', '--safe-mode', '--restricted', '--tools', '', '--strict-mcp-config',
          '--no-session-persistence', '--permission-mode', 'dontAsk', '--output-format', 'json'],
        input
      };
    case 'chatgpt':
      return {
        args: ['exec', '--ephemeral', '--ignore-user-config', '--disable', 'multi_agent', '--disable', 'multi_agent_v2',
          '--disable', 'shell_tool', '--skip-git-repo-check',
          '--sandbox', 'read-only', '--json', '-'],
        input
      };
  }
}

function decode(id: ProviderId, raw: string): Answer {
  let payload: unknown;
  try {
    if (id === 'claude') {
      const message = JSON.parse(raw);
      if (message.type !== 'result' || message.subtype !== 'success' || message.is_error !== false ||
          message.permission_denials?.length) throw new Error();
      payload = message.result;
    } else {
      const events = raw.trim().split(/\r?\n/).map(line => JSON.parse(line));
      const last = events.at(-1);
      if (id === 'gemini') {
        if (last.event !== 'result' || last.result.status !== 'SUCCESS' ||
            events.some(e => e.event === 'error' || e.step_update?.tool_info?.error) ||
            events.filter(e => e.event === 'result').length !== 1) throw new Error();
        payload = last.result.structured_output ?? last.result.response;
      } else {
        if (last.type !== 'turn.completed' ||
            events.some(e => ['error', 'turn.failed'].includes(e.type) || e.item?.status === 'failed') ||
            events.filter(e => e.type === 'turn.completed').length !== 1) throw new Error();
        const item = events.findLast(e => e.type === 'item.completed' && e.item?.type === 'agent_message')?.item;
        payload = item?.text;
      }
    }
    if (typeof payload === 'string') {
      // Some programs wrap a complete object in a single Markdown code block.
      const block = /^```(?:json)?\s*\r?\n([\s\S]+?)\r?\n```$/i.exec(payload.trim());
      payload = JSON.parse(block?.[1] ?? payload);
    }
  } catch {
    throw new Error('No complete structured response. Review your draft and retry.');
  }
  return validateAnswer(payload);
}

export interface Installation {
  // Configured explicitly on this device, never taken from a note or a model response.
  exe: string;
  diagnosticsDir: string;
}

export function provider(id: ProviderId, install: Installation, exec: Execute = execute): ProviderAdapter {
  const { exe, diagnosticsDir } = install;
  const program = programs[id];
  const history = new WeakMap<ProviderRun, Answer>();
  const check = (args: string[], signal?: AbortSignal) => exec({ exe, cwd: diagnosticsDir, args, signal });

  async function available(signal?: AbortSignal): Promise<Availability> {
    if (!exe) return 'missing';
    if (!isAbsolute(exe) || basename(exe).toLowerCase() !== program.file || !isAbsolute(diagnosticsDir))
      return 'unsupported';
    try {
      if (!(await stat(exe)).isFile()) return 'missing';
    } catch (error) {
      return (error as NodeJS.ErrnoException).code === 'ENOENT' ? 'missing' : 'unknown';
    }
    try {
      const { code, out, err } = await check(program.auth, signal);
      if (code === 1) return 'signed-out';
      if (code !== 0) return 'unknown';
      if (id === 'chatgpt' && !/^Logged in using ChatGPT\s*$/im.test(out + '\n' + err)) return 'unsupported';
      if (id === 'claude') {
        const auth = JSON.parse(out);
        if (auth.loggedIn !== true) return 'signed-out';
        if (auth.authMethod !== 'claude.ai') return 'unsupported';
      }
      return 'ready';
    } catch { return 'unknown'; }
  }

  async function models(signal?: AbortSignal) {
    if (id !== 'gemini') return [{ id: id + ':default', label: program.label + ' default' }];
    const { code, out } = await check(['models'], signal);
    if (code !== 0) return [];
    return out.split(/\r?\n/).flatMap(line => {
      const m = /^(gemini-[a-z0-9._-]+)\s+(.+)$/.exec(line.trim());
      return m ? [{ id: m[1]!, label: m[2]! }] : [];
    });
  }

  return {
    id, label: program.label,
    capabilities: {
      access: program.access, models: id === 'gemini' ? 'list' : 'default',
      additions: 'next-draft', replay: 'in-memory', quota: id === 'gemini' ? 'windows' : 'unknown'
    },
    available,
    async listModels(signal) { return await available(signal) === 'ready' ? models(signal) : []; },
    async usage(signal) {
      if (id !== 'gemini' || await available(signal) !== 'ready') return null;
      try {
        const { code, out } = await check(['usage', '--json'], signal);
        if (code !== 0) return null;
        const groups: { name: string; buckets: {window: string; remaining_fraction: number}[] }[] =
          JSON.parse(out).command.data.groups;
        const windows = groups.find(g => /gemini/i.test(g.name))?.buckets.flatMap(b =>
          typeof b.window === 'string' && typeof b.remaining_fraction === 'number' &&
          b.remaining_fraction >= 0 && b.remaining_fraction <= 1
            ? [{ window: b.window, usedPercent: Math.round(100 * (1 - b.remaining_fraction)) }] : []);
        return windows?.length ? windows : null;
      } catch { return null; }
    },
    replay(run) {
      const answer = history.get(run);
      return answer ? { ...answer } : null;
    },
    createRun(options) {
      const spec = { ...options };
      const controller = new AbortController();
      const { signal } = controller;
      let started = false;
      const cancel = () => controller.abort();
      const run: ProviderRun = {
        stop: cancel, kill: cancel,
        add: text => spec.saveAddition(text),
        async start() {
          if (started) throw new Error('This turn already started.');
          started = true;
          if (!isAbsolute(spec.project) || !(await stat(spec.project).catch(() => null))?.isDirectory())
            throw new Error('Choose an existing project folder.');
          try {
            signal.throwIfAborted();
            const status = await available(signal);
            if (status !== 'ready') throw new Error(program.label + ' is not ready (' + status + ').');
            if (!(await models(signal)).some(m => m.id === spec.model))
              throw new Error('Choose an available model for ' + program.label + '.');
            signal.throwIfAborted();
            const result = await exec({ exe, cwd: spec.project, ...request(id, spec), signal });
            signal.throwIfAborted();
            if (result.code !== 0) throw new Error(program.label + ' did not finish. Check access and try again.');
            const answer = decode(id, result.out);
            history.set(run, { ...answer });
            return answer;
          } catch (error) {
            if (signal.aborted) throw new Error('Turn cancelled. Your draft is still available.');
            throw error;
          }
        }
      };
      return run;
    }
  };
}

export function providers(settings: Record<ProviderId, Installation>): ProviderAdapter[] {
  return (Object.keys(programs) as ProviderId[]).map(id => provider(id, settings[id]));
}
