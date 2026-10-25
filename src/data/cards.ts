// Baralho. Edite à vontade: "text" é lido em voz alta, "art" aponta para a
// ilustração em src/art/cards.ts, "effect" é o que acontece.
//
// Efeitos possíveis:
//   { type: 'coins', amount: 2 }        ganha 2 (use negativo para perder)
//   { type: 'move', steps: 2 }          anda 2 casas (negativo volta)
//   { type: 'goToStart' }               vai andando até a partida
//   { type: 'everyoneGains', amount: 1 } todo mundo ganha 1
//   { type: 'fromEach', amount: 1 }     cada amigo dá 1 (o cofrinho cobre quem não tem)
//   { type: 'giveNext', amount: 1 }     dá 1 para o próximo amigo
//
// Regra de ouro: valores de 1 a 5 moedinhas, nada assustador.

import type { CardDef } from '../engine/types';

export const CARDS: CardDef[] = [
  // ---------- cartas boas (baú) ----------
  { id: 'g-moeda-chao', deck: 'good', art: 'moedaChao', text: 'Achou uma moedinha no chão! Ganhou 1 moedinha!', effect: { type: 'coins', amount: 1 } },
  { id: 'g-vovo', deck: 'good', art: 'presenteVovo', text: 'A vovó mandou um presente! Ganhou 2 moedinhas!', effect: { type: 'coins', amount: 2 } },
  { id: 'g-limonada', deck: 'good', art: 'limonada', text: 'Vendeu limonada geladinha! Ganhou 2 moedinhas!', effect: { type: 'coins', amount: 2 } },
  { id: 'g-arco-iris', deck: 'good', art: 'arcoIris', text: 'Um arco-íris mágico! Ganhou 3 moedinhas!', effect: { type: 'coins', amount: 3 } },
  { id: 'g-tesouro', deck: 'good', art: 'tesouro', text: 'Achou um tesouro! Ganhou 3 moedinhas!', effect: { type: 'coins', amount: 3 } },
  { id: 'g-arrumou', deck: 'good', art: 'caixaBrinquedos', text: 'Arrumou os brinquedos! Ganhou 1 moedinha!', effect: { type: 'coins', amount: 1 } },
  { id: 'g-flor', deck: 'good', art: 'florMoeda', text: 'Plantou uma flor e nasceu uma moedinha!', effect: { type: 'coins', amount: 1 } },
  { id: 'g-corrida', deck: 'good', art: 'trofeu', text: 'Ganhou a corrida de saco! Ganhou 2 moedinhas!', effect: { type: 'coins', amount: 2 } },
  { id: 'g-dente', deck: 'good', art: 'dente', text: 'A fada do dente passou! Ganhou 2 moedinhas!', effect: { type: 'coins', amount: 2 } },
  { id: 'g-cofrinho', deck: 'good', art: 'cofrinho', text: 'O cofrinho estava cheio! Ganhou 2 moedinhas!', effect: { type: 'coins', amount: 2 } },
  { id: 'g-musica', deck: 'good', art: 'musica', text: 'Cantou uma música bonita! Ganhou 1 moedinha!', effect: { type: 'coins', amount: 1 } },
  { id: 'g-bicicleta', deck: 'good', art: 'bicicleta', text: 'Bicicleta veloz! Anda 2 casas!', effect: { type: 'move', steps: 2 } },
  { id: 'g-pipa', deck: 'good', art: 'pipa', text: 'A pipa voou alto! Anda 1 casa!', effect: { type: 'move', steps: 1 } },
  { id: 'g-escorregador', deck: 'good', art: 'escorregador', text: 'Escorregador! Zuuum! Anda 3 casas!', effect: { type: 'move', steps: 3 } },
  { id: 'g-foguete', deck: 'good', art: 'foguete', text: 'Foguete! Voa até a partida!', effect: { type: 'goToStart' } },
  { id: 'g-festa', deck: 'good', art: 'festa', text: 'Festa! Todo mundo ganha 1 moedinha!', effect: { type: 'everyoneGains', amount: 1 } },
  { id: 'g-aniversario', deck: 'good', art: 'aniversario', text: 'É seu aniversário! Cada amigo te dá 1 moedinha!', effect: { type: 'fromEach', amount: 1 } },

  // ---------- cartas ruins (nuvem engraçada) ----------
  { id: 'b-poca', deck: 'bad', art: 'poca', text: 'Pisou numa poça! Splash! Volta 1 casa.', effect: { type: 'move', steps: -1 } },
  { id: 'b-sorvete', deck: 'bad', art: 'sorveteCaiu', text: 'O sorvete caiu! Perde 1 moedinha.', effect: { type: 'coins', amount: -1 } },
  { id: 'b-atchim', deck: 'bad', art: 'atchim', text: 'Atchim! Espirrou e a moedinha voou! Perde 1 moedinha.', effect: { type: 'coins', amount: -1 } },
  { id: 'b-meia', deck: 'bad', art: 'meia', text: 'O cachorrinho pegou sua meia! Volta 2 casas.', effect: { type: 'move', steps: -2 } },
  { id: 'b-cadarco', deck: 'bad', art: 'cadarco', text: 'Tropeçou no cadarço! Volta 1 casa.', effect: { type: 'move', steps: -1 } },
  { id: 'b-balao', deck: 'bad', art: 'balaoPop', text: 'Pop! O balão estourou! Perde 1 moedinha.', effect: { type: 'coins', amount: -1 } },
  { id: 'b-chocolate', deck: 'bad', art: 'chocolate', text: 'Sujou a roupa de chocolate! Perde 2 moedinhas.', effect: { type: 'coins', amount: -2 } },
  { id: 'b-pato', deck: 'bad', art: 'pato', text: 'Um pato comeu seu lanche! Quack! Perde 1 moedinha.', effect: { type: 'coins', amount: -1 } },
  { id: 'b-banana', deck: 'bad', art: 'banana', text: 'Casca de banana! Escorregou e volta 2 casas.', effect: { type: 'move', steps: -2 } },
  { id: 'b-dividir', deck: 'bad', art: 'dividir', text: 'Hora de dividir! Dá 1 moedinha para o próximo amigo.', effect: { type: 'giveNext', amount: 1 } },
  { id: 'b-bolhas', deck: 'bad', art: 'bolhas', text: 'As bolhas de sabão te levaram! Volta 3 casas.', effect: { type: 'move', steps: -3 } },
];
