# client/src/stores: o estado do mestre (zustand)

## O que mora aqui
O estado vivo do app do mestre, em stores zustand.
- `mapStore.ts` (510 linhas): o mapa aberto e as ações de edição, com desfazer e refazer (`past`/`future`, `undo`/`redo`).
  - Cria `useMapStore` (com `subscribeWithSelector`) e guarda o miolo: o `set` que acerta as paredes presas aos desenhos, o `withHistory`, o estado inicial, o registro das mudanças do jogador (`applyPlayerChange`, `commitDragHistory`), `loadMap`, `undo` e `redo`.
  - Reexporta tudo o que mora em `mapa/`: quem importa de `stores/mapStore` não muda.
- `mapa/`: as partes da store do mapa (Fase 3, item 5).
  - O tipo: `estado.ts` (`MapStoreState`) junta `estadoDoEditor.ts`, `acoesDosObjetos.ts` e `acoesDaCena.ts`.
  - As ações: uma fatia por assunto (`fatia*.ts`), cada uma com o seu `criarFatiaX(ctx)`. O `ctx` é o `ContextoDaStore` (`contexto.ts`): o `set`, o `get`, o `withHistory` e os avisos de recusa da store. A store espalha as fatias no objeto (`...criarFatiaX(ctx)`).
  - As fatias: `fatiaDaSelecao`, `fatiaDasFerramentas`, `fatiaDasParedesESalas`, `fatiaDasFichas`, `fatiaDosObjetos`, `fatiaDasPortasEEscadas`, `fatiaDasSalasEPinos`, `fatiaDosArrastos`, `fatiaDaCena`, `fatiaDoTerreno`, `fatiaDosDesenhos` e `fatiaDaEnchente`.
  - Os ajudantes puros: `historico.ts` (`pushPast` e o teto), `gesto.ts` (o sinal do arrasto), `textos.ts`, `escolhasDasFerramentas.ts`, `moverFicha.ts`, `selecao.ts`, `ajudantes.ts` e `copias.ts`. Os seletores ficam em `seletores.ts`.
  - Ação nova entra na fatia do assunto (ou numa fatia nova), com a assinatura na parte certa do `MapStoreState`. Não ponha ação nova direto no `mapStore.ts`.
- `adventureStore.ts` (885 linhas): a aventura (várias cenas). Cria `useAdventureStore` e guarda o miolo: `reset`, `abrirMapaNovo`, `open`, a troca de cena (`switchScene`, `goTo*`), a trava `sceneLoading`, o `showInEditor`, as aberturas (`subscribeToOpenings`), o guardião da mão dupla (`subscribeToTravelLinks`) e o espelho da mochila nos bonecos (MOCHILA NA FICHA). A gravação fica em `persistenciaDaAventura.ts`.
  - Reexporta tudo o que mora em `aventura/`: quem importa de `stores/adventureStore` não muda.
- `aventura/`: as partes da store da aventura (Fase 3, item 5).
  - O tipo: `estado.ts` (`AdventureState`, `SceneSlot`, `CameraRequest`, `SceneListItem`, `CenaApagada`). Só tipos.
  - As leituras puras: `seletores.ts` (`sceneList`, `pinTravelOf`, `hostWorldOf`, `travelSceneOptions`...).
  - As ações: uma fatia por assunto, cada uma com o seu `criarFatiaX(ctx)`. O `ctx` é o `ContextoDaAventura` (`contexto.ts`): o `set` e o `get` da store. A fatia que precisa de uma função que lê a store pronta (o espelho da mochila, o acerto dos bonecos) estende o contexto com ela, e a store passa a função no `...criarFatiaX({ set, get, ... })`.
  - As fatias: `fatiaDasCenas` (a lista de cenas), `fatiaDasFichas` (fichas, equipes e a pasta), `fatiaDasCenasDeFundo`, `fatiaDaMesa` (estado do mundo, rotina, cabines, congelar), `fatiaDasLigacoes` (pinos de viagem e escadas) e `fatiaDaTravessia` (`transferToken`, `carryToken`).
  - O CORPO NA TELA (15/12/2026): `setCorpoNaTela` (`fatiaDasCenas`, como o `setPeriodo`: mapa sem aventura vira uma) grava `Adventure.corpoNaTela` e marca `structureDirty`. Quem chama é Grupo › O corpo na tela (`doApp/propsDaSala.tsx`); a sessão lê de volta por `getCorpoNaTela` (`doApp/ponteDaSalaDoApp.ts`).
  - Os ajudantes puros: `apagarCena.ts`, `cenaQueNasce.ts`, `chegadaDasCenas.ts` (as cenas que chegam do disco depois do `open`) e `apito.ts` (quem ouve o apito da rotina).
  - Ação nova entra na fatia do assunto (ou numa fatia nova), com a assinatura no `AdventureState`. O `return` da fatia leva `satisfies Partial<AdventureState>`, como nas fatias do mapa. Não ponha ação nova direto no `adventureStore.ts`.
  - Os módulos de `aventura/` não importam `adventureStore.ts` (nem `useAdventureStore`): recebem o `ctx`. Isso evita o ciclo de import.
