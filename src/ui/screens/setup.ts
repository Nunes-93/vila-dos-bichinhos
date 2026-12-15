// Configuração da partida (jogar sozinho contra o computador): uma pergunta por tela.
// 1) Quem vai jogar (a criança + 1 a 3 bichinhos do computador); 2) Como o jogo acaba;
// 3) Quantas voltas / quanto tempo (só nesses modos); 4) Dupla joga de novo?; 5) Aluguel.
// Embaixo: Voltar (esquerda) e Próximo/Começar (direita). Para jogar com outras pessoas,
// cada uma no seu aparelho, é "Jogar em rede". Bichinhos podem repetir; cores não.

import { arrowLeft, arrowRight, clock, coin, crown, dieFace, flag, home, hourglass, lap, minus, noCoins, play, plus, robot, wifi } from '../../art/icons';
import { DIFFICULTIES, GAMES, gameInfo, levelArt, memoryBoardArt, memoryCards, type Difficulty, type GameId } from '../../games/catalog';
import { sfx } from '../../audio/sound';
import { DEFAULT_CONFIG, type Die, type GameConfig } from '../../engine/types';
import { MAX_RENT_EXTRA } from '../../net/protocol';
import type { Settings } from '../../storage/storage';
import { button, h, svg } from '../dom';
import { look } from '../look';
import { freeColor, freeSeat, openCharacterPicker } from './picker';
import { allowedColors } from '../../art/palette';

type Seat = { name: string; characterId: string; colorId: string; bot?: boolean };

export interface SetupResult {
  players: Seat[];
  config: GameConfig;
  solo: Settings['solo'];
  /** Jogo, nível e rodadas (os jogos novos usam; o tabuleiro ignora). */
  pick: GamePick;
}

export interface GamePick {
  game: GameId;
  difficulty: Difficulty;
  rounds: number;
}

const MAX_BOTS = 3;

type StepId = 'game' | 'players' | 'end' | 'amount' | 'doubles' | 'rent' | 'difficulty' | 'rounds' | 'room';

/** Dois dados pequenos lado a lado (ícone da pergunta da dupla). */
const TWO_DICE = (a: Die, b: Die) =>
  `<g transform="translate(2 22) scale(.47)">${dieFace(a, '#fff')}</g><g transform="translate(51 22) scale(.47)">${dieFace(b, '#fff')}</g>`;

/** Garante cor para todo mundo, sem repetir e combinando com o bicho. */
function withColors(list: { name: string; characterId: string; colorId?: string; bot?: boolean }[]): Seat[] {
  const taken = new Set<string>();
  return list.map((p) => {
    let characterId = p.characterId;
    let colorId = p.colorId && allowedColors(characterId).includes(p.colorId) && !taken.has(p.colorId) ? p.colorId : freeColor(characterId, taken);
    if (!colorId) ({ characterId, colorId } = freeSeat(taken));
    taken.add(colorId);
    return { name: p.name, characterId, colorId, bot: p.bot };
  });
}

/** Criar sala (jogo em rede): as mesmas perguntas das regras e, no fim, o nome e a senha da sala. */
export interface RoomSetup {
  defaultName: string;
  onCreate: (config: GameConfig, name: string, password: string, pick: GamePick) => void;
}

/**
 * Passo a passo da partida. Sozinho: `soloGame` diz qual jogo (o tabuleiro tem as regras dele;
 * os jogos novos perguntam o nível e, no Bicho Baralho, as rodadas). Criar sala: primeiro o jogo.
 */
