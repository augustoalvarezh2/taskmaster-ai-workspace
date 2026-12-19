import { spawn, execFile } from 'node:child_process';
import { isAbsolute, join } from 'node:path';

export interface Command {
  exe: string;
  args: string[];
  cwd: string;
  input?: string;
  waitForResult?: boolean;
  signal?: AbortSignal;
}
export interface Output {
  code: number | null;
  out: string;
  err: string;
}
export type Execute = (command: Command) => Promise<Output>;

// Only pass OS settings needed by local programs. No inherited credentials or profile overrides.
function environment() {
  const allowed = new Set([
    'SYSTEMROOT', 'WINDIR', 'SYSTEMDRIVE', 'COMSPEC', 'PATHEXT', 'PATH', 'TEMP', 'TMP',
    'USERPROFILE', 'HOMEDRIVE', 'HOMEPATH', 'APPDATA', 'LOCALAPPDATA', 'PROGRAMDATA',
    'PROGRAMFILES', 'PROGRAMFILES(X86)', 'PROGRAMW6432', 'USERNAME', 'OS',
    'PROCESSOR_ARCHITECTURE', 'NUMBER_OF_PROCESSORS', 'LANG', 'HOME'
  ]);
  return Object.fromEntries(Object.entries(process.env).filter(([k]) => allowed.has(k.toUpperCase())));
}

export const execute: Execute = ({ exe, args, cwd, input, waitForResult, signal }) => new Promise((resolve, reject) => {
  if (!isAbsolute(exe) || !isAbsolute(cwd)) throw new Error('Choose absolute paths.');
  if (signal?.aborted) throw new Error('Turn cancelled.');
  const child = spawn(exe, args, { cwd, env: environment(), windowsHide: true, shell: false });
  let out = '', err = '', bytes = 0;
  let failure = '', pending = '';
  let cleanup: Promise<void> | undefined;
  const timeout = setTimeout(() => stop('The program timed out.'), input ? 300_000 : 30_000);
  const abort = () => stop('Turn cancelled.');
  signal?.addEventListener('abort', abort, { once: true });

  function stop(reason: string) {
    if (failure) return;
    failure = reason;
    const pid = child.pid;
    if (!pid || child.exitCode !== null || child.signalCode !== null) return;
    if (process.platform === 'win32' && process.env.SystemRoot) {
      const taskkill = join(process.env.SystemRoot, 'System32', 'taskkill.exe');
      cleanup = new Promise(done => {
        execFile(taskkill, ['/PID', String(pid), '/T', '/F'], { windowsHide: true, timeout: 5000 }, error => {
          if (error && child.exitCode === null) child.kill();
          done();
        });
      });
    } else child.kill('SIGKILL');
  }

  for (const stream of [child.stdout, child.stderr]) {
    stream.setEncoding('utf8');
    stream.on('error', () => stop('Cannot read the program output.'));
    stream.on('data', (text: string) => {
      bytes += Buffer.byteLength(text);
      if (bytes > 8 * 1024 * 1024) stop('The program output was too large.');
      if (failure) return;
      if (stream === child.stderr) {
        err += text;
        return;
      }
      out += text;
      // Antigravity's stream accepts multiple turns. Close input only after its first result.
      if (waitForResult && !child.stdin.writableEnded) {
        pending += text;
        const lines = pending.split('\n');
        pending = lines.pop()!;
        for (const line of lines) {
          if (!line.trim()) continue;
          try {
            if (JSON.parse(line).event === 'result') {
              child.stdin.end();
              break;
            }
          } catch { stop('Invalid response stream.'); }
        }
      }
    });
  }
  child.on('error', () => stop('Cannot start the selected program.'));
  child.stdin.on('error', () => stop('Cannot send the prompt.'));
  child.on('close', async code => {
    clearTimeout(timeout);
    signal?.removeEventListener('abort', abort);
    await cleanup;
    if (failure) reject(new Error(failure));
    else resolve({ code, out, err });
  });
  if (waitForResult && input) child.stdin.write(input);
  else child.stdin.end(input);
});
