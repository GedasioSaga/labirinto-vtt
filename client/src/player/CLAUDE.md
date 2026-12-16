# client/src/player: a página do jogador

## O que mora aqui
Tudo o que roda no navegador do jogador (`player.html` → `boot.tsx` → `main.tsx`). Na LAN, o servidor Rust da sala serve a página; fora dela, ela chega pelo túnel.
- `playerConnection.ts` (`createPlayerConnection`, `:158`; 781 linhas, era 8.095): só a costura. Cria o `ctx`, chama as fábricas de `conexao/`, guarda `setState`, `handleMessage` e o switch `despacharMensagem` (`:471`, só rótulos), chama `open()` e devolve o objeto (`return`, `:682`).
  - Não importa React nem Pixi. Continua exportando tudo o que exportava (reexporta de `conexao/`): quem importa de `./playerConnection` não muda.
- `conexao/` (Fase 3, 11/12/2026): os pedaços que saíram do `playerConnection.ts`. Nenhum importa `../playerConnection` (sem ciclo).
  - Tipos e constantes: `estado.ts` (`PlayerState`), `partesDoEstado.ts`, `avisos.ts`, `chatECorreio.ts`, `itensETrocas.ts`, `contrato.ts` (`PlayerConnection`), `opcoes.ts`, `prazos.ts`, `memoriaDoAparelho.ts`, `leitoresDaVista.ts` (leitores do `snapshot`/`patch`), `ajudantesDoEstado.ts`.
  - **As variáveis da conexão**: `variaveis.ts` (`VariaveisDaConexao`, `criarVariaveis`). Cada `let`/`Map`/`Set` que era solto na closure é um campo do `ctx`, com o comentário de antes.
  - Os métodos do objeto devolvido, por assunto (`pedidos*.ts`): mapa, espiar e laser, itens, notas e pistas, conversa, minigames, ficha no mapa, personagem, batalha. Cada fábrica devolve um `Pick<PlayerConnection, ...>`, espalhado no `return` na mesma ordem de antes.
  - O leitor das mensagens, por assunto (`despacho*.ts`): entrada e cena, tela e movimento (`despachoDaTela.ts`: `snapshot`/`delta`, `patch`, `token.move.*`), pinos e viagem, notas e conversa, sons e avisos, itens, minigames, batalha e cutscene, fim da sessão. O switch de `despacharMensagem` guarda só os rótulos e chama o leitor.
  - O motor da conexão (rodada 2):
    - `socketEVoltaDeQueda.ts`: `open`, `playerJoin`, o ping, o silêncio do host, a queda, a volta sozinha, `detach` e `restart`;
    - `telaDoMestre.ts`: `applySnapshot`, `applyPatch`, `recusarTela`, `askResync`;
    - `movimento.ts`: `sendMove`, a caminhada, `handleAccepted`/`handleRejected`, `editOwnToken`;
    - `envios.ts`: `send`, os `enviar*` dos minigames e `receberPuzzle`;
    - `videoESonsVivos.ts`: a cutscene em vídeo e os loops de som guardados;
    - `conversa.ts` (chat, pistas, cartas), `sinaisMapaETrocas.ts` (sinais, mapa passado, `dar.devagar`, troca com NPC) e `ausenciaEConta.ts` (`away`, `account.*`).
  - Ajudantes da closure: `avisosDoMapa.ts`, `segredoPassagemEViagem.ts`, `pedidosNoAr.ts`, `avisosDosPedidos.ts`, `notasAcoesELaser.ts`.
  - **O contexto.** Cada fábrica recebe `ctx` tipado (`Contexto*`, só o que ela usa; as variáveis por `Pick<VariaveisDaConexao, ...>`, as funções de outra fábrica por `ReturnType<typeof criarX>['nome']`). Na closure há um objeto só, `ctx` (`:171`), criado antes de toda fábrica: `...criarVariaveis(options)` primeiro; função declarada entra por atalho; função que sai de uma fábrica entra por getter de uma linha (`get x() { return x }`), que devolve a de agora e não cai no TDZ.
  - Para mexer: o código está no `conexao/<assunto>.ts`. Variável nova entra em `variaveis.ts`; dependência nova de outra fábrica entra na interface `Contexto*` do módulo e, se faltar, no `ctx` da closure.
  - Caracterização da Fase 3: `conexao/superficie.test.ts` (nomes e constantes exportados, funções puras), `pedidosDoMapa.test.ts`, `pedidosSemTeste.test.ts`, `minigamesEBatalha.test.ts` e `puzzleEVideo.test.ts` (recusa do puzzle e cutscene em vídeo), mais os `playerConnection.*.test.ts`.
