import { describe, expect, it, vi } from 'vitest';
import { APK_URL, checkUpdate, isNewer, parseVersion } from './update';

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
