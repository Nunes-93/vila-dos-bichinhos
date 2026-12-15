# Vila dos Bichinhos no Android (tablet e celular)

O app se chamava Vila das Moedinhas (hoje o nome do jogo de tabuleiro). A identidade interna do app
(`br.com.viladasmoedinhas.app`) continua a mesma, então o APK novo instala por cima do antigo e
mantém a partida salva e o nome das crianças.

O app é o mesmo jogo do PC, empacotado com Capacitor:

- deitado, girando entre as duas posições deitadas;
- tela cheia, sem as barras do sistema;
- a tela fica acesa durante a partida e nas salas (nos menus, apaga no tempo normal do aparelho);
- usa a rede **só para jogar com aparelhos do mesmo Wi-Fi** (o Android chama essa permissão de
  "internet"); o jogo nunca acessa a internet.

O botão "voltar" do Android não sai da partida, para a criança não fechar sem querer. O adulto sai
pelo cadeado.

## 1. Instalar no Galaxy Tab S9 (ou num celular Android)

Arquivo: `apk\vila-das-moedinhas-debug.apk` (cerca de 5 MB).

1. **Copie o APK para o tablet.**
   - Pelo cabo USB: ligue o tablet no PC; no tablet, toque na notificação "USB" e escolha
     **Transferir arquivos**. No PC, abra *Galaxy Tab S9 > Armazenamento interno > Download* e cole o
     APK.
   - Sem cabo: mande o arquivo para você mesmo pelo Google Drive, Quick Share ou e-mail e baixe no
     tablet.
2. No tablet, abra o app **Meus Arquivos** > **Downloads** e toque em `vila-das-moedinhas-debug.apk`.
3. Se aparecer *"Por segurança, seu tablet não tem permissão para instalar apps desconhecidos desta
   fonte"*:
   1. toque em **Configurações**;
   2. ative **Permitir desta fonte**;
   3. volte e toque em **Instalar**.
4. Se o **Play Protect** avisar que o app é desconhecido, toque em **Mais detalhes** e depois em
   **Instalar mesmo assim**. Isso acontece porque o app não veio da Play Store.
5. Pronto: o ícone do Leãozinho na moeda aparece na tela inicial.
6. (Opcional, recomendado) Desligue a permissão de novo: *Configurações > Aplicativos > ⋮ > Acesso
   especial > Instalar apps desconhecidos > Meus Arquivos > desligar*.

### Teste em modo avião

Ligue o modo avião e jogue uma partida inteira. Feche o app no meio, pelo botão de apps recentes,
reabra e toque em **Continuar**: a partida deve voltar igual.

### Atualizar o app depois

Instalar um APK novo por cima **mantém** o nome, o histórico e a partida salva, desde que o APK venha
**do mesmo lugar**: sempre deste PC, ou sempre do GitHub Actions. Cada lugar assina o APK com uma chave
de teste diferente. Se o Android disser que o app "não é compatível" ou que há "conflito de pacote",
é preciso desinstalar o antigo antes, e isso apaga os dados do jogo.

## 2. Gerar o APK de novo neste PC (um comando)

```powershell
npm run android:apk
```

O resultado fica em `apk\vila-das-moedinhas-debug.apk`. O script usa o JDK 21 de
`%LOCALAPPDATA%\Programs\jdk-21` (já instalado aqui) e o Android SDK de
`%LOCALAPPDATA%\Android\Sdk`.

O Gradle do Android não aceita acentos no caminho ("Programação"). Por isso o script cria uma
letra de unidade temporária (`subst V:`) e a remove no fim.

## 3. Compilar pelo Android Studio

1. Instale o **Android Studio**, que já traz o JDK.
2. **Caminho sem acento:** copie o projeto para uma pasta sem acentos (por exemplo
   `C:\dev\vila-das-moedinhas`), ou crie uma letra de unidade:
   `subst V: "E:\Programação com IA\game_infantil"`.
3. No terminal, dentro do projeto: `npm install` e depois `npm run android:sync`.
4. No Android Studio: **File > Open** e escolha a pasta `android` do projeto. Espere o "Gradle
   sync" terminar.
5. **Build > Build App Bundle(s) / APK(s) > Build APK(s)**. O APK sai em
   `android\app\build\outputs\apk\debug\app-debug.apk`.
6. Para rodar direto no tablet pelo cabo:
   1. ative as *Opções do desenvolvedor* (toque 7 vezes em *Configurações > Sobre o tablet >
      Informações do software > Número de compilação*);
   2. ative a *Depuração USB*;
   3. conecte o cabo e clique em ▶ **Run**.