- `PlayerView.tsx` (Fase 3, 11/12/2026): desenha o mapa do jogador com Pixi, usando os módulos de `pixi/`. Ficou só a costura: as props, o `latest`, o `ctx`, as chamadas das fábricas de `vista/`, o efeito que monta o Pixi (`new Application()`, o `setup` e a desmontagem), os efeitos pequenos e o JSX.
  - Continua exportando tudo o que exportava (reexporta de `vista/`): quem importa de `./PlayerView` não muda.
- `vista/` (Fase 3): os pedaços que saíram do `PlayerView.tsx`. Nenhum importa `../PlayerView` (sem ciclo).
  - Tipos e constantes: `props.ts` (`PlayerViewProps`, `FichaNaTela`), `cena.ts` (`Scene`, `Drag`), `constantes.ts`, `contexto.ts` (`ContextoDaVista`, `UltimasDaVista`).
  - Desenho por assunto, funções que recebem a `scene`: `fichas.ts`, `fantasma.ts`, `chaoDoMapa.ts`, `chaoNaCena.ts`, `nevoaNaCena.ts`, `telhadosNaCena.ts`, `batalhaNaCena.ts`, `cameraDaCena.ts`, `naCamada.ts`, `gasNaCena.ts` (o gás da zona de perigo na faixa da penumbra, as salas e fichas que a penumbra respeita e a etiqueta da sala repetida por cima).
  - Os nomes das Salas desviam das fichas e dos contornos "há X s": a lista é `scene.obstaculosDosNomes`, feita no `redraw`, e o toque no nome usa a mesma.
  - **O contexto.** As funções que eram da closure do `PlayerViewDoCanvas` viraram fábricas: cada uma recebe `ctx: Pick<ContextoDaVista, ...>` (as refs, o `latestRef` e o `modoLeve`) e, se usa função de outra fábrica, `deps: Pick<ReturnType<typeof criarX>, ...>`. O componente cria o `ctx` e chama as fábricas a cada render, na ordem: `criarMedidaERotulos` (`medidaERotulos.ts`: régua, rótulos, revisita, véu), `criarCamadasDoMapa` (`camadasDoMapa.ts`: grade, escadas, objetos, paredes, portas, luzes, pinos, último avistamento, muralhas, zoom), `criarToquesNaTela` (`toquesNaTela.ts`: o que há sob o ponto), `criarGestos` (`gestos.ts`: laser, recentrar, agarrar a ficha) e `criarRedesenho` (`redesenho.ts`: o `redraw`).
  - **O efeito de montagem.** Os blocos do `setup` viraram funções que recebem `ctx`, `deps` e um `palco` tipado (`Palco*`: o que usam do `setup`, como `app`, `el`, `desenho`, `scene`), chamadas no mesmo lugar e na mesma ordem: `montarCena` (`montarCena.ts`: as camadas e o objeto `Scene`), `ligarRelogiosDaCena` (`relogiosDaCena.ts`: os `app.ticker.add`) e `ligarGestosNoPalco` (`gestosNoPalco.ts`: os ouvintes do palco e do canvas). Cada uma devolve o que a desmontagem solta, e a desmontagem continua no efeito, na ordem de antes.
  - `let` do efeito não sai: quem precisa dele recebe função (`destruido()`, `definirConsertarQuadro`).
  - Para mexer: o código está no `vista/<assunto>.ts`. Ref nova entra em `ContextoDaVista` e no `ctx` do componente; prop nova entra em `UltimasDaVista` (`PropsComPadrao` se tem padrão na desestruturação, `PropsSemPadrao` se não).
  - Caracterização: os `PlayerView.*.test.tsx` (42 arquivos, montam a tela de verdade com um `Application` sem GPU).
