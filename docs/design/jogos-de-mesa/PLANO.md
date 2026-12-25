# Jogos de mesa nas mesas do mapa — plano de integração

Pedido do dono (09/12/2026, literal): "esse objeto aqui é especial eu quero que ao clicar aqui de para desafiar um jogador ou o própio mestre para um jogo: Xadrez, Damas, Domino e outros jogos classicos, dependendo do jogo da para jogar até 4 pessoas."
Respostas do dono: primeira leva Xadrez, Damas, Dominó; só pessoas (sem computador); "Qualquer mesa."

Domínio: aplicação web em tempo real (host com autoridade na LAN, jogador no navegador). As regras vêm prontas de fora (motor puro em `lib/jogosDeMesa/`); este plano é só a costura no app.

## 1. Entendimento e premissas

- Tocar numa mesa do mapa (jogador ou mestre) abre "Jogar nesta mesa": escolhe o jogo, escolhe os adversários (jogadores conectados e/ou o mestre), manda o convite; todos aceitam → abre a janela do jogo para cada lugar; quem mais estiver na cena pode assistir.
- O host (app do mestre) guarda o estado, valida todo lance pelo motor e manda a cada lugar só `visaoDoLugar(estado, lugar)` (o dominó esconde as mãos dos outros e o monte).
- O player.html é servido pelo próprio host: jogador e host estão sempre na mesma versão, então não há compatibilidade de rede entre versões. A única compatibilidade a cuidar é a do arquivo do mapa.
- O motor ainda está sendo feito em `C:/Users/gedasio.filho/jogos/jogos-de-mesa/exportado/motor/` (hoje só `contrato.ts`, `coordenadas.ts` e `sorteio.ts`). As fatias de host usam um motor de mentira que cumpre o contrato até o motor real chegar.

## 2. Quais objetos são mesa e como ligam

### Lista (de `client/src/lib/mobilia/tipos.ts`)

"Qualquer mesa" = todo tipo cujo id começa com `mesa` ou `mesinha` (19 tipos):

| Tipo | Linha em `tipos.ts` |
|---|---|
| `mesa`, `mesaQuadrada`, `mesaRedonda` | 19-20 |
| `mesaDeCorte` | 51 |
| `mesaDeJogo` (a da foto: tabuleiro, cartas, dados e dois bancos; `pecasNovas.ts:385`, 1,5 x 1,5 casa), `mesaDeSinuca` | 73 |
| `mesaDeInstrumentos` | 88 |
| `mesaDeBanquete`, `mesaDeGuerra` | 103 |
| `mesaDeNavegacao` | 119 |
| `mesaDeQuedaDeBraco` | 125 |
| `mesaDeAutopsia`, `mesaDeLaboratorio` | 174-175 |
| `mesaDeFerro`, `mesaDoCarcereiro` | 185-186 |
| `mesaDeCaixote`, `mesinhaDeCela`, `mesaDePatio`, `mesaComComputador` | 197-199 |

Fora da lista, mas candidatos (pergunta P1): `escrivaninha` (48), `balcao` (22), `balcaoDeTaverna` (125), `toalhaDePiquenique` e `xadrezDeJardim` (132), `pebolim` (135). Excluído de propósito: `centroDeMesa` (177, é o enfeite em cima da mesa), `pecaDeXadrez` (203).

### Liga sozinho ou por chave? Recomendação: sozinho, sem chave

- Toda mesa da lista oferece jogos, sem campo novo no objeto. É o que o dono disse ("Qualquer mesa") e não muda o `map.json`.
- Consequência boa: nada muda no formato. A guarda de `lib/versaoDoFormato.ts` (`VERSAO_DO_FORMATO_DO_MAPA = 1`, linha 15; `usaCampoDoFormato1`, linha 21) fica intocada, e a 0.6.32 abre e grava os mesmos mapas sem perder nada.
- A lista mora num arquivo só, novo: `client/src/lib/mesasDeJogo.ts` com `TIPOS_DE_MESA_DE_JOGO` (um `Set`) e `ehMesaDeJogo(prop)` (`prop.mobilia` na lista, e não `item`). Tirar ou pôr um tipo é uma linha.
- Rejeitado: chave por objeto ("Mesa de jogos" liga/desliga na ficha). Exige campo novo, `versaoDoFormato` 2 e a regra de perda na versão antiga; o dono não pediu. Se um dia precisar de "esta mesa não", entra como opção de desligar (`semJogosDeMesa: true`) com formato 2, e só então.
- Mesa oculta para jogadores (`secret`) ou fora da visão não chega ao recorte (`lib/fogFilter.ts`), então não se toca: nada a fazer.

