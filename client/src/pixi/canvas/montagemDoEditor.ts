import { FAIXAS_EDITOR } from '../../lib/camadas/ordem'
import { pixelDaTela, rgbaParaHex } from '../../lib/contaGotas'
import { tokenRadiusOf } from '../../lib/doorReach'
import { resolveShortcut } from '../../lib/keymap'
import { visibleTokens } from '../../lib/layers'
import { findSelectableAt } from '../../lib/selectionHitTest'
import { registrarNaSonda } from '../../lib/sondaDeDesempenho'
import { useMiraNoMapa } from '../../stores/batalha/miraNoMapa'
import { useContaGotasStore } from '../../stores/contaGotasStore'
import { useLaserStore } from '../../stores/laserStore'
import { useMapStore } from '../../stores/mapStore'
import type { MapData } from '../../types/map'
import { createContaGotasGesture } from '../contaGotasGesture'
import { criarDesenhoSobPedido } from '../desenhoSobPedido'
import { createJudgeGesture } from '../judgeGesture'
import { createLaserGesture } from '../laserGesture'
import { createNoiseGesture } from '../noiseGesture'
import { comORaioNaMao } from '../raioGesture'
import { nosCriadosDasFaixas, nosDeTrabalho } from '../pilhaDeCamadas'
import { ligarSondaDoQuadro } from '../sondaDoQuadro'
import { snapPointForTarget } from '../tokenInteraction'
import type { Camera, Point } from '../world'
import { EDITOR_BACKGROUND_COLOR, prefersReducedMotion } from './apoioDoCanvas'
import { type ContextoDasCamadasDaSessao, criarCamadasDaSessao } from './camadasDaSessao'
import { type ContextoDasCamadasDoMapa, criarCamadasDoMapa } from './camadasDoMapa'
import { type ContextoDaCameraDoEditor, criarCameraDoEditor } from './cameraDoEditor'
import { type ContextoDasConsultasDoMapa, criarConsultasDoMapa } from './consultasDoMapa'
import { type ContextoDaCenaDoMapa, criarCenaDoMapa } from './desenho/cenaDoMapa'
import { type ContextoDasFichasNoMapa, criarFichasNoMapa } from './desenho/fichasNoMapa'
import { type ContextoDaGradeDoMapa, criarGradeDoMapa } from './desenho/gradeDoMapa'
import { type ContextoDaMontagemDasFormas, criarMontagemDasFormas } from './desenho/montagemDasFormas'
import { type ContextoDaPinturaDasFormas, criarPinturaDasFormas } from './desenho/pinturaDasFormas'
import { type ContextoDosRenderersDoMapa, criarRenderersDoMapa } from './desenho/renderersDoMapa'
import { criarGenteNoMapa } from './desenho/genteNoMapa'
import { criarAreasNoMapa } from './desenho/areasNoMapa'
import { criarRastrosNoMapa } from './desenho/rastrosNoMapa'
import { type ContextoDaImagemDaCena, criarImagemDaCena } from './imagemDaCena'
import { type ContextoDasReacoesDoMapa, ligarAsReacoesDoMapa } from './reacoesDoMapa'
import { Rectangle } from 'pixi.js'
import type { ContextoDoEditor } from './contextoDoEditor'
import type { EstadoDoGesto } from './estadoDoGesto'
import type { LigacoesTardias } from './ligacoesTardias'

/**
 * A MONTAGEM DA CENA do editor (`PixiCanvas.tsx`, Fase 3 da arrumação): o
 * pedaço do `setup` que vinha logo depois do `await` do `app.init`. Monta as
 * camadas, a câmera, a sessão, as consultas, o desenho das formas, as fichas,
 * os renderers, a cena, a imagem e as reações às stores, NA MESMA ORDEM de
 * antes. Roda síncrono, no mesmo passo do `setup`: entre ela, o gesto e o
 * `return` da limpeza não entra nenhuma outra tarefa.
 *
 * Devolve `null` quando o canvas foi desmontado durante o `init` (o app é
 * destruído aqui, como antes), ou o que o gesto e a limpeza usam daqui. Os
 * `let` saem como get/set, para quem está fora ler sempre o valor de agora.
 * Os nomes do gesto que a montagem cita antes de eles existirem chegam por
 * `tardias` (ver `ligacoesTardias.ts`).
 */