- `main.tsx` (Fase 3, 11/12/2026; 476 linhas em 15/12, era 3.594): a página. Ficou só a costura: a ordem dos estilos, o tema, o `Session` (`:57`) e o `PlayerApp` (`:303`, liga a conexão em `:386`).
  - Continua exportando o que exportava (`Session`, `PlayerApp`, `welcomeName`, este reexportado de `pagina/`): quem importa de `./main` não muda.
  - O `Session` chama os hooks de `pagina/` na ordem de antes e guarda no meio só o que o `PlayerMarkCard.test.tsx` lê no fonte (`openMarkId`, `closeMark`, o `onMarkOpen` da `PlayerView` e o `<PlayerMarkCard>`). Por isso o mapa ao vivo (as `PlayerView`) e o cartão do bilhete continuam no JSX do `main.tsx`.
- `pagina/` (Fase 3): os pedaços que saíram do `main.tsx`. Nenhum importa `../main` (sem ciclo).
  - Entrada na mesa: `memoriaDaEntrada.ts` (resume, última entrada, socket espelhado, `welcomeName`, `REASON_TEXT`), `convite.tsx` (ENTRAR PELO LOBBY) e `telasDeEntrada.tsx` (`Screen`, `JoinForm`, `WaitingScreen`, `AwayScreen`).
  - Tipos e constantes: `tipos.ts` (`SessionProps`, `Notice`, os pedidos de câmera e de menu, e `EstadoNaMesa` com a guarda `estaNaMesa`), `constantes.ts` (listas vazias estáveis, textos fixos, `HANDSHAKE_DEADLINE_MS`) e `recusaDaBatalhaDBT.ts`.
  - **Os hooks do `Session`**, em blocos na ordem de antes: `usarEstadoEFerramentas`, `usarMenusNotasECaminho`, `usarFichasEInventario`, `usarPinoAbertoEPuzzle`, `usarDocumentos`, `usarRevelacaoECartoes` e `usarMedidaEConversa`. Cada um recebe um `ctx` tipado (`Pick<SessionProps, ...>` e `Pick<ReturnType<typeof usarX>, ...>` dos blocos de antes) e devolve o que o resto usa. No `Session`: `const x = usarX({ ...props, ...blocoAnterior })` e a desestruturação do que o próprio `main.tsx` usa.
  - **A tela da mesa** (dentro de `if (estaNaMesa(state))`): `calcularTelaDaMesa.ts` (os valores antes do JSX) e as seções, funções que recebem `ctx` e devolvem JSX, chamadas no lugar dos filhos de antes: `batalhaNoMapa`, `painelDoJogador`, `faixasECantos`, `cartoesDaMesa`, `recadosERespostas`, (o cartão do bilhete fica no `main.tsx`), `avisosERecusas` e `telasPorCima`. Não são componentes: não têm hook e não mudam a árvore do React (só um fragmento em volta de cada grupo).
  - Fora da mesa: `telaForaDaMesa.tsx` (espera, conectando, removido, encerrada, erro).
  - **A ordem dos estilos**: `ordemDosEstilos.ts` é o primeiro import do `main.tsx` e avalia, só com `import '...'`, os mesmos módulos que o `main.tsx` importava antes do corte, na mesma ordem. Os CSS entram nessa ordem e a cascata depende dela (`combate.css` e `batalha.css` dividem `.bt-janela`, `.bt-botao` e o `:root`). Sem ele, o corte invertia esses pares em silêncio. Não tire linha dele; módulo novo com CSS entra no fim.
  - Para mexer: o código está no `pagina/<assunto>`. Hook novo entra no bloco do assunto (a ordem dos hooks é a da chamada no `Session`); valor que outro bloco ou seção precisa sai no `return` do bloco e entra no `Pick` de quem usa.
  - Caracterização: os `main.*.test.tsx` (39 arquivos, montam a página com a conexão de mentira), `PlayerMarkCard.test.tsx` (lê o fonte do `main.tsx`) e `folhaSemGrimorio.test.ts`.