## 3. Fluxo do clique

### Na tela do jogador

Hoje o toque num objeto do mapa passa por `player/PlayerView.tsx`: a ordem do toque está em 5960-5995 (papel, ficha de outro, item no chão, baú/caixa/barril em 5980-5985, porta, nome da Sala). O baú é o molde exato: `objetoAbrivelAtScreen` (3590-3600) acha o objeto sob o dedo com `distanciaAoObjeto` e `DOOR_TAP_TOLERANCE_PX`; a prop `onObjetoAbrir` (472) sobe até `player/main.tsx:2213`, que chama `connection.abrirObjeto` (`player/playerConnection.ts:7482`, via `enviarObjeto` em 4214).

1. **Toque na mesa**: `mesaDeJogoAtScreen` novo em `PlayerView.tsx`, logo depois do baú (depois de 5985) e antes da porta; o mesmo teste de "tem algo tocável" no ponteiro (3708). Prop nova `onMesaTocar(propId)`.
2. `main.tsx` manda `jogoDeMesa.abrir { propId }`. O host confere (abaixo) e responde `jogoDeMesa.mesa`: os jogos com quantos lugares cada um aceita, os colegas que podem ser chamados (nome + referência opaca, nunca playerId) e se o mestre pode ser chamado; se já há partida nessa mesa, a oferta é "Assistir".
3. **Escolher**: cartão "Jogar nesta mesa" (jogo → adversários, com o mestre como opção fixa). No dominó com 4, o cartão mostra as duplas antes de mandar (lugar 0 e 2 contra 1 e 3).
4. `jogoDeMesa.desafiar` → cada convidado recebe `jogoDeMesa.convite` (cartão "Fulano te desafia para Damas — Aceitar / Recusar"); o mestre recebe o mesmo cartão na tela dele.
5. Todos aceitaram → o host chama `comecar(lugares, semente)` e manda `jogoDeMesa.estado` a cada lugar. Alguém recusou, caiu ou o desafiante cancelou → `jogoDeMesa.conviteFechado` a todos, com o motivo em palavras ("Bia recusou").
6. Recusa do host chega como `jogoDeMesa.recusado { motivo: 'longe' | 'indisponivel' | 'ocupado' }` e vira um aviso curto, como o da pesca (`main.tsx:3014-3016`).

Molde da janela: `PescaOverlay` montado em `main.tsx:3179` (estado em `state.pesca`), `FechaduraDoJogador` (2528) e `EmpurrarEstatua` (2988). A janela do jogo entra do mesmo jeito: `state.jogoDeMesa` e `<JanelaDoJogoDeMesa>`, ao lado de 3179.

### Na tela do mestre

- O mestre seleciona a mesa no mapa; a ficha do objeto (`components/livro/FichaDoObjeto.tsx`, bloco `<Fichas>` em 127-139) ganha uma ficha "Jogos de mesa" só quando `ehMesaDeJogo(prop)`: botão "Jogar nesta mesa" (abre o mesmo cartão de escolha, com os jogadores conectados) e, se há partida ali, "Assistir" e "Encerrar partida".
- Convite que chega ao mestre e a janela do jogo dele: componente `components/jogosDeMesa/JogoDeMesaDoMestre.tsx`, montado no `App.tsx` ao lado de `<FechaduraDoMestre />` (3763). Estado numa store pequena `stores/jogoDeMesaDoMestreStore.ts` (molde: `stores/fechaduraDoMestreStore.ts`).
- Sem gesto novo no canvas (o duplo clique de porta em `pixi/PixiCanvas.tsx:9876` fica como está): a ficha é o caminho do mestre.

### A ficha precisa estar encostada na mesa? Recomendação: só a de quem desafia

- Quem desafia (jogador): uma ficha dele encostada na mesa, com a mesma regra do baú: `fichaAlcancaObjeto` (`net/objetoNoHost.ts:79`) com `alcancePeloObjeto(view.map)`, como em `hostSession.ts:10015-10018`. É o que dá sentido a "clicar aqui".
- Convidado: basta estar conectado, jogando (`statusOf === 'playing'`) e na mesma cena. Não precisa andar até a mesa (pergunta P2).
- Mestre: não tem ficha; desafia e é desafiado de qualquer lugar.
- Quem assiste: na mesma cena e com a mesa no recorte dele (encostar não é preciso).

## 4. Rede (host com autoridade)

### Mensagens (módulo novo `client/src/net/protocoloDoJogoDeMesa.ts`)

