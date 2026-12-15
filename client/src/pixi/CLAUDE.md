# client/src/pixi: o desenho Pixi

## O que mora aqui
- `PixiCanvas.tsx` (cerca de 650 linhas em 11/12/2026, eram 10.795): o componente do mapa do editor do mestre. Guarda as pontes (refs) das props, o campo de nome, os menus e o `useEffect` que monta o Pixi. O `useEffect`:
  - monta o `contextoDoEditor` (`canvas/contextoDoEditor.ts`: o contêiner, o app, as pontes, os setters, e `destroyed`/`initialized` por get/set);
  - faz os `await` do `app.init` (o contorno do chão, a GPU, `proximaTarefa`) e, dali em diante, tudo é síncrono, no mesmo passo de antes;
  - cria o `gesto` (`criarEstadoDoGesto`) e as `tardias` (`criarLigacoesTardias`), chama `montarACenaDoEditor`, depois `ligarOGestoDoEditor`, e devolve `() => limparOEditor(...)`;
  - na desmontagem, chama essa limpeza ANTES do `app.destroy`.
- A montagem do editor, em `canvas/`, na ordem em que roda:
  - `canvas/montagemDoEditor.ts` (`montarACenaDoEditor`): o `if (destroyed)` depois do `init`, e as fábricas `criarCamadasDoMapa`, `criarCameraDoEditor`, `criarCamadasDaSessao`, `criarConsultasDoMapa`, as de `canvas/desenho/`, `criarImagemDaCena` e `ligarAsReacoesDoMapa`, nessa ordem. Devolve a `CenaDoEditor`: os `const` que o gesto e a limpeza usam, e os `let` de lá (`camera`, o laser, os temporizadores das miniaturas e das fichas) como get/set.
  - `canvas/gestoDoEditor.ts` (`ligarOGestoDoEditor`): as funções de apoio do gesto, o `contextoDoPonteiro` e os ouvintes do ponteiro, do duplo clique, do clique direito, do menu da parede, do teclado (`criarTecladoDoCanvas`) e da roda (`onWheel`). Devolve o `GestoLigado` (os ouvintes que a limpeza tira).
  - `canvas/limpezaDoEditor.ts` (`limparOEditor`): tickers, `unsubscribe*`, ouvintes, renderers e as pontes zeradas, na ordem de antes.
  - `canvas/estadoDoGesto.ts` (`EstadoDoGesto`, `criarEstadoDoGesto`): o estado vivo do gesto (`mode`, os `dragging*`, os rascunhos, o hover, `spaceHeld`, o rótulo em edição, as anotações do clique direito). Eram cerca de 100 `let` no `useEffect`; os comentários de cada um estão no tipo. Estado novo do gesto vira campo aqui.
  - `canvas/ligacoesTardias.ts`: os 8 nomes do gesto que a montagem cita antes de eles existirem (`clearDrafts`, `clickSelectMap`, `pinAt`, `runShortcut`, `hideAltMeasure`, `applySnap`, `updateCursor`, `redrawHover`). A montagem lê `tardias.nome`; o gesto grava cada um logo depois de criá-lo. Antes disso, cada um lança o `ReferenceError` do `const` de antes.
- Módulos de desenho e de estado do render:
  - `draw*.ts` e `*Renderer.ts` (`tokensRenderer.ts`, `telhadosRenderer.ts`);
  - `pilhaDeCamadas.ts`, `mapaDeLuz.ts`, `aguaDoMapa.ts`, `rasterDosMoveis.ts`;
  - `world.ts`, com o tipo `Point`, que é importado no app inteiro.
