import { describe, expect, it, vi } from 'vitest';
import { BOARD } from '../data/board';
import { CARDS } from '../data/cards';
import type { Action, DicePair } from '../engine/types';
import { botDecision } from '../engine/bot';
import { HostHub } from './host';
import { RoomClient } from './client';
import type { ClientLink, HostMsg, LobbyConfig } from './protocol';
import type { GameId } from '../games/ids';
import type { MiniMove } from '../games/registry';
import { canPlay } from '../games/baralho/engine/engine';
import type { BState, BView } from '../games/baralho/engine/types';
import { ROUND_MS } from '../games/cozinha/engine/engine';
import { itemKind, missing, type CState, type CView } from '../games/cozinha/engine/types';

const rules = { board: BOARD, cards: CARDS };
const config: LobbyConfig = { endMode: 'laps', laps: 1, minutes: 12, doublesRollAgain: true };
const flush = async (n = 6) => {
  for (let i = 0; i < n; i++) await new Promise((r) => setTimeout(r, 0));
};

/** Ligação "pela rede" simulada na memória. */
function memLink(hub: HostHub, clientId: string): ClientLink {
  let onMsg: (m: HostMsg) => void = () => {};
  let onClose: () => void = () => {};
  hub.attach(clientId, (m) => setTimeout(() => onMsg(structuredClone(m)), 0));
  return {
    send: (m) => setTimeout(() => hub.receive(clientId, structuredClone(m)), 0),
    onMessage: (cb) => (onMsg = cb),
    onClose: (cb) => (onClose = cb),
    close: () => {
      hub.detach(clientId);
      onClose();
    },
  };
}

// Quem começa é sorteado entre quem ainda não começou: nos testes, dizer que p2/p3/p4 já
// começaram deixa sempre p1 (o anfitrião) começando, sem mexer no sorteio do computador.
function room(password?: string, botDelayMs = 5) {
  const hub = new HostHub({ room: { name: 'Sala do Yan', locked: !!password }, password, config, rules, botDelayMs, seed: 11, starters: ['p2', 'p3', 'p4'], countdownMs: 0 });
  const host = new RoomClient(hub.localLink());
  host.hello('dev-host', { name: 'Yan', characterId: 'passarinho', colorId: 'vermelho' });
  return { hub, host };
}

function join(hub: HostHub, id: string, name: string, characterId: string, colorId: string, password?: string) {
  const c = new RoomClient(memLink(hub, id));
  c.hello(`dev-${id}`, { name, characterId, colorId }, password);
  return c;
}

