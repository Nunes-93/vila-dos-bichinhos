// Camada única de armazenamento.
// - Navegador: localStorage (com try/catch: pode falhar em modo privado ou com cota cheia).
// - App Android: Capacitor Preferences (persiste mesmo se o sistema limpar o WebView).
// Quem chama só usa loadJSON/saveJSON e não sabe qual dos dois está por baixo.

import type { Difficulty, GameId } from '../games/ids';
import { Capacitor } from '@capacitor/core';
import { Preferences } from '@capacitor/preferences';
import { DEFAULT_CONFIG, type GameConfig } from '../engine/types';

export interface KeyValueStore {
  get(key: string): Promise<string | null>;
  set(key: string, value: string): Promise<void>;
  remove(key: string): Promise<void>;
}

const PREFIX = 'vila-moedinhas:';

const memory = new Map<string, string>(); // reserva se o navegador bloquear o storage

export const localStore: KeyValueStore = {
  async get(key) {
    try {
      return window.localStorage.getItem(PREFIX + key) ?? memory.get(key) ?? null;
    } catch {
      return memory.get(key) ?? null;
    }
  },
  async set(key, value) {
    memory.set(key, value);
    try {
      window.localStorage.setItem(PREFIX + key, value);
    } catch {
      /* fica só na memória */
    }
  },
  async remove(key) {
    memory.delete(key);
    try {
      window.localStorage.removeItem(PREFIX + key);
    } catch {
      /* ignora */
    }
  },
};

export const preferencesStore: KeyValueStore = {
  async get(key) {
    return (await Preferences.get({ key: PREFIX + key })).value;
  },
  async set(key, value) {
    await Preferences.set({ key: PREFIX + key, value });
  },
  async remove(key) {
    await Preferences.remove({ key: PREFIX + key });
  },
};

let store: KeyValueStore = Capacitor.isNativePlatform() ? preferencesStore : localStore;

export function useStore(s: KeyValueStore): void {
  store = s;
}

/** Apaga tudo o que o jogo guardou (área do adulto). */
export async function clearAll(): Promise<void> {
  for (const key of ['settings', 'session', 'profiles', 'history']) await removeKey(key);
}

export async function loadJSON<T>(key: string, fallback: T): Promise<T> {
  try {
    const raw = await store.get(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

export async function saveJSON(key: string, value: unknown): Promise<void> {
  try {
    await store.set(key, JSON.stringify(value));
  } catch {
    /* não deixa o jogo travar por causa do armazenamento */
  }
}

export async function removeKey(key: string): Promise<void> {
  try {
    await store.remove(key);
  } catch {
    /* ignora */
  }
}

// ---------------------------------------------------------------------------

export interface Settings {
  sound: boolean;
  volume: number;
  config: GameConfig;
  /** Últimos jogadores escolhidos (para jogar de novo rápido). */
  lastPlayers: { name: string; characterId: string; colorId?: string }[];
  /** Último modo: com amigos ou contra o computador. */
  vsComputer: boolean;
  /** Último nível e quantas vitórias escolhidos nos jogos novos. */
  difficulty?: Difficulty;
  wins?: number;
  /** Último aluguel escolhido (preço + N), contra o computador ou em rede. Sem escolha ainda: o padrão (+ 4). */
  rentExtra?: number;
  /** Criança e personagem do computador da última partida contra o computador. */
  solo: {
    name: string;
    characterId: string;
    colorId?: string;
    botId: string;
    botColorId?: string;
    /** Bichinhos do computador (1 a 3). */
    bots?: { characterId: string; colorId?: string }[];
  };
}

export const DEFAULT_SETTINGS: Settings = {
  sound: true,
  volume: 0.8,
  config: DEFAULT_CONFIG,
  lastPlayers: [
    { name: '', characterId: 'leao' },
    { name: '', characterId: 'sapo' },
  ],
  vsComputer: false,
  solo: { name: '', characterId: 'leao', botId: 'porquinho' },
};

export async function loadSettings(): Promise<Settings> {
  const s = await loadJSON<Partial<Settings>>('settings', {});
  return {
    ...DEFAULT_SETTINGS,
    ...s,
    config: { ...DEFAULT_CONFIG, ...(s.config ?? {}) },
    lastPlayers: s.lastPlayers?.length ? s.lastPlayers : DEFAULT_SETTINGS.lastPlayers,
    solo: { ...DEFAULT_SETTINGS.solo, ...(s.solo ?? {}) },
  };
}

export function saveSettings(s: Settings): Promise<void> {
  return saveJSON('settings', s);
}

// ---------------------------------------------------------------------------
// Perfis: nome + bichinho, para escolher rápido na configuração.

export interface Profile {
  id: string;
  name: string;
  characterId: string;
  colorId?: string;
}

export function loadProfiles(): Promise<Profile[]> {
  return loadJSON<Profile[]>('profiles', []);
}

export function saveProfiles(list: Profile[]): Promise<void> {
  return saveJSON('profiles', list);
}

// ---------------------------------------------------------------------------
// Histórico de partidas.

export interface HistoryEntry {
  date: string;
  /** Qual jogo da coleção (registros antigos não têm: eram do tabuleiro). */
  game?: GameId;
  players: { name: string; characterId: string; colorId?: string; score: number; bot?: boolean }[];
  winners: number[];
}

export function loadHistory(): Promise<HistoryEntry[]> {
  return loadJSON<HistoryEntry[]>('history', []);
}
