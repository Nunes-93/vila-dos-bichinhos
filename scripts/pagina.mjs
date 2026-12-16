// A lista de jogos da página pública (docs/index.html) sai do MESMO lugar que a do jogo: o
// `GAMES` do src/games/catalog.ts — o nome, a cor do cartão e o DESENHO. Assim, no dia em que
// entrar o sexto jogo, a página não fica mentindo, e ninguém precisa redesenhar nada à mão.
//
// O desenho de cada jogo é uma função TypeScript (`art()`), então o jeito honesto de pegá-lo é
// rodando o próprio código: o vite empacota o catálogo para dentro do node_modules/.cache e
// este script importa de lá. Desenhar os ícones de novo aqui seria ter dois desenhos para
// manter — e um deles sempre ficaria para trás.
//
// Roda sozinho no `npm run build`. Se a página já estiver certa, não escreve nada.

import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { build } from 'vite';

const raiz = join(dirname(fileURLToPath(import.meta.url)), '..');
const PAGINA = join(raiz, 'docs/index.html');
const CACHE = join(raiz, 'node_modules/.cache/catalogo');
const ABRE = '<!-- jogos:inicio (gerado pelo scripts/pagina.mjs; não mexa à mão) -->';
const FECHA = '<!-- jogos:fim -->';

/** O `GAMES` de verdade, com os desenhos: empacota o catálogo e importa. */
async function catalogo() {
  await build({
    configFile: false,
    logLevel: 'error',
    build: {
      outDir: CACHE,
      emptyOutDir: true,
      minify: false,
      ssr: 'src/games/catalog.ts',
      rollupOptions: { output: { format: 'es', entryFileNames: 'catalogo.mjs' } },
    },
  });
  const mod = await import(`${pathToFileURL(join(CACHE, 'catalogo.mjs')).href}?v=${Date.now()}`);
  if (!mod.GAMES?.length) throw new Error('o GAMES ficou sem nenhum jogo');
  return mod.GAMES;
}

const escapa = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

/** Um cartão igual ao da tela inicial: a borda na cor do jogo, o desenho e o nome embaixo. */
function cartao(g) {
  return (
    `      <li style="--gc:${g.color}">` +
    `<svg viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">${g.art()}</svg>` +
    `<b>${escapa(g.name)}</b></li>`
  );
}

const jogos = await catalogo();
const pagina = readFileSync(PAGINA, 'utf8');
const nl = pagina.includes('\r\n') ? '\r\n' : '\n';
const i = pagina.indexOf(ABRE);
const f = pagina.indexOf(FECHA);
if (i < 0 || f < 0) throw new Error('não achei as marcas da lista de jogos no docs/index.html');

const lista = jogos.map(cartao).join(nl);
const novo = pagina.slice(0, i + ABRE.length) + nl + lista + nl + '    ' + pagina.slice(f);
if (novo === pagina) {
  console.log(`pagina: os jogos ja estao certos (${jogos.length})`);
} else {
  writeFileSync(PAGINA, novo);
  console.log(`pagina: jogos atualizados (${jogos.length}): ${jogos.map((g) => g.name).join(', ')}`);
}