Prefixo `jogoDeMesa.`; "mesa" sozinho já quer dizer a tela da TV no código (`isTable`, `telaDaMesa`) e confundiria.

Jogador → host:
| Tipo | Campos |
|---|---|
| `jogoDeMesa.abrir` | `propId` |
| `jogoDeMesa.desafiar` | `propId`, `jogo: IdDoJogo`, `convidados: string[]` (referências do `jogoDeMesa.mesa`, mais `'mestre'`), `reqId` |
| `jogoDeMesa.cancelar` | `convite` |
| `jogoDeMesa.responder` | `convite`, `aceito: boolean` |
| `jogoDeMesa.lance` | `partida`, `versao` (inteiro), `indice` (inteiro) |
| `jogoDeMesa.desistir` | `partida` |
| `jogoDeMesa.assistir` / `jogoDeMesa.sair` | `propId` / `partida` |

Host → jogador (sempre a UMA conexão):
| Tipo | Campos |
|---|---|
| `jogoDeMesa.mesa` | `propId`, `jogos[] {id, nome, min, max}`, `convidaveis[] {ref, nome}`, `mestre: boolean`, `emAndamento?: {partida, jogo, nomes[]}` |
| `jogoDeMesa.recusado` | `propId`, `motivo` |
| `jogoDeMesa.convite` | `convite`, `jogo`, `de` (nome), `nomes[]` (na ordem dos lugares) |
| `jogoDeMesa.conviteFechado` | `convite`, `motivo` (texto curto) |
| `jogoDeMesa.estado` | `partida`, `jogo`, `versao`, `lugar: number | null`, `nomes[]`, `vez`, `visao`, `lances?` (só para o lugar da vez), `resultado?` |
| `jogoDeMesa.fim` | `partida`, `resultado` ou `motivo` ("a partida foi encerrada pelo mestre") |

Decisões:
- **Lance por índice.** O host manda ao lugar da vez a lista `lancesValidos(estado, lugar)`; o jogador devolve só o índice e a `versao` do estado que viu. O host recalcula a lista do estado atual, confere `versao` e pega o lance por índice. Assim o parser da rede só lê inteiros (nada de objeto arbitrário do jogador), o motor nunca recebe lixo, e o jogador não precisa do estado inteiro para saber o que pode fazer (no dominó ele não tem). `versao` velha = morre calada (clique duplo, lance atrasado).
- `jogar` "nunca lança", mas o host embrulha em try/catch mesmo assim; `comecar` lança `RangeError` fora de `{min, max}` (`contrato.ts:27`), então o host confere o número de lugares antes.
- **Visão por lugar.** A cada mudança, uma `jogoDeMesa.estado` por conexão: cada lugar com `visaoDoLugar(estado, lugar)`, quem assiste com `visaoDoLugar(estado, null)`. O estado inteiro nunca sai do host.
- **Semente** do dominó vem do host (`randomId` da sessão convertido em número), nunca do jogador.
- Mensagem de partida alheia, fora da vez ou de quem não está nela morre calada (a regra da pesca, `net/pescaNoHost.ts:28-30`).
- Tetos no parser (ids até 64, convidados até 3, índice até 512), no padrão de `protocoloDaDanca.ts:34-50`.

### Onde mora no host (o molde da pesca)

| Peça | Molde a copiar |
|---|---|
| `net/jogoDeMesaNoHost.ts`, puro e síncrono: convites, partidas, lugares (`{tipo:'jogador', playerId} | {tipo:'mestre'}`), quem assiste, saídas `{clientId, msg}` | `net/pescaNoHost.ts` (`criarPescaNoHost`, 142; `SaidaDaPesca`, 34) |
| Criado na sessão | `hostSession.ts:2745` (`criarPescaNoHost({ conexaoDe, randomId })`) |
| Validação do pedido (jogando, cena sem pausa, mesa no recorte DELE, ficha encostada) | `handleObjeto`, `hostSession.ts:9972-10018`, e `pedirPesca`, 10455-10476 |
| Encaminhar as mensagens | `switch` em `hostSession.ts:10709-10714` |
| Reabrir na aba nova (resume) | `hostSession.ts:4997` (`pescaNoHost.entrou`) |
| Queda e expulsão | `hostSession.ts:11760` e `11785` (`caiu`) |
| Comandos do mestre na sessão | `hostSession.ts:12749-12780`; contrato em `net/contratoDaSessao.ts:474` |
| Ponte do mestre | `net/hostBridge.ts:901` (interface), `1990` (`comandoDaPesca`: despacha e avisa o painel), `5542` (implementação); o painel lê por `components/pescaNoPainel.ts:13,35` |

