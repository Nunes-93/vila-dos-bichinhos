// A decisão de como atualizar (aqui dentro, pedir permissão ou abrir o navegador).
import { describe, expect, it, vi } from 'vitest';
import { instalarAtualizacao, type AtualizarPlugin, type Ponte } from './install';

const URL_APK = 'https://github.com/Nunes-93/vila-das-moedinhas/releases/latest/download/vila-dos-bichinhos.apk';

function ponte(over: Partial<AtualizarPlugin> & { nativo?: boolean } = {}): { p: Ponte; links: string[]; plugin: AtualizarPlugin } {
  const links: string[] = [];
  const plugin = {
    podeInstalar: vi.fn(async () => ({ pode: true })),
    pedirPermissao: vi.fn(async () => {}),
    baixarEInstalar: vi.fn(async () => ({ ok: true })),
    addListener: vi.fn(async () => ({ remove: async () => {} })),
    ...over,
  } as unknown as AtualizarPlugin;
  return { p: { nativo: () => over.nativo !== false, plugin, abrirLink: (u) => links.push(u) }, links, plugin };
}

describe('atualizar sem sair do jogo', () => {
  it('no aparelho, com permissão: baixa aqui dentro e abre o instalador', async () => {
    const { p, links, plugin } = ponte();
    expect(await instalarAtualizacao(URL_APK, undefined, p)).toBe('instalando');
    expect(plugin.baixarEInstalar).toHaveBeenCalledWith({ url: URL_APK });
    expect(links).toEqual([]); // não abriu navegador nenhum
  });

  it('vai contando quanto já baixou', async () => {
    const passos: number[] = [];
    const { p } = ponte({
      addListener: vi.fn(async (_e: string, cb: (d: { pct: number }) => void) => {
        cb({ pct: 10 });
        cb({ pct: 100 });
        return { remove: async () => {} };
      }) as unknown as AtualizarPlugin['addListener'],
    });
    await instalarAtualizacao(URL_APK, (pct) => passos.push(pct), p);
    expect(passos).toEqual([10, 100]);
  });

  it('sem a permissão: abre a tela do Android e não baixa nada', async () => {
    const { p, links, plugin } = ponte({ podeInstalar: vi.fn(async () => ({ pode: false })) });
    expect(await instalarAtualizacao(URL_APK, undefined, p)).toBe('permissao');
    expect(plugin.pedirPermissao).toHaveBeenCalled();
    expect(plugin.baixarEInstalar).not.toHaveBeenCalled();
    expect(links).toEqual([]);
  });

  it('no navegador do PC: abre o link, como antes', async () => {
    const { p, links, plugin } = ponte({ nativo: false });
    expect(await instalarAtualizacao(URL_APK, undefined, p)).toBe('navegador');
    expect(links).toEqual([URL_APK]);
    expect(plugin.podeInstalar).not.toHaveBeenCalled();
  });

  it('deu erro ao baixar: cai no link, sem estourar', async () => {
    const { p, links } = ponte({ baixarEInstalar: vi.fn(async () => { throw new Error('sem internet'); }) });
    expect(await instalarAtualizacao(URL_APK, undefined, p)).toBe('navegador');
    expect(links).toEqual([URL_APK]);
  });

  it('APK antigo, sem o plugin: cai no link', async () => {
    const { p, links } = ponte({ podeInstalar: vi.fn(async () => { throw new Error('plugin não existe'); }) });
    expect(await instalarAtualizacao(URL_APK, undefined, p)).toBe('navegador');
    expect(links).toEqual([URL_APK]);
  });

  it('solta o ouvinte do progresso quando termina', async () => {
    const remove = vi.fn(async () => {});
    const { p } = ponte({ addListener: vi.fn(async () => ({ remove })) as unknown as AtualizarPlugin['addListener'] });
    await instalarAtualizacao(URL_APK, () => {}, p);
    expect(remove).toHaveBeenCalled();
  });
});