describe('sala em rede', () => {
  it('anfitrião e convidados aparecem na sala de espera', async () => {
    const { hub, host } = room();
    const a = join(hub, 'c1', 'Ísis', 'coelho', 'branco');
    await flush();
    expect(host.seats.map((s) => s.name)).toEqual(['Yan', 'Ísis']);
    expect(a.seats.map((s) => s.isHost)).toEqual([true, false]);
    expect(a.myId).toBe('p2');
    expect(a.room?.name).toBe('Sala do Yan');
  });

  it('senha errada não entra; senha certa entra', async () => {
    const { hub } = room('1234');
    const reasons: string[] = [];
    const wrong = join(hub, 'c1', 'Ísis', 'coelho', 'branco', '9999');
    wrong.on('reject', (r) => reasons.push(r));
    const right = join(hub, 'c2', 'Nunes', 'raposa', 'laranja', '1234');
    await flush();
    expect(reasons).toEqual(['password']);
    expect(right.myId).toBeTruthy();
    expect(hub.host.seats).toHaveLength(2);
  });

  it('cor já usada não repete: quem chega ganha outra cor; trocar para cor ocupada é recusado', async () => {
    const { hub, host } = room();
    const a = join(hub, 'c1', 'Ísis', 'passarinho', 'vermelho'); // mesma cor do Yan
    await flush();
    const colors = host.seats.map((s) => s.colorId);
    expect(new Set(colors).size).toBe(2);
    expect(a.seats.find((s) => s.id === a.myId)?.characterId).toBe('passarinho'); // mesmo bicho, outra cor
    const refused: string[] = [];
    a.on('refused', (r) => refused.push(r));
    a.pick({ name: 'Ísis', characterId: 'passarinho', colorId: 'vermelho' });
    await flush();
    expect(refused).toEqual(['color']);
    expect(host.seats.find((s) => s.id === a.myId)?.colorId).not.toBe('vermelho');
  });

  it('cor que não combina com o bicho não é aceita (ex.: leão azul)', async () => {
    const { hub } = room();
    const a = join(hub, 'c1', 'Ísis', 'leao', 'azul');
    await flush();
    const me = a.seats.find((s) => s.id === a.myId)!;
    expect(me.characterId).toBe('leao');
    expect(me.colorId).not.toBe('azul');
  });

  it('no máximo 4 jogadores', async () => {
    const { hub } = room();
    join(hub, 'c1', 'A', 'sapo', 'verde');
    join(hub, 'c2', 'B', 'raposa', 'laranja');
    join(hub, 'c3', 'C', 'urso', 'marrom');
    const late = join(hub, 'c4', 'D', 'gato', 'cinza');
    const reasons: string[] = [];
    late.on('reject', (r) => reasons.push(r));
    await flush();
    expect(reasons).toEqual(['full']);
  });

  it('só quem está na vez pode jogar; depois de começar, ninguém novo entra', async () => {
    const { hub, host } = room();
    const a = join(hub, 'c1', 'Ísis', 'coelho', 'branco');
    await flush();
    expect(hub.host.start()).toBe(true);
    await flush();
    expect(a.state?.players.map((p) => p.name)).toEqual(['Yan', 'Ísis']);
    const refused: string[] = [];
    a.on('refused', (r) => refused.push(r));
    a.act({ type: 'roll', dice: [1, 2] }); // vez do Yan, não da Ísis
    await flush();
    expect(refused).toEqual(['turn']);
    host.act({ type: 'roll', dice: [1, 2] });
    await flush();
    expect(a.state?.players[0].position).toBe(3);
    const late = join(hub, 'c9', 'Zé', 'urso', 'marrom');
    const reasons: string[] = [];
    late.on('reject', (r) => reasons.push(r));
    await flush();
    expect(reasons).toEqual(['started']);
  });

  it('partida inteira só por mensagens: todos os aparelhos terminam com o mesmo estado', async () => {
    const { hub, host } = room();
    const clients = [host, join(hub, 'c1', 'Ísis', 'coelho', 'branco'), join(hub, 'c2', 'Nunes', 'raposa', 'laranja')];
    await flush();
    hub.host.start();
    await flush();
    let seed = 3;
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    for (let i = 0; i < 2000 && host.state?.phase.kind !== 'over'; i++) {
      const s = host.state!;
      const who = clients.find((c) => c.myId === s.players[s.current].id)!;
      const action: Action = botDecision(s, rules) ?? { type: 'roll', dice: [1 + Math.floor(rnd() * 6), 1 + Math.floor(rnd() * 6)] as DicePair };
      who.act(action);
      await flush(4);
    }
    expect(host.state?.phase.kind).toBe('over');
    const finals = clients.map((c) => JSON.stringify(c.state));
    expect(new Set(finals).size).toBe(1);
    expect(new Set(clients.map((c) => c.seq)).size).toBe(1);
  }, 60000);

  it('quem cai da rede vira computador e volta a jogar ao reconectar', async () => {
    const { hub, host } = room(undefined, 5);
    const a = join(hub, 'c1', 'Ísis', 'coelho', 'branco');
    await flush();
    hub.host.start();
    await flush();
    host.act({ type: 'roll', dice: [1, 2] });
    await flush();
    if (host.state?.phase.kind === 'buy') host.act({ type: 'skip' });
    await flush();
    expect(host.state?.players[host.state.current].id).toBe(a.myId);
    // Ísis cai: o computador joga a vez dela
    a.leave();
    await flush();
    expect(host.state?.players[1].bot).toBe(true);
    await new Promise((r) => setTimeout(r, 60));
    await flush();
    expect(host.state?.turn).toBeGreaterThan(2);
    // Ísis volta com o mesmo aparelho e retoma a vaga
    const back = new RoomClient(memLink(hub, 'c1b'));
    back.hello('dev-c1', { name: 'Ísis', characterId: 'coelho', colorId: 'branco' });
    await flush();
    expect(back.myId).toBe(a.myId);
    expect(back.state).not.toBeNull();
    expect(host.state?.players[1].bot).toBe(false);
  });

  it('quem cria a sala sai da partida: a partida continua para os outros e ele fica assistindo', async () => {
    const { hub, host } = room();
    const a = join(hub, 'c1', 'Ísis', 'coelho', 'branco');
    const b = join(hub, 'c2', 'Nunes', 'raposa', 'laranja');
    await flush();
    hub.host.start();
    await flush();
    host.act({ type: 'roll', dice: [1, 2] });
    await flush();
    if (host.state?.phase.kind === 'buy') host.act({ type: 'buy' });
    await flush();
    const ownedBefore = host.state!.owners.filter((o) => o === 'p1').length;
    let closed = false;
    a.on('closed', () => (closed = true));
    host.forfeit();
    await flush();
    expect(closed).toBe(false);
    // A vaga dele fica guardada: o computador joga por ele e os lugares continuam dele.
    expect(a.state?.players[0].out).toBeFalsy();
    expect(a.state?.players[0].bot).toBe(true);
    expect(a.state?.owners.filter((o) => o === 'p1').length).toBe(ownedBefore);
    expect(a.state?.phase.kind).toBe('roll');
    // os dois que ficaram continuam jogando, e o aparelho do anfitrião continua recebendo
    const before = host.seq;
    const s = a.state!;
    const who = [a, b].find((c) => c.myId === s.players[s.current].id)!;
    who.act({ type: 'roll', dice: [2, 3] });
    await flush();
    expect(b.seq).toBeGreaterThan(before);
    expect(host.seq).toBe(b.seq);
  });

  it('quem sai da partida volta quando quiser; quem não estava nela não entra', async () => {
    const { hub } = room();
    const a = join(hub, 'c1', 'Ísis', 'coelho', 'branco');
    join(hub, 'c2', 'Nunes', 'raposa', 'laranja');
    await flush();
    hub.host.start();
    await flush();
    a.forfeit();
    await flush();
    expect(hub.host.state?.players[1].bot).toBe(true); // o computador joga por ela
    // Ela estava na partida quando começou: volta com o mesmo aparelho, na mesma vaga.
    const again = new RoomClient(memLink(hub, 'c1-de-novo'));
    const reasons: string[] = [];
    again.on('reject', (r) => reasons.push(r));
    again.hello('dev-c1', { name: 'Ísis', characterId: 'coelho', colorId: 'branco' });
    await flush();
    expect(reasons).toEqual([]);
    expect(again.myId).toBe(a.myId);
    expect(again.state).not.toBeNull();
    expect(hub.host.state?.players[1].bot).toBe(false);
    // Quem não estava na partida continua de fora.
    const estranho = new RoomClient(memLink(hub, 'c9'));
    const no: string[] = [];
    estranho.on('reject', (r) => no.push(r));
    estranho.hello('dev-novo', { name: 'Zé', characterId: 'gato', colorId: 'cinza' });
    await flush();
    expect(no).toEqual(['started']);
  });

  it('se quem criou sai da sala de espera, o próximo vira líder e pode começar', async () => {
    const { hub, host } = room();
    const a = join(hub, 'c1', 'Ísis', 'coelho', 'branco');
    const b = join(hub, 'c2', 'Nunes', 'raposa', 'laranja');
    await flush();
    expect(a.isLeader).toBe(false);
    a.startGame(); // não é líder: nada acontece
    await flush();
    expect(hub.host.started).toBe(false);
    host.forfeit();
    await flush();
    expect(a.isLeader).toBe(true);
    expect(b.isLeader).toBe(false);
    a.startGame();
    await flush();
    b.ready(true); // todos confirmam antes de começar
    await flush();
    expect(a.state?.players.map((p) => p.name)).toEqual(['Ísis', 'Nunes']);
    expect(host.state).not.toBeNull(); // o aparelho do anfitrião continua assistindo
  });

  it('a sala só fecha quando o anfitrião fecha de propósito', async () => {
    const { hub } = room();
    const a = join(hub, 'c1', 'Ísis', 'coelho', 'branco');
    let closed = false;
    a.on('closed', () => (closed = true));
    await flush();
    hub.host.close();
    await flush();
    expect(closed).toBe(true);
  });

  it('sair da sala de espera libera a vaga e a cor', async () => {
    const { hub, host } = room();
    const a = join(hub, 'c1', 'Ísis', 'coelho', 'branco');
    await flush();
    a.leave();
    await flush();
    expect(host.seats).toHaveLength(1);
  });
});

