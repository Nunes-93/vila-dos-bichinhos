// Versão nova e link de download.
//
// O jogo é offline: NADA aqui é necessário para jogar. Quando tem internet, o app pergunta
// ao GitHub qual é a versão mais nova e, se for mais nova que a daqui, mostra um avisinho.
// Sem internet (ou com o GitHub fora do ar), a pergunta falha calada e ninguém vê nada.
//
// O link de download é DIRETO: clicou, baixa. A pessoa não passa pelo repositório, não vê
// página de release e não escolhe arquivo. E o link nunca muda: aponta sempre para a mais nova.

import { Capacitor } from '@capacitor/core';
import { Share } from '@capacitor/share';

/** Onde ficam as versões do app. */
export const REPO = 'Nunes-93/vila-das-moedinhas';
/** Baixa o APK mais novo direto (sem passar pelo repositório). */
export const APK_URL = `https://github.com/${REPO}/releases/latest/download/vila-dos-bichinhos.apk`;
/** A versão que está rodando agora (vem do package.json, no build). */
export const APP_VERSION: string = __APP_VERSION__;
/** O recado que vai junto com o link quando alguém compartilha. */
export const SHARE_TEXT = 'Vila dos Bichinhos: jogos para criança de 4 a 7 anos, de graça e sem internet.';

const API = `https://api.github.com/repos/${REPO}/releases/latest`;
/** Depois disto a gente desiste: não dá para o jogo ficar esperando a internet. */
const TIMEOUT_MS = 5000;

/** "v1.2.3" ou "1.2" -> [1, 2, 3]. Qualquer outra coisa -> null. */
export function parseVersion(text: string): [number, number, number] | null {
  const m = /^\s*v?(\d+)\.(\d+)(?:\.(\d+))?\s*$/.exec(text);
  if (!m) return null;
  return [Number(m[1]), Number(m[2]), Number(m[3] ?? 0)];
}

/** `tag` é mais nova que `current`? Na dúvida (qualquer uma ilegível), responde que não. */
export function isNewer(tag: string, current: string): boolean {
  const a = parseVersion(tag);
  const b = parseVersion(current);
  if (!a || !b) return false;
  for (let i = 0; i < 3; i++) {
    if (a[i] !== b[i]) return a[i] > b[i];
  }
  return false;
}

export interface UpdateInfo {
  /** A versão nova, sem o "v" (ex.: "1.2.0"). */
  version: string;
  /** O link que baixa o APK direto. */
  url: string;
}

/**
 * Pergunta ao GitHub qual é a última versão. Devolve null quando não tem internet, quando o
 * GitHub não responde, quando a resposta vem estranha ou quando já estamos na mais nova.
 * Nunca estoura e nunca manda nada sobre quem está jogando: é só um GET numa página pública.
 */
export async function checkUpdate(current = APP_VERSION, fetchImpl: typeof fetch = fetch): Promise<UpdateInfo | null> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), TIMEOUT_MS);
  try {
    const res = await fetchImpl(API, { signal: ctrl.signal, headers: { Accept: 'application/vnd.github+json' } });
    if (!res.ok) return null;
    const body = (await res.json()) as { tag_name?: unknown; draft?: unknown; prerelease?: unknown };
    // Rascunho e versão de teste não valem como "versão nova".
    if (body.draft === true || body.prerelease === true) return null;
    const tag = typeof body.tag_name === 'string' ? body.tag_name : '';
    if (!isNewer(tag, current)) return null;
    return { version: tag.trim().replace(/^v/, ''), url: APK_URL };
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

/** A resposta fica guardada: pergunta uma vez por sessão, não a cada volta à tela inicial. */
let guardado: UpdateInfo | null | undefined;

/** Igual a `checkUpdate`, mas pergunta uma vez só enquanto o app estiver aberto. */
export async function updateOnce(): Promise<UpdateInfo | null> {
  if (guardado === undefined) guardado = await checkUpdate();
  return guardado;
}

/** Abre o link num navegador de verdade (no aparelho, fora do app). */
export function openLink(url: string): void {
  window.open(url, '_blank', 'noopener');
}

export type ShareResult = 'shared' | 'copied' | 'failed';

/**
 * Manda o link para alguém. No aparelho abre o "compartilhar" do Android (WhatsApp, e-mail,
 * o que a pessoa tiver); no navegador, copia o link. Se a pessoa desistir, não faz nada.
 */
export async function shareApk(): Promise<ShareResult> {
  const line = `${SHARE_TEXT} ${APK_URL}`;
  if (Capacitor.isNativePlatform()) {
    try {
      await Share.share({ title: 'Vila dos Bichinhos', text: SHARE_TEXT, url: APK_URL, dialogTitle: 'Mandar o link' });
      return 'shared';
    } catch {
      // Fechou o compartilhar sem escolher nada: tudo bem, não aconteceu nada.
      return 'failed';
    }
  }
  try {
    await navigator.clipboard.writeText(line);
    return 'copied';
  } catch {
    return 'failed';
  }
}
