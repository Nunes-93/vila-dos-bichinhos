// Tela acesa só quando precisa (partida, sala de espera, sala de rede). Nos menus, a tela apaga
// no tempo normal do aparelho (economia de bateria). No navegador não faz nada.

import { Capacitor, registerPlugin } from '@capacitor/core';

const Screen = registerPlugin<{ keepAwake(o: { on: boolean }): Promise<void> }>('Screen');
let current: boolean | null = null;

export function keepAwake(on: boolean): void {
  if (!Capacitor.isNativePlatform() || on === current) return;
  current = on;
  void Screen.keepAwake({ on }).catch(() => {});
}
