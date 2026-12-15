// Atualizar sem sair do jogo.
//
// No tablet, o botão "Versão nova" baixa o APK aqui dentro e chama o instalador do Android:
// a pessoa toca uma vez e só confirma. Se faltar permissão, abre a tela onde se liga isso.
// No navegador — ou se QUALQUER passo falhar — volta para o jeito de sempre: abre o link,
// que baixa o arquivo. Ou seja, nunca fica pior do que era.

import { Capacitor, registerPlugin, type PluginListenerHandle } from '@capacitor/core';
import { openLink } from './update';

export interface AtualizarPlugin {
  /** O Android já deixa este app instalar outro? */
  podeInstalar(): Promise<{ pode: boolean }>;
  /** Abre a tela do Android para ligar "permitir instalar apps deste aplicativo". */
  pedirPermissao(): Promise<void>;
  /** Baixa o APK e abre o instalador. */
  baixarEInstalar(o: { url: string }): Promise<{ ok: boolean }>;
  addListener(evento: 'progresso', cb: (d: { pct: number }) => void): Promise<PluginListenerHandle>;
}

const Native = registerPlugin<AtualizarPlugin>('Atualizar');

/** Vai baixar aqui dentro (aparelho) ou abrir o link (navegador)? Só para a tela saber se mostra a barrinha. */
export const baixaAquiDentro = (): boolean => Capacitor.isNativePlatform();

/** O que aconteceu, para a tela saber o que mostrar. */
export type InstallResult =
  /** Baixou aqui dentro e o instalador do Android abriu. */
  | 'instalando'
  /** Falta a pessoa autorizar; a tela do Android foi aberta para ela ligar isso. */
  | 'permissao'
  /** Não dava (navegador, aparelho antigo, erro): abriu o link, que baixa o arquivo. */
  | 'navegador';

/** As peças de fora, trocáveis no teste. */
export interface Ponte {
  nativo: () => boolean;
  plugin: AtualizarPlugin;
  abrirLink: (url: string) => void;
}

const padrao: Ponte = {
  nativo: () => Capacitor.isNativePlatform(),
  plugin: Native,
  abrirLink: openLink,
};

/**
 * Baixa e instala a versão nova. `onProgresso` recebe de 0 a 100 (ou -1 quando o servidor não
 * diz o tamanho). Nunca estoura: na pior das hipóteses abre o link no navegador.
 */
export async function instalarAtualizacao(url: string, onProgresso?: (pct: number) => void, ponte: Ponte = padrao): Promise<InstallResult> {
  if (!ponte.nativo()) {
    ponte.abrirLink(url);
    return 'navegador';
  }
  let ouvinte: PluginListenerHandle | null = null;
  try {
    const { pode } = await ponte.plugin.podeInstalar();
    if (!pode) {
      await ponte.plugin.pedirPermissao();
      return 'permissao';
    }
    if (onProgresso) ouvinte = await ponte.plugin.addListener('progresso', ({ pct }) => onProgresso(pct));
    await ponte.plugin.baixarEInstalar({ url });
    return 'instalando';
  } catch {
    // Sem internet, servidor fora do ar, plugin velho num APK antigo: o jeito de sempre.
    ponte.abrirLink(url);
    return 'navegador';
  } finally {
    void ouvinte?.remove();
  }
}