- Pedaços que saíram dos gigantes de desenho (Fase 3, 11/12/2026). O arquivo de origem continua exportando tudo o que exportava (reexporta daqui), então quem chama não muda:
  - `agua/shaderDaAgua.ts`: o vértice e o pixel da água e da lava, e `PONTES_NA_AGUA` (o shader a usa). O programa e o resto ficam em `aguaDoMapa.ts`. Teste: `aguaDoMapa.shader.test.ts` (hash do texto).
    - O RIO SECO PELA COMPORTA (14/12): `aguaDoMapa.setSecos` recebe, por id, de onde cada rio seca (`secosDasAguas` de `lib/agua/comporta.ts`: no mestre, das comportas do mapa inteiro; no jogador, do `RecorteDaAgua.seco`). A água sai ou volta no tempo da comporta pelo `criarSecasDosRios` (`lib/agua/secaDoRio.ts`, no molde da troca de nível) e chega ao shader no `uSecos` (o corte e o pedaço seco, por vaga). O leito seco (lama marrom, seixos, poças) é pintado no lugar da água, sem correnteza nem espuma. Volta 2 (14/12): fechar e abrir têm curvas próprias (`curvaDeFechar`, `curvaDeAbrir`); a frente é torta; logo atrás da água que sai, o leito ENCHARCADO (mais escuro, secando com a distância) e, logo antes do leito, a água RASA mais clara. Volta 3 (14/12): a frente anda só até a PONTA REAL do rio (`fimDoRio`: o último ponto mais `FOLGA_DA_FRENTE_U`, a frente torta; a ponta redonda não conta, o comprimento do campo para nela) no tempo da ficha, nas curvas quase retas de `secaDoRio.ts`, e nasce na beira de baixo da peça (`SOB_A_COMPORTA_U`, meia casa: o 1º décimo já aparece); o encharcado não anda mais além da foz: ele some nos últimos 15% do fechar pela força `molhado` do animador, que vai no `uVagas.w`. As POÇAS do leito seco são redondas e curtas, uma por célula sorteada de 46 u (`sorteio` no shader), só onde o meio delas cai no fundo do canal. A COMPORTA pede as duas versões (aberta e fechada) na mesma passada do desenho (`drawPropSilhouettes.ts`): o 1º fechar da sessão não mostra mais o desenho de linhas provisório. A CACHOEIRA seca junto (`cachoeiraDoMapa.ts`): cada cortina lê `aguaDoMapa.secoNoRio(id, s)` na medida dela no rio (`sNoRio`) e some ou volta em 0,35 s pelo atributo `aSeca`; quem chama `setSecos` chama `cachoeira.acordar()` logo depois. Chamam: `canvas/desenho/renderersDoMapa.ts` e `player/vista/redesenho.ts` (a ligação `secoNoRio`/`secando` em `canvas/camadasDoMapa.ts` e `player/vista/montarCena.ts`). Prova na tela: `e2e/prova-comporta.spec.ts` e `e2e/prova-comporta-jornada.spec.ts` (PROVA_COMPORTA=1; sem o `chromium-1234` na máquina, `LAB_NAVEGADOR` aponta o `chromium-1243`).
  - `ambiente/shaderDasParticulas.ts`: o vértice e o pixel das partículas do Ambiente. O véu do relâmpago fica em `drawAmbiente.ts`, junto de quem o usa. Teste: `drawAmbiente.shader.test.ts`. Cor (14/12): a fumaça tingida vira gás (novelo largo, borda rasgada, rente ao chão); as cores prontas e a leitura moram em `lib/corDoAmbiente.ts`, e a névoa tem a máscara da cor do pincel em `drawNeblina.ts` (`uMascaraDaCor`).
  - `gasDoPerigo.ts` (14/12): a zona de perigo de FUMAÇA ou VAPOR como gás de verdade (shader; sem ele, a mancha de antes em `drawHazards.ts`). `criarPerigosDasSalas` serve o editor (`canvas/camadasDoMapa.ts`) e o jogador (`player/vista/gasNaCena.ts`). O gás fica aberto em todo o alcance da ficha (2 casas) e só fecha além dele: fechar antes tapa móvel que ela tem direito de ver. Na sala com gás, quem escurece é o gás, e não a borda redonda da penumbra (`uNoGas` em `mapaDePenumbra.ts`). Teste: `gasDoPerigo.test.ts` e `e2e/clima-com-cor.spec.ts`.
  - `sonsDosObjetosNoEditor.ts` (14/12): o mestre ouve os objetos perto do meio da tela. Nasce em `canvas/desenho/renderersDoMapa.ts`, anda no `tickMapaDeLuz` (um passo a cada ~0,1 s) e morre em `limpezaDoEditor.ts`. O brilho do objeto é uma luz a mais de `lib/luzDoItem.ts`; o único desenho próprio dele é o núcleo que tinge o objeto de dia (`tingeDoObjeto`, em `drawLights.ts`: um disco que multiplica a cor, no passo do ritmo, igual no editor e no jogador).
  - `escadaDeBueiro.ts` (14/12, mecânica 3a): a escada com `feitio: 'bueiro'` (só na reta; `ehEscadaDeBueiro` e `bocaDoBueiro` em `lib/stairs.ts`), vista de cima no Meio-Termo: colar de pedra, aro de ferro, poço em perspectiva e a escada de madeira sumindo no escuro (desce), ou o chão de baixo liso com a escada inteira em pé e a sombra dela (sobe). A boca é a Largura: ligar o bueiro e mudar a Largura acertam o lance no diâmetro, com o meio parado (`lanceNaLarguraDaBoca`), e clique, borracha, área e alcance leem o círculo (`circuloDaEscada`); a névoa amostra o lance, que fica dentro dele. Com o bueiro ligado, o Comprimento, a Curva e o Acabamento da ficha ficam cinza (`StairControls.tsx`). `drawStairs.ts` só separa os bueiros e chama; o realce do hover é o círculo (`drawHover.ts`). Teste: `escadaDeBueiro.test.ts` (o mapa antigo desenha igual), `lib/stairs.bueiro.test.ts` (recorte, boca = Largura e toque no círculo) e `e2e/prova-bueiro.spec.ts` (PROVA_BUEIRO=1, fotos e p95 em `docs/design/mecanicas/bueiro/`).
  - `moveis/chaveDoMovel.ts` (a chave da imagem do Meio-Termo: nível, pegada, curva da cerca, texto, semente, e as contas pequenas da silhueta) e `moveis/chaveDesenhada.ts` (a chave do móvel e da planta no Desenhado). O cache e a fila ficam em `rasterDosMoveis.ts`. Teste: `rasterDosMoveis.chaves.test.ts` (hash das chaves de todo tipo).
  - `fichas/`, do `tokensRenderer.ts`: `desenhoDaFicha.ts` (fantasma, selo do Volto já, tracejado do segredo, levantar, poses do anel da vez), `tiposDoRenderer.ts` (`TokensMotion`, `TokenGlideContext`, `TokensRenderer`), `entradaDaFicha.ts` (`TokenEntry`, `TokenPaint`, os vazios do `draw`, tempos e curvas) e `pecasDaFicha.ts` (balão do guarda, sprite com máscara, barra de vida, círculo, textura do arquivo: só leem a entrada). O closure `createTokensRenderer` fica em `tokensRenderer.ts`. Teste: os `tokensRenderer.*.test.ts` (o anel da vez: `tokensRenderer.vez.test.ts`).
