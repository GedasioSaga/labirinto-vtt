# client/src/stores: o estado do mestre (zustand)

## O que mora aqui
O estado vivo do app do mestre, em stores zustand.
- `mapStore.ts` (510 linhas): o mapa aberto e as ações de edição, com desfazer e refazer (`past`/`future`, `undo`/`redo`).
  - Cria `useMapStore` (com `subscribeWithSelector`) e guarda o miolo: o `set` que acerta as paredes presas aos desenhos, o `withHistory`, o estado inicial, o registro das mudanças do jogador (`applyPlayerChange`, `commitDragHistory`), `loadMap`, `undo` e `redo`.
  - Reexporta tudo o que mora em `mapa/`: quem importa de `stores/mapStore` não muda.
- `mapa/`: as partes da store do mapa (Fase 3, item 5).
  - O tipo: `estado.ts` (`MapStoreState`) junta `estadoDoEditor.ts`, `acoesDosObjetos.ts` e `acoesDaCena.ts`.
  - As ações: uma fatia por assunto (`fatia*.ts`), cada uma com o seu `criarFatiaX(ctx)`. O `ctx` é o `ContextoDaStore` (`contexto.ts`): o `set`, o `get`, o `withHistory` e os avisos de recusa da store. A store espalha as fatias no objeto (`...criarFatiaX(ctx)`).
  - As fatias: `fatiaDaSelecao`, `fatiaDasFerramentas`, `fatiaDasParedesESalas`, `fatiaDasFichas`, `fatiaDosObjetos`, `fatiaDasPortasEEscadas`, `fatiaDasSalasEPinos`, `fatiaDosArrastos`, `fatiaDaCena`, `fatiaDoTerreno` e `fatiaDosDesenhos`.
  - Os ajudantes puros: `historico.ts` (`pushPast` e o teto), `gesto.ts` (o sinal do arrasto), `textos.ts`, `escolhasDasFerramentas.ts`, `moverFicha.ts`, `selecao.ts`, `ajudantes.ts` e `copias.ts`. Os seletores ficam em `seletores.ts`.
  - Ação nova entra na fatia do assunto (ou numa fatia nova), com a assinatura na parte certa do `MapStoreState`. Não ponha ação nova direto no `mapStore.ts`.
- `adventureStore.ts` (885 linhas): a aventura (várias cenas). Cria `useAdventureStore` e guarda o miolo: `reset`, `abrirMapaNovo`, `open`, a troca de cena (`switchScene`, `goTo*`), a trava `sceneLoading`, o `showInEditor`, as aberturas (`subscribeToOpenings`), o guardião da mão dupla (`subscribeToTravelLinks`) e o espelho da mochila nos bonecos (MOCHILA NA FICHA). A gravação fica em `persistenciaDaAventura.ts`.
  - Reexporta tudo o que mora em `aventura/`: quem importa de `stores/adventureStore` não muda.
- `aventura/`: as partes da store da aventura (Fase 3, item 5).
  - O tipo: `estado.ts` (`AdventureState`, `SceneSlot`, `CameraRequest`, `SceneListItem`, `CenaApagada`). Só tipos.
  - As leituras puras: `seletores.ts` (`sceneList`, `pinTravelOf`, `hostWorldOf`, `travelSceneOptions`...).
  - As ações: uma fatia por assunto, cada uma com o seu `criarFatiaX(ctx)`. O `ctx` é o `ContextoDaAventura` (`contexto.ts`): o `set` e o `get` da store. A fatia que precisa de uma função que lê a store pronta (o espelho da mochila, o acerto dos bonecos) estende o contexto com ela, e a store passa a função no `...criarFatiaX({ set, get, ... })`.
  - As fatias: `fatiaDasCenas` (a lista de cenas), `fatiaDasFichas` (fichas, equipes e a pasta), `fatiaDasCenasDeFundo`, `fatiaDaMesa` (estado do mundo, rotina, cabines, congelar), `fatiaDasLigacoes` (pinos de viagem e escadas) e `fatiaDaTravessia` (`transferToken`, `carryToken`).
  - Os ajudantes puros: `apagarCena.ts`, `cenaQueNasce.ts`, `chegadaDasCenas.ts` (as cenas que chegam do disco depois do `open`) e `apito.ts` (quem ouve o apito da rotina).
  - Ação nova entra na fatia do assunto (ou numa fatia nova), com a assinatura no `AdventureState`. O `return` da fatia leva `satisfies Partial<AdventureState>`, como nas fatias do mapa. Não ponha ação nova direto no `adventureStore.ts`.
  - Os módulos de `aventura/` não importam `adventureStore.ts` (nem `useAdventureStore`): recebem o `ctx`. Isso evita o ciclo de import.