- `recoveryAutosave.ts`: o salvamento automático da cópia de recuperação. A cópia em disco fica em `lib/recoveryCopy.ts`. Desde a Fase 2, item 3, ela leva também a batalha em andamento da mesa.
- `mesaDaSala.ts` + `mesaDaSalaNoApp.ts`: a mesa da sala (donos, névoa explorada, notas) da aventura aberta, que vai ao `adventure.json` no Salvar.
- `cronometroStore.ts` (CRONÔMETRO, 14/12/2026): os cronômetros da sessão (até 3). A regra é de `regras/cronometro.ts`; cada mudança regrava a mesa por `gravarCronometrosDaMesa` (`mesaDaSalaNoApp.ts`, chave `cronometros`, sempre pausados) e a aventura trocada relê a lista. A ponte (`net/ponte/cronometroNaPonte.ts`) assina; o zero e as ações são do `doApp/cronometroDoMestre.tsx`. Entra no teste da campanha.
- Os pontos da campanha ("Voltar no tempo", 0.6.40): quem grava pede um com `pedirPonto('salvar')` (`lib/pontos/pedirPonto.ts`), sem esperar por ele.
  - Pedem: o Salvar (`doApp/arquivoDoEditor.tsx`), `editarRpgDaPasta`, a mudança no índice das pastas, renomear, duplicar e importar mapa. A abertura (`main.tsx`) pede com `'abrir'`.
  - Não pedem: o gravador leve do Lobby, a cópia de recuperação e as conversões de abertura.
  - Durante a volta, nada pode gravar a campanha entre o ponto guardado e o reinício (`doApp/voltarNoTempoDoApp.ts`). `writeTextFileSafely` já espera sozinha; quem grava ou apaga arquivo da campanha por outro caminho chama `gravarPelaPorta` (`lib/pontos/portaDasGravacoes.ts`).
  - O que muda só na memória durante a volta cancela a volta (`doApp/vigiaDaMesa.ts` compara o mapa, a aventura, a pasta e as duas batalhas). Store nova que guarda dado da campanha e não passa por `hasUnsavedWork` entra lá.
  - Depois de uma volta, a cópia de recuperação de antes sai da oferta, guardada em `recuperacao/` com `antes-da-volta` no nome (`doApp/aberturaDepoisDaVolta.ts`).
  - Mídia apagada (mapa, foto do acervo, vídeo de cutscene) vai para a lixeira por `porNaLixeira` (`lib/pontos/ponteDosPontos.ts`), nunca por `remove`. Não moveu, não apague.
  - Arquivo novo na pasta de dados do app tem de ser classificado em `desktop/src-tauri/src/pontos/escopo.json`: o teste da campanha reprova o que ficar sem regra.
