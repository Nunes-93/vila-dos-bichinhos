# Vila dos Bichinhos

Coleção de jogos para crianças de 4 a 7 anos (antes o app se chamava Vila das Moedinhas, que agora é o
nome do jogo de tabuleiro), de 2 a 4 jogadores: sozinho contra 1 a 3 bichinhos do
computador, ou em rede (mesmo Wi-Fi), cada um no seu aparelho. Funciona 100% offline: sem login,
internet, anúncios ou compras. Sem narração: números grandes, ícones, cores e sons de efeito.

## Coleção de jogos

A tela inicial mostra um cartão grande por jogo. **Enquanto couberem todos na tela** eles ficam numa
fileira só, no meio, sem seta nem bolinha — é o que acontece hoje, com cinco jogos, num tablet
deitado. Quando **não** couberem (tela menor, ou a coleção tendo crescido) entra sozinho um
**carrossel sem fim**: passando do último cartão volta no primeiro, e passando do primeiro para a
esquerda chega no último — dá para arrastar com o dedo, tocar nas setas dos lados ou tocar numa
bolinha de baixo. A janelinha do carrossel tem sempre a largura de um número **inteiro** de cartões
(é o `carousel.ts` que a aperta), senão sobra meio cartão cortado na beirada; a seta anda exatamente
os cartões que estão à vista; ele abre no **primeiro jogo da lista**, lido da esquerda para a
direita, e a bolinha acesa é a do cartão que está começando a janelinha. Tocar no cartão começa a configurar a partida contra
o computador; em rede, quem cria a sala escolhe o jogo (primeira pergunta do passo a passo) e o resumo
da sala de espera mostra qual é. Cada partida terminada fica registrada com o jogo, o placar e o vencedor.

| Jogo | O que ensina | Situação |
|---|---|---|
| **Vila das Moedinhas** (tabuleiro "compra e passa pela casa") | contar casas, moedinhas | pronto (regras abaixo) |
| **Bicho Baralho** (combina cor, número ou ação) | cores, quantidades 0 a 9, estratégia | pronto (regras abaixo) |
| **Memória da Vila** (pares iguais) | memória, atenção | pronto (regras abaixo) |
| **Cozinha da Vila** (atender o freguês) | atenção, sequência, tempo | pronto (regras abaixo) |
| **Dominó da Vila** (casar as pontas) | quantidades 0 a 6, comparar, estratégia | pronto (regras abaixo) |

Os jogos de contar têm três dificuldades, iguais para toda a sala: **Primeiros passos** (1 a 5),
**Contador** (1 a 9) e **Olho vivo** (1 a 9, e o jogo não acende mais o que dá para jogar).
O número escrito nunca some das cartas: é por ele que se joga uma carta de outra cor.
Os desenhos de quantidade usam sempre a mesma arrumação "tipo dado" (`src/games/pips.ts`).
No **Dominó da Vila** as peças são sempre as 28 do dominó de mesa, de 0 a 6, e as regras são as
mesmas em todo nível: a escolha vira só a ajuda, e por isso ali são **dois** níveis — *Com ajuda*
(o jogo acende as peças que dá para jogar) e *Olho vivo* (a criança acha sozinha).
Na **Memória da Vila** não há número nenhum: a mesma escolha vira o tamanho do tabuleiro —
**12, 18 ou 24 cartas**. Na **Cozinha da Vila** a mesma escolha vira o tamanho do pedido —
**2, 3 ou 4 coisas** (e um balcão com 4, 6 ou 10 coisas, com o freguês mais ou menos apressado).

Em qualquer jogo em rede, quem sai no meio da partida deixa a vaga com o computador e volta
quando quiser pelo botão **"Voltar para a sala"** da tela inicial — inclusive quem criou a sala,
que continua servindo os amigos com o jogo aberto na tela inicial (só não pode fechar o app).
A sala só acaba mesmo em **"Fechar a sala"**, na sala de espera.

Nos jogos novos, "sozinho" é uma sala só neste aparelho: a criança e 1 a 3 bichinhos do computador
(selo de robô). O computador joga com 1 a 2 s de atraso e erra de propósito cerca de 10% das provas de
atenção (no Bicho Baralho, esquece a campainha), para não ser imbatível. Em rede, quem cai é jogado pelo computador até voltar.

## Bicho Baralho

É o jogo de cartas clássico de "combinar cor ou número", com bichinhos no lugar das cores. Baralho
de 108 cartas: 4 cores (céu, menta, pêssego, morango), cada uma com o seu bichinho (elefantinho,
sapinho, raposinha, passarinho). Em cada cor tem um 0 (ninho vazio), dois de cada número de 1 a 9
(os bichinhos arrumados como num dado, com o número no canto) e duas de cada
carta de ação. Também há 4 coringas e 4 coringas +4. Em "Primeiros passos" os números vão só até 5
(76 cartas). As cartas que servem sobem da mão e ganham uma moldura amarela por dentro — a mesma
cor do anel do monte quando é a vez de comprar —, menos em "Olho vivo". A moldura fica por dentro
da carta de propósito: por fora, a carta acesa precisava passar na frente da vizinha e escondia o
número dela. No leque, **toda carta mostra o cantinho do número**: cada uma cobre só um pedaço da
anterior, e quando a mão cresce as cartas encolhem em vez de se amontoarem
([src/games/baralho/ui/cards.ts](src/games/baralho/ui/cards.ts), `handLayout`).

