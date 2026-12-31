import { useCallback, useEffect, useRef, useState } from 'react'
import { PlayerMeasureLabel } from './PlayerMeasureLabel'
import { Application } from 'pixi.js'
import { ouvirMovimento } from '../lib/movimento'
import { registrarNaSonda } from '../lib/sondaDeDesempenho'
import { useImagemDaMesa } from '../components/ImagemDaMesa'
import { centeredCamera } from './playerCamera'
import { startCameraGlide } from './edgeFollow'
import { currentRendererResolution, watchDevicePixelRatio } from '../pixi/rendererResolution'
import { vistaDaCamera } from '../pixi/drawTexturas'
import { criarDesenhoSobPedido } from '../pixi/desenhoSobPedido'
import { pararCorpo } from '../pixi/fichas/corpoDoVeiculo'
import { criarFundoDaCena, luzDaTinta, mapaDoFundo, type FundoDaCenaNoPalco } from '../pixi/fundoDaCena'
import { tintaDoJogador } from '../pixi/mapaDeLuz'
import { ligarSondaDoQuadro } from '../pixi/sondaDoQuadro'
import { guardarAsVagasDoLote } from '../pixi/vagaNoLote'
import { mensagemDoErro } from '../pixi/consertoDoQuadro'
import { livreNaTela } from '../pixi/cameraDaBatalha'
import { centrarNoLivre } from '../pixi/cameraDaMira'
import { useMiraNoMapa } from '../stores/batalha/miraNoMapa'
import { MEASURE_OFF, withMeasureArmed, foraDeCampoDeTexto, teclaDaMedida } from './playerMeasure'
import { ajustarTamanho, fimQueDesenha, girarCone, medidaDoGesto } from '../lib/batalha/ferramentasDoJogador'
import { conhecidoDaJogadora } from './playerTokenDrag'
import { NO_ZOOM_STEP, type ZoomLimits } from './playerZoom'
import { createRevisitMemory } from './revisitChanges'
import {
  SEM_FICHAS_DE_CIMA,
  prefersReducedMotion,
  OUTSIDE_BACKGROUND,
  aplicarFundoDoCanvas,
  NO_SIGNALS,
  NO_DESTINATIONS,
  NO_PERSONAL_NOTES,
  NO_PLAYER_LASERS,
  VEIL_STYLE,
  NO_CONCEALED,
  NO_HAZARDS,
  NO_TRIGGERS,
  NO_WAITING,
  NO_DOORS_TO_CROSS,
  MAX_PERDAS_DE_CONTEXTO,
  JANELA_DAS_PERDAS_MS,
  lugarDoFundo,
} from './vista/constantes'
import { livrarAsMarcasDaTela, OWN_TOKEN_CSS } from './vista/fichas'
import { avisarCamadaQueFalhou } from './vista/naCamada'
import { NENHUMA_FICHA_NA_TELA, type PlayerViewProps } from './vista/props'
import type { Scene } from './vista/cena'
import { ligarCorpoNaCamera } from './efeitosDaTela/corpoNaCamera'
import { fundoParado, viagemQueBalanca } from './vista/viagemNaTela'
import { criarGenteNaCena, type GenteNaCena } from './vista/genteNaCena'
import { definirTrens } from './vista/trensNaCena'
import { criarRastrosNaCena, type RastrosNaCena } from './vista/rastrosNaCena'
import { criarArcosDoSomNaCena, type ArcosDoSomNaCena } from './vista/arcosDoSomNaCena'
import { criarAvisosDeUsoNaCena, type AvisosDeUsoNaCena } from './vista/avisosDeUsoNaCena'
import { criarAberturasNaCena, type AberturasNaCena } from './vista/aberturasNaCena'
import { desenharChaoDaBatalha, sincronizarChaoDaBatalha, ajustarGradeDaBatalhaAVista, syncAnelDaVez, syncJudge } from './vista/batalhaNaCena'
import { applyCamera, posicionarMundo, startOwnerPulse, setCameraFromApp, stepZoom, snapTokenToMap } from './vista/cameraDaCena'
import { criarFundoNaCena, type FundoNaCena } from './vista/fundoNaCena'
import { irAoPonto } from './vista/irAoPonto'
import type { ContextoDaVista, UltimasDaVista } from './vista/contexto'
import { criarMedidaERotulos } from './vista/medidaERotulos'
import { criarCamadasDoMapa } from './vista/camadasDoMapa'
import { criarToquesNaTela } from './vista/toquesNaTela'
import { criarGestos } from './vista/gestos'
import { criarRedesenho } from './vista/redesenho'
import { ligarRelogiosDaCena } from './vista/relogiosDaCena'
import { ligarGestosNoPalco } from './vista/gestosNoPalco'
import { montarCena } from './vista/montarCena'
import { compilarAntesDaCena, esperarAVezDoPixi } from './vista/aberturaDaVista'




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
  gente,
  trens,
  avisosDaVida,
  rastros,
  semMarca,
  aberturasDaVista,
  fundoDaCena,
  viagem,
  fundo,
  somPelaPorta,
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
  onRota,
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
  onObjetoAcionar,
  onCanhaoTocar,
  onColheitaTocar,
  onPassagemTocar,
  onPecaTocar,
  onMesaTocar,
  onPinsChoose,
  onRoomOpen,
  onFloorClick,
  folegoDa,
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
  exploradoDeBaixo,
  rochaDeBaixo,
  espelhoDaCamera,
  corpoNaTela,
  fundoTransparente = false,
  fundoNoEscuro = false,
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
  const genteRef = useRef<GenteNaCena | null>(null)
  const rastrosRef = useRef<RastrosNaCena | null>(null)
  const arcosDoSomRef = useRef<ArcosDoSomNaCena | null>(null)
  const avisosDeUsoRef = useRef<AvisosDeUsoNaCena | null>(null)
  const aberturasRef = useRef<AberturasNaCena | null>(null)
  const fundoRef = useRef<FundoNaCena | null>(null)
  const fundoDaCenaRef = useRef<FundoDaCenaNoPalco | null>(null)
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
    gente,
    trens,
    rastros,
    semMarca,
    aberturasDaVista,
    fundoDaCena,
    viagem,
    fundoNoEscuro,
    fundo,
    somPelaPorta,
    avisosDaVida,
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
    onRota,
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
    onObjetoAcionar,
    onCanhaoTocar,
    onColheitaTocar,
    onPassagemTocar,
    onPecaTocar,
    onMesaTocar,
    onPinsChoose,
    onRoomOpen,
    onFloorClick,
    folegoDa,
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
    exploradoDeBaixo,
    rochaDeBaixo,
    espelhoDaCamera,
    corpoNaTela,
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
    redrawMuralhas, redrawBarras,
  } = criarCamadasDoMapa(ctx)
  const {
    tapTargetAtScreen, pinAtScreen, markAtScreen, papelAtScreen, papelNaTela, otherTokenAtScreen, portaNaFichaAtScreen, fichaDaMiraAtScreen,
    fichaNaTela, itemNoChaoAtScreen, objetoAbrivelAtScreen, objetoAcionavelAtScreen, canhaoAtScreen, colheitaAtScreen, passagemAtScreen, pecaDeUsoAtScreen, mesaDeJogoAtScreen, pinsAtScreen, roomTextAtScreen, toqueAcionaria,
  } = criarToquesNaTela(ctx)
  const { endOwnLaser, recenterOnDrop, reframeOnResize, pararDeSegurarAFicha, startTokenDrag } = criarGestos(ctx, { readObstacles, syncTokenDrag })
  const { redraw } = criarRedesenho(ctx, {
    readObstacles, syncMeasure, startRevisitPulse, playArrivalVeil, stopRevisitPulse, redrawGridLayer, redrawStairsLayer,
    redrawPropsLayer, redrawBarras, atualizarPilha, redrawWallsLayer, redrawPortasNoTelhado, redrawLights, redrawFarLights, redrawDoorHints,
    paintPins, pinsForaDoZoom, redrawSelosDosObjetos, syncLastSeen, startTokenDrag,
  })

  useEffect(() => {
    const el = containerRef.current
    if (!el) return
    let destroyed = false
    let initialized = false
    guardarAsVagasDoLote()
    const app = new Application()
    let removeWheel: (() => void) | null = null
    let resizeObserver: ResizeObserver | null = null
    let pararDeSeguir: (() => void) | null = null
    let pararDeOuvirAMira: (() => void) | null = null

    const setup = async () => {
      // ABRIR SEM TRAVAR (22/12/2026, `vista/aberturaDaVista.ts`): a placa livre e o chão contornado antes do Pixi.
      await esperarAVezDoPixi(() => latestRef.current, modoLeve)
      if (destroyed) return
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
      await compilarAntesDaCena(app.renderer, modoLeve)
      if (destroyed) {
        app.destroy({ removeView: true }, { children: true }) // `true` limparia o TexturePool GLOBAL e quebraria Text de outro app vivo
        return
      }
      initialized = true
      aplicarFundoDoCanvas(app.renderer, latestRef.current.fundoTransparente || latestRef.current.fundoNoEscuro)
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
      // Cidade viva: o trabalho de cada quadro do ticker (só com a sonda ligada).
      if (!ehVistaDeBaixo) ligarSondaDoQuadro(app)
      el.appendChild(app.canvas)
      // Contexto perdido: quem está em volta (`PlayerView`) troca este Pixi por
      // um novo. `onContextoPerdido` é estável (useCallback) e cada geração
      // monta este efeito uma vez só, então a referência do fechamento serve.
      app.canvas.addEventListener('webglcontextlost', () => {
        if (!destroyed) onContextoPerdido()
      })

      // As camadas e a cena nascem em `vista/montarCena.ts`: o conserto do quadro e o "já desmontou?" do efeito vão por função.
      const definirConsertarQuadro = (conserto: (erro: unknown) => void): void => {
        consertarQuadro = conserto
      }
      const destruido = (): boolean => destroyed
      // As camadas do Pixi, na ordem do palco, e a cena (`vista/montarCena.ts`).
      const {
        world, camadaDasOndas, genteDaVida, rastrosDoMapa, aberturasDaVista: faixaDasAberturas, signalsLayer, laserLayer, pulseLayer, revisitLayer, personalNotesLayer, scene,
      } = montarCena(ctx, {
        redrawPropsLayer, redrawBarras,
      }, {
        app, el, desenho, ehVistaDeBaixo, definirConsertarQuadro, destruido,
      })
      scene.onZoom = () => {
        redrawZoomLayers(scene)
        reportZoomLimits(scene.camera.scale)
      }
      sceneRef.current = scene
      // O CORPO NA TELA: o tremor e o balanço na câmera; o relógio se solta sozinho com o mundo destruído.
      ligarCorpoNaCamera(app, scene, () => latestRef.current.corpoNaTela, () => viagemQueBalanca(latestRef.current), () => posicionarMundo(scene))
      // CEGUEIRA: as ondas que já chegaram antes do Pixi ficar pronto.
      camadaDasOndas.mostrar(latestRef.current.ondas, latestRef.current.map.grid)
      // A VIDA (R0.3): a gente de fundo e o que ela vê, na faixa `genteDaVida` (sob a névoa e a penumbra desde o R1.3, abaixo dos telhados, das fichas e da luz).
      const ondeEstaAFicha = (tokenId: string) => { const no = scene.tokenViews.get(tokenId)?.wrapper; return no?.visible === true ? no.position : null }
      genteRef.current = criarGenteNaCena({ pai: genteDaVida, paiDasMarcas: scene.marcasDaVida, ticker: app.ticker, reducedMotion: prefersReducedMotion, ondeEstaAFicha })
      genteRef.current.mostrar(latestRef.current.gente, latestRef.current.avisosDaVida, latestRef.current.map)
      definirTrens(scene, latestRef.current.trens, latestRef.current.map.grid, latestRef.current.ownTokens, () => redraw(scene))
      // RASTROS: as marcas no chão que ela vê, na faixa `rastrosDoMapa` (sob a névoa, logo abaixo da gente).
      rastrosRef.current = criarRastrosNaCena({ pai: rastrosDoMapa, el })
      rastrosRef.current.mostrar(latestRef.current.rastros, latestRef.current.map.grid)
      // SOM PELA PORTA: os arcos em volta da ficha dela, logo acima do pulso da própria ficha (`vista/arcosDoSomNaCena.ts`).
      arcosDoSomRef.current = criarArcosDoSomNaCena({ app, world, scene, acimaDe: pulseLayer, el })
      arcosDoSomRef.current.mostrar(latestRef.current.somPelaPorta, latestRef.current.ownTokens, latestRef.current.map.grid)
      // AVISO DE QUE DÁ PARA USAR: o contorno e a seta que o mestre mandou, logo acima do mundo (`vista/avisosDeUsoNaCena.ts`).
      avisosDeUsoRef.current = criarAvisosDeUsoNaCena({ app, world, el })
      avisosDeUsoRef.current.mostrar(latestRef.current.map, latestRef.current.ownTokens, latestRef.current.vision)
      // OLHAR PARA BAIXO: as aberturas entre o chão e as fichas, logo abaixo dos nomes das salas (`vista/aberturasNaCena.ts`).
      aberturasRef.current = criarAberturasNaCena({ pai: faixaDasAberturas, el })
      aberturasRef.current.mostrar(latestRef.current.aberturasDaVista)
      // A IMAGEM DE FUNDO DO MESTRE (22/12/2026, item 27b): por cima da cor do mapa, só o que chegou (`vista/fundoNaCena.ts`).
      // A grade e as paredes da imagem dependem de ela estar na tela: colou o primeiro pedaço (ou saiu o último), redesenha.
      fundoRef.current = criarFundoNaCena({ pai: scene.faixaDoFundo, el, aoMudarDeTer: () => redraw(scene) })
      fundoRef.current.mostrar(latestRef.current.fundo, latestRef.current.map.grid)
      // O FUNDO DA CENA (26/12/2026): por baixo do mundo e da névoa, e só com fundo escolhido.
      fundoDaCenaRef.current = criarFundoDaCena({
        palco: app.stage,
        mundo: world,
        tela: () => app.screen,
        renderer: app.renderer,
        conhecido: scene.knownMask.context,
        movimento: { ticker: app.ticker, parado: () => fundoParado(latestRef.current.settings, modoLeve), pedir: () => desenho.pedir(), marcas: el.dataset },
        aoTrocar: (paisagem) => {
          el.dataset.fundoDaCena = paisagem
          desenho.pedir()
        },
      })
      fundoDaCenaRef.current.iluminar(luzDaTinta(tintaDoJogador(latestRef.current.luz)))
      fundoDaCenaRef.current.mostrar(latestRef.current.fundoDaCena ?? null, mapaDoFundo(latestRef.current.map), lugarDoFundo(latestRef.current))
      fundoDaCenaRef.current.viajar(latestRef.current.viagem ?? null)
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

      // Os relógios da cena (`vista/relogiosDaCena.ts`), na ordem de sempre: o degrau do zoom é o primeiro.
      const {
        tickZoom, tickCameraGlide, tickZoomLayers, tickAnelDaVez, soltarImpactoDasFichas, soltarCameraDaBatalha,
        tickPortasNoTelhado, tickEdgeScroll, tickSignals, tickDestinations, tickMarcaDaCaminhada, tickPersonalNotes, tickLaser,
        tickPlayerLasers, pointOwnLaser, tickMeasure, tickSharedRoute, tickTokenGlides, tickTokenTurns, tickPulse, tickMarcadores,
        tickRevisit, tickMapaDeLuz, tickPenumbra,
      } = ligarRelogiosDaCena(ctx, {
        readObstacles, syncMeasure, revisitAreaOnScreen, placeRevisitNote, stopRevisitPulse, syncTokenDrag, syncCaminhosAndados,
        syncSharedRoute, preverArrasto, redrawPortasNoTelhado, redrawLights, syncLastSeen,
      }, {
        app, el, desenho, scene, world, signalsLayer, laserLayer, pulseLayer, revisitLayer, personalNotesLayer,
      })

      // Os gestos no palco (`vista/gestosNoPalco.ts`): toque, arrasto, pinça, roda, botão direito e toque longo.
      const {
        cancelLongPress, onPointerCancel, onPointerLeave, onContextMenu, onWheel,
      } = ligarGestosNoPalco(ctx, {
        syncMeasure, syncTokenDrag, preverArrasto, applyMeasureEvent, tapTargetAtScreen, pinAtScreen, markAtScreen, papelAtScreen,
        papelNaTela, otherTokenAtScreen, portaNaFichaAtScreen, fichaDaMiraAtScreen, itemNoChaoAtScreen, objetoAbrivelAtScreen, objetoAcionavelAtScreen, canhaoAtScreen, colheitaAtScreen, passagemAtScreen, pecaDeUsoAtScreen, mesaDeJogoAtScreen,
        pinsAtScreen, roomTextAtScreen, toqueAcionaria, endOwnLaser, recenterOnDrop,
      }, {
        app, scene, pointOwnLaser,
      })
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
        // O giroflex mora na ficha, que só morre com o palco: sai do relógio antes dele.
        for (const { corpo } of scene.tokenViews.values()) pararCorpo(corpo)
        scene.ondas.destruir()
        genteRef.current?.destruir()
        genteRef.current = null
        rastrosRef.current?.destruir()
        rastrosRef.current = null
        arcosDoSomRef.current?.destruir()
        arcosDoSomRef.current = null
        avisosDeUsoRef.current?.destruir()
        avisosDeUsoRef.current = null
        aberturasRef.current?.destruir()
        aberturasRef.current = null
        fundoRef.current?.destruir()
        fundoRef.current = null
        fundoDaCenaRef.current?.destruir()
        fundoDaCenaRef.current = null
        app.ticker.remove(tickRevisit)
        app.ticker.remove(tickMapaDeLuz)
        scene.mapaDeLuz.destruir()
        scene.sombras.destruir()
        scene.clarosDasJanelas.destruir()
        app.ticker.remove(tickPenumbra)
        scene.escuroDeDentro.destruir()
        scene.penumbra?.destruir()
        for (const animador of [...scene.portasPorNo.todos(), ...scene.portasNoTelhadoPorNo.todos()]) animador.cancelar()
        scene.predios.destruir()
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
        scene.pinturaDeCima.destruir()
        scene.agua.destruir()
        scene.areiaDoFundo.agua.destruir()
        scene.cachoeira.destruir()
        scene.carimbos.destruir()
        // Sai do relógio antes de o app (e o ticker) morrer.
        scene.nomesDosLugares.destruir()
        scene.nuvens.destruir()
        scene.neblina.destruir()
        scene.hazards.destruir()
        scene.particulas.destruir()
        // Os nós criados da pilha (e as chamas deles) antes da de hoje.
        scene.pilha.destruir()
        scene.chamas.destruir()
        scene.naParede.chamas.destruir()
        scene.estatuasDeslizando.destruir()
        scene.passagensAndando.destruir()
        scene.barrasPorCima.destruir()
        scene.moveisLembrados.destruir()
        scene.fogos.destruir()
        scene.estrelas.destruir()
        scene.videos.destruir()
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
        scene.pinturaDeCima.ajustarAVista(vistaDaCamera(scene.camera, app.screen))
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
    // A hora também: a sombra da cidade estica à tarde.
  }, [map, vision, explored, exploradoDeBaixo, rochaDeBaixo, concealed, glimpses, hazards, gatilhos, peek, porAtravessar, olhares, ownTokens, waitingTokens, settings, arrivalKey, fotoDaForma, selosNasFichas, fichasDeCima, luz?.periodo])

  // ANIMAÇÕES: ela ligou ou reduziu com o mapa aberto (ou o sistema dela mudou). O redesenho troca o que é parado pelo que se
  // move, e a câmera no mesmo lugar acorda a água e a cachoeira, que só religam o relógio com ela.
  useEffect(
    () =>
      ouvirMovimento(() => {
        const scene = sceneRef.current
        if (scene === null) return
        redraw(scene)
        applyCamera(scene)
      }),
    [],
  )

  // CEGUEIRA: as ondas andam sozinhas (escala e alfa no ticker); aqui só entram, saem e mudam de lugar.
  useEffect(() => {
    const scene = sceneRef.current
    if (scene) scene.ondas.mostrar(ondas, map.grid)
  }, [ondas, map.grid])

  // TREM: os vagões andam no relógio da camada; aqui só se troca o que ela ouve.
  useEffect(() => {
    const scene = sceneRef.current
    if (scene) definirTrens(scene, trens, map.grid, ownTokens, () => redraw(scene))
  }, [trens, map.grid, ownTokens])

  // A VIDA (R0.3): cada tela nova traz a gente e os avisos já recortados; o deslize entre tiques é da camada.
  useEffect(() => {
    genteRef.current?.mostrar(gente, avisosDaVida, map)
    // A marca nova pode nascer embaixo de um balão: ele sai de cima dela.
    if (sceneRef.current) livrarAsMarcasDaTela(sceneRef.current.tokenViews, map.tokens, map.grid, avisosDaVida?.marcas)
  }, [gente, avisosDaVida, map])

  // RASTROS: cada tela nova traz as marcas já recortadas; o desbotar é da camada.
  useEffect(() => {
    rastrosRef.current?.mostrar(rastros, map.grid)
  }, [rastros, map.grid])

  // SOM PELA PORTA: cada lista nova traz o lado e o volume do que chega; o relógio da camada segue a ficha.
  useEffect(() => {
    arcosDoSomRef.current?.mostrar(somPelaPorta, ownTokens, map.grid)
  }, [somPelaPorta, ownTokens, map.grid])

  useEffect(() => {
    avisosDeUsoRef.current?.mostrar(map, ownTokens, vision)
  }, [map, ownTokens, vision])

  // OLHAR PARA BAIXO: cada vista nova refaz as imagens das aberturas; a câmera anda com o mundo.
  useEffect(() => {
    aberturasRef.current?.mostrar(aberturasDaVista)
  }, [aberturasDaVista])

  // A IMAGEM DE FUNDO: cada pedaço que chega entra na hora; mudar o lugar dela não pede pedaço novo.
  useEffect(() => {
    fundoRef.current?.mostrar(fundo, map.grid)
  }, [fundo, map.grid])

  const temFundoDaCena = fundoDaCena !== undefined
  // O FUNDO DA CENA: a câmera ele lê sozinho; aqui só o que o mestre escolheu, o tamanho do mapa e a luz.
  useEffect(() => {
    fundoDaCenaRef.current?.mostrar(fundoDaCena ?? null, mapaDoFundo({ id: map.id, width: map.width, height: map.height, grid: map.grid }), lugarDoFundo({ fundoNoEscuro, fundoTransparente }))
  }, [fundoDaCena, fundoNoEscuro, fundoTransparente, map.id, map.width, map.height, map.grid])
  useEffect(() => {
    fundoDaCenaRef.current?.viajar(viagem ?? null)
  }, [viagem])
  // "Efeitos do mapa" ligado ou desligado: o fundo parado não tem relógio para perceber sozinho.
  useEffect(() => {
    fundoDaCenaRef.current?.conferirOMovimento()
  }, [settings])
  useEffect(() => {
    fundoDaCenaRef.current?.iluminar(luzDaTinta(tintaDoJogador(luz)))
  }, [luz])

  // TERRENO ALTO: fundo transparente (a vista do piso de baixo por trás) ou o de sempre. O fundo do mapa se refaz na grade.
  useEffect(() => {
    const scene = sceneRef.current
    if (scene === null) return
    aplicarFundoDoCanvas(scene.app.renderer, fundoTransparente || fundoNoEscuro)
    scene.lastGridKey = ''
    redraw(scene)
  }, [fundoTransparente, fundoNoEscuro, temFundoDaCena])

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
    sincronizarChaoDaBatalha(scene, latestRef.current.map, campo, alcanceDaVez, muralhas, conhecidoDaJogadora(latestRef.current))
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
    irAoPonto(scene, focusPoint, readObstacles())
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