O mestre joga pela ponte, não pela rede: `hostBridge.jogarNaMesa(partida, versao, indice)`, `responderConviteDeMesa`, `desafiarNaMesa`, `desistirNaMesa`, `encerrarPartidaDeMesa`, e `jogosDeMesa()` com aviso `onJogosDeMesaChange` (como `onTiroChange`). A tela do mestre recebe a MESMA visão do lugar dele (no dominó, não vê a mão dos outros na janela).

### protocol.ts tem 2 linhas de outra pessoa (não commitar)

A mudança alheia hoje: em `parsePlayerMessage`, o `case 'batalha.ajuda'` foi movido para depois de `batalha.companions` (`protocol.ts:3983-3986`). A rota nova precisa de 4 inserções em `protocol.ts` (não dá para evitar: o host só encaminha o que `parsePlayerMessage` conhece):

1. `import` junto dos outros (48-49);
2. `| JogoDeMesaPlayerMessage` na união do jogador (depois de 1530);
3. `| JogoDeMesaHostMessage` na união do host (depois de 2483);
4. o bloco `case 'jogoDeMesa.…': return parseJogoDeMesaPlayerMessage(value)` **depois do `tiro` (4034-4038)**, a 50 linhas do trecho alheio, para cair num hunk separado.

Todo o resto (tipos, parsers, tetos) fica no módulo novo. **Como commitar só o nosso:** `git commit -- <caminho>` levaria a troca alheia junto (é o arquivo inteiro), então para `protocol.ts` vale o índice:

```
git diff client/src/net/protocol.ts > <scratchpad>/protocolo.patch
# apagar do patch o hunk "@@ -3980" (o da batalha.ajuda); deixar os 4 nossos
git apply --cached <scratchpad>/protocolo.patch
git diff --cached client/src/net/protocol.ts   # só as 4 inserções
git diff client/src/net/protocol.ts            # ainda mostra a troca alheia
git commit -m "..."                            # SEM pathspec, com o índice conferido antes (git diff --cached --stat)
```

Rejeitado: pôr a rota fora de `protocol.ts` (desvio no `hostBridge` antes do parse): duplicaria o caminho de entrada e quebraria a regra "todo pedido passa por `parsePlayerMessage`".

## 5. Janela, quem assiste, queda e troca de cena

- **Janela do jogador**: sobreposição dentro do `player.html`, como a pesca (`main.tsx:3179`). Fecha com "Minimizar" (a partida continua; tocar na mesa de novo reabre) e tem "Desistir" com confirmação.
- **Janela do mestre**: a mesma moldura dentro do app (não janela do Windows), por cima do mapa, arrastável. Várias partidas ao mesmo tempo: o mestre vê uma lista na ficha da mesa e abre uma de cada vez.
- **Tabuleiros**: React + SVG/CSS (não Pixi): 8x8 e uma fila de pedras não pedem canvas, e assim a janela é testável no jsdom. Toque para escolher a peça, toque no destino destacado (sem arrastar na primeira entrega). Peças e casas de destino vêm de `lances`.
- **Quem assiste**: sim. Qualquer jogador na mesma cena com a mesa no recorte toca e vê "Assistir"; recebe `visaoDoLugar(estado, null)`. O mestre sempre pode assistir. Tela da TV (`telaDaMesa`) fica de fora na primeira entrega (P5).
- **Uma partida por mesa; um jogador numa partida por vez** (como lugar, não como quem assiste). Mesa ocupada recusa com `ocupado` e oferece assistir.
- **Queda**: a partida espera. O lugar fica "caiu, esperando"; ao voltar (`entrou`, como `hostSession.ts:4997`) recebe o estado de novo. O mestre pode "Encerrar partida" a qualquer hora (fim sem vencedor). Expulsão ou "Dispensar" (`MotivoDoEsquecer` `'kick'` e `'esquecido'`, `net/registroDeEstado.ts`) = `desistir` daquele lugar. Convite pendente com o convidado caído = convite fechado.
- **Troca de cena**: a partida não é do mapa; continua (a janela não depende da cena). Começar partida nova exige cena sem pausa (`inPausedScene`, como a pesca); pausa ou congelamento no meio não param a partida (P4).
- **Persistência**: só na memória do host. Fechar o app do mestre perde as partidas; nada vai para o `map.json` nem para a campanha. Recomendado: é o mais simples e casa com "jogo rápido na taverna" (P3).
- **Fim**: `resultado(estado)` não nulo → `jogoDeMesa.fim` a todos (lugares e quem assiste) com o `motivo` do motor ("xeque-mate", "jogo trancado"); a janela mostra quem venceu e "Fechar". A mesa fica livre.