- Painéis e cartões: `PlayerPanel.tsx`, `PlayerPinCard.tsx`, `PlayerFicha.tsx`, `PlayerInventory.tsx`, `PlayerChat.tsx`...
- `PlayerPanel.tsx` (Fase 3, 11/12/2026; 895 linhas em 15/12, era 1.276): o painel do jogador. Ficou o componente `PlayerPanel`, as listas vazias estáveis, as abas e as variáveis CSS (`BAR_WIDTH_VAR`, `PANEL_SPACE_VAR`).
  - Continua exportando tudo o que exportava (reexporta de `painel/`): quem importa de `./PlayerPanel` não muda.
- `painel/` (Fase 3): os pedaços que saíram do `PlayerPanel.tsx`. Nenhum importa `../PlayerPanel` (sem ciclo).
  - `ajustes.ts`: `PlayerViewSettings`, o padrão, ler e guardar no aparelho (`loadPlayerSettings`, `savePlayerSettings`, a migração do brilho de 55%), `efeitosDoMapaLigados` e `followsOwnToken`.
  - `props.ts`: `PlayerPanelProps` e os tipos que o painel recebe (`PlayerCharacter`, `PlayerPanelChat`, `PlayerHideControls`, `BotaoDosDocumentos`). Só tipos.
  - `formaDoPainel.ts` (coluna ou gaveta pela janela, e o traço da aba ativa), `pecasPequenas.tsx` (medalha da ficha, letra do nome, ponto do chat, "Sair" com pergunta) e `acoesNoMapa.ts` (as peças de medir da batalha e a dica do modo ligado).
  - Caracterização: `painel/caracterizacao.test.tsx` (a superfície do módulo, os ajustes guardados e o HTML do painel em 19 formas, gravado antes do corte), mais os `PlayerPanel.*.test.tsx`.
- `PlayerPinCard.tsx` (Fase 3, 11/12/2026; 768 linhas, era 1.106): o cartão do ponto de interesse. Ficou o componente `PlayerPinCard`.
  - Continua exportando o que exportava (`CabecaDoPino`, reexportada de `cartaoDoPino/`): quem importa de `./PlayerPinCard` não muda.
- `cartaoDoPino/` (Fase 3): os pedaços que saíram do `PlayerPinCard.tsx`. Nenhum importa `../PlayerPinCard` (sem ciclo).
  - `props.ts` (`PlayerPinCardProps`, `PinDoCartao`; só tipos), `textos.ts` (os textos fixos do cartão e `textosDaPassagem`/`textosDaChave`/`textosDaEscada`), `CabecaDoPino.tsx` (a cabeça do pino, também usada pelo `PlayerPinChooser.tsx`) e `PlayerLoja.tsx` (a banca com preços).
  - Caracterização: `cartaoDoPino/caracterizacao.test.tsx` (o HTML do cartão em 51 formas do pino, as perguntas de passar e a cabeça, gravado antes do corte), mais os `PlayerPinCard.*.test.tsx`.
