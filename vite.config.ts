import { readFileSync } from 'node:fs';
import { defineConfig } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';

// A versão sai de um lugar só: o package.json. O app usa para saber se tem versão nova.
const { version } = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8')) as { version: string };

// Build gera um único dist/index.html com tudo embutido (JS, CSS, fonte):
// abre com dois cliques no navegador, sem servidor e sem internet.
export default defineConfig({
  base: './',
  define: { __APP_VERSION__: JSON.stringify(version) },
  plugins: [viteSingleFile()],
  build: { target: 'es2020' },
  server: { host: true, port: 5173 },
});
