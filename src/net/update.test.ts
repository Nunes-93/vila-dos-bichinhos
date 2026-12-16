import { describe, expect, it, vi } from 'vitest';
import { APK_URL, SHARE_TEXT, SITE_URL, type Resposta, checkUpdate, esqueceVersao, insistirVersao, isNewer, parseVersion, perguntarVersao, updateOnce } from './update';

/** Uma resposta de mentira do GitHub. */
const reply = (body: unknown, ok = true): typeof fetch =>
  (async () => ({ ok, json: async () => body })) as unknown as typeof fetch;

describe('ler o número da versão', () => {
  it('entende com e sem o "v" e com duas ou três partes', () => {
    expect(parseVersion('v1.2.3')).toEqual([1, 2, 3]);
    expect(parseVersion('1.2.3')).toEqual([1, 2, 3]);
    expect(parseVersion(' 2.0 ')).toEqual([2, 0, 0]);
    expect(parseVersion('v10.4.11')).toEqual([10, 4, 11]);
  });

  it('não entende o que não for número de versão', () => {
    for (const bad of ['', 'latest', 'v', '1', 'v1.2.3-beta', 'versão 2']) expect(parseVersion(bad)).toBeNull();
  });
});

describe('qual é mais nova', () => {
  it('compara parte por parte, e não como texto', () => {
    expect(isNewer('v1.2.0', '1.1.9')).toBe(true);
    expect(isNewer('v1.10.0', '1.9.0')).toBe(true); // 10 > 9 (como texto daria errado)
    expect(isNewer('v2.0.0', '1.99.99')).toBe(true);
    expect(isNewer('v1.0.1', '1.0.0')).toBe(true);
  });

  it('igual ou mais velha não é novidade', () => {
    expect(isNewer('v1.2.0', '1.2.0')).toBe(false);
    expect(isNewer('1.2.0', '1.2.0')).toBe(false);
    expect(isNewer('v1.0.0', '1.2.0')).toBe(false);
    expect(isNewer('v1.2.0', '1.2.3')).toBe(false);
  });

  it('na dúvida, diz que não tem versão nova', () => {
    expect(isNewer('qualquer coisa', '1.0.0')).toBe(false);
    expect(isNewer('v2.0.0', 'qualquer coisa')).toBe(false);
  });
});

describe('perguntar ao GitHub', () => {
  it('avisa quando a release é mais nova, com o link que baixa direto', async () => {
    const r = await checkUpdate('1.0.0', reply({ tag_name: 'v1.1.0' }));
    expect(r).toEqual({ version: '1.1.0', url: APK_URL });
    expect(APK_URL).toBe('https://github.com/Nunes-93/vila-das-moedinhas/releases/latest/download/vila-dos-bichinhos.apk');
  });

  it('não avisa nada quando já está na mais nova', async () => {
    expect(await checkUpdate('1.1.0', reply({ tag_name: 'v1.1.0' }))).toBeNull();
    expect(await checkUpdate('2.0.0', reply({ tag_name: 'v1.1.0' }))).toBeNull();
  });

  it('ignora rascunho e versão de teste', async () => {
    expect(await checkUpdate('1.0.0', reply({ tag_name: 'v9.9.9', draft: true }))).toBeNull();
    expect(await checkUpdate('1.0.0', reply({ tag_name: 'v9.9.9', prerelease: true }))).toBeNull();
  });

  it('sem internet, falha calada (o jogo não depende disto)', async () => {
    const offline = (() => Promise.reject(new Error('sem rede'))) as unknown as typeof fetch;
    expect(await checkUpdate('1.0.0', offline)).toBeNull();
  });

  it('resposta estranha do GitHub também não quebra nada', async () => {
    expect(await checkUpdate('1.0.0', reply({}, false))).toBeNull();
    expect(await checkUpdate('1.0.0', reply({}))).toBeNull();
    expect(await checkUpdate('1.0.0', reply({ tag_name: 42 }))).toBeNull();
    const lixo = (async () => ({ ok: true, json: async () => { throw new Error('não é json'); } })) as unknown as typeof fetch;
    expect(await checkUpdate('1.0.0', lixo)).toBeNull();
  });

  it('desiste depois de alguns segundos em vez de ficar pendurado', async () => {
    vi.useFakeTimers();
    const pendurado = ((_url: string, init?: { signal?: AbortSignal }) =>
      new Promise((_res, rej) => init?.signal?.addEventListener('abort', () => rej(new Error('abortado'))))) as unknown as typeof fetch;
    const p = checkUpdate('1.0.0', pendurado);
    await vi.advanceTimersByTimeAsync(6000);
    expect(await p).toBeNull();
    vi.useRealTimers();
  });
});