export function setupScreen(settings: Settings, onStart: (r: SetupResult) => void, onBack: () => void, room?: RoomSetup, soloGame: GameId = 'vila'): HTMLElement {
  const solo = settings.solo;
  const savedBots = solo.bots?.length ? solo.bots : [{ characterId: solo.botId, colorId: solo.botColorId }];
  const seats = withColors([
    { name: solo.name, characterId: solo.characterId, colorId: solo.colorId },
    ...savedBots.slice(0, MAX_BOTS).map((b) => ({ name: '', characterId: b.characterId, colorId: b.colorId, bot: true })),
  ]);
  const kid = seats[0];
  const bots = () => seats.filter((s) => s.bot);
  // "Dupla joga de novo" sempre começa ligada; o aluguel começa no último escolhido (na primeira vez,
  // o padrão + 4), valendo para os dois modos (contra o computador e em rede).
  const config: GameConfig = { ...settings.config, rentExtra: settings.rentExtra ?? DEFAULT_CONFIG.rentExtra, doublesRollAgain: true };
  let step = 0;
  // A tela "quantas voltas / quanto tempo" só existe nesses modos.
  const rules: () => StepId[] = () => ['end', ...(config.endMode === 'broke' ? [] : (['amount'] as StepId[])), 'doubles', 'rent'];
  // Criar sala: primeiro qual jogo; as regras do tabuleiro só aparecem se for o tabuleiro.
  let game: GameId = room ? 'vila' : soloGame;
  // Nível e rodadas: começam no último escolhido.
  let difficulty: Difficulty = settings.difficulty ?? 'passos';
  let rounds = settings.rounds ?? 3;
  const extra = (): StepId[] => (game === 'vila' ? rules() : ['difficulty', ...(game === 'baralho' ? (['rounds'] as StepId[]) : [])]);
  const steps = (): StepId[] => (room ? ['game', ...extra(), 'room'] : ['players', ...extra()]);
  let roomName = room?.defaultName ?? '';
  let roomPass = '';
  const titleOf = (id: StepId): string =>
    id === 'game'
      ? 'Qual jogo?'
      : id === 'players'
      ? 'Quem vai jogar?'
      : id === 'end'
        ? 'Como o jogo acaba?'
        : id === 'amount'
          ? config.endMode === 'laps'
            ? 'Quantas voltas?'
            : 'Quanto tempo?'
          : id === 'doubles'
            ? 'Dados iguais: joga de novo?'
            : id === 'rent'
              ? 'Quanto custa o aluguel?'
              : id === 'difficulty'
                ? (game === 'memoria' ? 'Quantas cartas?' : 'Qual nível?')
                : id === 'rounds'
                  ? 'Quantas rodadas?'
                  : 'Nome da sala';
  const iconOf = (id: StepId): string =>
    id === 'game'
      ? gameInfo(game).art()
      : id === 'end' ? flag('#4CC163') : id === 'amount' ? (config.endMode === 'laps' ? lap : clock) : id === 'doubles' ? TWO_DICE(3, 3) : id === 'rent' ? coin : id === 'difficulty' ? (game === 'memoria' ? memoryBoardArt(difficulty) : levelArt(difficulty)) : id === 'rounds' ? crown : wifi;

  const root = h('div', { class: 'screen setup-screen' });
  const stepsBar = h('div', { class: 'wizard-steps' });
  const title = h('h2', { class: 'wizard-title' });
  const body = h('div', { class: 'wizard-body' });
  const backBtn = button('', () => go(step - 1), 'big-btn nav-btn back-btn', 'Voltar');
  const nextBtn = button('', () => go(step + 1), 'big-btn nav-btn next-btn', 'Próximo');
  root.append(h('div', { class: 'wizard-head' }, stepsBar, title), body, h('div', { class: 'wizard-nav' }, backBtn, nextBtn));

  function go(to: number) {
    sfx.tap();
    if (to < 0) return onBack();
    const pick: GamePick = { game, difficulty, rounds };
    if (to >= steps().length && room) return room.onCreate({ ...config }, roomName.trim() || room.defaultName, roomPass.trim(), pick);
    if (to >= steps().length) {
      const players = seats.map((s) => ({ ...s, name: s.bot ? '' : s.name.trim() }));
      const b = bots();
      const saved = {
        name: kid.name.trim(),
        characterId: kid.characterId,
        colorId: kid.colorId,
        botId: b[0].characterId,
        botColorId: b[0].colorId,
        bots: b.map((x) => ({ characterId: x.characterId, colorId: x.colorId })),
      };
      return onStart({ players, config: { ...config }, solo: saved, pick });
    }
    step = to;
    render();
  }

  function render() {
    const list = steps();
    const id = list[step];
    stepsBar.replaceChildren(
      ...list.map((s, i) => {
        const dot = h('div', { class: `step-dot${i === step ? ' current' : ''}${i < step ? ' done' : ''}` });
        dot.innerHTML = s === 'players' ? svg(look(kid).art, 'character') : svg(iconOf(s));
        return dot;
      }),
    );
    title.textContent = titleOf(id);
    backBtn.replaceChildren(navLabel(step === 0 ? home : arrowLeft, step === 0 ? (room ? 'Voltar' : 'Início') : 'Voltar', 'left'));
    const last = step === list.length - 1;
    nextBtn.replaceChildren(navLabel(last ? play : arrowRight, last ? (room ? 'Criar sala' : 'Começar') : 'Próximo', 'right'));
    nextBtn.classList.toggle('start', last);
    body.replaceChildren(
      id === 'game' ? gamePage() : id === 'players' ? playersPage() : id === 'end' ? endPage() : id === 'amount' ? amountPage() : id === 'doubles' ? doublesPage() : id === 'rent' ? rentPage() : id === 'difficulty' ? difficultyPage() : id === 'rounds' ? roundsPage() : roomPage(),
    );
  }

  /** Abre o seletor para um lugar; as cores dos outros lugares ficam travadas. */
  function pick(seat: Seat) {
    const taken = new Set(seats.filter((s) => s !== seat).map((s) => s.colorId));
    openCharacterPicker(root, {
      characterId: seat.characterId,
      colorId: seat.colorId,
      takenColors: taken,
      onPick: (characterId, colorId) => {
        seat.characterId = characterId;
        seat.colorId = colorId;
        render();
      },
    });
  }

  function slot(seat: Seat, label: HTMLElement, extra: HTMLElement | null = null, cls = ''): HTMLElement {
    const lk = look(seat);
    const el = h(
      'div',
      { class: `slot ${cls}` },
      h('div', { class: 'slot-flag', html: svg(flag(lk.color)) }),
      button(svg(lk.art, 'character'), () => pick(seat), 'slot-avatar', `Trocar ${lk.name}`),
      label,
      extra,
    );
    el.style.setProperty('--pc', lk.color);
    return el;
  }

  // ---------- página 1: a criança contra 1 a 3 bichinhos do computador ----------
  function playersPage(): HTMLElement {
    const name = h('input', { class: 'slot-name', type: 'text', maxlength: 12, placeholder: 'Nome (opcional)', value: kid.name, 'aria-label': 'Nome da criança' }) as HTMLInputElement;
    name.addEventListener('input', () => (kid.name = name.value));
    const row = h('div', { class: 'slots' }, slot(kid, name, null, 'kid-slot'), h('div', { class: 'versus' }, 'x'));
    for (const b of bots()) {
      const label = h('div', { class: 'bot-label' }, h('div', { class: 'bot-label-icon', html: svg(robot) }), 'Computador');
      const remove =
        bots().length > 1
          ? button(svg(minus), () => {
              sfx.tap();
              seats.splice(seats.indexOf(b), 1);
              render();
            }, 'icon-btn remove-btn', 'Tirar um computador')
          : null;
      row.append(slot(b, label, remove, 'bot-slot'));
    }
    if (bots().length < MAX_BOTS) {
      row.append(
        button(svg(plus), () => {
          sfx.tap();
          const taken = new Set(seats.map((s) => s.colorId));
          seats.push({ name: '', ...freeSeat(taken, new Set(seats.map((s) => s.characterId))), bot: true });
          render();
        }, 'add-slot', 'Mais um computador'),
      );
    }
    return h(
      'div',
      { class: 'page' },
      row,
      h('div', { class: 'hint' }, 'Você contra 1 a 3 bichinhos do computador. Para jogar com outras pessoas, use "Jogar em rede".'),
    );
  }

  // ---------- qual jogo (só ao criar sala) ----------
  function gamePage(): HTMLElement {
    return h(
      'div',
      { class: 'page one-question' },
      h(
        'div',
        { class: 'game-cards pick' },
        ...GAMES.map((g) => {
          const card = button(
            h('div', { class: 'game-card-inner' }, h('div', { class: 'game-card-art', html: svg(g.art()) }), h('div', { class: 'game-card-name' }, g.name)),
            () => {
              sfx.tap();
              if (!g.ready) return;
              game = g.id;
              render();
            },
            `game-card${g.ready ? '' : ' soon'}${game === g.id ? ' on' : ''}`,
            g.ready ? g.name : `${g.name} (em breve)`,
          );
          card.style.setProperty('--gc', g.color);
          if (!g.ready) card.append(h('div', { class: 'soon-badge', html: svg(hourglass) }, h('span', {}, 'em breve')));
          return card;
        }),
      ),
    );
  }

  // ---------- como o jogo acaba ----------
  function endPage(): HTMLElement {
    return h(
      'div',
      { class: 'page one-question' },
      h(
        'div',
        { class: 'choices three' },
        choice(lap, 'Por voltas', 'Quem completa as voltas chega e espera. Acaba quando todos chegam.', config.endMode === 'laps', () => (config.endMode = 'laps')),
        choice(noCoins, 'Sem moedinhas', 'Quem não consegue pagar sai. Vence quem sobrar.', config.endMode === 'broke', () => (config.endMode = 'broke'), 'main'),
        choice(clock, 'Por tempo', 'Joga até o tempo acabar.', config.endMode === 'time', () => (config.endMode = 'time')),
      ),
    );
  }

  // ---------- quantas voltas / quanto tempo ----------
  function amountPage(): HTMLElement {
    const laps = config.endMode === 'laps';
    return h(
      'div',
      { class: 'page one-question' },
      h('div', { class: 'question-icon', html: svg(laps ? lap : clock) }),
      laps
        ? stepper(`${config.laps} ${config.laps === 1 ? 'volta' : 'voltas'}`, () => (config.laps = Math.max(1, config.laps - 1)), () => (config.laps = Math.min(12, config.laps + 1)))
        : stepper(`${config.minutes} min`, () => (config.minutes = Math.max(5, config.minutes - 5)), () => (config.minutes = Math.min(30, config.minutes + 5))),
    );
  }

  // ---------- dupla ----------
  function doublesPage(): HTMLElement {
    return h(
      'div',
      { class: 'page one-question' },
      h(
        'div',
        { class: 'choices two' },
        choice(TWO_DICE(3, 3), 'Sim', 'Tirou dois iguais? Joga outra vez.', config.doublesRollAgain, () => (config.doublesRollAgain = true), 'main'),
        choice(TWO_DICE(3, 5), 'Não', 'Cada um joga uma vez por rodada.', !config.doublesRollAgain, () => (config.doublesRollAgain = false)),
      ),
    );
  }

  // ---------- aluguel ----------
  function rentPage(): HTMLElement {
    return h(
      'div',
      { class: 'page one-question' },
      h('div', { class: 'question-icon', html: svg(coin) }),
      stepper(`preço + ${config.rentExtra}`, () => (config.rentExtra = Math.max(0, config.rentExtra - 1)), () => (config.rentExtra = Math.min(MAX_RENT_EXTRA, config.rentExtra + 1))),
      h('div', { class: 'hint big-hint' }, `Ex.: um lugar de 3 cobra ${3 + config.rentExtra} de aluguel.`),
    );
  }

  // ---------- nível (jogos novos) ----------
  function difficultyPage(): HTMLElement {
    const desc: Record<Difficulty, string> = { passos: 'De 1 a 5, com o número.', contador: 'De 1 a 9, com o número.', olho: 'De 1 a 9, sem o número: só contando.' };
    // Na Memória não tem número: o que muda é o tamanho do tabuleiro (mais cartas, mais difícil).
    const cardsDesc: Record<Difficulty, string> = { passos: 'Tabuleiro pequeno, para começar.', contador: 'Um pouco maior.', olho: 'Tabuleiro cheio, bem difícil.' };
    const memory = game === 'memoria';
    return h(
      'div',
      { class: 'page one-question' },
      h(
        'div',
        { class: 'choices three' },
        ...DIFFICULTIES.map((d) =>
          memory
            ? choice(memoryBoardArt(d.id), `${memoryCards(d.id)} cartas`, cardsDesc[d.id], difficulty === d.id, () => (difficulty = d.id), d.id === 'passos' ? 'main' : '')
            : choice(levelArt(d.id), d.name, desc[d.id], difficulty === d.id, () => (difficulty = d.id), d.id === 'passos' ? 'main' : ''),
        ),
      ),
    );
  }

  // ---------- rodadas (Bicho Baralho) ----------
  function roundsPage(): HTMLElement {
    const crowns = (n: number) => Array.from({ length: n }, (_, i) => `<g transform="translate(${50 - (n * 18) / 2 + i * 18 - 12} 30) scale(.4)">${crown}</g>`).join('');
    return h(
      'div',
      { class: 'page one-question' },
      h(
        'div',
        { class: 'choices three' },
        ...[1, 3, 5].map((n) => choice(crowns(n), String(n), n === 1 ? 'Uma rodada só.' : `Vence quem ganhar mais das ${n}.`, rounds === n, () => (rounds = n), n === 3 ? 'main' : '')),
      ),
    );
  }

  // ---------- nome e senha da sala (só ao criar sala) ----------
  function roomPage(): HTMLElement {
    const name = h('input', { class: 'slot-name', type: 'text', maxlength: 20, value: roomName, enterkeyhint: 'done', 'aria-label': 'Nome da sala' }) as HTMLInputElement;
    const pass = h('input', { class: 'slot-name pass', type: 'text', inputmode: 'numeric', maxlength: 8, value: roomPass, placeholder: 'Senha (opcional)', enterkeyhint: 'done', 'aria-label': 'Senha da sala' }) as HTMLInputElement;
    name.addEventListener('input', () => (roomName = name.value));
    pass.addEventListener('input', () => (roomPass = pass.value));
    for (const el of [name, pass]) el.addEventListener('keydown', (e) => e.key === 'Enter' && el.blur());
    return h(
      'div',
      { class: 'page one-question room-form' },
      h('div', { class: 'field-label' }, 'Nome da sala'),
      name,
      h('div', { class: 'field-label' }, 'Senha (opcional, só números)'),
      pass,
      h('div', { class: 'hint big-hint' }, 'Sem senha, qualquer um no mesmo Wi-Fi pode entrar.'),
    );
  }

  // ---------- peças ----------
  function choice(icon: string, label: string, desc: string, on: boolean, set: () => void, cls = ''): HTMLElement {
    return button(
      h('div', { class: 'choice-inner' }, h('div', { class: 'choice-icon', html: svg(icon) }), h('div', { class: 'choice-label' }, label), h('div', { class: 'choice-desc' }, desc)),
      () => {
        sfx.tap();
        set();
        render();
      },
      `choice ${cls}${on ? ' on' : ''}`,
      label,
    );
  }

  function stepper(value: string, onMinus: () => void, onPlus: () => void): HTMLElement {
    const btn = (icon: string, fn: () => void, label: string) =>
      button(svg(icon), () => {
        sfx.tap();
        fn();
        render();
      }, 'icon-btn step-btn', label);
    return h('div', { class: 'stepper' }, btn(minus, onMinus, 'Menos'), h('div', { class: 'step-value' }, value), btn(plus, onPlus, 'Mais'));
  }

  render();
  return root;
}

function navLabel(icon: string, text: string, side: 'left' | 'right'): HTMLElement {
  const i = h('div', { class: 'nav-icon', html: svg(icon) });
  return h('div', { class: 'btn-stack' }, ...(side === 'left' ? [i, h('span', {}, text)] : [h('span', {}, text), i]));
}
