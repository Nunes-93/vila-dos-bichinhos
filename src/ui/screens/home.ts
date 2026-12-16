// Tela inicial: um cartão por jogo da coleção e jogar em rede (a porta sai do jogo).

import { GAMES, type GameId } from '../../games/catalog';
import { check, cross, downloadIcon, exitDoor, hourglass, shareIcon, wifi } from '../../art/icons';
import { sfx } from '../../audio/sound';
import { button, contornado, h, svg } from '../dom';
import { carousel } from './carousel';
import { baixaAquiDentro, instalarAtualizacao } from '../../net/install';
import { APP_VERSION, shareApk, updateOnce, type UpdateInfo } from '../../net/update';

export interface HomeOptions {
  /** Tocou no cartão de um jogo: começa a configurar a partida contra o computador. */
  onGame: (id: GameId) => void;
  onNetwork: () => void;
  netRoom?: { name: string; onBack: () => void };
  /** Fechar o app (só no aparelho; no navegador não aparece). */
  onExit?: () => void;
}

export function homeScreen(opts: HomeOptions): HTMLElement {
  // Um cartão grande por jogo, num carrossel (a coleção vai crescendo).
  const cards = GAMES.map((g) => {
    const card = button(
      h('div', { class: 'game-card-inner' }, h('div', { class: 'game-card-art', html: svg(g.art()) }), h('div', { class: 'game-card-name' }, g.name)),
      () => {
        sfx.tap();
        if (g.ready) return opts.onGame(g.id);
        card.classList.remove('nudge');
        void card.offsetWidth;
        card.classList.add('nudge');
      },
      `game-card${g.ready ? '' : ' soon'}`,
      g.ready ? g.name : `${g.name} (em breve)`,
    );
    card.style.setProperty('--gc', g.color);
    if (!g.ready) card.append(h('div', { class: 'soon-badge', html: svg(hourglass) }, h('span', {}, 'em breve')));
    return card;
  });
  const shelf = carousel(cards, 'game-cards');

  // Embaixo: jogar em rede (ou voltar para a sala em que este aparelho estava).
  const item = (icon: string, label: string, fn: () => void, cls: string, aria = label) =>
    button(h('div', { class: 'btn-stack' }, h('div', { html: svg(icon) }), h('span', {}, label)), () => {
      sfx.tap();
      fn();
    }, `big-btn home-btn-item ${cls}`, aria);
  const net = opts.netRoom
    ? item(wifi, 'Voltar para a sala', opts.netRoom.onBack, 'net-btn back-room', `Voltar para a sala ${opts.netRoom.name}`)
    : item(wifi, 'Jogar em rede', opts.onNetwork, 'net-btn');

  // Mandar o link para alguém baixar o jogo (no aparelho abre o compartilhar; no PC copia).
  const share = button(svg(shareIcon), () => {
    sfx.tap();
    void shareApk().then((r) => {
      if (r === 'copied') toast(screen, 'Link copiado! É só colar e mandar.');
      if (r === 'failed') toast(screen, 'Não deu para mandar agora.');
    });
  }, 'icon-btn share-btn', 'Mandar o link do jogo');

  // Qual versão está instalada neste aparelho. Fica pequenininho num canto: é recado de
  // adulto (conferir se o tablet já atualizou), não botão para a criança.
  const versao = h('div', { class: 'app-version' }, `Versão ${APP_VERSION}`);

  // Avisinho de versão nova: só aparece se tiver internet E tiver versão mais nova que esta.
  const nova = h('div', { class: 'new-version' });
  void updateOnce().then((info) => {
    if (!info) return;
    nova.append(
      button(
        h('div', { class: 'btn-stack' }, h('div', { html: svg(downloadIcon) }), h('span', {}, `Versão nova: ${info.version}`)),
        () => {
          sfx.tap();
          void baixarAgora(screen, info);
        },
        'big-btn new-version-btn',
        `Baixar a versão nova ${info.version}`,
      ),
    );
  });

  const screen = h(
    'div',
    { class: 'screen home-screen hub' },
    h('div', { class: 'sky' }, h('div', { class: 'sun' }), h('div', { class: 'cloud c1' }), h('div', { class: 'cloud c2' })),
    contornado(h('h1', { class: 'title' }), 'Vila dos Bichinhos'),
    shelf.el,
    net,
    opts.netRoom
      ? button('Outra sala', () => {
          sfx.tap();
          opts.onNetwork();
        }, 'small-btn ghost other-room', 'Outra sala')
      : null,
    opts.onExit ? exitButton(opts.onExit) : null,
    share,
    versao,
    nova,
  );
  return screen;
}

