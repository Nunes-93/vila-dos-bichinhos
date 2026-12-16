// Sala de espera da partida em rede: quem está na sala, cada um escolhe nome, bichinho e cor
// (sem repetir cor — quem confere é o anfitrião). O anfitrião escolhe como o jogo acaba e começa.

import { characterById } from '../../data/characters';
import { check, clock, coin, cross, crown, dieFace, flag, home, lap, lock, noCoins, play, wifi } from '../../art/icons';
import { sfx } from '../../audio/sound';
import type { RoomClient } from '../../net/client';
import type { HostHub } from '../../net/host';
import { DEFAULT_CONFIG } from '../../engine/types';
import { gameInfo, levelIcon, levelName } from '../../games/catalog';
import type { Profile } from '../../net/protocol';
import { button, contornado, h, svg } from '../dom';
import { look } from '../look';
import { openCharacterPicker } from './picker';
import { openRuleEdit, type RuleId } from './rule-edit';

export interface LobbyOptions {
  client: RoomClient;
  hub?: HostHub;
  /** Endereço para quem entra pelo PC (só no anfitrião). */
  address?: string;
  /** Senha da sala (só no anfitrião), para ir junto no convite. */
  password?: string;
  onLeave: () => void;
  /** Aparelho do anfitrião que saiu da sala: entrar de novo como jogador. */
  onRejoin?: () => void;
  /** Só o anfitrião: fecha a sala para todos. */
  onCloseRoom?: () => void;
  /** Nome confirmado: fica salvo para a próxima vez. */
  onName?: (name: string) => void;
}