Sempre que mudar o jogo, rode `npm run android:sync` antes de compilar de novo.

## 4. Compilar no GitHub (sem instalar nada no PC)

O arquivo `.github/workflows/android-apk.yml` faz tudo na nuvem do GitHub:

- roda os testes;
- faz o build;
- compila o APK.

1. Crie um repositório no GitHub (pode ser privado) e envie o projeto. A pasta `node_modules` não vai.
2. A cada envio para a branch `main`, ou em **Actions > APK Android > Run workflow**, o APK é
   compilado.
3. Ao terminar, abra a execução e baixe o artefato **vila-das-moedinhas-apk**. É um `.zip` com o
   `app-debug.apk` dentro.

## Observações

- O APK é de **debug**: serve para instalar e testar em casa. Para publicar na Play Store, é preciso
  um APK/AAB de **release**, assinado com uma chave própria; isso não foi feito.
- O ícone e a tela de abertura são gerados a partir da arte do jogo por `brand.html`. Para refazê-los,
  com o `npm run dev` rodando, use o script de captura descrito no código (`src/dev/brand.ts`).

## 5. Jogar em rede (mesmo Wi-Fi)

Todos os aparelhos precisam ter **a mesma versão do app** (a rede está na versão 3; um app antigo
recebe o aviso de versão e não entra).

Todos os aparelhos precisam estar **no mesmo Wi-Fi**. Na tela inicial, toque em **Jogar em rede**.

- **Criar uma sala (no tablet ou celular):** toque em **Criar sala** e responda, uma pergunta por
  tela: qual jogo (Vila das Moedinhas, Bicho Baralho, Memória da Vila ou Cozinha da Vila; nos novos, o nível, o tamanho do tabuleiro ou do pedido, e no Bicho Baralho as rodadas), como o jogo acaba, quantas voltas ou quanto tempo (se for o caso), se dados iguais jogam de
  novo e o aluguel. Por último, o nome da sala e, se quiser, uma senha só de números. Este aparelho
  vira o "servidor" da sala.
- **Entrar:**
  - as salas aparecem sozinhas na lista. Toque na sala e, se pedir, digite a senha;
  - só pelo app (tablet ou celular): o navegador do PC não joga em rede.
- **Na sala de espera:**
  - cada um escolhe nome, bichinho e cor **no próprio aparelho**; a cor nunca se repete;
  - as regras escolhidas por quem criou aparecem num resumo pequeno; o primeiro da lista (com a
    coroa) toca em **Começar**;
  - o nome só é confirmado quando a pessoa termina de digitar (OK do teclado ou toque fora).
- **Lista de salas:** cada sala mostra quem já entrou e a contagem (ex.: "2/4"). Cabem **4 por
  sala**: cheia aparece com o selo "Cheia" e não deixa entrar; partida em andamento aparece com
  "Já começou".
- **Só no mesmo Wi-Fi:** de outra casa não dá, porque isso exigiria um servidor na internet.
- **Depois de começar, ninguém novo entra.**
- **Caiu ou fechou o app sem querer:** o computador joga por ele (selinho de robô no placar) e:
  - se o Wi-Fi só oscilou, o app reconecta sozinho ("Reconectando…");
  - se o app foi fechado, ao abrir de novo a tela inicial mostra **Voltar para a sala** (e, na
    lista, a sala mostra **Voltar para a partida**). A criança volta para a mesma vaga, com as
    mesmas moedas e lugares, e o robô sai.
- **Fim da partida:** quem cuida da sala pode tocar em **Jogar de novo** (todos voltam para a sala
  de espera) ou na casinha (a sala fecha para todos).
- **Sair:** segure a engrenagem 3 s > casinha. Quem sai **perde tudo**, os lugares dele voltam para a
  cidade e a partida continua para os outros. Quando sobra um só, ele vence.
- **Quem criou a sala também pode sair**, e a sala não morre: ele perde tudo como qualquer um,
  mas o aparelho dele continua cuidando da sala e fica assistindo. Por isso **esse aparelho não
  pode ser fechado** enquanto os outros jogam. Para encerrar para todos, use **Fechar a sala**.

Se a sala não aparecer na lista:
- confira se é o mesmo Wi-Fi;
- alguns roteadores de visitantes bloqueiam aparelhos de se verem;
- feche e abra o app nos dois aparelhos.