- **De quem é a vez** aparece em todos os aparelhos: o painel do bichinho da vez cresce, ganha o
  anel amarelo e uma seta grande apontando para ele, e os outros painéis ficam apagadinhos.
- 7 cartas para cada um e uma carta de número na mesa. Na vez, joga uma carta da **mesma cor**, do
  **mesmo número** ou do **mesmo desenho de ação**. Também pode tocar no monte e comprar 1. Se a
  comprada servir, pode jogá-la (ou passar com a seta); se não servir, a vez passa.
- Carta que não serve: balança, som neutro, e a carta da mesa e a cor da mesa piscam para comparar.
- **Pular** (bichinho com "proibido"): o próximo perde a vez.
- **Inverter** (duas setas): o sentido da vez muda (a seta da mesa gira). Com 2 jogadores, vale
  como Pular.
- **+2** (duas cartinhas): o próximo compra 2 e perde a vez.
- **Coringa** (roda com os 4 bichinhos): serve sempre; quem jogou escolhe a nova cor.
- **Coringa +4**: serve sempre; escolhe a cor, e o próximo compra 4 e perde a vez.
- Ficou com 1 carta: tocar na **campainha** em até 3 s (é o "aviso" de última carta); senão compra 2.
- Vence a rodada quem zerar a mão (coroa). Leva a partida quem juntar primeiro as vitórias
  combinadas (1, 3 ou 5) — são vitórias de cada um, não um número fixo de rodadas. Se dois
  chegarem lá juntos, os dois vencem.
- Fim: pódio com os bichinhos e festa; "Jogar de novo" (em rede, quem cuida da sala ou o líder).

## Android (tablet e celular)

APK pronto: `apk/vila-dos-bichinhos.apk`. Como instalar no Galaxy Tab S9, gerar de novo,
compilar no Android Studio ou no GitHub: veja **[docs/ANDROID.md](docs/ANDROID.md)**.

Para gerar de novo: `npm run android:apk`.

## Passar o jogo para outra pessoa

**O link que baixa direto** (clicou, baixa; não passa pelo repositório, não escolhe arquivo):

```
https://github.com/Nunes-93/vila-das-moedinhas/releases/latest/download/vila-dos-bichinhos.apk
```

Esse link nunca muda: aponta sempre para a versão mais nova, e é por ele que o jogo baixa a
atualização sozinho.

**Compartilhar manda a PÁGINA, não o arquivo.** Na tela inicial, o botãozinho de compartilhar
(canto de baixo à esquerda) manda `https://nunes-93.github.io/vila-das-moedinhas/` — no aparelho
abre o compartilhar do Android (WhatsApp, e-mail, o que a pessoa tiver), no navegador do PC copia
para colar. Mandar o endereço do APK saía feio e assustador: um endereço comprido terminando em
`.apk`, sem foto e sem explicação, porque é um **arquivo** e não uma página — o WhatsApp não tem
o que mostrar e o que chega parece exatamente aquilo que ensinam a não clicar.

A página mora no [docs/](docs/) e é servida de graça pelo GitHub Pages. Ela tem as etiquetas
Open Graph que o WhatsApp lê para montar o cartãozinho (com `docs/capa.png`, uma foto da tela
inicial do jogo), o leãozinho, o botão de baixar e o passo a passo de instalação, incluindo o
aviso de que o "app não verificado" é normal fora da loja do Google. O endereço do `og:image`
precisa ser **completo**: caminho relativo não vira foto nenhuma.

A lista de jogos da página **não é escrita à mão**: ela sai do mesmo `GAMES` do
[src/games/catalog.ts](src/games/catalog.ts), gerada pelo [scripts/pagina.mjs](scripts/pagina.mjs)
que roda no `npm run build`. A coleção vai crescer, então a página também não promete um número
de jogos nem um aparelho só — e tem teste segurando as três coisas
([src/games/catalog.test.ts](src/games/catalog.test.ts)).

**Qual versão está instalada:** a tela inicial mostra *"Versão 2.2.0"* pequenininho no rodapé, no
canto de baixo à direita, na última linha da tela — os botões de baixo sobem um tiquinho para
deixar essa linha só para ela. É recado de adulto (conferir num relance se o tablet já pegou a
versão nova), e por isso fica discreta e não é botão.

**Versão nova:** quando o aparelho tem internet, o app pergunta uma vez ao GitHub qual é a última
versão publicada. Se for mais nova que a instalada, aparece um botão verde *"Versão nova: 2.2.0"*
na tela inicial. Sem internet, a pergunta falha calada e não aparece nada — o jogo **não** depende
disso para nada. A conta sai de um lugar só, a `version` do `package.json`
([src/net/update.ts](src/net/update.ts)).

