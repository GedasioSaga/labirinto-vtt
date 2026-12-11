import { useCallback, useEffect, useRef, useState } from 'react'
import { PlayerMeasureLabel } from './PlayerMeasureLabel'
import { AlphaFilter, Application, Container, Graphics, Sprite, Texture } from 'pixi.js'
import type { FederatedPointerEvent } from 'pixi.js'
import { FAIXAS_JOGADOR } from '../lib/camadas/ordem'
import { criarCamadaDePiso, type ContextoDoPiso } from '../pixi/pisoDesenhado'
import { criarCaminhosDesenhados } from '../pixi/caminhoDesenhado'
import { registrarNaSonda } from '../lib/sondaDeDesempenho'
import { criarPorNo } from '../pixi/pilhaDeCamadas'
import { criarParesDoJogador, criarPilhaDoJogador } from './pilhaDoJogador'
import { criarRecorteDosMoveis } from './recorteDosMoveis'
import { createTelhadosRenderer } from '../pixi/telhadosRenderer'
import { visibleLights } from '../lib/layers'
import { chaoQueLimita } from '../lib/offFloor'
import { escolhaDoToque } from './pinChooser'
import { useImagemDaMesa } from '../components/ImagemDaMesa'
import { createPinsRenderer } from '../pixi/drawPins'
import { criarSelosDosObjetos } from '../pixi/selosDosObjetos'
import { panBy, zoomAt } from '../pixi/world'
import { resolveMapWheel } from '../pixi/wheelGesture'
import { createDebouncedTask, syncWorldTextResolution } from '../pixi/textResolution'
import { centeredCamera } from './playerCamera'
import { fireLongPress } from './playerLongPress'
import { createPlayerCuller } from './playerCulling'
import { cameraGlideFrame, edgeScrollCamera, startCameraGlide } from './edgeFollow'
import { drawOwnerPulse, ownerRingOuterPx } from './ownerMarker'
import { currentRendererResolution, watchDevicePixelRatio } from '../pixi/rendererResolution'
import { createFloorRenderer } from '../pixi/drawFloor'
import { criarPintorDeParedes, type PintorDeParedes } from '../pixi/paredesDesenhadas'
import { createAnimadorDePortas, type AnimadorDePortas } from '../pixi/animadorDePortas'
import { tocarSomDePorta } from '../portas/somDePorta'
import { createRegionsRenderer } from '../pixi/drawRegions'
import { createRelevoRenderer } from '../pixi/drawRelevo'
import { criarDesenhoDoBarranco } from '../pixi/drawBarranco'
import { carimbosComOsAbismos } from '../lib/abismo'
import { criarDesenhoDoAbismo } from '../pixi/drawAbismo'
import { createTexturasRenderer, vistaDaCamera } from '../pixi/drawTexturas'
import { criarTerrenoDoChao } from '../pixi/terrenoDoChao'
import { criarAguaDoMapa } from '../pixi/aguaDoMapa'
import { criarCachoeiraDoMapa } from '../pixi/cachoeiraDoMapa'
import { createCarimbosRenderer, LADO_DA_ARTE, TEXELS_DO_PEDACO } from '../pixi/drawCarimbos'
import { createNomesDosLugaresRenderer } from '../pixi/drawNomesDosLugares'
import { createNuvensRenderer, definirOpacidadeDasNuvens, lerOpacidadeDasNuvens } from '../pixi/drawNuvens'
import { createNeblinaRenderer } from '../pixi/drawNeblina'
import { aquecerAmbiente, createAmbienteRenderer } from '../pixi/drawAmbiente'
import { criarSomDaChuva } from '../lib/sons/somDaChuva'
import { juntarNeblinaEAmbiente } from '../pixi/ambienteDoJogador'
import { criarParticulasDoMapa } from '../pixi/particulasDoMapa'
import { createLightsRenderer } from '../pixi/drawLights'
import { criarMapaDeLuz, criarRevisao, tintaDoJogador, type FichaComContorno } from '../pixi/mapaDeLuz'
import { definirPeriodoDaSombra } from '../lib/sombra'
import { criarBorrao, criarMapaDePenumbra, penumbraCompila } from '../pixi/mapaDePenumbra'
import { criarDesenhoSobPedido } from '../pixi/desenhoSobPedido'
import { acharCamadasQueFalham, criarQuarentena, esconderTexturasMortas, mensagemDoErro, type CamadaDoQuadro } from '../pixi/consertoDoQuadro'
import { ALFA_DA_CONSTRUCAO_COM_FICHA_ATRAS } from '../lib/mobilia/construcaoComFichaAtras'
import { createChamasDasFogueiras, type ChamasDasFogueiras } from '../pixi/chamasDasFogueiras'
import { createFogosDoMapa } from '../pixi/fogosDoMapa'
import { createEstrelasDosItens } from '../pixi/estrelasDosItens'
import { createJudgeDoMapa } from '../pixi/judgeDoMapa'
import { livreNaTela, registrarCameraDaBatalha } from '../pixi/cameraDaBatalha'
import { centrarNoLivre } from '../pixi/cameraDaMira'
import { registrarFichasDoImpacto } from '../pixi/impactoNasFichas'
import { createPropLooksRenderer, type PropLooksRenderer } from '../pixi/drawPropLooks'
import { criarEstatuasDeslizando } from './estatuasDeslizando'
import { criarGradeDaBatalha } from '../pixi/gradeDaBatalha'
import { criarCampoNoJogador } from './campoNoJogador'
import { criarFiosDaBatalha } from '../pixi/fiosDaBatalha'
import { criarAlcanceDaBatalha } from '../pixi/alcanceDaBatalha'
import { criarAlcanceDoGolpe } from '../pixi/alcanceDoGolpe'
import { criarCamadaDasOndas } from './camadaDasOndas'
import { useMiraNoMapa } from '../stores/batalha/miraNoMapa'
import { criarCalculoDoAlcance } from '../lib/batalha/alcanceNoCampo'
import { criarAurasNoMapa } from '../pixi/auras/vistaDaAura'
import { createRoomNamesRenderer } from '../pixi/drawRoomNames'
import { createTextLabelsRenderer } from '../pixi/drawTextLabels'
import { createDestinationsRenderer, createSignalsRenderer } from '../pixi/drawSignals'
import { desenharMarcaDaCaminhada } from '../pixi/drawMarcaDaCaminhada'
import { SIGNAL_LONG_PRESS_MS, SIGNAL_LONG_PRESS_TOLERANCE_PX } from '../lib/signals'
import { createLaserPool, createLaserRenderer } from '../pixi/drawLaser'
import { appendLaserPoints, pruneLaserTrail } from '../lib/laser'
import { followsOwnToken } from './PlayerPanel'
import { MEASURE_OFF, measurePointFromScreen, withMeasureArmed, foraDeCampoDeTexto, teclaDaMedida } from './playerMeasure'
import { criarNumerosDasCasas } from './drawPlayerMeasure'
import { ajustarTamanho, fimQueDesenha, girarCone, medidaDoGesto } from '../lib/batalha/ferramentasDoJogador'
import { resolveTokenRelease } from './tokenRelease'
import { holdBecomesSignal } from './tapTarget'
import { createTokenGlides, stepGlides } from './tokenGlide'
import { prepareTokenLayer } from './tokenTouch'
import { NO_TOUCH, NO_ZOOM_STEP, fingerDown, fingerMove, fingerUp, zoomAnimationFrame, type ZoomLimits } from './playerZoom'
import { createTokenTurns, stepTurns } from './tokenTurn'
import { personalNoteAtScreen } from './personalNotes'
import { createPersonalNotesRenderer } from './drawPersonalNotes'
import { createRevisitMemory } from './revisitChanges'
import { drawRevisitPulse } from './revisitPulse'
import { EMPTY_LAST_SEEN, LAST_SEEN_LAYER_LABEL } from './lastSeen'
import {
  SEM_FICHAS_DE_CIMA,
  prefersReducedMotion,
  OUTSIDE_BACKGROUND,
  aplicarFundoDoCanvas,
  NO_SIGNALS,
  NO_DESTINATIONS,
  NO_PERSONAL_NOTES,
  NO_PLAYER_LASERS,
  NO_OWN_LASER,
  OWN_LASER_LABEL,
  VEIL_STYLE,
  NO_CONCEALED,
  NO_HAZARDS,
  NO_TRIGGERS,
  NO_WAITING,
  NO_DOORS_TO_CROSS,
  MAX_PERDAS_DE_CONTEXTO,
  JANELA_DAS_PERDAS_MS,
} from './vista/constantes'
import { emptyContentKey } from './vista/chaoDoMapa'
import {
  OWN_TOKEN_CSS,
  tokenRadius,
  girarMarcadores,
  TOKEN_HELD_CURSOR,
  showCursorNow,
} from './vista/fichas'
import { avisarCamadaQueFalhou } from './vista/naCamada'
import { NENHUMA_FICHA_NA_TELA, type PlayerViewProps } from './vista/props'
import type { Drag, Scene } from './vista/cena'
import {
  desenharChaoDaBatalha,
  sincronizarChaoDaBatalha,
  ajustarGradeDaBatalhaAVista,
  novoAnelDaVez,
  syncAnelDaVez,
  syncJudge,
  passoDoAnelDaVez,
} from './vista/batalhaNaCena'
import { applyCamera, syncZoomLayers, startOwnerPulse, setCameraFromApp, stepZoom, snapTokenToMap, releaseTokenLift } from './vista/cameraDaCena'
import { obstaculosDasLuzes } from './vista/chaoNaCena'
import type { ContextoDaVista, UltimasDaVista } from './vista/contexto'
import { criarMedidaERotulos } from './vista/medidaERotulos'
import { criarCamadasDoMapa } from './vista/camadasDoMapa'
import { criarToquesNaTela } from './vista/toquesNaTela'
import { criarGestos } from './vista/gestos'
import { criarRedesenho } from './vista/redesenho'

export type { FocusPointRequest, FichaNaTela, ConsultaDaFichaNaTela } from './vista/props'
export { ANEL_DA_VEZ_LABEL } from './vista/batalhaNaCena'
export { OWN_TOKEN_COLOR, OWN_TOKEN_CSS, paintTokenView, girarMarcadores, syncOwnerRing, syncFacing, createTokenView, sizeTokenView, tokenViewKey } from './vista/fichas'

/**
 * CONTEXTO WEBGL PERDIDO (bug de 09/10/2026): o Chrome do Android, apertado de
 * memória (as fotos do inventário aberto, por exemplo, com o mapa escondido
 * atrás do véu), solta o contexto WebGL do canvas e nem sempre devolve. O
 * canvas morto aparece BRANCO, com o ícone de imagem quebrada no canto — e o
 * Pixi não se recupera sozinho (mesmo quando o contexto volta, os textos ficam
 * sem textura). Aqui a perda troca a chave da PlayerView: o Pixi inteiro é
 * desmontado e um novo nasce, com canvas e contexto novos, redesenhando o
 * mesmo recorte.
 */
export function PlayerView(props: PlayerViewProps) {
  const [geracao, setGeracao] = useState(0)
  const perdas = useRef<number[]>([])
  const [desistiu, setDesistiu] = useState<string | null>(null)
  const perdeuContexto = useCallback(() => {
    const agora = Date.now()
    perdas.current = [...perdas.current.filter((quando) => agora - quando < JANELA_DAS_PERDAS_MS), agora]
    if (perdas.current.length > MAX_PERDAS_DE_CONTEXTO) setDesistiu('O contexto WebGL do mapa foi perdido repetidas vezes')
    else setGeracao((g) => g + 1)
  }, [])
  // O Pixi não subiu (sem WebGL neste navegador, ou erro ao montar a cena): a
  // tela de erro do mapa, com "Recarregar", no lugar de um mapa preto mudo.
  const naoIniciou = useCallback((motivo: string) => setDesistiu(motivo), [])
  if (desistiu !== null) throw new Error(desistiu)
  // MODO LEVE do relevo: o aparelho que já perdeu o WebGL uma vez não ganha
  // mais uma textura grande para segurar (`pixi/drawRelevo.ts`).
  return <PlayerViewDoCanvas key={geracao} {...props} onContextoPerdido={perdeuContexto} onNaoIniciou={naoIniciou} modoLeve={geracao > 0} />
}