- `sonsDosObjetosDoJogador.ts` (14/12): os sons dos objetos do mapa perto da ficha dele. Escuta a conexão, não a tela do Pixi; quem instala é a página (`main.tsx`), a TV (`TableScreen.tsx`, que ouve pelas fichas do grupo) e a Visão de jogador (só sons prontos). O tocador e a mistura moram em `lib/sons/sonsDosObjetos/`.
- `vista/pocasNaCena.ts` (15/12/2026): as poças do recorte, sob a máscara do conhecido (faixas `pocasMask` e `pocasContainer`); repinta só quando o desenho muda. `data-pocas` no canvas conta as desenhadas.
- `vista/FurtividadeDaJogadora.tsx` (rotina de NPC, R5.2): a furtividade na tela dela, em DOM sobre o mapa (`main.tsx`): o anel do passo, o medidor de cada guarda que ela vê (`GRAU_MAXIMO_DO_MEDIDOR` degraus), "Te viram", a borda vermelha, "te alcançou" e a prisão. Só o que vem no fio (`FurtividadeNoFio`, `regras/vida/furtividade.ts`, lido por `conexao/leitoresDaVista.ts`); sem furtividade, nada. Textos em `components/vida/rotulosDaFurtividade.ts`, estilo em `components/vida/furtividade.css`.
- `efeitosDaTela/` (O CORPO NA TELA, 15/12/2026): o estado da ficha muda a tela dela. Só a configuração do mestre chega (`snapshot.corpoNaTela`, fora do patch: mudou, vem a tela inteira); o efeito sai das fichas DELA na página (`efeitosDaJogadora`, `regras/corpoNaTela.ts`, calculado no `main.tsx`).
  - A cor (borda vermelha que bate, verde do veneno) é DOM: `CorpoNaTela.tsx` + `corpoNaTela.css`, dentro do `pp-mapa-tremor`, depois das `PlayerView`, sem toque. O tremor e o balanço são da câmera, nunca CSS no canvas: `corpoNaCamera.ts` (`ligarCorpoNaCamera`, ligado no `PlayerView.tsx` logo depois do `montarCena`) guarda um deslocamento por cena e só o entrega (`deslocamentoDaCena`); quem põe o mundo é `posicionarMundo` (`vista/cameraDaCena.ts`), chamado pelo `applyCamera` e pelo relógio do corpo (o `PlayerView.tsx` passa a função ao `ligarCorpoNaCamera`, sem ciclo de import). Os toques seguem certos (`world.toLocal`). A foto do telhado (`vista/telhadosNaCena.ts`) tira o giro. É a camada que o impacto na tela (ideia 17) vai somar.
  - O verde é miolo (`.pp-corpo__verde`, sobre o mapa) + beira (`.pp-corpo__beira`, a faixa da borda). Com a vida baixa acesa, a beira apaga: a faixa é do vermelho (verde por baixo dele virava marrom; conselho, volta 2).
  - A conta do movimento é pura (`movimentoDoCorpo.ts`): tremor até 6,5 px (3,5-4 px na força 60), arrepio de 0,9 s a cada 2 s. Movimento reduzido: a câmera para e a batida para; fica a cor. A jogadora desliga tudo em "Efeitos do corpo" (`painel/ajustes.ts`, `efeitosDoCorpoLigados`). `canvas.dataset.corpo` = o deslocamento de agora (prova). Prova: `e2e/corpo-na-tela.spec.ts` e `docs/design/mecanicas/corpo-na-tela/`.
- Subpastas: `fechadura/`, `puzzle/` e `visaoDeTeste/` (o lado jogador da Visão de jogador).

## O que NÃO mora aqui
- A decisão. Quem decide é o mestre (`net/hostSession.ts`). O jogador só pede, mostra e prevê (movimento otimista, depois confirmado).
- Regra copiada do mestre. Ela mora em `client/src/regras/`, e daqui só se importa.
- O site do Lobby, que fica em `lobby-site/`. Ele reaproveita `components/batalha/BatalhaDoJogador.tsx`, como a página do jogador também faz (`pagina/batalhaNoMapa.tsx`).

## Imports
- Pode importar:
  - `lib/`, `regras/`, `types/` e `pixi/` (os módulos de desenho);
  - de `net/`, só os protocolos: `protocol.ts`, `protocoloDo*.ts`, `pacoteComprimido`;
  - `components/` (as telas compartilhadas, como a batalha);
  - `minigames/`, `puzzles/`, `documentos/` e `transicoes/`.
- Nunca `net/hostSession.ts` nem `net/hostBridge.ts` (hoje nenhum arquivo importa, e deve continuar assim).
- De `stores/`, quase nada: hoje só `somStore` (`sonsAoVivoDoJogador.ts`, `TableScreen.tsx`). A página do jogador não tem as stores do mestre.