**"Não tem versão nova" e "não deu para perguntar" são coisas diferentes**, e o código separa as
duas (`perguntarVersao` devolve `respondeu: true/false`). Só a RESPOSTA fica guardada para a
sessão; uma falha de rede não fica, e aí o jogo **tenta de novo** sozinho — depois de 2 s, 6 s e
15 s — até conseguir perguntar. Era preciso porque, na primeira vez que o app abre logo depois de
instalado, a internet ainda está fria: a pergunta morria, a falha ficava guardada como "não tem
novidade" e o botão verde só aparecia se a pessoa fechasse e abrisse o jogo de novo.

**Atualizar sem sair do jogo:** no tablet, o botão verde baixa o APK dentro do próprio app (com
barrinha de progresso) e chama o instalador do Android — a pessoa só confirma. O Android exige que
o app esteja autorizado a instalar ("permitir instalar apps deste aplicativo"): se ainda não
estiver, o jogo abre essa tela e explica o que fazer. Quem faz o download é um plugin nativo
([AtualizarPlugin.java](android/app/src/main/java/br/com/viladasmoedinhas/app/AtualizarPlugin.java)),
que só aceita link do nosso repositório e guarda o arquivo no cache do app. Se qualquer passo
falhar — e sempre, no navegador do PC — volta para o jeito antigo: abrir o link, que baixa o
arquivo ([src/net/install.ts](src/net/install.ts)).

A entrega do APK ao Android é pela **PackageInstaller**, a mesma porta que a loja usa. Com ela o
caminho tem **uma tela a menos**: toca no botão e vem direto o **"Quer atualizar esse app?"**, com
o nome e o ícone do jogo, por cima do próprio jogo e deitado. Pelo jeito antigo (`ACTION_VIEW`)
ainda passava antes por uma tela de "preparando" do sistema. O `ACTION_VIEW` continua ali como
reserva, para o caso de a sessão de instalação não abrir ou não vingar.

O que **não** dá para tirar de dentro do app é a tela do fim: **"App instalado — CONCLUÍDO /
ABRIR"**, com o nome técnico do pacote e o bonequinho do Android, em pé, por cima da tela inicial
do sistema. Ela é do instalador do Android e aparece de qualquer jeito. Conferido no emulador
(Android 14): nem a sessão sozinha, nem pedir a confirmação com `startActivityForResult` e
`EXTRA_RETURN_RESULT`, nem pedir atualização sem confirmação
(`setRequireUserAction(USER_ACTION_NOT_REQUIRED)`, que o sistema recusa porque o jogo não é o
"instalador de registro" dele mesmo) fazem ela sumir. O jogo, esse sim, **fecha sozinho**: o
Android mata o processo ao trocar o APK.

O aviso **"instalar sem verificar"** é do **Play Protect**, do Google, e não dá para tirar de
dentro do app: ele só some nas configurações do aparelho (Play Store → Play Protect → engrenagem →
"Melhorar detecção de apps nocivos"). Em aparelho sem Play Store (o emulador AOSP, por exemplo) ele
nem aparece.

**Qual número subir** (`MAIOR.MENOR.CORREÇÃO`, sempre nesta regra):

| Número | Quando sobe | Exemplo |
| --- | --- | --- |
| **1º** (maior) | Quebra com o que já existe: quem ficar na versão antiga não consegue mais jogar junto, ou o que estava salvo não serve mais | mudar a versão da rede, mudar o formato do que fica guardado no aparelho |
| **2º** (menor) | Entra recurso novo, sem quebrar nada | um jogo novo, uma regra nova, uma tela nova, um botão que antes não existia |
| **3º** (correção) | Conserto de bug, ajuste de desenho, arrumação de código | o número que sumia da carta, o escurecido que não cobria a tela |

Sobe um número e zera os de baixo: 1.1.3 + recurso novo = 1.2.0; 1.2.0 + quebra = 2.0.0.

**Para publicar uma versão nova:** suba a `version` no `package.json`, rode `npm run android:apk`
(ele põe a mesma versão no Android) e crie a release com a etiqueta `v<versão>` e o APK anexado
com o nome `vila-dos-bichinhos.apk` — o nome do arquivo é o que faz o link acima funcionar.

## Rodar no PC

**Jeito mais fácil:** abra `dist\index.html` com dois cliques no Chrome ou no Edge. É um arquivo único,
com tudo embutido, e funciona sem internet.

> Não abra o `index.html` da raiz do projeto: ele é o código-fonte e fica em branco sem o Vite.

Para desenvolver:

```bash
npm install
npm run dev        # abre em http://localhost:5173
npm test           # testes do motor de regras
npm run build      # gera a versão final em dist/
```

Use Chrome ou Edge.

## Regras (versão atual)