describe('sala em rede: configuração', () => {
  it('por tempo: quando o tempo acaba, o anfitrião fecha a rodada para todos', async () => {
    const hub = new HostHub({ room: { name: 'S', locked: false }, config: { ...config, endMode: 'time', minutes: 0.0005 }, rules, botDelayMs: 5, seed: 2, starters: ['p2', 'p3', 'p4'] });
    const host = new RoomClient(hub.localLink());
    host.hello('dev-host', { name: 'Yan', characterId: 'passarinho', colorId: 'vermelho' });
    const a = join(hub, 'c1', 'Ísis', 'coelho', 'branco');
    await flush();
    hub.host.start();
    await new Promise((r) => setTimeout(r, 80));
    await flush();
    expect(a.state?.finalRound).toBe(true);
  });

  it('o líder muda as regras e todos veem (dupla)', async () => {
    const { hub, host } = room();
    const a = join(hub, 'c1', 'Ísis', 'coelho', 'branco');
    await flush();
    host.setConfig({ ...config, doublesRollAgain: false });
    a.setConfig({ ...config, endMode: 'broke' }); // não é líder: ignorado
    await flush();
    expect(a.config).toMatchObject({ endMode: 'laps', doublesRollAgain: false });
  });

  it('o líder escolhe o aluguel (preço + 0 a 10) e a partida usa esse valor', async () => {
    const { hub, host } = room();
    join(hub, 'c1', 'Ísis', 'coelho', 'branco');
    await flush();
    host.setConfig({ ...config, rentExtra: 15 }); // passa do máximo: fica 10
    await flush();
    expect(host.config?.rentExtra).toBe(10);
    host.setConfig({ ...config, rentExtra: 7 });
    await flush();
    hub.host.start();
    await flush();
    expect(host.state?.config.rentExtra).toBe(7);
  });
});