- `gente/` (R0.3 da rotina de NPC): a vida desenhada, igual no mestre e na jogadora.
  - `bonecoDaGente.ts`: o boneco do protótipo (sombra, ombros com brilho e contorno, cabeça, cabelo), nunca um disco; 40 aparências num atlas de 8×5 feito uma vez, e a marca "?"/"!". Sem canvas 2d (teste), textura branca.
  - `camadaDaGente.ts` (`criarCamadaDaGente`): bonecos em sprite reaproveitado por id, deslizando no intervalo entre as duas últimas mudanças da gente (cerca de 400 ms; o boneco com o mesmo alvo não recomeça o deslize) e balançando ao andar; cones (um `Graphics`), marcas que nascem crescendo e ondas do barulho pintadas casa a casa. O tique do ticker só fica ligado enquanto algo se mexe; com movimento reduzido, nada balança nem desliza. Com a sonda ligada, guarda o tempo de cada `mostrar` (`mostrarMs`).
  - Mestre: `canvas/desenho/genteNoMapa.ts` assina o `vidaStore` e desenha a cena aberta na faixa `genteDaVida` (`lib/camadas/ordem.ts`: embaixo das fichas e do mapa de luz). Jogadora: `player/vista/genteNaCena.ts`.
  - Sonda: `__labSonda.vidaMestre` e `__labSonda.vidaJogador` (o spec `desempenho/peso-da-rotina.spec.ts` lê).