- `soLeituraStore.ts`: os arquivos abertos só para leitura (formato mais novo, leitura que falhou), para a tela avisar. A regra é de `lib/formatoDosArquivos.ts`; `soLeituraDaMesa.ts` liga a aventura e o mapa abertos (o App chama na montagem). O App mostra as marcas na pilha de avisos (`components/avisosDeSoLeitura.ts`); `LoadMapScreen` e `LivrosScreen` marcam `pastas` e `rpg:<pastaId>`.
- Batalha One Piece:
  - `batalhaFabrica.ts` (`criarBatalhaStore`, 566 linhas) junta as fatias de `batalha/`. Cada fatia tem o seu `criarX`: `nucleo`, `golpe`, `vez`, `ordem`, `formas`, `selos`, `passivas`, `invocacao`, `companions`, `ajuda`...
  - `batalha/doGolpe/`: as partes do golpe (Fase 3, item 3). Cada parte tem o seu `criarX(ctx)` sobre a mesma `BaseDoGolpe` (`base.ts`: o núcleo, as formas, os selos e o `paraAnular` do "toma 0").
    - `golpe.ts` liga as partes e guarda o `agirNaCena`, as ações da store (`agir`, `reagir`, `darDano`...) e os motivos. Ele reexporta `novoIdDaMarca` e `TEXTO_DA_VOLTA_COM_REACAO`.
    - `acertoNoAlvo.ts` (puro): o dano na ficha, o que sai com o dano, a marca, a guarda, o "toma 0" e os cortes do dano.
    - `listaDeGolpes.ts` (puro): `comGolpe` e os saltos que param.
    - `contextoDaCarta.ts`: o `ContextoDoGolpe` que `podeAgir` e `lancarGolpe` leem para uma carta.
    - `agirComACarta.ts`: o golpe lançado. Os testes dos requisitos, os gastos, o dano em cada alvo, a limpeza e a cura, o reviver, as partes seguintes e a linha.
    - `reacaoComTecnica.ts`: a porta da reação com técnica, a reação gravada e o "passar sem dano". Recebe o `agirNaCena` do `golpe.ts` por uma função que o chama depois (o golpe da volta "com a reação de quem atacou").
    - `golpesSemResposta.ts`: o "Não reagiu" sozinho, na virada ou com golpes demais esperando.
  - `batalha/doNucleo/rastro.ts`: o `rastrear` e o `anotarAcao` do núcleo (REQUISITOS B3). Recebe a mesa e o `empilharGatilho`: a fila dos gatilhos continua no `nucleo.ts`, que a dispara no `avisarQuemCaiu` e a esvazia no `recusarAcao`.
  - `batalha/daVez/condicoesDaVez.ts`: o que a condição de cada selo faz sozinha na vez (REWORK DAS CONDIÇÕES, E5). O `comecarAVez` do `vez.ts` a chama. Ali também mora o "Dano a céu aberto" da chuva de fogo (mecânica 7): no começo da vez, `mesa.danoDoCeu` (na aventura, `mesaDaAventura.ts` pela regra `danoDoCeuNaFicha` de `regras/chuvaDeFogo.ts`; no balanceador, o valor da opção `chuvaDeFogo`), na mesma linha "Condições na vez" com desfazer.
  - `batalhaStore.ts` é a instância da aventura (`useBatalhaStore`, `ponteDaBatalha`).
  - `batalhaSalvaNaMesa.ts` guarda a batalha salva.
- Batalha Dragon Ball: `batalhaDBTStore.ts`.
- Arena: `arenaStore.ts` e `arenaDBTStore.ts`.
- NPCs que andam sozinhos, todos com relógio de 200 ms e o mesmo motor de caminhos (`motorDosNpcs`, de `rotinaAndandoStore.ts`), parados pela `pausaDosNpcsStore`:
  - `rotinaAndandoStore.ts` (a rotina por estado do mundo) e `patrulhaAndandoStore.ts` (a ronda);
  - `vidaStore.ts` (rotina de NPC, R0.1): as fichas com `vida` e os figurantes da gente de fundo (`MapData.gente`). O passo é de `lib/vida/` (puro). Num tique, cada cena muda o mapa UMA vez, por `applyPlayerChange` (aberta) ou `applyPlayerChangeToBackgroundScene` (fundo), fora do Ctrl+Z. Os figurantes moram só aqui: nunca no mapa, no desfazer, no arquivo nem no Recuperar. O relógio só liga com vida numa cena carregada; o `main.tsx` importa a store (só o app do mestre).
  - O relógio da vida é uma cadeia de `setTimeout` armada no fim de cada tique (não `setInterval`): o tique difunde logo depois dele (`doApp/useAvisosAsPontes.ts` chama `notifyVidaChanged`, `setTimeout` 0 na ponte) e o próximo só sai `PASSO_DA_VIDA_MS` depois. O `tiro` com o relógio andando conta quem ouviu na hora (o retorno), mas só muda a vida no próximo tique (`tiroPendente`); com o relógio parado, muda na hora. A gente de fundo anda a cada `PASSO_DA_GENTE_MS` (400 ms; escada do R0.3, degrau 3): a cena de índice `i` anda quando `(numeroDoTique + i)` é par, e com 2 cenas cada tique leva a gente de uma só; as fichas com vida seguem a cada tique.
  - **Um dono por ficha:** a rotina e a patrulha pulam a ficha com vida (`paradasComAsFichasComVida`, `lib/vida/naCena.ts`); sem vida, recebem o mesmo conjunto de antes. Ficha com vida nova que outra store mexa entra nesse pulo.
  - O tique da vida, como o da rotina, troca o `map`: a sessão fica por salvar, a cópia de recuperação grava no máximo a cada 10 s (`recoveryAutosave.ts`, o timer não recomeça a cada mudança) e a vigia da mesa (`doApp/vigiaDaMesa.ts`) só olha durante a volta no tempo.
