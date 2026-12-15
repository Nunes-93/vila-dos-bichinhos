// Transporte da partida em rede. Três jeitos, mesma interface:
// - App Android: plugin nativo "Lan" (servidor WebSocket + anúncio/procura da sala no Wi-Fi por NSD/mDNS).
// - Navegador (PC): só entra numa sala pelo endereço (navegador não pode abrir servidor nem procurar salas).
// - Teste/desenvolvimento (?lan=dev): salas entre abas do mesmo navegador (BroadcastChannel).

import { Capacitor, registerPlugin, type PluginListenerHandle } from '@capacitor/core';
import type { HostHub } from './host';
import { DEFAULT_PORT, type ClientLink, type ClientMsg, type HostMsg, type RoomInfo, type RoomPeek } from './protocol';

export interface FoundRoom {
  id: string;
  name: string;
  locked: boolean;
  host: string;
  port: number;
}

export interface Lan {
  /** Pode criar sala neste aparelho? */
  canHost: boolean;
  /** Consegue procurar salas sozinho? (senão, só pelo endereço) */
  canDiscover: boolean;
  host(room: RoomInfo, hub: HostHub): Promise<{ address: string }>;
  stopHost(): Promise<void>;
  discover(onChange: (rooms: FoundRoom[]) => void): () => void;
  connect(host: string, port: number): Promise<ClientLink>;
  /** Espia a sala (quantos, quem, se já começou) sem entrar. */
  peek(host: string, port: number, deviceId?: string): Promise<RoomPeek | null>;
}

/** Espia por uma ligação curta: manda "peek", espera "info" e desliga. */
async function peekByLink(open: () => Promise<ClientLink>, deviceId?: string): Promise<RoomPeek | null> {
  try {
    const link = await open();
    return await new Promise<RoomPeek | null>((resolve) => {
      const timer = setTimeout(() => {
        link.close();
        resolve(null);
      }, 2500);
      link.onMessage((m) => {
        if (m.t !== 'info') return;
        clearTimeout(timer);
        link.close();
        resolve(m.info);
      });
      link.send({ t: 'peek', deviceId });
    });
  } catch {
    return null;
  }
}

export function getLan(): Lan {
  if (new URLSearchParams(location.search).get('lan') === 'dev') return devLan;
  if (Capacitor.isNativePlatform()) return nativeLan;
  return browserLan;
}

// -----------------------------------------------------------------------------
// Navegador: entra pelo endereço (WebSocket).

function wsLink(ws: WebSocket): ClientLink {
  let onMsg: (m: HostMsg) => void = () => {};
  let onClose: () => void = () => {};
  ws.onmessage = (e) => {
    try {
      onMsg(JSON.parse(String(e.data)));
    } catch {
      /* mensagem estranha: ignora */
    }
  };
  ws.onclose = () => onClose();
  return {
    send: (m) => ws.readyState === WebSocket.OPEN && ws.send(JSON.stringify(m)),
    onMessage: (cb) => (onMsg = cb),
    onClose: (cb) => (onClose = cb),
    close: () => ws.close(),
  };
}

const browserLan: Lan = {
  canHost: false,
  canDiscover: false,
  host: () => Promise.reject(new Error('Criar sala só no app (tablet/celular).')),
  stopHost: async () => {},
  discover: () => () => {},
  peek(host, port, deviceId) {
    return peekByLink(() => this.connect(host, port), deviceId);
  },
  connect: (host, port) =>
    new Promise((resolve, reject) => {
      const ws = new WebSocket(`ws://${host}:${port || DEFAULT_PORT}`);
      const timer = setTimeout(() => {
        ws.close();
        reject(new Error('timeout'));
      }, 6000);
      ws.onopen = () => {
        clearTimeout(timer);
        resolve(wsLink(ws));
      };
      ws.onerror = () => {
        clearTimeout(timer);
        reject(new Error('erro'));
      };
    }),
};

// -----------------------------------------------------------------------------
// App Android: plugin nativo (android/app/src/main/java/.../LanPlugin.java).

