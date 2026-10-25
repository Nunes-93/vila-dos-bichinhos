// Escolha de bichinho + cor, em dois toques:
// 1) toca no bichinho; 2) escolhe uma das cores que fazem sentido para ele.
// Cores que já têm dono (outro jogador ou perfil) ficam riscadas: uma cor = um dono só,
// para a bandeirinha nunca confundir. O ✔ confirma.

import { CHARACTERS } from '../../data/characters';
import { allowedColors, colorById } from '../../art/palette';
import { check, cross } from '../../art/icons';
import { sfx } from '../../audio/sound';
import { speak } from '../../audio/speech';
import { button, h, svg } from '../dom';
import { look } from '../look';
import { say } from '../phrases';

export interface PickerOptions {
  characterId: string;
  colorId: string;
  /** Cores que já têm dono. */
  takenColors: Set<string>;
  onPick: (characterId: string, colorId: string) => void;
}

/** Primeira cor livre que faz sentido para o bichinho (ou null se todas têm dono). */
export function freeColor(characterId: string, taken: Set<string>): string | null {
  return allowedColors(characterId).find((c) => !taken.has(c)) ?? null;
}

/** Bichinho + cor livres, preferindo bichinhos que ainda não estão em jogo. */
export function freeSeat(taken: Set<string>, usedAnimals = new Set<string>()): { characterId: string; colorId: string } {
  const order = [...CHARACTERS.filter((c) => !usedAnimals.has(c.id)), ...CHARACTERS.filter((c) => usedAnimals.has(c.id))];
  for (const c of order) {
    const colorId = freeColor(c.id, taken);
    if (colorId) return { characterId: c.id, colorId };
  }
  return { characterId: CHARACTERS[0].id, colorId: allowedColors(CHARACTERS[0].id)[0] };
}

export function openCharacterPicker(host: HTMLElement, opts: PickerOptions): void {
  sfx.tap();
  void speak(say.chooseCharacter, { interrupt: true });
  const valid = (id: string, color: string) => allowedColors(id).includes(color) && !opts.takenColors.has(color);
  let characterId = opts.characterId;
  let colorId = valid(characterId, opts.colorId) ? opts.colorId : freeColor(characterId, opts.takenColors) ?? '';

  const grid = h('div', { class: 'char-grid twelve' });
  const colors = h('div', { class: 'color-row' });
  const ok = button(svg(check), () => {
    if (!colorId) return;
    sfx.tap();
    ov.remove();
    opts.onPick(characterId, colorId);
  }, 'icon-btn ok-btn picker-ok', 'Confirmar');
  const close = button(svg(cross), () => ov.remove(), 'icon-btn gate-close', 'Fechar');
  const ov = h('div', { class: 'overlay' }, h('div', { class: 'modal picker-modal' }, close, grid, h('div', { class: 'picker-bottom' }, colors, ok)));

  function paint() {
    grid.replaceChildren(
      ...CHARACTERS.map((ch) => {
        const free = freeColor(ch.id, opts.takenColors);
        const shown = ch.id === characterId && colorId ? colorId : free ?? allowedColors(ch.id)[0];
        const lk = look({ characterId: ch.id, colorId: shown });
        const b = button(svg(lk.art, 'character'), () => {
          if (!free) return;
          sfx.tap();
          void speak(say.characterName({ characterId: ch.id }), { interrupt: true });
          characterId = ch.id;
          colorId = free;
          paint();
        }, `char-btn${ch.id === characterId ? ' picked' : ''}${free ? '' : ' taken'}`, ch.name);
        b.style.setProperty('--pc', lk.color);
        return b;
      }),
    );
    colors.replaceChildren(
      ...allowedColors(characterId).map((id) => {
        const c = colorById(id);
        const taken = opts.takenColors.has(id);
        const b = button('', () => {
          if (taken) return;
          sfx.tap();
          colorId = id;
          paint();
        }, `swatch${id === colorId ? ' on' : ''}${taken ? ' taken' : ''}`, c.name);
        b.style.setProperty('--sw', c.main);
        return b;
      }),
    );
    ok.classList.toggle('hidden', !colorId);
  }
  paint();
  host.append(ov);
}
