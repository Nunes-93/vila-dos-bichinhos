// A narração (voz) foi retirada do jogo: em rede, quem estava com a voz ligada ficava mais
// lento que os outros e a partida saía de sincronia. As telas ainda passam o texto de cada
// momento (phrases.ts), mas nada é falado; o ritmo vem só das animações e dos toques.

export function speak(_text: string, _opts: { interrupt?: boolean; speed?: number } = {}): Promise<void> {
  return Promise.resolve();
}

export function stopSpeech(): void {}

const NUMBERS = ['zero', 'um', 'dois', 'três', 'quatro', 'cinco', 'seis', 'sete', 'oito', 'nove', 'dez', 'onze', 'doze', 'treze', 'catorze', 'quinze'];
const NUMBERS_F = ['zero', 'uma', 'duas'];

export function numberWord(n: number, feminine = false): string {
  if (feminine && n < NUMBERS_F.length) return NUMBERS_F[n];
  return NUMBERS[n] ?? String(n);
}