describe('começar a partida: todos confirmam', () => {
  /** Sala com a contagem curtinha, para o teste não esperar 3 segundos. */
  function ready(botDelayMs = 5) {
    const hub = new HostHub({ room: { name: 'Sala do Yan', locked: false }, config, rules, botDelayMs, seed: 11, starters: ['p2', 'p3', 'p4'], countdownMs: 150 });
    const host = new RoomClient(hub.localLink());
    host.hello('dev-host', { name: 'Yan', characterId: 'passarinho', colorId: 'vermelho' });
    return { hub, host };
  }

  it('o pedido chega para todos e a partida só começa quando todos dizem que sim', async () => {
    const { hub, host } = ready();
    const a = join(hub, 'c1', 'Ísis', 'coelho', 'branco');
    const b = join(hub, 'c2', 'Nunes', 'raposa', 'laranja');
    await flush();
    const asks: { by: string; waiting: string[] }[] = [];
    const counts: number[] = [];
    for (const c of [host, a, b]) c.on('ready', (r) => asks.push(r));
    a.on('countdown', ({ ms }) => counts.push(ms));
    host.startGame();
    await flush();
    expect(asks[0]).toEqual({ by: 'p1', waiting: ['p2', 'p3'] });
    expect(asks.length).toBe(3); // o pedido vai para os três aparelhos
    expect(host.state).toBeNull(); // ninguém começou ainda
    a.ready(true);
    await flush();
    expect(asks.at(-1)?.waiting).toEqual(['p3']);
    expect(host.state).toBeNull();
    b.ready(true);
    await flush();
    expect(counts).toEqual([150]); // todos confirmaram: 3, 2, 1...
    expect(host.state).toBeNull();
    await new Promise((r) => setTimeout(r, 250));
    await flush();
    expect(host.state).not.toBeNull();
    expect(b.state?.players.map((p) => p.name)).toEqual(['Yan', 'Ísis', 'Nunes']);
  });

  it('quem cancela avisa todo mundo e a partida não começa', async () => {
    const { hub, host } = ready();
    const a = join(hub, 'c1', 'Ísis', 'coelho', 'branco');
    await flush();
    const off: (string | null)[] = [];
    for (const c of [host, a]) c.on('readyOff', ({ by }) => off.push(by));
    host.startGame();
    await flush();
    a.ready(false);
    await flush(10);
    expect(off).toEqual(['p2', 'p2']); // os dois aparelhos recebem o aviso
    expect(host.state).toBeNull();
    // Dá para pedir de novo depois.
    host.startGame();
    await flush();
    a.ready(true);
    await new Promise((r) => setTimeout(r, 250));
    await flush();
    expect(host.state).not.toBeNull();
  });

  it('quem sai enquanto todos confirmam não trava a partida', async () => {
    const { hub, host } = ready();
    const a = join(hub, 'c1', 'Ísis', 'coelho', 'branco');
    const b = join(hub, 'c2', 'Nunes', 'raposa', 'laranja');
    await flush();
    host.startGame();
    await flush();
    a.ready(true);
    await flush();
    b.leave(); // fechou o app em vez de responder
    await new Promise((r) => setTimeout(r, 250));
    await flush();
    expect(host.state?.players.map((p) => p.name)).toEqual(['Yan', 'Ísis']);
  });

  it('chegou gente nova: o pedido cai (ela também escolhe o bichinho)', async () => {
    const { hub, host } = ready();
    const a = join(hub, 'c1', 'Ísis', 'coelho', 'branco');
    await flush();
    const off: (string | null)[] = [];
    host.on('readyOff', ({ by }) => off.push(by));
    host.startGame();
    await flush();
    join(hub, 'c3', 'Bia', 'gato', 'cinza');
    await flush();
    a.ready(true);
    await new Promise((r) => setTimeout(r, 250));
    await flush();
    expect(off).toEqual([null]);
    expect(host.state).toBeNull();
  });
});