- **Modos de jogo:**
  - *Novo jogo:* a criança contra 1 a 3 bichinhos do computador (selinho de robô). O computador
    rola, compra e escolhe sozinho.
  - *Jogar em rede:* 2 a 4 crianças, cada uma no seu aparelho, no mesmo Wi-Fi (veja abaixo).
- **Configuração:** uma pergunta por tela, com "Voltar" e "Próximo" embaixo: quem vai jogar, como o
  jogo acaba, quantas voltas ou quanto tempo (só nesses modos), se dados iguais jogam de novo e o
  aluguel.
  O nome digitado fica salvo para a próxima vez.
- **Aluguel** = preço do lugar + N, em todos os modos. N vai de 0 a 10. O jogo lembra o último escolhido, valendo para os dois modos (contra o computador e em rede); na primeira vez, começa em 4 e é escolhido
  nas regras do Novo jogo ou, em rede, por quem configura a sala.
- **Valores** aparecem sempre como uma moeda + o número (nunca uma fileira de moedinhas).
- **Tabuleiro:** 28 casas em volta da cidade. São 16 lugares (3 a 5 moedinhas, preços fixos e misturados pelo tabuleiro: cinco de 3, seis de 4 e cinco de 5), 5 baús (carta boa),
  3 nuvens (carta ruim), a Partida e 3 casas especiais (Trampolim, Presente e Dança).
- **Dados:** sempre dois dados virtuais (um toque rola os dois), na cor do personagem; o peão anda a
  soma, casa por casa. Não há opção de dado físico.
- **Dupla** (dados iguais): comemora e joga de novo. Enquanto sair dupla, continua jogando, sem
  limite. Liga/desliga na configuração; vem ligada.
- **Começo e partida:** cada jogador começa com 5 moedinhas e ganha 2 ao passar pela partida.
- **Lugar livre:** ✔ compra, ✖ não compra.
- **Próprio lugar:** não acontece nada.
- **Lugar de um amigo:** paga ao dono: 1 moedinha nos modos de voltas e tempo, o preço do lugar
  no modo sem moedinhas. **Em todos os modos**, quem não tem moedas suficientes vende ou dá lugares
  para pagar; se nem assim consegue, sai do jogo na hora (os lugares dele voltam para a cidade).
- **Cartas ruins** ficam mais leves: perde só o que tem. Sem moedinha, escapa.
- **Casas especiais:**
  - *Trampolim:* pula 2 casas.
  - *Presente:* a criança toca num amigo, que ganha 1 moedinha.
  - *Dança:* todo mundo dança e quem caiu ganha 1 moedinha.