## Plano de corte (Fase 3, item 5)
- `playerConnection.ts`: o leitor de mensagens sai por assunto, seguindo os `protocoloDo*.ts`. A validação passa a ser tolerante (Fase 2, item 2).
  - Feito em 11/12 (rodada 1): tipos, constantes, métodos devolvidos, quase todo o switch e parte dos ajudantes (ver `conexao/`).
  - Feito em 11/12 (rodada 2): as variáveis no `ctx` (`variaveis.ts`), o socket e a volta de queda, a tela, o movimento, os envios, o vídeo e os sons, a conversa e o resto do switch. O arquivo ficou abaixo de 1.000 linhas (781).
- `PlayerView.tsx`: usa as regras de `regras/` (a camada oculta já vem de `regras/camadas.ts`) e passa a usar o desenho do lado do mestre sempre que der.
  - Feito em 11/12 (rodada 1): tipos, props, desenho por assunto, as funções da closure em fábricas com `ctx` e os blocos do efeito de montagem (cena, relógios, gestos) em `vista/`. O arquivo ficou abaixo de 1.000 linhas (era 6.560).
  - Falta: o `setup`/desmontagem do efeito e o `redraw` (`vista/redesenho.ts`, ~570 linhas) ainda são os maiores pedaços; `vista/montarCena.ts` está perto de 1.000 linhas e não deve crescer (camada nova vai num módulo ao lado).
  - Passo 0 do plano das mecânicas (15/12/2026): a montagem da água e da cachoeira saiu para `vista/aguaNaCena.ts` (`montarAguaNaCena`, chamada no mesmo lugar e na mesma ordem); o `montarCena.ts` caiu de 992 para 954 linhas.
- `main.tsx`: os gestos e os pedidos saem por assunto.
  - Feito em 11/12 (rodada 1): as telas de entrada, a memória do aparelho, o convite, os tipos, os hooks do `Session` em 7 blocos e o render da mesa em seções (ver `pagina/`). O arquivo ficou abaixo de 1.000 linhas (462).
  - Falta (se for preciso): o JSX das `PlayerView` do mapa ao vivo (~170 linhas) e o `PlayerApp` (~170) ainda moram no `main.tsx`; as seções recebem `ctx` grandes (o `cartoesDaMesa` usa ~50 nomes) e podem virar menores por assunto.
- `PlayerPanel.tsx` e `PlayerPinCard.tsx`: feitos em 11/12 (rodada 1, faixa B): tipos, ajustes, textos e peças pequenas em `painel/` e `cartaoDoPino/`. Os dois ficaram abaixo de 1.000 linhas (885 e 768).
  - Falta (se for preciso): o corpo dos dois componentes continua inteiro (~780 e ~690 linhas). O próximo corte seria por seção do JSX (no painel: a aba Jogo, a barra de cima; no cartão: a passagem e os minigames), com as contas antes do JSX num hook ou função pura.
- O passo a passo de cada pedaço:
  1. Teste de caracterização da área.
  2. Mover sem mudar o comportamento.
  3. Rodar o teste da área, o `tsc` e o teste da campanha.
  4. `git commit -- <caminhos>`.

## Como testar a área
- Grupos de teste por prefixo: `playerConnection.*.test.ts` (88), `PlayerView.*.test.tsx` (42), `main.*.test.tsx` (39), `PlayerPanel.*` (22) e `PlayerPinCard.*` (18), mais `painel/` e `cartaoDoPino/` (a caracterização do corte, com snapshot em `__snapshots__/`).
- Um arquivo: `cd client; npx vitest run src/player/playerConnection.<assunto>.test.ts`.
- O grupo todo: `npx vitest run src/player/playerConnection.` (o filtro é por trecho do caminho).
- e2e com mestre e jogadora: os specs que usam `e2e/helpers/lanDeMentira.ts` (a jogadora é o `player.html` inteiro). Exemplos: `alcance-no-site-ao-andar.spec.ts` e `comigo-mochila-edicao-ao-vivo.spec.ts`.
- Para ver a tela do jogador no app, use a Visão de jogador (`visao-jogador.html`; diagrama `visao-de-jogador`).