describe('troca de anfitrião', () => {
  it('o criador passa a sala para outro aparelho do app e a partida continua lá', async () => {
    const { hub: hubA, host: a } = room(undefined, 5);
    const b = new RoomClient(memLink(hubA, 'cB'));
    b.hello('dev-B', { name: 'Ísis', characterId: 'coelho', colorId: 'branco' }, undefined, true); // app
    const c = join(hubA, 'cC', 'Nunes', 'raposa', 'laranja'); // navegador (não pode ser anfitrião)
    await flush();
    expect(hubA.host.heirs().map((s) => s.name)).toEqual(['Ísis']);
    hubA.host.start();
    await flush();
    a.act({ type: 'roll', dice: [1, 2] });
    await flush();
    if (a.state?.phase.kind === 'buy') a.act({ type: 'buy' });
    await flush();

    // B recebe a sala: abre o servidor, avisa o antigo e passa a jogar no próprio aparelho.
    let hubB: HostHub | null = null;
    b.on('becomeHost', (snap) => {
      hubB = HostHub.fromSnapshot(snap, rules, { botDelayMs: 5, reconnectGraceMs: 200 });
      b.hostReady('endereco-do-B');
      b.relink(hubB.localLink());
      b.hello('dev-B', { name: 'Ísis', characterId: 'coelho', colorId: 'branco' }, undefined, true);
    });
    // Os outros vão para o novo endereço quando o antigo avisar.
    const moved: string[] = [];
    c.on('moveTo', (addr) => {
      moved.push(addr);
      c.relink(memLink(hubB!, 'cC2'));
      c.hello('dev-cC', { name: 'Nunes', characterId: 'raposa', colorId: 'laranja' });
    });
    let cClosed = false;
    c.on('closed', () => (cClosed = true));

    const ok = await hubA.host.handOver('p2');
    await flush(10);
    expect(ok).toBe(true);
    expect(moved).toEqual(['endereco-do-B']);
    expect(cClosed).toBe(false);
    const hb = hubB as unknown as HostHub;
    expect(hb.host.seats.find((s) => s.id === 'p2')?.isHost).toBe(true);
    expect(hb.host.seats.filter((s) => s.connected).map((s) => s.name)).toEqual(['Ísis', 'Nunes']);
    // O criador saiu da partida: o computador joga pela vaga dele; os outros continuam no novo servidor.
    expect(b.state?.players[0].out).toBeFalsy();
    expect(b.state?.players[0].bot).toBe(true);
    const s = hb.host.state!;
    const who = [b, c].find((x) => x.myId === s.players[s.current].id)!;
    const before = c.seq;
    who.act({ type: 'roll', dice: [2, 2] });
    await flush(10);
    expect(c.seq).toBeGreaterThan(before);
    expect(JSON.stringify(b.state)).toBe(JSON.stringify(c.state));
  });

  it('sem ninguém no app para receber, não há herdeiro', async () => {
    const { hub } = room();
    join(hub, 'c1', 'Nunes', 'raposa', 'laranja');
    await flush();
    expect(hub.host.heirs()).toEqual([]);
    expect(await hub.host.handOver('p2')).toBe(false);
  });
});

describe('voltar para a partida e jogar de novo', () => {
  it('quem caiu vê a sala "liberada" para voltar; os outros veem "já começou"', async () => {
    const { hub } = room();
    const a = join(hub, 'c1', 'Ísis', 'coelho', 'branco');
    await flush();
    hub.host.start();
    await flush();
    a.leave(); // caiu
    await flush();
    expect(hub.host.peek('dev-c1')).toMatchObject({ started: true, rejoin: true });
    expect(hub.host.peek('outro-aparelho')).toMatchObject({ started: true, rejoin: false });
    // volta, assume a vaga e o computador sai
    const back = new RoomClient(memLink(hub, 'c1-volta'));
    back.hello('dev-c1', { name: 'Ísis', characterId: 'coelho', colorId: 'branco' });
    await flush();
    expect(back.myId).toBe('p2');
    expect(hub.host.state?.players[1].bot).toBe(false);
  });

  it('ligação que cai avisa "lost" (dá para reconectar), não "closed"', async () => {
    const { hub } = room();
    const link = memLink(hub, 'c1');
    const a = new RoomClient(link);
    a.hello('dev-c1', { name: 'Ísis', characterId: 'coelho', colorId: 'branco' });
    await flush();
    const seen: string[] = [];
    a.on('lost', () => seen.push('lost'));
    a.on('closed', () => seen.push('closed'));
    link.close(); // simula o Wi-Fi caindo
    await flush();
    expect(seen).toEqual(['lost']);
  });

  it('depois do fim, o líder chama "jogar de novo" e todos voltam para a sala de espera', async () => {
    const { hub, host } = room();
    const a = join(hub, 'c1', 'Ísis', 'coelho', 'branco');
    await flush();
    hub.host.start();
    await flush();
    const { removePlayer } = await import('../engine/engine');
    hub.host.state = removePlayer(hub.host.state!, 1, rules).state; // força o fim
    expect(hub.host.state.phase.kind).toBe('over');
    a.rematch(); // não é líder: nada
    await flush();
    expect(hub.host.started).toBe(true);
    host.rematch();
    await flush();
    expect(hub.host.started).toBe(false);
    expect(a.state).toBeNull();
    expect(a.seats.map((s) => s.name)).toEqual(['Yan', 'Ísis']);
    hub.host.start();
    await flush();
    expect(a.state?.phase.kind).toBe('roll');
  });
});

