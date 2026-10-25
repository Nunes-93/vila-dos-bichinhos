// "Jogar em rede": criar uma sala (regras, nome e senha opcional, passo a passo) ou entrar numa
// sala do mesmo Wi-Fi. No app (tablet/celular) as salas aparecem sozinhas.

import { home, lock, play, plus, wifi } from '../../art/icons';
import { sfx } from '../../audio/sound';
import type { FoundRoom, Lan } from '../../net/lan';
import type { RoomPeek } from '../../net/protocol';
import type { Difficulty, GameId } from '../../games/ids';
import { speak } from '../../audio/speech';
import { look } from '../look';
import { button, h, svg } from '../dom';

export interface NetworkChoice {
  create?: { name: string; password: string; game?: GameId; difficulty?: Difficulty; rounds?: number };
  join?: { host: string; port: number; name: string; locked: boolean; password: string };
}

export function networkScreen(lan: Lan, deviceId: string, onChoose: (c: NetworkChoice) => void, onCreate: () => void, onBack: () => void): HTMLElement {
  const list = h('div', { class: 'room-list' });
  const root = h('div', { class: 'screen setup-screen network-screen' });
  let stopDiscovery = () => {};

  const leave = (fn: () => void) => {
    stopDiscovery();
    fn();
  };

  // ---- criar sala: as regras e o nome vêm depois, passo a passo
  const create = lan.canHost
    ? h(
        'div',
        { class: 'net-card create-card' },
        h('div', { class: 'net-card-title' }, h('div', { class: 'net-icon', html: svg(plus) }), 'Criar uma sala'),
        h('div', { class: 'adult-hint' }, 'Você escolhe as regras e o nome da sala. Quem estiver no mesmo Wi-Fi entra.'),
        button(h('div', { class: 'btn-stack' }, h('div', { html: svg(play) }), h('span', {}, 'Criar sala')), () => {
          sfx.tap();
          leave(onCreate);
        }, 'big-btn small create-btn', 'Criar sala'),
      )
    : h(
        'div',
        { class: 'net-card' },
        h('div', { class: 'net-card-title' }, h('div', { class: 'net-icon', html: svg(plus) }), 'Criar uma sala'),
        h('div', { class: 'adult-hint' }, 'Jogar em rede funciona no app (tablet ou celular), com todos no mesmo Wi-Fi.'),
      );

  // ---- salas encontradas, com prévia (quem está, quantos, se já começou)
  const peeks = new Map<string, RoomPeek | null>();
  let current: FoundRoom[] = [];
  const preview = (r: FoundRoom) => {
    const info = peeks.get(r.id);
    if (!info) return { full: false, started: false, el: h('div', { class: 'room-count' }, '…') };
    // Este aparelho já é jogador dessa partida (caiu): pode voltar mesmo começada/cheia.
    if (info.rejoin) {
      return { full: false, started: false, el: h('div', { class: 'room-preview' }, h('div', { class: 'room-badge back' }, 'Voltar para a partida')) };
    }
    const full = info.players.length >= info.max;
    const avatars = h('div', { class: 'room-avatars' }, ...info.players.map((p) => h('div', { class: 'room-avatar', html: svg(look(p).art, 'character') })));
    const status = info.started
      ? h('div', { class: 'room-badge started' }, 'Já começou')
      : full
        ? h('div', { class: 'room-badge full' }, 'Cheia')
        : h('div', { class: 'room-count' }, `${info.players.length}/${info.max}`);
    return { full, started: info.started, el: h('div', { class: 'room-preview' }, avatars, status) };
  };
  const renderRooms = (rooms: FoundRoom[]) => {
    current = rooms;
    list.replaceChildren(
      ...(rooms.length
        ? rooms.map((r) => {
            const pv = preview(r);
            const blocked = pv.full || pv.started;
            return button(
              h('div', { class: 'room-inner' }, h('div', { class: 'net-icon', html: svg(wifi) }), h('span', { class: 'room-name' }, r.name), r.locked ? h('div', { class: 'net-icon small', html: svg(lock) }) : null, pv.el),
              () => {
                sfx.tap();
                if (blocked) {
                  void speak(pv.started ? 'Essa partida já começou. Escolha outra sala.' : 'Essa sala está cheia. Já tem quatro jogadores.', { interrupt: true });
                  return;
                }
                askPassword(r.locked, (password) => leave(() => onChoose({ join: { host: r.host, port: r.port, name: r.name, locked: r.locked, password } })));
              },
              `room-btn${blocked ? ' blocked' : ''}`,
              r.name,
            );
          })
        : [h('div', { class: `adult-hint${lan.canDiscover ? ' searching' : ''}` }, lan.canDiscover ? 'Procurando salas no Wi-Fi…' : 'No computador não dá para jogar em rede. Use o app no tablet ou no celular.')]),
    );
  };
  const refreshPeeks = async () => {
    await Promise.all(
      current.map(async (r) => {
        peeks.set(r.id, await lan.peek(r.host, r.port, deviceId));
      }),
    );
    if (root.isConnected) renderRooms(current);
  };
  renderRooms([]);
  let peekTimer = 0;
  if (lan.canDiscover) {
    // A tela pode sair por qualquer caminho (inclusive o voltar do Android): quando ela não está
    // mais na tela, para de procurar salas e de espiar. Minimizado, a busca também pausa (e volta
    // sozinha ao abrir o app de novo) — economia de bateria e de Wi-Fi.
    let stop: (() => void) | null = null;
    const pause = () => {
      stop?.();
      stop = null;
      clearInterval(peekTimer);
    };
    const resume = () => {
      if (stop) return;
      stop = lan.discover((rooms) => {
        if (!root.isConnected) return stopDiscovery();
        renderRooms(rooms);
        void refreshPeeks();
      });
      peekTimer = window.setInterval(() => {
        if (!root.isConnected) return stopDiscovery();
        void refreshPeeks();
      }, 3000);
    };
    const onVisibility = () => {
      if (!root.isConnected) return stopDiscovery();
      if (document.hidden) pause();
      else resume();
    };
    document.addEventListener('visibilitychange', onVisibility);
    stopDiscovery = () => {
      pause();
      document.removeEventListener('visibilitychange', onVisibility);
    };
    resume();
  }

  function askPassword(locked: boolean, go: (password: string) => void, optional = false) {
    if (!locked) return go('');
    const input = h('input', { class: 'slot-name', type: 'text', inputmode: 'numeric', maxlength: 8, placeholder: optional ? 'Senha (se tiver)' : 'Senha', 'aria-label': 'Senha' }) as HTMLInputElement;
    const ov = h(
      'div',
      { class: 'overlay' },
      h(
        'div',
        { class: 'modal' },
        h('div', { class: 'gate-text big' }, 'Senha da sala'),
        input,
        h('div', { class: 'choice-row' }, button('Voltar', () => ov.remove(), 'small-btn ghost', 'Voltar'), button('Entrar', () => {
          ov.remove();
          go(input.value.trim());
        }, 'small-btn', 'Entrar')),
      ),
    );
    root.append(ov);
    setTimeout(() => input.focus(), 50);
  }

  root.append(
    h('div', { class: 'adult-head' }, button(svg(home), () => leave(onBack), 'icon-btn home-btn', 'Voltar ao início'), h('h2', {}, 'Jogar em rede')),
    h('div', { class: 'net-body' }, create, h('div', { class: 'net-card rooms' }, h('div', { class: 'net-card-title' }, h('div', { class: 'net-icon', html: svg(wifi) }), 'Salas no Wi-Fi'), list)),
  );
  return root;
}
