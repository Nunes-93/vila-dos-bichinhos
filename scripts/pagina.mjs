// A lista de jogos da página pública (docs/index.html) sai do MESMO lugar que a do jogo:
// o `GAMES` do src/games/catalog.ts. Assim, no dia em que entrar o sexto jogo, a página não
// fica mentindo — e ninguém precisa lembrar de mexer nela à mão.
//
// Roda sozinho no `npm run build`. Se a lista já estiver certa, não escreve nada.

import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const raiz = join(dirname(fileURLToPath(import.meta.url)), '..');
const CATALOGO = join(raiz, 'src/games/catalog.ts');
const PAGINA = join(raiz, 'docs/index.html');
const ABRE = '<!-- jogos:inicio (gerado pelo scripts/pagina.mjs; não mexa à mão) -->';
const FECHA = '<!-- jogos:fim -->';

/** Os nomes do `GAMES`, na ordem em que aparecem na tela inicial. */
function nomesDosJogos(fonte) {
  const bloco = /export const GAMES: GameInfo\[\] = \[([\s\S]*?)\n\];/.exec(fonte);
  if (!bloco) throw new Error('não achei o GAMES no catalog.ts');
  const nomes = [...bloco[1].matchAll(/name:\s*'([^']+)'/g)].map((m) => m[1]);
  if (!nomes.length) throw new Error('o GAMES ficou sem nenhum jogo');
  return nomes;
}

const escapa = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

const nomes = nomesDosJogos(readFileSync(CATALOGO, 'utf8'));
const pagina = readFileSync(PAGINA, 'utf8');
const nl = pagina.includes('\r\n') ? '\r\n' : '\n';
const i = pagina.indexOf(ABRE);
const f = pagina.indexOf(FECHA);
if (i < 0 || f < 0) throw new Error('não achei as marcas da lista de jogos no docs/index.html');

const lista = nomes.map((n) => `      <li>${escapa(n)}</li>`).join(nl);
const novo = pagina.slice(0, i + ABRE.length) + nl + lista + nl + '    ' + pagina.slice(f);
if (novo === pagina) {
  console.log(`pagina: a lista ja esta certa (${nomes.length} jogos)`);
} else {
  writeFileSync(PAGINA, novo);
  console.log(`pagina: lista de jogos atualizada (${nomes.length}): ${nomes.join(', ')}`);
}