## Pegadinhas reais (auditoria de 10/12/2026)
- **Leitor tolerante (Fase 2, 11/12/2026).**
  - No `'snapshot'`/`'delta'` (`conexao/despachoDaTela.ts`), só `rev`, `map` e `vision` são obrigatórios: tortos, recusam aquela tela e mandam `view.rejected`. Os aditivos (`explored`, `hazards`, `andares`, `luz`, `caminhos`...) passam por `leitorTolerante` (`lib/fio/leitorTolerante.ts`): torto sai sozinho com `console.warn` (rota e nome do campo, nunca o valor) e o resto da tela vale, sem `view.rejected`.
  - A caixa de reação (`lerReacao` em `net/batalha/estadoDaBatalhaNoFio.ts`, que o `net/protocoloDaBatalha.ts` reexporta) segue a mesma regra: opcional torto sai, e a reação chega.
  - Campo novo: ausente vale o padrão; torto, ignorado e registrado. Use `leitorTolerante`, não `return null`.
  - Desde 11/12 a mesma regra vale no recorte inteiro da batalha (`lerEstadoParaJogador`, cartas, registro, golpes, contras) e em `batalha.efeitos`, nos leitores do mestre dos `protocoloDo*.ts` (fogo, documento, objeto, tiro, jogo de mesa, a vista do puzzle por sub-vista e os pedidos da janela da Visão de jogador) e no `applyPatch` do `view.patch`.
  - No `applyPatch`, opcional torto vale como ausente (o de antes). Pedem a tela inteira só `map` e `vision` tortos, os remendos que não encaixam na base (`exploredEdits` sem base, `alto`) e a base errada.
  - O grupo (`partyTokens`) também chega no patch (14/12/2026): a página avisa com `view.patches` e `grupo: true` (`conexao/socketEVoltaDeQueda.ts`). Sem o aviso, o mestre manda a tela inteira.
  - A gente de fundo (R0.2a da rotina de NPC): o mesmo aviso leva `vida: true`, e a página guarda `state.gente` (`[n, x, y, ang, aparência]`, x e y em 1/16 de casa). Vem no `snapshot.vida` (ausente = ninguém) e no `patch.vida` (a lista inteira; `{ gente: [] }` = ninguém; ausente = a de antes), lidos por `lerGenteDaVida` (`conexao/leitoresDaVista.ts`, tolerante). Desenha desde o R0.3 (`vista/genteNaCena.ts`, com a camada de `pixi/gente/`, na faixa própria `genteDaVida` de `lib/camadas/ordem.ts`: desde o R1.3 sob a névoa, logo acima das luzes e abaixo do gás, da penumbra, dos telhados, das fichas e do mapa de luz; a gente escurece na beira da vista e à noite como o chão). Nunca dentro da camada do último avistamento: lá ela contava como contorno de colega e sumia na foto do telhado que fecha (`PlayerView.genteNaFaixa.test.tsx`). A mesma `vida` traz `cones`, `marcas` e `ondas` (`lerAvisosDaVida`, guardados em `state.avisosDaVida`; ausente no patch = os de antes). A onda vem uma vez só e a camada a anima sozinha. O `n` não é id: muda quando o figurante sai e volta, então nada aqui pode guardar coisa por ele entre aparições. Teste: `playerConnection.genteDaVida.test.ts`.
  - O CRONÔMETRO (14/12/2026): `cronometro` chega com a lista inteira que a jogadora vê (`conexao/despachoDoCronometro.ts`, só em jogo; `state.cronometros` com `recebidoEm`; lista vazia = nenhum). A página conta sozinha (`pagina/Cronometro.tsx`, montado em `recadosERespostas.tsx`, fora do `montarCena`) e esconde a lista depois de 25 s sem notícia (o mestre reenvia a cada 10 s). Página antiga ignora o tipo. A pausa que chega até 3 s depois de um zero é a ação do cronômetro (`pausaPeloCronometro`, `state.pausaDoCronometro`): a pílula diz "Cena parada", não "o outro grupo". O tique é `pagina/somDoTique.ts`. O zero com a frase e o tremor chega com `treme: true` no item (15/12, conselho, volta 4): a placa chama `onTremor` uma vez (só na virada, nem no reenvio nem em quem chega depois) e `recadosERespostas.tsx` treme o invólucro do mapa (`mapaQueTreme`, o `tremer` da batalha), sem o recado "Tudo treme!"; o tremor sem frase segue pelo `abalo`. A pilha publica o próprio pé em `--pp-crono-fundo` e o recado do mestre (`.pp-note`, o abalo do zero) abre abaixo dela (`pagina/cronometro.css`): placa e recado nunca um sobre o outro, e com placa na tela o recado começa depois do painel aberto (`--pp-painel-ocupa`).
  - O patch mantém o `place` e atualiza a miniatura dele: com tela inteira rara, o que o `applyPatch` apagar fica apagado.