- Gestos por ferramenta, **o molde para partir o `pointerdown`**:
  - `*Gesture.ts`, 13 arquivos: `wallGesture.ts`, `wheelGesture.ts`, `laserGesture.ts`...
  - `*NoEditor.ts`, 10 arquivos: `aguaNoEditor.ts`, `carimboNoEditor.ts`, `neblinaNoEditor.ts`...
- `auras/`: o estado e o desenho das auras.
- `canvas/`: o que saiu do `useEffect` do `PixiCanvas.tsx` (Fase 3). Cada módulo recebe um contexto tipado, montado uma vez na montagem ou no gesto. O estado vivo do gesto chega inteiro no campo `gesto` (`ctx.gesto.mode`, `ctx.gesto.spaceHeld`...), então o canvas e os módulos leem e trocam o mesmo objeto. O resto do estado vivo (a câmera, o laser, os temporizadores) chega por get/set.
  - `canvas/teclado.ts`: `keydown`, `keydown` de captura (tira o último ponto do rascunho) e `keyup`. A seta só empurra a seleção se ninguém a usou antes: com o foco num controle deslizante ou num rádio ela é dele (`lib/keymap.ts`), e com `preventDefault` de um controle próprio também. Teste: `PixiCanvas.teclado.test.tsx`.
  - `canvas/ponteiro/alcasDaSelecao.ts`: o aperto numa alça do item escolhido sozinho, inclusive as da Sala (girar, canto, vértice, meio de lado). Teste: `PixiCanvas.alcas.test.tsx` (a luz fica de fora: o halo pede canvas 2d).
  - `canvas/ponteiro/contexto.ts`: `ContextoDoPonteiro`, o que o pointerdown, o pointerup, o pointerupoutside, o pointermove, o duplo clique e o clique direito usam do canvas. Campo sem `readonly` = algum módulo escreve nele. Nome novo que um ramo passar a usar entra aqui e no objeto `contextoDoPonteiro` de `gestoDoEditor.ts`; estado novo do gesto entra só no `EstadoDoGesto`.
  - `canvas/ponteiro/apertar.ts` (`pointerdown`: pan, mira, clique direito e o aperto de cada ferramenta de desenho) e `apertarNaSelecao.ts` (a continuação: alças, arrasto do corpo e da seleção, camada travada, laço, escolha pelo clique; os locais que o começo leu chegam em `ApertoNaSelecao`).
  - `canvas/ponteiro/soltar.ts` (`pointerup`), `soltarFora.ts` (`pointerupoutside`) e `mover.ts` (`pointermove`): o corpo de antes, com os nomes do closure como `ctx.nome`. Teste: os `PixiCanvas.*.test.tsx` que arrastam e soltam; o soltar fora tem `PixiCanvas.soltarFora.test.tsx`.
  - `canvas/ponteiro/duploClique.ts` (`dblclick`: vértice, nome da Sala, fechar o traçado) e `cliqueDireito.ts` (`contextmenu`: menu da ficha, da seleção e da porta). Teste: `PixiCanvas.movimento`, `menuDaParede` e `objetos`.
  - `canvas/ponteiro/folgas.ts` (folgas de clique: luz, região, pino de viagem, ficha escolhida, os dois toques do traçado) e `canvas/ponteiro/arrastoDaFicha.ts` (`segurarNoArrasto`, `andarDoMestreNaBatalha`): o que o canvas e os módulos do ponteiro dividem.
  - `canvas/tiposDoGesto.ts`: os formatos do estado do gesto (guia do arrasto, cópia do Alt armada, campo de nome).
  - `canvas/apoioDoCanvas.ts` (as constantes e funções pequenas do topo do canvas, como `EMPTY_FLOOR` e `prefersReducedMotion`) e `canvas/propsDoCanvas.ts` (`PixiCanvasProps`).
  - Montagem do `useEffect`, no molde de fábrica (o campo de nome que um bloco passar a usar entra no `Contexto*` dele e no objeto do canvas):
    - `canvas/camadasDoMapa.ts` (`criarCamadasDoMapa`): o `world`, cada camada, os gestos que pintam no rascunho e a pilha de camadas.
    - `canvas/cameraDoEditor.ts` (`criarCameraDoEditor`): `positionWorld`, `syncTextResolution`, `applyCamera`, enquadrar, o pedido de câmera.
    - `canvas/camadasDaSessao.ts` (`criarCamadasDaSessao`): sinais, destinos, lasers, medidas e visão dos jogadores, com os tiques.
    - `canvas/consultasDoMapa.ts` (`criarConsultasDoMapa`): miniaturas dos pinos, piso em edição, `sceneState`, `atualizarPilha`.
    - `canvas/desenho/`: `gradeDoMapa.ts` (grade, máscaras, grade da batalha, moldura), `pinturaDasFormas.ts` (paredes, luzes, regiões, telhados, desenhos, escadas, alças, pinos, chão, linhas), `montagemDasFormas.ts` (`shapesSnapshot`, `montagemDaCena`, `redrawShapeLayers`), `fichasNoMapa.ts` (Judge, fichas, fantasma), `renderersDoMapa.ts` (renderers por nó, mapa de luz, neblina, partículas, tique da luz) e `cenaDoMapa.ts` (raster, moldura, objetos, fundo, piso de baixo, `redrawScene`).
    - `canvas/imagemDaCena.ts` (`criarImagemDaCena`): "Exportar imagem" e a miniatura da lista de Cenas.
    - `canvas/reacoesDoMapa.ts` (`ligarAsReacoesDoMapa`): as assinaturas das stores, o tamanho do canvas, o zoom da roda, o deslize, o fantasma do endireitar; devolve cada `unsubscribe*` para a limpeza.
    - `canvas/ponteiro/apoioDoGesto.ts` (`criarApoioDoGesto`: campo de texto, `toWorldPoint`, `applySnap`, cópia do Alt), `canvas/ponteiro/gestosDoPincel.ts` (`criarGestosDoPincel`: passada da borracha, pincel de revelar, penhasco, anel do pincel, texturas, carimbo, blocos, `floorHitAt`) e `canvas/ponteiro/cursorERascunho.ts` (`criarCursorERascunho`: `updateCursor`, `resolveHoverAtIdle`, tirar o último ponto, o rascunho que some ao trocar de ferramenta, cena ou piso).
    - Teste: os `PixiCanvas.*.test.tsx` (todos montam o canvas inteiro), `canvas/desenho/desenhosPeloMapa.test.ts` (guarda no texto) e `lib/campanhaInteira.idaEVolta.test.ts`.
  - Grupos de funções de apoio do gesto, no molde de fábrica: `criarX(ctx)` recebe um contexto próprio (com o `gesto` inteiro) e devolve as funções; `gestoDoEditor.ts` faz `const { a, b } = criarX(contextoX)` no mesmo lugar onde elas moravam, então a ordem de criação não muda.
    - `canvas/ponteiro/guiasDoArrasto.ts` (`criarGuiasDoArrasto`): guias inteligentes, cotas de vão, medidor do Alt, começo do arrasto com guia de cada peça, grude do ponto, ponta puxada. Teste: `PixiCanvas.guias.test.tsx`.
    - `canvas/ponteiro/alvoDoClique.ts` (`criarAlvoDoClique`): o que o clique pega (`hitTestMap`, `clickSelectMap`, `pinAt`, `seloAt`, `papelAt`), o desafio e o papel marcados pelo clique e a seleção do clique com o grupo.
    - `canvas/ponteiro/borracha.ts` (`criarBorracha`): `eraseAt`, o toque da borracha (inteiro ou só a parte). Teste: `PixiCanvas.camadaTravada` e `fantasmaDeTeste`.
    - `canvas/ponteiro/passoDaFicha.ts` (`criarPassoDaFicha`): o passo da ficha arrastada (guia, encaixe, número de quadrados), o passo refeito pelo Ctrl e o aperto com Ctrl que vira arrasto. Teste: `PixiCanvas.movimento` e `teclado`.
    - `canvas/ponteiro/rascunhoComGuia.ts` (`criarRascunhoComGuia`): ímã de vértice, modo da guia, começo e fim do traço e da forma com guia e grude, Sala nova encaixada na de fora. Teste: `PixiCanvas.guias.test.tsx`.
    - `canvas/ponteiro/rascunhosDoTracado.ts` (`criarRascunhosDoTracado`): limpar os rascunhos, chão e corredor arrastados, caminho ponto a ponto, fechamento da Região, da parede livre, da Sala livre, do polígono e do caminho, prévia do traçado. Teste: os `PixiCanvas.*.test.tsx` que desenham e `PixiCanvas.soltarFora.test.tsx`.