- `mapa/fatiaDasPocas.ts` (15/12/2026): `porPoca`, `mudarPoca`, `apagarPoca`; o campo `pocas` some do mapa quando fica vazio. `ferramentaDaPoca.ts`: o líquido, o tamanho e a poça escolhida da ferramenta Poça.
- `mapa/fatiaDaEnchente.ts` (A SALA QUE INUNDA, 6a, 15/12/2026): `porEnchenteNaSala`, `mudarEnchente` (o `juntar` faz o arraste de um deslizante virar um passo só), `comecarEnchente`, `pausarEnchente`, `esvaziarEnchente` e `tirarEnchente`, todas com Ctrl+Z. A regra é `lib/agua/enchente.ts` e o painel, `components/EnchenteDaSalaControls.tsx` (o bloco "Água sobe" da Sala). O lago segue a sala movida pelo `set` e pelo `withHistory` do `mapStore.ts` (`comLagosPresosAsSalas`, ao lado das paredes presas).
- `mapa/fatiaDaVida.ts` (rotina de NPC, R2.1, 15/12/2026): `passarParaODiaDele` e `tirarDoDiaDele`, cada um um passo do Ctrl+Z (`passoSeMudou`). A regra é `lib/vida/naFicha.ts`. A posição de quem anda segue fora do desfazer (o tique da vida usa `applyPlayerChange`).
  - R2.2: `darJeito(tokenId, jeito)` dá ou troca o jeito, com o dia de fábrica e o lugar de cada coisa pelo palpite (`lib/vida/jeitos/palpite.ts`), num passo do Ctrl+Z.
  - R2.4: `darJeito(tokenId, jeito, salvo?)` também dá um de "Meus jeitos" e passa a ficha sem vida para o dia dela no mesmo passo; `redesenharRonda` (o lápis, um passo por sessão), `darAtencao`, `darCorDaFicha` (o arrasto no seletor é um passo só, pela `typingKey`) e `ligarConeDaFicha`, cada um com Ctrl+Z. "Meus jeitos" mora na aventura: `guardarMeuJeito` e `apagarMeuJeito` (`aventura/fatiaDasCenas.ts`, como o corpo na tela) gravam `Adventure.jeitos` fora do Ctrl+Z; apagar pede o segundo clique na tela.