describe('coleção de jogos na sala', () => {
  it('o jogo e a dificuldade escolhidos por quem criou chegam a todos; sem escolha, é o tabuleiro', async () => {
    const hub = new HostHub({ room: { name: 'Sala', locked: false }, config: { ...config, game: 'baralho', difficulty: 'olho' }, rules, seed: 3, starters: ['p2', 'p3', 'p4'] });
    const host = new RoomClient(hub.localLink());
    host.hello('dev-host', { name: 'Yan', characterId: 'passarinho', colorId: 'vermelho' });
    const a = join(hub, 'c1', 'Ísis', 'coelho', 'branco');
    await flush();
    expect(a.config).toMatchObject({ game: 'baralho', difficulty: 'olho' });
    const plain = room();
    const b = join(plain.hub, 'c2', 'Ísis', 'coelho', 'branco');
    await flush();
    expect(b.config?.game ?? 'vila').toBe('vila');
  });

  it('aparelho com a versão antiga da rede não entra', async () => {
    const { hub } = room();
    const got: HostMsg[] = [];
    hub.attach('old', (m) => got.push(m));
    hub.receive('old', { t: 'hello', v: 1, deviceId: 'dev-old', name: 'Ana', characterId: 'sapo', colorId: 'verde' });
    expect(got).toContainEqual({ t: 'reject', reason: 'version' });
  });

  it('jogo que este app não conhece não começa', async () => {
    const hub = new HostHub({ room: { name: 'Sala', locked: false }, config: { ...config, game: 'jogo-de-outra-versao' as GameId }, rules, seed: 3, starters: ['p2', 'p3', 'p4'] });
    const host = new RoomClient(hub.localLink());
    host.hello('dev-host', { name: 'Yan', characterId: 'passarinho', colorId: 'vermelho' });
    join(hub, 'c1', 'Ísis', 'coelho', 'branco');
    await flush();
    expect(hub.host.start()).toBe(false);
    expect(hub.host.state).toBeNull();
  });
});