- `recoveryAutosave.ts`: o salvamento automático da cópia de recuperação. A cópia em disco fica em `lib/recoveryCopy.ts`. Desde a Fase 2, item 3, ela leva também a batalha em andamento da mesa.
- `mesaDaSala.ts` + `mesaDaSalaNoApp.ts`: a mesa da sala (donos, névoa explorada, notas) da aventura aberta, que vai ao `adventure.json` no Salvar.
- `soLeituraStore.ts`: os arquivos abertos só para leitura (formato mais novo, leitura que falhou), para a tela avisar. A regra é de `lib/formatoDosArquivos.ts`; `soLeituraDaMesa.ts` liga a aventura e o mapa abertos (o App chama na montagem). O App mostra as marcas na pilha de avisos (`components/avisosDeSoLeitura.ts`); `LoadMapScreen` e `LivrosScreen` marcam `pastas` e `rpg:<pastaId>`.
- Batalha One Piece:
  - `batalhaFabrica.ts` (`criarBatalhaStore`, 566 linhas) junta as fatias de `batalha/`. Cada fatia tem o seu `criarX`: `nucleo`, `golpe`, `vez`, `ordem`, `formas`, `selos`, `passivas`, `invocacao`, `companions`, `ajuda`...
  - `batalhaStore.ts` é a instância da aventura (`useBatalhaStore`, `ponteDaBatalha`).
  - `batalhaSalvaNaMesa.ts` guarda a batalha salva.
- Batalha Dragon Ball: `batalhaDBTStore.ts`.
- Arena: `arenaStore.ts` e `arenaDBTStore.ts`.
- Dezenas de stores pequenas, uma por assunto: `toastStore`, `somStore`, `cutscenesStore`, `documentosStore`, `iaStore`, `nuvemStore`...
- `*Subscription.ts`: assinaturas finas que o Pixi usa para redesenhar só o que mudou.

## O que NÃO mora aqui
- Regra do jogo (contas, alcance, quem pode). Ela é de `lib/` e, depois da Fase 2, de `regras/`. A store chama a regra e guarda o resultado.
- Rede: a store não fala com o jogador. Quem leva o estado à sala é `net/hostBridge.ts`.
- Desenho: Pixi e componentes React. Hoje 5 arquivos importam React: os hooks `useFollowPlayer.ts` e `useCenaQueEspera.ts`, mais `arenaStore.ts`, `objetosUsados.ts` e `batalha/miraNaMesa.ts`. Não aumente.
- Formato do arquivo salvo: é `lib/mapFile.ts` e `lib/adventure.ts`.

## Imports
- Pode importar `lib/`, `regras/` e `types/`.
- De `net/`, use só os tipos. Hoje há 12 imports de `net/hostSession`, 3 de `net/hostBridge` e alguns outros; não crie dependência de valor nova com a rede.
- De `pixi/`, hoje só `world` (o tipo `Point`), `tokenInteraction` e `grid`. Não puxe desenho para cá.
- Quem importa daqui: `App.tsx`, `components/`, `pixi/` (32 arquivos) e `net/hostBridge.ts`.
- `lib/` não deveria importar store. Hoje 26 arquivos de `lib/` importam, entre eles `lib/batalha/batalhaSalva.ts`, que importa tipos de `batalhaDBTStore` e `batalhaFabrica`. Não crie mais nenhum.

