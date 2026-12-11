# client/src/pixi: o desenho Pixi

## O que mora aqui
- `PixiCanvas.tsx` ⚠ (cerca de 2.800 linhas em 11/12/2026, eram 10.795): o mapa do editor do mestre. O `useEffect` dele hoje quase só monta contextos e chama fábricas, na ordem de antes. Procure pelo nome:
  - `criarCamadasDoMapa`, `criarCameraDoEditor`, `criarCamadasDaSessao`, `criarConsultasDoMapa`, as fábricas de `canvas/desenho/`, `criarImagemDaCena` e `ligarAsReacoesDoMapa`, nessa ordem;
  - depois, os `let` do estado do gesto (`mode`, `dragging*`...), que continuam no canvas, e as funções de apoio que ainda moram nele;
  - `contextoDoPonteiro` (o objeto get/set que os módulos de `canvas/ponteiro/` recebem) e os ouvintes do ponteiro, do teclado (`criarTecladoDoCanvas`) e da roda (`onWheel`);
  - a limpeza no fim (tickers, `unsubscribe*`, ouvintes), que roda antes do `app.destroy`.
- Módulos de desenho e de estado do render:
  - `draw*.ts` e `*Renderer.ts` (`tokensRenderer.ts`, `telhadosRenderer.ts`);
  - `pilhaDeCamadas.ts`, `mapaDeLuz.ts`, `aguaDoMapa.ts`, `rasterDosMoveis.ts`;
  - `world.ts`, com o tipo `Point`, que é importado no app inteiro.
- Gestos por ferramenta, **o molde para partir o `pointerdown`**:
  - `*Gesture.ts`, 13 arquivos: `wallGesture.ts`, `wheelGesture.ts`, `laserGesture.ts`...
  - `*NoEditor.ts`, 10 arquivos: `aguaNoEditor.ts`, `carimboNoEditor.ts`, `neblinaNoEditor.ts`...
- `auras/`: o estado e o desenho das auras.
- `canvas/`: o que saiu do `useEffect` do `PixiCanvas.tsx` (Fase 3). Cada módulo recebe um contexto tipado, montado uma vez no `useEffect`; o estado vivo do gesto (`mode`, `spaceHeld`, os `dragging*`...) continua morando lá e chega por get/set, então o canvas e o módulo leem sempre o mesmo valor.
  - `canvas/teclado.ts`: `keydown`, `keydown` de captura (tira o último ponto do rascunho) e `keyup`. Teste: `PixiCanvas.teclado.test.tsx`.
  - `canvas/ponteiro/alcasDaSelecao.ts`: o aperto numa alça do item escolhido sozinho, inclusive as da Sala (girar, canto, vértice, meio de lado). Teste: `PixiCanvas.alcas.test.tsx` (a luz fica de fora: o halo pede canvas 2d).
  - `canvas/ponteiro/contexto.ts`: `ContextoDoPonteiro`, o que o pointerdown, o pointerup, o pointerupoutside, o pointermove, o duplo clique e o clique direito usam do `useEffect`. Campo sem `readonly` = algum módulo escreve nele. Nome novo que um ramo movido passar a usar entra aqui e no objeto `contextoDoPonteiro` do canvas.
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
  - Grupos de funções de apoio do gesto, no molde de fábrica: `criarX(ctx)` recebe um contexto próprio (get/set sobre os `let` do canvas) e devolve as funções; o canvas faz `const { a, b } = criarX(contextoX)` no mesmo lugar onde elas moravam, então a ordem de criação não muda.
    - `canvas/ponteiro/guiasDoArrasto.ts` (`criarGuiasDoArrasto`): guias inteligentes, cotas de vão, medidor do Alt, começo do arrasto com guia de cada peça, grude do ponto, ponta puxada. Teste: `PixiCanvas.guias.test.tsx`.
    - `canvas/ponteiro/alvoDoClique.ts` (`criarAlvoDoClique`): o que o clique pega (`hitTestMap`, `clickSelectMap`, `pinAt`, `seloAt`, `papelAt`), o desafio e o papel marcados pelo clique e a seleção do clique com o grupo.
    - `canvas/ponteiro/borracha.ts` (`criarBorracha`): `eraseAt`, o toque da borracha (inteiro ou só a parte). Teste: `PixiCanvas.camadaTravada` e `fantasmaDeTeste`.
    - `canvas/ponteiro/passoDaFicha.ts` (`criarPassoDaFicha`): o passo da ficha arrastada (guia, encaixe, número de quadrados), o passo refeito pelo Ctrl e o aperto com Ctrl que vira arrasto. Teste: `PixiCanvas.movimento` e `teclado`.
    - `canvas/ponteiro/rascunhoComGuia.ts` (`criarRascunhoComGuia`): ímã de vértice, modo da guia, começo e fim do traço e da forma com guia e grude, Sala nova encaixada na de fora. Teste: `PixiCanvas.guias.test.tsx`.
    - `canvas/ponteiro/rascunhosDoTracado.ts` (`criarRascunhosDoTracado`): limpar os rascunhos, chão e corredor arrastados, caminho ponto a ponto, fechamento da Região, da parede livre, da Sala livre, do polígono e do caminho, prévia do traçado. Teste: os `PixiCanvas.*.test.tsx` que desenham e `PixiCanvas.soltarFora.test.tsx`.