describe('Bicho Baralho em rede', () => {
  // Cada aparelho decide só pelo que vê (a própria mão e a mesa).
  const decide = (c: RoomClient): MiniMove | null => {
    const v = c.mini as BView | null;
    const me = v?.players.find((p) => p.id === v.me);
    if (!v || !me || me.out) return null;
    const mine = v.players[v.current]?.id === v.me;
    const ph = v.phase;
    if (ph.kind === 'play' && mine) {
      const card = me.hand.find((x) => canPlay(v, x));
      return card ? { type: 'play', card: card.id } : { type: 'draw' };
    }
    if (ph.kind === 'drawn' && mine) return { type: 'play', card: ph.card };
    if (ph.kind === 'bell' && mine) return { type: 'bell' };
    if (ph.kind === 'chooseColor' && ph.by === v.me) return { type: 'color', color: 'verde' };
    return null;
  };
  const cardRoom = () => {
    const hub = new HostHub({ room: { name: 'Cartas', locked: false }, config: { ...config, game: 'baralho', difficulty: 'contador', rounds: 1 }, rules, seed: 5, starters: ['p2', 'p3', 'p4'] });
    const host = new RoomClient(hub.localLink());
    host.hello('dev-host', { name: 'Yan', characterId: 'passarinho', colorId: 'vermelho' });
    const a = join(hub, 'c1', 'Ísis', 'coelho', 'branco');
    const b = join(hub, 'c2', 'Nunes', 'raposa', 'laranja');
    return { hub, host, a, b };
  };

  it('rodada completa entre anfitrião e dois clientes: cada um vê só a própria mão e todos terminam iguais', async () => {
    vi.useFakeTimers();
    try {
      const { hub, host, a, b } = cardRoom();
      await vi.advanceTimersByTimeAsync(20);
      expect(hub.host.start()).toBe(true);
      await vi.advanceTimersByTimeAsync(20);
      const clients = [host, a, b];
      for (const c of clients) {
        const v = c.mini as BView;
        expect(v.players.find((p) => p.id === v.me)!.hand).toHaveLength(7);
        expect(v.players.filter((p) => p.id !== v.me).every((p) => p.hand.length === 0 && p.count === 7)).toBe(true);
      }
      // Jogada que não combina: o anfitrião recusa.
      const refused: string[] = [];
      clients.forEach((c) => c.on('refused', (r) => refused.push(r)));
      const cur = clients.find((c) => (c.mini as BView).players[(c.mini as BView).current].id === c.myId)!;
      const bad = (cur.mini as BView).players.find((p) => p.id === cur.myId)!.hand.find((x) => !canPlay(cur.mini as BView, x));
      if (bad) {
        cur.move({ type: 'play', card: bad.id });
        await vi.advanceTimersByTimeAsync(20);
        expect(refused).toContain('rule');
      }
      for (let i = 0; i < 4000 && !hub.host.mini!.over(hub.host.miniState); i++) {
        let acted = false;
        for (const c of clients) {
          const m = decide(c);
          if (m) {
            c.move(m);
            acted = true;
            await vi.advanceTimersByTimeAsync(5);
          }
        }
        await vi.advanceTimersByTimeAsync(acted ? 5 : 400);
      }
      await vi.advanceTimersByTimeAsync(50);
      const winners = (hub.host.miniState as BState).phase;
      expect(winners.kind).toBe('over');
      for (const c of clients) expect((c.mini as BView).phase).toEqual(winners);
      const s = hub.host.miniState as BState;
      expect([...s.pile, ...s.discard, ...s.players.flatMap((p) => p.hand)]).toHaveLength(108);
    } finally {
      vi.useRealTimers();
    }
  });

  it('quem cai é jogado pelo computador e volta para a mesma mão', async () => {
    vi.useFakeTimers();
    try {
      const { hub, a } = cardRoom();
      await vi.advanceTimersByTimeAsync(20);
      hub.host.start();
      await vi.advanceTimersByTimeAsync(20);
      const before = (hub.host.miniState as BState).players[1].hand.length;
      hub.detach('c1'); // Ísis caiu
      await vi.advanceTimersByTimeAsync(20);
      expect((hub.host.miniState as BState).players[1].bot).toBe(true);
      // Ninguém mais joga: o computador joga por todos (o anfitrião e o Nunes também caem).
      hub.detach('c2');
      hub.detach('local');
      await vi.advanceTimersByTimeAsync(30_000);
      const s = hub.host.miniState as BState;
      expect(s.step).toBeGreaterThan(3); // a partida andou sem ninguém
      const back = new RoomClient(memLink(hub, 'c9'));
      back.hello('dev-c1', { name: 'Ísis', characterId: 'coelho', colorId: 'branco' });
      await vi.advanceTimersByTimeAsync(20);
      expect(back.myId).toBe('p2');
      const v = back.mini as BView;
      expect(v.players[1].hand).toHaveLength(v.players[1].count);
      expect((hub.host.miniState as BState).players[1].bot).toBe(false);
      expect(before).toBe(7);
      void a;
    } finally {
      vi.useRealTimers();
    }
  });

  it('sozinho contra o computador: bichinhos-robô ocupam as vagas e jogam sozinhos', async () => {
    vi.useFakeTimers();
    try {
      const hub = new HostHub({ room: { name: 'Sozinho', locked: false }, config: { ...config, game: 'baralho', difficulty: 'passos', rounds: 1 }, rules, seed: 9, starters: ['p2', 'p3', 'p4'] });
      const kid = new RoomClient(hub.localLink());
      kid.hello('dev-kid', { name: 'Ana', characterId: 'leao', colorId: 'amarelo' });
      await vi.advanceTimersByTimeAsync(5);
      hub.host.addBot({ name: '', characterId: 'porquinho', colorId: 'rosa' });
      hub.host.addBot({ name: '', characterId: 'sapo', colorId: 'verde' });
      await vi.advanceTimersByTimeAsync(5);
      expect(kid.seats.map((s) => !!s.bot)).toEqual([false, true, true]);
      expect(hub.host.start()).toBe(true);
      for (let i = 0; i < 3000 && !hub.host.mini!.over(hub.host.miniState); i++) {
        const m = decide(kid);
        if (m) kid.move(m);
        await vi.advanceTimersByTimeAsync(m ? 10 : 500);
      }
      expect(hub.host.mini!.over(hub.host.miniState)).toBe(true);
      expect((kid.mini as BView).phase.kind).toBe('over');
    } finally {
      vi.useRealTimers();
    }
  });
});

