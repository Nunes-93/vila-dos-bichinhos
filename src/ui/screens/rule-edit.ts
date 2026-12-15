// Sala de espera: quem manda na sala toca num botão de regra e muda a escolha ali mesmo.
// É a mesma pergunta do passo a passo de criar a sala, só que numa janelinha. Cada toque já
// vale para todos (o anfitrião manda a regra nova para todos os aparelhos).

import { check, clock, coin, crown, dieFace, hourglass, lap, noCoins } from '../../art/icons';
import { DIFFICULTIES, GAMES, levelArt, memoryBoardArt, memoryCards, type Difficulty } from '../../games/catalog';
import { MAX_RENT_EXTRA, type LobbyConfig } from '../../net/protocol';
import type { Die } from '../../engine/types';
import { sfx } from '../../audio/sound';
import { button, h, svg } from '../dom';
import { carousel } from './carousel';
import { optionCard, stepperRow } from './options';

/** Cada botão de regra da sala de espera. */
export type RuleId = 'game' | 'difficulty' | 'rounds' | 'end' | 'amount' | 'doubles' | 'rent';

const TWO_DICE = (a: Die, b: Die) =>
  `<g transform="translate(2 22) scale(.47)">${dieFace(a, '#fff')}</g><g transform="translate(51 22) scale(.47)">${dieFace(b, '#fff')}</g>`;

const TITLE: Record<RuleId, string> = {
  game: 'Qual jogo?',
  difficulty: 'Qual nível?',
  rounds: 'Quantas rodadas?',
  end: 'Como o jogo acaba?',
  amount: 'Quantas voltas?',
  doubles: 'Dados iguais: joga de novo?',
  rent: 'Quanto custa o aluguel?',
};

/**
 * Abre a janelinha da regra `rule`. `onChange` recebe a regra nova a cada toque (a janela
 * continua aberta, mostrando a escolha; o botão de check fecha). A janela guarda a escolha
 * do jeito que ela foi tocada: não espera a resposta do anfitrião para desenhar de novo.
 */