export function lobbyScreen(o: LobbyOptions): { el: HTMLElement; destroy: () => void } {
  const { client, hub } = o;
  const root = h('div', { class: 'screen setup-screen lobby-screen' });
  const seatsEl = h('div', { class: 'slots lobby-seats' });
  const configEl = h('div', { class: 'lobby-rules' });
  const footer = h('div', { class: 'wizard-nav' });
  const title = h('h2', {});
  let seatsDirty = false;

  // O nome só vale quando a pessoa termina (OK do teclado ou toque fora do campo). Enquanto
  // digita, nada na tela mexe no campo — senão o Android fecha o teclado no meio do nome.
  const myName = h('input', { class: 'slot-name', type: 'text', maxlength: 12, placeholder: 'Seu nome', enterkeyhint: 'done', 'aria-label': 'Seu nome' }) as HTMLInputElement;
  myName.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') myName.blur();
  });
  myName.addEventListener('change', () => {
    const name = myName.value.trim();
    if (name !== (me()?.name ?? '')) pickMine({ name });
    o.onName?.(name);
  });
  myName.addEventListener('blur', () => {
    if (seatsDirty) render();
  });
  const me = () => client.seats.find((s) => s.id === client.myId);
  const pickMine = (p: Partial<Profile>) => {
    const cur = me();
    if (!cur) return;
    client.pick({ name: cur.name, characterId: cur.characterId, colorId: cur.colorId, ...p });
  };

  function render() {
    const room = client.room;
    title.replaceChildren(room?.locked ? h('span', { class: 'net-icon inline', html: svg(lock) }) : '', room?.name ?? 'Sala');
    renderSeats();
    renderConfig();
  }

  function renderSeats() {
    // Digitando o nome: deixa para atualizar os lugares quando terminar.
    if (document.activeElement === myName) {
      seatsDirty = true;
      return;
    }
    seatsDirty = false;
    seatsEl.replaceChildren(
      ...client.seats.map((s) => {
        const lk = look(s);
        const mine = s.id === client.myId;
        // O campo do meu nome é sempre o mesmo elemento: atualizar a sala não tira o cursor dele.
        if (mine && document.activeElement !== myName) myName.value = s.name;
        const nameEl = mine ? myName : h('div', { class: 'seat-name' }, s.name || characterById(s.characterId).name);
        const avatar = mine
          ? button(svg(lk.art, 'character'), () =>
              openCharacterPicker(root, {
                characterId: s.characterId,
                colorId: s.colorId,
                takenColors: new Set(client.seats.filter((x) => x.id !== s.id).map((x) => x.colorId)),
                onPick: (characterId, colorId) => pickMine({ characterId, colorId }),
              }), 'slot-avatar', 'Trocar bichinho e cor')
          : h('div', { class: 'slot-avatar', html: svg(lk.art, 'character') });
        const seat = h(
          'div',
          { class: `slot${mine ? ' mine' : ''}${s.connected ? '' : ' offline'}` },
          s.isHost ? h('div', { class: 'seat-host', html: svg(crown) }) : null,
          avatar,
          nameEl,
          mine ? h('div', { class: 'seat-you' }, 'você') : null,
        );
        seat.style.setProperty('--pc', lk.color);
        return seat;
      }),
      ...Array.from({ length: Math.max(0, 4 - client.seats.length) }, () => h('div', { class: 'slot empty-seat', html: svg(wifi) })),
    );
  }

  function renderConfig() {

    // Regras da partida: quem criou a sala escolheu antes, passo a passo. Aqui só um resumo.
    const cfg = client.config;
    const leader = client.isLeader;
    configEl.replaceChildren();
    if (cfg) {
      // Quem manda na sala toca no botão da regra e muda ali mesmo; para os outros é só um aviso.
      const item = (icon: string, text: string, rule: RuleId) => {
        const inner = h('div', { class: 'rule-chip-inner' }, h('div', { class: 'rule-chip-icon', html: svg(icon) }), h('span', {}, text));
        if (!leader || !client.config) return h('div', { class: 'rule-chip' }, inner);
        return button(inner, () => {
          sfx.tap();
          openRuleEdit(root, rule, client.config!, (c) => client.setConfig(c));
        }, 'rule-chip editable', `${text}. Tocar para mudar.`);
      };
      const twoDice = `<g transform="translate(2 22) scale(.47)">${dieFace(3, '#fff')}</g><g transform="translate(51 22) scale(.47)">${dieFace(3, '#fff')}</g>`;
      const g = gameInfo(cfg.game);
      configEl.append(item(g.art(), g.name, 'game'));
      if (g.id !== 'vila') {
        const d = cfg.difficulty ?? 'passos';
        // O nível tem cara diferente em cada jogo (cartas, tamanho do pedido, números).
        configEl.append(item(levelIcon(g.id, d), levelName(g.id, d), 'difficulty'));
        // Dominó e Bicho Baralho jogam até alguém juntar as vitórias combinadas.
        if (g.id === 'baralho' || g.id === 'domino') configEl.append(item(crown, `${cfg.wins ?? 1} ${(cfg.wins ?? 1) === 1 ? 'vitória' : 'vitórias'}`, 'wins'));
      }
      if (g.id === 'vila') configEl.append(
        cfg.endMode === 'laps'
          ? item(lap, 'Por voltas', 'end')
          : cfg.endMode === 'time'
            ? item(clock, 'Por tempo', 'end')
            : item(noCoins, 'Sem moedinhas', 'end'),
        ...(cfg.endMode === 'laps'
          ? [item(flag('#4CC163'), `${cfg.laps} ${cfg.laps === 1 ? 'volta' : 'voltas'}`, 'amount')]
          : cfg.endMode === 'time'
            ? [item(flag('#4CC163'), `${cfg.minutes} min`, 'amount')]
            : []),
        item(twoDice, cfg.doublesRollAgain ? 'Dupla joga de novo' : 'Dupla: normal', 'doubles'),
        item(coin, `Aluguel: preço + ${cfg.rentExtra ?? DEFAULT_CONFIG.rentExtra}`, 'rent'),
      );
    }

    const enough = client.seats.filter((x) => x.connected).length >= 2;
    const playing = client.playing;
    // Quem cuida da sala não "sai" dela: sair daqui fecha a sala para todo mundo, então o
    // botão diz isso. Quem só entrou tem o "Sair" de sempre.
    footer.replaceChildren(
      o.onCloseRoom
        ? button(h('div', { class: 'btn-stack' }, h('div', { class: 'nav-icon', html: svg(home) }), h('span', {}, 'Fechar a sala')), () => {
            sfx.tap();
            o.onCloseRoom!();
          }, 'big-btn nav-btn back-btn', 'Fechar a sala')
        : playing
          ? button(h('div', { class: 'btn-stack' }, h('div', { class: 'nav-icon', html: svg(home) }), h('span', {}, 'Sair')), () => {
              sfx.tap();
              o.onLeave();
            }, 'big-btn nav-btn back-btn', 'Sair da sala')
          : h('div', {}),
      h('div', {}),
      !playing && o.onRejoin
        ? button(h('div', { class: 'btn-stack' }, h('span', {}, 'Entrar de novo'), h('div', { class: 'nav-icon', html: svg(play) })), () => {
            sfx.tap();
            o.onRejoin!();
          }, 'big-btn nav-btn next-btn', 'Entrar de novo')
        : leader
          ? button(h('div', { class: 'btn-stack' }, h('span', {}, 'Começar'), h('div', { class: 'nav-icon', html: svg(play) })), () => {
              sfx.tap();
              client.startGame();
            }, `big-btn nav-btn next-btn${enough ? ' start' : ' disabled'}`, 'Começar a partida')
          : h('div', { class: 'lobby-waiting' }, 'Esperando o primeiro da lista começar…'),
    );
    hostNote.classList.toggle('hidden', playing || !hub);
  }

  // ---------- começar: todos confirmam, depois 3, 2, 1 ----------

  const nameOf = (id: string) => {
    const s = client.seats.find((x) => x.id === id);
    return s ? s.name || characterById(s.characterId).name : 'Alguém';
  };
  const avatarOf = (id: string) => {
    const s = client.seats.find((x) => x.id === id);
    return h('div', { class: 'wait-avatar', html: s ? svg(look(s).art, 'character') : '' });
  };
  let ask: HTMLElement | null = null;
  let counting = false;
  const timers: number[] = [];
  const later = (fn: () => void, ms: number) => timers.push(window.setTimeout(fn, ms));
  const closeAsk = () => {
    ask?.remove();
    ask = null;
  };

  /** Pedido de começar: quem ainda não respondeu vê "pode começar?"; os outros, quem falta. */
  function showAsk(by: string, waiting: string[]): void {
    if (counting) return;
    closeAsk();
    const decided = by === client.myId || !waiting.includes(client.myId ?? '');
    const no = button(svg(cross), () => {
      sfx.tap();
      client.ready(false);
    }, 'icon-btn no-btn', 'Agora não');
    const modal = decided
      ? h(
          'div',
          { class: 'modal ask-modal' },
          h('div', { class: 'gate-text big' }, waiting.length ? 'Esperando os amigos…' : 'Vamos começar!'),
          h('div', { class: 'wait-row' }, ...waiting.map((id) => h('div', { class: 'wait-who' }, avatarOf(id), h('div', { class: 'wait-name' }, nameOf(id)), h('div', { class: 'watch-dots' }, h('i', {}), h('i', {}), h('i', {}))))),
          h('div', { class: 'choice-row' }, no),
          h('div', { class: 'caption' }, 'Dá para cancelar enquanto todos não confirmam.'),
        )
      : h(
          'div',
          { class: 'modal ask-modal' },
          h('div', { class: 'gate-text big' }, `${nameOf(by)} quer começar a partida!`),
          h('div', { class: 'wait-row' }, h('div', { class: 'wait-who' }, avatarOf(by))),
          h(
            'div',
            { class: 'choice-row' },
            no,
            button(svg(check), () => {
              sfx.tap();
              client.ready(true);
            }, 'icon-btn ok-btn', 'Vamos!'),
          ),
          h('div', { class: 'caption' }, 'Ainda escolhendo o bichinho? Toque no X: ninguém começa.'),
        );
    ask = h('div', { class: 'overlay ask-overlay' }, modal);
    root.append(ask);
    sfx.bell();
  }

  /** Avisinho que aparece e some sozinho ("fulano cancelou"). */
  function toast(text: string): void {
    const el = h('div', { class: 'overlay toast' }, h('div', { class: 'modal toast-modal' }, text));
    root.append(el);
    later(() => {
      el.classList.add('out');
      later(() => el.remove(), 400);
    }, 2600);
  }

  /** 3, 2, 1 com os bichinhos de todo mundo dançando. */
  function showCountdown(ms: number): void {
    closeAsk();
    counting = true;
    const dancers = client.seats.filter((s) => s.connected).map((s, i) => {
      const el = h('div', { class: 'dancer', html: svg(look(s).art, 'character') });
      el.style.animationDelay = `${i * 0.12}s`;
      return el;
    });
    const num = contornado(h('div', { class: 'count-num' }), '3');
    const ov = h(
      'div',
      { class: 'overlay count-overlay' },
      h(
        'div',
        { class: 'modal count-modal' },
        h('div', { class: 'gate-text big' }, 'A partida vai começar!'),
        h('div', { class: 'dance-row' }, ...dancers),
        num,
        h('div', { class: 'caption' }, 'Aguarde…'),
      ),
    );
    root.append(ov);
    sfx.dance();
    const steps = ['2', '1', 'Vamos lá!'];
    const show = (text: string) => {
      contornado(num, text);
      num.classList.remove('pop');
      void num.offsetWidth;
      num.classList.add('pop');
      sfx.pop();
    };
    const gap = Math.max(600, Math.floor(ms / 4));
    steps.forEach((text, i) => later(() => show(text), gap * (i + 1)));
  }

  const hostNote = h('div', { class: 'watch-note hidden' }, 'Você saiu da sala, mas este aparelho continua cuidando dela. Não feche o app.');
  const offs = [
    client.on('lobby', render),
    client.on('welcome', render),
    client.on('ready', ({ by, waiting }) => showAsk(by, waiting)),
    client.on('readyOff', ({ by }) => {
      closeAsk();
      counting = false;
      toast(by ? `${nameOf(by)} cancelou. Agora não.` : 'A partida não vai começar agora.');
    }),
    client.on('countdown', ({ ms }) => showCountdown(ms)),
  ];
  render();
  root.append(h('div', { class: 'wizard-head' }, title, h('div', { class: 'hint' }, 'Cada um escolhe o bichinho e a cor no próprio aparelho. Cores não se repetem.')), hostNote, seatsEl, configEl, footer);
  return {
    el: root,
    destroy: () => {
      for (const off of offs) off();
      for (const t of timers) clearTimeout(t);
    },
  };
}