- `mapa/fatiaDaGente.ts` (rotina de NPC, R1.1, R1.2 e R1.4): `porGenteNaSala`, `mudarAreaDeGente` (o arrasto de um deslizante é um passo só), `tirarAGente` e `faloComAqueleAli`, cada um um passo do Ctrl+Z. O painel é `components/gente/GenteDaSala.tsx` (ficha Gente de fundo da Sala).
- `vidaStore.ts`, R1: o tique passa a hora e a vista dos jogadores (`vistaDosJogadores`) ao passo da gente; `assustarAArea(areaId)` (o susto do painel, do meio da sala, aos poucos) e `tirarFigurante(id)` (o que virou ficha) esperam o tique como o tiro.
- `escolhaNoMapaStore.ts` (R1.2): uma escolha no mapa armada fora do App (o "Falo com aquele ali"); o clique esquerdo vai para ela (`pixi/canvas/ponteiro/apertar.ts`) até quem armou desarmar.
- `vidaStore.ts`, R2.3 (15/12/2026): o tique passa `periodoDaSessao` ao passo das fichas; `porNaHora()` ("Já estar lá") põe cada ficha com dia no lugar da hora, uma mudança do mapa por cena, fora do Ctrl+Z, e cancela o trecho na agenda; `quantosMudamNaHoraDaSessao(para)` conta para a pergunta do painel Período (`components/vida/EscolhaDaHora.tsx`, ligada em `doApp/propsDaSala.tsx`).
- `vidaStore.ts`, R3.2 (15/12/2026): o tique anota o caminho de cada ficha de jogador (casas por tique e nos últimos 3 s; `fichasDosJogadores` vem de `doApp/vidaNoEditor.tsx`, pela sala) e roda os olhos dos guardas (`lib/vida/olhosNaCena.ts`): `suspeitas` (guarda × ficha, 0 a 100) e `ouvidos` (o que cada guarda ouviu e o arisco) são da sessão, nunca vão ao mapa, ao arquivo nem ao jogador; aos 30 o guarda estranha (marca "?" com a ficha como causa, para e vira 2,5 s).
- `vidaStore.ts`, R3.3: `barulho(origem, { alcance, jogadoresQueOuviram, piso, deixado })` é o Ruído do mestre numa cena com vida (`lib/vida/barulho.ts`), com a linha da Cena (`vidaDaCena.ruido`), a pausa e as fichas paradas; espera o tique como o tiro (`tiroPendente`, agora com `ouvidos`). `mapa/fatiaDaCena.ts`: `setRuidoDaCena` (Não, Me avisa, Ouvem), com desfazer.
- `vidaStore.ts`, R4.1 (15/12/2026): depois dos olhos, o tique roda a cabeça dos guardas (`guardasNaCena`, `lib/vida/guarda.ts`) em toda cena com guarda; `juizes` (o juiz de cada ficha que um guarda tem na mão, `regras/vida/juiz.ts`) e `vistos` (o "Só me avisa", 10 s) são da sessão. A ficha que o juiz diz presa fica congelada (`Token.congelado`, a trava do Congelar) fora do Ctrl+Z; solta, descongela só as que a vida congelou. `mudarOsGuardas(acao, folga?)` aplica uma ação pura do mestre (prender, soltar, parar...) na hora, mesmo com o relógio andando. `mapa/fatiaDaVida.ts`: `darAoFlagrar(tokenId, ao)` (R4.1; Corre atrás tira o campo), com Ctrl+Z.
- `vidaStore.ts`, R4.3 e R4.4 (15/12/2026): `alarmes` (o nível de cada cena, o alarme tocando e as cordas cortadas; `regras/vida/alarme.ts`) e `lutas` (`lib/vida/luta.ts`), ambos da sessão. O tique passa as cordas e o toque à cabeça dos guardas, o nível aos olhos e o recolher da Caçada ao passo; cada `flagrou` grita (`lib/vida/grito.ts`) e põe a cena Calma em Atento; cada `tocou` toca (`lib/vida/alarmeNaCena.ts`); o nível desce sozinho (`nivelDepois`). Ações: `tocarAlarme`, `mudarOAlarme` (calar, cortar, consertar), `mudarNivel` (a Caçada manda os guardas ao último lugar visto), `acalmarACena`, `comecarALuta` (do "Abrir batalha"), `guardasDaLuta`, `terminarALuta`. Com luta, os NPCs com vida da cena entram nas paradas. Pausa com dois relógios: ao retomar, `adiar` empurra fases do guarda, alarmes, nível e luta pelo tempo pausado (o relógio da mesa nunca parou).
- Dezenas de stores pequenas, uma por assunto: `toastStore`, `somStore`, `cutscenesStore`, `documentosStore`, `iaStore`, `nuvemStore`...
- `*Subscription.ts`: assinaturas finas que o Pixi usa para redesenhar só o que mudou.

## O que NÃO mora aqui
- Regra do jogo (contas, alcance, quem pode). Ela é de `lib/` e de `regras/`. A store chama a regra e guarda o resultado.
- Rede: a store não fala com o jogador. Quem leva o estado à sala é `net/hostBridge.ts` (com as partes em `net/ponte/`).
- Desenho: Pixi e componentes React. Hoje 5 arquivos importam React: os hooks `useFollowPlayer.ts` e `useCenaQueEspera.ts`, mais `arenaStore.ts`, `objetosUsados.ts` e `batalha/miraNaMesa.ts`. Não aumente.
- Formato do arquivo salvo: é `lib/mapFile.ts` e `lib/adventure.ts`.

## Imports
- Pode importar `lib/`, `regras/` e `types/`.
- De `net/`, use só os tipos. Hoje há 13 imports de `net/hostSession`, 3 de `net/hostBridge` e alguns outros; não crie dependência de valor nova com a rede.
- De `pixi/`, hoje só `world` (o tipo `Point`), `tokenInteraction` e `grid`. Não puxe desenho para cá.
- Quem importa daqui: `App.tsx` e `doApp/`, `components/`, `pixi/` (66 arquivos, muitos em `pixi/canvas/`) e, de `net/`, os módulos de `ponte/`, de `nuvem/` e os avisos (o `hostBridge.ts` já não importa store).
- `lib/` não deveria importar store. Hoje 28 arquivos de `lib/` importam, entre eles `lib/batalha/batalhaSalva.ts`, que importa tipos de `batalhaDBTStore` e `batalhaFabrica`. Não crie mais nenhum.