- Diagramas: `arquitetura-render-editor` e `pilha-de-camadas`.

## O que NÃO mora aqui
- Regra do jogo: quem alcança o quê, o que o jogador vê, quem pode agir. Isso é de `lib/` (e de `regras/` depois da Fase 2). O Pixi só desenha o resultado.
- O recorte da névoa do jogador: é `lib/fogFilter.ts`. Aqui só se desenha a vista.
- Estado do editor: é de `stores/`. Gesto lê e escreve store, mas não guarda estado próprio que precise sobreviver ao desmontar.
- Tela React de painel: é de `components/`.

## Imports
- Pode importar `lib/`, `types/` e `stores/`. Hoje 32 arquivos daqui importam store, quase todos `*NoEditor`/`*Gesture`.
- **Quem importa daqui: o editor e o jogador.** `player/` importa 84 módulos de `pixi/`.
- Módulo usado pelo jogador e que importa store leva a store junto para a página do jogador. Os de hoje:
  - `drawTexturas.ts` → `chaoLeveStore`;
  - `pilhaDeCamadas.ts` → `telhadosNoEditor`;
  - `cameraDaBatalha.ts` → `batalha/miraNoMapa`.
- Não acrescente store do mestre a um módulo que o jogador usa.
- Daqui para `net/` e `player/` só existem os de hoje: `net/fechaduraDoMestre`, `player/tokenGlide` e `player/edgeFollow`. Não crie novos.

## Plano de corte (Fase 3, item 1: é o primeiro, com 58 consertos em 60 dias)
1. ~~O teclado sai para um módulo próprio.~~ Feito em 11/12/2026: `canvas/teclado.ts`.
2. O ponteiro sai do `useEffect`. Já saíram as alças da seleção única (`canvas/ponteiro/alcasDaSelecao.ts`) e, inteiros, o `pointerup`, o `pointerupoutside` e o `pointermove` (`canvas/ponteiro/`). Saiu também o `pointerdown`, em dois módulos (`apertar.ts` e `apertarNaSelecao.ts`), o duplo clique e o clique direito. Falta a roda (`onWheel`) e as funções de apoio do gesto. Depois, cada ramo dos módulos do ponteiro pode virar um `<ferramenta>Gesture.ts` ou `<ferramenta>NoEditor.ts`, como os que já existem.
3. ~~Depois saem as camadas e o desenho.~~ Feito em 11/12/2026: `canvas/camadasDoMapa.ts` e `canvas/desenho/`.
4. Falta: as funções de apoio que ainda moram no canvas (rótulo, hover, campo de texto, `applySnap`, cópia do Alt, cursor), o `contextoDoPonteiro` e a limpeza. O caminho provável é juntar os `let` do gesto num objeto de estado só, que os contextos recebam inteiro.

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
- **O `useEffect` gigante fecha sobre tudo.** Variável nova declarada dentro dele fica invisível para o resto do componente. A limpeza (tickers, assinaturas da store, listeners) roda **antes** do `app.destroy`; inverter essa ordem já travou o editor (comentário perto de `:10670`).
- **Fábrica que chama redesenho na hora quebra a montagem.** O que uma fábrica de `canvas/` devolve só existe no canvas depois que ela volta. Se ela mesma chamar, durante a criação, algo que passa por outro contexto e lê um nome que ela devolve (`redrawShapes` → `paintFloor` → `ctx.clearMapRaster`), dá `ReferenceError: Cannot access ... before initialization` e o editor não monta. Por isso as primeiras pinturas (`redrawGrid()`, `redrawShapes()`...) ficam no canvas, logo depois de `criarCenaDoMapa`.
- **Camada oculta dobrada.** A camada oculta (salas, paredes, portas) está escrita à mão 11 vezes entre este arquivo e `player/PlayerView.tsx`. Mudar a regra aqui sem mudar lá faz o editor e o jogador mostrarem coisas diferentes. Na Fase 2 ela vira uma função só, em `regras/`.
- **Mudança vale para os dois lados.** Um `draw*` mudado aqui muda também a página do jogador. Confira os dois.
- **Leitura.** Este arquivo não cabe numa leitura. Use `rg -n` e depois `offset`/`limit`, e prefira ler só o ramo da ferramenta que interessa.