interface LanPlugin {
  startHost(o: { name: string; locked: boolean; port: number }): Promise<{ ip: string; port: number }>;
  stopHost(): Promise<void>;
  hostSend(o: { clientId: string; data: string }): Promise<void>;
  startDiscovery(): Promise<void>;
  stopDiscovery(): Promise<void>;
  connect(o: { host: string; port: number }): Promise<void>;
  peek(o: { host: string; port: number; data: string }): Promise<{ data: string }>;
  clientSend(o: { data: string }): Promise<void>;
  disconnect(): Promise<void>;
  addListener(event: string, cb: (data: Record<string, unknown>) => void): Promise<PluginListenerHandle>;
}

const Native = registerPlugin<LanPlugin>('Lan');
let hostHandles: PluginListenerHandle[] = [];

const nativeLan: Lan = {
  canHost: true,
  canDiscover: true,
  async host(room, hub) {
    for (const h of hostHandles) await h.remove();
    hostHandles = [
      await Native.addListener('hostOpen', (d) => hub.attach(String(d.clientId), (m) => void Native.hostSend({ clientId: String(d.clientId), data: JSON.stringify(m) }))),
      await Native.addListener('hostMessage', (d) => {
        try {
          hub.receive(String(d.clientId), JSON.parse(String(d.data)) as ClientMsg);
        } catch {
          /* ignora */
        }
      }),
      await Native.addListener('hostClose', (d) => hub.detach(String(d.clientId))),
    ];
    const r = await Native.startHost({ name: room.name, locked: room.locked, port: DEFAULT_PORT });
    return { address: `${r.ip}:${r.port}` };
  },
  async stopHost() {
    for (const h of hostHandles) await h.remove();
    hostHandles = [];
    await Native.stopHost().catch(() => {});
  },
  discover(onChange) {
    const rooms = new Map<string, FoundRoom>();
    const handles: Promise<PluginListenerHandle>[] = [
      Native.addListener('roomFound', (d) => {
        rooms.set(String(d.id), { id: String(d.id), name: String(d.name), locked: d.locked === true || d.locked === 'true', host: String(d.host), port: Number(d.port) });
        onChange([...rooms.values()]);
      }),
      Native.addListener('roomLost', (d) => {
        rooms.delete(String(d.id));
        onChange([...rooms.values()]);
      }),
    ];
    void Native.startDiscovery().catch(() => {});
    return () => {
      void Native.stopDiscovery().catch(() => {});
      for (const h of handles) void h.then((x) => x.remove());
    };
  },
  async peek(host, port, deviceId) {
    try {
      const r = await Native.peek({ host, port: port || DEFAULT_PORT, data: JSON.stringify({ t: 'peek', deviceId }) });
      const m = JSON.parse(r.data) as HostMsg;
      return m.t === 'info' ? m.info : null;
    } catch {
      return null;
    }
  },
  async connect(host, port) {
    let onMsg: (m: HostMsg) => void = () => {};
    let onClose: () => void = () => {};
    const handles = [
      await Native.addListener('clientMessage', (d) => {
        try {
          onMsg(JSON.parse(String(d.data)));
        } catch {
          /* ignora */
        }
      }),
      await Native.addListener('clientClose', () => {
        for (const h of handles) void h.remove();
        onClose();
      }),
    ];
    await Native.connect({ host, port: port || DEFAULT_PORT });
    return {
      send: (m) => void Native.clientSend({ data: JSON.stringify(m) }),
      onMessage: (cb) => (onMsg = cb),
      onClose: (cb) => (onClose = cb),
      close: () => void Native.disconnect(),
    };
  },
};

// -----------------------------------------------------------------------------
// Teste no navegador: salas entre abas (BroadcastChannel). Abra com ?lan=dev.

type DevMsg =
  | { k: 'room'; id: string; name: string; locked: boolean }
  | { k: 'gone'; id: string }
  | { k: 'open'; to: string; clientId: string }
  | { k: 'close'; to: string; clientId: string }
  | { k: 'c2h'; to: string; clientId: string; data: ClientMsg }
  | { k: 'h2c'; clientId: string; data: HostMsg }
  | { k: 'peek'; to: string; reqId: string; deviceId?: string }
  | { k: 'peekr'; reqId: string; info: RoomPeek };

const rnd = () => Math.random().toString(36).slice(2, 9);
let devHost: { id: string; channel: BroadcastChannel; timer: number } | null = null;