describe('Cozinha da Vila em rede', () => {
  // Cada aparelho cozinha na sua cozinha: ninguém espera a vez de ninguém.
  const kitchen = () => {
    const hub = new HostHub({ room: { name: 'Cozinha', locked: false }, config: { ...config, game: 'cozinha', difficulty: 'passos' }, rules, seed: 7, starters: ['p2', 'p3', 'p4'] });
    const host = new RoomClient(hub.localLink());
    host.hello('dev-host', { name: 'Yan', characterId: 'passarinho', colorId: 'vermelho' });
    const a = join(hub, 'c1', 'Ísis', 'coelho', 'branco');
    return { hub, host, a };
  };
  const mine = (c: RoomClient) => (c.mini as CView).players.find((p) => p.id === (c.mini as CView).me)!;
  /** Monta o pedido inteiro: pega o que é pronto e segura o dedo no que vai para a chapa. */
  const prepare = async (c: RoomClient) => {
    for (let i = 0; i < 8; i++) {
      const left = missing(mine(c));
      if (!left.length) return;
      const item = left[0];
      if (itemKind(item) === 'ready') c.move({ type: 'take', item });
      else {
        c.move({ type: 'cook', item });
        await vi.advanceTimersByTimeAsync(1500);
        c.move({ type: 'stop' });
      }
      await vi.advanceTimersByTimeAsync(20);
    }
  };

  it('os dois cozinham ao mesmo tempo: cada bandeja é a sua, e todo mundo vê as duas', async () => {
    vi.useFakeTimers();
    try {
      const { hub, host, a } = kitchen();
      await vi.advanceTimersByTimeAsync(20);
      expect(hub.host.start()).toBe(true);
      await vi.advanceTimersByTimeAsync(20);
      // Cada um tem o SEU freguês, com um pedido de 2 coisas.
      for (const c of [host, a]) expect(mine(c).client!.order).toHaveLength(2);
      const hostOrder = mine(host).client!.order;
      const aOrder = mine(a).client!.order;
      const pronto = (o: typeof hostOrder) => o.find((x) => itemKind(x) === 'ready');
      // Os dois tocam junto, sem vez: cada coisa cai na bandeja de quem pegou.
      if (pronto(hostOrder)) host.move({ type: 'take', item: pronto(hostOrder)! });
      if (pronto(aOrder)) a.move({ type: 'take', item: pronto(aOrder)! });
      await vi.advanceTimersByTimeAsync(20);
      const s = hub.host.miniState as CState;
      expect(s.players[0].tray).toEqual(pronto(hostOrder) ? [pronto(hostOrder)] : []);
      expect(s.players[1].tray).toEqual(pronto(aOrder) ? [pronto(aOrder)] : []);
      // E os dois aparelhos veem as duas cozinhas igualzinho.
      for (const c of [host, a]) expect((c.mini as CView).players.map((p) => p.tray)).toEqual([s.players[0].tray, s.players[1].tray]);
    } finally {
      vi.useRealTimers();
    }
  });

  it('tocar o sino sem o pedido pronto é recusado; com o pedido pronto, o placar sobe para todos', async () => {
    vi.useFakeTimers();
    try {
      const { hub, host, a } = kitchen();
      await vi.advanceTimersByTimeAsync(20);
      hub.host.start();
      await vi.advanceTimersByTimeAsync(20);
      const refused: string[] = [];
      host.on('refused', (r) => refused.push(r));
      host.move({ type: 'serve' });
      await vi.advanceTimersByTimeAsync(20);
      expect(refused).toContain('rule');
      expect(mine(host).served).toBe(0);
      await prepare(host);
      expect(missing(mine(host))).toHaveLength(0);
      host.move({ type: 'serve' });
      await vi.advanceTimersByTimeAsync(20);
      // Atendeu um e já chegou outro freguês, com a bandeja limpa.
      expect(mine(host).served).toBe(1);
      expect(mine(host).tray).toEqual([]);
      expect(mine(host).client!.order).toHaveLength(2);
      expect((a.mini as CView).players[0].served).toBe(1);
    } finally {
      vi.useRealTimers();
    }
  });

  it('no fim do tempo todo mundo vê o mesmo vencedor', async () => {
    vi.useFakeTimers();
    try {
      const { hub, host, a } = kitchen();
      await vi.advanceTimersByTimeAsync(20);
      hub.host.start();
      await vi.advanceTimersByTimeAsync(20);
      await prepare(host);
      host.move({ type: 'serve' });
      await vi.advanceTimersByTimeAsync(ROUND_MS.passos);
      const s = hub.host.miniState as CState;
      expect(s.phase).toEqual({ kind: 'over', winners: [s.players[0].id] });
      for (const c of [host, a]) expect((c.mini as CView).phase).toMatchObject({ kind: 'over', winners: [s.players[0].id] });
    } finally {
      vi.useRealTimers();
    }
  });

  it('quem cai vira robô e a cozinha dele continua atendendo', async () => {
    vi.useFakeTimers();
    try {
      const { hub, host } = kitchen();
      await vi.advanceTimersByTimeAsync(20);
      hub.host.start();
      await vi.advanceTimersByTimeAsync(20);
      hub.detach('c1'); // Ísis caiu
      await vi.advanceTimersByTimeAsync(20);
      expect((hub.host.miniState as CState).players[1].bot).toBe(true);
      await vi.advanceTimersByTimeAsync(40_000);
      const s = hub.host.miniState as CState;
      expect(s.players[1].served).toBeGreaterThan(0);
      // O anfitrião vê a cozinha da amiga andando sozinha.
      expect((host.mini as CView).players[1].served).toBe(s.players[1].served);
    } finally {
      vi.useRealTimers();
    }
  });
});