## Plano de corte (Fase 3)
- **Item 3, `batalhaFabrica.ts`:** ela já foi partida em fatias e hoje tem 566 linhas. O peso que sobra está em `batalha/golpe.ts` (2.128), `batalha/nucleo.ts` (1.115) e `batalha/vez.ts` (1.110). Parta `batalha/golpe.ts` pela mesma linha das fatias (um `criarX` por assunto).
- **Item 5, `mapStore.ts`:** feito em 11/12/2026. A interface e as ações foram para `mapa/` (ver acima); o `mapStore.ts` tem 510 linhas. O teste `mapStore.fatias.test.ts` prende uma ação de cada fatia, gravado com o arquivo de antes do corte.
- **Item 5, `adventureStore.ts`:** feito em 11/12/2026, pelo mesmo caminho. O tipo, as leituras, os ajudantes e as ações foram para `aventura/` (ver acima); o `adventureStore.ts` tem 885 linhas. A caracterização é o grupo `adventureStore.<assunto>.test.ts` (33 arquivos, 283 testes), verde antes e depois de cada corte, mais o teste da campanha. O que ainda dá para tirar, se crescer: a troca de cena (`switchScene`, `goTo*`, com `showInEditor` no contexto) e o espelho da mochila (as funções `espelhar*` e `syncBonecos*`, que hoje leem `useAdventureStore` direto).
- O passo a passo de cada pedaço:
  1. Teste de caracterização.
  2. Mover sem mudar o comportamento.
  3. Rodar o teste da área, o `tsc` e o teste da campanha.
  4. `git commit -- <caminhos>`.

## Como testar a área
- Há cerca de 240 arquivos de teste. Os grupos:
  - `mapStore.<assunto>.test.ts` (56);
  - `adventureStore.<assunto>.test.ts` (33);
  - `batalhaFabrica.<assunto>.test.ts` (66);
  - `batalha/*.test.ts`.
- Um arquivo: `cd client; npx vitest run src/stores/batalhaFabrica.anulaEmParte.test.ts`.
- O grupo: `npx vitest run src/stores/mapStore.` (o filtro é por trecho do caminho).
- Dado que o grupo grava (fichas, mochila, névoa, donos, notas, batalha) entra no teste da campanha inteira (Fase 0, item 2). Ele trava a publicação.

## Pegadinhas reais
- **O desfazer guarda o mapa inteiro.** Cada passo é uma cópia do mapa (`pushPast`, com teto `HISTORY_CAP`). Uma ação que muda o mapa sem passar pelo caminho que empilha `past` não se desfaz. Uma ação que empilha sem mudar nada gasta um passo do desfazer.
- **A mesa da sala mora no arquivo da aventura (Fase 2, item 3).** Névoa explorada, donos das fichas e notas vão no `adventure.json`, chave `mesa` (`lib/mesaNoArquivo.ts`), pelo Salvar.
  - A mesa VIVA (a que a sessão mexe) fica em `mesaDaSala.ts`, fora do `adventure` da store: o explorado muda a cada passo e trocaria o `adventure` toda hora. `Adventure.mesa` na store é a do arquivo NA ABERTURA; quem grava usa `aventuraComMesa` (o `flush` e a cópia de recuperação).
  - Ler e gravar a mesa: só por `mesaDaSalaNoApp.ts` (a ponte da sala, o "Retomar a mesa?", a lista de donos). Gravar deixa a aventura por salvar (`structureDirty`).
  - Migração: arquivo sem a chave traz a mesa do localStorage antigo (`lb-mesa*`) até o primeiro Salvar. O localStorage não é apagado e não é mais lido depois disso. Mapa solto sem aventura e sala aberta numa aventura que o mestre trocou seguem no localStorage.
  - A batalha em andamento já entra no Recuperar.
- **Leitura que falha e formato mais novo.** O índice de tokens, o índice de pastas e o `rpg.json` ilegíveis ou fora de forma barram a gravação; a aventura, o mapa e esses arquivos de formato mais novo abrem e não gravam por cima (`GravacaoRecusada`, `lib/formatoDosArquivos.ts`). Número de formato novo entra em `FORMATO_CONHECIDO`, nunca solto no arquivo.
- **Gigantes.** Os arquivos acima de 1.000 linhas não cabem numa leitura. Use `rg -n` e depois `offset`/`limit`.
- **Imports da rede que mudaram de arquivo.** O corte da aventura levou dois imports de valor que já existiam: `singleSceneWorld` (`net/hostSession`) foi para `aventura/seletores.ts` e `marcaDaBase` (`net/nuvem/emissor`) foi para `aventura/fatiaDasFichas.ts`. Não são dependências novas.
- **Fatia nova da store do mapa.** O `return` da fatia leva `satisfies Partial<MapStoreState>`: é ele que dá o tipo aos parâmetros das ações. Sem ele, cada parâmetro vira `any` implícito e o `tsc` recusa.