function PlayerViewDoCanvas({
  onContextoPerdido,
  onNaoIniciou,
  modoLeve,
  map,
  vision,
  explored,
  concealed = NO_CONCEALED,
  hazards = NO_HAZARDS,
  gatilhos = NO_TRIGGERS,
  glimpses = NO_CONCEALED,
  peek,
  porAtravessar = NO_DOORS_TO_CROSS,
  olhares,
  ondas,
  ownTokens,
  luz = null,
  batalha = false,
  muralhas,
  armadilhas,
  vezTokenId = null,
  campo = null,
  alcanceDaVez = null,
  judge = null,
  gestoDoJudge = null,
  fotoDaForma = null,
  selosNasFichas = null,
  onFichaNaTela,
  aoEscolherFicha,
  caminhos,
  waitingTokens = NO_WAITING,
  settings,
  focusTokenId,
  focusSeq,
  focusAnimate = false,
  focusSnap = false,
  onMove,
  signals = NO_SIGNALS,
  signalArmed = false,
  onSignal,
  onLongPress,
  onMapPointerDown,
  onMenuDaFicha,
  destinations = NO_DESTINATIONS,
  destinationArmed = false,
  onDestination,
  measureArmed = false,
  onMeasureSettle,
  sharedRoute,
  ferramenta = 'regua',
  onMedidaMudou,
  onDoorToggle,
  onPinOpen,
  onTokenOpen,
  onItemNoChaoOpen,
  onObjetoAbrir,
  onMesaTocar,
  onPinsChoose,
  onRoomOpen,
  onFloorClick,
  destinoDaCaminhada = null,
  onMarkOpen,
  onPapelTocar,
  laser,
  laserArmed = false,
  ownLaserColor = OWN_TOKEN_CSS,
  onLaserMove,
  onLaserEnd,
  playerLasers = NO_PLAYER_LASERS,
  focusObstacles,
  personalNotes = NO_PERSONAL_NOTES,
  onNoteLongPress,
  noteArmed = false,
  onNotePlace,
  focusPoint = null,
  zoomStep = NO_ZOOM_STEP,
  onZoomLimitsChange,
  onAcaoNoOlhar,
  arrivalKey,
  vistaDeBaixo,
  espelhoDaCamera,
  fundoTransparente = false,
  fichasDeCima = SEM_FICHAS_DE_CIMA,
}: PlayerViewProps & { onContextoPerdido: () => void; onNaoIniciou: (motivo: string) => void; modoLeve: boolean }) {
  const containerRef = useRef<HTMLDivElement | null>(null)
  const measureLabelRef = useRef<HTMLDivElement | null>(null)
  const tokenDragLabelRef = useRef<HTMLDivElement | null>(null)
  const measureAnnouncerRef = useRef<HTMLDivElement | null>(null)
  /** Aviso "Mudou desde a sua última visita", junto ao trecho que pisca. */
  const revisitNoteRef = useRef<HTMLDivElement | null>(null)
  /** O que esta tela já viu de cada cena, para saber o que mudou na volta (`revisitChanges.ts`). */
  const revisitMemoryRef = useRef(createRevisitMemory())
  const routeLabelRef = useRef<HTMLDivElement | null>(null)
  /** Véu da chegada (`VEIL_STYLE`). */
  const veilRef = useRef<HTMLDivElement | null>(null)
  const sceneRef = useRef<Scene | null>(null)
  // ITEM NO CHÃO: de onde vem a imagem do item (a URL da sala; na janela de teste, a ponte de arquivos).
  const imagemDaMesa = useImagemDaMesa()
  const latest: UltimasDaVista = {
    map,
    vision,
    explored,
    concealed,
    glimpses,
    hazards,
    gatilhos,
    peek,
    porAtravessar,
    olhares,
    ondas,
    ownTokens,
    luz,
    batalha,
    muralhas,
    armadilhas,
    vezTokenId,
    campo,
    alcanceDaVez,
    judge,
    gestoDoJudge,
    fotoDaForma,
    selosNasFichas,
    aoEscolherFicha,
    caminhos,
    waitingTokens,
    settings,
    onMove,
    signals,
    signalArmed,
    onSignal,
    onLongPress,
    onMapPointerDown,
    onMenuDaFicha,
    destinations,
    destinationArmed,
    onDestination,
    measureArmed,
    onMeasureSettle,
    sharedRoute,
    ferramenta,
    onMedidaMudou,
    onDoorToggle,
    onPinOpen,
    onTokenOpen,
    onItemNoChaoOpen,
    onObjetoAbrir,
    onMesaTocar,
    onPinsChoose,
    onRoomOpen,
    onFloorClick,
    destinoDaCaminhada,
    onMarkOpen,
    onPapelTocar,
    laser,
    laserArmed,
    ownLaserColor,
    imagemDaMesa,
    onLaserMove,
    onLaserEnd,
    playerLasers,
    focusObstacles,
    personalNotes,
    onNoteLongPress,
    noteArmed,
    onNotePlace,
    onZoomLimitsChange,
    onAcaoNoOlhar,
    arrivalKey,
    vistaDeBaixo,
    espelhoDaCamera,
    fundoTransparente,
    fichasDeCima,
  }
  const latestRef = useRef(latest)
  latestRef.current = latest
  /** Último limite avisado aos botões; `null` = nenhum ainda (o primeiro sempre vai, até depois de remontar). */
  const reportedZoomLimitsRef = useRef<ZoomLimits | null>(null)
  /** Pedido dos botões já atendido: remontar com o mesmo `seq` não repete o degrau. */
  const handledZoomSeqRef = useRef(zoomStep.seq)

  /** AURA DA FICHA: o botão direito que desceu na própria ficha com aura; o `contextmenu` do mesmo clique abre o menu dela. */
  const direitoNaFichaRef = useRef<{ tokenId: string; x: number; y: number } | null>(null)
  /** AURA DA FICHA: o relógio do toque longo na própria ficha com aura. */
  const segurarNaFichaRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  // As funções da cena moram em `vista/` (Fase 3): cada fábrica recebe as refs e o `latest` por este `ctx`.
  const ctx: ContextoDaVista = {
    latestRef,
    containerRef,
    measureLabelRef,
    tokenDragLabelRef,
    measureAnnouncerRef,
    revisitNoteRef,
    revisitMemoryRef,
    routeLabelRef,
    veilRef,
    sceneRef,
    reportedZoomLimitsRef,
    direitoNaFichaRef,
    segurarNaFichaRef,
    modoLeve,
  }
  const {
    reportZoomLimits, readObstacles, syncMeasure, revisitAreaOnScreen, placeRevisitNote, startRevisitPulse, playArrivalVeil,
    stopRevisitPulse, syncTokenDrag, syncCaminhosAndados, syncSharedRoute, preverArrasto, applyMeasureEvent,
  } = criarMedidaERotulos(ctx)
  const {
    redrawGridLayer, redrawStairsLayer, redrawPropsLayer, atualizarPilha, redrawWallsLayer, redrawPortasNoTelhado, redrawLights,
    redrawFarLights, redrawDoorHints, paintPins, pinsForaDoZoom, redrawSelosDosObjetos, syncLastSeen, redrawZoomLayers,
    redrawMuralhas,
  } = criarCamadasDoMapa(ctx)
  const {
    tapTargetAtScreen, pinAtScreen, markAtScreen, papelAtScreen, papelNaTela, otherTokenAtScreen, fichaDaMiraAtScreen,
    fichaNaTela, itemNoChaoAtScreen, objetoAbrivelAtScreen, mesaDeJogoAtScreen, pinsAtScreen, roomTextAtScreen, toqueAcionaria,
  } = criarToquesNaTela(ctx)
  const { endOwnLaser, recenterOnDrop, reframeOnResize, pararDeSegurarAFicha, startTokenDrag } = criarGestos(ctx, { readObstacles, syncTokenDrag })
  const { redraw } = criarRedesenho(ctx, {
    readObstacles, syncMeasure, startRevisitPulse, playArrivalVeil, stopRevisitPulse, redrawGridLayer, redrawStairsLayer,
    redrawPropsLayer, atualizarPilha, redrawWallsLayer, redrawPortasNoTelhado, redrawLights, redrawFarLights, redrawDoorHints,
    paintPins, pinsForaDoZoom, redrawSelosDosObjetos, syncLastSeen, startTokenDrag,
  })

  useEffect(() => {
    const el = containerRef.current
    if (!el) return
    let destroyed = false
    let initialized = false
    const app = new Application()
    let removeWheel: (() => void) | null = null
    let resizeObserver: ResizeObserver | null = null
    let pararDeSeguir: (() => void) | null = null
    let pararDeOuvirAMira: (() => void) | null = null

    const setup = async () => {
      // Densidade do monitor/celular: backbuffer em pixels físicos, canvas no tamanho CSS.
      await app.init({
        // SÓ WebGL (bug de 29/10/2026, "fica tudo preto"): sem WebGL o Pixi cai
        // sozinho no WebGPU ou no Canvas2D. O Canvas2D ignora máscara inversa e
        // MaskFilter — a névoa cobre o mapa inteiro e, à noite, sobra só o
        // contorno creme da ficha; o WebGPU quebra ao montar a cena. Sem WebGL
        // o init lança e o `catch` de `setup` leva à tela de erro do mapa.
        preference: ['webgl'],
        backgroundColor: OUTSIDE_BACKGROUND,
        // TERRENO ALTO: o canvas nasce com transparência (o Pixi não muda isto depois) e o fundo
        // fica opaco logo abaixo; só a tela de quem está no alto o deixa transparente (`fundoTransparente`).
        backgroundAlpha: 0,
        resizeTo: el,
        resolution: currentRendererResolution(),
        autoDensity: true,
        antialias: true,
      })
      if (destroyed) {
        app.destroy({ removeView: true }, { children: true }) // `true` limparia o TexturePool GLOBAL e quebraria Text de outro app vivo
        return
      }
      initialized = true
      aplicarFundoDoCanvas(app.renderer, latestRef.current.fundoTransparente)
      // TERRENO ALTO: a vista do piso de baixo não toma a sonda da tela do jogador (o `ux-driver` mede a de cima).
      const ehVistaDeBaixo = latestRef.current.vistaDeBaixo !== undefined
      if (!ehVistaDeBaixo) registrarNaSonda('appJogador', app)
      // O10 (caça de 12/11/2026): parado, a tela não redesenha; o relógio
      // continua batendo. Logo depois do init: o desenho fica no mesmo lugar do tique.
      // QUADRO PELA METADE (0.6.32): o desenho que lança no meio chama o conserto (montado com as camadas, abaixo).
      let consertarQuadro: ((erro: unknown) => void) | null = null
      const desenho = criarDesenhoSobPedido(app, undefined, (erro) => {
        if (consertarQuadro === null) avisarCamadaQueFalhou(`quadro|${mensagemDoErro(erro)}`, '[jogador] o quadro falhou no meio', erro)
        else consertarQuadro(erro)
      })
      if (!ehVistaDeBaixo) registrarNaSonda('desenhoJogador', desenho.medidas)
      el.appendChild(app.canvas)
      // Contexto perdido: quem está em volta (`PlayerView`) troca este Pixi por
      // um novo. `onContextoPerdido` é estável (useCallback) e cada geração
      // monta este efeito uma vez só, então a referência do fechamento serve.
      app.canvas.addEventListener('webglcontextlost', () => {
        if (!destroyed) onContextoPerdido()
      })

      const world = new Container()
      const mapBackground = new Graphics()
      const grid = new Graphics()
      const gridMask = new Graphics()
      grid.mask = gridMask
      const raster = new Sprite(Texture.EMPTY)
      const floor = new Graphics()
      const pisoDoChao = criarCamadaDePiso()
      const floorContainer = new Container()
      floorContainer.addChild(floor, pisoDoChao.camada)
      const pisoDaCena: { contexto: ContextoDoPiso | null } = { contexto: null }
      const mapLines = new Graphics()
      const regions = new Container()
      // A borda das salas, acima dos desenhos do botão Desenho (pedido de 08/10/2026).
      const regionStrokes = new Container()
      const perigos = new Graphics()
      const drawings = new Graphics()
      // Caminho (fora do botão Desenho): por cima da sala inteira, como sempre.
      // Container com o traço chapado e, no Desenhado, a trilha do pacote por cima (F2a).
      const caminhos = criarCaminhosDesenhados()
      const paths = caminhos.base(new Graphics())
      const props = new Graphics()
      const chamasCamada = new Container()
      chamasCamada.label = 'chamas'
      chamasCamada.eventMode = 'none'
      const propImages = new Container()
      const propLabels = new Container()
      const stairs = new Graphics()
      // PAREDES (F4b): um contêiner por nó; dentro, o Atual (um Graphics) ou a alvenaria Desenhada.
      const walls = new Container()
      const doorHints = new Graphics()
      const doors = new Graphics()
      // OBJETO PRESO NA PAREDE (N4): silhueta, chama, imagem e rótulo próprios, por cima das paredes.
      const objetosNaParede = new Container()
      objetosNaParede.label = 'objetosNaParede'
      objetosNaParede.eventMode = 'none'
      const silhuetasNaParede = new Graphics()
      const chamasNaParede = new Container()
      chamasNaParede.label = 'chamas'
      const imagensNaParede = new Container()
      const rotulosNaParede = new Container()
      objetosNaParede.addChild(silhuetasNaParede, chamasNaParede, imagensNaParede, rotulosNaParede)
      // OBJETO QUE PASSA DA BORDA DO MAPA (09/12/2026): as máscaras das faixas dos móveis, no retângulo do mapa.
      const recorteDosMoveis = criarRecorteDosMoveis()
      // CONSTRUÇÕES (12/11/2026): silhueta, imagem e rótulo próprios, acima da névoa e abaixo dos telhados.
      const construcoesAcima = new Container()
      construcoesAcima.label = 'construcoes'
      construcoesAcima.eventMode = 'none'
      const silhuetasDasConstrucoes = new Graphics()
      const imagensDasConstrucoes = new Container()
      const rotulosDasConstrucoes = new Container()
      // A construção com ficha atrás (3/4): o mesmo trio, meio transparente por um filtro só, por cima das outras.
      const construcoesComFichaAtrasNo = new Container()
      construcoesComFichaAtrasNo.label = 'construcoes-com-ficha-atras'
      construcoesComFichaAtrasNo.filters = [new AlphaFilter({ alpha: ALFA_DA_CONSTRUCAO_COM_FICHA_ATRAS, resolution: 'inherit' })]
      const silhuetasAtras = new Graphics()
      const imagensAtras = new Container()
      const rotulosAtras = new Container()
      construcoesComFichaAtrasNo.addChild(silhuetasAtras, imagensAtras, rotulosAtras)
      construcoesAcima.addChild(silhuetasDasConstrucoes, imagensDasConstrucoes, rotulosDasConstrucoes, construcoesComFichaAtrasNo)
      const roomNames = new Container()
      const textLabels = new Container()
      const lights = new Container()
      const hazards = new Graphics()
      const hazardsMask = new Graphics()
      hazards.mask = hazardsMask
      const triggers = new Graphics()
      const fogUnknown = new Graphics()
      const knownMask = new Graphics()
      // RELEVO: a mesma geometria do conhecido (contexto compartilhado, sem
      // redesenhar), como máscara direta — só aparece onde o jogador já viu.
      const relevoMask = new Graphics(knownMask.context)
      const relevoContainer = new Container()
      relevoContainer.eventMode = 'none'
      // Escondido enquanto não há textura (relevo desligado, masmorra, modo
      // leve): contêiner com máscara visível paga o stencil a cada quadro.
      relevoContainer.visible = false
      const relevo = createRelevoRenderer({
        aoMudarVisibilidade: (visivel) => {
          if (!relevoContainer.destroyed) relevoContainer.visible = visivel
        },
      })
      // A parede do penhasco do Desenhado por cima da textura, sob a mesma máscara do conhecido.
      relevoContainer.addChild(relevo.camada, relevo.penhasco)
      relevoContainer.mask = relevoMask
      // BARRANCO: a mesma máscara do conhecido, num contêiner próprio (o do relevo some
      // com o relevo desligado, e o barranco vale em todo mapa). Escondido sem barranco:
      // máscara visível paga o stencil a cada quadro.
      const barrancoMask = new Graphics(knownMask.context)
      const barrancoContainer = new Container()
      barrancoContainer.eventMode = 'none'
      barrancoContainer.visible = false
      const barranco = criarDesenhoDoBarranco()
      // ABISMO (`pixi/drawAbismo.ts`): no mesmo contêiner, sob a mesma máscara do conhecido, logo abaixo do barranco.
      const abismo = criarDesenhoDoAbismo()
      barrancoContainer.addChild(abismo.camada, barranco.camada)
      barrancoContainer.mask = barrancoMask
      // TEXTURAS: a mesma máscara do conhecido (contexto compartilhado), num
      // contêiner próprio — escondido enquanto não há textura, pelo mesmo
      // motivo do relevo (máscara visível custa o stencil a cada quadro).
      const texturasMask = new Graphics(knownMask.context)
      const texturasContainer = new Container()
      texturasContainer.eventMode = 'none'
      texturasContainer.visible = false
      const texturas = createTexturasRenderer({
        // F7: a pilha de camadas vira uma textura composta (um sprite por quadro, não uma máscara por camada).
        palco: { renderer: app.renderer, ticker: app.ticker },
        aoMudarVisibilidade: (visivel) => {
          if (!texturasContainer.destroyed) texturasContainer.visible = visivel
        },
      })
      texturasContainer.addChild(texturas.camada)
      texturasContainer.mask = texturasMask
      // TERRENO DO CHÃO (CHÃO E CAMINHO, 12/11/2026): o mesmo molde das texturas, logo acima
      // delas: o caminho com material aparece só onde o jogador já viu (máscara do conhecido).
      const terrenoMask = new Graphics(knownMask.context)
      const terrenoContainer = new Container()
      terrenoContainer.eventMode = 'none'
      terrenoContainer.visible = false
      const terreno = criarTerrenoDoChao({
        palco: { renderer: app.renderer, ticker: app.ticker },
        cacheDoChao: texturas.cacheDoChao(),
        aoMudarVisibilidade: (visivel) => {
          if (!terrenoContainer.destroyed) terrenoContainer.visible = visivel
        },
      })
      terrenoContainer.addChild(terreno.camada)
      terrenoContainer.mask = terrenoMask
      // CHÃO MOLHADO (Ambiente): a camada do Ambiente mora logo acima do terreno, com a mesma
      // máscara do conhecido: fora do que o jogador viu não molha nem junta neve.
      const chaoMolhadoMask = new Graphics(knownMask.context)
      // CARIMBOS: o mesmo molde (máscara do conhecido compartilhada, contêiner
      // escondido enquanto não há objeto). O desenho de cada objeto fica na
      // resolução cheia também no celular: o zoom de partida do jogador é
      // perto, e a metade borrava o pinheiro (conferido a 390 px). Só os
      // desenhos usados são feitos. No modo leve (o WebGL já caiu uma vez),
      // metade; o pedaço de sombra, macio por natureza, encolhe no dedo.
      const carimbosMask = new Graphics(knownMask.context)
      const carimbosContainer = new Container()
      carimbosContainer.eventMode = 'none'
      carimbosContainer.visible = false
      const telaDeToque = window.matchMedia?.('(pointer: coarse)').matches ?? false
      const carimbos = createCarimbosRenderer({
        ladoDaArte: modoLeve ? LADO_DA_ARTE / 2 : LADO_DA_ARTE,
        texelsDoPedaco: telaDeToque || modoLeve ? TEXELS_DO_PEDACO / 2 : TEXELS_DO_PEDACO,
        // A brasa da rocha vulcânica pulsa no relógio das chamas, dentro da máscara do conhecido como os corpos.
        movimento: { ticker: desenho.relogio, reducedMotion: prefersReducedMotion },
        aoMudarVisibilidade: (visivel) => {
          if (!carimbosContainer.destroyed) carimbosContainer.visible = visivel
        },
      })
      carimbosContainer.addChild(carimbos.camada)
      carimbosContainer.mask = carimbosMask
      const nomesDosLugares = createNomesDosLugaresRenderer({ ticker: desenho.relogio, reducedMotion: prefersReducedMotion })
      const fogos = createFogosDoMapa({
        movimento: { ticker: desenho.relogio, reducedMotion: prefersReducedMotion },
        aoMudar: (estado) => {
          el.dataset.fogos = String(estado.fogos)
          el.dataset.fogosNaVista = String(estado.naVista)
          el.dataset.fogosAnimando = String(estado.animando)
        },
      })
      // ESTRELA DO ITEM: uma para a tela, dividida pelos desenhistas das imagens. No `app.ticker`, não no
      // `relogio`: só a estrela na vista anima, a 30 quadros por segundo, e o desenho sob pedido vê a mudança.
      const estrelas = createEstrelasDosItens({
        movimento: { ticker: app.ticker, reducedMotion: prefersReducedMotion },
        aoMudar: (estado) => {
          el.dataset.estrelas = String(estado.estrelas)
          el.dataset.estrelasNaVista = String(estado.naVista)
          el.dataset.estrelasAnimando = String(estado.animando)
        },
      })
      // JUDGE (F3, `pixi/judgeDoMapa.ts`): a folha só baixa quando a batalha o põe na tela.
      const judgeDoMapa = createJudgeDoMapa({
        movimento: { ticker: desenho.relogio, reducedMotion: prefersReducedMotion },
        aoMudar: (estado) => {
          el.dataset.judge = estado.visivel ? String(estado.direcao) : 'nao'
          el.dataset.judgeAnimando = String(estado.animando)
        },
      })
      // NUVENS: sem máscara própria (a névoa opaca já as cobre fora do conhecido,
      // e máscara visível pagaria o stencil a cada quadro). O relógio só roda com
      // elas andando: desligadas (chave, "Efeitos do mapa", modo leve) ou paradas, nada.
      const nuvens = createNuvensRenderer(
        { ticker: desenho.relogio, reducedMotion: prefersReducedMotion },
        {
          aoMudar: (estado) => {
            el.dataset.nuvens = String(estado.nuvens)
            el.dataset.nuvensMovendo = String(estado.movendo)
          },
        },
      )
      const soNeblina = createNeblinaRenderer(
        app.renderer,
        { ticker: desenho.relogio, reducedMotion: prefersReducedMotion },
        {
          aoMudar: (estado) => {
            el.dataset.neblina = estado.ligada ? (estado.movendo ? 'andando' : 'parada') : 'desligada'
            el.dataset.neblinaMascara = estado.mascara
          },
        },
      )
      // AMBIENTE: o shader compila já, em segundo plano, e não no primeiro desenho (no protótipo travava 721 ms).
      const ambiente = createAmbienteRenderer(
        app.renderer,
        // O chão secando pede um quadro a cada tanto (`pedir`), sem desenhar todo quadro.
        { ticker: desenho.relogio, reducedMotion: prefersReducedMotion, pedir: () => desenho.pedir() },
        {
          aoMudar: (estado) => {
            el.dataset.ambiente =estado.ligado ? (estado.movendo ? 'andando' : 'parado') : 'desligado'
            el.dataset.ambienteInstancias = estado.instancias
          },
          // O som da chuva segue o volume e o mudo da mesa deste jogador.
          som: criarSomDaChuva(),
        },
      )
      ambiente.chao.mask = chaoMolhadoMask
      void aquecerAmbiente(app.renderer)
      const neblina = juntarNeblinaEAmbiente(soNeblina, ambiente)
      const particulas = criarParticulasDoMapa(
        { ticker: desenho.relogio, reducedMotion: prefersReducedMotion, mundo: world, tela: () => app.screen },
        {
          aoMudar: (estado) => {
            el.dataset.particulas = estado.ligadas ? String(estado.vivas) : 'desligadas'
          },
        },
      )
      const fogDim = new Graphics()
      const visionMask = new Graphics()
      // ÁGUA (12/11/2026): a viva só na visão de agora; a parada (o tempo congelado) em todo o
      // resto, sob a névoa do lembrado, que a escurece. O nunca visto fica sob o preto da névoa, e o
      // recorte nem manda a água de lá. As duas máscaras são a visão (contexto compartilhado).
      const aguaParadaMask = new Graphics(visionMask.context)
      const aguaParadaContainer = new Container()
      aguaParadaContainer.eventMode = 'none'
      aguaParadaContainer.interactiveChildren = false
      const aguaVivaMask = new Graphics(visionMask.context)
      const aguaContainer = new Container()
      aguaContainer.eventMode = 'none'
      aguaContainer.interactiveChildren = false
      const agua = criarAguaDoMapa({
        renderer: app.renderer,
        ticker: app.ticker,
        pedir: () => desenho.pedir(),
        reducedMotion: prefersReducedMotion,
        comCopiaParada: true,
        aoMudar: (estado) => {
          el.dataset.aguas = String(estado.aguas)
          el.dataset.aguaAnimando = String(estado.animando)
        },
      })
      aguaContainer.addChild(agua.camada)
      aguaContainer.mask = aguaVivaMask
      // CACHOEIRA: logo acima do abismo, sob a mesma máscara do conhecido; só da água que ele conhece.
      const cachoeira = criarCachoeiraDoMapa({
        renderer: app.renderer,
        ticker: app.ticker,
        pedir: () => desenho.pedir(),
        reducedMotion: prefersReducedMotion,
        jogador: true,
        aoMudar: (estado) => {
          el.dataset.cachoeiras = String(estado.cortinas)
          el.dataset.cachoeiraAnimando = String(estado.animando)
          el.dataset.cachoeiraMaiorTarefa = String(Math.round(estado.maiorTarefaMs))
        },
      })
      barrancoContainer.addChildAt(cachoeira.camada, barrancoContainer.getChildIndex(abismo.camada) + 1)
      if (agua.camadaParada !== null) aguaParadaContainer.addChild(agua.camadaParada)
      aguaParadaContainer.setMask({ mask: aguaParadaMask, inverse: true })
      // PENUMBRA POR DENTRO: a faixa existe sempre (a conta das faixas cobra); vazia no modo leve e sem WebGL2.
      const penumbraCamada = new Container()
      penumbraCamada.label = 'penumbra'
      penumbraCamada.eventMode = 'none'
      penumbraCamada.interactiveChildren = false
      const concealed = new Graphics()
      const farLights = new Graphics()
      const roofs = new Container()
      roofs.eventMode = 'none'
      // Máscara do telhado: mora no mundo (acompanha a câmera, como `gridMask`).
      const roofCut = new Graphics()
      const peekedRoofs = new Container()
      peekedRoofs.eventMode = 'none'
      const peekMask = new Graphics()
      const portasNoTelhado = new Graphics()
      portasNoTelhado.label = 'portasNoTelhado'
      portasNoTelhado.eventMode = 'none'
      const selosDasPortas = new Graphics()
      selosDasPortas.label = 'selosDasPortas'
      selosDasPortas.eventMode = 'none'
      // MODO BATALHA (B5): a grade de batalha acima da névoa e dos telhados, abaixo de pílulas, marcas, pinos e fichas.
      const gradeDaBatalha = criarGradeDaBatalha()
      // CAMPO DE BATALHA: as casas ao alcance e os fios moram no chão da grade (por baixo das fichas).
      const alcanceDaBatalha = criarAlcanceDaBatalha()
      const fiosDaBatalha = criarFiosDaBatalha()
      // Fase E do alcance: o golpe na mira, entre o alcance de andar e os fios; o relógio CRU (o brilho troca o alfa a 30 por segundo).
      // O que o chão mostra fica no elemento (miras:casas:anima), como no mestre (PixiCanvas): a jornada lê sem tocar na store.
      const alcanceDoGolpe = criarAlcanceDoGolpe({ ticker: app.ticker, reducedMotion: prefersReducedMotion }, (estado) => {
        el.dataset.alcanceDoGolpe = `${estado.miras}:${estado.casas}:${estado.animando ? 'anima' : 'parado'}`
      })
      gradeDaBatalha.camada.addChild(alcanceDaBatalha.camada, alcanceDoGolpe.camada, fiosDaBatalha.grafico)
      // L7 (MUR): a Muralha da batalha sob a névoa, logo acima das paredes (a névoa decide o que dela aparece).
      const muralhasDaBatalha = new Container()
      muralhasDaBatalha.label = 'muralhasDaBatalha'
      muralhasDaBatalha.eventMode = 'none'
      muralhasDaBatalha.interactiveChildren = false
      const pins = new Container()
      // O selo do objeto que abre mora no container de hoje dos pinos, acima da névoa como eles (o pintor dos
      // pinos só limpa o próprio desenho); a visão de agora decide quais aparecem (`redrawSelosDosObjetos`).
      const pintorDosSelos = criarSelosDosObjetos()
      pins.addChild(pintorDosSelos.camada)
      // DOCUMENTOS: o papel no chão, por baixo dos selos e dos pinos (como no editor do mestre); só o que o recorte mandou.
      const papeis = new Graphics()
      papeis.eventMode = 'none'
      pins.addChildAt(papeis, 0)
      const marks = new Graphics()
      const lastSeen = new Container()
      lastSeen.label = LAST_SEEN_LAYER_LABEL
      lastSeen.eventMode = 'none'
      // CEGUEIRA: a onda é do chão de quem é sentido — por baixo do contorno lembrado e das fichas, acima da névoa.
      const camadaDasOndas = criarCamadaDasOndas({ ticker: app.ticker, reducedMotion: prefersReducedMotion })
      lastSeen.addChild(camadaDasOndas.container)
      const tokens = new Container()
      prepareTokenLayer(tokens)
      // A ORDEM DO MUNDO sai de FAIXAS_JOGADOR (`lib/camadas/ordem.ts`), a MESMA
      // lista que `ordem.test.ts` confere: aqui só se diz que container é cada
      // faixa, de baixo para cima. Tudo da planta fica sob a névoa, e só o que
      // já chega filtrado pela visão (telhados, pinos, fichas) fica acima. Com
      // a lista padrão o mundo é exatamente o de antes (golden
      // `task-camadas-golden.spec.ts`); mover camada só troca containers de
      // lugar DENTRO da zona (`pilhaDoJogador.ts`).
      // Grade acima do chão e das salas, abaixo de paredes e portas.
      const containerDaFaixa = new Map<string, Container>(Object.entries({
        mapBackground,
        raster,
        floor: floorContainer,
        mapLines,
        regions,
        // PERIGO QUE SE ALASTRA: sobre o chão da sala, sob a névoa (a sala tomada só chega à vista).
        perigos,
        gridMask,
        grid,
        // Mesma ordem do editor (pedido de 08/10/2026): fundo da sala (`regions`,
        // lá embaixo) < desenhos do botão Desenho < borda da sala < Caminho <
        // paredes. O Texto (`textLabels`) segue lá em cima.
        drawings,
        // RELEVO acima do chão e da pintura do botão Desenho, abaixo da borda da
        // sala e de tudo o que se lê (paredes, nomes, pinos, fichas) — como no editor.
        // TEXTURAS acima do chão e da pintura do botão Desenho, abaixo do relevo
        // (a luz cai por cima delas) — como no editor.
        texturasMask,
        texturasContainer,
        terrenoMask,
        terrenoContainer,
        chaoMolhadoMask,
        chaoMolhadoContainer: ambiente.chao,
        aguaParadaMask,
        aguaParadaContainer,
        aguaVivaMask,
        aguaContainer,
        relevoMask,
        relevoContainer,
        barrancoMask,
        barrancoContainer,
        regionStrokes,
        paths,
        // CARIMBOS acima da borda das regiões e dos caminhos, abaixo de móveis,
        // paredes, nomes e fichas — como no editor.
        carimbosMask,
        carimbosContainer,
        // Móveis sobre o chão e ABAIXO de escada, parede e porta — ao contrário
        // do editor, que põe a imagem do objeto por cima. Lá a imagem tem fundo
        // transparente; aqui a silhueta é o retângulo inteiro e, por cima, apagaria
        // o traço do cômodo onde o móvel encosta (cama, armário, estante).
        // As máscaras do retângulo do mapa (o objeto que passa da borda), logo abaixo: nunca desenham nada.
        mascarasDosMoveis: recorteDosMoveis.camada,
        props,
        // A chama das fogueiras logo acima da silhueta delas, ainda sob parede e névoa.
        chamasCamada,
        propImages,
        // A ÁGUA POR CIMA DAS PONTES (08/12/2026, `pixi/aguaDoMapa.ts`): na Alta a laje e os degraus somem debaixo d'água.
        aguaSobreAsPontes: agua.camadaSobreAsPontes,
        stairs,
        walls,
        doorHints,
        doors,
        // OBJETO PRESO NA PAREDE (decisão 20, N4): por cima da parede com textura
        // (12 a 32 px, opaca), que antes cobria a tocha, e ainda SOB a névoa.
        objetosNaParede,
        // L7 (MUR): a Muralha da batalha, parede de pedra enquanto a técnica dura: sob a névoa como as paredes do mapa.
        muralhasDaBatalha,
        // NUVENS sobre a planta e SOB a névoa e os nomes: só passam pelo que o
        // jogador conhece, e o nome do lugar segue legível por cima delas.
        nuvens: nuvens.camada,
        roomNames,
        textLabels,
        propLabels,
        // Luz acima da planta e ABAIXO da névoa: o que o jogador não vê segue
        // escuro mesmo com uma tocha acesa do outro lado.
        lights,
        // Perigo acima da planta e da luz, ABAIXO da névoa, e ainda recortado
        // pela visão (`redrawHazards`): o jogador só vê o fogo onde enxerga.
        hazardsMask,
        hazards,
        // Gatilho revelado: marca da planta, também ABAIXO da névoa.
        triggers,
        // PENUMBRA (sombras): o escuro macio e a tinta fria do lembrado, só escurecendo, sob o nunca visto e a zona oculta.
        penumbra: penumbraCamada,
        fogUnknown,
        knownMask,
        fogDim,
        visionMask,
        concealed,
        // CONSTRUÇÕES acima da névoa, como o telhado (decisão do mestre de 12/11/2026).
        construcoes: construcoesAcima,
        // Luz vista de longe ACIMA da névoa: é o ponto aceso no escuro. O
        // recorte do mestre só manda o ponto (raio 0), nunca o que ele ilumina.
        farLights,
        // Telhado acima da névoa e abaixo dos tokens: o token do jogador está
        // do lado de fora (senão o teto teria aberto) e nunca fica sob o prédio.
        roofCut,
        roofs,
        // O telhado espiado pela porta, no mesmo andar do telhado, com o buraco da visão.
        peekedRoofs,
        peekMask,
        // PORTA POR CIMA DO TELHADO: a porta de fora que o jogador vê ou já viu,
        // acima do telhado (senão ele não acha por onde entrar) e abaixo de nomes, pinos e fichas.
        portasNoTelhado,
        // FOGO por cima do telhado (a casa queimando vista de fora): só o que o recorte mandou (`fogFilter.ts`).
        fogos: fogos.camada,
        gradeDaBatalha: gradeDaBatalha.camada,
        // NOMES DOS LUGARES acima da névoa (só o lugar já conhecido tem pílula,
        // `lugaresConhecidos`) e abaixo de bilhete, pino e ficha, que seguem legíveis por cima.
        nomesDosLugares: nomesDosLugares.camada,
        // Bilhete e giz acima da névoa, como o pino: só chega o que o jogador
        // já viu (lib/fogFilter.ts), e no escuro lembrado ele continua legível.
        marks,
        pins,
        // Lembrança abaixo das fichas: a ficha que volta cobre o próprio contorno.
        lastSeen,
        tokens,
        // FECHADURAS G3b: o selo da porta trancada por cima das fichas e da névoa (o clique passa por ele).
        selosDasPortas,
        // JUDGE (F3, Q7): por cima das fichas e da névoa, sempre visível; o clique passa por ele (`eventMode = 'none'`).
        judge: judgeDoMapa.camada,
      }))
      const baseDaFaixa = (faixa: string): Container => {
        const container = containerDaFaixa.get(faixa)
        if (container === undefined) throw new Error(`PlayerView: a faixa ${faixa} de FAIXAS_JOGADOR não tem container`)
        return container
      }
      if (containerDaFaixa.size !== FAIXAS_JOGADOR.length) {
        throw new Error(`PlayerView: ${containerDaFaixa.size} containers para ${FAIXAS_JOGADOR.length} faixas (faixa nova entra em FAIXAS_JOGADOR)`)
      }
      world.addChild(...FAIXAS_JOGADOR.map((f) => baseDaFaixa(f.id)))
      // QUADRO PELA METADE (0.6.32, `pixi/consertoDoQuadro.ts`): a camada cujo desenho lança sai do
      // quadro (as outras seguem desenhadas) até a próxima mudança (`quadro.liberar`, no `redraw`).
      const faixaDoNo = new Map<Container, string>([...containerDaFaixa].map(([faixa, no]) => [no, faixa]))
      const quarentena = criarQuarentena()
      let bissecoesAteAMudanca = 0
      // O Pixi só zera a pilha do stencil ao fechar cada máscara: o quadro que parou dentro de uma deixaria a
      // referência errada para sempre (as camadas com máscara do conhecido sumiriam). Fora de quadro ela é sempre 0.
      const zerarMascaras = (): void => {
        const pipe = (app.renderer.renderPipes as { stencilMask?: { _maskStackHash?: Record<number, number> | null } } | undefined)?.stencilMask
        if (pipe?._maskStackHash) pipe._maskStackHash = {}
      }
      const camadasDoQuadro = (): CamadaDoQuadro[] =>
        [...world.children, ...app.stage.children.filter((c) => c !== world)].map((no) => ({ nome: faixaDoNo.get(no) ?? (no.label || 'sem nome'), no }))
      consertarQuadro = (erro) => {
        zerarMascaras()
        const camadas = camadasDoQuadro()
        const mortas = esconderTexturasMortas(camadas)
        if (mortas.length > 0) {
          quarentena.guardar(mortas.map((m) => m.no))
          for (const m of mortas) avisarCamadaQueFalhou(`${m.camada}|textura morta`, `[jogador] a camada "${m.camada}" desenhava uma textura já destruída: saiu do quadro até a próxima mudança`, m.no, erro)
          desenho.pedir()
          return
        }
        if (bissecoesAteAMudanca > 0) return
        bissecoesAteAMudanca += 1
        const culpadas = acharCamadasQueFalham(camadas, () => {
          try {
            app.render()
            return true
          } catch {
            zerarMascaras()
            return false
          }
        })
        quarentena.guardar(culpadas.map((c) => c.no))
        if (culpadas.length === 0) avisarCamadaQueFalhou(`quadro|${mensagemDoErro(erro)}`, '[jogador] o quadro falhou no meio e nenhuma camada sozinha explica', erro)
        for (const c of culpadas) avisarCamadaQueFalhou(`${c.nome}|${mensagemDoErro(erro)}`, `[jogador] a camada "${c.nome}" falhou no desenho: saiu do quadro até a próxima mudança`, erro)
        desenho.pedir()
      }
      const quadro = {
        liberar(): void {
          bissecoesAteAMudanca = 0
          if (quarentena.liberar() > 0) desenho.pedir()
        },
      }
      // Quem guarda um renderer por nó criado (chamas, imagem e rótulo dos móveis) solta o dele aqui.
      const aoDescartarNo: ((no: Container) => void)[] = []
      const pilha = criarPilhaDoJogador<Container>({
        pai: world,
        base: baseDaFaixa,
        criar: (plano) => {
          const no = baseDaFaixa(plano.faixa) instanceof Graphics ? new Graphics() : new Container()
          no.label = plano.chave
          // As fichas recebem o toque pelo Pixi (`startTokenDrag`): o nó delas herda o modo do de hoje.
          no.eventMode = plano.faixa === 'tokens' ? baseDaFaixa(plano.faixa).eventMode : 'none'
          return no
        },
        descartar: (no, plano) => {
          for (const soltar of aoDescartarNo) soltar(no)
          // Fichas: as vistas são por id (nunca destruídas na sessão) e só mudam de nó; o nó que sai devolve as dele ao de hoje.
          if (plano.faixa === 'tokens' && no.children.length > 0) baseDaFaixa(plano.faixa).addChild(...no.children)
          no.destroy({ children: true })
        },
        // As NUVENS animam o próprio `alpha` ao aparecer: a opacidade de Terreno
        // vai para o renderer delas, que anima por cima (`drawNuvens.ts`).
        lerAlfa: (no) => lerOpacidadeDasNuvens(no) ?? no.alpha,
        definirAlfa: (no, alfa) => {
          if (!definirOpacidadeDasNuvens(no, alfa)) no.alpha = alfa
        },
      })
      const chamasPorNo = criarPorNo<Container, ChamasDasFogueiras>(
        chamasCamada,
        createChamasDasFogueiras({
          movimento: { ticker: desenho.relogio, reducedMotion: prefersReducedMotion },
          aoMudar: (estado) => {
            el.dataset.chamas = String(estado.chamas)
            el.dataset.chamasAnimando = String(estado.animando)
            el.dataset.mexem = String(estado.mexem)
          },
        }),
        // A chama de um nó criado (camada com opacidade própria) anda no mesmo relógio; o painel de teste lê só a de hoje.
        () => createChamasDasFogueiras({ movimento: { ticker: desenho.relogio, reducedMotion: prefersReducedMotion } }),
        (chamas) => chamas.destruir(),
      )
      const looksPorNo = criarPorNo<Container, PropLooksRenderer>(
        propImages,
        createPropLooksRenderer(undefined, estrelas),
        () => createPropLooksRenderer(undefined, estrelas),
        (looks) => looks.destruir(),
      )
      aoDescartarNo.push((no) => chamasPorNo.soltar(no), (no) => looksPorNo.soltar(no), (no) => caminhos.soltar(no), (no) => recorteDosMoveis.soltar(no))
      // CAMADAS (fatia 4b): luzes, pinos e portas de camada escolhida desenham no nó dela, com renderer próprio.
      const movimentoDasPortas = { ticker: desenho.relogio, reducedMotion: prefersReducedMotion }
      const luzesPorNo = criarPorNo<Container, ReturnType<typeof createLightsRenderer>>(lights, createLightsRenderer(), createLightsRenderer, (r) => r.destroy())
      const pinosPorNo = criarPorNo<Container, ReturnType<typeof createPinsRenderer>>(pins, createPinsRenderer(), () => createPinsRenderer(), () => {})
      // Só a porta de verdade toca o som; a cópia por cima do telhado anima junto e ficaria em dobro.
      const portasPorNo = criarPorNo<Container, AnimadorDePortas>(
        doors,
        createAnimadorDePortas({ ...movimentoDasPortas, som: tocarSomDePorta }, { comParedeDesenhada: true }),
        () => createAnimadorDePortas({ ...movimentoDasPortas, som: tocarSomDePorta }, { comParedeDesenhada: true }),
        (a) => a.cancelar(),
      )
      const portasNoTelhadoPorNo = criarPorNo<Container, AnimadorDePortas>(portasNoTelhado, createAnimadorDePortas(movimentoDasPortas), () => createAnimadorDePortas(movimentoDasPortas), (a) => a.cancelar())
      aoDescartarNo.push(
        (no) => luzesPorNo.soltar(no),
        (no) => pinosPorNo.soltar(no),
        (no) => portasPorNo.soltar(no),
        (no) => portasNoTelhadoPorNo.soltar(no),
      )
      const paredesPorNo = criarPorNo<Container, PintorDeParedes>(walls, criarPintorDeParedes(), criarPintorDeParedes, (pintor) => pintor.destroy())
      aoDescartarNo.push((no) => paredesPorNo.soltar(no))
      const signalsLayer = new Container()
      signalsLayer.eventMode = 'none'
      // Bandeirinhas "vamos para cá" dentro da camada dos sinais, nascida antes das ondas: ficam por baixo delas.
      const destinationsLayer = new Container()
      signalsLayer.addChild(destinationsLayer)
      // Laser do mestre acima dos sinais: é a mão de quem conduz a mesa.
      const laserLayer = new Container()
      laserLayer.eventMode = 'none'
      // Régua do jogador acima do mapa (e da névoa: medir até onde ainda não se vê é legítimo) e abaixo dos sinais.
      const measureLayer = new Graphics()
      measureLayer.eventMode = 'none'
      // MODO BATALHA (B6): os números dos blocos da régua, logo acima dela.
      const numerosLayer = new Container()
      numerosLayer.eventMode = 'none'
      // Pulso da própria ficha logo acima do mapa: some sob a régua e os sinais, que são ação em curso.
      const pulseLayer = new Graphics()
      pulseLayer.eventMode = 'none'
      // Trecho que mudou desde a última visita: logo acima do mapa, abaixo do pulso da própria ficha.
      const revisitLayer = new Graphics()
      revisitLayer.eventMode = 'none'
      // Arrasto da própria ficha: mesma altura da régua. O contorno do alcance
      // é só geometria da regra (quadrados a partir da ficha), não revela nada da névoa.
      const tokenDragLayer = new Graphics()
      tokenDragLayer.eventMode = 'none'
      // Anotações pessoais logo acima do mapa (e da névoa: a nota é de quem a pôs) e abaixo de régua e sinais.
      const personalNotesLayer = new Container()
      personalNotesLayer.eventMode = 'none'
      // Caminho de um colega sob a própria régua: medir por cima dele não esconde a medida.
      const routeLayer = new Graphics()
      routeLayer.eventMode = 'none'
      // MODO BATALHA (B6): o caminho andado é rastro do que já foi: fica sob o caminho mostrado e a régua.
      const caminhosLayer = new Graphics()
      caminhosLayer.eventMode = 'none'
      const numerosDoCaminhoLayer = new Container()
      numerosDoCaminhoLayer.eventMode = 'none'
      app.stage.addChild(
        world,
        revisitLayer,
        personalNotesLayer,
        pulseLayer,
        caminhosLayer,
        numerosDoCaminhoLayer,
        routeLayer,
        measureLayer,
        numerosLayer,
        tokenDragLayer,
        signalsLayer,
        laserLayer,
      )
      // PARTÍCULAS DA CENA: logo acima do mundo e abaixo das camadas de tela (régua, sinais, notas).
      app.stage.addChildAt(particulas.camada, app.stage.getChildIndex(world) + 1)
      // MAPA DE LUZ (Luz L4b): por cima de tudo do mundo (as fichas escurecem à
      // noite, D2), com o contorno da própria ficha logo acima. Régua, sinais e
      // notas moram fora do mundo e não escurecem. Só entra no mundo com tinta
      // (`tickMapaDeLuz`): de dia o mundo tem os mesmos filhos de antes da Luz.
      // PENUMBRA POR DENTRO (sombras da caça de 12/11/2026): fora do modo leve e
      // só se os shaders compilam (WebGL2); senão, a névoa de antes. Criada aqui,
      // na montagem: o primeiro desenho dos campos sai no primeiro `redraw`.
      const comPenumbra = !modoLeve && penumbraCompila(app.renderer)
      const penumbra = comPenumbra
        ? criarMapaDePenumbra({
            renderizador: app.renderer,
            camada: penumbraCamada,
            visao: visionMask.context,
            conhecido: knownMask.context,
            vista: () => ({ x: world.position.x, y: world.position.y, escala: world.scale.x, largura: app.screen.width, altura: app.screen.height, resolucao: app.renderer.resolution }),
            menosMovimento: prefersReducedMotion,
          })
        : null
      // A luz macia (peça E) usa o borrão da penumbra; sem ela, a beira seca de antes.
      const mapaDeLuz = criarMapaDeLuz(app.renderer, { borrao: comPenumbra ? criarBorrao(app.renderer) : null })
      app.stage.eventMode = 'static'
      app.stage.hitArea = app.screen
      // ESTÁTUAS NO MAPA: no relógio só durante o deslize; ao chegar, a estátua volta ao desenho de todos.
      const estatuasDeslizando = criarEstatuasDeslizando({
        ticker: app.ticker,
        criarLooks: () => createPropLooksRenderer(undefined, estrelas),
        aoChegar: () => redrawPropsLayer(scene),
      })
      // O gráfico do movimento (e2e): onde cada estátua que desliza está desenhada agora, em px de mundo.
      if (!ehVistaDeBaixo) registrarNaSonda('estatuasDeslizandoJogador', () => estatuasDeslizando.desenhadas())

      const scene: Scene = {
        app,
        desenho,
        quadro,
        world,
        mapBackground,
        grid,
        gridMask,
        lastGridKey: null,
        gridMaskWalls: emptyContentKey(),
        gridMaskRegions: emptyContentKey(),
        gridMaskFrame: null,
        raster,
        floor,
        mapLines,
        lastFloorKey: null,
        floorRenderer: createFloorRenderer(),
        pisoDoChao,
        pisoDaCena,
        regionLayers: { fills: regions, strokes: regionStrokes },
        regionsRenderer: createRegionsRenderer({ piso: () => pisoDaCena.contexto }),
        perigos,
        perigosKey: emptyContentKey(),
        drawings,
        paths,
        caminhos,
        stairs,
        drawingsKey: emptyContentKey(),
        lastStairsKey: null,
        props,
        lastPropsKey: null,
        propsCount: 0,
        chamas: chamasPorNo.de(chamasCamada),
        chamasPorNo,
        chamasCamada,
        propImages,
        propLabels,
        propLooksRenderer: looksPorNo.de(propImages),
        looksPorNo,
        estatuasDeslizando,
        naParede: {
          silhuetas: silhuetasNaParede,
          chamasNo: chamasNaParede,
          chamas: createChamasDasFogueiras({ movimento: { ticker: desenho.relogio, reducedMotion: prefersReducedMotion } }),
          imagens: imagensNaParede,
          rotulos: rotulosNaParede,
          looks: createPropLooksRenderer(undefined, estrelas),
          presos: null,
        },
        recorteDosMoveis,
        construcoes: {
          silhuetas: silhuetasDasConstrucoes,
          imagens: imagensDasConstrucoes,
          rotulos: rotulosDasConstrucoes,
          looks: createPropLooksRenderer(undefined, estrelas),
          atras: { silhuetas: silhuetasAtras, imagens: imagensAtras, rotulos: rotulosAtras, looks: createPropLooksRenderer(undefined, estrelas) },
        },
        pilha,
        paresDoMapa: criarParesDoJogador(),
        entradaDaPilha: null,
        propLooksCount: { images: 0, labels: 0 },
        walls,
        doors,
        animadorDePortas: portasPorNo.de(doors),
        portasPorNo,
        paredesPorNo,
        visaoDasPortas: [],
        doorHints,
        lastDoorHintsKey: null,
        doorHintsCount: 0,
        lastWallsKey: null,
        wallsCount: 0,
        culler: createPlayerCuller(),
        wallsDrawn: 0,
        floorDrawn: 0,
        roomNames,
        roomNamesRenderer: createRoomNamesRenderer(),
        textLabels,
        textLabelsRenderer: createTextLabelsRenderer(),
        lights,
        lightsRenderer: luzesPorNo.de(lights),
        luzesPorNo,
        relevo,
        barranco,
        abismo,
        cachoeira,
        barrancoContainer,
        texturas,
        terreno,
        agua,
        gradeDaBatalha,
        muralhasDaBatalha,
        ultimasMuralhas: null,
        judge: judgeDoMapa,
        anelDaVez: novoAnelDaVez(),
        campo: criarCampoNoJogador(),
        fios: fiosDaBatalha,
        alcance: alcanceDaBatalha,
        alcanceDoGolpe,
        calcularAlcance: criarCalculoDoAlcance(),
        chaoDaBatalha: null,
        vezDoAnel: null,
        vezAnterior: undefined,
        raioDoAnel: -1,
        pulsoDaVez: null,
        proximaBatida: 0,
        carimbos,
        nomesDosLugares,
        fogos,
        estrelas,
        nuvens,
        neblina,
        ambiente,
        particulas,
        lugaresKey: emptyContentKey(),
        lugares: [],
        revisaoDasLuzes: criarRevisao(),
        lightsRev: 0,
        lightsSemHalo: false,
        mapaDeLuz,
        revisaoDoMapaDeLuz: criarRevisao(),
        revisaoDosObstaculos: criarRevisao(),
        obstaculosDasLuzes: null,
        fogUnknown,
        knownMask,
        fogDim,
        visionMask,
        lastExplored: undefined,
        lastVision: null,
        lastFogCorpos: null,
        corposDaNevoa: null,
        penumbra,
        revisaoDaNevoa: 0,
        paredesDaPenumbra: null,
        olharesDaPenumbra: null,
        ondas: camadaDasOndas,
        exploredCells: 0,
        pins,
        pinsRenderer: pinosPorNo.de(pins),
        pinosPorNo,
        pinsKey: emptyContentKey(),
        selosDosObjetos: pintorDosSelos,
        selosDosObjetosCount: 0,
        hazards,
        hazardsMask,
        lastHazards: null,
        lastHazardsVision: null,
        hazardsCount: 0,
        triggers,
        lastTriggers: null,
        triggersCount: 0,
        marks,
        marksKey: emptyContentKey(),
        papeis,
        papeisKey: emptyContentKey(),
        pinsSizeScale: 1,
        pinsSizeFloor: 0,
        concealed,
        lastConcealed: null,
        concealedCount: 0,
        farLights,
        lastFarLightsKey: null,
        roofs,
        peekedRoofs,
        telhados: createTelhadosRenderer({
          movimento: { ticker: desenho.relogio, reducedMotion: prefersReducedMotion, escalaDaTela: () => sceneRef.current?.camera.scale ?? 1 },
        }),
        peekMask,
        lastRoofsKey: null,
        roofsCount: 0,
        roofCut,
        lastRoofCut: null,
        peekedRoofsCount: 0,
        portasNoTelhado,
        animadorDasPortasNoTelhado: portasNoTelhadoPorNo.de(portasNoTelhado),
        portasNoTelhadoPorNo,
        lastPortasNoTelhadoKey: null,
        tetosDasPortas: new Map(),
        portasNoTelhadoNoFade: false,
        selosDasPortas,
        lastSelosDasPortasKey: null,
        lastSeen,
        lastSeenMemory: EMPTY_LAST_SEEN,
        ghostViews: new Map(),
        lastSeenCount: 0,
        tokens,
        tokenViews: new Map(),
        tokenGlides: createTokenGlides(),
        tokenTurns: createTokenTurns(),
        marcadores: new Set(),
        // A aura bate no relógio cru e só pinta a ficha à vista: fora da tela não muda nada (desenho sob pedido).
        auras: criarAurasNoMapa(() => scene.camera.scale, { quadros: app.ticker, reducedMotion: prefersReducedMotion, tela: () => app.screen }),
        camera: { x: 0, y: 0, scale: 1 },
        espelho:
          latestRef.current.espelhoDaCamera === undefined
            ? null
            : { modo: latestRef.current.vistaDeBaixo === undefined ? 'publica' : 'segue', espelho: latestRef.current.espelhoDaCamera },
        zoomScale: 1,
        onZoom: () => {},
        fittedMapId: null,
        screenSize: { width: app.screen.width, height: app.screen.height },
        arrivalKey: null,
        drag: null,
        touch: NO_TOUCH,
        zoomAnimation: null,
        cameraGlide: null,
        signalsLayer,
        signalsRenderer: createSignalsRenderer(),
        destinationsLayer,
        destinationsRenderer: createDestinationsRenderer(),
        measureLayer,
        measure: withMeasureArmed(MEASURE_OFF, latestRef.current.measureArmed),
        lastMeasureKey: null,
        // '' não é chave de medida nenhuma: o primeiro quadro avisa "sem medida",
        // e a tela de cima esquece a de uma cena (ou montagem) anterior.
        lastSettledKey: '',
        numerosDaMedida: criarNumerosDasCasas(numerosLayer),
        lastMedidaKey: '',
        caminhosLayer,
        numerosDoCaminho: criarNumerosDasCasas(numerosDoCaminhoLayer),
        lastCaminhos: null,
        routeLayer,
        lastRouteKey: null,
        ownLaser: NO_OWN_LASER,
        tokenDragLayer,
        lastTokenDragKey: null,
        // Texto rasterizado a 1x e esticado pelo zoom sai mole: resolução em degraus.
        textResolution: createDebouncedTask(() => {
          if (destroyed) return
          el.dataset.textResolution = String(syncWorldTextResolution(world, scene.camera.scale, app.renderer.resolution))
        }),
        pulseLayer,
        pulse: null,
        revisitLayer,
        revisit: null,
      }
      scene.onZoom = () => {
        redrawZoomLayers(scene)
        reportZoomLimits(scene.camera.scale)
      }
      sceneRef.current = scene
      // CEGUEIRA: as ondas que já chegaram antes do Pixi ficar pronto.
      camadaDasOndas.mostrar(latestRef.current.ondas, latestRef.current.map.grid)
      // L7 (MUR): a Muralha que já estava de pé quando o Pixi ficou pronto.
      redrawMuralhas(scene)
      // Fase E do alcance: a mira abriu, virou ou o mouse mudou de casa: só o chão da batalha redesenha.
      pararDeOuvirAMira = useMiraNoMapa.subscribe((estado, antes) => {
        if (estado.local !== antes.local || estado.remotas !== antes.remotas || estado.foco !== antes.foco) desenharChaoDaBatalha(scene)
      })
      // TERRENO ALTO: a vista do piso de baixo segue cada câmera que a tela de cima publica.
      if (scene.espelho?.modo === 'segue') {
        pararDeSeguir = scene.espelho.espelho.ouvir(() => {
          if (!destroyed) applyCamera(scene)
        })
        applyCamera(scene)
      }
      // TELHADO MOLHADO: os telhados que o jogador vê molham e juntam neve junto com o chão.
      scene.ambiente.ligarTelhados(scene.telhados)
      ajustarGradeDaBatalhaAVista(scene)

      // Degrau dos botões + e −. Primeiro ticker de propósito: sinais, laser e
      // régua do mesmo quadro já se desenham com a câmera nova.
      const tickZoom = () => {
        const animation = scene.zoomAnimation
        if (animation === null) return
        const frame = zoomAnimationFrame(animation, performance.now())
        scene.camera = frame.camera
        if (frame.done) scene.zoomAnimation = null
        applyCamera(scene)
      }
      app.ticker.add(tickZoom)

      // Recentrar na ficha solta perto da borda. Logo depois do degrau, pelo mesmo motivo.
      const tickCameraGlide = () => {
        const glide = scene.cameraGlide
        if (glide === null) return
        const frame = cameraGlideFrame(glide, performance.now())
        scene.camera = frame.camera
        if (frame.done) scene.cameraGlide = null
        applyCamera(scene)
      }
      app.ticker.add(tickCameraGlide)

      // Roda e pinça (`applyCamera(scene, 'noQuadro')`): o que tem tamanho em px
      // de tela se refaz aqui, uma vez por quadro, antes do render (o Pixi o põe
      // no ticker com prioridade baixa). Depois do degrau e do deslize, que já
      // refazem no próprio passo: com eles, não sobra nada para cá.
      const tickZoomLayers = () => syncZoomLayers(scene)
      app.ticker.add(tickZoomLayers)

      // BATALHA F1: o anel da vez. Sem vez, sai na primeira linha; com vez parada, só confere o relógio da batida.
      const tickAnelDaVez = () => {
        const agora = performance.now()
        passoDoAnelDaVez(scene, agora)
        scene.campo.passo(agora, prefersReducedMotion())
      }
      app.ticker.add(tickAnelDaVez)
      // D4 e D7 da batalha: o recuo e o tombo da ficha atingida; a ficha da vez fora da tela ou na borda vem para a vista.
      const soltarImpactoDasFichas = registrarFichasDoImpacto((tokenId) => scene.tokenViews.get(tokenId)?.wrapper ?? null, desenho.relogio)
      const soltarCameraDaBatalha = registrarCameraDaBatalha({
        pontoDaFicha: (tokenId) => {
          const ficha = scene.tokenViews.get(tokenId)?.wrapper ?? null
          return ficha === null || ficha.destroyed ? null : ficha.getGlobalPosition()
        },
        camera: () => scene.camera,
        tela: () => ({ width: app.screen.width, height: app.screen.height }),
        // T4: à vista = sem a interface do jogador por cima da ficha.
        elemento: () => app.canvas,
        irPara: (alvo) => {
          if (prefersReducedMotion()) {
            setCameraFromApp(scene, alvo)
            return
          }
          scene.zoomAnimation = null
          scene.cameraGlide = startCameraGlide(scene.camera, alvo, performance.now())
        },
        // Parada (sem deslize) é o caso comum: a câmera da mira compara com a câmera de agora.
        destino: () => (scene.cameraGlide === null ? null : scene.cameraGlide.to),
      })

      // PORTA POR CIMA DO TELHADO: enquanto um telhado desbota, as portas dele
      // são refeitas a cada quadro, e mais um quadro depois do fim — o telhado
      // que acabou de sumir solta a porta. Parado, não faz nada.
      const tickPortasNoTelhado = () => {
        const noFade = scene.telhados.animando() > 0
        if (noFade || scene.portasNoTelhadoNoFade) redrawPortasNoTelhado(scene)
        scene.portasNoTelhadoNoFade = noFade
      }
      app.ticker.add(tickPortasNoTelhado)

      // Ficha arrastada na faixa da borda: o mapa rola a cada quadro, com o dedo parado ou não,
      // e a ficha continua sob o dedo. Só a câmera desta tela — nada vai pela rede até soltar.
      const tickEdgeScroll = () => {
        const drag = scene.drag
        if (drag?.kind !== 'token' || !drag.edgeArmed) return
        // Pinça em curso manda na câmera (o dedo da ficha nem é dela, mas não disputa).
        if (scene.touch.pinch !== null) return
        const now = performance.now()
        const elapsed = drag.edgeAt === null ? 0 : now - drag.edgeAt
        drag.edgeAt = now
        const current = latestRef.current.map
        const mapBounds = { minX: 0, minY: 0, maxX: current.width * current.grid, maxY: current.height * current.grid }
        const viewport = { width: app.screen.width, height: app.screen.height }
        // A borda é a da área que o painel deixa livre, a mesma do recentrar ao soltar.
        const next = edgeScrollCamera(scene.camera, { x: drag.screenX, y: drag.screenY }, viewport, mapBounds, elapsed, readObstacles())
        if (next === null) return
        // A borda assume a câmera: o degrau do + para onde está.
        scene.zoomAnimation = null
        scene.camera = next
        applyCamera(scene)
        // Passo máximo vale também com a borda rolando: a ficha para no alcance.
        preverArrasto(drag, {
          x: (drag.screenX - next.x) / next.scale + drag.offsetX,
          y: (drag.screenY - next.y) / next.scale + drag.offsetY,
        })
        scene.tokenViews.get(drag.tokenId)?.wrapper.position.set(drag.x, drag.y)
        syncTokenDrag(scene)
      }
      app.ticker.add(tickEdgeScroll)

      let signalsDrawn = 0
      const tickSignals = () => {
        const current = latestRef.current.signals
        // Sem sinal agora nem no quadro anterior: nada a limpar, poupa o quadro.
        if (current.length === 0 && signalsDrawn === 0) return
        const viewport = { width: app.screen.width, height: app.screen.height }
        const drawn = scene.signalsRenderer.draw(signalsLayer, current, scene.camera, viewport, Date.now())
        // Para o e2e: quantos sinais o renderer desenhou de fato (o estado sozinho não prova o desenho).
        if (drawn !== signalsDrawn) el.dataset.signalsDrawn = String(drawn)
        signalsDrawn = drawn
      }
      app.ticker.add(tickSignals)

      // Marcas "vamos para cá": sem animação, mas presas à tela (tamanho fixo,
      // seta na borda), então acompanham a câmera quadro a quadro.
      let destinationsDrawn = 0
      const tickDestinations = () => {
        const current = latestRef.current.destinations
        if (current.length === 0 && destinationsDrawn === 0) return
        const viewport = { width: app.screen.width, height: app.screen.height }
        const drawn = scene.destinationsRenderer.draw(scene.destinationsLayer, current, scene.camera, viewport)
        // Para o e2e: quantas bandeirinhas o renderer desenhou de fato.
        if (drawn !== destinationsDrawn) el.dataset.destinationsDrawn = String(drawn)
        destinationsDrawn = drawn
      }
      app.ticker.add(tickDestinations)

      // CLICAR PARA ANDAR: a marca no destino da caminhada, de tamanho fixo na
      // tela. Desenhada uma vez; por quadro só muda onde fica (a câmera anda).
      const marcaDaCaminhada = desenharMarcaDaCaminhada()
      signalsLayer.addChild(marcaDaCaminhada)
      let destinoMarcado = ''
      el.dataset.destinoDaCaminhada = destinoMarcado
      const tickMarcaDaCaminhada = () => {
        const destino = latestRef.current.destinoDaCaminhada
        const chave = destino === null || destino === undefined ? '' : `${destino.x},${destino.y}`
        // Para o e2e: o destino marcado (canvas WebGL não é legível pelo DOM).
        if (chave !== destinoMarcado) {
          el.dataset.destinoDaCaminhada = chave
          destinoMarcado = chave
        }
        marcaDaCaminhada.visible = destino !== null && destino !== undefined
        if (destino === null || destino === undefined) return
        const naTela = scene.world.toGlobal(destino)
        marcaDaCaminhada.position.set(naTela.x, naTela.y)
      }
      app.ticker.add(tickMarcaDaCaminhada)

      // Anotações pessoais: paradas, mas presas à tela como as bandeirinhas, então acompanham a câmera.
      const personalNotesRenderer = createPersonalNotesRenderer()
      let personalNotesDrawn = 0
      const tickPersonalNotes = () => {
        const current = latestRef.current.personalNotes
        if (current.length === 0 && personalNotesDrawn === 0) return
        const viewport = { width: app.screen.width, height: app.screen.height }
        const drawn = personalNotesRenderer.draw(personalNotesLayer, current, scene.camera, viewport)
        // Para o e2e: quantas notas estão à vista de fato.
        if (drawn !== personalNotesDrawn) el.dataset.personalNotesDrawn = String(drawn)
        personalNotesDrawn = drawn
      }
      app.ticker.add(tickPersonalNotes)

      const laserRenderer = createLaserRenderer()
      let laserDrawn = 0
      el.dataset.laserDrawn = '0'
      const tickLaser = () => {
        const current = latestRef.current.laser
        if (current === undefined && laserDrawn === 0) return
        const drawn = laserRenderer.draw(laserLayer, current, scene.camera, Date.now())
        // Para o e2e: quantos pontos do rastro estão na tela agora (0 = sumiu).
        if (drawn !== laserDrawn) el.dataset.laserDrawn = String(drawn)
        laserDrawn = drawn
      }
      app.ticker.add(tickLaser)

      // Laser dos JOGADORES: o dos outros da cena (um rastro por jogador) e o próprio, desenhado na hora.
      const playerLaserPool = createLaserPool()
      const ownLaserRenderer = createLaserRenderer({ color: latestRef.current.ownLaserColor, label: OWN_LASER_LABEL })
      let playerLasersDrawn = 0
      el.dataset.playerLasersDrawn = '0'
      const tickPlayerLasers = () => {
        const others = latestRef.current.playerLasers
        const own = scene.ownLaser
        if (others.length === 0 && own.points.length === 0 && playerLasersDrawn === 0) return
        const now = Date.now()
        ownLaserRenderer.restyle({ color: latestRef.current.ownLaserColor, label: OWN_LASER_LABEL })
        const drawn = playerLaserPool.draw(laserLayer, others, scene.camera, now) + ownLaserRenderer.draw(laserLayer, own, scene.camera, now)
        if (drawn !== playerLasersDrawn) el.dataset.playerLasersDrawn = String(drawn)
        playerLasersDrawn = drawn
        // Próprio rastro todo apagado e sem gesto: esvazia para o ticker voltar a pular o quadro.
        if (!own.on && own.points.length > 0 && pruneLaserTrail(own.points, now).length === 0) scene.ownLaser = NO_OWN_LASER
      }
      app.ticker.add(tickPlayerLasers)

      /** Ponto do próprio laser: entra no rastro local e sai pelo socket. */
      const pointOwnLaser = (screenX: number, screenY: number) => {
        const point = scene.world.toLocal({ x: screenX, y: screenY })
        const now = Date.now()
        scene.ownLaser = { points: appendLaserPoints(pruneLaserTrail(scene.ownLaser.points, now), [{ x: point.x, y: point.y }], now), on: true }
        latestRef.current.onLaserMove?.(point.x, point.y)
      }

      // Zoom e arrasto de câmera mudam a posição de tela da régua sem mudar a medida.
      const tickMeasure = () => {
        syncMeasure(scene)
        syncTokenDrag(scene)
      }
      app.ticker.add(tickMeasure)
      // Idem para o caminho de um colega e o caminho andado em batalha.
      const tickSharedRoute = () => {
        syncSharedRoute(scene)
        syncCaminhosAndados(scene)
      }
      app.ticker.add(tickSharedRoute)

      // Leva cada ficha em deslize um passo adiante; parada, não custa nada.
      // Mexe só na posição de quem anda: o resto da cena não é refeito.
      const tickTokenGlides = () => {
        if (scene.tokenGlides.size === 0) return
        for (const { id, x, y } of stepGlides(scene.tokenGlides, performance.now())) {
          scene.tokenViews.get(id)?.wrapper.position.set(x, y)
        }
      }
      app.ticker.add(tickTokenGlides)

      // Gira o bico de cada ficha que o mestre virou; parado, não custa nada.
      // Mexe só no ângulo do bico: a ficha, o aro e o nome não são refeitos.
      const tickTokenTurns = () => {
        if (scene.tokenTurns.size === 0) return
        for (const { id, angle } of stepTurns(scene.tokenTurns, performance.now())) {
          const view = scene.tokenViews.get(id)
          if (view) view.facingNib.rotation = angle
        }
      }
      app.ticker.add(tickTokenTurns)

      // Pulso "você está aqui": segue a ficha na tela (arrasto, zoom) até acabar sozinho.
      const tickPulse = () => {
        const pulse = scene.pulse
        if (pulse === null) return
        const view = scene.tokenViews.get(pulse.tokenId)
        if (view === undefined || !view.wrapper.visible) {
          scene.pulse = null
          pulseLayer.clear()
          return
        }
        const at = world.toGlobal(view.wrapper.position)
        const from = ownerRingOuterPx(view.radius, scene.camera.scale)
        if (!drawOwnerPulse(pulseLayer, at.x, at.y, from, performance.now() - pulse.startedAt)) scene.pulse = null
      }
      app.ticker.add(tickPulse)

      // MAPA DE CONTINENTE: o pino gira e flutua (`girarMarcadores`). O conjunto
      // vazio é conferido antes de perguntar ao navegador pelo movimento reduzido.
      const tickMarcadores = () => {
        if (scene.marcadores.size === 0) return
        girarMarcadores(scene.tokenViews, scene.marcadores, performance.now(), prefersReducedMotion())
      }
      app.ticker.add(tickMarcadores)

      // Trecho que mudou: pisca e o aviso segue a área na tela (arrasto, zoom) até acabar sozinho.
      const tickRevisit = () => {
        const revisit = scene.revisit
        if (revisit === null) return
        const onScreen = revisit.areas.map((area) => revisitAreaOnScreen(scene, area))
        if (!drawRevisitPulse(revisitLayer, onScreen, performance.now() - revisit.startedAt, revisit.reducedMotion)) {
          stopRevisitPulse(scene)
          return
        }
        const label = revisitNoteRef.current
        if (label && !label.hidden) placeRevisitNote(scene, label, onScreen[0])
      }
      app.ticker.add(tickRevisit)

      // "Há N s" anda com o relógio e o contorno vence sozinho; sem contorno, não custa nada.
      const tickLastSeen = () => {
        if (scene.lastSeenMemory.ghosts.size === 0 && scene.lastSeenCount === 0) return
        syncLastSeen(scene, Date.now())
      }
      app.ticker.add(tickLastSeen)

      // MAPA DE LUZ (Luz L4b), depois de câmera e fichas do quadro: o mapa só
      // se refaz quando muda luz, parede, tinta ou vista (chave dentro dele).
      const tickMapaDeLuz = () => {
        const { map: m, luz, ownTokens: own } = latestRef.current
        const tinta = tintaDoJogador(luz)
        // A SOMBRA ÚNICA (Fase 6, `lib/sombra.ts`): mais fraca à tarde e à noite; sem tinta é dia.
        definirPeriodoDaSombra(tinta?.periodo ?? 'dia')
        // NEBLINA: a cor da bruma segue o período; de dia ela é o último filho do mundo.
        scene.neblina.setPeriodo(tinta?.periodo ?? null)
        scene.agua.setPeriodo(tinta?.periodo ?? null)
        // A troca de período ligou ou desligou a tinta: o halo de sempre volta ou some junto.
        if ((tinta !== null) !== scene.lightsSemHalo) redrawLights(scene)
        if (tinta === null) {
          scene.mapaDeLuz.atualizar(null)
          if (world.children[world.children.length - 1] !== scene.neblina.camada) world.addChild(scene.neblina.camada)
          return
        }
        // Sempre os três últimos filhos do mundo (tinta, neblina, contorno): a pilha pode ter criado um nó de camada depois deles.
        const filhos = world.children
        const n = filhos.length
        if (filhos[n - 3] !== scene.mapaDeLuz.sprite || filhos[n - 2] !== scene.neblina.camada || filhos[n - 1] !== scene.mapaDeLuz.contorno) {
          world.addChild(scene.mapaDeLuz.sprite, scene.neblina.camada, scene.mapaDeLuz.contorno)
        }
        const fichas: FichaComContorno[] = []
        for (const id of own) {
          const view = scene.tokenViews.get(id)
          if (view !== undefined && view.wrapper.visible && view.pino === null) fichas.push({ x: view.wrapper.x, y: view.wrapper.y, raio: view.radius })
        }
        const refeitosAntes = scene.mapaDeLuz.medidas.refeitos
        scene.mapaDeLuz.atualizar({
          tinta,
          revisao: scene.revisaoDoMapaDeLuz.de([m.lights, m.walls, chaoQueLimita(m), m.hiddenLayers]),
          luzes: () => visibleLights(m.lights, m.hiddenLayers),
          obstaculos: () => obstaculosDasLuzes(scene, m),
          mapa: { largura: m.width * m.grid, altura: m.height * m.grid },
          vista: { x: world.position.x, y: world.position.y, escala: world.scale.x, largura: app.screen.width, altura: app.screen.height },
          fichas,
          // O Fogo à vista acende luz de fogo; o que a visão cortou nem chega aqui.
          fogos: m.props,
          // Os carimbos que iluminam, dos que ele recebeu (`carimbosParaJogador`): o que não chegou não ilumina.
          // ABISMO: o fundo que brilha, dos que ele recebeu, empresta a luz dos carimbos (`carimbosComOsAbismos`).
          carimbos: carimbosComOsAbismos(m.carimbos, m.abismos, m.grid, m.abismos?.[0]?.piso ?? 0),
          casa: m.grid,
          // Com a penumbra: o claro só no conhecido (o nunca visto sai numa cor só) e a beira macia (peça E).
          conhecido: scene.penumbra === null ? null : { contexto: scene.knownMask.context, revisao: scene.revisaoDaNevoa },
          luzMacia: scene.penumbra !== null,
        })
        const { refeitos, ultimoMs, maiorMs } = scene.mapaDeLuz.medidas
        // Para o e2e medir o refazer; só quando refez (atributo por quadro custaria à toa).
        if (refeitos !== refeitosAntes) {
          el.dataset.mapaDeLuzRefeitos = String(refeitos)
          el.dataset.mapaDeLuzMs = ultimoMs.toFixed(2)
          el.dataset.mapaDeLuzMaiorMs = maiorMs.toFixed(2)
        }
      }
      app.ticker.add(tickMapaDeLuz)

      // PENUMBRA, depois da câmera do quadro: segue a vista (refaz os campos só
      // se ela saiu da caixa) e anda a troca do passo, que só muda um número.
      let penumbraRefeitosPublicados = -1
      const tickPenumbra = () => {
        const p = scene.penumbra
        if (p === null) return
        // A troca de 200 ms só muda um número do shader, que o Pixi não vê: pede o quadro.
        if (p.quadro(performance.now())) desenho.pedir()
        const { refeitos, ultimoMs, maiorMs } = p.medidas
        // Para o e2e medir o refazer (como `data-mapa-de-luz-*`); só quando refez.
        if (refeitos !== penumbraRefeitosPublicados) {
          penumbraRefeitosPublicados = refeitos
          el.dataset.penumbraRefeitos = String(refeitos)
          el.dataset.penumbraTrocas = String(p.medidas.trocas)
          el.dataset.penumbraMs = ultimoMs.toFixed(2)
          el.dataset.penumbraMaiorMs = maiorMs.toFixed(2)
        }
      }
      app.ticker.add(tickPenumbra)

      const sendSignalAt =(screenX: number, screenY: number) => {
        const point = scene.world.toLocal({ x: screenX, y: screenY })
        latestRef.current.onSignal?.(point.x, point.y)
      }
      /** "Segurar parado": dispara depois de `SIGNAL_LONG_PRESS_MS` se o ponteiro não andou. */
      let longPress: { timer: ReturnType<typeof setTimeout>; pointerId: number; x: number; y: number } | null = null
      const cancelLongPress = () => {
        if (longPress === null) return
        clearTimeout(longPress.timer)
        longPress = null
      }

      /**
       * O gesto de um dedo acaba SEM efeito — o toque virou pinça, ou o
       * sistema cancelou o dedo: a ficha volta ao lugar do mapa, a medida
       * volta à de antes do toque, o sinal de "segurar parado" não sai, e o
       * laser apaga a ponta (quem está na cena não fica com ela acesa).
       */
      const abandonDrag = () => {
        cancelLongPress()
        const drag = scene.drag
        scene.drag = null
        if (drag?.kind === 'token') {
          releaseTokenLift(scene, drag.tokenId)
          const token = latestRef.current.map.tokens.find((t) => t.id === drag.tokenId)
          if (token) scene.tokenViews.get(drag.tokenId)?.wrapper.position.set(token.x, token.y)
        } else if (drag?.kind === 'measure') {
          scene.measure = drag.before
          syncMeasure(scene)
        } else if (drag?.kind === 'laser') {
          endOwnLaser(scene)
        }
      }

      /** Dedo que sobrou da pinça: arrasta a câmera, e soltá-lo não é toque em porta ou pino. */
      const carryPan = (carry: { id: number; at: { x: number; y: number } } | null): Drag | null =>
        carry === null ? null : { kind: 'pan', pointerId: carry.id, lastX: carry.at.x, lastY: carry.at.y, startX: carry.at.x, startY: carry.at.y, canTap: false }

      /**
       * Todo toque passa aqui ANTES da ficha e do chão (fase de captura do
       * Pixi). O segundo dedo vira pinça, e o gesto que o primeiro tinha
       * começado acaba sem efeito. Sem isto o segundo dedo era ignorado e a
       * pinça virava arrasto do primeiro: a ficha andava, ou a câmera corria.
       */
      app.stage.on('pointerdowncapture', (event: FederatedPointerEvent) => {
        if (event.pointerType !== 'touch') return
        // Primeiro dedo de um gesto novo com um gesto velho pendurado: é de um toque que o navegador cancelou sem avisar.
        if (event.isPrimary && scene.drag !== null) abandonDrag()
        const { state, role } = fingerDown(scene.touch, event.pointerId, { x: event.global.x, y: event.global.y }, event.isPrimary, scene.camera)
        scene.touch = state
        if (role === 'single') return
        // Segundo dedo (pinça) ou terceiro (ignorado): nem a ficha nem o chão recebem este toque.
        event.stopPropagation()
        if (role !== 'pinch') return
        abandonDrag()
        // A pinça partiu da câmera deste instante: o degrau dos botões e o recentrar param aqui, senão puxariam o mapa de volta.
        scene.zoomAnimation = null
        scene.cameraGlide = null
      })

      app.stage.on('pointerdown', (event: FederatedPointerEvent) => {
        // Dedo que a captura já fez pinça. Quando o alvo é o próprio palco, parar a propagação
        // lá não impede este ouvinte (o Pixi avisa captura e alvo na mesma volta).
        if (event.pointerType === 'touch' && scene.touch.pinch !== null) return
        // Toque novo no mapa: o botão direito de antes na ficha, que não virou menu, não vale mais.
        direitoNaFichaRef.current = null
        latestRef.current.onMapPointerDown?.()
        if (scene.drag) return
        const { x, y } = event.global
        const pointerId = event.pointerId
        // MODO OLHAR: Alt+clique é o sinal do jogador. O arrasto comum segue abaixo: é a câmera.
        const olhar = latestRef.current.onAcaoNoOlhar
        if (olhar !== undefined && event.altKey) {
          cancelLongPress()
          olhar()
          return
        }
        if (latestRef.current.measureArmed) {
          // Com o modo Medir, o arrasto mede: nem câmera, nem sinal, nem cartão de pino.
          cancelLongPress()
          scene.drag = { kind: 'measure', pointerId, before: scene.measure }
          applyMeasureEvent(scene, { type: 'press', at: measurePointFromScreen(scene.camera, { x, y }, latestRef.current.map, event.altKey, latestRef.current.batalha) })
          return
        }
        if (latestRef.current.laserArmed) {
          // Com o modo Laser, apertar e arrastar aponta: nem câmera, nem sinal, nem cartão de pino.
          cancelLongPress()
          scene.drag = { kind: 'laser', pointerId }
          pointOwnLaser(x, y)
          return
        }
        if (latestRef.current.destinationArmed) {
          // Com "Marcar destino", o toque põe a marca: nem câmera, nem sinal, nem cartão de pino.
          cancelLongPress()
          const point = scene.world.toLocal({ x, y })
          latestRef.current.onDestination?.(point.x, point.y)
          return
        }
        if (latestRef.current.noteArmed) {
          // Com "Anotar", o toque marca onde vai a nota: nem câmera, nem sinal, nem cartão de pino.
          cancelLongPress()
          const point = scene.world.toLocal({ x, y })
          latestRef.current.onNotePlace?.(point.x, point.y)
          return
        }
        if (event.altKey || latestRef.current.signalArmed) {
          sendSignalAt(x, y)
          return
        }
        scene.drag = { kind: 'pan', pointerId, lastX: x, lastY: y, startX: x, startY: y, canTap: true }
        cancelLongPress()
        // BATALHA F2 (S4): mirando, segurar não vira sinal nem menu — o toque é para escolher o alvo.
        if (latestRef.current.aoEscolherFicha !== undefined) return
        // Dedo em cima de um PINO ou de uma PORTA não arma o sinal. São
        // controles: quem aperta ali quer ler o cartão ou abrir a porta, e
        // demorar meio segundo para soltar (tela engasgada) não muda a
        // intenção — sem esta guarda, a mesma pressão virava ping de mapa e o
        // cartão ou a porta nunca respondia (medido no toque lento).
        if (!holdBecomesSignal(tapTargetAtScreen(scene, x, y))) return
        // O bilhete no chão é controle do mesmo jeito: segurar em cima dele é querer ler.
        if (markAtScreen(scene, x, y) !== null) return
        // Idem a ficha alheia: o toque nela é para abrir o cartão.
        if (otherTokenAtScreen(scene, x, y) !== null) return
        // E o item no chão: segurar em cima dele é querer ver o item, não pingar o mapa.
        if (itemNoChaoAtScreen(scene, x, y) !== null) return
        const timer = setTimeout(() => {
          longPress = null
          // Virou sinal: o gesto não continua como arrasto de câmera.
          if (scene.drag?.kind === 'pan') scene.drag = null
          // MODO OLHAR: segurar é o sinal e o menu de ações do jogador — o recado no lugar dos dois.
          const olharAgora = latestRef.current.onAcaoNoOlhar
          if (olharAgora !== undefined) {
            olharAgora()
            return
          }
          // Segurou em cima da própria anotação: o gesto é dela (apagar), sem sinal e sem menu do ponto.
          const note = personalNoteAtScreen(latestRef.current.personalNotes, { x, y }, scene.camera)
          if (note !== null && latestRef.current.onNoteLongPress !== undefined) {
            latestRef.current.onNoteLongPress(note)
            return
          }
          // Com o menu do ponto montado, o gesto é dele (sinal e menu); sem ele, o sinal.
          // A tela vai em px da janela: é onde o menu abre.
          const rect = app.canvas.getBoundingClientRect()
          fireLongPress(scene.world.toLocal({ x, y }), { x: rect.left + x, y: rect.top + y }, latestRef.current)
        }, SIGNAL_LONG_PRESS_MS)
        longPress = { timer, pointerId, x, y }
      })
      app.stage.on('globalpointermove', (event: FederatedPointerEvent) => {
        // Fase E do alcance: com golpe na mira, o mouse diz a casa em foco e o lado da forma (a store só muda quando eles mudam).
        if (event.pointerType !== 'touch' && useMiraNoMapa.getState().local !== null) {
          const noMundo = scene.world.toLocal(event.global)
          // Sobre um painel por cima do mapa (a própria mira, indo ao Lançar), a forma não vira (conserto de 27/11/2026).
          useMiraNoMapa.getState().apontar(noMundo.x, noMundo.y, event.nativeEvent.target === app.canvas)
        }
        if (event.pointerType === 'touch') {
          const { state, camera } = fingerMove(scene.touch, event.pointerId, { x: event.global.x, y: event.global.y })
          scene.touch = state
          if (camera !== null) {
            scene.camera = camera
            // Um evento por dedo, vários por quadro: o mundo escala já, e paredes,
            // portas e nomes refazem a largura de tela uma vez, no quadro (`tickZoomLayers`).
            applyCamera(scene, 'noQuadro')
          }
          // Durante a pinça nenhum dedo arrasta nada sozinho.
          if (state.pinch !== null) return
        }
        if (
          longPress !== null &&
          event.pointerId === longPress.pointerId &&
          Math.hypot(event.global.x - longPress.x, event.global.y - longPress.y) > SIGNAL_LONG_PRESS_TOLERANCE_PX
        ) {
          cancelLongPress()
        }
        const drag = scene.drag
        if (!drag) {
          // Mouse parado sobre porta: cursor de mão (no celular não existe hover).
          if (latestRef.current.measureArmed || latestRef.current.laserArmed || latestRef.current.destinationArmed || latestRef.current.noteArmed) {
            app.stage.cursor = 'crosshair'
            return
          }
          const overTappable =
            !latestRef.current.signalArmed &&
            (tapTargetAtScreen(scene, event.global.x, event.global.y).kind !== 'map' ||
              markAtScreen(scene, event.global.x, event.global.y) !== null ||
              papelAtScreen(scene, event.global.x, event.global.y) !== null ||
              otherTokenAtScreen(scene, event.global.x, event.global.y) !== null ||
              itemNoChaoAtScreen(scene, event.global.x, event.global.y) !== null ||
              roomTextAtScreen(scene, event.global.x, event.global.y) !== null)
          app.stage.cursor = overTappable ? 'pointer' : 'default'
          return
        }
        // Outro ponteiro (um dedo que ficou de fora do gesto): não é com este.
        if (event.pointerId !== drag.pointerId) return
        if (drag.kind === 'measure') {
          applyMeasureEvent(scene, { type: 'move', at: measurePointFromScreen(scene.camera, event.global, latestRef.current.map, event.altKey, latestRef.current.batalha) })
          return
        }
        if (drag.kind === 'laser') {
          pointOwnLaser(event.global.x, event.global.y)
          return
        }
        if (drag.kind === 'pan') {
          // Arrastar o mapa assume a câmera: o degrau dos botões e o recentrar param onde estão (tocar sem arrastar, não).
          scene.zoomAnimation = null
          scene.cameraGlide = null
          scene.camera = panBy(scene.camera, event.global.x - drag.lastX, event.global.y - drag.lastY)
          drag.lastX = event.global.x
          drag.lastY = event.global.y
          applyCamera(scene)
          return
        }
        const world = scene.world.toLocal(event.global)
        // Passo máximo: a ficha para no último ponto do alcance e o dedo segue
        // sozinho; o rótulo conta os quadrados até onde a FICHA está.
        preverArrasto(drag, { x: world.x + drag.offsetX, y: world.y + drag.offsetY })
        drag.screenLast = { x: event.global.x, y: event.global.y }
        drag.screenX = event.global.x
        drag.screenY = event.global.y
        // Andou mais que a tremida de um toque: a partir daqui a borda rola o mapa (tickEdgeScroll).
        if (!drag.edgeArmed && Math.hypot(drag.screenX - drag.startX, drag.screenY - drag.startY) > SIGNAL_LONG_PRESS_TOLERANCE_PX) {
          drag.edgeArmed = true
        }
        scene.tokenViews.get(drag.tokenId)?.wrapper.position.set(drag.x, drag.y)
        // Segurando, a mão fica fechada. O Pixi acaba de pôr o cursor do que está
        // sob o mouse, e pode não ser a ficha: ela parou no alcance, ou o mouse
        // correu na frente dela, e a seta do chão piscaria no meio do arrasto.
        showCursorNow(event, TOKEN_HELD_CURSOR)
        syncTokenDrag(scene)
      })
      const endDrag = (event: FederatedPointerEvent) => {
        cancelLongPress()
        const drag = scene.drag
        scene.drag = null
        // Soltou a própria ficha (andando, no lugar ou num pino): ela volta ao tamanho e à mão aberta.
        if (drag?.kind === 'token') {
          releaseTokenLift(scene, drag.tokenId)
          // A mão abre já, com o mouse parado: vale o cursor do que está sob ele (a
          // ficha, de mão aberta de novo, ou o chão). `target` vazio apesar do tipo:
          // solto fora do canvas, o Pixi não acha nada sob o ponteiro, e recalcula quando o mouse volta.
          showCursorNow(event, event.target?.cursor)
        }
        // Soltou: trajeto, alcance e "N quadrados" somem junto com o gesto.
        syncTokenDrag(scene)
        if (drag?.kind === 'measure') {
          // Solta: a medida fica na tela até o próximo toque ou Escape.
          applyMeasureEvent(scene, { type: 'release' })
          return
        }
        if (drag?.kind === 'laser') {
          endOwnLaser(scene)
          return
        }
        if (drag?.kind === 'pan') {
          // Toque curto e parado: primeiro o pino (desenhado por cima de tudo),
          // depois a porta. Segurar mais que `SIGNAL_LONG_PRESS_MS` já virou
          // sinal de mapa lá em cima e nem chega aqui — abrir o cartão é o
          // toque RÁPIDO, não o demorado. O dedo que sobrou de uma pinça nunca é toque.
          if (!drag.canTap) return
          if (Math.hypot(drag.lastX - drag.startX, drag.lastY - drag.startY) > SIGNAL_LONG_PRESS_TOLERANCE_PX) return
          // MODO OLHAR: o toque que abriria cartão ou porta vira o recado; no chão vazio, nada.
          const olhar = latestRef.current.onAcaoNoOlhar
          if (olhar !== undefined) {
            if (toqueAcionaria(scene, drag.startX, drag.startY)) olhar()
            return
          }
          // BATALHA F2 (S4): mirando, o toque escolhe a ficha como alvo; fora de ficha não faz nada (nem pino, porta, sala ou andar).
          const mira = latestRef.current.aoEscolherFicha
          if (mira !== undefined) {
            const alvo = fichaDaMiraAtScreen(scene, drag.startX, drag.startY)
            if (alvo !== null) mira(alvo)
            return
          }
          // Mais de um pino sob o dedo: o jogador escolhe ("Aqui há 2 coisas").
          const escolha = escolhaDoToque(pinsAtScreen(scene, drag.startX, drag.startY))
          if (escolha.tipo === 'escolher' && latestRef.current.onPinsChoose !== undefined) {
            latestRef.current.onPinsChoose(escolha.pinIds)
            return
          }
          if (escolha.tipo !== 'nada') {
            latestRef.current.onPinOpen?.(escolha.tipo === 'abrir' ? escolha.pinId : escolha.pinIds[0])
            return
          }
          // Bilhete depois do pino (o pino é desenhado por cima) e antes da porta.
          const markId = latestRef.current.onMarkOpen === undefined ? null : markAtScreen(scene, drag.startX, drag.startY)
          if (markId !== null) {
            latestRef.current.onMarkOpen?.(markId)
            return
          }
          // O papel no chão fica por baixo do pino e do bilhete (a mesma camada): vem depois deles, e antes da ficha.
          const papelId = papelAtScreen(scene, drag.startX, drag.startY)
          if (papelId !== null) {
            const naTela = papelNaTela(scene, papelId)
            if (naTela !== null) latestRef.current.onPapelTocar?.(papelId, naTela)
            return
          }
          // A ficha é desenhada por cima da porta e do nome da Sala: vem antes
          // deles — mas com porta sob o dedo, só o miolo da ficha abre o cartão.
          const tokenId = otherTokenAtScreen(scene, drag.startX, drag.startY)
          if (tokenId !== null) {
            latestRef.current.onTokenOpen?.(tokenId)
            return
          }
          // ITEM NO CHÃO: desenhado na camada dos objetos, abaixo das fichas e
          // dos pinos — vem depois deles, e antes da porta e do nome da Sala.
          const itemNoChao = itemNoChaoAtScreen(scene, drag.startX, drag.startY)
          if (itemNoChao !== null) {
            latestRef.current.onItemNoChaoOpen?.(itemNoChao)
            return
          }
          // BAÚ, CAIXA E BARRIL (15/11/2026): o objeto que se abre, depois do item no chão (mesma camada) e antes da porta.
          const objetoAbrivel = objetoAbrivelAtScreen(scene, drag.startX, drag.startY)
          if (objetoAbrivel !== null) {
            latestRef.current.onObjetoAbrir?.(objetoAbrivel)
            return
          }
          // JOGOS DE MESA (F6): a mesa de jogo, depois do baú e antes da porta.
          const mesaDeJogo = mesaDeJogoAtScreen(scene, drag.startX, drag.startY)
          if (mesaDeJogo !== null) {
            latestRef.current.onMesaTocar?.(mesaDeJogo)
            return
          }
          const target = tapTargetAtScreen(scene, drag.startX, drag.startY)
          if (target.kind === 'door') {
            latestRef.current.onDoorToggle?.(target.doorId)
            return
          }
          // O nome da Sala fica no MEIO dela, longe das portas: a porta vem
          // antes só para o toque na parede nunca virar leitura de texto.
          const roomId = roomTextAtScreen(scene, drag.startX, drag.startY)
          if (roomId !== null) {
            latestRef.current.onRoomOpen?.(roomId)
            return
          }
          // CLICAR PARA ANDAR: sobrou o chão vazio. Só o mouse (PC): o toque curto do dedo fica como está.
          if (event.pointerType === 'touch') return
          const chao = scene.world.toLocal({ x: drag.startX, y: drag.startY })
          latestRef.current.onFloorClick?.(chao.x, chao.y)
          return
        }
        if (drag?.kind !== 'token') return
        const token = latestRef.current.map.tokens.find((t) => t.id === drag.tokenId) ?? null
        const release = resolveTokenRelease(
          { startScreen: drag.screenStart, endScreen: drag.screenLast, drop: { x: drag.x, y: drag.y } },
          token,
          pinAtScreen(scene, drag.screenStart.x, drag.screenStart.y),
          SIGNAL_LONG_PRESS_TOLERANCE_PX,
        )
        if (release.kind === 'move') {
          latestRef.current.onMove(drag.tokenId, release.x, release.y)
          // "Câmera segue minha ficha" (Painel): desligado, a câmera fica onde o jogador a deixou.
          if (token !== null && followsOwnToken(latestRef.current.settings)) {
            recenterOnDrop(scene, { x: release.x, y: release.y, radius: tokenRadius(token, latestRef.current.map.grid) })
          }
          return
        }
        // Toque, ou arrasto que não mudou nada: a ficha volta para onde o mapa diz.
        scene.tokenViews.get(drag.tokenId)?.wrapper.position.set(token?.x ?? drag.x, token?.y ?? drag.y)
        if (release.kind === 'openPin') latestRef.current.onPinOpen?.(release.pinId)
      }

      /**
       * Tira o dedo da conta. `true` = a pinça cuidou dele: ela acabou (e o
       * dedo que sobrou segue arrastando a câmera) ou continua com outros
       * dois — nada mais a fazer com este ponteiro.
       */
      const releaseFinger = (pointerId: number): boolean => {
        const up = fingerUp(scene.touch, pointerId, scene.camera)
        scene.touch = up.state
        if (up.pinchEnded) {
          scene.drag = carryPan(up.carry)
          return true
        }
        return up.state.pinch !== null
      }
      const onPointerUp = (event: FederatedPointerEvent) => {
        if (event.pointerType === 'touch' && releaseFinger(event.pointerId)) return
        // Soltou um dedo que não é o dono do gesto em curso: o gesto continua.
        if (scene.drag !== null && scene.drag.pointerId !== event.pointerId) return
        endDrag(event)
      }
      app.stage.on('pointerup', onPointerUp)
      app.stage.on('pointerupoutside', onPointerUp)
      // O Pixi não repassa `pointercancel` (o sistema tomou o toque): sem isto o
      // dedo ficaria na conta e a ficha meio arrastada. Gesto cancelado acaba
      // sem efeito — nem movimento, nem porta, nem pino.
      const onPointerCancel = (event: PointerEvent) => {
        if (event.pointerType !== 'touch' || releaseFinger(event.pointerId)) return
        if (scene.drag?.pointerId === event.pointerId) abandonDrag()
      }
      app.canvas.addEventListener('pointercancel', onPointerCancel)
      // A mira no chão: o mouse saiu do mapa (para fora da janela), o lado volta ao firme (conserto de 09/12/2026).
      const onPointerLeave = () => useMiraNoMapa.getState().soltarPonteiro()
      app.canvas.addEventListener('pointerleave', onPointerLeave)
      // AURA DA FICHA: o botão direito na própria ficha com aura abre o menu dela, no lugar do menu do navegador.
      const onContextMenu = (event: MouseEvent) => {
        const direito = direitoNaFichaRef.current
        direitoNaFichaRef.current = null
        if (direito === null) return
        event.preventDefault()
        const rect = app.canvas.getBoundingClientRect()
        // No Windows o `contextmenu` vem ao soltar: soltou longe de onde apertou, não foi um clique na ficha.
        if (Math.hypot(event.clientX - rect.left - direito.x, event.clientY - rect.top - direito.y) > SIGNAL_LONG_PRESS_TOLERANCE_PX) return
        latestRef.current.onMenuDaFicha?.(direito.tokenId, event.clientX, event.clientY)
      }
      app.canvas.addEventListener('contextmenu', onContextMenu)

      const onWheel = (event: WheelEvent) => {
        event.preventDefault()
        // A roda assume a câmera: o degrau dos botões e o recentrar param onde estão.
        scene.zoomAnimation = null
        scene.cameraGlide = null
        const rect = app.canvas.getBoundingClientRect()
        // A mesma regra do editor (`resolveMapWheel`): roda aproxima, Ctrl+roda e pinça também;
        // Shift+roda desce e sobe a vista e a roda lateral anda de lado (o touchpad do notebook).
        const gesture = resolveMapWheel({
          deltaX: event.deltaX,
          deltaY: event.deltaY,
          deltaMode: event.deltaMode,
          ctrlKey: event.ctrlKey,
          shiftKey: event.shiftKey,
        })
        scene.camera =
          gesture.kind === 'zoom'
            ? zoomAt(scene.camera, { x: event.clientX - rect.left, y: event.clientY - rect.top }, gesture.deltaY)
            : panBy(scene.camera, -gesture.dx, -gesture.dy)
        // O trackpad manda vários eventos por quadro: o mundo escala já, e paredes,
        // portas e nomes refazem a largura de tela uma vez, no quadro (`tickZoomLayers`).
        applyCamera(scene, 'noQuadro')
      }
      app.canvas.addEventListener('wheel', onWheel, { passive: false })
      // Outro monitor ou zoom do navegador: resolução nova e resize (textos se refazem sozinhos).
      const stopWatchingResolution = watchDevicePixelRatio((resolution) => {
        if (destroyed) return
        app.renderer.resolution = resolution
        app.resize()
        // Pixel físico mudou: world, grade e escadas realinham à resolução nova.
        applyCamera(scene)
        redrawZoomLayers(scene)
        // Text com resolução fixa não segue o runner resolutionChange do Pixi.
        scene.textResolution.flush()
      })
      removeWheel = () => {
        stopWatchingResolution()
        scene.textResolution.cancel()
        app.canvas.removeEventListener('wheel', onWheel)
        app.canvas.removeEventListener('pointercancel', onPointerCancel)
        app.canvas.removeEventListener('pointerleave', onPointerLeave)
        app.canvas.removeEventListener('contextmenu', onContextMenu)
        cancelLongPress()
        pararDeSegurarAFicha()
        app.ticker.remove(tickZoom)
        app.ticker.remove(tickCameraGlide)
        app.ticker.remove(tickZoomLayers)
        app.ticker.remove(tickAnelDaVez)
        soltarImpactoDasFichas()
        scene.campo.destruir()
        soltarCameraDaBatalha()
        app.ticker.remove(tickPortasNoTelhado)
        app.ticker.remove(tickEdgeScroll)
        app.ticker.remove(tickSignals)
        app.ticker.remove(tickDestinations)
        app.ticker.remove(tickMarcaDaCaminhada)
        app.ticker.remove(tickPersonalNotes)
        app.ticker.remove(tickLaser)
        app.ticker.remove(tickPlayerLasers)
        app.ticker.remove(tickMeasure)
        app.ticker.remove(tickSharedRoute)
        app.ticker.remove(tickTokenGlides)
        app.ticker.remove(tickTokenTurns)
        app.ticker.remove(tickPulse)
        app.ticker.remove(tickMarcadores)
        scene.auras.destruir()
        scene.ondas.destruir()
        app.ticker.remove(tickRevisit)
        app.ticker.remove(tickMapaDeLuz)
        scene.mapaDeLuz.destruir()
        app.ticker.remove(tickPenumbra)
        scene.penumbra?.destruir()
        for (const animador of [...scene.portasPorNo.todos(), ...scene.portasNoTelhadoPorNo.todos()]) animador.cancelar()
        scene.telhados.destruir()
        // Antes do app.destroy: os gradientes de luz não são filhos da cena.
        for (const renderer of scene.luzesPorNo.todos()) renderer.destroy()
        // A textura do relevo também não.
        scene.relevo.destruir()
        scene.barranco.destroy()
        scene.abismo.destroy()
        scene.paredesPorNo.de(scene.walls).destroy()
        scene.pisoDoChao.destruir()
        scene.caminhos.destruir()
        scene.texturas.destruir()
        scene.terreno.destruir()
        scene.agua.destruir()
        scene.cachoeira.destruir()
        scene.carimbos.destruir()
        // Sai do relógio antes de o app (e o ticker) morrer.
        scene.nomesDosLugares.destruir()
        scene.nuvens.destruir()
        scene.neblina.destruir()
        scene.particulas.destruir()
        // Os nós criados da pilha (e as chamas deles) antes da de hoje.
        scene.pilha.destruir()
        scene.chamas.destruir()
        scene.naParede.chamas.destruir()
        scene.estatuasDeslizando.destruir()
        scene.fogos.destruir()
        scene.estrelas.destruir()
        scene.judge.destruir()
        // O10: por último, com todos fora do relógio; o app volta ao desenho de todo quadro até morrer.
        desenho.destruir()
      }
      // ResizePlugin só escuta 'resize' da janela: acompanha o container também.
      resizeObserver = new ResizeObserver(() => {
        if (destroyed) return
        app.resize()
        reframeOnResize(scene)
        // Tela que cresce sem a câmera mudar (girar o celular, janela maior): a
        // textura repetida acompanha a vista nova (`ajustarAVista`, drawTexturas.ts).
        scene.texturas.ajustarAVista(vistaDaCamera(scene.camera, app.screen))
        scene.terreno.ajustarAVista(vistaDaCamera(scene.camera, app.screen))
        scene.pisoDoChao.ajustarAVista(vistaDaCamera(scene.camera, app.screen))
        scene.caminhos.ajustarAVista(vistaDaCamera(scene.camera, app.screen))
        scene.regionsRenderer.ajustarAVista(vistaDaCamera(scene.camera, app.screen))
        scene.judge.ajustarAVista(vistaDaCamera(scene.camera, app.screen))
      })
      resizeObserver.observe(el)

      redraw(scene)
      // BATALHA F3: a primeira leitura da fila é só a base (entrar no meio da batalha não reprisa a carta).
      scene.judge.lerFila(latestRef.current.gestoDoJudge)
      // O enquadramento pode cair exatamente em 100% (sem `onZoom`): os botões recebem o limite de qualquer jeito.
      reportZoomLimits(scene.camera.scale)
    }
    setup().catch((error: unknown) => {
      console.error('Falha ao iniciar o canvas do jogador', error)
      // Antes, só o log: o jogador ficava com o mapa preto e sem saída.
      if (!destroyed) onNaoIniciou(error instanceof Error ? error.message : 'O mapa do jogador não iniciou')
    })

    return () => {
      destroyed = true
      sceneRef.current?.alcanceDoGolpe.destruir()
      sceneRef.current = null
      pararDeSeguir?.()
      pararDeOuvirAMira?.()
      removeWheel?.()
      resizeObserver?.disconnect()
      if (initialized) app.destroy({ removeView: true }, { children: true }) // `true` limparia o TexturePool GLOBAL e quebraria Text de outro app vivo
    }
    // Monta uma vez; mapa e visão chegam pelo efeito abaixo via latestRef.
  }, [])

  useEffect(() => {
    const scene = sceneRef.current
    if (scene) redraw(scene)
    // `arrivalKey` também: a chegada que só muda a chave (levado enquanto olhava outro andar) fica registrada já.
    // BATALHA F3: a forma que liga ou desliga e o selo que entra, conta ou sai repintam as fichas (raro: um por ação).
  }, [map, vision, explored, concealed, glimpses, hazards, gatilhos, peek, porAtravessar, olhares, ownTokens, waitingTokens, settings, arrivalKey, fotoDaForma, selosNasFichas, fichasDeCima])

  // CEGUEIRA: as ondas andam sozinhas (escala e alfa no ticker); aqui só entram, saem e mudam de lugar.
  useEffect(() => {
    const scene = sceneRef.current
    if (scene) scene.ondas.mostrar(ondas, map.grid)
  }, [ondas, map.grid])

  // TERRENO ALTO: fundo transparente (a vista do piso de baixo por trás) ou o de sempre. O fundo do mapa se refaz na grade.
  useEffect(() => {
    const scene = sceneRef.current
    if (scene === null) return
    aplicarFundoDoCanvas(scene.app.renderer, fundoTransparente)
    scene.lastGridKey = ''
    redraw(scene)
  }, [fundoTransparente])

  // MODO BATALHA (B5): ligar ou desligar a batalha só mexe na grade de batalha, sem redesenhar a cena.
  useEffect(() => {
    sceneRef.current?.gradeDaBatalha.definir(batalha, latestRef.current.map)
  }, [batalha])

  // L7 (MUR): a Muralha que nasce ou acaba só repinta a faixa dela, sem redesenhar a cena. L8d: a armadilha também (sem
  // ela aqui, a que a jogadora vê só aparecia no próximo zoom ou na próxima Muralha; achado na jornada da L8d pela LAN).
  useEffect(() => {
    const scene = sceneRef.current
    if (scene) redrawMuralhas(scene)
  }, [muralhas, armadilhas, map.grid, map.gridShape])

  // BATALHA F1: a vez andar só muda o anel, sem redesenhar a cena. L7 (MUR): a Muralha que nasce ou acaba refaz o alcance.
  useEffect(() => {
    const scene = sceneRef.current
    if (!scene) return
    scene.campo.sincronizar(campo, scene.tokenViews, latestRef.current.map.grid, prefersReducedMotion())
    sincronizarChaoDaBatalha(scene, latestRef.current.map, campo, alcanceDaVez, muralhas)
    syncAnelDaVez(scene, latestRef.current.map, vezTokenId, performance.now())
  }, [vezTokenId, campo, alcanceDaVez, muralhas])

  // BATALHA F3: o Judge que anda, a vez que troca ou a batalha que acaba só mexem nele, sem redesenhar a cena.
  useEffect(() => {
    const scene = sceneRef.current
    if (scene) syncJudge(scene, latestRef.current.map, judge, vezTokenId)
  }, [judge, vezTokenId])

  // BATALHA F3: o gesto novo na fila (o mestre desfez uma linha) ergue a carta.
  useEffect(() => {
    sceneRef.current?.judge.lerFila(gestoDoJudge)
  }, [gestoDoJudge])

  useEffect(() => {
    // Contagem para o e2e (o desenho em si é do ticker); muda quando chega ou expira um sinal.
    const el = containerRef.current
    if (el) el.dataset.signalsCount = String(signals.length)
  }, [signals])

  useEffect(() => {
    // Estado do laser para o e2e, fora do ticker: sob carga os quadros do Pixi
    // espaçam e `data-laser-drawn` sozinho não prova a ordem ligado → off → sumiu.
    const el = containerRef.current
    if (!el) return
    el.dataset.laserOn = String(laser?.on ?? false)
    el.dataset.laserPoints = String(laser?.points.length ?? 0)
  }, [laser])

  useEffect(() => {
    // Para o e2e: quantos pontos do caminho de um colega estão na tela (o desenho é do ticker).
    const el = containerRef.current
    if (el) el.dataset.sharedRoutePoints = String(sharedRoute?.points.length ?? 0)
  }, [sharedRoute])

  useEffect(() => {
    const scene = sceneRef.current
    if (!scene || focusTokenId === null) return
    const token = latestRef.current.map.tokens.find((t) => t.id === focusTokenId)
    if (!token) return
    // Chegada pelo atalho na mesma cena: a ficha aparece direto do outro lado,
    // sem o deslize que o snapshot dela começou pela tela (parede e névoa no caminho).
    if (focusSnap) snapTokenToMap(scene, token)
    // "Minha ficha" e "Centralizar": no meio do que o painel deixa livre, no
    // zoom de agora, e a ficha pulsa para o olho achar onde a câmera foi.
    const viewport = { width: scene.app.screen.width, height: scene.app.screen.height }
    // Com o degrau dos botões andando, centraliza já na escala em que ele ia parar.
    const scale = scene.zoomAnimation?.to ?? scene.camera.scale
    // Com a mira aberta, o menu dela cobre o meio do mapa: o centro é o do pedaço que a mira e os painéis deixam
    // livre, a mesma conta da câmera da mira (29/11/2026). Sem mira, o que o painel deixa livre.
    const comAMira = useMiraNoMapa.getState().local !== null
    const target =
      (comAMira ? centrarNoLivre({ escala: scale, ponto: token, tela: viewport, livre: livreNaTela(scene.app.canvas) }) : null) ??
      centeredCamera(scale, token, viewport, readObstacles())
    // Pelo dedo ou pelo mouse, a câmera desliza e mostra para que lado a ficha
    // estava. Salta pelo teclado, no atalho (a ficha já está do outro lado), com
    // movimento reduzido e com a pinça em curso, que manda na câmera.
    if (focusAnimate && !focusSnap && scene.touch.pinch === null && !prefersReducedMotion()) {
      // O deslize assume a câmera: o degrau do + para onde está, e o deslize parte dali.
      scene.zoomAnimation = null
      scene.cameraGlide = startCameraGlide(scene.camera, target, performance.now())
    } else {
      setCameraFromApp(scene, target)
    }
    startOwnerPulse(scene, token.id)
    // Só um pedido novo (focusSeq) move a câmera; snapshot com o token andando não.
  }, [focusSeq])

  const focusPointSeq = focusPoint?.seq ?? null
  useEffect(() => {
    const scene = sceneRef.current
    if (!scene || focusPoint === null) return
    // "Minhas notas": a nota no meio do que o painel deixa livre, no zoom de agora — o mesmo enquadramento de "Minha ficha".
    const viewport = { width: scene.app.screen.width, height: scene.app.screen.height }
    const scale = scene.zoomAnimation?.to ?? scene.camera.scale
    setCameraFromApp(scene, centeredCamera(scale, focusPoint, viewport, readObstacles()))
    // Só um pedido novo (seq) move a câmera; re-render com o mesmo pedido não.
  }, [focusPointSeq])

  useEffect(() => {
    // Só um toque novo nos botões (`seq`) dá um degrau; remontar com o mesmo pedido, não.
    if (zoomStep.seq === handledZoomSeqRef.current) return
    handledZoomSeqRef.current = zoomStep.seq
    const scene = sceneRef.current
    if (scene) stepZoom(scene, zoomStep.direction, zoomStep.animate)
  }, [zoomStep])

  useEffect(() => {
    // Desligar (botão de novo ou Escape) apaga a medida; ligar começa sem nenhuma.
    const scene = sceneRef.current
    if (!scene) return
    scene.measure = withMeasureArmed(scene.measure, measureArmed)
    // Desligou no meio do arrasto: o gesto some junto, senão o próximo move reabriria a régua.
    if (!measureArmed && scene.drag?.kind === 'measure') scene.drag = null
    syncMeasure(scene)
  }, [measureArmed])

  useEffect(() => {
    // MODO BATALHA (B6): trocar de peça (ou entrar e sair da batalha) começa sem medida —
    // um círculo não vira cone no meio, e a medida velha não fica no mestre.
    const scene = sceneRef.current
    if (!scene) return
    scene.measure = withMeasureArmed(MEASURE_OFF, scene.measure.armed)
    if (scene.drag?.kind === 'measure') scene.drag = null
    syncMeasure(scene)
  }, [ferramenta, batalha])

  useEffect(() => {
    // MODO BATALHA (B6): Q e E giram o cone; + e − mudam o raio do círculo e o
    // tamanho do cone. Só com o Medir ligado em batalha e fora de campo de texto.
    if (!measureArmed || !batalha) return
    const onKey = (event: KeyboardEvent) => {
      const scene = sceneRef.current
      const measure = scene?.measure.measure
      if (!scene || !measure || event.ctrlKey || event.metaKey || event.altKey || !foraDeCampoDeTexto(event.target)) return
      const tecla = teclaDaMedida(event.key)
      if (tecla === null) return
      const { map, ferramenta: peca } = latestRef.current
      const atual = medidaDoGesto(peca ?? 'regua', measure.start, measure.end, { colunas: map.width, linhas: map.height, grid: map.grid })
      const nova = tecla.tipo === 'girar' ? girarCone(atual, tecla.sentido) : ajustarTamanho(atual, tecla.sentido)
      const fim = nova === atual ? null : fimQueDesenha(nova, map.grid)
      if (fim === null) return
      event.preventDefault()
      scene.measure = { ...scene.measure, measure: { ...measure, end: fim } }
      syncMeasure(scene)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [measureArmed, batalha])

  useEffect(() => {
    // Desligou (botão de novo ou Escape) com o dedo ainda apertado: o gesto termina ali.
    const scene = sceneRef.current
    if (!scene || laserArmed || scene.drag?.kind !== 'laser') return
    endOwnLaser(scene)
  }, [laserArmed])

  useEffect(() => {
    // BATALHA F2 (S4): a consulta lê a cena viva pelo ref (antes do Pixi montar, `null`); ao desmontar, a que não acha nada.
    if (onFichaNaTela === undefined) return
    onFichaNaTela(fichaNaTela)
    return () => onFichaNaTela(NENHUMA_FICHA_NA_TELA)
    // `fichaNaTela` fora das dependências: ela só lê refs, e a da primeira renderização serve até desmontar.
  }, [onFichaNaTela])

  useEffect(() => {
    // BATALHA F2 (S4): desarmou a mira no meio de um toque: o toque que sobrar volta a ser o de sempre.
    if (aoEscolherFicha !== undefined) return
    const scene = sceneRef.current
    if (scene?.drag?.kind === 'pan') scene.drag = { ...scene.drag, canTap: false }
  }, [aoEscolherFicha])

  // O10 (desenho sob pedido): toda mudança que chega pelas props desenha um
  // quadro, mesmo a que só troca número de shader (neblina, brilho do
  // lembrado). Por último e sem dependências: roda depois dos efeitos acima,
  // a cada render do React (que não é por quadro).
  useEffect(() => {
    sceneRef.current?.desenho.pedir()
  })

  // TERRENO ALTO: a vista do piso de baixo é só o desenho, borrado pela altura, por trás da tela de cima.
  // Sem véu nem rótulos: os ids de teste e a fala da régua são da tela de cima.
  if (vistaDeBaixo !== undefined) {
    return <div ref={containerRef} aria-hidden="true" data-vista-de-baixo="" className="pp-vista-de-baixo" style={{ position: 'fixed', inset: 0, pointerEvents: 'none', filter: vistaDeBaixo.filtro }} />
  }
  return (
    <>
      <div
        ref={containerRef}
        // MODO OLHAR: a marca diz ao bloqueio da janela de teste (`visaoDeTeste/bloqueioDeEntrada.ts`)
        // que este é o mapa, cuja câmera fica livre; o que vira ação aqui dentro é barrado acima.
        data-camera-livre={onAcaoNoOlhar === undefined ? undefined : ''}
        style={{
          position: 'fixed',
          inset: 0,
          touchAction: 'none',
          cursor: signalArmed || measureArmed || laserArmed || destinationArmed || noteArmed || aoEscolherFicha !== undefined ? 'crosshair' : undefined,
        }}
      />
      {/* Véu da chegada: logo depois do mapa e sem z-index, acima do canvas e abaixo de todo o HUD. */}
      <div ref={veilRef} data-testid="map-veil" aria-hidden="true" style={VEIL_STYLE} />

      {/* Rótulo da régua: escrito pelo gesto direto no DOM (syncMeasure), sem re-render do React por passo do dedo.
          A região viva mora à parte e nasce montada, para a PRIMEIRA medida já ser anunciada. */}
      <PlayerMeasureLabel labelRef={measureLabelRef} announcerRef={measureAnnouncerRef} />
      {/* "N quadrados" do arrasto da própria ficha: mesmo rótulo do Medir, escrito por syncTokenDrag.
          Sem `aria-live`: o arrasto da ficha não gruda na grade, e anunciar cada décimo de quadrado enfileiraria dezenas de falas. */}
      <div ref={tokenDragLabelRef} className="pp-measure-label" data-testid="token-drag-label" hidden />
      {/* MAPA LEMBRADO: "Mudou desde a sua última visita" junto ao trecho que pisca; escrito por startRevisitPulse.
          `aria-live` educado: é um aviso por volta ao trecho, não um fluxo contínuo. */}
      <div ref={revisitNoteRef} className="pp-measure-label pp-revisit-note" data-testid="revisit-note" aria-live="polite" aria-atomic="true" hidden />
      {/* Etiqueta do caminho de um colega, escrita pelo ticker (syncSharedRoute). O aviso com "Dispensar" é da tela de cima. */}
      <div ref={routeLabelRef} className="pp-measure-label pp-route-label" hidden />
    </>
  )
}
