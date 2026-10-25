import '@fontsource/baloo-2/latin-600.css';
import '@fontsource/baloo-2/latin-800.css';
import './styles.css';
import { unlockAudio } from './audio/sound';
import { App } from './ui/app';

const stage = document.getElementById('stage')!;

// Em pé, pede para girar o aparelho (o jogo é sempre deitado).
document.body.insertAdjacentHTML(
  'beforeend',
  `<div class="rotate-hint"><svg viewBox="0 0 100 100"><rect x="30" y="8" width="40" height="84" rx="8" fill="#fff" stroke="#4A3428" stroke-width="5"/><rect x="36" y="18" width="28" height="60" rx="3" fill="#8FD16A"/><circle cx="50" cy="85" r="3.5" fill="#4A3428"/></svg>Gire o aparelho</div>`,
);

// Os sons só funcionam depois do primeiro toque (regra dos navegadores).
const unlock = () => unlockAudio();
window.addEventListener('pointerdown', unlock, { capture: true });
window.addEventListener('keydown', unlock, { capture: true });

// Economia de bateria: 30 s sem nenhum toque, os enfeites em loop (nuvens, bichinhos balançando,
// piscadas, dados "chamando") param onde estão; voltam no primeiro toque. O jogo em si
// (peão andando, moedas, dados rolando, vez do computador) nunca para.
let restTimer = 0;
const wake = () => {
  document.body.classList.remove('resting');
  clearTimeout(restTimer);
  restTimer = window.setTimeout(() => document.body.classList.add('resting'), 30_000);
};
window.addEventListener('pointerdown', wake, { capture: true, passive: true });
wake();

void new App(stage).init();

// Expor para testes automatizados no navegador.
declare global {
  interface Window {
    __vila?: { stage: HTMLElement };
  }
}
window.__vila = { stage };
