// Versão nova e link de download.
//
// O jogo é offline: NADA aqui é necessário para jogar. Quando tem internet, o app pergunta
// ao GitHub qual é a versão mais nova e, se for mais nova que a daqui, mostra um avisinho.
// Sem internet (ou com o GitHub fora do ar), a pergunta falha calada e ninguém vê nada.
//
// O link de download é DIRETO: clicou, baixa. A pessoa não passa pelo repositório, não vê
// página de release e não escolhe arquivo. E o link nunca muda: aponta sempre para a mais nova.
//
// COMPARTILHAR é outra coisa. Mandar o endereço do arquivo pelo WhatsApp sai feio e assustador:
// um endereço comprido terminando em `.apk`, sem foto e sem explicação, porque é um ARQUIVO e
// não uma página — o WhatsApp não tem o que mostrar. Então o compartilhar manda a PÁGINA
// (`SITE_URL`, o `docs/` deste repositório), que tem a foto da tela do jogo, o nome, o botão de
// baixar e o passo a passo. O jogo continua baixando a atualização pelo link direto.

import { Capacitor } from '@capacitor/core';
import { Share } from '@capacitor/share';

/** Onde ficam as versões do app. */
export const REPO = 'Nunes-93/vila-dos-bichinhos';
/** Baixa o APK mais novo direto (sem passar pelo repositório). É o que o jogo usa para atualizar. */
export const APK_URL = `https://github.com/${REPO}/releases/latest/download/vila-dos-bichinhos.apk`;
/** A página de apresentação. É ela que vai no compartilhar, porque vira cartãozinho com foto. */
export const SITE_URL = 'https://nunes-93.github.io/vila-dos-bichinhos/';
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
 * O que saiu da pergunta. Separar "respondeu que não tem versão nova" de "não deu nem para
 * perguntar" é o que importa aqui: a primeira é RESPOSTA e vale para a sessão toda; a segunda é
 * só a internet ainda fria, e tem de ser tentada de novo.
 */
export type Resposta = { respondeu: true; info: UpdateInfo | null } | { respondeu: false };

/**
 * Pergunta ao GitHub qual é a última versão. Nunca estoura e nunca manda nada sobre quem está
 * jogando: é só um GET numa página pública.
 */
export async function perguntarVersao(current = APP_VERSION, fetchImpl: typeof fetch = fetch): Promise<Resposta> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), TIMEOUT_MS);
  try {
    const res = await fetchImpl(API, { signal: ctrl.signal, headers: { Accept: 'application/vnd.github+json' } });
    // O servidor recusou ou passou mal: isso não é resposta, é caso de tentar de novo.
    if (!res.ok) return { respondeu: false };
    const body = (await res.json()) as { tag_name?: unknown; draft?: unknown; prerelease?: unknown };
    // Rascunho e versão de teste não valem como "versão nova" — e isso É resposta: insistir não muda.
    if (body.draft === true || body.prerelease === true) return { respondeu: true, info: null };
    const tag = typeof body.tag_name === 'string' ? body.tag_name : '';
    if (!isNewer(tag, current)) return { respondeu: true, info: null };
    return { respondeu: true, info: { version: tag.trim().replace(/^v/, ''), url: APK_URL } };
  } catch {
    // Sem internet, estourou o tempo, a resposta veio ilegível: não deu para perguntar.
    return { respondeu: false };
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Pergunta ao GitHub qual é a última versão. Devolve null quando não tem internet, quando o
 * GitHub não responde, quando a resposta vem estranha ou quando já estamos na mais nova.
 */
export async function checkUpdate(current = APP_VERSION, fetchImpl: typeof fetch = fetch): Promise<UpdateInfo | null> {
  const r = await perguntarVersao(current, fetchImpl);
  return r.respondeu ? r.info : null;
}

const dormir = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms));
/**
 * Quanto esperar de uma tentativa para a seguinte. Logo depois de instalar, a PRIMEIRA pergunta
 * costuma morrer com a internet ainda fria — e era por isso que o aviso de versão nova não
 * aparecia até a pessoa fechar e abrir o jogo de novo.
 */
const ESPERAS_MS = [2000, 6000, 15000] as const;

/** Pergunta e, enquanto não conseguir NEM perguntar, tenta de novo. Resposta encerra na hora. */
export async function insistirVersao(
  pergunta: () => Promise<Resposta> = () => perguntarVersao(),
  dorme: (ms: number) => Promise<void> = dormir,
  esperas: readonly number[] = ESPERAS_MS,
): Promise<Resposta> {
  let r = await pergunta();
  for (const espera of esperas) {
    if (r.respondeu) return r;
    await dorme(espera);
    r = await pergunta();
  }
  return r;
}

/** A resposta fica guardada: pergunta uma vez por sessão, não a cada volta à tela inicial. */
let guardado: UpdateInfo | null | undefined;
/** A pergunta que está no ar agora: duas telas pedindo juntas esperam a mesma. */
let noAr: Promise<UpdateInfo | null> | null = null;

/**
 * Igual a `checkUpdate`, mas pergunta uma vez só enquanto o app estiver aberto — e uma FALHA
 * NÃO conta como resposta: ela não fica guardada. Assim, quem perguntar depois tenta de novo,
 * em vez de ouvir "não tem versão nova" pelo resto da sessão por causa de um tropeço da rede.
 */
export function updateOnce(): Promise<UpdateInfo | null> {
  if (guardado !== undefined) return Promise.resolve(guardado);
  noAr ??= insistirVersao().then((r) => {
    if (r.respondeu) guardado = r.info;
    noAr = null;
    return r.respondeu ? r.info : null;
  });
  return noAr;
}

/** Esquece o que já se perguntou nesta sessão (só os testes precisam disto). */
export function esqueceVersao(): void {
  guardado = undefined;
  noAr = null;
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
  const line = `${SHARE_TEXT} ${SITE_URL}`;
  if (Capacitor.isNativePlatform()) {
    try {
      await Share.share({ title: 'Vila dos Bichinhos', text: SHARE_TEXT, url: SITE_URL, dialogTitle: 'Mandar o link' });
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