- Diagramas: `arquitetura-render-editor` e `pilha-de-camadas`.

## O que NÃO mora aqui
- Regra do jogo: quem alcança o quê, o que o jogador vê, quem pode agir. Isso é de `lib/` e de `regras/`. O Pixi só desenha o resultado.
- O recorte da névoa do jogador: é `lib/fogFilter.ts` (as fases em `lib/nevoa/`). Aqui só se desenha a vista.
- Estado do editor: é de `stores/`. Gesto lê e escreve store, mas não guarda estado próprio que precise sobreviver ao desmontar.
- Tela React de painel: é de `components/`.

## Imports
- Pode importar `lib/`, `types/` e `stores/`. Hoje 66 arquivos daqui importam store: os `*NoEditor`/`*Gesture` e os módulos de `canvas/`, que herdaram os imports do `PixiCanvas.tsx`.
- **Quem importa daqui: o editor e o jogador.** `player/` importa 84 módulos de `pixi/`.
- Módulo usado pelo jogador e que importa store leva a store junto para a página do jogador. Os de hoje:
  - `drawTexturas.ts` → `chaoLeveStore`;
  - `pilhaDeCamadas.ts` → `telhadosNoEditor`;
  - `cameraDaBatalha.ts` → `batalha/miraNoMapa`.
