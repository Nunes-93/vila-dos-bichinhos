import { defineConfig } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';

// Build gera um único dist/index.html com tudo embutido (JS, CSS, fonte):
// abre com dois cliques no navegador, sem servidor e sem internet.
export default defineConfig({
  base: './',
  plugins: [viteSingleFile()],
  build: { target: 'es2020' },
  server: { host: true, port: 5173 },
});