describe('não dá para confundir "não tem versão nova" com "não deu para perguntar"', () => {
  it('o GitHub respondendo é RESPOSTA, mesmo dizendo que não tem novidade', async () => {
    expect(await perguntarVersao('1.1.0', reply({ tag_name: 'v1.1.0' }))).toEqual({ respondeu: true, info: null });
    expect(await perguntarVersao('1.0.0', reply({ tag_name: 'v9.9.9', draft: true }))).toEqual({ respondeu: true, info: null });
    // Resposta ilegível também é resposta: insistir não ia mudar nada.
    expect(await perguntarVersao('1.0.0', reply({ tag_name: 42 }))).toEqual({ respondeu: true, info: null });
  });

  it('sem internet, ou com o servidor passando mal, NÃO é resposta', async () => {
    const offline = (async () => { throw new Error('sem rede'); }) as unknown as typeof fetch;
    expect(await perguntarVersao('1.0.0', offline)).toEqual({ respondeu: false });
    expect(await perguntarVersao('1.0.0', reply({}, false))).toEqual({ respondeu: false });
  });
});

describe('a internet fria do primeiro minuto', () => {
  const falhou: Resposta = { respondeu: false };
  const achou: Resposta = { respondeu: true, info: { version: '2.0.0', url: APK_URL } };

  it('falhando a primeira, tenta de novo até conseguir perguntar', async () => {
    const respostas: Resposta[] = [falhou, falhou, achou];
    const dormiu: number[] = [];
    const r = await insistirVersao(async () => respostas.shift() ?? falhou, async (ms) => void dormiu.push(ms));
    expect(r).toEqual(achou);
    expect(dormiu).toEqual([2000, 6000]); // parou assim que conseguiu: não dormiu a terceira
  });

  it('respondendo de primeira, não insiste à toa', async () => {
    const dormiu: number[] = [];
    let vezes = 0;
    const r = await insistirVersao(async () => (vezes++, { respondeu: true, info: null }), async (ms) => void dormiu.push(ms));
    expect(r).toEqual({ respondeu: true, info: null });
    expect(vezes).toBe(1);
    expect(dormiu).toEqual([]);
  });

  it('tudo falhando, desiste — mas sem inventar que não tem versão nova', async () => {
    let vezes = 0;
    const r = await insistirVersao(async () => (vezes++, falhou), async () => {});
    expect(r).toEqual(falhou);
    expect(vezes).toBe(4); // a primeira e as três tentativas
  });
});

describe('a falha não fica guardada', () => {
  it('depois de não conseguir perguntar, a próxima tela pergunta de novo', async () => {
    esqueceVersao();
    vi.useFakeTimers();
    const original = globalThis.fetch;
    let vezes = 0;
    // Primeira rodada: a rede inteira fora do ar (é a internet fria de quem acabou de instalar).
    globalThis.fetch = (async () => { vezes++; throw new Error('sem rede'); }) as unknown as typeof fetch;
    const primeira = updateOnce();
    await vi.advanceTimersByTimeAsync(60000);
    expect(await primeira).toBeNull();
    expect(vezes).toBeGreaterThan(1); // insistiu em vez de desistir na primeira
    const depoisDaFalha = vezes;
    // Segunda rodada: a rede voltou. Se a falha tivesse ficado guardada, nem perguntaria.
    globalThis.fetch = (async () => (vezes++, { ok: true, json: async () => ({ tag_name: 'v99.0.0' }) })) as unknown as typeof fetch;
    const segunda = updateOnce();
    await vi.advanceTimersByTimeAsync(60000);
    expect(await segunda).toEqual({ version: '99.0.0', url: APK_URL });
    expect(vezes).toBe(depoisDaFalha + 1); // perguntou de novo, e de primeira deu certo
    // E agora que tem resposta, para de perguntar.
    expect(await updateOnce()).toEqual({ version: '99.0.0', url: APK_URL });
    expect(vezes).toBe(depoisDaFalha + 1);
    globalThis.fetch = original;
    vi.useRealTimers();
    esqueceVersao();
  });

  it('respondendo que não tem novidade, isso fica guardado e não se pergunta mais', async () => {
    esqueceVersao();
    let vezes = 0;
    const original = globalThis.fetch;
    globalThis.fetch = (async () => (vezes++, { ok: true, json: async () => ({ tag_name: 'v0.0.1' }) })) as unknown as typeof fetch;
    expect(await updateOnce()).toBeNull();
    expect(await updateOnce()).toBeNull();
    expect(vezes).toBe(1);
    globalThis.fetch = original;
    esqueceVersao();
  });
});

describe('o que vai no compartilhar', () => {
  it('manda a PAGINA, nao o arquivo: o .apk cru nao vira cartao no WhatsApp', () => {
    expect(SITE_URL).toBe('https://nunes-93.github.io/vila-das-moedinhas/');
    expect(SITE_URL).not.toMatch(/\.apk$/);
    // O link direto continua existindo: e por ele que o jogo baixa a atualizacao.
    expect(APK_URL).toMatch(/\.apk$/);
  });

  it('o recado nao promete um numero de jogos: a colecao cresce', () => {
    expect(SHARE_TEXT).not.toMatch(/\b(um|dois|tr[\u00eae]s|quatro|cinco|seis|sete|oito|nove|dez|\d+)\s+jogos\b/i);
  });
});