- **Fim da partida** (escolha do adulto):
  - *Por voltas* (padrão 3): quem completa as voltas "chega", com o peão parado na partida e uma
    comemoração, e espera os amigos. Acaba quando todos chegam.
  - *Por tempo:* sem limite de voltas; quando o tempo acaba, termina a rodada e acaba.
  - *Sem moedinhas* (padrão, no centro da tela): sem limite de voltas. Quem não tem moedas suficientes **vende lugares ao banco**: recebe o preço, paga e fica com a
    sobra. O jogo já deixa marcada (com estrela) a combinação mais barata que paga a dívida; a criança
    pode trocar, mas só escolhe enquanto ainda falta: quando o escolhido já paga, os outros lugares
    travam (ninguém vende tudo sem precisar).

    Se moedas + lugares não cobrem a dívida, a criança **sai na hora**, com uma cena alegre ("jogou
    muito bem, agora vai torcer!"). Os lugares dela voltam a ficar livres, ela fica inativa no
    placar e some do tabuleiro. Vence quem sobrar. O dinheiro continua entrando normalmente (+2 na
    partida, cartas), então uma partida pode ficar longa; o adulto pode sair pelo menu e a partida
    fica salva.
- **Vencedor:** no modo "Sem moedinhas", quem sobrar. Nos outros modos, quem tiver mais moedinhas,
  contando os lugares comprados pelo preço. Empate tem mais
  de um vencedor. Há uma festa de fim de jogo e depois cada bichinho sobe numa torre de moedas; o
  vencedor ganha coroa e todos ganham estrelinha.
- **Telas:** o jogo ocupa a tela toda deitada (PC, tablet ou celular), com uma margem de segurança
  nas quatro bordas da partida (telas curvas e cantos arredondados não cortam nada). Em pé, pede
  para girar o aparelho.

## Memória da Vila

O jogo da memória de sempre, com as coisas da Vila. As duas cartas do par são **iguais**
(morango com morango, carrossel com carrossel): cada figura aparece em um par só, e não há número
nenhum — o que a criança treina é lembrar onde viu a figura.

- Tabuleiro de **12, 18 ou 24 cartas** (a escolha da configuração), todas viradas para baixo.
- Na vez, a criança vira duas cartas. **Par**: as duas ficam viradas para cima com o bichinho
  dela no cantinho, ela ganha um ponto e **joga de novo**. **Não é par**: as duas ficam à mostra
  um tempinho (todo mundo decora) e voltam para baixo; a vez passa.
- Todo mundo vê a mesma mesa, na hora: em rede, a carta que um vira aparece virada em todos os
  aparelhos.
- O computador lembra só parte do que apareceu (quanto menor o tabuleiro, menos ele lembra) e
  ainda erra de propósito ~10% das vezes em que sabe o par — dá para ganhar dele.
- Acaba quando o tabuleiro esvazia; vence quem tem mais pares (empate: todos esses).

## Cozinha da Vila

Uma lanchonete de bichinhos. **Cada criança tem a sua cozinha e o seu freguês**: ninguém espera a
vez de ninguém, e uma criança de 4 anos não fica parada esperando uma de 7. No fim do tempo, vence
quem atendeu mais fregueses (empate: todos esses).

- **Nada é montado por partes.** Cada coisa do balcão já vem pronta: o lanche, o prato feito
  (arroz, feijão e bife), a fatia de pizza, os nuggets, a batata, o prato de salada, o suco, o
  leite, o sorvete, o bolo, o biscoito e o morango. A criança só pega ou esquenta.
- O freguês senta no balcão e mostra num balão o que quer — **só figuras**, de 2 a 4 coisas
  (a escolha da configuração). O pedido é sempre um **combo que faz sentido**: no máximo um prato
  principal, um acompanhamento, uma bebida e uma sobremesa — nunca dois sucos nem coisas soltas.
  A ordem de pegar não importa; o que já está pronto fica apagadinho no balão e ganha um tiquinho
  verde. **Não tem bandeja na tela**: o balão do freguês é o único lugar de olhar.
- **Coisa fria** (salada, sorvete, bolo, biscoito, morango): é só tocar e ela já fica pronta.
  **Lanche, prato feito, pizza, nuggets e batata** vão para a **chapa**; **suco e leite** vão para
  a **torneira**: a criança **segura o dedo** no botão e a comida vai esquentando (ou o copo vai
  enchendo) enquanto uma barrinha mostra o ponto. Soltou cedo, está frio; esqueceu, queima — nos
  dois casos é só fazer outro, sem perder ponto nenhum.
- Tocar numa coisa que o freguês não pediu não tira nada: é só um "ops" e o botão balança.
- **A entrega é sozinha**: assim que o último item do combo fica pronto aparece um **✓ verde** do
  lado do freguês, ele leva o pedido e já chega outro. Não tem sino nem botão de entregar.
- **A fila de fregueses é a mesma para todo mundo**: o freguês nº 1 pede a mesma coisa em todos os
  aparelhos, o nº 2 também, e assim por diante. Ninguém sai na frente por ter pegado um pedido
  mais fácil.
- O freguês tem paciência (uma barrinha embaixo dele). Quando acaba, ele vai embora **sem bronca
  nenhuma** e chega outro na hora — e é o próximo da mesma fila.
- A rodada dura 90 a 110 s, conforme o nível. O computador cozinha num ritmo de criança (uns 6
  fregueses por rodada, medido no jogo rodando), às vezes tira a comida crua e de vez em quando
  deixa queimar — dá para ganhar dele.
- Em rede, todo mundo vê em cima como vão as cozinhas dos amigos, na hora.

## Dominó da Vila

É o dominó de sempre: casar o número da ponta. São as **28 peças de verdade**, de 0|0 a 6|6 —
nada de jogo reduzido. As bolinhas ficam arrumadas como num dado e cada número tem a sua cor, então
a criança casa olhando, sem precisar contar. Virar a peça **gira as bolinhas junto**, como acontece
na mão: o 6 em pé são duas colunas de três, e deitado são duas fileiras de três. A metade vazia é
vazia mesmo — no dominó de verdade o branco é só branco.

- São sempre as **28 peças**, e são **7 pedras para cada um** — em dois, em três ou em quatro,
  como no dominó de mesa. O que sobra fica num montinho de peças viradas para baixo, para comprar:
  14 peças em dois, 7 em três e **nenhuma em quatro**, porque aí as 28 vão todas para as mãos.
  Jogando em quatro não existe compra: quem não tem peça que case passa a vez, e pronto.
- O nível **não mexe nas peças nem nas regras**, só na ajuda — e por isso aqui são **dois**, não
  três: em *Com ajuda* o jogo acende as peças que dá para jogar; em *Olho vivo* a criança acha
  sozinha. Peça de dominó só tem bolinha: nada de algarismo escrito, que dominó de verdade não tem.
- Na vez, toca numa peça da mão que **case com uma das duas pontas** da mesa. Se ela couber nas
  duas, aparece um **lugar pontilhado amarelo em cada ponta**: é só tocar no lado que quiser.
- Peça que não casa balança e as duas peças das pontas piscam, para comparar. Nada de bronca.
- Sem peça que sirva, toca no **montinho** e compra 1, quantas vezes precisar. Monte vazio e nada
  que sirva: aparece a **seta de passar a vez**.
- O carretão (os dois lados iguais) entra **atravessado** na mesa, como no dominó de verdade.
- Na mão as peças ficam **em pé**, como se segura numa mesa de verdade — assim ocupam metade da
  largura e a mão não toma a tela toda. Na mesa elas ficam deitadas, alinhadas com a fila, e só a
  bucha entra atravessada.
- A mesa é uma **cobrinha**, igual à da mesa de verdade: a fila não estica para sempre. Chegou na
  beirada, ela **faz a curva** — a peça da curva fica **em pé**, encostada pela metade de cima na
  fila que acaba e pela de baixo na fila que começa, e é ela que liga uma fila na outra. Na fila de
  volta a peça é **espelhada**, senão quem olha veria números diferentes se tocando. As peças só
  encolhem quando a cobrinha inteira não cabe mais, e aí elas **escorregam** para o lugar novo em
  vez de pular ([src/games/domino/ui/mesa.ts](src/games/domino/ui/mesa.ts)).
- A bucha **nunca fica em pé ao lado da peça da curva**, que também fica em pé: se ela calha de
  ser a última da fila, é **ela** que faz a curva. Assim a bucha continua atravessada em relação
  às peças de números diferentes dos dois lados dela, que é a regra do dominó de mesa.
- A cobrinha **mede o espaço que a mesa tem de verdade**, em vez de confiar nos 128rem do
  desenho: numa tela mais comprida que 160×100 (um tablet deitado) a mesa sobra dos lados, e sem
  isso a cobrinha se arrumaria numa caixa menor e ficaria torta. O tamanho de 1 rem sai de uma
  **reguinha invisível** desenhada na tela (`.dm-regua`) — perguntar o `font-size` da raiz não
  serve, porque o navegador do Android às vezes aumenta a fonte sozinho e devolve outro número.
- Peça comprada **vem voando** do montinho até o lugar dela na mão, e a peça jogada vem voando de
  quem jogou até a mesa. Ela voa **já casada**: com os números na ordem em que a mesa vai desenhar
  (a fila que anda para a esquerda vira a peça). Antes ela voava na ordem crua e pousava casando
  errado, virando só depois de encostar — parecia que a jogada tinha sido ruim. O lugar fica vazio até ela chegar — nada de peça surgindo do nada, nem de
  peça aparecendo duas vezes. Ela sai **pequena** e vai crescendo até o tamanho que vai ter quando
  pousar: no ar ela nunca fica maior que as peças que já estão na mesa.
- Vence a rodada quem **bater** (acabar as peças). Se todo mundo passar em seguida, a mesa travou:
  vence quem tiver **menos bolinhas** na mão (empate: todos esses).
- Mesa travada, a tela **abre a mão de todo mundo**: as peças viram para cima uma atrás da outra
  e cada mão mostra a **soma das bolinhas** num balão, da menor soma para a maior, e a coroa vai
  para quem tem menos. Ninguém precisa acreditar num ganhador que apareceu do nada — a conta fica
  à vista, e a janela fica no ar um tempão para dar para conferir. A **bucha de branco** (0|0)
  soma **zero**: ela vale o que mostra, que é nada; aqui não tem essa de valer dez.
- Cada rodada vencida é uma coroa. Leva a partida quem **juntar primeiro** as vitórias combinadas
  (1, 3 ou 5): são vitórias **de cada um**, e não um número fixo de rodadas — com 3 combinadas,
  joga-se rodada atrás de rodada até alguém fazer 3.
- **Quem ganha a rodada abre a próxima**, como no dominó de mesa. Só a primeira rodada da partida
  é sorteada. Deu empate na mesa travada? Abre o primeiro dos empatados contado a partir de quem
  tinha aberto a rodada que acabou, para a vez andar em vez de voltar sempre para o mesmo.
- Em "Com ajuda" o jogo **acende as peças que dá para jogar** (o mesmo anel amarelo do Bicho
  Baralho); em "Olho vivo" a criança acha sozinha.
- **De quem é a vez** aparece em todos os aparelhos, igual ao Bicho Baralho: o painel do bichinho
  da vez cresce, ganha o anel amarelo e uma seta grande apontando para ele.
- O computador solta primeiro as peças mais pesadas e, quando a peça cabe nas duas pontas, deixa
  aberto o número que ele mais tem na mão.
- Quem sai no meio da partida **devolve as peças dele para o monte**: quem ficou volta a ter o que
  comprar, e a rodada segue.

## Jogar em rede (mesmo Wi-Fi)

Um aparelho com o app cria a sala (qual jogo, as regras, nome e senha opcional, passo a passo) e os
outros entram pela lista de salas, que aparece sozinha. Os cinco jogos da coleção jogam em rede.
A versão da rede é a 4: um aparelho com o app antigo não
entra numa sala nova (aparece o aviso de versão). Só pelo app (o navegador do PC não joga em rede). Cada um escolhe nome,
bichinho e cor (sem repetir cor) e o primeiro da lista escolhe as regras — **tocando nos botões de
regra da sala de espera**, que abrem a mesma pergunta do passo a passo e valem na hora para todos.

**Começar é combinado:** quem manda na sala toca em *Começar* e a pergunta aparece em todos os
aparelhos (✔ vamos / ✖ agora não). Quem cancela faz aparecer um avisinho em todas as telas
("fulano cancelou"), que some sozinho. Quando todos confirmam, vem a contagem **3, 2, 1** com os
bichinhos dançando, e a partida abre junto em todo mundo. Chegou gente nova no meio do pedido? Ele
cai sozinho (ela também precisa escolher o bichinho).

**Quem sai pode voltar:** a vaga fica guardada e o computador joga por ele até ele voltar — é só
abrir o app e tocar em **Voltar para a sala** (vale também para quem caiu do Wi-Fi ou fechou o app
sem querer). Quem não estava na partida quando ela começou não entra no meio. Quem criou a sala
pode sair que ela não cai. Quem começa a partida é sorteado, pulando quem já começou. Detalhes em [docs/ANDROID.md](docs/ANDROID.md#5-jogar-em-rede-mesmo-wi-fi).

Para testar no PC sem aparelhos: abra `http://localhost:5173/?lan=dev` em duas ou mais abas. Cada
aba vira um "aparelho" e as salas aparecem entre elas.

Código: `src/net/` (protocolo, anfitrião, cliente, transporte) e
`android/.../LanPlugin.java` (servidor WebSocket + anúncio/procura por NSD).

## Sair do jogo

Na tela inicial, a porta no canto de cima fecha o app (pergunta antes: ✖ / ✔). No navegador do PC
ela não aparece.

## Bateria e desempenho

- 30 s sem nenhum toque, os enfeites em loop (nuvens, bichinhos balançando, piscadas, dados
  "chamando") param onde estão e voltam no primeiro toque. O jogo em si nunca para.
- O áudio dorme depois de alguns segundos de silêncio e quando o app é minimizado, e acorda
  sozinho no próximo som. Os efeitos reaproveitam um único ruído em vez de criar um novo a cada som.
- A busca de salas Wi-Fi para assim que a tela "Jogar em rede" fecha (por qualquer caminho) e pausa
  com o app minimizado (volta sozinha ao abrir de novo).
- No Android, a tela fica acesa só na partida, na sala de espera, no fim da partida e enquanto se
  está numa sala; nos menus, ela apaga no tempo normal do aparelho.
- Em celulares e tablets de 90/120/144 Hz, o jogo pede 60 Hz enquanto está aberto (fica igualmente
  liso para um jogo de tabuleiro e esquenta menos).

## Sem narração

O jogo não tem voz: foi retirada porque, em rede, quem estava com a voz ligada ficava mais lento e
a partida saía de sincronia. Tudo é mostrado com ícones, cores e números, com sons de efeito.

## Menu do adulto

A tela inicial tem só os cartões dos jogos e o "Jogar em rede": o cadeado da área do adulto e o
botão **Continuar** saíram (pedido do usuário), e com eles a partida salva do tabuleiro.

Durante a partida, **segure a engrenagem** do canto por **3 segundos** (um anel verde mostra o
tempo; um toque rápido só mostra a dica): lá dá para ligar/desligar os sons e sair para o início.
Sair de uma partida contra o computador acaba com ela; em rede, a vaga fica guardada.

O botão **Histórico** também não está na tela inicial. As partidas continuam sendo registradas
(jogo, placar, vencedor) e a tela `src/ui/screens/history.ts` continua no código.

## Personagens

São 12 bichinhos: Leãozinho, Raposinha, Passarinho, Sapinho, Dininho, Pinguim, Elefantinho,
Porquinho, Coelhinho, Gatinho, Cachorrinho e Ursinho. Cada criança escolhe o **bichinho** e depois
uma das **cores que fazem sentido para ele** (tons pastel). O bicho pode repetir; a cor nunca
repete na partida, porque é ela que marca bandeirinha, dados e peão.

| Bichinho | Cores |
|---|---|
| Leãozinho | baunilha, areia, pêssego, leite |
| Raposinha | pêssego, morango, leite, nuvem |
| Passarinho | morango, céu, baunilha, menta, água, pêssego, chiclete, lavanda |
| Sapinho | menta, água, céu, baunilha, morango |
| Dininho | menta, água, céu, lavanda, pêssego, baunilha |
| Pinguim | preto, céu, nuvem |
| Elefantinho | nuvem, leite, céu |
| Porquinho | chiclete, chocolate, preto |
| Coelhinho | leite, nuvem, chocolate, areia, preto |
| Gatinho | nuvem, preto, leite, pêssego, areia, chocolate |
| Cachorrinho | areia, chocolate, leite, preto, nuvem, baunilha |
| Ursinho | chocolate, leite, preto, areia |

(Editável em `src/art/palette.ts`, em `ANIMAL_COLORS`.)

Os bichinhos piscam sozinhos, acenam quando é a vez deles e comemoram do seu jeito ao comprar,
ganhar moedinhas, receber aluguel, tirar dupla e chegar:

| Bichinho | Comemoração |
|---|---|
| Leãozinho | sacode a juba |
| Raposinha | dá um giro |
| Passarinho | voa batendo as asas |
| Sapinho | dá um pulão |
| Dininho | pisa forte |
| Pinguim | rebola e bate as asinhas |
| Elefantinho | balança a cabeça |
| Porquinho | quica |
| Coelhinho, Gatinho, Cachorrinho, Ursinho | braços para cima e pulinhos |

No fim, o vencedor comemora sem parar em cima da torre de moedas.

## Onde editar

| O quê | Arquivo |
|---|---|
| Jogos da coleção (nome, cor e desenho do cartão, pronto/em breve) | `src/games/catalog.ts` |
| Dificuldades (nome, até quanto, mostra o número) | `src/games/ids.ts` |
| Contrato dos jogos novos (motor, tela por jogador, prazos, computador) | `src/games/types.ts`, `src/games/registry.ts` |
| Bicho Baralho: regras e tempos (cartas de ação, campainha) | `src/games/baralho/engine/engine.ts` |
| Bicho Baralho: computador (qual carta jogar, cor do coringa, ~10% esquece a campainha) | `src/games/baralho/engine/bot.ts` |
| Bicho Baralho: desenho das cartas e bichinho de cada cor | `src/games/baralho/ui/cards.ts` |
| Bicho Baralho: tela da partida | `src/games/baralho/ui/screen.ts` |
| Memória: regras, tamanho do tabuleiro e tempos | `src/games/memoria/engine/engine.ts` |
| Memória: computador (quanto ele lembra, ~10% de erro) | `src/games/memoria/engine/bot.ts` |
| Memória: figuras das cartas (quais e como são desenhadas) | `src/games/memoria/ui/cards.ts` |
| Memória: tela da partida | `src/games/memoria/ui/screen.ts` |
| Dominó: regras (peças, mão, compra, mesa travada, vitórias) | `src/games/domino/engine/engine.ts` |
| Dominó: a contagem das mãos abertas na mesa travada | `src/games/domino/ui/screen.ts` (`contagem`) |
| Dominó: computador (que peça soltar e em que ponta) | `src/games/domino/engine/bot.ts` |
| Dominó: desenho das peças e cor de cada número | `src/games/domino/ui/art.ts` |
| Dominó: a cobrinha da mesa e o tamanho das peças | `src/games/domino/ui/mesa.ts` |
| Dominó: tela da partida | `src/games/domino/ui/screen.ts` |
| Carrossel de cartões da tela inicial (giro sem fim, setas, bolinhas) | `src/ui/screens/carousel.ts` |
| Quem começa a partida (sorteio sem repetir) | `src/engine/starter.ts` |
| Sala de espera (lugares, botões de regra, confirmar e contagem 3, 2, 1) | `src/ui/screens/lobby.ts` |
| Perguntas de regra da sala de espera | `src/ui/screens/rule-edit.ts`, `src/ui/screens/options.ts` |
| Confirmação de todos e contagem (lado do anfitrião) | `src/net/host.ts` (`askStart`), `src/net/protocol.ts` (`COUNTDOWN_MS`) |
| Pódio e menu do adulto dos jogos novos | `src/games/ui/shared.ts` |
| Arrumação "tipo dado" de 1 a 9 desenhos | `src/games/pips.ts` |
| Casas do tabuleiro (nome falado, preço, ordem) | `src/data/board.ts` |
| Cartas (frase, efeito, ilustração) | `src/data/cards.ts` |
| Personagens (nome, cor natural) | `src/data/characters.ts` |
| Cores dos jogadores e repintura | `src/art/palette.ts` |
| Ilustrações (SVG em código) | `src/art/*.ts` |

Galeria de toda a arte (só em desenvolvimento): http://localhost:5173/gallery.html

## Estrutura

- `src/engine/`: motor de regras puro (estado + ação → novo estado + eventos), sem DOM, com testes.
  Os dados entram prontos na ação `roll` (a tela sorteia; o motor só aplica).
- `src/ui/`: telas em DOM/SVG. A tela de jogo despacha ações e "encena" os eventos com pulos,
  moedas voando e cartas.
- `src/audio/`: sons sintetizados (Web Audio, sem arquivos).
- `src/storage/`: camada única de armazenamento: localStorage com try/catch no navegador,
  Capacitor Preferences no app Android.
- `src/engine/bot.ts`: decisões do computador (testadas).
- `src/games/`: jogos novos da coleção. Cada um tem `engine/` (motor puro e determinístico por
  semente, com o computador e testes Vitest) e `ui/` (tela). O anfitrião da sala (`src/net/host.ts`)
  roda qualquer um pelo contrato de `src/games/types.ts`: manda a cada aparelho só o que ele pode ver,
  controla os prazos e joga pelo computador. O "sozinho" é a mesma coisa numa sala local.

**Por que DOM/SVG e não Canvas:** a arte vetorial fica nítida em qualquer resolução, os botões grandes
recebem toque nativo e as animações em CSS são leves, sem engine pesada.
