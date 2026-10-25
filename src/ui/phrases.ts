// Tudo o que a narração fala, com a voz do próprio aparelho. Frases curtas, em pt-BR.
// Se o adulto digitou um nome, a voz usa o nome ("Vez de Yan!"). Sem nome, usa o bichinho
// ("Vez do Leãozinho!") e, se houver dois do mesmo bicho, diz também a cor.

import type { SquareDef } from '../engine/types';
import { characterById } from '../data/characters';
import { numberWord } from '../audio/speech';

type Person = { characterId: string; colorId?: string; name?: string };

/** Como a voz fala cada cor (masculino / feminino). */
const COLOR_WORDS: Record<string, [string, string]> = {
  vermelho: ['vermelho', 'vermelha'],
  laranja: ['laranja', 'laranja'],
  amarelo: ['amarelo', 'amarela'],
  verde: ['verde', 'verde'],
  turquesa: ['verde-água', 'verde-água'],
  azul: ['azul', 'azul'],
  roxo: ['roxo', 'roxa'],
  rosa: ['rosa', 'rosa'],
  marrom: ['marrom', 'marrom'],
  cinza: ['cinza', 'cinza'],
  caramelo: ['bege', 'bege'],
  branco: ['branco', 'branca'],
  preto: ['preto', 'preta'],
};

/** Formas do nome para encaixar na frase: "de Yan", "do Leãozinho", "da Raposinha amarela". */
export function who(p: Person, withColor = false) {
  const custom = p.name?.trim();
  if (custom) return { nome: custom, o: custom, de: `de ${custom}`, para: `para ${custom}` };
  const ch = characterById(p.characterId);
  const fem = ch.artigo === 'a';
  const colorId = p.colorId || ch.colorId;
  const color = withColor ? ` ${(COLOR_WORDS[colorId] ?? ['', ''])[fem ? 1 : 0]}` : '';
  const nome = `${ch.name}${color}`;
  return {
    nome,
    o: `${fem ? 'a' : 'o'} ${nome}`,
    de: `${fem ? 'da' : 'do'} ${nome}`,
    para: `${fem ? 'pra' : 'pro'} ${nome}`,
  };
}

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const place = (sq: SquareDef) => `${sq.artigo} ${sq.name}`;
const moedinhas = (n: number) => `${numberWord(n, true)} ${n === 1 ? 'moedinha' : 'moedinhas'}`;
const casas = (n: number) => `${numberWord(n, true)} ${n === 1 ? 'casa' : 'casas'}`;

export const say = {
  start: 'Vamos jogar!',
  chooseCharacter: 'Escolha seu bichinho!',
  characterName: (p: Person) => `${p.name?.trim() || characterById(p.characterId).name}!`,
  testVoice: 'Oi! Eu sou a voz da Vila das Moedinhas!',
  turn: (p: Person & { bot?: boolean }, withColor = false) =>
    p.bot ? `Vez do computador! ${cap(who(p, withColor).o)} vai jogar.` : `Vez ${who(p, withColor).de}!`,
  tapDice: 'Toque nos dados!',
  tapDiceAgain: 'Toque nos dados de novo!',
  rolled: (a: number, b: number, total: number) => `${cap(numberWord(a))} e ${numberWord(b)}! Anda ${numberWord(total)}!`,
  double: (bonus: boolean) => (bonus ? 'Dupla! Dados iguais! Depois joga de novo!' : 'Dupla! Dados iguais!'),
  count: (n: number) => cap(numberWord(n)),
  passStart: (n: number) => `Passou pela partida! Ganhou ${moedinhas(n)}!`,
  lapsLeft: (left: number) => (left === 1 ? 'Agora é a última volta!' : `Faltam ${numberWord(left, true)} voltas!`),
  blockedAtStart: 'Parou na partida.',
  offerBuy: (sq: SquareDef, cost: number) =>
    `${cap(place(sq))}! Custa ${moedinhas(cost)}. Quer comprar? Verde é sim. Vermelho é não.`,
  cantAfford: (sq: SquareDef, cost: number) =>
    `${cap(place(sq))} custa ${moedinhas(cost)}. Faltou moedinha! Fica pra próxima.`,
  bought: (sq: SquareDef, p: Person) => `Oba! ${cap(place(sq))} agora é ${who(p).de}!`,
  declined: 'Tudo bem! Fica pra próxima.',
  confirmNo: 'Tem certeza? Toque no vermelho de novo para não comprar. Ou no verde para comprar.',
  ownPlace: (sq: SquareDef) => `${cap(place(sq))} é ${sq.artigo === 'a' ? 'sua' : 'seu'}! Que legal!`,
  rent: (sq: SquareDef, owner: Person, amount: number) =>
    `${cap(place(sq))} é ${who(owner).de}! Dá ${moedinhas(amount)} ${who(owner).para}.`,
  debt: (sq: SquareDef, p: Person, owner: Person, amount: number) =>
    `${cap(place(sq))} é ${who(owner).de}! Custa ${moedinhas(amount)}, mas ${who(p).o} não tem moedinhas suficientes.`,
  debtChoose: 'Escolha lugares seus. Depois, toque nas moedinhas para vender, ou no amigo para dar.',
  sold: (sq: SquareDef, value: number) => `Vendeu ${place(sq)}! Ganhou ${moedinhas(value)}.`,
  bankrupt: (p: Person, remaining: number) =>
    remaining > 1
      ? `${cap(who(p).o)} saiu do jogo, mas jogou muito bem! Agora vai torcer pelos amigos!`
      : `${cap(who(p).o)} saiu do jogo, mas jogou muito bem! Parabéns pela partida!`,
  left: (p: Person, remaining: number) =>
    remaining > 1
      ? `${cap(who(p).o)} saiu da partida. Os lugares voltaram para a cidade. Vamos continuar!`
      : `${cap(who(p).o)} saiu da partida.`,
  rentBank: 'Você não tem moedinha. O cofrinho pagou pra você!',
  bankHelped: 'O cofrinho ajudou!',
  escaped: 'Ufa! Não tinha moedinha. Escapou!',
  jump: (n: number) => `Trampolim! Boing! Pula ${casas(n)}!`,
  askGift: 'Presente! Escolha um amigo para ganhar uma moedinha!',
  gift: (to: Person) => `Que legal! ${cap(who(to).o)} ganhou uma moedinha!`,
  dance: 'Hora da dança! Todo mundo dança!',
  danceCoin: 'Ganhou uma moedinha!',
  rollAgain: 'Joga de novo!',
  finished: (p: Person, remaining: number) =>
    remaining > 0
      ? `Chegou! ${cap(who(p).o)} completou as voltas! Agora espera os amigos.`
      : `Chegou! ${cap(who(p).o)} completou as voltas!`,
  gameOver: 'Fim de jogo! Vamos ver quem tem mais moedinhas?',
  finalRoundTime: 'O tempo acabou! Última rodada!',
  cardContinue: 'Toque no verde para continuar.',
  winner: (ps: Person[]) =>
    ps.length === 1
      ? `Fim de jogo! ${cap(who(ps[0]).o)} ganhou! Parabéns!`
      : `Fim de jogo! Empate! ${ps.map((p) => who(p).o).join(' e ')} ganharam! Parabéns!`,
  everyoneStar: 'Todo mundo ganhou uma estrelinha! Que jogo legal!',
};