const devLan: Lan = {
  canHost: true,
  canDiscover: true,
  async host(room, hub) {
    await this.stopHost();
    const id = `dev-${rnd()}`;
    const channel = new BroadcastChannel('vila-lan-dev');
    channel.onmessage = (e: MessageEvent<DevMsg>) => {
      const m = e.data;
      if (!('to' in m) || m.to !== id) return;
      if (m.k === 'open') hub.attach(m.clientId, (data) => channel.postMessage({ k: 'h2c', clientId: m.clientId, data } satisfies DevMsg));
      else if (m.k === 'c2h') hub.receive(m.clientId, m.data);
      else if (m.k === 'close') hub.detach(m.clientId);
      else if (m.k === 'peek') channel.postMessage({ k: 'peekr', reqId: m.reqId, info: hub.host.peek(m.deviceId) } satisfies DevMsg);
    };
    const announce = () => channel.postMessage({ k: 'room', id, name: room.name, locked: room.locked } satisfies DevMsg);
    announce();
    devHost = { id, channel, timer: window.setInterval(announce, 600) };
    return { address: id };
  },
  async stopHost() {
    if (!devHost) return;
    clearInterval(devHost.timer);
    devHost.channel.postMessage({ k: 'gone', id: devHost.id } satisfies DevMsg);
    devHost.channel.close();
    devHost = null;
  },
  discover(onChange) {
    const rooms = new Map<string, FoundRoom & { seen: number }>();
    const channel = new BroadcastChannel('vila-lan-dev');
    const emit = () => onChange([...rooms.values()].map(({ seen: _s, ...r }) => r));
    channel.onmessage = (e: MessageEvent<DevMsg>) => {
      const m = e.data;
      if (m.k === 'room') {
        const isNew = !rooms.has(m.id);
        rooms.set(m.id, { id: m.id, name: m.name, locked: m.locked, host: m.id, port: 0, seen: Date.now() });
        if (isNew) emit();
      } else if (m.k === 'gone' && rooms.delete(m.id)) emit();
    };
    const prune = window.setInterval(() => {
      let changed = false;
      for (const [k, r] of rooms) if (Date.now() - r.seen > 2500) changed = rooms.delete(k) || changed;
      if (changed) emit();
    }, 1000);
    return () => {
      clearInterval(prune);
      channel.close();
    };
  },
  peek(host, _port, deviceId) {
    return new Promise((resolve) => {
      const reqId = rnd();
      const channel = new BroadcastChannel('vila-lan-dev');
      const timer = setTimeout(() => {
        channel.close();
        resolve(null);
      }, 1500);
      channel.onmessage = (e: MessageEvent<DevMsg>) => {
        if (e.data.k !== 'peekr' || e.data.reqId !== reqId) return;
        clearTimeout(timer);
        channel.close();
        resolve(e.data.info);
      };
      channel.postMessage({ k: 'peek', to: host, reqId, deviceId } satisfies DevMsg);
    });
  },
  async connect(host) {
    const clientId = `c-${rnd()}`;
    const channel = new BroadcastChannel('vila-lan-dev');
    // Depois de fechar, nada mais vai pelo canal (o "pagehide" chegava atrasado e dava erro).
    let fechado = false;
    const post = (m: DevMsg): void => {
      if (!fechado) channel.postMessage(m);
    };
    const fecha = (): void => {
      if (fechado) return;
      post({ k: 'close', to: host, clientId } satisfies DevMsg);
      fechado = true;
      channel.close();
    };
    let onMsg: (m: HostMsg) => void = () => {};
    let onClose: () => void = () => {};
    channel.onmessage = (e: MessageEvent<DevMsg>) => {
      const m = e.data;
      if (m.k === 'h2c' && m.clientId === clientId) onMsg(m.data);
      else if (m.k === 'gone' && m.id === host) onClose();
    };
    post({ k: 'open', to: host, clientId } satisfies DevMsg);
    // Fechar a aba = fechar o app (no aparelho, o servidor percebe a ligação caída).
    window.addEventListener('pagehide', () => fecha(), { once: true });
    // Só no modo de teste: simula o Wi-Fi caindo nesta aba.
    (window as unknown as { __vilaDrop?: () => void }).__vilaDrop = () => {
      fecha();
      onClose();
    };
    return {
      send: (data) => post({ k: 'c2h', to: host, clientId, data } satisfies DevMsg),
      onMessage: (cb) => (onMsg = cb),
      onClose: (cb) => (onClose = cb),
      close: fecha,
    };
  },
};