- **Despacho protegido.** `handleMessage` roda cada mensagem por `rodarRotaProtegida` (`lib/fio/rotaProtegida.ts`): rota que lança vira aviso e a próxima é tratada. Sem rollback: o `state` que já mudou fica.
- **Validadores:** `isRecord`, `isFiniteNumber` e `isStringList` vêm de `lib/fio/validar.ts` (por apelido). Não copie de novo.
- **A regra do mestre e daqui mora num lugar só: `client/src/regras/`** (o `CLAUDE.md` de lá diz quem chama cada uma). Importe de lá; escrever a conta à mão aqui faz o app e o site divergirem.
  - alcance até o pino (`alcancaPino`), congelado (`estaCongelada`), ajudante (`quemPodeIrAFrente`, com o `contrato` do recorte) e passageiro (`vaiABordoSemDirigir` sobre a marca `aBordo`);
  - camada oculta (salas, paredes, portas): `planoVisivel` e `paredesVisiveis` (`regras/camadas.ts`), só aqui. O mestre (`pixi/PixiCanvas.tsx` e `pixi/canvas/`) lê pelo mapa v2 (`contextoDeCamadas`, `lib/camadas/consulta.ts`); trocar lá muda o minimapa dele.
- **Componentes compartilhados.** `components/batalha/BatalhaDoJogador.tsx` é usado aqui e no site do Lobby (`lobby-site/telas/treino`). Mudança ali vale para os dois.
- **Leitura.** Nenhum arquivo daqui passa de 1.000 linhas. Os maiores (`vista/montarCena.ts`, 964; `PlayerPanel.tsx`, 895; `puzzle/TelaDoPuzzle.tsx`, 834) ainda pedem `rg -n` e `offset`/`limit`.
- **O rio seco pela comporta (14/12/2026).** A tela dela não lê comporta nenhuma: o rio chega seco no recorte (`RecorteDaAgua.seco`), `vista/redesenho.ts` passa ao desenho por `secosDasAguas` (`lib/agua/comporta.ts`) e acorda a cachoeira (`scene.cachoeira.acordar()`, que seca junto pelo `secoNoRio` ligado em `vista/aguaNaCena.ts`), e a recusa do passo (`aguaDoRecorteQueBarra`, `lib/agua/regra.ts`) já pula o trecho seco. A página antiga ignora o campo e mostra o rio cheio.
  - A ficha que a água que volta empurra (o mestre já a manda na margem) só desliza quando a frente da água chega a ela: `esperaDaAguaQueVolta` (`vista/aguaNaCena.ts`, pela `aguaDoMapa.esperaDaFrente`) dá a `espera` do `syncGlide` (`tokenGlide.ts`) no `redesenho.ts`. Teste: `tokenGlide.test.ts` e `lib/agua/secaDoRio.test.ts` (`msAte`).