## 6. Arquivos

| Arquivo | Novo/alterado | Dono |
|---|---|---|
| `client/src/lib/jogosDeMesa/*` | cópia do motor, sem mudar nada | `operario` |
| `client/src/lib/mesasDeJogo.ts` (+ teste) | novo | `programador` |
| `client/src/lib/catalogoDosJogosDeMesa.ts` (id → motor; fora da pasta do motor para ela ficar intocada) | novo | `programador` |
| `client/src/net/protocoloDoJogoDeMesa.ts` (+ teste) | novo | `programador` |
| `client/src/net/protocol.ts` | 4 inserções, commit pelo índice | `programador` |
| `client/src/net/jogoDeMesaNoHost.ts` (+ teste) | novo | `programador` |
| `client/src/net/hostSession.ts`, `contratoDaSessao.ts`, `hostBridge.ts` (+ `hostSession.jogoDeMesa.test.ts`) | alterados | `programador` |
| `client/src/minigames/mesa/` (`JanelaDoJogoDeMesa`, `TabuleiroXadrez`, `TabuleiroDamas`, `MesaDeDomino`, `EscolhaDoJogo`, `CartaoDeConvite`, css) | novo | `programador-frontend` |
| `client/src/player/PlayerView.tsx`, `player/main.tsx`, `player/playerConnection.ts` | alterados | `programador-frontend` |
| `client/src/components/livro/FichaDoObjeto.tsx`, `components/jogosDeMesa/JogoDeMesaDoMestre.tsx`, `stores/jogoDeMesaDoMestreStore.ts`, `App.tsx` (1 linha) | alterados/novos | `programador-frontend` |
| `client/e2e/jornada-jogo-de-mesa.spec.ts` | novo | `testador` |

## 7. Fatias (cada uma testável sozinha)

Testes: no máximo 2 por caso; uma jornada só de cliques no fim.

| # | Fatia | Dono | Depende de | Testes (aceite) |
|---|---|---|---|---|
| F0 | Copiar o motor para `lib/jogosDeMesa/` sem mudar nada; `catalogoDosJogosDeMesa.ts` | `operario` | motor pronto | `rtk proxy npx tsc --noEmit` limpo; 1 teste: o catálogo tem os 3 ids com os lugares certos |
| F1 | `lib/mesasDeJogo.ts` | `programador` | — | 2: `mesaDeJogo` é mesa; `cadeira` e `centroDeMesa` não |
| F2 | `protocoloDoJogoDeMesa.ts` + 4 inserções em `protocol.ts` (commit pelo índice, §4) | `programador` | só `contrato.ts` | 2: mensagem válida passa por `parsePlayerMessage`; índice negativo/string e convidados demais voltam `null` |
| F3 | `jogoDeMesaNoHost.ts` puro, com motor de mentira (contrato cumprido, 2 lugares, lance = número) | `programador` | F2 | por caso, até 2: convite → todos aceitam → `estado` a cada lugar; recusa fecha o convite para todos; lance fora da vez ou `versao` velha morre calado; desistir/expulsão dá `fim` |
| F4 | Costura no host: `handleJogoDeMesa` em `hostSession.ts`, `entrou`/`caiu`, comandos do mestre em `contratoDaSessao.ts` e `hostBridge.ts` | `programador` (o mesmo de F3, em sequência: mesmo sistema) | F3 | 2: ficha longe → `recusado 'longe'`; jogador desafia o mestre, mestre aceita pela ponte e joga um lance pela ponte |
| F5 | Tabuleiros e moldura em `minigames/mesa/` (componentes puros: recebem `visao`, `lances`, `onLance(indice)`) | `programador-frontend` (com `emil-design-eng` + `frontend-design`) | F0 (tipos da visão) | 2 por tabuleiro: toque na peça destaca os destinos de `lances`; toque no destino chama `onLance` com o índice certo. Dominó: só a mão do lugar aparece |
| F6 | Jogador: toque na mesa, cartão de escolha, convite, janela, recusas | `programador-frontend` | F2, F4, F5 | 2: toque na mesa manda `jogoDeMesa.abrir`; `jogoDeMesa.estado` abre a janela |
| F7 | Mestre: ficha "Jogos de mesa", convite e janela do mestre | `programador-frontend` (2º, arquivos disjuntos de F6) | F4, F5 | 2: a ficha aparece só em mesa; "Jogar nesta mesa" chama `desafiarNaMesa` |
| F8 | Motor real no lugar do de mentira (troca no catálogo) + 1 teste por jogo no host com o motor real (dominó a 4: a visão de cada lugar não tem a mão dos outros) | `programador` | F0, F4 | 3 testes (1 por jogo) |
| F9 | Jornada só de cliques (mestre + Bia pela LAN de mentira) | `testador` | tudo | 1 jornada, ver abaixo; depois `verificador-realidade` item por item contra o texto do pedido |