/** Avisinho que aparece e some sozinho. */
/**
 * Baixa a versão nova aqui dentro, com a barrinha andando, e entrega ao instalador do Android.
 * No navegador (ou se algo falhar) abre o link, como sempre foi.
 */
async function baixarAgora(screen: HTMLElement, info: UpdateInfo): Promise<void> {
  const cheio = h('div', { class: 'dl-fill' });
  const linha = h('div', { class: 'caption' }, 'Baixando…');
  const ov = h(
    'div',
    { class: 'overlay' },
    h('div', { class: 'modal confirm-modal' }, h('div', { class: 'gate-text big' }, `Versão ${info.version}`), h('div', { class: 'dl-bar' }, cheio), linha),
  );
  // No navegador quem baixa é o navegador: aí nem aparece barrinha.
  const aqui = baixaAquiDentro();
  if (aqui) screen.append(ov);
  const r = await instalarAtualizacao(info.url, (pct) => {
    // pct = -1: o servidor não disse o tamanho, então a barra só fica andando.
    cheio.style.width = pct < 0 ? '100%' : `${pct}%`;
    cheio.classList.toggle('sem-conta', pct < 0);
    if (pct >= 0) linha.textContent = `Baixando… ${pct}%`;
  });
  ov.remove();
  if (r === 'instalando') return toast(screen, 'Pronto! Agora é só tocar em Instalar.');
  if (r === 'navegador') return toast(screen, 'Baixando pelo navegador…');
  // Falta a pessoa autorizar: a tela do Android já abriu, então aqui fica só o recado.
  const aviso = h(
    'div',
    { class: 'overlay' },
    h(
      'div',
      { class: 'modal confirm-modal' },
      h('div', { class: 'gate-text big' }, 'O Android precisa da sua permissão'),
      h('div', { class: 'caption' }, 'Ligue "permitir instalar apps deste aplicativo" na tela que abriu, volte para o jogo e toque no ✓ aqui.'),
      h(
        'div',
        { class: 'choice-row' },
        button(svg(cross), () => aviso.remove(), 'icon-btn no-btn', 'Agora não'),
        // O aviso cobre a tela toda, então o botão verde fica atrás: quem tenta de novo é este ✓.
        button(svg(check), () => {
          aviso.remove();
          void baixarAgora(screen, info);
        }, 'icon-btn ok-btn', 'Já liguei, baixar agora'),
      ),
    ),
  );
  screen.append(aviso);
}

function toast(root: HTMLElement, text: string): void {
  const el = h('div', { class: 'overlay toast' }, h('div', { class: 'modal toast-modal' }, text));
  root.append(el);
  setTimeout(() => {
    el.classList.add('out');
    setTimeout(() => el.remove(), 400);
  }, 2600);
}

/** Sair do jogo: pergunta antes (para a criança não fechar sem querer). */
function exitButton(onExit: () => void): HTMLElement {
  const btn = button(svg(exitDoor), () => {
    sfx.tap();
    const ask = h(
      'div',
      { class: 'overlay' },
      h(
        'div',
        { class: 'modal confirm-modal' },
        h('div', { class: 'exit-big', html: svg(exitDoor) }),
        h('div', { class: 'gate-text big' }, 'Sair do jogo?'),
        h(
          'div',
          { class: 'choice-row' },
          button(svg(cross), () => {
            sfx.tap();
            ask.remove();
          }, 'icon-btn no-btn', 'Não'),
          button(svg(check), () => {
            sfx.tap();
            onExit();
          }, 'icon-btn ok-btn', 'Sim, sair'),
        ),
      ),
    );
    btn.closest('.screen')?.append(ask);
  }, 'icon-btn exit-btn', 'Sair do jogo');
  return btn;
}
