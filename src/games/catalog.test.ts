import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { GAMES } from './catalog';

// A página pública (docs/index.html) lista os jogos, e essa lista é GERADA do `GAMES` pelo
// `scripts/pagina.mjs`, que roda no `npm run build`. Este teste é a trava: entrou um jogo novo
// e ninguém gerou a página de novo, o teste quebra aqui em vez de a página mentir no ar.
describe('a página pública acompanha a lista de jogos', () => {
  const pagina = readFileSync(new URL('../../docs/index.html', import.meta.url), 'utf8');

  it('lista exatamente os jogos do catálogo, na mesma ordem', () => {
    const bloco = /jogos:inicio[\s\S]*?-->([\s\S]*?)<!-- jogos:fim/.exec(pagina);
    expect(bloco, 'as marcas da lista sumiram do docs/index.html').not.toBeNull();
    const naPagina = [...bloco![1].matchAll(/<li>([^<]+)<\/li>/g)].map((m) => m[1]);
    expect(naPagina).toEqual(GAMES.map((g) => g.name));
  });

  it('não promete um número de jogos em lugar nenhum: a coleção cresce', () => {
    // Em texto que a pessoa lê (e que o WhatsApp mostra), nada de "5 jogos" nem "cinco jogos".
    const semEtiquetas = pagina.replace(/<(script|style)[\s\S]*?<\/\1>/g, '');
    expect(semEtiquetas).not.toMatch(/\b(um|dois|tr[êe]s|quatro|cinco|seis|sete|oito|nove|dez|\d+)\s+jogos\b/i);
  });

  it('não promete um aparelho só: roda em celular e em tablet', () => {
    expect(pagina).not.toMatch(/tablet, deitado/i);
  });
});