**Paralelo (no máximo 3 escritores, arquivos disjuntos, direto na main):**
- Onda A: F1+F2 (`programador`) ‖ F5 (`programador-frontend`). F0 entra quando o motor ficar pronto (`operario`, a qualquer momento).
- Onda B: F3 → F4 (`programador`, sequencial) ‖ F5 continua.
- Onda C: F6 ‖ F7 (dois `programador-frontend`; F6 só em `player/*` e `minigames/mesa/` já pronto, F7 só em `components/`, `stores/` e 1 linha do `App.tsx`) ‖ F8 (`programador`, só `catalogoDosJogosDeMesa.ts` e teste novo).
- Onda D: F9.
- Commit de cada fatia só dos próprios caminhos (`git commit -- <caminhos>`), **exceto** `protocol.ts` (índice, §4).

### Jornada F9 (`client/e2e/jornada-jogo-de-mesa.spec.ts`)

Montagem igual a `client/e2e/prova-agua-jogador.spec.ts` (mapa por `createEmptyMap` + `serializeMap`; `mestreAbreAMesa`, `jogadoraEntra`, `mestreAtribui` de `e2e/helpers/lanDeMentira.ts`): mapa com uma `mesaDeJogo` e a ficha da Bia encostada.

1. Bia toca na mesa → cartão "Jogar nesta mesa" → Damas → Mestre → Desafiar.
2. Mestre vê o convite → Aceitar. As duas janelas abrem com o tabuleiro inicial.
3. Bia (quem começa) toca numa peça e no destino destacado; o tabuleiro do mestre mostra o lance.
4. Mestre toca "Desistir" → confirma. Bia vê "Você venceu" e "Fechar".

Só cliques (nenhum `setState`/atalho de store); antes de valer, a jornada tem de ser vista vermelha (sem a feature).

## 8. Riscos e como pegar cedo

- **Toque na mesa rouba gestos.** Mesa grande (1,5 casa) perto de porta ou ficha: a ordem de 5960-5995 decide. Mesa vem depois de ficha, item e baú e antes da porta; o teste de F6 inclui um toque na porta ao lado da mesa (continua abrindo a porta pela folga `DOOR_TAP_TOLERANCE_PX`).
- **Vazar a mão do dominó.** Todo `estado` sai por `visaoDoLugar`; teste de F8 confere a mensagem de cada conexão. Nunca mandar o `Estado` cru, nem ao mestre na janela de jogo dele.
- **`protocol.ts` commitado com a linha alheia.** Conferir `git diff --cached --stat` e `git diff --cached client/src/net/protocol.ts` antes de todo commit que toque nele.
- **Motor atrasa.** F3/F4 rodam com o motor de mentira; F8 é a única fatia que espera o motor real.
- **Lista de lances grande.** Xadrez tem ~40 lances por vez; a mensagem é pequena, mas o teto do índice (512) e do tamanho da `visao` ficam no parser do jogador.
- **`hostSession.ts` (13 mil linhas) e `hostBridge.ts` (5,8 mil) disputados.** Só um escritor neles por vez (F4); o resto do código novo fica em arquivo próprio.

## 9. Perguntas ao dono (com recomendação)

| # | Pergunta | Recomendação |
|---|---|---|
| P1 | Além das 19 "mesa…", valem escrivaninha, balcões, toalha de piquenique, xadrez de jardim e pebolim? | Só as 19 "mesa…" agora; o xadrez de jardim e a toalha de piquenique entram se ele quiser (uma linha cada) |
| P2 | O convidado precisa andar até a mesa para jogar? | Não: só quem desafia encosta a ficha; o convidado aceita de onde estiver na mesma cena |
| P3 | A partida sobrevive a fechar o app do mestre? | Não: fica só na memória do host; fechar o app encerra |
| P4 | Pausa ou congelar do mestre param a partida? | Não param a partida em andamento; só impedem começar uma nova |
| P5 | Quem está na mesa pode assistir? E a tela da TV? | Sim, qualquer jogador da cena que veja a mesa e o mestre; a TV fica para depois |
| P6 | Dominó a 4: quem escolhe as duplas? | Quem desafia, na ordem dos convidados, com as duplas mostradas no cartão antes de mandar |
| P7 | Xadrez: oferecer empate e relógio? | Não na primeira entrega (o contrato do motor não tem empate combinado); só "Desistir" |
| P8 | Vitória vale alguma coisa (aposta de moedas, registro)? | Não por enquanto: só o aviso de quem venceu |

