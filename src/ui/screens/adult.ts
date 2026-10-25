// Área do adulto (cadeado): ajustes (som, voz, volume, dados) e apagar dados. O histórico é livre.

import { check, cross, home, minus, note, plus, speaker } from '../../art/icons';
import { sfx } from '../../audio/sound';
import {
  clearAll,
  removeKey,
  type Settings,
} from '../../storage/storage';
import { button, h, svg } from '../dom';

type Tab = 'settings' | 'data';

export interface AdultHooks {
  settings: () => Settings;
  updateSettings: (patch: Partial<Settings>) => void;
  /** Depois de apagar tudo, o app recarrega as configurações. */
  afterClear: () => Promise<void>;
  back: () => void;
}

export function adultScreen(hooks: AdultHooks): HTMLElement {
  let tab: Tab = 'settings';
  const content = h('div', { class: 'adult-content' });
  const tabs = h('div', { class: 'adult-tabs' });
  const root = h(
    'div',
    { class: 'screen adult-screen' },
    h('div', { class: 'adult-head' }, button(svg(home), () => hooks.back(), 'icon-btn home-btn', 'Voltar ao início'), h('h2', {}, 'Área do adulto')),
    h('div', { class: 'adult-body' }, tabs, content),
  );

  const TABS: [Tab, string, string][] = [
    ['settings', 'Ajustes', note],
    ['data', 'Apagar dados', cross],
  ];

  function render() {
    tabs.replaceChildren(
      ...TABS.map(([id, label, icon]) =>
        button(h('div', { class: 'tab-inner' }, h('div', { class: 'tab-icon', html: svg(icon) }), h('span', {}, label)), () => {
          sfx.tap();
          tab = id;
          render();
        }, `adult-tab${tab === id ? ' on' : ''}`, label),
      ),
    );
    content.replaceChildren(h('div', { class: 'adult-loading' }));
    const page = tab === 'settings' ? settingsPage() : dataPage();
    void page.then((el) => content.replaceChildren(el));
  }

  // ---------- ajustes ----------
  async function settingsPage(): Promise<HTMLElement> {
    const s = hooks.settings();
    const set = (patch: Partial<Settings>) => {
      hooks.updateSettings(patch);
      render();
    };
    const toggle = (icon: string, label: string, on: boolean, flip: () => void) =>
      button(h('div', { class: 'toggle-inner' }, h('div', { class: 'toggle-icon', html: svg(icon) }), h('div', { class: 'toggle-label' }, label), h('div', { class: `switch${on ? ' on' : ''}` }, h('div', { class: 'knob' }))), () => {
        sfx.tap();
        flip();
      }, 'toggle-row', label);
    const vol = Math.round(s.volume * 10);
    const volume = h(
      'div',
      { class: 'volume-row' },
      h('div', { class: 'toggle-icon', html: svg(speaker) }),
      button(svg(minus), () => set({ volume: Math.max(0, vol - 1) / 10 }), 'icon-btn step-btn', 'Diminuir volume'),
      h('div', { class: 'volume-bar' }, ...Array.from({ length: 10 }, (_, i) => h('div', { class: `vol-seg${i < vol ? ' on' : ''}` }))),
      button(svg(plus), () => set({ volume: Math.min(10, vol + 1) / 10 }), 'icon-btn step-btn', 'Aumentar volume'),
    );
    return h(
      'div',
      { class: 'adult-page settings-page' },
      toggle(note, 'Sons', s.sound, () => set({ sound: !s.sound })),
      volume,
    );
  }

  // ---------- apagar ----------
  async function dataPage(): Promise<HTMLElement> {
    const item = (label: string, question: string, action: () => Promise<void>) =>
      button(label, () => confirm(question, async () => {
        await action();
        render();
      }), 'danger-btn', label);
    return h(
      'div',
      { class: 'adult-page data-page' },
      item('Apagar a partida salva', 'Apagar a partida em andamento?', () => removeKey('session')),
      item('Apagar o histórico', 'Apagar todo o histórico de partidas?', () => removeKey('history')),
      item('Apagar tudo', 'Apagar perfis, ajustes, histórico e partida salva? Não dá para desfazer.', async () => {
        await clearAll();
        await hooks.afterClear();
      }),
    );
  }

  function confirm(question: string, yes: () => Promise<void>) {
    sfx.tap();
    const ov = h(
      'div',
      { class: 'overlay' },
      h(
        'div',
        { class: 'modal confirm-modal' },
        h('div', { class: 'gate-text big' }, question),
        h(
          'div',
          { class: 'choice-row' },
          button(svg(cross), () => ov.remove(), 'icon-btn no-btn', 'Não'),
          button(svg(check), async () => {
            ov.remove();
            await yes();
          }, 'icon-btn ok-btn', 'Sim'),
        ),
      ),
    );
    root.append(ov);
  }

  render();
  return root;
}