- Não acrescente store do mestre a um módulo que o jogador usa.
- Daqui para `net/` e `player/` só existem os de hoje: `net/fechaduraDoMestre` (hoje em `canvas/ponteiro/duploClique.ts`), `player/tokenGlide` e `player/edgeFollow`, mais o tipo `FantasmaDeTeste` de `net/visaoDeTeste/tipos` (só `import type`). Não crie novos.

## Plano de corte (Fase 3, item 1: é o primeiro, com 58 consertos em 60 dias)
1. ~~O teclado sai para um módulo próprio.~~ Feito em 11/12/2026: `canvas/teclado.ts`.
2. O ponteiro sai do `useEffect`. Já saíram as alças da seleção única (`canvas/ponteiro/alcasDaSelecao.ts`) e, inteiros, o `pointerup`, o `pointerupoutside` e o `pointermove` (`canvas/ponteiro/`). Saiu também o `pointerdown`, em dois módulos (`apertar.ts` e `apertarNaSelecao.ts`), o duplo clique e o clique direito. A roda (`onWheel`) e as funções de apoio do gesto foram junto com o resto do `setup`, para `gestoDoEditor.ts`.
3. ~~Depois saem as camadas e o desenho.~~ Feito em 11/12/2026: `canvas/camadasDoMapa.ts` e `canvas/desenho/`.
4. ~~O estado do gesto, o `contextoDoPonteiro` e a limpeza.~~ Feito em 11/12/2026: os `let` viraram o `EstadoDoGesto`, que os contextos recebem inteiro, e o `setup` saiu em três módulos (`montagemDoEditor.ts`, `gestoDoEditor.ts`, `limpezaDoEditor.ts`). O `PixiCanvas.tsx` ficou abaixo de 1.000 linhas.
5. Próximo, se valer a pena: cada ramo dos módulos do ponteiro (`apertar.ts`, `mover.ts`, `soltar.ts`) vira um `<ferramenta>Gesture.ts` ou `<ferramenta>NoEditor.ts`.