## 10. Jogos de cartas (24/12/2026)

Pedido: Uno, Truco, Blackjack (21) e Buraco, só entre jogadores ou com o mestre na mesa. Os quatro estão prontos.

- **Base** (`client/src/lib/jogosDeMesa/cartas.ts` e `contrato.ts`): carta com identidade única, embaralhar com semente, dar, comprar, conferir que nenhuma carta sumiu ou dobrou, regras da casa (`opcoes`), quem sai no meio (`segueSemQuemSaiu`) e as mãos abertas do mestre que assiste (`maosAbertas`).
- **Segredo:** a mão e o monte só saem do host por `visaoDoLugar`. A tela dos outros recebe quantidades. O mestre que joga vê só a própria mão; o que assiste tem a chave "Ver as mãos", desligada, e a mesa lê o aviso quando ele liga.
- **Uno:** 2 a 8 pessoas, até 500 pontos ou uma rodada só. Quatro regras com chave: jogar na hora a carta comprada e gritar na última carta com penalidade nascem ligadas (são da regra oficial); empilhar +2 e +4 e o 7 que troca com o 0 que gira nascem desligadas (são da casa). O +4 só sai quando não há carta da cor da vez, então não existe blefe. Baralho próprio, com um símbolo por cor (chama, gota, folha e sol), sem nada da arte da marca.
- **O que o próximo precisa:** só um motor em `lib/jogosDeMesa/`, uma linha no catálogo, uma mesa em `minigames/mesa/` e a prova do segredo com as cartas dele. Buraco: dois baralhos (a segunda cópia muda o número no id), jogos baixados na visão de todos.
- **Truco:** de 2 ou de 4 pessoas (duplas de frente), até 12 tentos. O padrão é o paulista: 40 cartas, a vira manda a manilha, paus é a mais forte. Regras com chave: manilhas fixas (4 de paus, 7 de copas, ás de espadas, 7 de ouros), com os mesmos tentos, e carta coberta, que só vale da segunda vaza em diante. Qualquer um da dupla responde ao pedido, sem relógio. Mão de onze: a dupla vê as cartas do parceiro e decide. Mão de ferro: todos jogam sem ver. Três vazas empatadas não dão tento a ninguém. Nada de sinal embutido: a conversa da dupla é deles.
- **Baralho francês da casa** (`frances.ts` no motor, `minigames/mesa/cartaFrancesa.tsx` na tela): as 52 e os curingas, desenho próprio. O naipe se distingue sem cor: cada um tem a sua forma, e ouros e espadas são vazados, copas e paus cheios. Valete, dama e rei são elmo, rosa e coroa. Serve ao Blackjack e ao Buraco.
- **Provas do Truco:** `cartas/truco-jornada.jpg` (mestre e três jogadoras em duplas, só cliques, uma cai e volta) e `cartas/truco-movimento.jpg`. Robô: 4.000 partidas de 2 e de 4, sem travar e sem carta repetida. Quem abre a partida não leva vantagem (menos de 1 ponto); com 2 pessoas, quem abre cada mão perde 8 pontos, porque o outro joga vendo a carta dele, e isso se anula com a vez de dar as cartas.
- **Provas do Uno:** `cartas/uno-jornada.jpg` (a jornada só de cliques, com queda e volta) e `cartas/uno-movimento.jpg` (a folha de contato das animações). Robô: 2.000 partidas de 2 a 8 lugares, sempre 108 cartas, fim em todas.
- **Blackjack:** de 1 a 6 jogadores contra a banca, que é o programa ou o mestre. Cada um começa com 500 fichas de brincadeira, que só existem na mesa: nada sai da ficha do personagem. Aposta de 10 a 100. Pedir, parar, dobrar, dividir (até quatro mãos), seguro com ás na banca. No fim das rodadas ganha quem tiver mais fichas do que começou; ninguém acima disso, a banca venceu.
  - **Regras com escolha** (o padrão é a mais comum): quem faz a banca (o programa), rodadas (5, **10**, 20), quanto paga o blackjack (**3 por 2**, 6 por 5, 1 por 1), o 17 com ás (**a banca para**, pede mais uma, o mestre decide), dobrar (**com quaisquer duas**, só com 9, 10 ou 11), dobrar depois de dividir (**sim**), seguro (**sim**), largar a mão (**não**), baralhos (1, 2, 4, **6**). As duas primeiras ficam à vista; as outras, em "Mais regras da casa".
  - **Fontes** (24/12/2026, lidas nos resultados da busca): [casino.org](https://www.casino.org/pt-br/blackjack/como-jogar/), [gamevicio](https://www.gamevicio.com/?p=478224), [AGCO, regra oficial de Ontário](https://www.agco.ca/node/49846) (o ás dividido recebe uma carta só), [bettingexpert](https://www.bettingexpert.com/casino/blackjack/rules).
  - **Robô** (completa lugar vago; atraso perto de 250 ms de reação mais o tempo de pensar, erro de gente, semente fixa). Metas escritas antes do código, em 40 mil rodadas ou mais: jogando certo devolve -0,28% da aposta (meta de -1,2% a +0,4%); jogando como gente, -3,3% (meta de -8% a -1%), ganha 42,5% das mãos (meta de 38% a 46%) e termina acima do que começou em 45,4% das partidas (meta de 25% a 50%). Uma partida de 4 pessoas leva uns 3 minutos de lances.
  - **Decisões do Claude** (24/12/2026): o robô joga no mestre, nunca na página; jogar sozinho começa na hora; o mestre só faz a banca se estiver na partida, no último lugar, e se ele sai o programa assume; quem sai deixa a aposta com a banca; mesa em que só sobram robôs encerra; a tela conta a banca do programa uma carta por vez, e nem os números nem os textos adiantam o fim.
- **Provas do Blackjack:** `cartas/blackjack-mesas.jpg` (dez momentos da mesa: apostar, dividir, seguro, o mestre na banca, o fim, a escolha das regras) e `cartas/blackjack-movimento.jpg` (a folha de contato das animações). O segredo e o clique duplo têm teste, vistos vermelhos com o defeito posto de propósito. **Falta:** a jornada só de cliques (mestre na banca, duas jogadoras e um robô, com queda, troca de cena e a banca largada) e a medida do quadro no build de produção; o roteiro está pronto e ainda não rodou até o fim.
- **Buraco:** a canastra brasileira, de 2 pessoas ou de 4 em duplas, com dois baralhos, quatro curingas e dois mortos. Quem sai de uma dupla deixa um robô no lugar, com a mão que tinha.
  - **Regras com escolha** (o padrão em negrito): lixo (**aberto**, fechado), até onde vai (1.500, **3.000**, 5.000), para bater (**canastra limpa**, qualquer canastra), trinca (**não vale**; no lixo fechado vale sempre), canastra de ás a rei (**500, e 1.000 de ás a ás**; desligada, 200), duas pessoas e dois robôs (**juntas**, uma contra a outra). As duas primeiras ficam à vista; as outras, em "Mais regras da casa". Ficaram de fora o "vulnerável" e a segunda compra do primeiro jogador.
  - **Fontes** (24/12/2026): [Pagat](https://www.pagat.com/rummy/buraco.html), [regulamento de canastra da APCEF/MG, 2025](https://apcefmg.org.br/wp-content/uploads/2025/02/CANASTRA.pdf), [folha "Buraco"](https://stayandplay.cards/wp-content/uploads/2020/03/BURACO_PT.pdf).
  - **Robô** (2.000 mãos por mesa, semente fixa): o que erra como gente vence o certo em 33% das partidas (meta de 28% a 45%); quem começa ganha 52%; a mão acaba em batida 71% das vezes em dupla e 84% a dois; 2,6 minutos por mão em dupla e 3,5 a dois. Maior mão vista: 42 cartas.
  - **A mão grande:** com menos de 22 px à vista por carta, o leque vira duas fileiras (`arrumarAMaoDoBuraco.ts`). O alvo do clique é o corpo da carta, e a carta recém-marcada segura o ponteiro parado, para o segundo clique cair nela. Baixa por clique ou por arrasto; levar o lixo com mais de 12 cartas pede confirmação.
  - **Provas:** `cartas/buraco-folha.jpg` (onze momentos da mesa) e a jornada só de cliques em `client/e2e/buraco-na-mesa.spec.ts`: em dupla com o mestre e um robô, com queda, volta e o robô que assume; e a dois até o placar.
