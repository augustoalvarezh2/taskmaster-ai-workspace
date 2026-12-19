import { build } from 'esbuild';
import { copyFile, readFile } from 'node:fs/promises';

await build({
  entryPoints: ['src/main.ts'], bundle: true, platform: 'node', format: 'cjs',
  target: 'es2023', external: ['obsidian', '@codemirror/state', 'electron'],
  banner: { js: '/*!\n' + (await readFile('LICENSE', 'utf8')).trim().replaceAll('\r\n', '\n') + '\n*/' },
  outfile: 'dist/plugin/main.js', legalComments: 'inline'
});
for (const name of ['manifest.json', 'styles.css']) await copyFile(name, 'dist/plugin/' + name);