O passo a passo de cada pedaço:
1. Teste de caracterização.
2. Mover sem mudar o comportamento.
3. Rodar o teste da área, o `tsc` e o teste da campanha.
4. `git commit -- <caminhos>`.

## Como testar a área
- `PixiCanvas.*.test.tsx` (18). Os maiores: `guias`, `fantasmaDeTeste`, `objetos`, `movimento`, `texturas`.
  `cd client; npx vitest run src/pixi/PixiCanvas.movimento.test.tsx`
- `rasterDosMoveis.sementes*.test.ts` está no projeto `lento` (minutos). Não rode à toa.
- e2e:
  - `e2e/task-camadas-golden.spec.ts` compara a tela com uma imagem guardada (`*-snapshots/`);
  - `e2e/task-canvas-resize.spec.ts`;
  - as jornadas por clique (`task-jornada-*.spec.ts`).
- Prova de tela só por clique: estado forçado por código já escondeu bug real.
- Desempenho: `node scripts/medir-desempenho.cjs` (mapa grande, sintético e real; a lista de casos está no cabeçalho do script).

## Pegadinhas reais (auditoria de 10/12/2026)
- **A limpeza roda antes do `app.destroy`.** Ela (tickers, assinaturas da store, listeners) mora em `limpezaDoEditor.ts`, e o `useEffect` a chama **antes** do `app.destroy`; inverter essa ordem já travou o editor (comentário no fim do `useEffect`).
- **Nada de `await` depois do `init`.** A montagem, o gesto e o `return` da limpeza rodam no mesmo passo, sem tarefa no meio (as assinaturas das stores nascem antes de qualquer outra coisa rodar). Não transforme `montarACenaDoEditor` nem `ligarOGestoDoEditor` em `async`.
- **Fábrica que chama redesenho na hora quebra a montagem.** O que uma fábrica de `canvas/` devolve só existe depois que ela volta. Se ela mesma chamar, durante a criação, algo que passa por outro contexto e lê um nome que ela devolve (`redrawShapes` → `paintFloor` → `ctx.clearMapRaster`), dá `ReferenceError: Cannot access ... before initialization` e o editor não monta. Por isso as primeiras pinturas (`redrawGrid()`, `redrawShapes()`...) ficam em `montagemDoEditor.ts`, logo depois de `criarCenaDoMapa`. O mesmo vale para as `tardias`: a montagem só pode lê-las dentro de getter ou de função chamada depois.
- **Camada oculta nos dois lados.** O jogador lê a camada oculta (salas, paredes, portas) por `regras/camadas.ts` (Fase 2), só em `player/vista/`. O mestre lê pelo mapa v2 (`contextoDeCamadas`, `lib/camadas/consulta.ts`), e ainda sobram `hiddenLayers.includes(...)` à mão em `canvas/desenho/cenaDoMapa.ts` e `canvas/desenho/montagemDasFormas.ts`. Mudar a regra de um lado sem conferir o outro faz o editor e o jogador mostrarem coisas diferentes.
- **Opacidade de 0% conta como oculta.** O alfa da pilha só alcança os nós da camada. Quem desenha a partir de uma camada fora do nó dela (a silhueta do piso que recorta a grade, em `canvas/desenho/gradeDoMapa.ts`) pergunta `contextoDeCamadas(map).aparece(id)`, e não `mestreVe(id)`. O portão de `gridMask` (`shapesRedraw.ts`) depende do mesmo `aparece`: de 1% a 100% arrastar o slider não refaz a silhueta. Teste: `PixiCanvas.opacidadeDaSala.test.tsx`.
- **Mudança vale para os dois lados.** Um `draw*` mudado aqui muda também a página do jogador. Confira os dois.
- **Leitura.** Os módulos de `canvas/` têm até cerca de 700 linhas (o maior, `canvas/ponteiro/mover.ts`, 701). Use `rg -n` e depois `offset`/`limit`, e prefira ler só o ramo da ferramenta que interessa.