export function montarACenaDoEditor(ctx: ContextoDoEditor, gesto: EstadoDoGesto, tardias: LigacoesTardias) {
  const { aoMudarFabricanteDeMiniaturaRef, app, batalhaLigadaRef, cameraRequestRef, consultaDaFichaRef, desenhoRef,
    editingRoomRef, el, fantasmaDeTesteRef, fichaDoFantasmaRef, focusObstaclesRef, fotoDaFormaRef, gestoDoJudgeRef,
    gradeDaBatalhaRedrawRef, gridAlignOverlayRedrawRef, gridAlignPreview, judgeRef, lerFilaDoJudgeRef, menuDoTokenRef,
    onBackgroundImageSizeChange, onContextoPerdido, onFichaNaTelaRef, onImageExporterChangeRef, onJudgeSoltoRef,
    onLaserMoveRef, onNoiseRef, redrawFantasmaRef, redrawJudgeRef, redrawTokensRef, resetZoomRequestRef,
    selosNasFichasRef, vezTokenIdRef } = ctx
  if (ctx.destroyed) {
    app.destroy({ removeView: true }, { children: true }) // `true` limparia o TexturePool GLOBAL e quebraria Text de outro app vivo
    return null
  }
  ctx.initialized = true
  registrarNaSonda('appMestre', app)
  // O10 (caça de 12/11/2026): parado, a tela não redesenha; o relógio
  // continua batendo. Logo depois do init: o desenho fica no mesmo lugar do tique.
  const desenho = criarDesenhoSobPedido(app)
  desenhoRef.current = desenho
  registrarNaSonda('desenhoMestre', desenho.medidas)
  // Cidade viva: o trabalho de cada quadro do ticker (só com a sonda ligada).
  ligarSondaDoQuadro(app)
  // Contexto perdido: quem está em volta (`PixiCanvas`) troca este Pixi por
  // um novo. `onContextoPerdido` é estável (useCallback) e cada geração
  // monta este efeito uma vez só, então a referência do fechamento serve.
  app.canvas.addEventListener('webglcontextlost', () => {
    if (!ctx.destroyed) onContextoPerdido()
  })
  // Bloco, não o `inline` padrão do <canvas>: inline, ele mora numa linha de
  // texto que reserva embaixo o espaço das letras que descem, e com o
  // contêiner de 100% de altura essa sobra (5 px) vazava até o `.lb-editor`.
  // O editor tem `overflow: hidden`, mas ainda rola por foco: escolher uma
  // forma no menu "Opções de Desenho" o rolava 5 px, e ele subia inteiro com
  // uma faixa preta embaixo (conferência guias-4e5).
  app.canvas.style.display = 'block'
  el.appendChild(app.canvas)

  // A grade tem chão para recortar? (`redrawGridMask` escreve; a grade lê.)
  let gridHasFloor = false
  const contextoDasCamadasDoMapa: ContextoDasCamadasDoMapa = {
    app,
    get sceneState() { return sceneState },
    get exportScene() { return exportScene },
    el,
    desenho,
    get camera() { return camera },
    get clearDrafts() { return tardias.clearDrafts },
  }
  const {
    world, signalsLayer, backgroundSprite, pisoDeBaixo, mapBoundsGraphics, gridGraphics, gridOutsideGraphics,
    gridFloorMask, gridOutsideMask, gridAlignOverlayGraphics, linhaDaBorda, floorGraphics, pisoDoChao, pisosNaVista,
    contextoDoPiso, mapFrameContainer, mapRasterSprite, regionLayers, relevo, relevoContainer, desenhoDoAbismo,
    desenhoDoBarranco, texturas, terreno, pinturaDeCima, chaoMolhadoContainer, nevoaBaixaContainer, aguaDoMapa, areiaDoFundo, cachoeiraDoMapa, fogos, judgeDoMapa,
    carimbos, nuvens, nuvensContainer, perigosGraphics, roomNamesContainer, nomesDosLugares,
    nomesDosLugaresContainer, wallsGraphics, doorsGraphics, drawingsGraphics, secretDrawingsGraphics, caminhos,
    pathsContainer, secretPathsContainer, textLabelsContainer, propsContainer, lightsContainer, watchConesGraphics,
    patrolRoutesGraphics, rastrosDoMapa, genteDaVida, marcasDaVida, gradeDaBatalha, fiosDaBatalha, alcanceDaBatalha, alcanceDoGolpe, aurasDaBatalha,
    calcularAlcance, tokensContainer, fichasNoAr, concealZonesContainer, perigosDasSalas, hazardsGraphics, areaTriggersGraphics,
    faccoesGraphics, conveyorsGraphics, terrenoDificilGraphics, pinsContainer, telhadosContainer, fantasmaDeTesteContainer,
    straightenGhostGraphics, handlesGraphics, floorSelectionGraphics, hoverGraphics, draftGraphics,
    gestoDoBarranco, gestoDoAbismo, gestoDaNeblina, pocasNoEditor, gasNoEditor, gestoDaAgua, gestoDosTrilhos, trilhosNoMapa, gestoDoBairro, gestoDaCaverna, gestoDasSoltas, gestoDasManchas, cidadeNoMapa, cavernaNoMapa, relevoNoMapa, erupcaoNoMapa, gestoDoRelevo, escolhaNoCanvas, gestoDoMuroDeFogo,
    anelDoPincelGraphics, angleIndicatorContainer, guidesGraphics, paredesTortasGraphics, tracosRetosGraphics,
    areaSelectionOutlineGraphics, areaMarqueeGraphics, baseDaFaixa, aoDescartarNo, pilha, marqueeHint, guideLabels, trensNoMapa, arrastoDoTrem, arrastoDaEstacao, ligarFichasAosTrens,
    claroDasJanelasContainer, areasPresasDoMapa, sombrasNoEditor, bordasNoEditor, barrasPorCima, prediosNoEditor,
  } = criarCamadasDoMapa(contextoDasCamadasDoMapa)
  let camera: Camera = useMapStore.getState().camera
  const contextoDaCameraDoEditor: ContextoDaCameraDoEditor = {
    app,
    world,
    get camera() { return camera }, set camera(valor) { camera = valor },
    texturas,
    fogos,
    judgeDoMapa,
    pisosNaVista,
    get destroyed() { return ctx.destroyed },
    el,
    resetZoomRequestRef,
    focusObstaclesRef,
    cameraRequestRef,
    get glideDaCamera() { return glideDaCamera },
  }
  const { positionWorld, syncTextResolution, textResolutionTask, umaVezPorQuadro, applyCamera, resetZoom, cenaAberta, fitToContent } = criarCameraDoEditor(contextoDaCameraDoEditor)

  const contextoDasCamadasDaSessao: ContextoDasCamadasDaSessao = {
    signalsLayer,
    get camera() { return camera },
    app,
    el,
    world,
  }
  const { tickSignals, tickDestinations, laserLayer, tickLaser, tickPlayerLasers, tickMedidasDosJogadores, visaoDosJogadores } = criarCamadasDaSessao(contextoDasCamadasDaSessao)
  /** Último ponto do ponteiro sobre o canvas (px de mundo); `null` com o ponteiro fora dele. */
  let laserPointer: Point | null = null
  /** L apertado há menos de `LASER_KEY_TAP_MS`, ainda sem decidir entre atalho da Linha e laser. */
  let laserKeyTimer: ReturnType<typeof setTimeout> | null = null
  let laserKeyTap: Parameters<typeof resolveShortcut>[0] | null = null
  const laserGesture = createLaserGesture((point) => {
    useLaserStore.getState().addPoint(point.x, point.y)
    onLaserMoveRef.current?.(point.x, point.y)
  })
  // O raio do mestre (31/12/2026) entra na frente do ruído, com o mesmo contrato.
  const noiseGesture = comORaioNaMao(createNoiseGesture((point) => onNoiseRef.current?.(point.x, point.y)))
  /**
   * BATALHA F3: o mestre arrasta o Judge (`judgeGesture.ts`). No arrasto só
   * esta tela anda; ao soltar, encaixa no centro da casa (a regra da ficha,
   * sempre, mesmo com o ímã desligado) dentro do mapa e vai à sessão.
   */
  const judgeGesture = createJudgeGesture({
    posicao: () => judgeDoMapa.posicao(),
    // L7f (b): o corpo do Judge passa por cima da casa de cima (ele fica de pé atrás da ficha); ali a ficha debaixo do
    // dedo ganha dele. Antes, o 1º arrasto do mestre na ficha levava o Judge, e só o 2º pegava a ficha.
    acertou: (ponto) => {
      if (!judgeDoMapa.acertou(ponto)) return false
      const { map } = sceneState()
      return findSelectableAt(tardias.clickSelectMap(map), ponto, pinosNoToque(map))?.kind !== 'token'
    },
    mostrar: (ponto) => judgeDoMapa.arrastar(ponto),
    encaixar: (ponto) => {
      const { map } = sceneState()
      const meia = map.grid / 2
      const x = Math.min(Math.max(ponto.x, meia), Math.max(meia, map.width * map.grid - meia))
      const y = Math.min(Math.max(ponto.y, meia), Math.max(meia, map.height * map.grid - meia))
      return snapPointForTarget('token', map.gridShape, x, y, map.grid)
    },
    soltar: (ponto) => {
      onJudgeSoltoRef.current?.(ponto.x, ponto.y)
      // Já na casa nova, antes de a prop voltar pela sessão: sem um quadro na posição velha.
      judgeRef.current = { x: ponto.x, y: ponto.y }
      redrawJudge()
    },
  })
  /**
   * CONTA-GOTAS — a cor do pixel desenhado sob o ponto (px CSS da tela).
   * O stage inteiro é desenhado de novo num alvo 1×1 (`extract.pixels`):
   * a câmera (zoom/pan) é a transformação do `world` dentro do stage, e a
   * densidade do monitor não entra porque o quadro está em px CSS. Saem
   * as camadas de trabalho do editor — seleção, alças, hover, guias,
   * sinais e laser, as mesmas que a "Exportar imagem" tira — para a
   * pipeta pegar a cor do MAPA, não a do contorno de seleção por cima.
   * Sai também a planta borrada do piso de baixo (TERRENO ALTO): é guia,
   * e no 1º piso sem chão a pipeta pegaria a cor borrada do térreo.
   */
  const lerCorDoPonto = (x: number, y: number): string | null => {
    const pixel = pixelDaTela(x, y, app.screen.width, app.screen.height)
    if (pixel === null) return null
    const camadasDeTrabalho = [
      gridAlignOverlayGraphics,
      linhaDaBorda,
      pisoDeBaixo.camada,
      // Pelo nome da faixa, não pela altura no `world`: a lista de camadas pode descer Anotações.
      ...nosDeTrabalho(FAIXAS_EDITOR, baseDaFaixa),
      // E o telhado de camada escolhida (fatia 3b), que mora num nó criado da mesma faixa.
      ...nosCriadosDasFaixas(pilha, ['telhadosContainer']),
      // E o prédio por fora, pelo mesmo motivo do telhado: a cor é a do chão que ele cobre.
      prediosNoEditor.camada,
      signalsLayer,
      laserLayer,
    ]
    const estavamVisiveis = camadasDeTrabalho.map((camada) => camada.visible)
    try {
      for (const camada of camadasDeTrabalho) camada.visible = false
      const { pixels } = app.renderer.extract.pixels({
        target: app.stage,
        frame: new Rectangle(pixel.x, pixel.y, 1, 1),
        resolution: 1,
        clearColor: EDITOR_BACKGROUND_COLOR,
      })
      return rgbaParaHex(pixels[0], pixels[1], pixels[2], pixels[3])
    } finally {
      camadasDeTrabalho.forEach((camada, i) => {
        camada.visible = estavamVisiveis[i]
      })
    }
  }
  const contaGotasGesture = createContaGotasGesture(lerCorDoPonto)
  const contaGotasArmado = () => useContaGotasStore.getState().donoId !== null
  /** Arma o laser pela tecla: nada é desenhado nem enviado até o botão esquerdo. */
  const activateLaserKey = () => {
    if (laserKeyTimer !== null) clearTimeout(laserKeyTimer)
    laserKeyTimer = null
    laserKeyTap = null
    useLaserStore.getState().setHeld(true)
  }
  /** Soltou L. Com `allowTap`, um toque curto sem mexer o mouse ainda seleciona a ferramenta Linha. */
  const releaseLaserKey = (allowTap: boolean) => {
    if (laserKeyTimer !== null) {
      clearTimeout(laserKeyTimer)
      laserKeyTimer = null
      const tap = laserKeyTap
      laserKeyTap = null
      const action = allowTap && tap !== null ? resolveShortcut(tap) : null
      if (action !== null) tardias.runShortcut(action)
      return
    }
    useLaserStore.getState().setHeld(false)
  }
  const onCanvasPointerLeave = () => {
    laserPointer = null
    // Fora do canvas o pincel de textura não está em lugar nenhum.
    anelDoPincelGraphics.clear()
    // A medida do Alt segurado vai até a peça sob o mouse: fora do canvas não há peça sob ele.
    tardias.hideAltMeasure()
    // A mira no chão: saiu do mapa (a Mesa da batalha em janela à parte), o lado volta ao firme (conserto de 09/12/2026).
    useMiraNoMapa.getState().soltarPonteiro()
  }
  el.addEventListener('pointerleave', onCanvasPointerLeave)
  // Alt+Tab com L ou o botão apertado: keyup/pointerup nunca chegam e o laser ficaria preso ligado.
  const onWindowBlur = () => {
    judgeGesture.cancel()
    noiseGesture.cancel()
    contaGotasGesture.cancel()
    laserGesture.cancel()
    releaseLaserKey(false)
  }
  window.addEventListener('blur', onWindowBlur)

  /**
   * "Exportar imagem": enquanto a cena é desenhada para o PNG, os redesenhos
   * leem ESTE mapa (já com as opções do diálogo aplicadas), sem seleção, e
   * a vista é o mapa inteiro. `null` fora da exportação — e a exportação é
   * síncrona do começo ao fim (ver `exportImage`), então nenhum quadro da
   * tela do mestre chega a ser pintado com ela.
   */
  // `paraJogadores`: a imagem sem "Incluir objetos só do mestre" (o telhado sai cheio, `paintTelhados`).
  let exportScene: { map: MapData; viewport: { left: number; top: number; right: number; bottom: number }; paraJogadores: boolean } | null = null
  /**
   * MINIATURA NO PINO (pedido de 09/12/2026, "Painel + pino do mestre"): no
   * mapa do mestre, o "!" com imagem mostra a imagem na cabeça
   * (`pixi/drawPins.ts`). Some no "Ver como jogador" e em qualquer imagem
   * exportada: o jogador não vê a imagem antes de abrir o pino. Cada
   * textura que chega pede UM repinte por quadro (trinta pinos carregando
   * juntos repintam uma vez), e a versão abre o portão da camada.
   */
  let versaoDasMiniaturas = 0
  let repinteDasMiniaturas: number | null = null
  const contextoDasConsultasDoMapa: ContextoDasConsultasDoMapa = {
    get exportScene() { return exportScene },
    get repinteDasMiniaturas() { return repinteDasMiniaturas }, set repinteDasMiniaturas(valor) { repinteDasMiniaturas = valor },
    get destroyed() { return ctx.destroyed },
    get versaoDasMiniaturas() { return versaoDasMiniaturas }, set versaoDasMiniaturas(valor) { versaoDasMiniaturas = valor },
    get redrawPins() { return redrawPins },
    get camera() { return camera },
    menuDoTokenRef,
    get clickSelectMap() { return tardias.clickSelectMap },
    get pinAt() { return tardias.pinAt },
    gestoDoMuroDeFogo,
    get applySnap() { return tardias.applySnap },
    gesto,
    get updateCursor() { return tardias.updateCursor },
    pilha,
    el,
    world,
  }
  const { miniaturasLigadas, miniaturasDosPinos, doPisoEmEdicao, pinosDaCena, aurasDasFormasDoMapaAgora, vidasDoMapa, pinosNoToque, tokenComMenuEm, objetoPrendeOCliqueDePor, comecarMuroDeFogo, tipoQueOCliquePoe, sceneState, atualizarPilha } = criarConsultasDoMapa(contextoDasConsultasDoMapa)

  const contextoDaGradeDoMapa: ContextoDaGradeDoMapa = {
    get exportScene() { return exportScene },
    get camera() { return camera },
    app,
    sceneState,
    gridGraphics,
    gridOutsideGraphics,
    get gridHasFloor() { return gridHasFloor }, set gridHasFloor(valor) { gridHasFloor = valor },
    get floorRenderer() { return floorRenderer },
    gridFloorMask,
    gridOutsideMask,
    calcularAlcance,
    batalhaLigadaRef,
    alcanceDoGolpe,
    alcanceDaBatalha,
    aurasDaBatalha,
    fiosDaBatalha,
    nomesDosLugares,
    gradeDaBatalha,
    mapBoundsGraphics,
    linhaDaBorda,
    gridAlignOverlayGraphics,
  }
  const { computeViewport, redrawGrid, redrawGridMask, campoDaCena, redesenharAlcance, pararDeOuvirAMira, redesenharFios, redrawMapBounds, redrawGridAlignOverlay } = criarGradeDoMapa(contextoDaGradeDoMapa)
  /** Tarde e noite com tinta (Luz L4b): quem acende o mapa é o mapa de luz, e o halo de sempre some. */
  let luzesSemHalo = false

  const contextoDaPinturaDasFormas: ContextoDaPinturaDasFormas = {
    desenho,
    doorsGraphics,
    aoDescartarNo,
    wallsGraphics,
    caminhos,
    sceneState,
    app,
    pilha,
    get camera() { return camera },
    get luzesSemHalo() { return luzesSemHalo },
    get luzesPorNo() { return luzesPorNo },
    el,
    get regionsRenderer() { return regionsRenderer },
    regionLayers,
    get exportScene() { return exportScene },
    telhadosContainer,
    get telhadosRenderer() { return telhadosRenderer },
    prediosNoEditor,
    contextoDoPiso,
    handlesGraphics,
    draftGraphics,
    pinosDaCena,
    get pinosPorNo() { return pinosPorNo },
    get pinosNovos() { return pinosNovos },
    get marksGraphics() { return marksGraphics },
    pinsContainer,
    get documentosGraphics() { return documentosGraphics },
    get selosDosObjetosDoMestre() { return selosDosObjetosDoMestre },
    floorGraphics,
    get redrawMapRaster() { return redrawMapRaster },
    pisoDoChao,
    terreno,
    pinturaDeCima,
    get clearMapRaster() { return clearMapRaster },
    get floorRenderer() { return floorRenderer },
    floorSelectionGraphics,
  }
  const { animadorDePortas, paredesPorNo, paintWallsAndDoors, lightOccludersOf, paintLights, paintRegions, paintDrawings, paintStairs, roomRotateGesture, stairHandleGesture, cercaCurvaGesture, paredeCurvaGesture, doorEndGesture, carimboAlcaGesture, papelGesture, seloGesture, paintEditHandles, papelEscolhidoNoPiso, seloAberto, selosDoPiso, seloEscolhidoNoPiso, paintPins, paintFloor, paintFloorSelection, paintMapLines } = criarPinturaDasFormas(contextoDaPinturaDasFormas)

  const contextoDaMontagemDasFormas: ContextoDaMontagemDasFormas = {
    sceneState,
    seloAberto,
    get exportScene() { return exportScene },
    miniaturasLigadas,
    get versaoDasMiniaturas() { return versaoDasMiniaturas },
    get camera() { return camera },
    app,
    roomRotateGesture,
    pilha,
    paintFloor,
    redrawGridMask,
    paintFloorSelection,
    paintMapLines,
    get redrawMapFrame() { return redrawMapFrame },
    paintRegions,
    perigosGraphics,
    paintDrawings,
    relevo,
    carimbos,
    texturas,
    pinturaDeCima,
    perigosDasSalas,
    hazardsGraphics,
    areaTriggersGraphics,
    faccoesGraphics,
    conveyorsGraphics,
    terrenoDificilGraphics,
    get roomNamesRenderer() { return roomNamesRenderer },
    roomNamesContainer,
    nomesDosLugares,
    paintWallsAndDoors,
    paintStairs,
    nuvens,
    paintLights,
    watchConesGraphics,
    patrolRoutesGraphics,
    get concealZonesRenderer() { return concealZonesRenderer },
    concealZonesContainer,
    paintPins,
    get textLabelsRenderer() { return textLabelsRenderer },
    textLabelsContainer,
    paintEditHandles,
    areaSelectionOutlineGraphics,
    floorSelectionGraphics,
    drawingsGraphics,
    secretDrawingsGraphics,
    pathsContainer,
    secretPathsContainer,
    relevoContainer,
    nomesDosLugaresContainer,
    nuvensContainer,
    lightsContainer,
    pinsContainer,
    handlesGraphics,
    get destroyed() { return ctx.destroyed },
    syncTextResolution,
    el,
    atualizarPilha,
    get redrawProps() { return redrawProps },
  }
  const { entradaDoRelevo, entradaDasTexturas, montagemDaCena, redrawShapeLayers, redrawShapes, redrawEditHandles, redrawPins } = criarMontagemDasFormas(contextoDaMontagemDasFormas)

  const contextoDasFichasNoMapa: ContextoDasFichasNoMapa = {
    app,
    get exportScene() { return exportScene },
    sceneState,
    vezTokenIdRef,
    judgeDoMapa,
    judgeRef,
    atualizarPilha,
    redrawShapes,
    get redrawProps() { return redrawProps },
    cenaAberta,
    pilha,
    campoDaCena,
    aurasDasFormasDoMapaAgora,
    get tokensRenderer() { return tokensRenderer },
    tokensContainer,
    fichasNoAr,
    relogio: desenho.relogio,
    get camera() { return camera },
    pinosDaCena,
    vidasDoMapa,
    fotoDaFormaRef,
    selosNasFichasRef,
    redesenharFios,
    redesenharAlcance,
    redrawShapeLayers,
    redrawEditHandles,
    syncTextResolution,
    fichaDoFantasmaRef,
    get fantasmaRenderer() { return fantasmaRenderer },
    fantasmaDeTesteRef,
    carimbos,
    redrawBarras: () => redrawBarras(),
    ajustarPredios: () => prediosNoEditor.ajustar(),
  }
  const { redrawJudge, redrawTokens, redrawFantasma } = criarFichasNoMapa(contextoDasFichasNoMapa)

  const contextoDosRenderersDoMapa: ContextoDosRenderersDoMapa = {
    app,
    el,
    pisosNaVista,
    desenho,
    propsContainer,
    aoDescartarNo,
    sceneState,
    contextoDoPiso,
    get camera() { return camera },
    editingRoomRef,
    nomesDosLugares,
    miniaturasDosPinos,
    pinsContainer,
    lightsContainer,
    world,
    chaoMolhadoContainer,
    nevoaBaixaContainer,
    fantasmaDeTesteContainer,
    aguaDoMapa,
    areiaDoFundo,
    cachoeiraDoMapa,
    get luzesSemHalo() { return luzesSemHalo }, set luzesSemHalo(valor) { luzesSemHalo = valor },
    paintLights,
    lightOccludersOf,
    claroDasJanelasContainer,
    sombrasNoEditor,
    redrawMapBounds,
  }
  const { estrelasDosItens, videosDosObjetos, propsRenderer, propsPorNo, textLabelsRenderer, angleIndicatorRenderer, measurementIndicatorRenderer, tokenDragDistanceRenderer, regionsRenderer, telhadosRenderer, roomNamesRenderer, concealZonesRenderer, pinosPorNo, pinosNovos, marksGraphics, documentosGraphics, selosDosObjetosDoMestre, floorRenderer, lightsRenderer, luzesPorNo, mapaDeLuz, neblinaDoEditor, particulasDoMapa, avisosNoEditor, sonsDosObjetos, fundoDaCena, tickMapaDeLuz } = criarRenderersDoMapa(contextoDosRenderersDoMapa)
  const contextoDaCenaDoMapa: ContextoDaCenaDoMapa = {
    mapRasterSprite,
    mapFrameContainer,
    desenho,
    app,
    fantasmaDeTesteContainer,
    redrawFantasmaRef,
    redrawFantasma,
    sceneState,
    propsPorNo,
    cenaAberta,
    get exportScene() { return exportScene },
    atualizarPilha,
    redrawShapes,
    get camera() { return camera },
    pilha,
    fogos,
    redrawEditHandles,
    backgroundSprite,
    get onBackgroundImageSizeChange() { return onBackgroundImageSizeChange },
    redrawGrid,
    redrawMapBounds,
    redrawTokens,
    pisoDeBaixo,
    barrasPorCima,
  }
  const { clearMapRaster, redrawMapRaster, redrawMapFrame, tokensRenderer, soltarImpactoDasFichas, fantasmaRenderer, dimensionLabelRenderer, hasDrawnFurniture, redrawProps, redrawBarras, redrawBackground, redrawPisoDeBaixo, redrawScene } = criarCenaDoMapa(contextoDaCenaDoMapa)
  // AS SOMBRAS DAS FICHAS (22/12/2026, item 4): seguem o invólucro desenhado, que só existe daqui para baixo.
  sombrasNoEditor.ligarFichas((tokenId) => tokensRenderer.involucroDe?.(tokenId) ?? null)
  ligarFichasAosTrens((tokenId) => tokensRenderer.involucroDe?.(tokenId) ?? null)
  // A VIDA (R0.3): a gente de fundo, os cones e o barulho da cena aberta, pelo `vidaStore`. Sem vida, parada.
  const genteNoMapa = criarGenteNoMapa({
    camada: genteDaVida,
    marcas: marcasDaVida,
    relogio: desenho.relogio,
    reducedMotion: prefersReducedMotion,
    ondeEstaAFicha: (tokenId) => { const no = tokensRenderer.involucroDe?.(tokenId); return no?.visible === true ? no.position : null },
    aoMarcar: (tokenIds) => tokensRenderer.definirMarcasDaVida?.(tokenIds),
  })
  // RASTROS: as marcas da cena aberta no piso em edição, pelo `rastrosStore`; `data-rastros` conta as marcas e
  // `data-rastros-pecas` as peças que a camada mostra (pés, gotas, riscos).
  const rastrosNoMapa = criarRastrosNoMapa({ camada: rastrosDoMapa, aoDesenhar: (quantas, pecas) => { el.dataset.rastros = String(quantas); el.dataset.rastrosPecas = String(pecas) } })
  // ÁREAS PRESAS ÀS FICHAS (22/12/2026, item 32): `data-areas` conta as áreas à vista e `data-areas-casas` as casas pintadas.
  const areasNoMapa = criarAreasNoMapa({
    camada: areasPresasDoMapa,
    ticker: app.ticker,
    escala: () => camera.scale,
    aoDesenhar: (areas, casas) => {
      el.dataset.areas = String(areas)
      el.dataset.areasCasas = String(casas)
    },
  })
  redrawGrid()
  redrawMapBounds()
  redrawShapes()
  redrawTokens()
  redrawProps()
  void redrawBackground()
  gridAlignOverlayRedrawRef.current = redrawGridAlignOverlay
  redrawGridAlignOverlay(gridAlignPreview)
  gradeDaBatalhaRedrawRef.current = (ligada) => gradeDaBatalha.definir(ligada, sceneState().map)
  redrawTokensRef.current = redrawTokens
  redrawJudgeRef.current = redrawJudge
  // A primeira leitura da fila é só a base: entrar no meio da batalha não reprisa a carta.
  judgeDoMapa.lerFila(gestoDoJudgeRef.current)
  lerFilaDoJudgeRef.current = (seq) => judgeDoMapa.lerFila(seq)

  const contextoDaImagemDaCena: ContextoDaImagemDaCena = {
    relevo,
    entradaDoRelevo,
    texturas,
    entradaDasTexturas,
    terreno,
    pinturaDeCima,
    get destroyed() { return ctx.destroyed },
    montagemDaCena,
    syncTextResolution,
    get camera() { return camera }, set camera(valor) { camera = valor },
    mapBoundsGraphics,
    gridAlignOverlayGraphics,
    baseDaFaixa,
    telhadosContainer,
    pilha,
    signalsLayer,
    laserLayer,
    visaoDosJogadores,
    nuvensContainer,
    mapaDeLuz,
    neblinaDoEditor,
    chaoMolhadoContainer,
    aguaDoMapa,
    areiaDoFundo,
    cachoeiraDoMapa,
    particulasDoMapa,
    avisosNoEditor,
    fundoDaCena,
    gasNoEditor,
    backgroundSprite,
    telhadosRenderer,
    prediosNoEditor,
    get exportScene() { return exportScene }, set exportScene(valor) { exportScene = valor },
    relevoContainer,
    desenhoDoAbismo,
    desenhoDoBarranco,
    world,
    roomNamesRenderer,
    tokensRenderer,
    nomesDosLugares,
    redrawScene,
    positionWorld,
    doPisoEmEdicao,
    app,
    onImageExporterChangeRef,
    roomNamesContainer,
    nomesDosLugaresContainer,
    textLabelsContainer,
    aoMudarFabricanteDeMiniaturaRef,
    bordasNoEditor,
    trilhosNoMapa,
    cidadeNoMapa,
    cavernaNoMapa,
    relevoNoMapa,
    sombrasNoEditor,
  }
  criarImagemDaCena(contextoDaImagemDaCena)
  // BATALHA F2 (S4): onde a ficha da cena aberta está na tela, pela câmera de agora. A
  // posição é a da store: a ficha do jogador que ainda desliza já responde no ponto final.
  const fichaNaTela = (tokenId: string): { x: number; y: number; raio: number } | null => {
    if (ctx.destroyed) return null
    const map = doPisoEmEdicao(useMapStore.getState().map)
    const token = visibleTokens(map.tokens, map.hiddenLayers).find((candidato) => candidato.id === tokenId)
    if (token === undefined) return null
    const caixa = app.canvas.getBoundingClientRect()
    return { x: caixa.left + camera.x + token.x * camera.scale, y: caixa.top + camera.y + token.y * camera.scale, raio: tokenRadiusOf(token, map.grid) * camera.scale }
  }
  consultaDaFichaRef.current = fichaNaTela
  onFichaNaTelaRef.current?.(fichaNaTela)
  // TERRENO ALTO: o relógio da folga da planta das fichas (`unsubscribeFichasDaPlanta`); a limpeza o cancela.
  let plantaDasFichasTimer: ReturnType<typeof setTimeout> | null = null
  const contextoDasReacoesDoMapa: ContextoDasReacoesDoMapa = {
    umaVezPorQuadro,
    redrawGrid,
    redrawMapBounds,
    app,
    get destroyed() { return ctx.destroyed },
    texturas,
    pinturaDeCima,
    get camera() { return camera },
    fogos,
    judgeDoMapa,
    pisosNaVista,
    el,
    positionWorld,
    redrawShapes,
    hasDrawnFurniture,
    redrawProps,
    textResolutionTask,
    desenhoDoBarranco,
    gestoDoBarranco,
    desenhoDoAbismo,
    gestoDoAbismo,
    redrawPins,
    redrawEditHandles,
    paintRegions,
    paredesTortasGraphics,
    redrawShapeLayers,
    redrawTokens,
    redrawBackground,
    get redrawHover() { return tardias.redrawHover },
    redrawFantasma,
    applyCamera,
    desenho,
    tokensRenderer,
    roomNamesRenderer,
    nomesDosLugares,
    fantasmaRenderer,
    nuvens,
    sceneState,
    relevoContainer,
    carimbos,
    nuvensContainer,
    redrawScene,
    atualizarPilha,
    redrawPisoDeBaixo,
    get plantaDasFichasTimer() { return plantaDasFichasTimer }, set plantaDasFichasTimer(valor) { plantaDasFichasTimer = valor },
    straightenGhostGraphics,
    bordasNoEditor,
    trilhosNoMapa,
    cidadeNoMapa,
    cavernaNoMapa,
    relevoNoMapa,
    erupcaoNoMapa,
  }
  const { unsubscribeGrid, containerResizeObserver, stopWatchingResolution, unsubscribeShapes, unsubscribeBarranco, unsubscribeAbismo, unsubscribeEscolhaDoAbismo, unsubscribeTravelLinks, unsubscribeSeloAberto, unsubscribeCassino, unsubscribePaginaDoSelo, unsubscribeBibliotecaDosDocumentos, unsubscribeMiniaturasComoJogador, unsubscribeDocumentoAberto, unsubscribePapelEscolhido, unsubscribeTelhados, unsubscribeParedesTortas, unsubscribeParedesTortasDoMapa, unsubscribeTerritorio, unsubscribePontoAberto, unsubscribeTokens, unsubscribeAwayTokens, unsubscribeCampo, unsubscribeContinente, unsubscribeDonos, unsubscribeOlharDoGuarda, unsubscribeVidaDasFichas, unsubscribeSistemas, unsubscribeCondicoesCriadas, unsubscribeProps, unsubscribeBackground, unsubscribeGridOffset, zoomDaRoda, glideDaCamera, soltarCameraDaBatalha, unsubscribeCameraScaleForWalls, unsubscribeHiddenLayersForTokensAndProps, unsubscribeVistaDosMoveis, unsubscribeEstiloDoMapa, unsubscribeCamadas, unsubscribePisoAtivo, unsubscribeAlturaDoPiso, unsubscribeFichasDaPlanta, straightenGhost, unsubscribeStraightenGhost, unsubscribeSombras } = ligarAsReacoesDoMapa(contextoDasReacoesDoMapa)
  // O que o gesto (`gestoDoEditor.ts`) e a limpeza (`limpezaDoEditor.ts`) usam daqui.
  return { activateLaserKey, trensNoMapa, arrastoDoTrem, arrastoDaEstacao, genteNoMapa, rastrosNoMapa, areasNoMapa, sombrasNoEditor, videosDosObjetos, unsubscribeSombras, aguaDoMapa, areiaDoFundo, alcanceDoGolpe, anelDoPincelGraphics, angleIndicatorContainer,
    angleIndicatorRenderer, animadorDePortas, applyCamera, areaMarqueeGraphics, aurasDaBatalha, cachoeiraDoMapa,
    caminhos, carimboAlcaGesture, carimbos, cercaCurvaGesture, paredeCurvaGesture, comecarMuroDeFogo, computeViewport, contaGotasArmado,
    contaGotasGesture, containerResizeObserver, desenho, desenhoDoAbismo, desenhoDoBarranco, dimensionLabelRenderer,
    doPisoEmEdicao, doorEndGesture, draftGraphics, escolhaNoCanvas, estrelasDosItens, fantasmaRenderer, fitToContent,
    fogos, gestoDaAgua, gestoDosTrilhos, gestoDoBairro, gestoDaCaverna, gestoDasSoltas, gestoDasManchas, gestoDoRelevo, gestoDaNeblina, pocasNoEditor, gasNoEditor, gestoDoAbismo, gestoDoBarranco, gestoDoMuroDeFogo, glideDaCamera, guideLabels,
    guidesGraphics, hoverGraphics, judgeDoMapa, judgeGesture, laserGesture, lightsRenderer, mapaDeLuz, marqueeHint,
    measurementIndicatorRenderer, montagemDaCena, neblinaDoEditor, noiseGesture, nomesDosLugares, nuvens,
    objetoPrendeOCliqueDePor, onCanvasPointerLeave, onWindowBlur, papelEscolhidoNoPiso, papelGesture,
    pararDeOuvirAMira, avisosNoEditor, paredesPorNo, particulasDoMapa, perigosDasSalas, pilha, pinosDaCena, pinosNoToque, pinosNovos, pisoDoChao, prediosNoEditor, propsRenderer,
    redrawEditHandles, redrawShapes, releaseLaserKey, relevo, resetZoom, roomRotateGesture, sceneState,
    seloEscolhidoNoPiso, seloGesture, selosDoPiso, soltarCameraDaBatalha, soltarImpactoDasFichas, sonsDosObjetos, fundoDaCena, stairHandleGesture,
    stopWatchingResolution, straightenGhost, syncTextResolution, telhadosRenderer, terreno, pinturaDeCima, textResolutionTask,
    texturas, tickDestinations, tickLaser, tickMapaDeLuz, tickMedidasDosJogadores, tickPlayerLasers, tickSignals,
    tipoQueOCliquePoe, tokenComMenuEm, tokenDragDistanceRenderer, tokensRenderer, tracosRetosGraphics,
    unsubscribeAbismo, unsubscribeAlturaDoPiso, unsubscribeAwayTokens, unsubscribeBackground, unsubscribeBarranco,
    unsubscribeBibliotecaDosDocumentos, unsubscribeCamadas, unsubscribeCameraScaleForWalls, unsubscribeCampo,
    unsubscribeCondicoesCriadas, unsubscribeContinente, unsubscribeDocumentoAberto, unsubscribeDonos,
    unsubscribeEscolhaDoAbismo, unsubscribeEstiloDoMapa, unsubscribeFichasDaPlanta, unsubscribeGrid,
    unsubscribeGridOffset, unsubscribeHiddenLayersForTokensAndProps, unsubscribeMiniaturasComoJogador,
    unsubscribeOlharDoGuarda, unsubscribePaginaDoSelo, unsubscribePapelEscolhido, unsubscribeParedesTortas,
    unsubscribeParedesTortasDoMapa, unsubscribePisoAtivo, unsubscribePontoAberto, unsubscribeProps,
    unsubscribeSeloAberto, unsubscribeCassino, unsubscribeShapes, unsubscribeSistemas, unsubscribeStraightenGhost, unsubscribeTelhados,
    unsubscribeTerritorio, unsubscribeTokens, unsubscribeTravelLinks, unsubscribeVidaDasFichas,
    unsubscribeVistaDosMoveis, wallsGraphics, zoomDaRoda,
    get camera() { return camera }, set camera(valor) { camera = valor },
    get laserKeyTap() { return laserKeyTap }, set laserKeyTap(valor) { laserKeyTap = valor },
    get laserKeyTimer() { return laserKeyTimer }, set laserKeyTimer(valor) { laserKeyTimer = valor },
    get laserPointer() { return laserPointer }, set laserPointer(valor) { laserPointer = valor },
    get plantaDasFichasTimer() { return plantaDasFichasTimer }, set plantaDasFichasTimer(valor) { plantaDasFichasTimer = valor },
    get repinteDasMiniaturas() { return repinteDasMiniaturas }, set repinteDasMiniaturas(valor) { repinteDasMiniaturas = valor },
  }
}

/** A cena montada: o que `montarACenaDoEditor` devolve quando o canvas segue vivo. */
export type CenaDoEditor = NonNullable<ReturnType<typeof montarACenaDoEditor>>
