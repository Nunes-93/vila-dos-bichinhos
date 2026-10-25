// Histórico de partidas: livre para todos verem (não precisa do cadeado). Mostra o jogo de cada partida.

import { crown, home, robot } from '../../art/icons';
import { sfx } from '../../audio/sound';
import { gameInfo } from '../../games/catalog';
import { loadHistory, type HistoryEntry } from '../../storage/storage';
import { button, h, svg } from '../dom';
import { look } from '../look';

export function historyRow(e: HistoryEntry): HTMLElement {
  const d = new Date(e.date);
  const when = `${d.toLocaleDateString('pt-BR')} ${d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}`;
  const people = e.players.map((p, i) => {
    const ch = look(p);
    const win = e.winners.includes(i);
    const el = h(
      'div',
      { class: `hist-player${win ? ' win' : ''}` },
      win ? h('div', { class: 'hist-crown', html: svg(crown) }) : null,
      h('div', { class: 'hist-avatar', html: svg(ch.art, 'character') }),
      p.bot ? h('div', { class: 'hist-bot', html: svg(robot) }) : null,
      h('div', { class: 'hist-name' }, p.bot ? 'Computador' : p.name || ch.name),
      h('div', { class: 'hist-score' }, String(p.score)),
    );
    el.style.setProperty('--pc', ch.color);
    return el;
  });
  // Qual jogo da coleção (registros antigos eram do tabuleiro).
  const g = gameInfo(e.game);
  const game = h('div', { class: 'hist-game', html: svg(g.art()) }, h('span', {}, g.name));
  game.style.setProperty('--gc', g.color);
  return h('div', { class: 'hist-row' }, game, h('div', { class: 'hist-date' }, when), h('div', { class: 'hist-players' }, ...people));
}

export function historyScreen(onBack: () => void): HTMLElement {
  const list = h('div', { class: 'adult-content history-list' }, h('div', { class: 'adult-loading' }));
  void loadHistory().then((items) =>
    list.replaceChildren(
      ...(items.length ? items.map(historyRow) : [h('p', { class: 'adult-hint' }, 'Nenhuma partida terminada ainda. Bora jogar!')]),
    ),
  );
  return h(
    'div',
    { class: 'screen adult-screen history-screen' },
    h(
      'div',
      { class: 'adult-head' },
      button(svg(home), () => {
        sfx.tap();
        onBack();
      }, 'icon-btn home-btn', 'Voltar ao início'),
      h('h2', {}, 'Histórico'),
    ),
    list,
  );
}