export function openRuleEdit(host: HTMLElement, rule: RuleId, start: LobbyConfig, onChange: (c: LobbyConfig) => void): void {
  let cfg: LobbyConfig = { ...start };
  const body = h('div', { class: 'rule-body' });
  const title = h('h2', {});
  const ov = h(
    'div',
    { class: 'overlay rule-overlay' },
    h('div', { class: 'modal rule-modal' }, title, body, h('div', { class: 'choice-row' }, button(svg(check), () => {
      sfx.tap();
      ov.remove();
    }, 'icon-btn ok-btn', 'Pronto'))),
  );

  const set = (patch: Partial<LobbyConfig>) => {
    cfg = { ...cfg, ...patch };
    onChange(cfg);
    render();
  };

  function render(): void {
    const game = cfg.game ?? 'vila';
    const memory = game === 'memoria';
    title.textContent = rule === 'difficulty' && memory ? 'Quantas cartas?' : rule === 'amount' && cfg.endMode === 'time' ? 'Quanto tempo?' : TITLE[rule];
    const parts: HTMLElement[] = [];
    if (rule === 'game') {
      const cards = GAMES.map((g) => {
        const card = button(
          h('div', { class: 'game-card-inner' }, h('div', { class: 'game-card-art', html: svg(g.art()) }), h('div', { class: 'game-card-name' }, g.name)),
          () => {
            sfx.tap();
            if (g.ready) set({ game: g.id });
          },
          `game-card${g.ready ? '' : ' soon'}${game === g.id ? ' on' : ''}`,
          g.ready ? g.name : `${g.name} (em breve)`,
        );
        card.style.setProperty('--gc', g.color);
        if (!g.ready) card.append(h('div', { class: 'soon-badge', html: svg(hourglass) }, h('span', {}, 'em breve')));
        return card;
      });
      const shelf = carousel(cards, 'game-cards pick');
      queueMicrotask(() => shelf.show(GAMES.findIndex((g) => g.id === game)));
      parts.push(shelf.el);
    } else if (rule === 'difficulty') {
      const d = cfg.difficulty ?? 'passos';
      const desc: Record<Difficulty, string> = { passos: 'De 1 a 5, com o número.', contador: 'De 1 a 9, com o número.', olho: 'De 1 a 9, sem o número: só contando.' };
      const cards: Record<Difficulty, string> = { passos: 'Tabuleiro pequeno, para começar.', contador: 'Um pouco maior.', olho: 'Tabuleiro cheio, bem difícil.' };
      parts.push(h('div', { class: 'choices three' }, ...DIFFICULTIES.map((x) =>
        optionCard({
          icon: memory ? memoryBoardArt(x.id) : levelArt(x.id),
          label: memory ? `${memoryCards(x.id)} cartas` : x.name,
          desc: memory ? cards[x.id] : desc[x.id],
          on: d === x.id,
          pick: () => set({ difficulty: x.id }),
        }),
      )));
    } else if (rule === 'rounds') {
      const crowns = (n: number) => Array.from({ length: n }, (_, i) => `<g transform="translate(${50 - (n * 18) / 2 + i * 18 - 12} 30) scale(.4)">${crown}</g>`).join('');
      parts.push(h('div', { class: 'choices three' }, ...[1, 3, 5].map((n) =>
        optionCard({ icon: crowns(n), label: String(n), desc: n === 1 ? 'Uma rodada só.' : `Vence quem ganhar mais das ${n}.`, on: (cfg.rounds ?? 1) === n, pick: () => set({ rounds: n }) }),
      )));
    } else if (rule === 'end') {
      parts.push(h('div', { class: 'choices three' },
        optionCard({ icon: lap, label: 'Por voltas', desc: 'Quem completa as voltas chega e espera.', on: cfg.endMode === 'laps', pick: () => set({ endMode: 'laps' }) }),
        optionCard({ icon: noCoins, label: 'Sem moedinhas', desc: 'Quem não consegue pagar sai. Vence quem sobrar.', on: cfg.endMode === 'broke', pick: () => set({ endMode: 'broke' }) }),
        optionCard({ icon: clock, label: 'Por tempo', desc: 'Joga até o tempo acabar.', on: cfg.endMode === 'time', pick: () => set({ endMode: 'time' }) }),
      ));
    } else if (rule === 'amount') {
      const laps = cfg.endMode === 'laps';
      parts.push(
        h('div', { class: 'question-icon', html: svg(laps ? lap : clock) }),
        laps
          ? stepperRow({
              value: `${cfg.laps} ${cfg.laps === 1 ? 'volta' : 'voltas'}`,
              minus: () => set({ laps: Math.max(1, cfg.laps - 1) }),
              plus: () => set({ laps: Math.min(12, cfg.laps + 1) }),
            })
          : stepperRow({
              value: `${cfg.minutes} min`,
              minus: () => set({ minutes: Math.max(5, cfg.minutes - 5) }),
              plus: () => set({ minutes: Math.min(30, cfg.minutes + 5) }),
            }),
      );
    } else if (rule === 'doubles') {
      parts.push(h('div', { class: 'choices two' },
        optionCard({ icon: TWO_DICE(3, 3), label: 'Sim', desc: 'Tirou dois iguais? Joga outra vez.', on: cfg.doublesRollAgain, pick: () => set({ doublesRollAgain: true }) }),
        optionCard({ icon: TWO_DICE(3, 5), label: 'Não', desc: 'Cada um joga uma vez por rodada.', on: !cfg.doublesRollAgain, pick: () => set({ doublesRollAgain: false }) }),
      ));
    } else {
      const rent = cfg.rentExtra ?? 4;
      parts.push(
        h('div', { class: 'question-icon', html: svg(coin) }),
        stepperRow({ value: `preço + ${rent}`, minus: () => set({ rentExtra: Math.max(0, rent - 1) }), plus: () => set({ rentExtra: Math.min(MAX_RENT_EXTRA, rent + 1) }) }),
        h('div', { class: 'hint' }, `Ex.: um lugar de 3 cobra ${3 + rent} de aluguel.`),
      );
    }
    body.replaceChildren(...parts);
  }

  render();
  host.append(ov);
}