## Plano de corte (Fase 3)
- **Item 3, `batalhaFabrica.ts`:** ela já foi partida em fatias e hoje tem 566 linhas. Em 11/12/2026 as três fatias gigantes saíram de cima de 1.000 linhas, pela linha das fatias (um `criarX` por assunto): `batalha/golpe.ts` 2.127 → 511 (`doGolpe/`), `batalha/nucleo.ts` 1.115 → 912 (`doNucleo/rastro.ts`) e `batalha/vez.ts` 1.110 → 793 (`daVez/condicoesDaVez.ts`). A caracterização foi o grupo `batalhaFabrica.<assunto>.test.ts` mais os testes de `lib/batalha`, `net/batalhaNoHost` e da Arena que chamam `agir`, `reagir` e `passarVez`, verdes antes e depois. O que ainda dá para tirar, se crescer: as zonas do núcleo (`testesNasZonas`, `comAZonaDoGolpe`, `zonasNoComecoDaVez`) e o `aplicarDisparo`; o `fimDaVezDasMecanicas` e o `prazosDaVez` da vez; o `reagir` do `golpe.ts`.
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
  - `adventureStore.<assunto>.test.ts` (32);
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
- **Leitura.** Nenhum arquivo daqui passa de 1.000 linhas. Os maiores (`batalha/nucleo.ts`, 912; `adventureStore.ts`, 885; `batalha/selos.ts`, 872) ainda pedem `rg -n` e depois `offset`/`limit`.
- **Imports da rede que mudaram de arquivo.** O corte da aventura levou dois imports de valor que já existiam: `singleSceneWorld` (`net/hostSession`) foi para `aventura/seletores.ts` e `marcaDaBase` (`net/nuvem/emissor`) foi para `aventura/fatiaDasFichas.ts`. Não são dependências novas.
- **Fatia nova da store do mapa.** O `return` da fatia leva `satisfies Partial<MapStoreState>`: é ele que dá o tipo aos parâmetros das ações. Sem ele, cada parâmetro vira `any` implícito e o `tsc` recusa.
- **A comporta (14/12/2026).** `setPropCortaAgua(id, corte, arrasto?)` (`fatiaDaCena.ts`, `passoSeMudou`; o deslizante dos segundos vira um passo só) grava o "Corta a água" pela regra pura `comCorteDaComporta` (`lib/agua/comporta.ts`). Abrir e fechar a comporta é a versão do desenho: a ficha e o menu do clique direito chamam `trocarComporta(id, 'aberta' | 'fechada')`, que troca a versão (`trocarVersaoDoMovel`) e, na comporta de antes sem o campo, liga o "Corta a água" com o padrão no mesmo passo (`comComportaTrocada`, volta 2 de 14/12). A comporta nova nasce aberta (`lib/doMobilia/catalogo.ts`). Todas entram no desfazer. Na comporta, o seletor genérico de Versão da ficha NÃO aparece (`components/MobiliaControls.tsx`, volta 3 de 14/12): o `trocarVersaoDoMovel` direto baixava a folha da comporta antiga sem secar o rio; o único controle é a seção Comporta. A ÁGUA QUE VOLTA EMPURRA (volta 4, decisão do dono de 14/12 23:03): `trocarComporta` e `setPropCortaAgua` passam o resultado por `comFichasEmpurradas(antes, depois)` (`lib/agua/empurraoDaComporta.ts`, puro) no MESMO `passoSeMudou`: a ficha do mesmo piso que estava no leito seco e fica embaixo da água vai para a margem mais perto (meia largura do rio mais meia ficha, pela normal do rio), se ela for lugar livre (dentro do mapa, sem parede nem objeto que barra no caminho, fora de objeto com "Barra a passagem", sem outra ficha em cima); presa, o outro lado; os dois presos, ela fica (volta 4b); a da ponte fica (menos na Alta), o rio secreto não empurra. O Ctrl+Z devolve a comporta e as fichas juntas (`mapStore.comporta.test.ts`). Jornada só por gesto: `e2e/prova-comporta-jornada.spec.ts` (PROVA_COMPORTA=1).
