import { useCallback, useEffect, useRef, useState, type CSSProperties } from 'react'
import { PlayerMeasureLabel, writeMeasureText } from './PlayerMeasureLabel'
import { theme } from '../theme'
import { AlphaFilter, Application, Container, Graphics, Rectangle, Sprite, Text, Texture } from 'pixi.js'
import type { FederatedPointerEvent, Renderer } from 'pixi.js'
import type { CamadaId, Drawing, Light, MapData, Pin, Prop, Region, RegionPoint, Stair, Token, TokenCompanion, Wall } from '../types/map'
import { FAIXAS_JOGADOR, type ParDeFaixa } from '../lib/camadas/ordem'
import { definirEstiloDaCena, desenhadoLigado, estiloDoMapa } from '../lib/estiloDoMapa'
import { criarCamadaDePiso, formasDoPisoDoChao, type CamadaDePiso, type ContextoDoPiso } from '../pixi/pisoDesenhado'
import { criarCaminhosDesenhados, type CaminhosDesenhados } from '../pixi/caminhoDesenhado'
import { registrarNaSonda } from '../lib/sondaDeDesempenho'
import { contextoDoJogador } from '../lib/camadas/doJogador'
import { criarPorNo, distribuir, noDoItem, type Pilha, type PorNo } from '../pixi/pilhaDeCamadas'
import { FAIXAS_DOS_MOVEIS, criarParesDoJogador, criarPilhaDoJogador, entradaDoJogador, nosEmPar } from './pilhaDoJogador'
import { criarRecorteDosMoveis, objetoPassaDaBorda, type RecorteDosMoveis } from './recorteDosMoveis'
import type { OlharDaVisao, RoofPeek } from '../lib/fogFilter'
import { pisoDe } from '../lib/pisos'
import { rasterizeMinimap, hexToRgb } from '../lib/minimapRaster'
import type { Rgb } from '../lib/minimapRaster'
import { compileFloor } from '../lib/floorSdf'
import { countExploredCells, forEachExploredNotch, forEachExploredRun } from '../lib/exploration'
import type { Exploration } from '../lib/exploration'
import { corposComTextura, espessuraDoMaterial, faixasDaParede, paredeComMaterial, paredesQueSeguram, presoNaParede, type CorpoDaParede } from '../lib/faixasDaParede'
import { computeAlignedGridLines } from '../lib/gridAlign'
import { roomHasRoof } from '../lib/roomOps'
import { createTelhadosRenderer, telhadoParaDesenhar, type TelhadosRenderer } from '../pixi/telhadosRenderer'
import { portasDeFora, portasNoTelhado, portasSemTelhadoPorCima, salasComTetoDe, type SalaComTeto } from '../lib/telhado/portasDeFora'
import { drawSelosDasPortas, fechaduraDoSelo } from '../pixi/drawDoors'
import type { PlayerHazard } from '../lib/hazards'
import { drawHazardAreas } from '../pixi/drawHazards'
import type { PlayerAreaTrigger } from '../lib/areaTriggers'
import { drawAreaTriggers } from '../pixi/drawAreaTriggers'
import { visibleDrawings, visibleLights, visibleProps, visibleRegions, visibleStairs } from '../lib/layers'
import { visionSegments, wallLetsSightThrough, type Segment } from '../lib/visibility'
import { chaoQueLimita } from '../lib/offFloor'
import { tokenReachesDoor } from '../lib/doorReach'
import { findStairPinAt } from '../lib/selectionHitTest'
import { findPinAt, findPinsAt, pinSizeFloor, pinSizeFloorFor, pinSizeScale, pinTapTolerance } from '../lib/pins'
import { escolhaDoToque } from './pinChooser'
import { visiblePins } from '../lib/layers'
import { distanciaAoObjeto, ehEstrelaDeItem, itemNoChaoNoPonto } from '../lib/itemNoMapa'
import { ehMesaDeJogo } from '../lib/mesasDeJogo'
import { useImagemDaMesa } from '../components/ImagemDaMesa'
import { mapFloorClip } from '../lib/floorContour'
import { createPinsRenderer } from '../pixi/drawPins'
import { criarSelosDosObjetos, selosDosObjetos, type SelosDosObjetos } from '../pixi/selosDosObjetos'
import { drawMarcas } from '../pixi/drawMarcas'
import { drawDocumentos } from '../pixi/drawDocumentos'
import { acharBilheteEm } from '../lib/marcas'
import { panBy, zoomAt } from '../pixi/world'
import { resolveMapWheel } from '../pixi/wheelGesture'
import { createDebouncedTask, syncWorldTextResolution } from '../pixi/textResolution'
import type { Bounds, Camera, Point, Viewport } from '../pixi/world'
import { arrivalCamera, cameraOnResize, centeredCamera, firstOwnToken, type OwnDisc } from './playerCamera'
import { arrivalCamera as arrivalCameraForFloor } from './arrivalCamera'
import { fireLongPress } from './playerLongPress'
import { createPlayerCuller, type PlayerCuller } from './playerCulling'
import { cameraGlideFrame, edgeScrollCamera, recenterTarget, startCameraGlide, type CameraGlide } from './edgeFollow'
import { drawOwnerPulse, drawOwnerRing, ownerRingOuterPx } from './ownerMarker'
import { companionLabelText, drawCompanionRing } from './companionMarker'
import { drawGrid } from '../pixi/drawGrid'
import { currentRendererResolution, watchDevicePixelRatio } from '../pixi/rendererResolution'
import { drawHexGrid } from '../pixi/drawHexGrid'
import { drawTriGrid } from '../pixi/drawTriGrid'
import { computeVisibleHexCenters } from '../pixi/hexGrid'
import { computeVisibleTriEdges } from '../pixi/triGrid'
import { createFloorRenderer } from '../pixi/drawFloor'
import { criarPintorDeParedes, type PintorDeParedes } from '../pixi/paredesDesenhadas'
import { createAnimadorDePortas, type AnimadorDePortas } from '../pixi/animadorDePortas'
import { tocarSomDePorta } from '../portas/somDePorta'
import { portaAVistaAntesEDepois } from './quandoTocarSom'
import { drawMapLines, drawMapMarkers } from '../pixi/drawMapLines'
import { createRegionsRenderer, type RegionLayers } from '../pixi/drawRegions'
import { createRelevoRenderer, type RelevoRenderer } from '../pixi/drawRelevo'
import { criarDesenhoDoBarranco, type DesenhoDoBarranco } from '../pixi/drawBarranco'
import { pisoDoRecorte } from '../lib/barranco'
import { carimbosComOsAbismos } from '../lib/abismo'
import { chaoPintadoDoPiso } from '../lib/materialDoBarranco'
import { criarDesenhoDoAbismo, type DesenhoDoAbismo } from '../pixi/drawAbismo'
import { createTexturasRenderer, vistaDaCamera, type TexturasRenderer } from '../pixi/drawTexturas'
import { criarTerrenoDoChao, type TerrenoDoChao } from '../pixi/terrenoDoChao'
import { criarAguaDoMapa, type AguaDoMapa } from '../pixi/aguaDoMapa'
import { criarCachoeiraDoMapa, type CachoeiraDoMapa } from '../pixi/cachoeiraDoMapa'
import { entornoDaAgua } from '../lib/agua/entorno'
import type { FloorPiece } from '../types/map'
import type { PapelNoChao } from '../documentos/tipos'
import type { RetanguloNaTela } from './documentosDoJogador'
import { pecasLisas } from '../lib/terrenoDoChao'
import { createCarimbosRenderer, LADO_DA_ARTE, TEXELS_DO_PEDACO, type CarimbosRenderer } from '../pixi/drawCarimbos'
import { regioesDaTerra, relevoLigado, type ConhecidoDoRelevo } from '../lib/relevo'
import { createNomesDosLugaresRenderer, type NomesDosLugaresRenderer } from '../pixi/drawNomesDosLugares'
import {
  assinaturaDosLugares,
  lugaresComNome,
  lugaresConhecidos,
  nomesDosLugaresLigados,
  regioesSemPilula,
  type LugarComNome,
} from '../lib/nomesDosLugares'
import { createNuvensRenderer, definirOpacidadeDasNuvens, lerOpacidadeDasNuvens, type NuvensRenderer } from '../pixi/drawNuvens'
import { nuvensLigadas } from '../lib/nuvens'
import { createNeblinaRenderer, type NeblinaRenderer } from '../pixi/drawNeblina'
import { aquecerAmbiente, createAmbienteRenderer, type AmbienteRenderer } from '../pixi/drawAmbiente'
import { criarSomDaChuva } from '../lib/sons/somDaChuva'
import { atualizarAmbienteDoJogador, juntarNeblinaEAmbiente } from '../pixi/ambienteDoJogador'
import { densidadeDoMapaInteiro, intensidadeDoMapaInteiro, temNeblina } from '../lib/neblina'
import { atualizarParticulasDoJogador, criarParticulasDoMapa, type ParticulasDoMapa } from '../pixi/particulasDoMapa'
import { particulasDoJogador } from '../lib/particulasDaCena'
import { desenhoFicaSobAsSalas } from '../lib/desenhoSobAsSalas'
import { drawPerigos } from '../pixi/drawPerigos'
import { createLightsRenderer } from '../pixi/drawLights'
import { criarMapaDeLuz, criarRevisao, tintaDoJogador, type FichaComContorno, type MapaDeLuz, type Revisao } from '../pixi/mapaDeLuz'
import { definirPeriodoDaSombra } from '../lib/sombra'
import { AJUSTE_DA_PENUMBRA, criarBorrao, criarMapaDePenumbra, penumbraCompila, separarOlhares, type MapaDePenumbra, type OlhosEluzes, type ParedeDaPenumbra } from '../pixi/mapaDePenumbra'
import { multiplySemTamparOFundo } from '../pixi/multiplySemTamparOFundo'
import { criarDesenhoSobPedido, type DesenhoSobPedido } from '../pixi/desenhoSobPedido'
import { acharCamadasQueFalham, criarAvisoUnico, criarQuarentena, esconderTexturasMortas, mensagemDoErro, type CamadaDoQuadro } from '../pixi/consertoDoQuadro'
import type { LuzDoJogador } from '../lib/periodo'
import { drawFarLights, farLightPoints } from '../pixi/drawFarLights'
import { drawDrawings } from '../pixi/drawDrawings'
import { drawStairs } from '../pixi/drawStairs'
import { drawPropSilhouettes } from '../pixi/drawPropSilhouettes'
import { ehConstrucao } from '../lib/mobilia/construcoes'
import { ALFA_DA_CONSTRUCAO_COM_FICHA_ATRAS, construcoesComFichaAtras } from '../lib/mobilia/construcaoComFichaAtras'
import { createChamasDasFogueiras, sincronizarChamas, type ChamasDasFogueiras } from '../pixi/chamasDasFogueiras'
import { createFogosDoMapa, type FogosDoMapa } from '../pixi/fogosDoMapa'
import { createEstrelasDosItens, type EstrelasDosItens } from '../pixi/estrelasDosItens'
import { createJudgeDoMapa, type JudgeDoMapa } from '../pixi/judgeDoMapa'
import { livreNaTela, registrarCameraDaBatalha } from '../pixi/cameraDaBatalha'
import { centrarNoLivre } from '../pixi/cameraDaMira'
import { registrarFichasDoImpacto } from '../pixi/impactoNasFichas'
import type { JudgeNaCena } from '../lib/batalha/judge'
import { createPropLooksRenderer, type PropLooksCount, type PropLooksRenderer } from '../pixi/drawPropLooks'
import { criarEstatuasDeslizando, type EstatuasDeslizando } from './estatuasDeslizando'
import { buildFloorMask } from '../pixi/floorMask'
import { pixelGrid, snapToPhysicalPixel, type PixelGrid } from '../pixi/pixelAlign'
import { screenLabelSizing } from '../pixi/screenLabel'
import { descidaDosNomes, type NomeNoMapa } from '../lib/nomesEncostados'
import { faseDoMarcador } from '../pixi/drawMarcadorDeContinente'
import { criarVistaDoMarcador, escalarVistaDoMarcador, pintarVistaDoMarcador, posarVistaDoMarcador, type VistaDoMarcador } from '../pixi/vistaDoMarcador'
import {
  TOKEN_FRAME_COLOR,
  TOKEN_FRAME_WIDTH,
  TOKEN_NAME_FILL_COLOR,
  TOKEN_NAME_OUTLINE_COLOR,
  TURN_RING_BEAT_EVERY_MS,
  TURN_RING_BEAT_MIN_ALPHA,
  TURN_RING_BEAT_MS,
  TURN_RING_BEAT_SCALE,
  TURN_RING_PULSE_FROM_SCALE,
} from '../pixi/constants'
import { criarGradeDaBatalha, type GradeDaBatalha } from '../pixi/gradeDaBatalha'
import { armadilhasNoMapa, desenharZonasNaCamada, muralhasNoMapa } from '../pixi/drawZonas'
import { parseHexColor } from '../lib/tokenColor'
import { readTokenHealth } from '../lib/tokenHealth'
import { drawTokenHealthBar, HEALTH_BAR_LABEL, tokenLabelTop } from '../pixi/drawTokenHealth'
import { desenharAnel } from '../pixi/drawMarcasDoCampo'
import type { CampoDaBatalha } from '../lib/batalha/marcasNoCampo'
import { criarCampoNoJogador, type CampoNoJogador } from './campoNoJogador'
import { criarFiosDaBatalha, type FiosDaBatalha } from '../pixi/fiosDaBatalha'
import { criarAlcanceDaBatalha, type AlcanceDaBatalha } from '../pixi/alcanceDaBatalha'
import { criarAlcanceDoGolpe, type AlcanceDoGolpe } from '../pixi/alcanceDoGolpe'
import { criarCamadaDasOndas, type CamadaDasOndas } from './camadaDasOndas'
import { mirasParaDesenhar, useMiraNoMapa } from '../stores/batalha/miraNoMapa'
import { criarCalculoDoAlcance, type CalculoDoAlcance } from '../lib/batalha/alcanceNoCampo'
import {
  criarTextoDosSelos,
  escalarTextoDosSelos,
  fitPhotoSprite,
  pintarTextoDosSelos,
  textoDosSelosNaFicha,
  texturaDaForma,
  textureFromDataUrl,
  type FotosDaForma,
  type SelosNasFichas,
} from '../pixi/tokenPhotoSprite'
import { isTokenPhotoData, tokenPhotoRef } from '../lib/tokenPhoto'
import { auraQueOJogadorLiga, lerAura } from '../lib/auras'
import { criarAurasNoMapa, type AurasNoMapa } from '../pixi/auras/vistaDaAura'
import { playerTokenAlpha } from '../lib/tokenHiding'
import { tokenConditionsOf } from '../lib/tokenConditions'
import { condicoesPropriasOf } from '../lib/condicoesProprias'
import { CONDITION_MARKS_LABEL, drawTokenConditions } from '../pixi/drawTokenConditions'
import { watchAlertOf } from '../lib/npcWatch'
import { WATCH_ALERT_LABEL, drawWatchAlert } from '../pixi/drawNpcWatch'
import { TOKEN_LOCK_LABEL, drawTokenLock } from '../pixi/drawTokenLock'
import { TOKEN_FROST_LABEL, drawTokenFrozen } from '../pixi/drawTokenFrozen'
import { createRoomNamesRenderer, findRoomLabelAt, tokenLabelObstacles, type LabelObstacle } from '../pixi/drawRoomNames'
import { hasEnterText } from '../lib/roomText'
import { regioesComContagem } from '../lib/portasPorAtravessar'
import { createTextLabelsRenderer } from '../pixi/drawTextLabels'
import { isDegenerateRegion } from '../pixi/shapes'
import { createDestinationsRenderer, createSignalsRenderer } from '../pixi/drawSignals'
import { desenharMarcaDaCaminhada } from '../pixi/drawMarcaDaCaminhada'
import { SIGNAL_LONG_PRESS_MS, SIGNAL_LONG_PRESS_TOLERANCE_PX, type DestinationMark, type SignalMark } from '../lib/signals'
import { createLaserPool, createLaserRenderer } from '../pixi/drawLaser'
import { appendLaserPoints, pruneLaserTrail, type LaserTrail, type RemoteLaser } from '../lib/laser'
import { efeitosDoMapaLigados, followsOwnToken, type PlayerViewSettings } from './PlayerPanel'
import {
  MEASURE_OFF,
  measurePointFromScreen,
  measureWorldToScreen,
  playerMeasureLabel,
  playerMeasureReducer,
  withMeasureArmed,
  foraDeCampoDeTexto,
  teclaDaMedida,
  type PlayerMeasure,
  type PlayerMeasureEvent,
  type PlayerMeasureState,
} from './playerMeasure'
import {
  criarNumerosDasCasas,
  drawCaminhosAndados,
  drawMedidaEmBatalha,
  drawPlayerMeasure,
  drawPlayerTokenDrag,
  drawPlayerTokenDragCaminho,
  LADO_MINIMO_DO_NUMERO_PX,
  type CasasNaTela,
  type TrilhaNaTela,
} from './drawPlayerMeasure'
import { numerosDaTrilha, trechosDaTrilha, type CaminhosDaBatalha } from '../lib/batalha/caminhoAndado'
import { tokenFillColor } from '../lib/tokenColor'
import {
  ajustarTamanho,
  fimQueDesenha,
  girarCone,
  lerMedida,
  medidaDoGesto,
  medidaVazia,
  textoBlocos,
  type FerramentaDeMedida,
  type GradeDoMapa,
  type MedidaCompartilhada,
} from '../lib/batalha/ferramentasDoJogador'
import { centroDaCasa, type Casa } from '../lib/batalha/blocos'
import { previaDoPassoEmBatalha } from '../lib/batalha/previaDoPasso'
import type { ArmadilhaParaJogador, MuralhaDaZona } from '../lib/batalha/combate'
import { resolveTokenRelease } from './tokenRelease'
import { findTapTarget, holdBecomesSignal, type TapTarget } from './tapTarget'
import { drawSharedRoute, sharedRouteLabel } from './drawSharedRoute'
import type { SharedRoute } from './playerConnection'
import { createTokenGlides, stepGlides, syncGlide, type TokenGlides } from './tokenGlide'
import { applyTokenTouch, prepareTokenLayer } from './tokenTouch'
import { findOtherTokenAt, findTappedOtherToken } from './tokenCard'
import {
  NO_TOUCH,
  NO_ZOOM_STEP,
  fingerDown,
  fingerMove,
  fingerUp,
  rebasePinch,
  zoomAnimationFrame,
  zoomLimits,
  zoomStepAnimation,
  zoomStepNow,
  type TouchState,
  type ZoomAnimation,
  type ZoomDirection,
  type ZoomLimits,
  type ZoomStepRequest,
} from './playerZoom'
import { drawFacingNib, facingLabelOffset, tokenFacing } from './facingMarker'
import { createTokenTurns, stepTurns, syncTurn, type TokenTurns } from './tokenTurn'
import { previewTokenDrag } from './playerTokenDrag'
import { passoMaximoDaFicha, reachOutline } from '../lib/movementRules'
import { personalNoteAtScreen, type PersonalNote } from './personalNotes'
import { createPersonalNotesRenderer } from './drawPersonalNotes'
import { applyRoofCut } from './roofCut'
import type { EspelhoDaCamera } from './espelhoDaCamera'
import { rotuloDaFicha } from '../lib/encontroMarcado'
import { createRevisitMemory, observeRevisit } from './revisitChanges'
import { REVISIT_NOTE, REVISIT_PAD_PX, drawRevisitPulse } from './revisitPulse'
import { EMPTY_LAST_SEEN, LAST_SEEN_LAYER_LABEL, forgetExpired, lastSeenLabel, liveGhosts, rememberSnapshot, type LastSeenGhost, type LastSeenMemory } from './lastSeen'
import { estaCongelada } from '../regras/congelado'

/** Pedido de "leve a câmera até este ponto" (Minhas notas e os pontos conhecidos da aba Lugares). */
export interface FocusPointRequest {
  x: number
  y: number
  seq: number
}

/** BATALHA F2 (S4): onde uma ficha está na tela, em px da JANELA (o `clientX`/`clientY` do DOM), e o raio desenhado dela em px de tela. */
export interface FichaNaTela {
  x: number
  y: number
  raio: number
}

/** A consulta que o mapa entrega a quem monta (`onFichaNaTela`). `null` = a ficha não está desenhada agora (fora do recorte, escondida, mapa ainda montando). */
export type ConsultaDaFichaNaTela = (tokenId: string) => FichaNaTela | null

/** A consulta depois que o mapa desmonta: nenhuma ficha está desenhada. */
const NENHUMA_FICHA_NA_TELA: ConsultaDaFichaNaTela = () => null

interface PlayerViewProps {
  map: MapData
  vision: RegionPoint[][]
  /** Memória do que o jogador já viu; ausente = nada explorado além da visão atual. */
  explored?: Exploration
  /** Zonas ocultas ativas do mestre: pintadas de preto por cima da planta. */
  concealed?: RegionPoint[][]
  /** ZONA DE PERIGO: salas tomadas que o jogador enxerga agora (o host já recortou). */
  hazards?: readonly PlayerHazard[]
  /** GATILHO DE ÁREA: armadilhas/alarmes que o mestre revelou (o host já recortou). */
  gatilhos?: readonly PlayerAreaTrigger[]
  /** Cone pelo vão de prédio com teto: o telhado abre só aqui (`roofCut.ts`). */
  glimpses?: RegionPoint[][]
  /** Espiada pela porta aberta: o telhado desses prédios sai recortado pela visão de quem está no vão. */
  peek?: RoofPeek
  /** PORTAS POR ATRAVESSAR: portas com o outro lado ainda na névoa (o host já recortou); ganham um ponto claro. */
  porAtravessar?: readonly string[]
  /**
   * QUEDA DO ALCANCE (peça D das sombras, `snapshot.olhares`): o olhar das fichas dele.
   * Ausente = sem a queda (o escuro fica o de antes).
   */
  olhares?: readonly OlharDaVisao[]
  /**
   * CEGUEIRA (`snapshot.ondas`): onde está quem um olho cego dele sente e não vê — só a posição.
   * Ausente = nenhuma onda.
   */
  ondas?: readonly RegionPoint[]
  ownTokens: string[]
  /**
   * LUZ (Luz L4b): o período da cena DESTE jogador e a tinta dele
   * (`snapshot.luz`). Ausente ou `null` = dia, sem tinta: a tela sai igual à
   * de antes da Luz.
   */
  luz?: LuzDoJogador | null
  /** MODO BATALHA (B5): a cena está em batalha (`snapshot.batalha`); a grade de batalha aparece por cima do mapa. */
  batalha?: boolean
  /** L7 (MUR): as Muralhas de pé que o host mandou (`batalha.estado`): a prévia do passo dá a volta nelas, como o host. */
  muralhas?: readonly MuralhaDaZona[]
  /** L8 (ARM): as armadilhas que ele pode ver (`batalha.estado`), com o véu de perigo, na camada das Muralhas. */
  armadilhas?: readonly ArmadilhaParaJogador[]
  /**
   * BATALHA F1: a ficha da vez, quando ele a vê (o token da carta da vez em
   * `batalha.estado`). Ganha o anel da vez, que chega pulsando na troca e bate
   * de leve a cada 3 s enquanto a vez for dela. `null`/omitido = nenhuma.
   */
  vezTokenId?: string | null
  /**
   * CAMPO DE BATALHA (19/11): o lado, o anel de quem espera e o alvo de cada
   * ficha que ele vê (`campoDoJogador`, lib/batalha/marcasNoCampo.ts). `null`/omitido = fora da batalha.
   */
  campo?: CampoDaBatalha | null
  /**
   * CAMPO DE BATALHA: a ficha DELE que tem a vez e os blocos que sobram (o Mov da
   * vez menos o andado), para as casas claras de até onde dá para andar. `null` = nenhuma.
   */
  alcanceDaVez?: { tokenId: string; sobra: number } | null
  /**
   * BATALHA F3 (fatia J): onde o Judge está (`batalha.estado.judge`); `null`/
   * omitido = fora de batalha. Por cima das fichas e da névoa (Q7), virado
   * para a ficha da vez que ele vê; a vez que ele não vê não o vira (Q8).
   */
  judge?: JudgeNaCena | null
  /** BATALHA F3: o `seq` do último gesto do Judge na fila de efeitos (`ultimoGestoDoJudge`); subir = ergue a carta. */
  gestoDoJudge?: number | null
  /**
   * BATALHA F3 (fatia T): por tokenId, a imagem da forma ligada que vence a
   * foto da ficha (`batalha.estado.aparencias`), com o src JÁ PRONTO para
   * carregar (`resolverComBase(URL_DA_MIDIA_NA_SALA)` ou a embutida).
   * `null`/omitido = nenhuma. Referência estável: o mapa novo só quando muda.
   */
  fotoDaForma?: FotosDaForma | null
  /**
   * BATALHA F3 (fatia T, Q5): por tokenId, os selos das cartas que ele vê
   * (`batalha.estado.cartas[i].selos`), escritos acima do disco. `null`/omitido = nenhum.
   */
  selosNasFichas?: SelosNasFichas | null
  /**
   * BATALHA F2 (S4): recebe a consulta da posição de uma ficha na tela (pela
   * câmera de agora: segue arrasto, zoom e deslize), assim que o mapa monta, e
   * uma que só devolve `null` quando ele desmonta (a perda do WebGL remonta e
   * entrega outra). Quem monta guarda a consulta num ref — num `setState` a
   * função viraria atualizador — e a chama no quadro em que desenha (o corte
   * do golpe, o d20 da reação, o número do dano, a marca da mira).
   */
  onFichaNaTela?: (consulta: ConsultaDaFichaNaTela) => void
  /**
   * BATALHA F2 (S4): a MIRA armada. Com ela, o toque curto numa ficha (a dele
   * inclusive, para a habilidade em si mesmo) a escolhe como alvo em vez de
   * abrir o cartão ou arrastar; o toque fora de ficha não faz nada (nem pino,
   * nem porta, nem andar), e segurar não vira sinal. A câmera continua livre
   * (arrastar, pinça, roda). Ausente = o mapa de sempre.
   */
  aoEscolherFicha?: (tokenId: string) => void
  /** MODO BATALHA (B6): o caminho andado que o host deixou ele ver (`snapshot.caminhos`). Ausente = nenhum. */
  caminhos?: CaminhosDaBatalha
  /**
   * ENCONTRO MARCADO: fichas com a marca "esperando" (o nome ganha
   * "· esperando"). Já vem do recorte do mestre: só ficha que o jogador vê.
   */
  waitingTokens?: readonly string[]
  settings: PlayerViewSettings
  /** Token a centralizar. `focusSeq` muda a cada pedido, para repetir o mesmo token. */
  focusTokenId: string | null
  focusSeq: number
  /**
   * O pedido `focusSeq` veio do dedo ou do mouse: a câmera desliza até a ficha
   * em `RECENTER_MS`, e o jogador vê para que lado ela estava. Falso (veio do
   * teclado), a câmera salta: ação de teclado não espera animação.
   */
  focusAnimate?: boolean
  /**
   * ATALHO NA MESMA CENA: o pedido `focusSeq` é a chegada pelo atalho. A ficha
   * vai direto ao ponto do outro lado e a câmera salta junto. O mapa é o mesmo,
   * então o snapshot da chegada começou um deslize que levaria a ficha em linha
   * reta pela tela, por cima de parede e névoa. Manda sobre `focusAnimate`.
   */
  focusSnap?: boolean
  onMove: (tokenId: string, x: number, y: number) => void
  /** Sinais recebidos do mestre (inclui o eco dos próprios). */
  signals?: readonly SignalMark[]
  /** Botão "Sinalizar" ligado: o próximo toque no mapa vira sinal em vez de arrasto. */
  signalArmed?: boolean
  onSignal?: (x: number, y: number) => void
  /** Marcas "vamos para cá" que o host deixou ver (a própria inclusa). Ficam até o host trocar a lista. */
  destinations?: readonly DestinationMark[]
  /** Botão "Marcar destino" ligado: o próximo toque no mapa põe a marca em vez de arrastar. */
  destinationArmed?: boolean
  onDestination?: (x: number, y: number) => void
  /**
   * AÇÕES NO PONTO: o toque longo venceu em (`x`, `y`) de mundo, com o dedo em
   * (`screenX`, `screenY`) de tela (px da janela). Quem monta abre ali o menu
   * Sinalizar, "Andar até aqui" e "Chamar o mestre aqui" e decide
   * o sinal: com isto, o toque longo NÃO chama `onSignal`; sem isto, chama (o
   * sinal de sempre). Um gesto, um menu.
   */
  onLongPress?: (x: number, y: number, screenX: number, screenY: number) => void
  /** Qualquer toque no mapa: o menu do toque longo anterior fecha. */
  onMapPointerDown?: () => void
  /**
   * AURA DA FICHA: botão direito, ou toque longo parado (`SIGNAL_LONG_PRESS_MS`),
   * na PRÓPRIA ficha que tem aura: quem monta abre o menu dela ("Aura: ligada /
   * desligada") no ponto, em px da janela. Ausente = sem menu (a tela da mesa).
   */
  onMenuDaFicha?: (tokenId: string, screenX: number, screenY: number) => void
  /**
   * Botão "Medir" ligado: arrastar no mapa mede a distância em vez de mover a
   * câmera. A medida é só desta tela — nada vai pelo socket.
   */
  measureArmed?: boolean
  /**
   * A medida ficou solta na tela (o dedo saiu, com início e fim diferentes):
   * os dois pontos em px de mundo, para o "Mostrar a…". `null` quando ela sai
   * ou quando um toque novo começa outra. Só chama quando muda.
   */
  onMeasureSettle?: (points: RegionPoint[] | null) => void
  /** Caminho que um colega mostrou com a régua: tracejado na cor dele, com a etiqueta "caminho do …". */
  sharedRoute?: SharedRoute
  /** MODO BATALHA (B6): a peça do Medir em batalha (Medir, Círculo, Cone ou Visão). Fora da batalha só vale a régua. */
  ferramenta?: FerramentaDeMedida
  /**
   * COMPARTILHAR COM O MESTRE (B6): a medida ao vivo como vai ao mestre (no
   * arrasto e enquanto fica na tela), ou `null` quando some ou fica vazia. Só
   * chama quando muda; quem decide se manda é a tela de cima (o interruptor).
   */
  onMedidaMudou?: (medida: MedidaCompartilhada | null) => void
  /** Toque curto numa porta: pede ao mestre para abrir/fechar (o mestre valida). */
  onDoorToggle?: (wallId: string) => void
  /** Toque curto num pino: abre o cartão do ponto de interesse. */
  onPinOpen?: (pinId: string) => void
  /** Toque curto numa ficha ALHEIA: abre o cartão dela, com as ações que viram pedido ao mestre. */
  onTokenOpen?: (tokenId: string) => void
  /** ITEM NO MAPA: toque curto na imagem de um item no chão abre o cartão do item. Ausente = a imagem não é tocável. */
  onItemNoChaoOpen?: (propId: string) => void
  /**
   * BAÚ, CAIXA E BARRIL (15/11/2026): toque curto num objeto que se abre
   * (`Prop.abrivel === 'fechado'`) pede ao mestre o minigame dele. Ausente = o objeto não é tocável.
   */
  onObjetoAbrir?: (propId: string) => void
  /**
   * JOGOS DE MESA (F6): toque curto numa mesa de jogo (`ehMesaDeJogo`) pede ao
   * host a oferta dela ("Jogar nesta mesa"). Ausente = a mesa não é tocável.
   */
  onMesaTocar?: (propId: string) => void
  /**
   * Toque curto onde há MAIS DE UM pino (cravados no mesmo ponto, ou colados
   * dentro da folga do dedo): os ids, do mais perto ao mais longe, para o
   * jogador escolher. Ausente = abre o mais perto, como `onPinOpen`.
   */
  onPinsChoose?: (pinIds: string[]) => void
  /** Toque curto no nome de uma Sala cujo texto já chegou: reabre o texto da sala. */
  onRoomOpen?: (regionId: string) => void
  /**
   * CLICAR PARA ANDAR: clique simples e parado do MOUSE no chão vazio (sem
   * pino, bilhete, ficha, item, porta nem nome de Sala), em px de mundo. O
   * toque do dedo não chama (só PC nesta fatia). Ausente = o clique não faz nada.
   */
  onFloorClick?: (x: number, y: number) => void
  /** CLICAR PARA ANDAR: onde a caminhada em curso termina (a marca no chão); `null`/ausente = sem caminhada. */
  destinoDaCaminhada?: { x: number; y: number } | null
  /** BILHETE NO LUGAR: toque curto num bilhete deixado no chão abre o cartão dele. */
  onMarkOpen?: (markId: string) => void
  /**
   * DOCUMENTOS: toque curto num papel no chão (`MapData.papeisNoChao`, o recorte
   * do host). `naTela` = o retângulo do papel em px da janela (a leitura abre
   * dele). Ausente = o papel não é tocável.
   */
  onPapelTocar?: (papelId: string, naTela: RetanguloNaTela) => void
  /** Rastro do laser do mestre; o ticker esmaece cada ponto pela idade. */
  laser?: LaserTrail
  /**
   * Botão "Laser" ligado: segurar e arrastar no mapa aponta (em vez de mover
   * a câmera). O rastro aparece aqui na hora e sai por `onLaserMove`.
   */
  laserArmed?: boolean
  /** Cor do próprio laser (`#rrggbb`): a da ficha, a mesma que os outros veem. */
  ownLaserColor?: string
  /** Ponto do próprio laser, em px de mundo. */
  onLaserMove?: (x: number, y: number) => void
  /** Soltou (ou desligou o modo no meio): fim do gesto. */
  onLaserEnd?: () => void
  /** Lasers dos outros jogadores da cena. */
  playerLasers?: readonly RemoteLaser[]
  /**
   * Caixas da interface que flutuam sobre o mapa (o painel do jogador), em px
   * da JANELA, lidas na hora: a câmera põe a própria ficha no centro do que
   * elas deixam livre, e nunca faz a ficha nascer debaixo delas.
   */
  focusObstacles?: () => Bounds[]
  /**
   * ANOTAÇÕES PESSOAIS desta cena (só deste aparelho): quadradinho com o
   * texto, em tamanho fixo de tela. Toque longo em cima de uma chama
   * `onNoteLongPress` (apagar) no lugar do sinal e do menu do ponto.
   */
  personalNotes?: readonly PersonalNote[]
  onNoteLongPress?: (noteId: string) => void
  /** Botão "Anotar" ligado: o próximo toque no mapa marca onde vai a nota, em vez de arrastar. */
  noteArmed?: boolean
  onNotePlace?: (x: number, y: number) => void
  /** Ponto (px de mundo) a centralizar, como `focusTokenId`; `seq` novo = um pedido novo. */
  focusPoint?: FocusPointRequest | null
  /** Degrau pedido pelos botões + e − (`PlayerZoomControls`): `seq` novo = um degrau, em volta do centro da tela. */
  zoomStep?: ZoomStepRequest
  /** Chegou ao zoom máximo ou mínimo, ou saiu dele: os botões mostram o que ainda dá para fazer. */
  onZoomLimitsChange?: (limits: ZoomLimits) => void
  /**
   * MODO OLHAR da Visão de jogador (o mestre só olha a tela do jogador): a
   * câmera continua livre — arrastar, pinça e roda —, mas nenhum toque vira
   * ação. Pegar a própria ficha, tocar em porta, pino, bilhete, ficha alheia
   * ou nome de Sala, segurar no mapa e o Alt+clique chamam isto em vez de
   * agir. Ausente = o jogador.
   */
  onAcaoNoOlhar?: () => void
  /**
   * Chave da CHEGADA: muda quando o jogador vai a outro lugar (viagem, "o
   * mestre levou você", outro andar ao vivo), e a troca do mapa ganha o véu.
   * Olhar a memória de outro andar pelas abas troca o mapa sem mudar a chave:
   * a aba troca na hora pelas setas do teclado, e véu em ação de teclado é
   * atraso. A chegada que não troca o mapa na tela (ao andar cuja memória ele
   * já olhava) fica sem véu, mas conta: a troca de aba seguinte não toca o véu
   * dela. Ausente, vale o id do mapa.
   */
  arrivalKey?: string
  /**
   * TERRENO ALTO (`lib/terrenoAlto.ts`): esta tela é a VISTA DO PISO DE BAIXO,
   * por trás da tela do jogador que está em cima: só desenha (nenhum toque,
   * nenhum rótulo, nenhuma sonda), com o `filtro` CSS da altura (borrado e
   * escurecido), e segue a câmera de `espelhoDaCamera`. Ausente = a tela de sempre.
   */
  vistaDeBaixo?: { filtro: string }
  /**
   * TERRENO ALTO: a câmera repetida entre a tela de cima (publica) e a vista
   * do piso de baixo (segue, com `vistaDeBaixo`). Referência estável. Ausente = câmera só desta tela.
   */
  espelhoDaCamera?: EspelhoDaCamera
  /** TERRENO ALTO: fundo do canvas e do mapa transparentes, para a vista do piso de baixo aparecer por trás. */
  fundoTransparente?: boolean
  /**
   * TERRENO ALTO: as fichas do piso de cima que ele vê daqui (`snapshot.alto.acima`).
   * Só desenhadas, com as do recorte: nenhuma conta de passo (prévia, casa ocupada) as vê.
   */
  fichasDeCima?: readonly Token[]
}

/** TERRENO ALTO: referência estável para "nenhuma ficha do piso de cima". */
const SEM_FICHAS_DE_CIMA: readonly Token[] = []

const RASTER_SAMPLES = 4
const FIT_MARGIN = 24
/** Distância do rótulo da régua até a ponta, em px de tela: não cobre o próprio dedo/cursor. */
const MEASURE_LABEL_OFFSET_PX = 12
/** Fundo do mapa, igual ao do canvas do editor. */
const MAP_BACKGROUND = 0x2b2b2b

/** Movimento reduzido no sistema: a ficha vai direto ao ponto novo, sem deslizar. */
function prefersReducedMotion(): boolean {
  return window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false
}
const MAP_BACKGROUND_RGB: Rgb = [0x2b, 0x2b, 0x2b]
/** Fora do retângulo do mapa: mais escuro que o fundo, para a borda do mapa ler. */
const OUTSIDE_BACKGROUND = 0x111111

/**
 * TERRENO ALTO: o fundo do canvas, opaco (o de sempre) ou transparente (a tela de cima, com a vista do piso
 * de baixo por trás). Transparente é PRETO com alfa 0: o Pixi limpa com a cor sem multiplicar pelo alfa, e o
 * cinza de fora com alfa 0 somava 17 a cada canal da vista de baixo (o canvas é de alfa pré-multiplicado).
 * O multiply também passa a guardar o alfa (`multiplySemTamparOFundo`). Opaco: tudo como antes.
 */
function aplicarFundoDoCanvas(renderer: Renderer, transparente: boolean): void {
  renderer.background.color = transparente ? 0x000000 : OUTSIDE_BACKGROUND
  renderer.background.alpha = transparente ? 0 : 1
  multiplySemTamparOFundo(renderer, transparente)
}
export const OWN_TOKEN_COLOR = 0x3b82f6
export const OWN_TOKEN_CSS = `#${OWN_TOKEN_COLOR.toString(16).padStart(6, '0')}`
const OTHER_TOKEN_COLOR = 0x9ca3af
const TOKEN_OUTLINE = 0xffffff
const LABEL_FONT_SIZE = 12
const DEFAULT_FLOOR: Rgb = [200, 200, 200]
/** Destaque da porta que o token alcança: sem ele ninguém descobre que dá para tocar na porta. */
const DOOR_HINT_COLOR = 0xe8c170
const DOOR_HINT_ALPHA = 0.45
const DOOR_HINT_WIDTH_PX = 10
/** Raio do toque na porta, em px de TELA: dedo em celular erra por alguns px. */
const DOOR_TAP_TOLERANCE_PX = 18
const HEX_COLOR = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i

/** O objeto ganha a silhueta chapada: nem o item no chão com imagem, nem a estrela do item (o desenho deles é outro). */
function temSilhueta(prop: Prop): boolean {
  return prop.item?.imagem === undefined && !ehEstrelaDeItem(prop)
}

// `pointerId`: o dedo (ou mouse) dono do gesto. Com dois dedos na tela, o
// passo e o soltar do OUTRO dedo não mexem neste gesto.
type Drag =
  // `startX`/`startY`: onde o gesto começou — se ele terminar sem andar, é um toque (porta), não um arrasto de câmera.
  // `canTap` falso: o dedo que sobrou de uma pinça. Arrasta a câmera, mas soltá-lo não abre porta nem pino.
  | { kind: 'pan'; pointerId: number; lastX: number; lastY: number; startX: number; startY: number; canTap: boolean }
  // `origin`: onde a ficha estava ao começar (de onde se contam os quadrados);
  // `reach`: contorno do alcance em px de mundo, calculado uma vez por gesto
  // (`null` na cena sem passo máximo); `label`: "N quadrados" ou nada.
  // `screenStart`/`screenLast`: o dedo em px de TELA — soltar sem andar em cima de um pino é toque no pino, não arrasto.
  // `screenX`/`screenY`: onde o dedo está agora — a borda rola o mapa com o dedo parado, e a ficha
  // continua sob ele. `edgeArmed`: o dedo já andou mais que a tremida de um toque (pegar a ficha que
  // está na faixa da borda não rola nada). `edgeAt`: quadro anterior da rolagem; `null` = nenhum ainda.
  | {
      kind: 'token'
      pointerId: number
      tokenId: string
      offsetX: number
      offsetY: number
      x: number
      y: number
      origin: Point
      reach: Point[] | null
      label: string | null
      /** MODO BATALHA (B6): o caminho da prévia (centros das casas, px de mundo); `null` fora da batalha ou sem caminho. */
      caminho: Point[] | null
      /** MODO BATALHA: a casa pedida da última prévia — a conta só refaz quando o dedo muda de casa. */
      previaChave: string | null
      screenStart: Point
      screenLast: Point
      startX: number
      startY: number
      screenX: number
      screenY: number
      edgeArmed: boolean
      edgeAt: number | null
    }
  // Régua do jogador: o ponto vive em `scene.measure`, aqui só se marca que o gesto é dela.
  // `before`: a medida de antes do toque, que volta se o toque virar pinça.
  | { kind: 'measure'; pointerId: number; before: PlayerMeasureState }
  // Laser do jogador: o rastro vive em `scene.ownLaser`.
  | { kind: 'laser'; pointerId: number }

function safeRgb(hex: string | null, fallback: Rgb): Rgb {
  return hex && HEX_COLOR.test(hex) ? hexToRgb(hex) : fallback
}

/** Sem Chão Liso desenhado (modo imagem, Salas escondidas): a mesma lista vazia, para o entorno da água ficar guardado. */
const SEM_CHAO_DA_AGUA: readonly FloorPiece[] = []

function isRasterMode(map: MapData): boolean {
  return map.floorStyle.renderMode === 'raster'
}

/** Chave do chão: snapshot novo chega como objeto novo, então a igualdade é por conteúdo. */
function floorKey(map: MapData): string {
  return JSON.stringify([map.width, map.height, map.grid, map.floor, map.lines, map.markers, map.floorStyle, map.hiddenLayers])
}

/**
 * Chave por conteúdo de uma camada, atrás de um portão por referência
 * (`contentChanged`). `refs`: os campos crus do mapa na última olhada; `key`:
 * o conteúdo do último desenho (`null` = nenhum ainda).
 */
/** DOCUMENTOS: o papel no chão ocupa ~0,6 casa (`pixi/drawDocumentos.ts`); o toque vale até a borda dele. */
const RAIO_DO_PAPEL_EM_CASAS = 0.32
const SEM_PAPEIS: readonly PapelNoChao[] = []

interface ContentKey {
  refs: readonly unknown[] | null
  key: string | null
}

function emptyContentKey(): ContentKey {
  return { refs: null, key: null }
}

/** Mesmos itens, um a um, por `===`: referência para lista e objeto, valor para número e texto. */
function sameRefs(previous: readonly unknown[] | null, next: readonly unknown[]): boolean {
  return previous !== null && previous.length === next.length && previous.every((value, i) => value === next[i])
}

/**
 * PORTÃO POR REFERÊNCIA antes do `JSON.stringify`. O patch do mestre mantém a
 * MESMA referência em todo campo do mapa que não mudou (`applyMapPatch`, em
 * `net/viewPatch.ts`), e nada na tela do jogador muta o mapa no lugar: com os
 * campos crus iguais aos da última olhada, o conteúdo é o mesmo. Serializar a
 * planta inteira (paredes, salas, chão) a cada passo de ficha só para descobrir
 * isso era o tranco do passo numa cena grande. Campo novo (snapshot inteiro,
 * camada escondida, o mestre editando) cai na chave por conteúdo de sempre, a
 * rede de segurança: mesmo conteúdo em listas novas, nada a redesenhar.
 *
 * `refs` são os campos CRUS do mapa de que a chave depende, nunca a lista
 * filtrada (`visibleWalls` devolve uma lista nova a cada chamada) — e todos
 * eles: faltar um deixaria a camada velha na tela. `true` = o conteúdo mudou
 * desde o último desenho: redesenhe.
 */
function contentChanged(memo: ContentKey, refs: readonly unknown[], buildKey: () => string): boolean {
  if (sameRefs(memo.refs, refs)) return false
  memo.refs = refs
  const key = buildKey()
  if (key === memo.key) return false
  memo.key = key
  return true
}

function rasterizeMap(map: MapData): Texture | null {
  const width = Math.round(map.width * map.grid)
  const height = Math.round(map.height * map.grid)
  if (width <= 0 || height <= 0) return null
  const style = map.floorStyle
  const hidden = map.hiddenLayers
  const rgba = rasterizeMinimap(
    {
      originX: 0,
      originY: 0,
      width,
      height,
      floor: !hidden.includes('salas') && map.floor.length > 0 ? compileFloor(map.floor) : null,
      lines: hidden.includes('paredes') ? [] : map.lines,
      markers: hidden.includes('portas') ? [] : map.markers,
    },
    {
      // Mesmo fundo do mapa: com preto aqui o chão explorado lia como névoa.
      background: MAP_BACKGROUND_RGB,
      floor: safeRgb(style.fillColor, DEFAULT_FLOOR),
      stroke: style.strokeColor && HEX_COLOR.test(style.strokeColor) ? hexToRgb(style.strokeColor) : null,
      strokeAlpha: style.strokeAlpha ?? 1,
      strokeWidth: style.strokeWidth,
      lineAlpha: style.lineAlpha ?? 1,
      samples: RASTER_SAMPLES,
      pattern: 'analytic',
    },
  )
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext('2d')
  if (!ctx) return null
  ctx.putImageData(new ImageData(rgba, width, height), 0, 0)
  return Texture.from(canvas)
}

/** Paredes visíveis ao jogador, respeitando as camadas ocultas do mestre (mesma regra do raster). */
function visibleWalls(map: MapData): Wall[] {
  return wallsOnVisibleLayers(map.walls, map.hiddenLayers)
}

/**
 * O que barra a luz (paredes que o jogador enxerga + borda do chão), o mesmo
 * para o halo e para o mapa de luz (Luz L4b). Memorizado pela revisão de
 * paredes, chão e camadas: contornar o chão da cena inteira é a parte cara, e
 * a troca de período (que refaz o mapa de luz) não muda nada disso.
 */
function obstaculosDasLuzes(scene: Pick<Scene, 'revisaoDosObstaculos' | 'obstaculosDasLuzes'>, map: MapData): Segment[] {
  // O chão que LIMITA (`chaoQueLimita`): o mestre trocar o "Fora do Chão" da cena refaz os obstáculos.
  // CONSTRUÇÕES (12/11/2026): a construção que tapa a visão (a que ele recebe) segura a luz; os objetos entram na revisão.
  const revisao = scene.revisaoDosObstaculos.de([map.walls, chaoQueLimita(map), map.hiddenLayers, map.props])
  if (scene.obstaculosDasLuzes !== null && scene.obstaculosDasLuzes.revisao === revisao) return scene.obstaculosDasLuzes.segmentos
  const segmentos = visionSegments({ ...map, walls: visibleWalls(map) })
  scene.obstaculosDasLuzes = { revisao, segmentos }
  return segmentos
}

function wallsOnVisibleLayers(walls: readonly Wall[], hidden: MapData['hiddenLayers']): Wall[] {
  return walls.filter((w) => (w.door === null ? !hidden.includes('paredes') : !hidden.includes('portas')))
}

/** Grade inteira do mapa: o viewport é o próprio retângulo do mapa, e a máscara (silhueta do piso) corta o resto.
 *  Quadrada com `pixel`: traço de `lineWidth` px de tela no pixel físico inteiro. */
function drawPlayerGrid(g: Graphics, map: MapData, pixel: PixelGrid): void {
  g.clear()
  const viewport = { left: 0, top: 0, right: map.width * map.grid, bottom: map.height * map.grid }
  if (map.gridShape === 'hex') {
    drawHexGrid(g, computeVisibleHexCenters(map.grid, viewport), map.grid, map.gridSettings)
  } else if (map.gridShape === 'triangle') {
    drawTriGrid(g, computeVisibleTriEdges(map.grid, viewport), map.gridSettings)
  } else {
    drawGrid(g, computeAlignedGridLines(map.grid, map.gridOffset ?? { x: 0, y: 0 }, viewport), viewport, map.gridSettings, pixel)
  }
}

interface TokenView {
  wrapper: Container
  body: Graphics
  /** Foto do token, recortada no círculo por `photoMask`; invisível quando o token não tem foto. */
  photo: Sprite
  photoMask: Graphics
  /** Aro de dono (ownerMarker.ts): só na ficha do próprio jogador, com espessura de TELA. */
  ring: Graphics
  /** Raio do disco em px de mundo e se a ficha é do jogador: o aro se refaz no zoom sem o token à mão. */
  radius: number
  own: boolean
  /** Raio e zoom do aro desenhado por último; `null` = sem aro. */
  ringKey: string | null
  /** Cor do aro de COMPANHEIRO (ficha de outro jogador, `companionMarker.ts`); `null` = NPC ou a própria ficha. */
  companionColor: number | null
  /** "Caio (jogador)" embaixo do nome do personagem; vazio e escondido fora da ficha de companheiro. */
  companionLabel: Text
  /** Bico da frente (facingMarker.ts), acima do aro e abaixo do nome; vazio e escondido na ficha sem frente. */
  facingNib: Graphics
  /** Para onde a ficha olha, em radianos (`tokenFacing`); `null` = sem frente. O ângulo DESENHADO é `facingNib.rotation`. */
  facing: number | null
  /** Raio, dono e zoom do bico desenhado por último; `null` = sem bico. */
  facingKey: string | null
  /** Barra de vida sob o disco, o mesmo desenho do mestre (`pixi/drawTokenHealth.ts`).
   *  Só chega vida que o mestre deixou os jogadores verem (`lib/fogFilter.ts`). */
  bar: Graphics
  /** Há barra de vida: o nome desce para baixo dela (`tokenLabelTop`), com ou sem bico. */
  hasHealth: boolean
  label: Text
  /** Marcas de condição que o mestre pôs na ficha (mesmo desenho do editor, `pixi/drawTokenConditions.ts`). */
  marks: Graphics
  /** Balão do guarda (?, !) — só chega a marca, nunca o cone (`lib/fogFilter.ts`). */
  alert: Graphics
  /** Cadeado da ficha que o mestre segura (`pixi/drawTokenLock.ts`) — só na PRÓPRIA ficha. */
  lock: Graphics
  /** Floco da ficha que o mestre congelou (`pixi/drawTokenFrozen.ts`) — só na PRÓPRIA ficha, no canto do cadeado. */
  frost: Graphics
  key: string
  /**
   * MAPA DE CONTINENTE: a cor do pino (`Token.pino`, que só o recorte escreve);
   * `null` = ficha de sempre. Com pino, o disco, a foto, o aro, o bico, a vida,
   * as marcas e o nome da ficha somem: só o pino, com o nome dele embaixo.
   */
  pino: string | null
  /** O pino (`pixi/vistaDoMarcador.ts`): nasce na primeira vez que a ficha vira pino e só se esconde depois. */
  marcador: VistaDoMarcador | null
  /** BATALHA F3: os selos ("ATORDOADO 2") acima do disco. Nasce na primeira vez que a ficha ganha selo e depois só se esvazia. */
  selos: Text | null
  /** Referência já carregada em `photo` (a foto ou a imagem da forma): sem isto, todo snapshot recarregaria a mesma foto. */
  loadedPhoto: string | null
  /** Contador do carregamento em curso — o mesmo guard de pixi/tokensRenderer.ts, para a foto antiga não vencer a nova. */
  loadSeq: number
}

function tokenRadius(token: Pick<Token, 'size'>, grid: number): number {
  return Math.max((grid / 2) * token.size, 4)
}

/** Altura da linha do nome da ficha, em múltiplos da fonte: as letras e o contorno escuro em volta delas. */
const TOKEN_LABEL_LINE_PER_FONT = 1.5

/**
 * O que cada ficha à vista ocupa no mapa — o disco e a faixa do nome embaixo
 * dele —, para o nome da sala sair de baixo dela (`pixi/drawRoomNames.ts`). A
 * faixa do nome vai de onde ele começa sem frente até onde termina com frente
 * (o bico empurra o nome para baixo), medida no zoom 1: é a régua sem
 * compensação de zoom que escolhe o lugar do nome, que assim não anda enquanto
 * o jogador dá zoom. Desenho e toque usam esta mesma lista.
 */
function roomLabelObstacles(map: MapData): LabelObstacle[] {
  return map.tokens.flatMap((token) => {
    const radius = tokenRadius(token, map.grid)
    // O mesmo topo do nome que `syncFacingNib` usa: abaixo da barra de vida quando ela existe.
    const nameTop = tokenLabelTop(radius, readTokenHealth(token.health) !== null)
    return tokenLabelObstacles({
      x: token.x,
      y: token.y,
      radius,
      name: token.name,
      nameFontSize: LABEL_FONT_SIZE,
      nameTop,
      nameBottom: Math.max(facingLabelOffset(radius, 1, true), nameTop) + LABEL_FONT_SIZE * TOKEN_LABEL_LINE_PER_FONT,
    })
  })
}

/**
 * Atualiza no lugar: nunca destrói `Text`, que em Pixi 8.20 quebra em
 * TexturePool.returnTexture. Só a GEOMETRIA (círculo chapado ou moldura +
 * máscara da foto, e as marcas de condição); a textura chega depois e é
 * assunto de `syncTokenPhoto`. Exportada para o teste da condição na ficha.
 * `forma`: BATALHA F3 — a imagem da forma que vence a foto (e o disco); `null` = a de sempre.
 */
export function paintTokenView(view: TokenView, token: Token, grid: number, own: boolean, waiting = false, forma: string | null = null): void {
  const radius = tokenRadius(token, grid)
  // MAPA DE CONTINENTE: o recorte só põe `pino` em ficha de jogador numa cena Continente.
  const pino = typeof token.pino === 'string' ? token.pino : null
  view.pino = pino
  if (pino !== null) {
    paintMarcadorView(view, token, pino, own, radius)
    return
  }
  if (view.marcador !== null) view.marcador.raiz.visible = false
  // A cor que o MESTRE deu à ficha vale aqui também: a separação entre aliado
  // e inimigo não serve de nada se só o mestre a enxerga. Sem cor escolhida,
  // o azul do dono e o cinza dos outros de sempre — tela idêntica à de antes.
  const chosen = parseHexColor(token.color)
  const color = chosen ?? (own ? OWN_TOKEN_COLOR : OTHER_TOKEN_COLOR)
  // "Este é o seu" é o aro BRANCO de fora (`syncOwnerRing`), em qualquer cor
  // de ficha e nos dois ramos (disco e foto): o aro azul de antes sumia numa
  // ficha azul. A ficha dos outros segue com o contorno branco fino.
  view.radius = radius
  view.own = own
  view.body.clear()
  if (forma === null && tokenPhotoRef(token) === null) {
    view.photo.visible = false
    view.body.circle(0, 0, radius).fill({ color })
    if (!own) view.body.stroke({ width: 2, color: TOKEN_OUTLINE })
  } else {
    // Só referência auto-contida chega aqui: lib/fogFilter.ts apaga o caminho
    // do disco do mestre antes de o mapa sair da máquina dele.
    const photoRadius = Math.max(1, radius - TOKEN_FRAME_WIDTH)
    view.photoMask.clear().circle(0, 0, photoRadius).fill({ color: 0xffffff })
    view.photo.visible = true
    fitPhotoSprite(view.photo, photoRadius)
    // Moldura da cor do dono: com a foto ocupando o disco, é ela que continua
    // dizendo qual token é o seu sem depender do nome estar ligado.
    view.body
      .circle(0, 0, radius - TOKEN_FRAME_WIDTH / 2)
      .stroke({ width: TOKEN_FRAME_WIDTH, color: chosen ?? (own ? TOKEN_FRAME_COLOR : OTHER_TOKEN_COLOR) })
  }
  // Barra de vida: a mesma do mestre, e o nome desce para baixo dela.
  const health = readTokenHealth(token.health)
  drawTokenHealthBar(view.bar, radius, health)
  // A condição que o mestre marcou chega junto com a ficha (o recorte de
  // lib/fogFilter.ts só deixa passar ficha que este jogador pode ver).
  drawTokenConditions(view.marks, tokenConditionsOf(token), radius, grid, condicoesPropriasOf(token))
  // OLHOS DO GUARDA: a marca que o recorte pôs no guarda que este jogador vê.
  drawWatchAlert(view.alert, watchAlertOf(token), radius)
  // FICHA SEGURADA PELO MESTRE: o cadeado diz por que ela não anda antes do arrasto.
  drawTokenLock(view.lock, ownLocked(token, own), radius)
  // CONGELAR FICHA: o floco diz o mesmo da ficha congelada (o cadeado, que segura mais, vence o canto).
  drawTokenFrozen(view.frost, ownFrozen(token, own), radius)
  view.hasHealth = health !== null
  // Só o texto: onde o nome fica depende do bico, da barra e do zoom (`syncFacingNib`).
  // ENCONTRO MARCADO: a marca "esperando" vai no próprio nome — o mapa fica o
  // minimapa limpo de sempre, sem ícone novo por cima da ficha.
  view.label.text = rotuloDaFicha(token.name, waiting)
  paintCompanion(view, own ? undefined : token.companion)
}

/**
 * MAPA DE CONTINENTE: a ficha vira o pino. Os desenhos da ficha de sempre se
 * esvaziam (nunca se destroem: `Text` destruído derruba o Pixi 8.20); o aro, o
 * bico e o nome somem pelas funções de zoom, que leem `view.pino`.
 */
function paintMarcadorView(view: TokenView, token: Token, cor: string, own: boolean, radius: number): void {
  view.radius = radius
  view.own = own
  view.body.clear()
  view.photo.visible = false
  drawTokenHealthBar(view.bar, radius, null)
  view.hasHealth = false
  drawTokenConditions(view.marks, [], radius, 0)
  drawWatchAlert(view.alert, null, radius)
  drawTokenLock(view.lock, false, radius)
  drawTokenFrozen(view.frost, false, radius)
  paintCompanion(view, undefined)
  // BATALHA F3: o pino não leva selo, como não leva vida.
  if (view.selos !== null) pintarTextoDosSelos(view.selos, '', radius, 1)
  view.label.text = token.name
  let marcador = view.marcador
  if (marcador === null) {
    marcador = criarVistaDoMarcador(faseDoMarcador(token.id))
    view.wrapper.addChild(marcador.raiz)
    view.marcador = marcador
  }
  marcador.raiz.visible = true
  pintarVistaDoMarcador(marcador, cor, token.name)
  // Já na pose parada: o quadro seguinte (`girarMarcadores`) a põe para girar.
  posarVistaDoMarcador(marcador, performance.now(), true)
}

/**
 * Um quadro do pino girando na tela do jogador. Sem pino à vista (cena Normal)
 * sai na primeira linha: nada de custo por quadro. Com "Reduzir movimento", a
 * pirâmide fica parada na pose que a pintura já desenhou. Só a pirâmide é
 * refeita (`posarVistaDoMarcador`). A ficha que sumiu ou ficou escondida sai do
 * conjunto aqui também: o laço de fichas já a tira, e isto garante que um
 * conjunto esquecido nunca anime o que não está na tela.
 */
export function girarMarcadores(
  views: ReadonlyMap<string, Pick<TokenView, 'wrapper' | 'marcador'>>,
  marcadores: Set<string>,
  now: number,
  reduzido: boolean,
): void {
  if (marcadores.size === 0 || reduzido) return
  for (const id of marcadores) {
    const view = views.get(id)
    if (view === undefined || view.marcador === null || !view.wrapper.visible) {
      marcadores.delete(id)
      continue
    }
    posarVistaDoMarcador(view.marcador, now, false)
  }
}

/**
 * MARCA DE COMPANHEIRO: a ficha de outro jogador ganha o aro na cor dele e o
 * nome dele embaixo do nome do personagem. Cor fora de `#rrggbb` fica sem aro
 * (a etiqueta continua dizendo de quem é); `Text` nunca é destruído, só esvazia.
 */
function paintCompanion(view: TokenView, companion: TokenCompanion | undefined): void {
  view.companionColor = companion === undefined ? null : parseHexColor(companion.color)
  view.companionLabel.text = companion === undefined ? '' : companionLabelText(companion)
  view.companionLabel.style.fill = view.companionColor ?? TOKEN_NAME_FILL_COLOR
}

/** Aro de dono (ou de companheiro) no zoom atual; só refaz quando raio, dono, cor ou zoom mudam. */
export function syncOwnerRing(view: TokenView, cameraScale: number): void {
  // O pino não leva aro: a cor dele já diz de quem é.
  const key =
    view.pino !== null
      ? null
      : view.own
        ? `${view.radius}@${cameraScale}`
        : view.companionColor !== null
          ? `${view.radius}@${cameraScale}@${view.companionColor}`
          : null
  if (key === view.ringKey) return
  view.ringKey = key
  if (key === null) view.ring.clear()
  else if (view.own) drawOwnerRing(view.ring, view.radius, cameraScale)
  else if (view.companionColor !== null) drawCompanionRing(view.ring, view.radius, cameraScale, view.companionColor)
}

/** A etiqueta do companheiro segue o nome: mesmo tamanho, mesma visibilidade, logo abaixo dele. */
function placeCompanionLabel(view: TokenView): void {
  const { label, companionLabel } = view
  companionLabel.visible = label.visible && companionLabel.text !== ''
  companionLabel.scale.copyFrom(label.scale)
  companionLabel.position.set(label.position.x, label.position.y + (label.text === '' ? 0 : label.height))
}

/**
 * NOMES ENCOSTADOS (caça 12/11, P32): a mesma regra do editor (`lib/nomesEncostados.ts`), para o nome de uma
 * ficha não cair em cima do da vizinha. Roda depois de `syncFacingNib` pôr cada nome no lugar dele (o ponto de
 * partida, refeito a cada chamada) e leva junto o nome do companheiro. Pela posição final da ficha: o deslize em
 * curso não conta, como no editor.
 */
function separarNomesDasFichas(tokenViews: ReadonlyMap<string, TokenView>, tokens: readonly Token[]): void {
  const vistas: TokenView[] = []
  const nomes: NomeNoMapa[] = []
  for (const token of tokens) {
    const view = tokenViews.get(token.id)
    if (view === undefined || !view.wrapper.visible || view.pino !== null || !view.label.visible || view.label.text === '') continue
    const comCompanheiro = view.companionLabel.visible
    const texto = comCompanheiro && view.companionLabel.text.length > view.label.text.length ? view.companionLabel.text : view.label.text
    vistas.push(view)
    nomes.push({ x: token.x, topo: token.y + view.label.position.y, texto, fonte: LABEL_FONT_SIZE * view.label.scale.y, linhas: comCompanheiro ? 2 : 1, tamanho: token.size })
  }
  descidaDosNomes(nomes).forEach((descida, i) => {
    if (descida === 0) return
    vistas[i].label.position.y += descida
    placeCompanionLabel(vistas[i])
  })
}

/**
 * Bico da frente e posição do nome no zoom atual. O bico só se redesenha
 * quando raio, dono ou zoom mudam: virar a ficha mexe só em `rotation`.
 */
function syncFacingNib(view: TokenView, cameraScale: number): void {
  // O pino não tem frente: o bico some com o disco.
  const faced = view.facing !== null && view.pino === null
  view.facingNib.visible = faced
  // Com frente, o nome desce para fora do alcance do bico, em qualquer direção:
  // assim o bico virado para baixo nunca entra nas letras, e o nome não pula
  // quando o mestre vira a ficha.
  // Com barra de vida, o nome fica abaixo dela também (`tokenLabelTop`).
  const belowBar = tokenLabelTop(view.radius, view.hasHealth)
  view.label.position.set(0, faced ? Math.max(facingLabelOffset(view.radius, cameraScale, view.own), belowBar) : belowBar)
  const key = faced ? `${view.radius}@${cameraScale}@${view.own}` : null
  if (key === view.facingKey) return
  view.facingKey = key
  if (key === null) view.facingNib.clear()
  else drawFacingNib(view.facingNib, view.radius, cameraScale, view.own)
}

interface FacingSync {
  /** Ângulo que o bico tinha na tela antes deste snapshot; `null` = não estava na tela. */
  shown: number | null
  now: number
  /** `false` = vai direto à frente nova (troca de cena, movimento reduzido). */
  animate: boolean
  cameraScale: number
}

/**
 * Frente da ficha vinda do mapa: o bico gira até ela (`tokenTurn.ts`), ou
 * some quando a ficha não tem frente. O recorte do mestre já tirou do pacote
 * toda ficha que este jogador não enxerga, então todo bico desenhado aqui é de
 * ficha que ele pode ver.
 */
export function syncFacing(view: TokenView, token: Token, turns: TokenTurns, sync: FacingSync): void {
  const facing = tokenFacing(token.rotation)
  view.facing = facing
  if (facing === null) turns.delete(token.id)
  else view.facingNib.rotation = syncTurn(turns, token.id, { shown: sync.shown, target: facing, now: sync.now, animate: sync.animate })
  syncFacingNib(view, sync.cameraScale)
}

/**
 * Carrega a foto nova, se mudou, e reencaixa no círculo quando a textura chega.
 * BATALHA F3: `forma` (a imagem da forma, já pronta) vence a foto; a da mídia
 * vem por URL da sala e vai ao `Assets.load` (`texturaDaForma`).
 */
function syncTokenPhoto(view: TokenView, token: Token, grid: number, forma: string | null = null): void {
  const ref = forma ?? tokenPhotoRef(token)
  if (ref === null || (forma === null && !isTokenPhotoData(ref))) {
    view.loadedPhoto = null
    return
  }
  if (view.loadedPhoto === ref) return
  view.loadedPhoto = ref
  view.loadSeq += 1
  const seq = view.loadSeq
  const photoRadius = Math.max(1, tokenRadius(token, grid) - TOKEN_FRAME_WIDTH)
  void (forma === null ? textureFromDataUrl(ref) : texturaDaForma(ref))
    .then((texture) => {
      // Trocou de foto de novo (ou a cena morreu) durante o carregamento: a antiga não vence.
      if (view.loadSeq !== seq || view.photo.destroyed) return
      view.photo.texture = texture
      fitPhotoSprite(view.photo, photoRadius)
    })
    .catch(() => {
      // Foto que não decodifica deixa o token com a moldura e o disco vazio —
      // a mesa não cai por causa de uma imagem ruim. Solta o guard para uma
      // tentativa nova no próximo snapshot.
      if (view.loadSeq === seq) view.loadedPhoto = null
    })
}

/**
 * BATALHA F3: os selos da ficha acima do disco. O texto nasce na primeira vez
 * que a ficha ganha selo (por cima de tudo dela) e depois só se esvazia.
 */
function syncSelosDaVista(view: TokenView, conteudo: string, cameraScale: number): void {
  let texto = view.selos
  if (texto === null) {
    if (conteudo === '') return
    texto = criarTextoDosSelos()
    view.wrapper.addChild(texto)
    view.selos = texto
  }
  pintarTextoDosSelos(texto, conteudo, view.radius, cameraScale)
}

/** A chave da pintura com a imagem da forma: ligar ou desligar a forma troca o disco pela foto (e de volta). */
function chaveDaVista(token: Token, grid: number, own: boolean, waiting: boolean, forma: string | null): string {
  const chave = tokenViewKey(token, grid, own, waiting)
  return forma === null ? chave : `${chave}|forma`
}

/** Exportada para o teste da condição na ficha (`PlayerView.condicoes.test.ts`). */
export function createTokenView(token: Token, grid: number, own: boolean, waiting = false, forma: string | null = null): TokenView {
  const wrapper = new Container()
  const body = new Graphics()
  const photo = new Sprite(Texture.EMPTY)
  photo.anchor.set(0.5)
  // A máscara precisa estar na árvore de exibição para o Pixi recortá-la; ela não aparece por si.
  const photoMask = new Graphics()
  photo.mask = photoMask
  const ring = new Graphics()
  // Acima do aro, para o branco do bico emendar no branco dele; abaixo do nome, que nunca some sob o bico.
  const facingNib = new Graphics()
  facingNib.visible = false
  const label = new Text({ text: token.name, style: { fontSize: LABEL_FONT_SIZE, fill: TOKEN_NAME_FILL_COLOR, stroke: { color: TOKEN_NAME_OUTLINE_COLOR, width: 3 } } })
  label.anchor.set(0.5, 0)
  const bar = new Graphics()
  bar.label = HEALTH_BAR_LABEL
  // Depois do nome, de propósito: o primeiro `Text` da ficha continua sendo o nome do personagem.
  const companionLabel = new Text({ text: '', style: { fontSize: LABEL_FONT_SIZE, fill: TOKEN_NAME_FILL_COLOR, stroke: { color: TOKEN_NAME_OUTLINE_COLOR, width: 3 } } })
  companionLabel.anchor.set(0.5, 0)
  companionLabel.visible = false
  // Por último: a marca de condição fica por cima do disco e da foto.
  const marks = new Graphics()
  marks.label = CONDITION_MARKS_LABEL
  const alert = new Graphics()
  alert.label = WATCH_ALERT_LABEL
  const lock = new Graphics()
  lock.label = TOKEN_LOCK_LABEL
  const frost = new Graphics()
  frost.label = TOKEN_FROST_LABEL
  wrapper.addChild(photoMask, photo, body, ring, bar, facingNib, label, companionLabel, marks, alert, frost, lock)
  applyTokenTouch(wrapper, own)
  const view: TokenView = {
    wrapper,
    body,
    photo,
    photoMask,
    ring,
    radius: tokenRadius(token, grid),
    own,
    ringKey: null,
    companionColor: null,
    companionLabel,
    facingNib,
    facing: null,
    facingKey: null,
    bar,
    hasHealth: false,
    label,
    marks,
    alert,
    lock,
    frost,
    key: chaveDaVista(token, grid, own, waiting, forma),
    pino: null,
    marcador: null,
    selos: null,
    loadedPhoto: null,
    loadSeq: 0,
  }
  paintTokenView(view, token, grid, own, waiting, forma)
  return view
}

/**
 * Nome e tamanho da ficha no zoom atual. A que é pino esconde o nome dela e
 * mostra o do pino, de tamanho fixo na tela (com "Mostrar nomes" desligado,
 * nenhum dos dois); o pino em si continua do mesmo tamanho em qualquer zoom.
 */
export function sizeTokenView(view: TokenView, cameraScale: number, showNames: boolean): void {
  if (view.marcador !== null) escalarVistaDoMarcador(view.marcador, cameraScale)
  // BATALHA F3: os selos são da batalha, não do nome: "Mostrar nomes" não os esconde.
  if (view.selos !== null) escalarTextoDosSelos(view.selos, cameraScale)
  if (view.pino === null) {
    sizeTokenLabel(view.label, cameraScale, showNames)
    return
  }
  view.label.visible = false
  if (view.marcador !== null) view.marcador.rotulo.visible = showNames
}

/** Nome do token: nunca abaixo de 11 px na tela e escondido abaixo de 30% de zoom (screenLabel.ts). */
function sizeTokenLabel(label: Text, cameraScale: number, showNames: boolean): void {
  const sizing = screenLabelSizing(LABEL_FONT_SIZE, cameraScale)
  label.scale.set(sizing.scale)
  label.visible = showNames && sizing.visible
}

/**
 * O que exige repintar a view: posição muda sem repintar. A FOTO entra como
 * "tem ou não tem", não pelo conteúdo: a referência tem dezenas de milhares de
 * caracteres e entraria nesta chave a cada quadro — a troca de uma foto por
 * outra é tratada em `syncTokenPhoto`, que compara a referência uma vez só.
 */
export function tokenViewKey(token: Token, grid: number, own: boolean, waiting = false): string {
  // `token.color` entra na chave: sem isto, o mestre troca a cor e a tela do
  // jogador continua com a tinta velha até o token mudar de nome ou tamanho.
  // A vida também: a barra do jogador acompanha cada golpe que o mestre anota.
  const health = readTokenHealth(token.health)
  const healthKey = health === null ? null : [health.current, health.max]
  // As condições entram pelo mesmo motivo — já limpas, para lixo no campo não
  // mandar repintar nada.
  // A marca do guarda também: sem ela o "!" ficaria na tela depois de ele perder o jogador de vista.
  // `waiting` idem: a marca "esperando" (ENCONTRO MARCADO) entra e sai sem o nome mudar.
  // A marca de companheiro também: a ficha que deixa de ser de jogador (ou passa a ser) repinta na hora.
  // A trava da própria ficha também: sem ela o cadeado ficaria depois de o mestre soltar.
  // O congelado idem: sem ele o floco ficaria depois de o mestre descongelar.
  return JSON.stringify([
    token.name,
    token.size,
    grid,
    own,
    tokenPhotoRef(token) !== null,
    token.color ?? null,
    healthKey,
    tokenConditionsOf(token),
    // As condições criadas pelo mestre também: marcar, editar (nome, cor, desenho) ou tirar repinta na hora.
    condicoesPropriasOf(token),
    watchAlertOf(token),
    waiting,
    token.companion ?? null,
    ownLocked(token, own),
    ownFrozen(token, own),
    // MAPA DE CONTINENTE: virar pino (ou deixar de ser, ou trocar de cor) repinta na hora.
    token.pino ?? null,
  ])
}

/**
 * A ficha do próprio jogador está segura pelo mestre. Na de outro a trava não
 * conta: o recorte (`lib/fogFilter.ts`) já não a manda, e se escapasse não
 * viraria cadeado.
 */
function ownLocked(token: Token, own: boolean): boolean {
  return own && token.locked === true
}

/**
 * A ficha do próprio jogador está CONGELADA pelo mestre, e não travada — as
 * duas no mesmo canto, e o cadeado segura mais. Na de outro, como a trava, não conta.
 */
function ownFrozen(token: Token, own: boolean): boolean {
  return own && estaCongelada(token) && !ownLocked(token, own)
}

/**
 * ÚLTIMO AVISTAMENTO (`lastSeen.ts`): contorno tracejado e apagado, sem foto
 * nem cor, no ponto em que a ficha foi vista pela última vez — lê como
 * lembrança, nunca como a ficha de verdade. Traço e seta em px de TELA.
 */
const GHOST_COLOR = 0xd1d5db
const GHOST_ALPHA = 0.6
const GHOST_LINE_PX = 1.5
const GHOST_DASHES = 12
/** Parte de cada trecho do círculo que é traço; o resto é vão. */
const GHOST_DASH_FILL = 0.55
/** Seta da direção em que a ficha andava: folga até o contorno, comprimento e meia largura. */
const GHOST_ARROW_GAP_PX = 3
const GHOST_ARROW_LENGTH_PX = 6
const GHOST_ARROW_HALF_WIDTH_PX = 4
const GHOST_LABEL_ALPHA = 0.8

interface GhostView {
  wrapper: Container
  outline: Graphics
  arrow: Graphics
  label: Text
  /** Raio, zoom e direção desenhados por último: igual = nada a repintar. */
  key: string | null
}

function createGhostView(): GhostView {
  const wrapper = new Container()
  const outline = new Graphics()
  const arrow = new Graphics()
  const label = new Text({ text: '', style: { fontSize: LABEL_FONT_SIZE, fill: TOKEN_NAME_FILL_COLOR, stroke: { color: TOKEN_NAME_OUTLINE_COLOR, width: 3 } } })
  label.anchor.set(0.5, 0)
  label.alpha = GHOST_LABEL_ALPHA
  wrapper.addChild(outline, arrow, label)
  return { wrapper, outline, arrow, label, key: null }
}

function paintGhostView(view: GhostView, ghost: LastSeenGhost, grid: number, cameraScale: number): void {
  const radius = tokenRadius(ghost, grid)
  view.label.position.set(0, tokenLabelTop(radius, false))
  const key = `${radius}@${cameraScale}@${ghost.heading ?? 'sem-direcao'}`
  if (key === view.key) return
  view.key = key
  const px = 1 / cameraScale
  const step = (2 * Math.PI) / GHOST_DASHES
  view.outline.clear()
  for (let k = 0; k < GHOST_DASHES; k += 1) {
    const from = k * step
    view.outline.moveTo(Math.cos(from) * radius, Math.sin(from) * radius).arc(0, 0, radius, from, from + step * GHOST_DASH_FILL)
  }
  view.outline.stroke({ width: GHOST_LINE_PX * px, color: GHOST_COLOR, alpha: GHOST_ALPHA })
  view.arrow.clear()
  view.arrow.visible = ghost.heading !== null
  if (ghost.heading === null) return
  const base = radius + GHOST_ARROW_GAP_PX * px
  const half = GHOST_ARROW_HALF_WIDTH_PX * px
  view.arrow.poly([base, -half, base + GHOST_ARROW_LENGTH_PX * px, 0, base, half]).fill({ color: GHOST_COLOR, alpha: GHOST_ALPHA })
  view.arrow.rotation = ghost.heading
}

/** O aviso de camada que falhou, uma vez por camada e mensagem (o erro que se repete a cada mudança não enche o console). */
const avisarCamadaQueFalhou = criarAvisoUnico()

/**
 * QUADRO PELA METADE (0.6.32): uma camada que lança ao se refazer não leva as de cima junto.
 * O aviso sai uma vez; a próxima mudança tenta de novo.
 */
function naCamada(nome: string, refazer: () => void): void {
  try {
    refazer()
  } catch (erro) {
    avisarCamadaQueFalhou(`${nome}|${mensagemDoErro(erro)}`, `[jogador] a camada "${nome}" falhou ao se refazer; as outras seguem`, erro)
  }
}

interface Scene {
  app: Application
  /** O10: o desenho só quando algo muda (`pixi/desenhoSobPedido.ts`); quem anima usa o `relogio` dele. */
  desenho: DesenhoSobPedido
  /** QUADRO PELA METADE (0.6.32): a camada que lançou no desenho volta na próxima mudança. */
  quadro: { liberar(): void }
  world: Container
  mapBackground: Graphics
  grid: Graphics
  /** Silhueta do piso: a grade do jogador só existe dentro dele. */
  gridMask: Graphics
  lastGridKey: string | null
  /**
   * Máscara da grade (`gridMaskChanged`), parte a parte: paredes e salas atrás
   * do portão por referência, e o enquadramento (render fiel e tamanho, ou a
   * chave do chão recortado) comparado item a item.
   */
  gridMaskWalls: ContentKey
  gridMaskRegions: ContentKey
  gridMaskFrame: readonly unknown[] | null
  raster: Sprite
  floor: Graphics
  /** Desenhado (F1b): o piso que pega a cor do chão, logo acima do chão chapado (`pisoDesenhado.ts`). */
  pisoDoChao: CamadaDePiso
  /** O mapa e o cache que o piso das salas usa (`createRegionsRenderer`, opção `piso`); `null` = fora do Desenhado. */
  pisoDaCena: { contexto: ContextoDoPiso | null }
  mapLines: Graphics
  lastFloorKey: string | null
  floorRenderer: ReturnType<typeof createFloorRenderer>
  /** Fundo das salas por baixo dos desenhos, borda por cima deles. */
  regionLayers: RegionLayers
  regionsRenderer: ReturnType<typeof createRegionsRenderer>
  /** PERIGO QUE SE ALASTRA: fogo, água e cinza das salas que o jogador vê agora. */
  perigos: Graphics
  perigosKey: ContentKey
  /** Desenhos do botão Desenho (sob a borda das salas). */
  drawings: Graphics
  /** Caminhos (por cima da borda das salas): o traço chapado e, no Desenhado, a trilha do pacote (`caminhoDesenhado.ts`). */
  paths: Container
  caminhos: CaminhosDesenhados
  stairs: Graphics
  drawingsKey: ContentKey
  /** Escadas dependem do zoom e da resolução (linha central alinhada ao pixel). */
  lastStairsKey: string | null
  /**
   * Móveis e objetos como SILHUETA chapada (`pixi/drawPropSilhouettes.ts`): o
   * recorte do mestre só manda a geometria do objeto que o jogador enxerga
   * agora. O contorno tem espessura em px de tela: a chave inclui zoom e resolução.
   */
  props: Graphics
  lastPropsKey: string | null
  propsCount: number
  /**
   * A CHAMA DAS FOGUEIRAS (`pixi/chamasDasFogueiras.ts`): uma camada logo acima
   * das silhuetas, dos mesmos objetos que elas (já recortados pela visão). O
   * relógio só roda com fogueira na vista e movimento normal.
   */
  chamas: ChamasDasFogueiras
  chamasCamada: Container
  /**
   * OBJETO COM RÓTULO OU IMAGEM (`pixi/drawPropLooks.ts`): a cópia pequena da
   * imagem fica logo acima da silhueta (e abaixo da parede, pela mesma razão
   * dela); o rótulo, junto dos nomes de sala, obedece a "Mostrar nomes".
   */
  propImages: Container
  propLabels: Container
  propLooksRenderer: PropLooksRenderer
  propLooksCount: PropLooksCount
  /**
   * OBJETO PRESO NA PAREDE (decisão 20 do mestre, achado N4 da caça de
   * 12/11/2026): o móvel com o centro a até meia espessura + 3 px de uma parede
   * do pacote (`lib/faixasDaParede.ts`) sai deste container, por cima das
   * paredes e sob a névoa, com silhueta, chama, imagem e rótulo próprios. Fora
   * da lista de camadas (faixa fixa): a opacidade de camada não chega aqui.
   */
  /** ESTÁTUAS NO MAPA: a empurrada desliza num nó próprio até a casa nova (`player/estatuasDeslizando.ts`). */
  estatuasDeslizando: EstatuasDeslizando
  naParede: {
    silhuetas: Graphics
    chamasNo: Container
    chamas: ChamasDasFogueiras
    imagens: Container
    rotulos: Container
    looks: PropLooksRenderer
    /** Os ids presos, pelo pacote de objetos, de paredes, pelas camadas e pela grade. */
    presos: { props: readonly Prop[]; walls: readonly Wall[]; hidden: MapData['hiddenLayers']; grid: number; ids: ReadonlySet<string> } | null
  }
  /** OBJETO QUE PASSA DA BORDA DO MAPA (09/12/2026): as faixas dos móveis recortadas no retângulo do mapa (`recorteDosMoveis.ts`). */
  recorteDosMoveis: RecorteDosMoveis
  /**
   * CONSTRUÇÕES (12/11/2026, decisão do mestre: "como o telhado da casa"): a construção que chegou no pacote (vista
   * por uma ponta do contorno, ou lembrada) sai inteira deste container, ACIMA da névoa e abaixo dos telhados
   * (`lib/camadas/ordem.ts`, faixa `construcoes`). A que tapa a visão fica dentro da própria sombra: sob a névoa
   * ela seria um buraco preto. Fora da lista de camadas (faixa fixa).
   */
  construcoes: {
    silhuetas: Graphics
    imagens: Container
    rotulos: Container
    looks: PropLooksRenderer
    /**
     * As construções com ficha atrás na 3/4 (F4, `lib/mobilia/construcaoComFichaAtras.ts`): o mesmo trio num
     * container por cima das outras, meio transparente por um filtro só (o desenho inteiro some junto, sem
     * mostrar as próprias partes umas através das outras).
     */
    atras: {
      silhuetas: Graphics
      imagens: Container
      rotulos: Container
      looks: PropLooksRenderer
    }
  }
  /** Chama e imagem/rótulo de móvel por nó da pilha: o de hoje no container de hoje, o de um nó criado nasce na primeira pintura. */
  chamasPorNo: PorNo<Container, ChamasDasFogueiras>
  looksPorNo: PorNo<Container, PropLooksRenderer>
  /** CAMADAS (fatia 4b): um renderer por nó da pilha (o de hoje é o do container de hoje). */
  luzesPorNo: PorNo<Container, ReturnType<typeof createLightsRenderer>>
  pinosPorNo: PorNo<Container, ReturnType<typeof createPinsRenderer>>
  portasPorNo: PorNo<Container, AnimadorDePortas>
  /** As paredes por nó: o Atual ou a alvenaria Desenhada (`paredesDesenhadas.ts`, F4b). */
  paredesPorNo: PorNo<Container, PintorDeParedes>
  portasNoTelhadoPorNo: PorNo<Container, AnimadorDePortas>
  /** A PILHA DE CAMADAS (`pilhaDoJogador.ts`): a lista de camadas do jogador, dentro de cada zona da névoa. */
  pilha: Pilha<Container>
  paresDoMapa: (map: MapData) => ParDeFaixa[]
  /** O que montou a pilha por último: mesmo mapa, ou mesma lista e mesmos pares, não replaneja. */
  entradaDaPilha: { map: MapData; camadas: MapData['camadasDoJogador']; pares: string } | null
  walls: Container
  /** Portas do mesmo renderer do editor (drawDoors.ts): trancada continua visível. */
  doors: Graphics
  /** PORTA ANIMADA: o mesmo animador do editor; repinta `doors` sozinho no relógio enquanto alguma porta anda. */
  animadorDePortas: AnimadorDePortas
  /** A visão da chamada anterior de `redrawWallsLayer`, desenhando ou não: o "antes" do som da porta. */
  visaoDasPortas: RegionPoint[][]
  /** Halo nas portas destrancadas que o token do jogador alcança (abaixo do desenho da porta). */
  doorHints: Graphics
  lastDoorHintsKey: string | null
  doorHintsCount: number
  /** Paredes e portas têm espessura em px de tela: a chave inclui zoom e resolução. */
  lastWallsKey: string | null
  /** Paredes que CHEGARAM (camadas visíveis): o que os e2e contam. */
  wallsCount: number
  /**
   * CENA GRANDE NO CELULAR (`playerCulling.ts`): só vira desenho a planta perto
   * da ficha e a que o jogador já viu; o resto está debaixo da névoa preta.
   */
  culler: PlayerCuller
  /** Paredes que viraram traço no Pixi depois do recorte de desenho. */
  wallsDrawn: number
  /** Peças de chão que entraram no contorno depois do recorte de desenho. */
  floorDrawn: number
  roomNames: Container
  roomNamesRenderer: ReturnType<typeof createRoomNamesRenderer>
  textLabels: Container
  textLabelsRenderer: ReturnType<typeof createTextLabelsRenderer>
  /**
   * RELEVO (`pixi/drawRelevo.ts`): gerado SÓ das regiões do recorte deste
   * jogador, sob a névoa como as salas, e ainda recortado pelo que ele conhece
   * (`knownMask`): a sombra de uma costa na névoa não escorre para o lado visto.
   */
  relevo: RelevoRenderer
  /** BARRANCO (`pixi/drawBarranco.ts`): só o que o recorte trouxe, sob a máscara do conhecido. */
  barranco: DesenhoDoBarranco
  /** ABISMO (`pixi/drawAbismo.ts`): só o que o recorte trouxe, no contêiner do barranco. */
  abismo: DesenhoDoAbismo
  /** CACHOEIRA (`pixi/cachoeiraDoMapa.ts`, 08/12/2026): só da água do recorte, logo acima do abismo, no contêiner do barranco. */
  cachoeira: CachoeiraDoMapa
  barrancoContainer: Container
  /**
   * TEXTURAS (`pixi/drawTexturas.ts`): pintadas SÓ dos passos do recorte deste
   * jogador (`texturasParaJogador`), sob a névoa como as salas e ainda
   * recortadas pelo que ele conhece, debaixo do relevo.
   */
  texturas: TexturasRenderer
  /** TERRENO DO CHÃO (`pixi/terrenoDoChao.ts`): as peças com material do recorte, acima das texturas e com a máscara do conhecido. */
  terreno: TerrenoDoChao
  /**
   * ÁGUA (`pixi/aguaDoMapa.ts`): rios, lagos e mares só do recorte deste jogador
   * (`lib/agua/recorte.ts`). Viva onde ele vê agora; parada no que ele só lembra.
   */
  agua: AguaDoMapa
  /** MODO BATALHA (B5): a grade de batalha, recortada à vista com folga (`pixi/gradeDaBatalha.ts`). */
  gradeDaBatalha: GradeDaBatalha
  /** L7 (MUR): a faixa da Muralha da batalha, sob a névoa (`pixi/drawZonas.ts`, `redrawMuralhas`). */
  muralhasDaBatalha: Container
  /** L7 (MUR): o que a Muralha desenhou por último (as Muralhas, a grade, o formato e o zoom): igual, nada é desenhado. */
  ultimasMuralhas: readonly unknown[] | null
  /**
   * BATALHA F1: o anel da ficha da vez — UM Graphics, que muda de ficha (filho
   * do wrapper dela) quando a vez anda. `vezDoAnel`: a ficha onde está agora
   * (`null` = escondido); `vezAnterior`: a vez do último desenho (`undefined`
   * antes do primeiro: abrir a tela com a vez andando não pulsa a chegada).
   */
  anelDaVez: Graphics
  /** CAMPO DE BATALHA: o lado, o tracejado de quem espera e os cantos do alvo (`campoNoJogador.ts`). */
  campo: CampoNoJogador
  /** CAMPO DE BATALHA: os fios entre fichas e as casas ao alcance, no chão da grade da batalha. */
  fios: FiosDaBatalha
  alcance: AlcanceDaBatalha
  /** Fase E do alcance: as casas do golpe na mira (a dele e, na fase D, as dos outros), acima do alcance de andar. */
  alcanceDoGolpe: AlcanceDoGolpe
  calcularAlcance: CalculoDoAlcance
  /** O que o chão da batalha desenhou por último: o zoom refaz o traço (px de tela) com isto. */
  chaoDaBatalha: { map: MapData; campo: CampoDaBatalha | null; casas: readonly { col: number; row: number }[] | null } | null
  vezDoAnel: string | null
  vezAnterior: string | null | undefined
  raioDoAnel: number
  pulsoDaVez: { start: number; tipo: 'chegada' | 'batida' } | null
  /** `performance.now()` da próxima batida enquanto a vez é a mesma. */
  proximaBatida: number
  /**
   * CARIMBOS (`pixi/drawCarimbos.ts`): SÓ os objetos do recorte deste jogador
   * (`carimbosParaJogador`: base no que ele conhece), sob a névoa e ainda
   * recortados pelo conhecido — a copa que passa da borda não aparece.
   */
  carimbos: CarimbosRenderer
  /**
   * NOMES DOS LUGARES (`pixi/drawNomesDosLugares.ts`): a pílula de cada região
   * com nome DESTE recorte, só se o ponto da haste já é conhecido. Acima da
   * névoa (a pílula flutua sobre o que ainda é preto, e o nome é de lugar
   * revelado), abaixo de bilhetes, pinos e fichas.
   */
  nomesDosLugares: NomesDosLugaresRenderer
  /** OBJETO FOGO (`pixi/fogosDoMapa.ts`): as chamas por cima dos telhados, dos objetos que o recorte deixou passar; só as da vista animam. */
  fogos: FogosDoMapa
  /** ESTRELA DO ITEM (`pixi/estrelasDosItens.ts`): o item que o mestre mostra como estrela, "algo brilha"; só as da vista animam. */
  estrelas: EstrelasDosItens
  /** BATALHA F3 (`pixi/judgeDoMapa.ts`): o Judge por cima das fichas e da névoa; só respira na vista e com batalha. */
  judge: JudgeDoMapa
  /**
   * NUVENS (`pixi/drawNuvens.ts`): as mesmas do mestre (tamanho do mapa e
   * relógio de parede), SOB a névoa: o preto opaco do nunca visto cobre o
   * retângulo do mapa, e a nuvem nunca sai dele, então ela só passa sobre o
   * que o jogador já conhece. Abaixo dos nomes, pinos e fichas.
   */
  nuvens: NuvensRenderer
  /**
   * NEBLINA (`pixi/drawNeblina.ts`): ACIMA da névoa e do mapa de luz (entre a
   * tinta e o contorno das fichas), para a bruma seguir à vista de noite e no
   * escuro. Só cobre; a pintada já chega cortada ao conhecido (`neblinaParaJogador`).
   */
  neblina: NeblinaRenderer
  /**
   * AMBIENTE (`pixi/drawAmbiente.ts`): chuva, neve, brasas, folhas, cinzas e fumaça, na
   * mesma camada da neblina (`juntarNeblinaEAmbiente`), logo acima dela.
   */
  ambiente: AmbienteRenderer
  /** PARTÍCULAS DA CENA (`pixi/particulasDoMapa.ts`): fumaça e brasas dos fogos, no palco logo acima do mundo. */
  particulas: ParticulasDoMapa
  /** As pílulas do último recorte, antes do filtro do conhecido: o pacote novo com a mesma assinatura reusa a lista. */
  lugaresKey: ContentKey
  lugares: LugarComNome[]
  /** Halos das luzes do mestre, recortados pelas paredes; sob a névoa. */
  lights: Container
  lightsRenderer: ReturnType<typeof createLightsRenderer>
  /** CHAVE DE REVISÃO dos halos (Luz L4b): no lugar do `JSON.stringify` de luzes, paredes e chão. */
  revisaoDasLuzes: Revisao
  lightsRev: number
  /** Halos escondidos: a tinta da tarde/noite está ligada e quem acende o mapa é o mapa de luz. */
  lightsSemHalo: boolean
  /** MAPA DE LUZ (Luz L4b): a tinta do período e a luz quente em multiply, por cima do mundo. */
  mapaDeLuz: MapaDeLuz
  revisaoDoMapaDeLuz: Revisao
  /** O que barra a luz, por revisão de paredes, chão e camadas (`obstaculosDasLuzes`). */
  revisaoDosObstaculos: Revisao
  obstaculosDasLuzes: { revisao: number; segmentos: Segment[] } | null
  /** Nunca visto: preto opaco fora de (explorado ∪ visão). */
  fogUnknown: Graphics
  knownMask: Graphics
  /** Explorado fora da visão: escurecido fora da visão. */
  fogDim: Graphics
  visionMask: Graphics
  lastExplored: Exploration | undefined
  lastVision: RegionPoint[][] | null
  /** As paredes com textura do último `redrawFog`: lista nova (o recorte do desenho mudou) refaz as máscaras. */
  lastFogCorpos: readonly CorpoDaParede[] | null
  /** O corpo das paredes com textura do desenho, pela lista do recorte, camadas e grade (`corposDaNevoa`). */
  corposDaNevoa: { fonte: readonly Wall[]; hidden: MapData['hiddenLayers']; grid: number; corpos: CorpoDaParede[] } | null
  /**
   * PENUMBRA POR DENTRO (`pixi/mapaDePenumbra.ts`): o escuro macio no lugar do
   * véu preto. `null` no modo leve e sem WebGL2: vale a névoa de antes.
   */
  penumbra: MapaDePenumbra | null
  /** Sobe a cada vez que `redrawFog` refaz as máscaras: a penumbra e o recorte das luzes refazem junto. */
  revisaoDaNevoa: number
  /** As paredes que barram a vista, para os traços brancos da penumbra (`paredesDaPenumbra`). */
  paredesDaPenumbra: { fonte: readonly Wall[]; hidden: MapData['hiddenLayers']; grid: number; paredes: ParedeDaPenumbra[] } | null
  /** QUEDA DO ALCANCE: os olhos e as luzes da penumbra, refeitos só quando a visão ou os olhares mudam (`separarOlhares`). */
  olharesDaPenumbra: { vision: RegionPoint[][]; olhares: readonly OlharDaVisao[] | undefined; separados: OlhosEluzes } | null
  /** CEGUEIRA: as ondas no chão, abaixo dos contornos lembrados e das fichas (`camadaDasOndas.ts`). */
  ondas: CamadaDasOndas
  exploredCells: number
  /** Pinos de ponto de interesse, acima da névoa: o jogador toca para ler o cartão. */
  pins: Container
  pinsRenderer: ReturnType<typeof createPinsRenderer>
  pinsKey: ContentKey
  /** BAÚ, CAIXA E BARRIL: o selo de latão nos que se abrem, na faixa dos pinos e só na visão de agora. */
  selosDosObjetos: SelosDosObjetos
  selosDosObjetosCount: number
  /** ZONA DE PERIGO: cor chapada sob a névoa, recortada pela visão atual (`hazardsMask`). */
  hazards: Graphics
  hazardsMask: Graphics
  lastHazards: readonly PlayerHazard[] | null
  lastHazardsVision: RegionPoint[][] | null
  hazardsCount: number
  /** GATILHO DE ÁREA revelado: marca da área sob a névoa, sem máscara de visão (é anotação estática). */
  triggers: Graphics
  lastTriggers: readonly PlayerAreaTrigger[] | null
  triggersCount: number
  /** BILHETE NO LUGAR: bilhetes e setas de giz, logo abaixo dos pinos. */
  marks: Graphics
  marksKey: ContentKey
  /** DOCUMENTOS: o papel no chão (o recorte do host), no fundo da camada dos pinos. */
  papeis: Graphics
  papeisKey: ContentKey
  /** Fator de tamanho mínimo com que os pinos foram pintados por último (`pinSizeScale`). */
  pinsSizeScale: number
  /** Piso do pino reduzido com que os pinos foram pintados por último (`pinSizeFloor`). */
  pinsSizeFloor: number
  /** Zonas ocultas: preto opaco acima da névoa e abaixo dos tokens. */
  concealed: Graphics
  lastConcealed: RegionPoint[][] | null
  concealedCount: number
  /** Luz vista de longe (`pixi/drawFarLights.ts`): ponto aceso ACIMA da névoa; tamanho em px de tela. */
  farLights: Graphics
  lastFarLightsKey: string | null
  /** Telhado dos prédios de teto fechado, acima da névoa (`telhados` desenha nela). */
  roofs: Container
  /** Telhado dos prédios espiados pela porta aberta, recortado por `peekMask` (máscara inversa). */
  peekedRoofs: Container
  /** TELHADOS DESENHADOS: um Sprite por Sala de teto, com o fade de entrar e sair (`pixi/telhadosRenderer.ts`). */
  telhados: TelhadosRenderer
  /** A visão de quem espia: o buraco no telhado dos prédios espiados. */
  peekMask: Graphics
  lastRoofsKey: string | null
  roofsCount: number
  /** Máscara invertida do telhado: o cone pelo vão (`applyRoofCut`). */
  roofCut: Graphics
  lastRoofCut: RegionPoint[][] | null
  peekedRoofsCount: number
  /**
   * PORTA POR CIMA DO TELHADO: as portas de fora dos telhados à vista, acima
   * deles (`lib/telhado/portasDeFora.ts`). Graphics próprio, então animador
   * próprio: um animador guarda um Graphics só.
   */
  portasNoTelhado: Graphics
  animadorDasPortasNoTelhado: AnimadorDePortas
  lastPortasNoTelhadoKey: string | null
  /** Polígono de cada telhado da última olhada: o que está sumindo já saiu do pacote, e a porta dele segue por cima até o fim do fade. */
  tetosDasPortas: Map<string, readonly RegionPoint[]>
  /** O fade dos telhados andava no quadro anterior: o seguinte ainda refaz as portas (o telhado que acabou de sumir solta a dele). */
  portasNoTelhadoNoFade: boolean
  /**
   * FECHADURAS G3b: o selo da porta trancada acima da névoa e das fichas (faixa `selosDasPortas`,
   * `pixi/drawDoors.ts:drawSelosDasPortas`), menos o da porta debaixo de um telhado à vista. Repinta com as portas de
   * cima (`redrawPortasNoTelhado`), que já sabem os telhados à vista.
   */
  selosDasPortas: Graphics
  lastSelosDasPortasKey: string | null
  /** Contornos do último avistamento (`lastSeen.ts`): logo abaixo das fichas, sem toque. */
  lastSeen: Container
  lastSeenMemory: LastSeenMemory
  /** Reaproveitada por id, como a da ficha: `Text` não se destrói durante a sessão. */
  ghostViews: Map<string, GhostView>
  lastSeenCount: number
  tokens: Container
  tokenViews: Map<string, TokenView>
  /** Fichas deslizando do ponto antigo ao novo; o ticker as leva até lá. */
  tokenGlides: TokenGlides
  /** Bicos girando da frente antiga à nova (o mestre virou a ficha); o ticker os leva até lá. */
  tokenTurns: TokenTurns
  /** MAPA DE CONTINENTE: fichas à vista desenhadas como pino agora. Vazio = o ticker do pino não faz nada. */
  marcadores: Set<string>
  /** AURA DA FICHA: as auras acesas das fichas à vista (`pixi/auras/vistaDaAura.ts`), o mesmo desenho do mestre. */
  auras: AurasNoMapa
  camera: Camera
  /** TERRENO ALTO: a câmera repetida com a outra tela (`EspelhoDaCamera`); `null` = só desta tela. */
  espelho: { modo: 'publica' | 'segue'; espelho: EspelhoDaCamera } | null
  /** Escala para a qual grade, escadas e rótulos foram ajustados por último. */
  zoomScale: number
  /** Ajusta o que depende só do zoom (grade, escadas, rótulos); montado no setup. */
  onZoom: () => void
  /**
   * Mapa que a câmera já enquadrou (`null` = nenhum ainda). Por id, e não um
   * sim/não: o jogador que atravessa um pino de viagem recebe OUTRO mapa, de
   * outro tamanho, e a câmera do mapa de antes o deixaria olhando para o nada.
   */
  fittedMapId: string | null
  /**
   * Tamanho da tela da última vez que a câmera foi acertada a ele. Guardado
   * aqui, e não lido do `app.screen` antes do `resize`: no 'resize' da janela
   * o próprio Pixi já redimensionou (num quadro de animação) quando o
   * observador do container chega, e a diferença sumiria.
   */
  screenSize: Viewport
  /** Chave da chegada (`arrivalKey`) no último desenho; `null` = nenhum ainda, e a primeira cena não ganha véu. */
  arrivalKey: string | null
  drag: Drag | null
  /** Dedos na tela e a pinça (playerZoom.ts). Só toque: mouse e caneta são um ponteiro só. */
  touch: TouchState
  /** Degrau dos botões + e − ainda andando; `null` = parado. O ticker o leva até o fim. */
  zoomAnimation: ZoomAnimation | null
  /** Recentrar na própria ficha solta perto da borda (edgeFollow.ts); `null` = parado. */
  cameraGlide: CameraGlide | null
  /** Espaço de tela, acima do `world`: ondas e seta de borda com tamanho fixo. */
  signalsLayer: Container
  signalsRenderer: ReturnType<typeof createSignalsRenderer>
  /** Bandeirinhas "vamos para cá", no mesmo espaço de tela dos sinais, abaixo das ondas. */
  destinationsLayer: Container
  destinationsRenderer: ReturnType<typeof createDestinationsRenderer>
  /**
   * Régua do jogador, em espaço de tela como os sinais. O estado mora aqui (e
   * não no React) de propósito: o arrasto atualiza a cada pointermove, e
   * re-renderizar a tela inteira por passo do dedo é o custo que não se paga.
   */
  measureLayer: Graphics
  measure: PlayerMeasureState
  /** Última medida desenhada (pontos de tela + rótulo); igual = nada a repintar. */
  lastMeasureKey: string | null
  /** Última medida solta avisada por `onMeasureSettle` (pontos de mundo); `null` = nenhuma, `''` = nada avisado ainda. */
  lastSettledKey: string | null
  /** MODO BATALHA (B6): os números dos blocos nas casas da régua, logo acima dela. */
  numerosDaMedida: ReturnType<typeof criarNumerosDasCasas>
  /** COMPARTILHAR COM O MESTRE: a última medida avisada por `onMedidaMudou` (JSON); `''` = nada avisado ainda. */
  lastMedidaKey: string
  /** MODO BATALHA (B6): o caminho andado (o dele numerado, o dos colegas), em espaço de tela como a régua. */
  caminhosLayer: Graphics
  numerosDoCaminho: ReturnType<typeof criarNumerosDasCasas>
  /** Os caminhos e a câmera do último desenho; os mesmos = nada a repintar. */
  lastCaminhos: { caminhos: CaminhosDaBatalha | undefined; camera: string } | null
  /** Caminho de um colega, em espaço de tela como a régua (espessura fixa em qualquer zoom). */
  routeLayer: Graphics
  /** Último caminho desenhado (id + pontos de tela); igual = nada a repintar. */
  lastRouteKey: string | null
  /**
   * Rastro do PRÓPRIO laser, desenhado na hora (sem esperar a volta pela
   * rede). Mora aqui pela mesma razão da régua: muda a cada passo do dedo.
   */
  ownLaser: LaserTrail
  /**
   * Arrasto da própria ficha: trajeto, contorno do alcance e "N quadrados".
   * Camada própria (tela, como a régua), para o gesto nunca apagar a medida.
   */
  tokenDragLayer: Graphics
  /** Último arrasto desenhado; igual = nada a repintar. */
  lastTokenDragKey: string | null
  /** Resolução dos Text do mundo acompanhando o zoom (pixi/textResolution.ts). */
  textResolution: ReturnType<typeof createDebouncedTask>
  /** Pulso "você está aqui" (ownerMarker.ts), em espaço de TELA acima do mapa. */
  pulseLayer: Graphics
  /** Pulso em curso: qual ficha e desde quando (`performance.now()`); `null` = parado. */
  pulse: { tokenId: string; startedAt: number } | null
  /** MAPA LEMBRADO: o trecho que mudou desde a última visita pisca aqui, em espaço de TELA (`revisitPulse.ts`). */
  revisitLayer: Graphics
  /**
   * Piscar em curso: as áreas em px de MUNDO (a câmera pode andar durante o
   * piscar), a cena em que nasceram e desde quando; `null` = parado.
   */
  revisit: { areas: Bounds[]; mapId: string; startedAt: number; reducedMotion: boolean } | null
}

/** Referência estável para o padrão da prop: sem sinais, nada muda entre renders. */
const NO_SIGNALS: readonly SignalMark[] = []
const NO_DESTINATIONS: readonly DestinationMark[] = []
const NO_PERSONAL_NOTES: readonly PersonalNote[] = []
const NO_PLAYER_LASERS: readonly RemoteLaser[] = []
const NO_OWN_LASER: LaserTrail = { points: [], on: false }
/** Rótulo da ponta do próprio laser: o nome de quem aponta é o dos outros, o seu é "Você". */
const OWN_LASER_LABEL = 'Você'

/**
 * Quando refazer o que tem tamanho em px de tela (grade, paredes, portas,
 * pinos, nomes) depois de a câmera mudar: `agora`, ou no próximo quadro do
 * ticker (`tickZoomLayers`, no setup).
 */
type ZoomLayersTiming = 'agora' | 'noQuadro'

function applyCamera(scene: Scene, zoomLayers: ZoomLayersTiming = 'agora'): void {
  // TERRENO ALTO: a vista do piso de baixo fica na câmera da tela de cima, venha de onde vier a mudança (o encaixe da chegada, o teclado).
  const seguida = scene.espelho?.modo === 'segue' ? scene.espelho.espelho.atual() : null
  if (seguida !== null) scene.camera = { ...seguida }
  // A câmera em px de tela, como o `dataset.camera` do palco da Arena: a jornada por cliques acha a casa na tela.
  scene.app.canvas.dataset.camera = `${scene.camera.x} ${scene.camera.y} ${scene.camera.scale}`
  const res = scene.app.renderer.resolution
  // Pixel físico inteiro: traço fino alinhado (pixelAlign.ts) não depende do pan.
  scene.world.position.set(snapToPhysicalPixel(scene.camera.x, res), snapToPhysicalPixel(scene.camera.y, res))
  // O mundo escala já, em todo caminho: o ponto sob o dedo nunca espera o quadro.
  scene.world.scale.set(scene.camera.scale)
  // A textura repetida cobre só o que está à vista (`ajustarAVista`, drawTexturas.ts).
  scene.texturas.ajustarAVista(vistaDaCamera(scene.camera, scene.app.screen))
  scene.terreno.ajustarAVista(vistaDaCamera(scene.camera, scene.app.screen))
  scene.agua.ajustarAVista(vistaDaCamera(scene.camera, scene.app.screen))
  scene.cachoeira.ajustarAVista(vistaDaCamera(scene.camera, scene.app.screen))
  scene.pisoDoChao.ajustarAVista(vistaDaCamera(scene.camera, scene.app.screen))
  scene.caminhos.ajustarAVista(vistaDaCamera(scene.camera, scene.app.screen))
  scene.regionsRenderer.ajustarAVista(vistaDaCamera(scene.camera, scene.app.screen))
  ajustarGradeDaBatalhaAVista(scene)
  desenharChaoDaBatalha(scene)
  scene.fogos.ajustarAVista(vistaDaCamera(scene.camera, scene.app.screen))
  scene.estrelas.ajustarAVista(vistaDaCamera(scene.camera, scene.app.screen))
  scene.judge.ajustarAVista(vistaDaCamera(scene.camera, scene.app.screen))
  if (zoomLayers === 'agora') syncZoomLayers(scene)
  scene.textResolution.schedule()
  if (scene.espelho?.modo === 'publica') scene.espelho.espelho.publicar(scene.camera)
}

/**
 * CAMPO DE BATALHA: as casas ao alcance da ficha dele que tem a vez e os fios
 * (golpe esperando a reação, contra-ataque), com o último mapa e campo. Sem
 * mudança (as mesmas casas, as mesmas pontas, o mesmo zoom), nada desenha.
 */
function desenharChaoDaBatalha(scene: Scene): void {
  const chao = scene.chaoDaBatalha
  const escala = scene.camera.scale
  // Fase E: com golpe na mira, as casas dele no chão e o alcance de andar some (como no protótipo); hexagonal, sem casas.
  scene.alcanceDoGolpe.desenhar(chao === null || chao.map.gridShape === 'hex' ? [] : mirasParaDesenhar(useMiraNoMapa.getState()), escala)
  const casasDoAlcance = scene.alcanceDoGolpe.temMira() ? null : (chao?.casas ?? null)
  scene.alcance.desenhar(casasDoAlcance, chao?.map.grid ?? 0, escala)
  // L7 (MUR): as casas do alcance de andar desenhado ("col,row" por espaço; vazio = nenhum), para a jornada conferir a Muralha.
  const textoDoAlcance = casasDoAlcance === null ? '' : casasDoAlcance.map((casa) => `${casa.col},${casa.row}`).join(' ')
  if (scene.app.canvas.dataset.alcanceDeAndar !== textoDoAlcance) scene.app.canvas.dataset.alcanceDeAndar = textoDoAlcance
  scene.fios.desenhar(
    chao?.campo?.fios ?? null,
    (tokenId) => {
      const token = chao?.map.tokens.find((t) => t.id === tokenId)
      if (chao === null || token === undefined || scene.tokenViews.get(tokenId)?.wrapper.visible === false) return null
      return { x: token.x, y: token.y, raio: (chao.map.grid * token.size) / 2 }
    },
    escala,
  )
}

/**
 * CAMPO DE BATALHA: lê de novo o que o chão desenha (o mapa, o campo e as casas da vez) e desenha. L7 (MUR): as
 * `muralhas` que o host mandou ficam fora do alcance, que dá a volta nelas (como a prévia do passo e o host).
 */
function sincronizarChaoDaBatalha(scene: Scene, map: MapData, campo: CampoDaBatalha | null, alcanceDaVez: { tokenId: string; sobra: number } | null, muralhas: readonly MuralhaDaZona[] | undefined): void {
  const casas = scene.calcularAlcance(map, alcanceDaVez?.tokenId ?? null, alcanceDaVez?.sobra ?? null, muralhas)
  scene.chaoDaBatalha = { map, campo, casas }
  desenharChaoDaBatalha(scene)
}

/** MODO BATALHA (B5): a grade de batalha segue a câmera; dentro da folga já desenhada, não refaz nada. */
function ajustarGradeDaBatalhaAVista(scene: Scene): void {
  const { camera } = scene
  const { width, height } = scene.app.screen
  const vista = { left: -camera.x / camera.scale, top: -camera.y / camera.scale, right: (width - camera.x) / camera.scale, bottom: (height - camera.y) / camera.scale }
  scene.gradeDaBatalha.ajustarAVista(vista, camera.scale, scene.app.renderer.resolution)
}

/** BATALHA F1: a chegada do anel dura o mesmo que a do mestre (`pixi/tokensRenderer.ts`). */
const ANEL_DA_VEZ_CHEGADA_MS = Number.parseFloat(theme.motion.base)
/** Nome (`Container.label`) do anel da vez: é por ele que um teste o acha. */
export const ANEL_DA_VEZ_LABEL = 'vez'

function novoAnelDaVez(): Graphics {
  const anel = new Graphics()
  anel.label = ANEL_DA_VEZ_LABEL
  anel.visible = false
  return anel
}

/**
 * O anel num ponto da animação — as mesmas poses do mestre, repetidas aqui
 * para a tela do jogador não importar o renderer do mestre (que traz o
 * Tauri). Chegada: `t` 0 = de fora e transparente, 1 = assentado. Batida:
 * cresce e apaga até o meio, e volta.
 */
function poseDoAnelDaVez(anel: Graphics, tipo: 'chegada' | 'batida', t: number): void {
  if (tipo === 'chegada') {
    const k = 1 - (1 - t) ** 3
    anel.scale.set(TURN_RING_PULSE_FROM_SCALE + (1 - TURN_RING_PULSE_FROM_SCALE) * k)
    anel.alpha = k
    return
  }
  const onda = Math.sin(Math.PI * t)
  anel.scale.set(1 + (TURN_RING_BEAT_SCALE - 1) * onda)
  anel.alpha = 1 - (1 - TURN_RING_BEAT_MIN_ALPHA) * onda
}

/**
 * Põe o anel na ficha da vez (filho do wrapper dela, por baixo do disco: fica
 * por fora, sem cobrir nome nem barra). Vez que ele não vê, ficha fora da
 * visão ou pino de continente: anel escondido. A vez que TROCA chega pulsando
 * (movimento reduzido: parada).
 */
function syncAnelDaVez(scene: Scene, map: MapData, vezTokenId: string | null, now: number): void {
  const anel = scene.anelDaVez
  const trocou = scene.vezAnterior !== undefined && scene.vezAnterior !== vezTokenId
  scene.vezAnterior = vezTokenId
  const token = vezTokenId === null ? undefined : map.tokens.find((candidato) => candidato.id === vezTokenId)
  const view = token === undefined ? undefined : scene.tokenViews.get(token.id)
  if (token === undefined || view === undefined || !view.wrapper.visible || typeof token.pino === 'string') {
    anel.visible = false
    scene.vezDoAnel = null
    scene.pulsoDaVez = null
    return
  }
  // Logo abaixo do disco: por baixo da foto e por cima da AURA DA FICHA (o filho 0, a camada mais de trás).
  if (anel.parent !== view.wrapper) view.wrapper.addChildAt(anel, view.photoMask.parent === view.wrapper ? view.wrapper.getChildIndex(view.photoMask) : 0)
  // CAMPO DE BATALHA (19/11): latão entre contornos escuros, por fora do anel do lado.
  const raio = scene.campo.raioDoAnelDe(token.id, tokenRadius(token, map.grid))
  if (raio !== scene.raioDoAnel) {
    anel.clear()
    desenharAnel(anel, raio, false)
    scene.raioDoAnel = raio
  }
  anel.visible = true
  if (scene.vezDoAnel !== token.id || trocou) {
    scene.vezDoAnel = token.id
    scene.proximaBatida = now + TURN_RING_BEAT_EVERY_MS
    scene.pulsoDaVez = trocou && !prefersReducedMotion() ? { start: now, tipo: 'chegada' } : null
    poseDoAnelDaVez(anel, 'chegada', scene.pulsoDaVez === null ? 1 : 0)
  }
}

/**
 * BATALHA F3: o Judge na posição do `batalha.estado`, virado para a ficha da
 * vez que ESTE jogador vê. Vez de ficha que ele não vê: fica olhando para onde
 * estava (Q8: não denuncia onde está o escondido).
 */
function syncJudge(scene: Scene, map: MapData, judge: JudgeNaCena | null, vezTokenId: string | null): void {
  const token = vezTokenId === null ? undefined : map.tokens.find((candidato) => candidato.id === vezTokenId)
  const view = token === undefined ? undefined : scene.tokenViews.get(token.id)
  const alvo = token !== undefined && view !== undefined && view.wrapper.visible ? { x: token.x, y: token.y } : null
  scene.judge.definir({ judge, tamanhoDaCasa: map.grid, alvo })
}

/** Um quadro do anel: a animação em curso, ou a batida quando chega a hora. Sem vez, nada. */
function passoDoAnelDaVez(scene: Scene, now: number): void {
  if (scene.vezDoAnel === null) return
  let pulso = scene.pulsoDaVez
  if (pulso === null) {
    if (now < scene.proximaBatida) return
    scene.proximaBatida = now + TURN_RING_BEAT_EVERY_MS
    // Lido só na hora da batida (a cada 3 s): a pessoa pode mudar com a tela aberta.
    if (prefersReducedMotion()) return
    pulso = { start: now, tipo: 'batida' }
    scene.pulsoDaVez = pulso
  }
  const duracao = pulso.tipo === 'chegada' ? ANEL_DA_VEZ_CHEGADA_MS : TURN_RING_BEAT_MS
  const t = duracao <= 0 ? 1 : Math.min(1, Math.max(0, (now - pulso.start) / duracao))
  poseDoAnelDaVez(scene.anelDaVez, pulso.tipo, t)
  if (t >= 1) {
    scene.pulsoDaVez = null
    poseDoAnelDaVez(scene.anelDaVez, 'chegada', 1)
  }
}

/**
 * Ajusta à escala da câmera o que depende do zoom, se ela andou desde o último
 * ajuste. Os caminhos de uma vez só (botões, enquadrar, os deslizes que o
 * próprio ticker leva) chamam na hora. A roda e a pinça mandam vários eventos
 * por quadro (a pinça, um por dedo) e só o último chega à tela: elas deixam
 * para o ticker, que chama uma vez por quadro, antes do render — N eventos
 * viram um ajuste, na escala do último, e o traço não fica um quadro atrás.
 */
function syncZoomLayers(scene: Scene): void {
  if (scene.camera.scale === scene.zoomScale) return
  scene.zoomScale = scene.camera.scale
  scene.onZoom()
}

/**
 * A máscara da grade (a silhueta do piso) precisa ser refeita? Render fiel:
 * só o tamanho do mapa. Vetorial: paredes, salas e o chão recortado
 * (`lastFloorKey`). Cada parte com o próprio portão (`contentChanged`): o
 * passo que só muda o chão recortado (a visão andou) não serializa paredes
 * nem salas.
 */
function gridMaskChanged(scene: Scene, map: MapData, walls: readonly Wall[], regions: readonly Region[], raster: boolean): boolean {
  const hidden = map.hiddenLayers
  // As duas antes do `||`: cada portão guarda o que viu, senão a próxima olhada compararia com o velho.
  const wallsChanged = contentChanged(scene.gridMaskWalls, [map.walls, hidden, map.grid], () => JSON.stringify([walls, map.grid]))
  const regionsChanged = contentChanged(scene.gridMaskRegions, [map.regions, hidden], () => JSON.stringify(regions.map((r) => [r.id, r.points])))
  // Só texto e número: comparar item a item já é comparar o conteúdo.
  const frame = raster ? ['raster', map.width * map.grid, map.height * map.grid] : ['piso', scene.lastFloorKey]
  const frameChanged = !sameRefs(scene.gridMaskFrame, frame)
  scene.gridMaskFrame = frame
  return frameChanged || (!raster && (wallsChanged || regionsChanged))
}

/**
 * ESTILO DO MAPA trocado (`lib/estiloDoMapa.ts`): as camadas cujo desenho
 * depende do estilo pintam de novo no próximo `redraw`. As chaves delas não
 * levam o estilo (os renderers o leem na hora), então esquecê-las é o jeito de
 * abrir o portão uma vez. Relevo, texturas e barranco comparam o estilo sozinhos.
 */
/** O piso Desenhado deste mapa, no mesmo cache de pedaços das texturas; `null` = a cena não está no Desenhado. */
function contextoDoPiso(scene: Scene, map: MapData): ContextoDoPiso | null {
  return desenhadoLigado() ? { cena: map.id, grid: map.grid, cache: scene.texturas.cacheDoChao() } : null
}

function esquecerChavesDoEstilo(scene: Scene): void {
  scene.lastGridKey = null
  scene.lastFloorKey = null
  scene.lastStairsKey = null
  scene.lastPropsKey = null
  scene.lastWallsKey = null
  scene.lastRoofsKey = null
  scene.lastPortasNoTelhadoKey = null
  scene.lastSelosDasPortasKey = null
}

function redrawFloor(scene: Scene, map: MapData, comTerreno: boolean): void {
  // CAMADAS (fatia 4b): a linha e o marcador de camada escolhida vão ao nó dela; o nó novo repinta pela assinatura da faixa.
  const nosDasLinhas = scene.pilha.nosDaFaixa('mapLines')
  const key = `${floorKey(map)}|${scene.pilha.assinaturaDa('mapLines')}|${comTerreno ? 't' : 'l'}`
  if (key === scene.lastFloorKey) return
  scene.lastFloorKey = key
  const hidden = map.hiddenLayers
  const old = scene.raster.texture
  for (const { no } of nosDasLinhas) if (no instanceof Graphics) no.clear()
  if (isRasterMode(map)) {
    scene.floor.clear()
    scene.raster.texture = rasterizeMap(map) ?? Texture.EMPTY
    scene.pisoDoChao.atualizar([], null)
  } else {
    scene.raster.texture = Texture.EMPTY
    // Mesma regra do editor (PixiCanvas redrawShapes): chão na camada 'salas'.
    // Com o terreno ligado, a peça com material sai daqui (vai para o terreno, acima das texturas).
    const chao = hidden.includes('salas') ? [] : map.floor
    scene.floorRenderer.draw(scene.floor, comTerreno ? pecasLisas(chao) : chao, map.floorStyle, mapFloorClip(map))
    // Desenhado: o mesmo contorno e as mesmas camadas de cor, com o piso tingido (igual ao editor).
    const contexto = contextoDoPiso(scene, map)
    scene.pisoDoChao.atualizar(contexto === null ? [] : formasDoPisoDoChao(scene.floorRenderer.polygons(), scene.floorRenderer.camadas(), map.floorStyle.fillColor), contexto)
    const camadas = contextoDoJogador(map)
    const linhas = distribuir(map.lines, nosDasLinhas, (l: MapData['lines'][number]) => camadas.camadaDe('linha', l))
    const marcadores = distribuir(map.markers, nosDasLinhas, (m: MapData['markers'][number]) => camadas.camadaDe('marcador', m))
    nosDasLinhas.forEach(({ no }, i) => {
      if (!(no instanceof Graphics)) return
      if (!hidden.includes('paredes')) drawMapLines(no, linhas[i].itens)
      if (!hidden.includes('portas')) drawMapMarkers(no, marcadores[i].itens)
    })
  }
  if (old !== Texture.EMPTY && old !== scene.raster.texture) old.destroy(true)
}

/**
 * Névoa em 2 camadas. Máscara inversa em vez de `cut()`: `cut` falha com
 * buracos sobrepostos ou saindo do retângulo (Graphics.d.ts), e visões de
 * vários tokens se sobrepõem entre si e com o explorado.
 */
/**
 * NOMES DOS LUGARES do jogador: a lista sai das regiões e dos desenhos DESTE
 * recorte (a mesma assinatura reusa a de antes: cada pacote traz tudo de
 * novo) e passa pelo conhecido, a cada redesenho — o lugar descoberto agora
 * entra com a aparição. `regioes` `null` = chave desligada.
 */
function redrawNomesDosLugares(
  scene: Scene,
  map: MapData,
  regioes: Region[] | null,
  desenhos: Drawing[],
  hidden: readonly CamadaId[],
  opcoes: { conhecido: ConhecidoDoRelevo; ocultos: readonly (readonly RegionPoint[])[]; animar: boolean },
): void {
  if (regioes === null) {
    scene.lugaresKey = emptyContentKey()
    scene.lugares = []
    scene.nomesDosLugares.atualizar(null)
    return
  }
  if (contentChanged(scene.lugaresKey, [map.regions, map.drawings, hidden], () => assinaturaDosLugares(regioes, desenhos))) {
    scene.lugares = lugaresComNome(regioes, desenhos)
  }
  scene.nomesDosLugares.setCameraScale(scene.camera.scale)
  scene.nomesDosLugares.atualizar({ cena: map.id, lugares: lugaresConhecidos(scene.lugares, opcoes.conhecido, opcoes.ocultos), animar: opcoes.animar })
}

/**
 * OBJETO PRESO NA PAREDE (decisão 20, achado N4): os ids dos móveis do pacote
 * com o centro a até meia espessura + 3 px de uma parede do pacote (nas camadas
 * visíveis), pela régua de `lib/faixasDaParede.ts`. Memorizado pelas duas
 * listas, pelas camadas e pela grade: o passo da ficha e o zoom não refazem.
 */
function presosNaParede(scene: Scene, map: MapData): ReadonlySet<string> {
  const memo = scene.naParede.presos
  if (memo !== null && memo.props === map.props && memo.walls === map.walls && memo.hidden === map.hiddenLayers && memo.grid === map.grid) return memo.ids
  const paredes = paredesQueSeguram(wallsOnVisibleLayers(map.walls, map.hiddenLayers), map.grid)
  const ids = new Set<string>()
  if (paredes.length > 0) {
    for (const prop of map.props) if (presoNaParede(prop, paredes)) ids.add(prop.id)
  }
  scene.naParede.presos = { props: map.props, walls: map.walls, hidden: map.hiddenLayers, grid: map.grid, ids }
  return ids
}

/**
 * As PAREDES COM TEXTURA que a névoa mostra inteiras (achado N1 da caça de
 * 12/11/2026): as mesmas do desenho (o recorte de `playerCulling.ts`, nas
 * camadas visíveis), como corpo. Memorizadas pela lista do recorte, pelas
 * camadas e pela grade: o zoom e o slider de brilho não refazem nada.
 */
function corposDaNevoa(scene: Scene, map: MapData, vision: RegionPoint[][], explored: Exploration | undefined): CorpoDaParede[] {
  const fonte = scene.culler.cull(map, vision, explored).walls
  const memo = scene.corposDaNevoa
  if (memo !== null && memo.fonte === fonte && memo.hidden === map.hiddenLayers && memo.grid === map.grid) return memo.corpos
  const corpos = corposComTextura(wallsOnVisibleLayers(fonte, map.hiddenLayers), map.grid)
  scene.corposDaNevoa = { fonte, hidden: map.hiddenLayers, grid: map.grid, corpos }
  return corpos
}

/**
 * `corpos`: as paredes com textura do desenho (`corposDaNevoa`). A névoa corta
 * no EIXO da parede que barra a vista; sem as faixas do corpo, a metade de lá
 * da parede com textura ficava sob o preto (o print 21 do mestre). As faixas
 * da visão entram nas duas máscaras; as do contorno lembrado, só na do conhecido.
 */
function redrawFog(scene: Scene, map: MapData, vision: RegionPoint[][], explored: Exploration | undefined, brightness: number, corpos: readonly CorpoDaParede[]): void {
  const width = map.width * map.grid
  const height = map.height * map.grid
  const penumbra = scene.penumbra
  // Com a penumbra, o nunca visto fica quase preto e frio, e o véu preto do
  // lembrado dá lugar à tinta fria dela (que mora debaixo desta camada).
  scene.fogUnknown.clear().rect(0, 0, width, height).fill({ color: penumbra === null ? 0x000000 : AJUSTE_DA_PENUMBRA.nuncaVisto, alpha: 1 })
  scene.fogDim.clear().rect(0, 0, width, height).fill({ color: 0x000000, alpha: 1 - brightness })
  scene.fogDim.visible = penumbra === null
  penumbra?.definirBrilho(brightness)

  // As máscaras só mudam com snapshot novo (ou paredes novas); o slider de brilho só repinta a camada acima.
  if (vision === scene.lastVision && explored === scene.lastExplored && corpos === scene.lastFogCorpos) return
  // A troca do passo da penumbra: a foto do escuro de agora, ANTES de as máscaras mudarem.
  penumbra?.guardarAntes(map.id, map.grid)
  scene.lastVision = vision
  scene.lastExplored = explored
  scene.lastFogCorpos = corpos
  scene.revisaoDaNevoa += 1

  const polygons = vision.filter((poly) => poly.length >= 3)
  scene.visionMask.clear()
  scene.knownMask.clear()
  for (const poly of polygons) {
    scene.visionMask.poly(poly, true).fill({ color: 0xffffff })
    scene.knownMask.poly(poly, true).fill({ color: 0xffffff })
  }
  // O CORPO INTEIRO da parede com textura que encosta no que ele vê (`lib/faixasDaParede.ts`).
  for (const faixa of faixasDaParede(polygons, corpos)) {
    scene.visionMask.poly(faixa, true).fill({ color: 0xffffff })
    scene.knownMask.poly(faixa, true).fill({ color: 0xffffff })
  }
  let runs = 0
  let memoryRings = 0
  if (explored) {
    // O contorno lembrado vem com a MESMA borda que o jogador viu ao vivo; sem
    // ele a memória sairia recortada em degrau de célula, faltando a faixa que
    // o bitset perde por só marcar célula inteira (lib/exploration.ts).
    for (const ring of explored.rings) {
      scene.knownMask.poly(ring.points, true).fill({ color: 0xffffff })
      memoryRings += 1
    }
    // A parede com textura na borda do lembrado também sai inteira (escurecida, como o resto do lembrado).
    for (const faixa of faixasDaParede(explored.rings.map((ring) => ring.points), corpos)) {
      scene.knownMask.poly(faixa, true).fill({ color: 0xffffff })
      memoryRings += 1
    }
    const cell = explored.cell
    // colEnd exclusivo (lib/exploration.ts): largura = (colEnd - colStart) * cell.
    // Continua valendo: é a memória de "Revelar planta" e a de perto de área
    // proibida, que não tem contorno guardado.
    forEachExploredRun(explored, (row, colStart, colEnd) => {
      scene.knownMask.rect(colStart * cell, row * cell, (colEnd - colStart) * cell, cell)
      runs += 1
    })
    // Sem contorno guardado (teto de vértices, área proibida, gravação antiga)
    // os retângulos saem em escadinha longe do jogador: tapa os dentes da
    // borda diagonal até as pontas das células vistas.
    forEachExploredNotch(explored, (ax, ay, bx, by, cx, cy) => {
      scene.knownMask.poly([ax, ay, bx, by, cx, cy], true)
      runs += 1
    })
    if (runs > 0) scene.knownMask.fill({ color: 0xffffff })
  }
  scene.exploredCells = explored ? countExploredCells(explored) : 0

  if (polygons.length > 0) scene.fogDim.setMask({ mask: scene.visionMask, inverse: true })
  else scene.fogDim.mask = null
  scene.visionMask.visible = polygons.length > 0

  const hasKnown = polygons.length > 0 || runs > 0 || memoryRings > 0
  if (hasKnown) scene.fogUnknown.setMask({ mask: scene.knownMask, inverse: true })
  else scene.fogUnknown.mask = null
  scene.knownMask.visible = hasKnown
}

/**
 * As PAREDES DO PACOTE que barram a vista, para os traços brancos da penumbra
 * (sem eles a borda macia escurece o pé de toda parede). As mesmas do desenho
 * (o recorte de `playerCulling.ts`, nas camadas visíveis); a espessura é a do
 * corpo da parede com textura, 0 na de linha. Memorizadas como `corposDaNevoa`.
 */
function paredesDaPenumbra(scene: Scene, map: MapData, vision: RegionPoint[][], explored: Exploration | undefined): ParedeDaPenumbra[] {
  const fonte = scene.culler.cull(map, vision, explored).walls
  const memo = scene.paredesDaPenumbra
  if (memo !== null && memo.fonte === fonte && memo.hidden === map.hiddenLayers && memo.grid === map.grid) return memo.paredes
  const paredes: ParedeDaPenumbra[] = []
  for (const w of wallsOnVisibleLayers(fonte, map.hiddenLayers)) {
    if (wallLetsSightThrough(w)) continue
    paredes.push({ x1: w.x1, y1: w.y1, x2: w.x2, y2: w.y2, espessura: paredeComMaterial(w) ? espessuraDoMaterial(w, map.grid) : 0 })
  }
  scene.paredesDaPenumbra = { fonte, hidden: map.hiddenLayers, grid: map.grid, paredes }
  return paredes
}

/** Depois de `redrawFog`: a penumbra refaz os campos quando as máscaras (ou as paredes) mudaram. */
function atualizarPenumbra(scene: Scene, map: MapData, vision: RegionPoint[][], explored: Exploration | undefined, olhares: readonly OlharDaVisao[] | undefined): void {
  const penumbra = scene.penumbra
  if (penumbra === null) return
  const memo = scene.olharesDaPenumbra
  const separados = memo !== null && memo.vision === vision && memo.olhares === olhares ? memo.separados : separarOlhares(vision, olhares)
  scene.olharesDaPenumbra = { vision, olhares, separados }
  penumbra.atualizar({
    mapaId: map.id,
    grid: map.grid,
    largura: map.width * map.grid,
    altura: map.height * map.grid,
    revisao: scene.revisaoDaNevoa,
    paredes: paredesDaPenumbra(scene, map, vision, explored),
    temVisao: vision.some((poly) => poly.length >= 3),
    olhos: separados.olhos,
    luzes: separados.luzes,
  })
}

/**
 * ZONA DE PERIGO na tela do jogador. O host só manda a sala tomada que ele
 * enxerga agora; a máscara da visão ainda corta o desenho na borda do anel,
 * para o perigo aparecer SÓ onde ele enxerga — a parte da sala fora do alcance
 * da lanterna continua sem nada pintado.
 */
function redrawHazards(scene: Scene, hazards: readonly PlayerHazard[], vision: RegionPoint[][]): void {
  if (hazards === scene.lastHazards && vision === scene.lastHazardsVision) return
  scene.lastHazards = hazards
  scene.lastHazardsVision = vision
  drawHazardAreas(scene.hazards, hazards)
  scene.hazardsMask.clear()
  const rings = vision.filter((poly) => poly.length >= 3)
  for (const ring of rings) scene.hazardsMask.poly(ring, true).fill({ color: 0xffffff })
  scene.hazards.visible = hazards.length > 0 && rings.length > 0
  scene.hazardsCount = scene.hazards.visible ? hazards.length : 0
}

/**
 * GATILHO DE ÁREA na tela do jogador: só chega o que o mestre revelou numa
 * área que o jogador já conhece. É anotação da planta (como a própria sala),
 * então não é recortada pela visão — a névoa por cima escurece o que está
 * fora do alcance da lanterna, igual ao chão.
 */
function redrawTriggers(scene: Scene, triggers: readonly PlayerAreaTrigger[]): void {
  if (triggers === scene.lastTriggers) return
  scene.lastTriggers = triggers
  drawAreaTriggers(scene.triggers, triggers)
  scene.triggersCount = triggers.filter((t) => t.points.length >= 3).length
}

/**
 * Preto opaco sobre cada zona oculta ativa. A visão continua passando por ela
 * (a zona esconde conteúdo, não bloqueia), então o recorte do mestre já veio
 * sem nada lá dentro; o preto só tira a planta de fundo (chão, parede de
 * sala meio escondida) do olho do jogador.
 */
function redrawConcealed(scene: Scene, concealed: RegionPoint[][]): void {
  if (concealed === scene.lastConcealed) return
  scene.lastConcealed = concealed
  const polygons = concealed.filter((poly) => poly.length >= 3)
  scene.concealed.clear()
  for (const poly of polygons) scene.concealed.poly(poly, true)
  if (polygons.length > 0) scene.concealed.fill({ color: 0x000000, alpha: 1 })
  scene.concealedCount = polygons.length
}

/**
 * TETO DE CONSTRUÇÃO — o telhado do prédio, desenhado (telha ou madeira, na
 * cor da Sala) acima da névoa por `pixi/telhadosRenderer.ts`.
 *
 * Sala com `room.roof` só chega aqui quando o teto está FECHADO para este
 * jogador: o recorte do mestre (`lib/fogFilter.ts`) manda o polígono, o modelo
 * e a cor, e mais nada de dentro — prop, desenho, escada, pino, luz, token
 * alheio e o chão do interior nem entram no pacote. Então o telhado não está
 * ESCONDENDO nada: debaixo dele não existe nada para esconder. Ele fica acima
 * da névoa de propósito, porque um prédio não some quando a lanterna não
 * alcança o telhado: quem está na rua vê a construção inteira.
 *
 * Teto que sai do pacote (a ficha entrou) desbota; o que volta aparece, com a
 * foto da sala por baixo (`fotografarTelhadosQueFecham`).
 */
function redrawRoofs(scene: Scene, regions: Region[], peek: RoofPeek | undefined, mapaId: string, grid: number): void {
  const roofs = regions.filter((r) => roomHasRoof(r.room) && r.points.length >= 3)
  const peekedIds = new Set(peek?.roofIds ?? [])
  const peekVision = (peek?.vision ?? []).filter((poly) => poly.length >= 3)
  // Sem visão de quem espia não há o que recortar: o telhado sai inteiro.
  const peeked = peekVision.length === 0 ? [] : roofs.filter((r) => peekedIds.has(r.id))
  const whole = peeked.length === 0 ? roofs : roofs.filter((r) => !peekedIds.has(r.id))
  // A chaminé (Meio-Termo) entra na chave: ligar ou desligar repinta o telhado.
  const estilo = (r: Region) => [r.room?.modeloDoTeto ?? null, r.room?.corDoTeto ?? null, r.room?.chamine ?? null]
  // O Desenhado (e a grade, a escala da arte dele) também: virar Desenhado repinta os telhados.
  const key = JSON.stringify([mapaId, desenhadoLigado(), grid, whole.map((r) => [r.id, r.points, estilo(r)]), peeked.map((r) => [r.id, r.points, estilo(r)]), peeked.length === 0 ? [] : peekVision])
  if (key === scene.lastRoofsKey) return
  scene.lastRoofsKey = key
  const peekedSet = new Set(peeked.map((r) => r.id))
  scene.telhados.desenhar(
    roofs.map((r) => telhadoParaDesenhar(r, peekedSet.has(r.id) ? scene.peekedRoofs : scene.roofs)),
    mapaId,
    grid,
  )
  // VER PELA PORTA ABERTA: o telhado do prédio espiado continua lá, com um
  // buraco no formato da visão de quem está no vão — máscara INVERSA pelo
  // mesmo motivo da névoa (`redrawFog`): `cut` falha com buraco saindo da forma.
  scene.peekMask.clear()
  for (const poly of peeked.length === 0 ? [] : peekVision) scene.peekMask.poly(poly, true).fill({ color: 0xffffff })
  if (peeked.length > 0) scene.peekedRoofs.setMask({ mask: scene.peekMask, inverse: true })
  else scene.peekedRoofs.mask = null
  scene.peekMask.visible = peeked.length > 0
  scene.roofsCount = roofs.length
  scene.peekedRoofsCount = peeked.length
}

/** Folga da foto em volta do polígono: o beiral e a sombra do telhado (px do mapa). */
const FOLGA_DA_FOTO = 24
/** Lado máximo da foto da sala, em pixels da textura. */
const LADO_MAXIMO_DA_FOTO = 2048

/**
 * FOTO DA SALA. Quando a ficha sai, o host para de mandar o interior no mesmo
 * pacote que fecha o teto: sem nada por baixo, o telhado apareceria sobre a
 * névoa preta. Antes de qualquer camada mudar, fotografa-se o que está na tela
 * na área de cada teto que vai fechar (as fichas ficam de fora: elas já estão
 * em outro lugar), recortada pelo polígono, e o renderer a deixa debaixo do
 * telhado até ele terminar de aparecer.
 */
function fotografarTelhadosQueFecham(scene: Scene, map: MapData): void {
  const roofs = visibleRegions(map.regions, map.hiddenLayers).filter((r) => roomHasRoof(r.room) && r.points.length >= 3)
  const fechando = scene.telhados.vaoAparecer(
    roofs.map((r) => r.id),
    map.id,
  )
  for (const id of fechando) {
    const region = roofs.find((r) => r.id === id)
    const foto = region === undefined ? null : fotografarArea(scene, region.points)
    if (foto !== null) scene.telhados.guardarFoto(id, foto)
  }
}

function fotografarArea(scene: Scene, points: readonly RegionPoint[]): Container | null {
  const xs = points.map((p) => p.x)
  const ys = points.map((p) => p.y)
  const x = Math.floor(Math.min(...xs) - FOLGA_DA_FOTO)
  const y = Math.floor(Math.min(...ys) - FOLGA_DA_FOTO)
  const w = Math.ceil(Math.max(...xs) + FOLGA_DA_FOTO) - x
  const h = Math.ceil(Math.max(...ys) + FOLGA_DA_FOTO) - y
  if (!(w > 0 && h > 0 && Number.isFinite(w) && Number.isFinite(h))) return null
  const resolution = Math.min(scene.app.renderer.resolution * scene.camera.scale, LADO_MAXIMO_DA_FOTO / Math.max(w, h))
  const { world, tokens, lastSeen } = scene
  const posicao = { x: world.position.x, y: world.position.y }
  const escala = { x: world.scale.x, y: world.scale.y }
  const fichasVisiveis = tokens.visible
  const lembrancaVisivel = lastSeen.visible
  let textura: Texture | null = null
  try {
    // O mundo sem a câmera: o recorte é em px do mapa, seja qual for o zoom.
    world.position.set(0, 0)
    world.scale.set(1)
    tokens.visible = false
    lastSeen.visible = false
    textura = scene.app.renderer.generateTexture({ target: world, frame: new Rectangle(x, y, w, h), resolution })
  } catch {
    // Sem GPU (contexto perdido) não há foto: o telhado aparece mesmo assim, só que sobre a névoa.
    textura = null
  } finally {
    world.position.set(posicao.x, posicao.y)
    world.scale.set(escala.x, escala.y)
    tokens.visible = fichasVisiveis
    lastSeen.visible = lembrancaVisivel
  }
  if (textura === null) return null
  const foto = new Container()
  const imagem = new Sprite(textura)
  imagem.position.set(x, y)
  imagem.scale.set(w / textura.width, h / textura.height)
  const recorte = new Graphics().poly(points.map((p) => ({ x: p.x, y: p.y })), true).fill({ color: 0xffffff })
  foto.addChild(imagem, recorte)
  imagem.mask = recorte
  return foto
}

/**
 * Liga o pulso "você está aqui" na ficha. Com movimento reduzido fica só o aro
 * branco, que já está sempre lá: o pulso é reforço, não a única pista.
 */
function startOwnerPulse(scene: Scene, tokenId: string): void {
  if (prefersReducedMotion()) return
  scene.pulse = { tokenId, startedAt: performance.now() }
}

/**
 * A câmera muda por pedido do app (enquadrar mapa novo, centralizar): o degrau
 * de zoom que andava para, e a pinça em curso segue da câmera nova em vez de
 * puxá-la de volta no próximo passo do dedo.
 */
function setCameraFromApp(scene: Scene, camera: Camera): void {
  scene.zoomAnimation = null
  scene.cameraGlide = null
  scene.camera = camera
  scene.touch = rebasePinch(scene.touch, camera)
  applyCamera(scene)
}

/**
 * Um degrau dos botões + e −, em volta do centro da tela. Animado para o
 * toque e o clique; inteiro de uma vez para o teclado e para quem pediu ao
 * sistema menos movimento.
 */
function stepZoom(scene: Scene, direction: ZoomDirection, animate: boolean): void {
  // Pinça em andamento manda na câmera: o botão tocado com outro dedo não disputa com ela.
  if (scene.touch.pinch !== null) return
  // O + assume a câmera: o recentrar que andava para onde está, senão a puxaria de volta.
  scene.cameraGlide = null
  const anchor = { x: scene.app.screen.width / 2, y: scene.app.screen.height / 2 }
  if (animate && !prefersReducedMotion()) {
    const animation = zoomStepAnimation(scene.camera, scene.zoomAnimation, anchor, direction, performance.now())
    // No limite não há degrau; o que já andava termina sozinho.
    if (animation !== null) scene.zoomAnimation = animation
    return
  }
  const camera = zoomStepNow(scene.camera, scene.zoomAnimation, anchor, direction)
  if (camera === null) return
  scene.zoomAnimation = null
  scene.camera = camera
  applyCamera(scene)
}

/**
 * A ficha vai direto ao ponto que o mapa diz, sem o deslize que o snapshot
 * começou. A que está sob o dedo fica com ele: o arrasto manda nela até soltar.
 */
function snapTokenToMap(scene: Scene, token: Token): void {
  scene.tokenGlides.delete(token.id)
  if (scene.drag?.kind === 'token' && scene.drag.tokenId === token.id) return
  scene.tokenViews.get(token.id)?.wrapper.position.set(token.x, token.y)
}

/** Quanto a própria ficha cresce ao ser agarrada: no celular o dedo a cobre, e o sinal de "peguei" aparece em volta dele. */
const TOKEN_LIFT_SCALE = 1.08
/** O cursor da ficha agarrada, do aperto ao soltar: a mão fechada. */
const TOKEN_HELD_CURSOR = 'grabbing'

/**
 * PEGAR A PRÓPRIA FICHA: agarrada (`lifted`), ela cresce um pouco e o cursor
 * vira a mão fechada, na hora — é resposta ao toque, sem tween. Solta, volta
 * ao tamanho e ao toque de `applyTokenTouch` (a mão aberta). Com movimento
 * reduzido, só o cursor muda.
 */
function syncTokenLift(wrapper: Container, own: boolean, lifted: boolean): void {
  applyTokenTouch(wrapper, own)
  wrapper.scale.set(lifted && !prefersReducedMotion() ? TOKEN_LIFT_SCALE : 1)
  if (lifted) wrapper.cursor = TOKEN_HELD_CURSOR
}

/**
 * CURSOR NA HORA. A tela mostra o cursor do EventBoundary que despacha o
 * evento (`event.manager`): o Pixi o põe no canvas no fim de cada evento de
 * ponteiro, mas só o recalcula, pelo objeto sob o mouse, quando o mouse anda.
 * O `cursor` que a ficha ganha no aperto ou no soltar não aparecia com o mouse
 * parado: a mão aberta ficava até o primeiro movimento. Escrito no boundary
 * durante o evento, o cursor novo vale no fim dele mesmo.
 */
function showCursorNow(event: FederatedPointerEvent, cursor: string | undefined): void {
  // Sem cursor pedido (nada sob o ponteiro, ou um objeto que não pede nenhum), a seta: a mesma regra do Pixi.
  event.manager.cursor = cursor ?? 'default'
}

/**
 * Fim do arrasto da própria ficha, com ou sem efeito: ela volta ao tamanho e à
 * mão aberta. Pelo id, e não pela ficha do mapa: a que sumiu do pacote no meio
 * do arrasto continua guardada (invisível) e volta também.
 */
function releaseTokenLift(scene: Scene, tokenId: string): void {
  const view = scene.tokenViews.get(tokenId)
  if (view) syncTokenLift(view.wrapper, view.own, false)
}

/**
 * VÉU DA CHEGADA: cobre o mapa no instante da troca e some, e o lugar novo
 * surge em vez de saltar de um quadro para o outro. Fixo como o container do
 * mapa e logo depois dele, sem z-index: fica acima do canvas e abaixo de todo
 * o HUD (z-index de 5 a 40 em player.css). Estilo aqui, como o do container,
 * porque é parte da tela do mapa.
 */
const VEIL_STYLE: CSSProperties = {
  position: 'fixed',
  inset: 0,
  background: `var(--lb-color-stone-sunken, ${theme.color.stoneSunken})`,
  opacity: 0,
  pointerEvents: 'none',
}
/** Cobre de uma vez e some: o primeiro quadro já esconde o corte. Só opacidade, que roda no compositor. */
const VEIL_KEYFRAMES: Keyframe[] = [{ opacity: 1 }, { opacity: 0 }]
/** Saída da tela: a curva de desaceleração e a duração base dos tokens de movimento. */
const VEIL_TIMING: KeyframeAnimationOptions = { duration: Number.parseFloat(theme.motion.base), easing: theme.motion.ease }

/** Referência estável: sem zonas, o redesenho não repinta a camada a cada snapshot. */
const NO_CONCEALED: RegionPoint[][] = []
/** Mesmo motivo, para a zona de perigo. */
const NO_HAZARDS: readonly PlayerHazard[] = []
/** Mesmo motivo, para o gatilho de área. */
const NO_TRIGGERS: readonly PlayerAreaTrigger[] = []
/** Referência estável: sem ninguém esperando, o redesenho não dispara à toa. */
const NO_WAITING: readonly string[] = []
/** Mesmo motivo, para as portas por atravessar. */
const NO_DOORS_TO_CROSS: readonly string[] = []

/**
 * Quantas perdas de contexto WebGL seguidas, dentro de `JANELA_DAS_PERDAS_MS`,
 * a tela aguenta remontando o mapa. Acima disso o aparelho não segura o
 * WebGL: remontar de novo só faria o mapa piscar para sempre, então a PlayerView
 * lança e o `PlayerErrorBoundary` mostra "O mapa parou de ser desenhado".
 */
const MAX_PERDAS_DE_CONTEXTO = 3
const JANELA_DAS_PERDAS_MS = 60_000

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
  const latest = {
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

  /** Avisa os botões só quando o limite muda — a pinça chama isto a cada passo do dedo, e re-render por passo não se paga. */
  function reportZoomLimits(scale: number): void {
    const next = zoomLimits(scale)
    const last = reportedZoomLimitsRef.current
    if (last !== null && last.canZoomIn === next.canZoomIn && last.canZoomOut === next.canZoomOut) return
    reportedZoomLimitsRef.current = next
    latestRef.current.onZoomLimitsChange?.(next)
  }

  /** O que cobre o mapa agora, em px do CANVAS (a prop fala em px da janela). */
  function readObstacles(): Bounds[] {
    const read = latestRef.current.focusObstacles
    const el = containerRef.current
    if (!read || !el) return []
    const base = el.getBoundingClientRect()
    return read().map((b) => ({ minX: b.minX - base.left, minY: b.minY - base.top, maxX: b.maxX - base.left, maxY: b.maxY - base.top }))
  }

  /**
   * Pinta a régua (linha no canvas + rótulo no DOM) a partir de `scene.measure`.
   * Chamada no gesto e no ticker — este por causa do zoom e do arrasto de
   * câmera, que mudam a posição de tela sem mudar a medida. A chave evita
   * repintar e tocar no DOM quando nada mudou.
   *
   * O rótulo é TEXTO do DOM, não letra do Pixi: leitor de tela e busca por
   * texto o encontram, e ele fica nítido em qualquer zoom.
   */
  function syncMeasure(scene: Scene): void {
    reportSettledMeasure(scene)
    reportarMedida(scene)
    const measure = scene.measure.measure
    const label = measureLabelRef.current
    const announcer = measureAnnouncerRef.current
    if (measure === null) {
      if (scene.lastMeasureKey === null) return
      scene.lastMeasureKey = null
      scene.measureLayer.clear()
      scene.numerosDaMedida.mostrar([])
      if (label && announcer) writeMeasureText({ label, announcer }, null)
      return
    }
    if (latestRef.current.batalha) {
      syncMedidaEmBatalha(scene, measure, label, announcer)
      return
    }
    const start = measureWorldToScreen(scene.camera, measure.start)
    const end = measureWorldToScreen(scene.camera, measure.end)
    const text = playerMeasureLabel(latestRef.current.map, measure)
    const key = JSON.stringify([start, end, text])
    if (key === scene.lastMeasureKey) return
    scene.lastMeasureKey = key
    scene.numerosDaMedida.mostrar([])
    drawPlayerMeasure(scene.measureLayer, start, end)
    if (label && announcer) writeMeasureText({ label, announcer }, text)
    if (label) showScreenLabel(scene, label, text, end)
  }

  /**
   * MODO BATALHA (B6): Medir em blocos (casa a casa, numerada), Círculo
   * quadrado, Cone em 8 direções e Visão contra as paredes que ELE conhece (o
   * recorte: parede invisível não corta a medição). Mesma chave da régua: só
   * repinta quando a medida ou a câmera mudam.
   */
  function syncMedidaEmBatalha(scene: Scene, measure: PlayerMeasure, label: HTMLDivElement | null, announcer: HTMLDivElement | null): void {
    const { map, ferramenta: peca } = latestRef.current
    const grade: GradeDoMapa = { colunas: map.width, linhas: map.height, grid: map.grid }
    const medida = medidaDoGesto(peca ?? 'regua', measure.start, measure.end, grade)
    const key = JSON.stringify([medida, scene.camera.x, scene.camera.y, scene.camera.scale])
    if (key === scene.lastMeasureKey) return
    scene.lastMeasureKey = key
    const leitura = lerMedida(medida, grade, medida.ferramenta === 'visao' ? obstaculosDasLuzes(scene, map) : [])
    const ponto = (p: Point): Point => measureWorldToScreen(scene.camera, p)
    const lado = map.grid * scene.camera.scale
    const tela: CasasNaTela = {
      canto: (casa) => ponto({ x: casa.col * map.grid, y: casa.row * map.grid }),
      centro: (casa) => ponto(centroDaCasa(casa, map.grid)),
      lado,
    }
    drawMedidaEmBatalha(scene.measureLayer, medida, leitura, tela, ponto)
    scene.numerosDaMedida.mostrar(
      leitura.numerada && lado >= LADO_MINIMO_DO_NUMERO_PX ? leitura.casas.map((casa, i) => ({ centro: tela.centro(casa), numero: i + 1 })) : [],
    )
    if (label && announcer) writeMeasureText({ label, announcer }, leitura.texto)
    if (label) showScreenLabel(scene, label, leitura.texto, ponto(leitura.ancora))
  }

  /**
   * COMPARTILHAR COM O MESTRE (B6): a medida de agora, na forma que vai ao
   * mestre, avisada só quando muda. Medida vazia (um toque sem arrastar) é
   * "nenhuma". Fora da batalha, a régua de sempre, com as pontas presas no mapa
   * (ponta fora dele o host descartaria, e a marca velha ficaria no mestre).
   */
  function reportarMedida(scene: Scene): void {
    const { map, ferramenta: peca, batalha: emBatalha } = latestRef.current
    const measure = scene.measure.measure
    let medida: MedidaCompartilhada | null = null
    if (measure !== null && emBatalha) {
      const grade = { colunas: map.width, linhas: map.height, grid: map.grid }
      const candidata = medidaDoGesto(peca ?? 'regua', measure.start, measure.end, grade)
      medida = medidaVazia(candidata, map.grid) ? null : candidata
      // VISÃO: vai junto a leitura que o jogador vê na tela dele (só as paredes que ele conhece).
      if (medida !== null && medida.ferramenta === 'visao') {
        const visao = lerMedida(medida, grade, obstaculosDasLuzes(scene, map)).visao
        medida = { ...medida, ve: visao === null || visao.livre }
      }
    } else if (measure !== null && (measure.start.x !== measure.end.x || measure.start.y !== measure.end.y)) {
      const largura = map.width * map.grid
      const altura = map.height * map.grid
      const preso = (p: Point): Point => ({ x: Math.min(largura, Math.max(0, p.x)), y: Math.min(altura, Math.max(0, p.y)) })
      medida = { ferramenta: 'regua', de: preso(measure.start), ate: preso(measure.end) }
    }
    const key = JSON.stringify(medida)
    if (key === scene.lastMedidaKey) return
    scene.lastMedidaKey = key
    latestRef.current.onMedidaMudou?.(medida)
  }

  /** Escreve o rótulo acima e à direita de `end` (pontos de tela), como o do mestre, preso dentro da tela. */
  function showScreenLabel(scene: Scene, label: HTMLDivElement, text: string, end: Point): void {
    if (label.textContent !== text) label.textContent = text
    label.hidden = false
    const x = Math.min(Math.max(0, end.x + MEASURE_LABEL_OFFSET_PX), scene.app.screen.width - label.offsetWidth)
    const y = Math.min(Math.max(0, end.y - MEASURE_LABEL_OFFSET_PX - label.offsetHeight), scene.app.screen.height - label.offsetHeight)
    label.style.transform = `translate(${Math.round(x)}px, ${Math.round(y)}px)`
  }

  /** Área de mundo em px de TELA, pela câmera de agora. */
  function revisitAreaOnScreen(scene: Scene, area: Bounds): Bounds {
    const min = scene.world.toGlobal({ x: area.minX, y: area.minY })
    const max = scene.world.toGlobal({ x: area.maxX, y: area.maxY })
    return { minX: min.x, minY: min.y, maxX: max.x, maxY: max.y }
  }

  /** Aviso centrado acima da primeira área que pisca (px de tela), preso dentro da tela. */
  function placeRevisitNote(scene: Scene, label: HTMLDivElement, area: Bounds): void {
    const centerX = (area.minX + area.maxX) / 2
    const x = Math.min(Math.max(0, centerX - label.offsetWidth / 2), scene.app.screen.width - label.offsetWidth)
    const y = Math.min(Math.max(0, area.minY - REVISIT_PAD_PX - MEASURE_LABEL_OFFSET_PX - label.offsetHeight), scene.app.screen.height - label.offsetHeight)
    label.style.transform = `translate(${Math.round(x)}px, ${Math.round(y)}px)`
  }

  /**
   * MAPA LEMBRADO: o que mudou desde a última visita começa a piscar. O aviso
   * é TEXTO do DOM (como o rótulo da régua), para o leitor de tela anunciar.
   */
  function startRevisitPulse(scene: Scene, areas: Bounds[], mapId: string): void {
    scene.revisit = { areas, mapId, startedAt: performance.now(), reducedMotion: prefersReducedMotion() }
    const label = revisitNoteRef.current
    if (!label) return
    label.textContent = REVISIT_NOTE
    label.hidden = false
    placeRevisitNote(scene, label, revisitAreaOnScreen(scene, areas[0]))
  }

  /**
   * VÉU DA CHEGADA (`VEIL_STYLE`): cobre o mapa de uma vez e some, e o lugar
   * novo surge do escuro. Movimento reduzido: a troca fica seca, como antes.
   * Uma chegada no meio do véu anterior o recomeça coberto, sobre o lugar mais novo.
   */
  function playArrivalVeil(): void {
    const veil = veilRef.current
    // jsdom e WebView antiga não têm Web Animations: sem véu, fica o corte de antes.
    if (veil === null || typeof veil.animate !== 'function' || prefersReducedMotion()) return
    veil.animate(VEIL_KEYFRAMES, VEIL_TIMING)
  }

  function stopRevisitPulse(scene: Scene): void {
    scene.revisit = null
    scene.revisitLayer.clear()
    const label = revisitNoteRef.current
    if (label) {
      // Texto vazio, e não só escondido: o aviso que acabou não fica legível para ninguém.
      label.textContent = ''
      label.hidden = true
    }
    const el = containerRef.current
    if (el) el.dataset.revisitPulses = '0'
  }

  /**
   * Pinta o arrasto da própria ficha: trajeto desde onde ela saiu, contorno do
   * alcance (cena com passo máximo) e "N quadrados" junto ao dedo — o mesmo
   * rótulo e o mesmo traço da régua Medir. Sem arrasto de ficha, apaga tudo.
   * Chamada no gesto e no ticker (zoom pela roda no meio do arrasto).
   */
  function syncTokenDrag(scene: Scene): void {
    const drag = scene.drag
    const label = tokenDragLabelRef.current
    if (drag?.kind !== 'token' || drag.label === null) {
      if (scene.lastTokenDragKey === null) return
      scene.lastTokenDragKey = null
      scene.tokenDragLayer.clear()
      if (label) {
        label.textContent = ''
        label.hidden = true
      }
      return
    }
    const start = measureWorldToScreen(scene.camera, drag.origin)
    const end = measureWorldToScreen(scene.camera, { x: drag.x, y: drag.y })
    // A câmera entra na chave: o contorno é refeito só quando a tela muda.
    const key = JSON.stringify([start, end, drag.label, scene.camera.scale, drag.reach === null, drag.caminho?.length ?? 0])
    if (key === scene.lastTokenDragKey) return
    scene.lastTokenDragKey = key
    // MODO BATALHA (B6): o caminho da prévia, casa a casa, no lugar da reta (e sem o contorno do alcance: o passo máximo já corta o caminho).
    if (drag.caminho !== null) drawPlayerTokenDragCaminho(scene.tokenDragLayer, drag.caminho.map((p) => measureWorldToScreen(scene.camera, p)))
    else drawPlayerTokenDrag(scene.tokenDragLayer, start, end, drag.reach?.map((p) => measureWorldToScreen(scene.camera, p)) ?? null)
    if (label) showScreenLabel(scene, label, drag.label, end)
  }

  /**
   * Avisa a tela de cima quando a medida fica solta (o dedo saiu, com início e
   * fim diferentes) ou deixa de existir: é ela que oferece "Mostrar a…". Só
   * chama quando os pontos de mundo mudam — o ticker passa aqui a cada quadro.
   */
  function reportSettledMeasure(scene: Scene): void {
    const measure = scene.measure.measure
    const settled = measure !== null && !measure.dragging && (measure.start.x !== measure.end.x || measure.start.y !== measure.end.y) ? measure : null
    const key = settled === null ? null : JSON.stringify([settled.start, settled.end])
    if (key === scene.lastSettledKey) return
    scene.lastSettledKey = key
    latestRef.current.onMeasureSettle?.(settled === null ? null : [{ x: settled.start.x, y: settled.start.y }, { x: settled.end.x, y: settled.end.y }])
  }

  /**
   * MODO BATALHA (B6): o caminho andado — o das fichas dele em latão, com o
   * número de cada bloco; o dos colegas na cor da ficha, mais apagado e sem
   * número (decisão 4). O host já recortou o do colega às casas à vista. No
   * ticker, como a régua: só repinta quando os caminhos ou a câmera mudam.
   */
  function syncCaminhosAndados(scene: Scene): void {
    const { caminhos, map, campo } = latestRef.current
    // CAMPO DE BATALHA: na batalha a trilha andada só aparece na hora de andar, a da ficha que tem a vez.
    const soDaVez = campo !== null && campo !== undefined && campo.fichas.size > 0 ? campo.quemAge : undefined
    const camera = `${scene.camera.x}|${scene.camera.y}|${scene.camera.scale}|${map.grid}|${soDaVez === undefined ? '*' : (soDaVez ?? '-')}`
    const ultimo = scene.lastCaminhos
    if (ultimo !== null && ultimo.caminhos === caminhos && (caminhos === undefined || ultimo.camera === camera)) return
    scene.lastCaminhos = { caminhos, camera }
    const ponto = (casa: Casa): Point => measureWorldToScreen(scene.camera, centroDaCasa(casa, map.grid))
    const comNumero = map.grid * scene.camera.scale >= LADO_MINIMO_DO_NUMERO_PX
    const trilhas: TrilhaNaTela[] = []
    const numeros: { centro: Point; numero: number }[] = []
    for (const ficha of caminhos?.fichas ?? []) {
      if (soDaVez !== undefined && ficha.tokenId !== soDaVez) continue
      const trechos = trechosDaTrilha(ficha.casas)
      if (trechos.length === 0) continue
      // Só a ficha DELE vem com a conta (`caminhosParaJogador`): latão e numerada.
      if (ficha.blocos !== undefined) {
        trilhas.push({ trechos: trechos.map((trecho) => trecho.map(ponto)), cor: null })
        if (comNumero) for (const n of numerosDaTrilha(trechos, ficha.blocos)) numeros.push({ centro: ponto(n.casa), numero: n.numero })
        continue
      }
      const token = map.tokens.find((t) => t.id === ficha.tokenId)
      if (token !== undefined) trilhas.push({ trechos: trechos.map((trecho) => trecho.map(ponto)), cor: tokenFillColor(token) })
    }
    drawCaminhosAndados(scene.caminhosLayer, trilhas)
    scene.numerosDoCaminho.mostrar(numeros)
  }

  /**
   * Pinta o caminho que um colega mostrou (tracejado no canvas + etiqueta no
   * DOM, perto da chegada). Chamada no ticker, como a régua: zoom e arrasto de
   * câmera mudam a posição de tela sem mudar o caminho. A chave evita repintar.
   */
  function syncSharedRoute(scene: Scene): void {
    const route = latestRef.current.sharedRoute
    const label = routeLabelRef.current
    if (route === undefined) {
      if (scene.lastRouteKey === null) return
      scene.lastRouteKey = null
      scene.routeLayer.clear()
      if (label) {
        label.textContent = ''
        label.hidden = true
      }
      return
    }
    const points = route.points.map((p) => measureWorldToScreen(scene.camera, p))
    const key = JSON.stringify([route.id, points])
    if (key === scene.lastRouteKey) return
    scene.lastRouteKey = key
    drawSharedRoute(scene.routeLayer, points, route.color)
    const end = points[points.length - 1]
    if (!label || end === undefined) return
    const text = sharedRouteLabel(route.from)
    if (label.textContent !== text) label.textContent = text
    // A cor já passou pelo `#rrggbb` do parser: vai direto para a borda.
    label.style.borderColor = route.color
    label.hidden = false
    const x = Math.min(Math.max(0, end.x + MEASURE_LABEL_OFFSET_PX), scene.app.screen.width - label.offsetWidth)
    const y = Math.min(Math.max(0, end.y + MEASURE_LABEL_OFFSET_PX), scene.app.screen.height - label.offsetHeight)
    label.style.transform = `translate(${Math.round(x)}px, ${Math.round(y)}px)`
  }

  /**
   * Onde a ficha arrastada fica e o que o rótulo diz. MODO BATALHA (B6): a
   * prévia faz a conta do host sobre o recorte (`previaDoPassoEmBatalha`): a
   * ficha encaixa na casa onde o host vai parar, o caminho dá a volta nas
   * paredes que ele conhece e o rótulo diz "N blocos" ou por que não dá. A
   * conta só refaz quando o dedo muda de casa.
   */
  function preverArrasto(drag: Extract<Drag, { kind: 'token' }>, wanted: Point): void {
    const { map, batalha: emBatalha } = latestRef.current
    if (!emBatalha) {
      // LENTO (Fase 3): a ficha lenta anda metade do passo; a prévia mostra o mesmo corte que o host faz ao soltar.
      const preview = previewTokenDrag(map, drag.origin, wanted, map.tokens.find((t) => t.id === drag.tokenId))
      drag.x = preview.at.x
      drag.y = preview.at.y
      drag.label = preview.label
      drag.caminho = null
      return
    }
    const chave = `${Math.floor(wanted.x / map.grid)},${Math.floor(wanted.y / map.grid)}`
    if (chave === drag.previaChave) return
    drag.previaChave = chave
    const previa = previaDoPassoEmBatalha(map, drag.tokenId, wanted, latestRef.current.muralhas)
    if (!previa.ok) {
      drag.x = wanted.x
      drag.y = wanted.y
      drag.label = previa.reason === 'occupied' ? 'Casa ocupada' : previa.reason === 'outside_floor' ? 'Fora do chão' : previa.reason === 'wall' ? 'Sem caminho' : previa.reason === 'objeto' ? 'Objeto no caminho' : null
      drag.caminho = null
      return
    }
    drag.x = previa.x
    drag.y = previa.y
    const blocos = previa.blocos ?? 0
    drag.label = blocos === 0 ? null : textoBlocos(blocos)
    const casas = previa.caminho ?? []
    drag.caminho = casas.length > 1 ? casas.map((casa) => centroDaCasa(casa, map.grid)) : null
  }

  function applyMeasureEvent(scene: Scene, event: PlayerMeasureEvent): void {
    scene.measure = playerMeasureReducer(scene.measure, event)
    syncMeasure(scene)
  }

  function redrawGridLayer(scene: Scene): void {
    const { map: currentMap, settings: currentSettings } = latestRef.current
    const worldWidth = currentMap.width * currentMap.grid
    const worldHeight = currentMap.height * currentMap.grid
    const showGrid = currentMap.showGrid && currentSettings.showGrid
    const pixel = pixelGrid(scene.camera.scale, scene.app.renderer.resolution, currentMap.gridSettings.lineWidth)
    const gridKey = JSON.stringify([worldWidth, worldHeight, currentMap.grid, currentMap.gridOffset, currentMap.gridShape, currentMap.gridSettings, showGrid, pixel])
    if (gridKey === scene.lastGridKey) return
    scene.lastGridKey = gridKey
    // TERRENO ALTO: no alto, o fundo do mapa é a vista do piso de baixo (a outra tela, por trás): nada aqui.
    if (latestRef.current.fundoTransparente) scene.mapBackground.clear()
    else scene.mapBackground.clear().rect(0, 0, worldWidth, worldHeight).fill({ color: MAP_BACKGROUND })
    if (showGrid) drawPlayerGrid(scene.grid, currentMap, pixel)
    else scene.grid.clear()
    // DESEMPENHO (F8): grade desligada fora do desenho; vazia, ainda pagava a máscara de stencil do piso a cada quadro.
    scene.grid.renderable = showGrid
  }

  function redrawStairsLayer(scene: Scene): void {
    const currentMap = latestRef.current.map
    const stairs = visibleStairs(currentMap.stairs, currentMap.hiddenLayers)
    const { scale } = scene.camera
    const res = scene.app.renderer.resolution
    // A assinatura da faixa entra na chave: escada que ganhou ou perdeu nó (camada com opacidade própria) repinta.
    const key = JSON.stringify([stairs, scale, res, scene.pilha.assinaturaDa('stairs')])
    if (key === scene.lastStairsKey) return
    scene.lastStairsKey = key
    const camadas = contextoDoJogador(currentMap)
    // Cada nó da faixa com as escadas da camada dele; mapa de hoje = um nó, a mesma lista.
    for (const { no, itens } of distribuir(stairs, scene.pilha.nosDaFaixa('stairs'), (s: Stair) => camadas.camadaDe('escada', s))) {
      if (no instanceof Graphics) drawStairs(no, itens, null, scale, res)
    }
  }

  /** Cada objeto na visão vira um retângulo chapado com o tamanho e a rotação do mestre. */
  function redrawPropsLayer(scene: Scene): void {
    const currentMap = latestRef.current.map
    const todos = visibleProps(currentMap.props, currentMap.hiddenLayers)
    // ESTÁTUAS NO MAPA: a que andou uma casa desliza num nó próprio e sai do desenho de todos enquanto anda.
    const deslizando = scene.estatuasDeslizando.acompanhar(todos, currentMap.id, currentMap.grid, !prefersReducedMotion())
    const props = deslizando.size === 0 ? todos : todos.filter((p) => !deslizando.has(p.id))
    const { scale } = scene.camera
    const res = scene.app.renderer.resolution
    const nos = FAIXAS_DOS_MOVEIS.map((faixa) => scene.pilha.assinaturaDa(faixa)).join(';')
    // VISTA DOS MÓVEIS (Meio-Termo): a da cena, como no editor; trocar repinta.
    const vistaDosMoveis = currentMap.vistaDosMoveis
    const presos = presosNaParede(scene, currentMap)
    // FICHA ATRÁS DA CONSTRUÇÃO (3/4): só os ids entram na chave; a ficha andando sem mudar quem está atrás não repinta.
    const comFichaAtras = construcoesComFichaAtras(props, currentMap.tokens, currentMap.grid, vistaDosMoveis)
    const key = JSON.stringify([props, scale, res, currentMap.grid, currentMap.width, currentMap.height, nos, vistaDosMoveis ?? null, [...presos], [...comFichaAtras], [...deslizando]])
    if (key === scene.lastPropsKey) return
    scene.lastPropsKey = key
    if (deslizando.size > 0) {
      const camadasDoDeslize = contextoDoJogador(currentMap)
      const nosDasImagens = scene.pilha.nosDaFaixa('propImages')
      // Mapa de hoje = um nó só; com camadas, o nó da camada do objeto (a opacidade dela vale no deslize).
      const noDaCamada = noDoItem(nosDasImagens, (o: Prop) => camadasDoDeslize.camadaDe('objeto', o))
      const unico = nosDasImagens[0]?.no
      const paiDaEstatua = (p: Prop): Container => noDaCamada?.(p) ?? unico ?? scene.propImages
      scene.estatuasDeslizando.desenhar(
        todos.filter((p) => deslizando.has(p.id)),
        paiDaEstatua,
        { escala: scale, resolucao: res, vistaDosMoveis, grade: currentMap.grid, imagemDaMesa: latestRef.current.imagemDaMesa },
      )
    }
    // A casa de cada estátua que a tela desenha parada (coluna e linha contadas de 1, como na ficha do mestre): a jornada confere o passo.
    const el = containerRef.current
    if (el) {
      const casas = props.filter((p) => scene.estatuasDeslizando.rastro.posicoes.has(p.id)).map((p) => `${p.id}@${Math.floor(p.x / currentMap.grid) + 1},${Math.floor(p.y / currentMap.grid) + 1}`).join(' ')
      if ((el.dataset.casasDasEstatuas ?? '') !== casas) el.dataset.casasDasEstatuas = casas
    }
    const camadas = contextoDoJogador(currentMap)
    const deObjeto = (p: Prop) => camadas.camadaDe('objeto', p)
    // OBJETO PRESO NA PAREDE (N4): sai do container de cima das paredes; o resto segue pelas camadas.
    // CONSTRUÇÕES (12/11/2026): saem do container de cima da névoa, como o telhado (`scene.construcoes`).
    const construcoes = props.filter((p) => ehConstrucao(p.mobilia))
    const semConstrucoes = construcoes.length === 0 ? props : props.filter((p) => !ehConstrucao(p.mobilia))
    const naParede = presos.size === 0 ? [] : semConstrucoes.filter((p) => presos.has(p.id))
    const doChao = presos.size === 0 ? semConstrucoes : semConstrucoes.filter((p) => !presos.has(p.id))
    // ITEM NO CHÃO com imagem: a imagem do item é o desenho — a silhueta chapada
    // por baixo faria a poção virar um caixote escuro. A ESTRELA DO ITEM também
    // não tem silhueta: ela mesma é o desenho (`drawPropLooks.ts`).
    const silhuetas = doChao.filter(temSilhueta)
    // Cada nó das quatro faixas com os móveis da camada dele (Decoração com
    // opacidade própria separa dos de Objetos); mapa de hoje = um nó por faixa.
    let desenhadas = 0
    for (const { no, itens } of distribuir(silhuetas, scene.pilha.nosDaFaixa('props'), deObjeto)) {
      if (no instanceof Graphics) desenhadas += drawPropSilhouettes(no, itens, scale, res, vistaDosMoveis, currentMap.grid)
    }
    // Fogueira que sai da visão (ou da camada visível) leva a chama junto.
    for (const { no, itens } of distribuir(silhuetas, scene.pilha.nosDaFaixa('chamasCamada'), deObjeto)) {
      sincronizarChamas(scene.chamasPorNo.de(no), no, itens, { cameraScale: scale, rendererResolution: res, vistaDosMoveis })
    }
    // O objeto Fogo que sai da visão (e do telhado à vista) some junto: fogo na névoa nem é criado.
    scene.fogos.sincronizar(props, { cameraScale: scale, grade: currentMap.grid })
    const pares = nosEmPar(scene.pilha.nosDaFaixa('propImages'), scene.pilha.nosDaFaixa('propLabels'))
    const contagem: PropLooksCount = { images: 0, labels: 0 }
    distribuir(doChao, pares.map((par) => par.imagem), deObjeto).forEach(({ itens }, i) => {
      const { imagem, rotulo } = pares[i]
      const feito = scene.looksPorNo.de(imagem.no).draw(imagem.no, rotulo.no, itens, currentMap.grid, scale, latestRef.current.imagemDaMesa)
      contagem.images += feito.images
      contagem.labels += feito.labels
    })
    // Os presos na parede: a mesma silhueta, chama, imagem e rótulo, no container de cima das paredes.
    // Lista vazia também passa: limpa o que saiu.
    const { naParede: noDaParede } = scene
    const silhuetasNaParede = naParede.filter(temSilhueta)
    desenhadas += drawPropSilhouettes(noDaParede.silhuetas, silhuetasNaParede, scale, res, vistaDosMoveis, currentMap.grid)
    sincronizarChamas(noDaParede.chamas, noDaParede.chamasNo, silhuetasNaParede, { cameraScale: scale, rendererResolution: res, vistaDosMoveis })
    const feitoNaParede = noDaParede.looks.draw(noDaParede.imagens, noDaParede.rotulos, naParede, currentMap.grid, scale, latestRef.current.imagemDaMesa)
    contagem.images += feitoNaParede.images
    contagem.labels += feitoNaParede.labels
    // As construções, inteiras, acima da névoa. Lista vazia também passa: limpa o que saiu.
    // As de ficha atrás saem no container meio transparente, por cima das outras.
    const { construcoes: noDasConstrucoes } = scene
    const naFrente = comFichaAtras.size === 0 ? construcoes : construcoes.filter((p) => !comFichaAtras.has(p.id))
    const atras = comFichaAtras.size === 0 ? [] : construcoes.filter((p) => comFichaAtras.has(p.id))
    for (const [no, lista] of [[noDasConstrucoes, naFrente], [noDasConstrucoes.atras, atras]] as const) {
      desenhadas += drawPropSilhouettes(no.silhuetas, lista.filter(temSilhueta), scale, res, vistaDosMoveis, currentMap.grid)
      const feito = no.looks.draw(no.imagens, no.rotulos, lista, currentMap.grid, scale, latestRef.current.imagemDaMesa)
      contagem.images += feito.images
      contagem.labels += feito.labels
    }
    // Sem ficha atrás, o filtro nem roda.
    const containerDasDeTras = noDasConstrucoes.atras.silhuetas.parent
    if (containerDasDeTras !== null) containerDasDeTras.visible = atras.length > 0
    // OBJETO QUE PASSA DA BORDA DO MAPA (09/12/2026): a névoa só cobre o retângulo do mapa, então o pedaço de fora
    // (o cano que entra na sala pela parede da borda) se recorta nele. A construção sai inteira, acima da névoa.
    const largura = currentMap.width * currentMap.grid
    const altura = currentMap.height * currentMap.grid
    const passaDaBorda = todos.some((p) => !ehConstrucao(p.mobilia) && objetoPassaDaBorda(p, largura, altura))
    const nosDosMoveis = FAIXAS_DOS_MOVEIS.flatMap((faixa) => scene.pilha.nosDaFaixa(faixa).map(({ no }) => no))
    const conteinerDaParede = noDaParede.silhuetas.parent
    scene.recorteDosMoveis.aplicar(conteinerDaParede === null ? nosDosMoveis : [...nosDosMoveis, conteinerDaParede], largura, altura, passaDaBorda)
    scene.propsCount = desenhadas
    scene.propLooksCount = contagem
  }

  /**
   * A PILHA DE CAMADAS segue `camadasDoJogador` (`pilhaDoJogador.ts`). Roda no
   * começo de cada `redraw`: mesmo mapa (zoom, pan), ou mesma lista e mesmos
   * pares (o passo da ficha), não planeja nada. Mover camada só troca
   * containers de lugar dentro da zona; opacidade só mexe no `alpha` do nó.
   * Par que ganhou ou perdeu nó repinta pela assinatura da faixa, nas chaves.
   */
  function atualizarPilha(scene: Scene): void {
    const map = latestRef.current.map
    const anterior = scene.entradaDaPilha
    if (anterior !== null && anterior.map === map) return
    const pares = scene.paresDoMapa(map)
    const chave = pares.map((par) => `${par.faixa}|${par.camada}`).join(',')
    if (anterior !== null && anterior.camadas === map.camadasDoJogador && anterior.pares === chave) {
      scene.entradaDaPilha = { ...anterior, map }
      return
    }
    scene.entradaDaPilha = { map, camadas: map.camadasDoJogador, pares: chave }
    scene.pilha.atualizar(entradaDoJogador(map, pares))
    const el = containerRef.current
    if (el) {
      el.dataset.nosDaPilha = String(scene.world.children.length)
      el.dataset.ordemDosNos = scene.pilha.ordemDosNos()
      // A opacidade de cada nó, em %: o teste prova que o alfa da camada CHEGA ao nó (não só que um quadro mudou).
      el.dataset.alfasDaPilha = scene.world.children.map((no) => String(Math.round(no.alpha * 100))).join(',')
    }
  }

  /** Mesmo desenho do editor (linha clara fina, porta retângulo), em px de tela. */
  function redrawWallsLayer(scene: Scene): void {
    const { map: currentMap, vision: currentVision, explored: currentExplored, porAtravessar: toCross } = latestRef.current
    // Guardada a cada chamada, antes do portão da chave: o recorte vem a cada
    // visão nova (o efeito do `redraw`), então esta é a visão logo antes da troca.
    const visaoAntes = scene.visaoDasPortas
    scene.visaoDasPortas = currentVision
    // Só a planta perto da ficha e a já vista: o resto está debaixo do preto
    // (`playerCulling.ts`). Mesma entrada devolve o mesmo recorte: o zoom não refaz.
    const drawn = scene.culler.cull(currentMap, currentVision, currentExplored).walls
    const walls = wallsOnVisibleLayers(drawn, currentMap.hiddenLayers)
    const { scale } = scene.camera
    const res = scene.app.renderer.resolution
    // A chave NÃO leva o progresso da porta animada: o animador repinta as
    // portas sozinho a cada quadro enquanto alguma anda, com os argumentos do
    // último desenho. Aqui só entra o que muda o desenho: a porta que troca
    // `open` muda `walls`, a chave muda, e é isso que dispara a animação.
    // O estilo e o grid: no Desenhado a parede tem a espessura do mundo e a alvenaria do pacote.
    const key = JSON.stringify([walls, scale, res, toCross, scene.pilha.assinaturaDa('walls'), scene.pilha.assinaturaDa('doors'), desenhadoLigado(), currentMap.grid])
    if (key === scene.lastWallsKey) return
    scene.lastWallsKey = key
    scene.wallsDrawn = walls.length
    // Cada nó da faixa com as paredes da camada dele (Paredes movida na lista
    // separa das de Portas); mapa de hoje = um nó, a mesma lista.
    const camadas = contextoDoJogador(currentMap)
    const deParede = (w: Wall) => camadas.camadaDe('parede', w)
    // As cadeias do Desenhado saem de TODAS as paredes do nó (a sequência dos blocos é a mesma do mestre); só as de perto saem na tela.
    const nosDasParedes = scene.pilha.nosDaFaixa('walls')
    const todasPorNo = new Map(distribuir(wallsOnVisibleLayers(currentMap.walls, currentMap.hiddenLayers), nosDasParedes, deParede).map((b) => [b.no, b.itens]))
    for (const { no, itens } of distribuir(walls, nosDasParedes, deParede)) {
      scene.paredesPorNo.de(no).desenhar(no, { walls: itens, todas: todasPorNo.get(no) ?? itens, selectedWallId: null, cameraScale: scale, rendererResolution: res, highlightedRegionId: null, marcarPassagem: false, grid: currentMap.grid })
    }
    // SOM DA PORTA: só a que estava à vista antes e está agora. A que volta à
    // vista troca o estado lembrado pelo de agora sem ninguém ter mexido nela.
    const podeSoar = (antes: Wall, agora: Wall) => portaAVistaAntesEDepois(antes, visaoAntes, agora, currentVision)
    // PORTAS POR ATRAVESSAR: o ponto claro na porta com o outro lado na névoa.
    for (const { no, itens } of distribuir(walls, scene.pilha.nosDaFaixa('doors'), deParede)) {
      if (no instanceof Graphics) scene.portasPorNo.de(no).desenhar(no, itens, null, scale, res, new Set(toCross), podeSoar)
    }
  }

  /**
   * PORTA POR CIMA DO TELHADO (pedido de 20/10/2026): de fora, o telhado cobria
   * a porta e o jogador não achava por onde entrar. As portas de fora dos
   * telhados à vista sobem para `portasNoTelhado`, com o mesmo desenho e a mesma
   * animação da camada `doors` — o retângulo é chapado, sem alfa, então a cópia
   * em cima da porta de verdade não muda o desenho. Só a porta que o jogador vê
   * ou já viu (`lib/telhado/portasDeFora.ts`). Barata: roda a cada quadro
   * enquanto um telhado desbota (`tickPortasNoTelhado`).
   */
  /**
   * FECHADURAS G3b: o selo de cada porta trancada com fechadura, acima da névoa e das fichas. As paredes são as da
   * camada `doors` (já nas camadas visíveis); a debaixo de um telhado à vista fica só com o selo de baixo, e a de fora
   * dele sobe junto com a cópia da porta. O elemento conta quantos saem (`data-selos-das-portas`), para a jornada.
   */
  function redrawSelosDasPortas(scene: Scene, walls: readonly Wall[], tetosAVista: readonly SalaComTeto[], deFora: readonly Wall[], scale: number, res: number): void {
    const comSelo = walls.filter((w) => w.door !== null && fechaduraDoSelo(w.door) !== undefined)
    const selos = comSelo.length === 0 ? comSelo : portasSemTelhadoPorCima(comSelo, tetosAVista, new Set(deFora.map((w) => w.id)))
    const key = JSON.stringify([selos.map((w) => [w.id, w.x1, w.y1, w.x2, w.y2, w.door?.fechadura?.tipo]), scale, res])
    if (key === scene.lastSelosDasPortasKey) return
    scene.lastSelosDasPortasKey = key
    drawSelosDasPortas(scene.selosDasPortas, selos, scale, res)
    const el = containerRef.current
    if (el) el.dataset.selosDasPortas = String(selos.length)
  }

  function redrawPortasNoTelhado(scene: Scene): void {
    const { map: currentMap, vision: currentVision, explored: currentExplored, porAtravessar: toCross } = latestRef.current
    // As mesmas paredes da camada `doors` (o recorte devolve o mesmo resultado para a mesma entrada).
    const walls = wallsOnVisibleLayers(scene.culler.cull(currentMap, currentVision, currentExplored).walls, currentMap.hiddenLayers)
    const visiveis = scene.telhados.idsVisiveis()
    // O telhado que está sumindo já saiu do pacote (a ficha entrou): o polígono dele vem da olhada anterior.
    const tetos = new Map(salasComTetoDe(visibleRegions(currentMap.regions, currentMap.hiddenLayers)).map((s) => [s.id, s.points]))
    for (const [id, pontos] of scene.tetosDasPortas) if (visiveis.has(id) && !tetos.has(id)) tetos.set(id, pontos)
    scene.tetosDasPortas = tetos
    const salas = [...tetos].map(([id, points]) => ({ id, points }))
    const portas = portasNoTelhado(portasDeFora(walls, salas, currentMap.grid), visiveis, currentVision, currentExplored)
    const { scale } = scene.camera
    const res = scene.app.renderer.resolution
    redrawSelosDasPortas(scene, walls, salas.filter((sala) => visiveis.has(sala.id)), portas, scale, res)
    // Mesma receita de chave de `redrawWallsLayer`: a porta que troca `open` muda a chave e anima.
    const key = JSON.stringify([portas, scale, res, toCross, scene.pilha.assinaturaDa('portasNoTelhado')])
    if (key === scene.lastPortasNoTelhadoKey) return
    scene.lastPortasNoTelhadoKey = key
    const camadas = contextoDoJogador(currentMap)
    for (const { no, itens } of distribuir(portas, scene.pilha.nosDaFaixa('portasNoTelhado'), (w: Wall) => camadas.camadaDe('parede', w))) {
      if (no instanceof Graphics) scene.portasNoTelhadoPorNo.de(no).desenhar(no, itens, null, scale, res, new Set(toCross))
    }
    const el = containerRef.current
    if (el) el.dataset.portasNoTelhado = String(portas.length)
  }

  /**
   * Luz do mestre na tela do jogador: o halo para na parede em vez de
   * atravessar. O recorte é o MESMO raycast da visão (`visionSegments` +
   * `computeVisibility`, dentro de `drawLights`), sobre as paredes que o
   * jogador enxerga — parede de camada oculta não projeta sombra inexplicável.
   * Sem marcador: o ponto da origem é ferramenta de edição do mestre.
   *
   * Nada aqui depende do zoom (o gradiente acompanha o círculo em coordenadas
   * de mundo), então fica fora de `redrawZoomLayers`.
   */
  function redrawLights(scene: Scene): void {
    const currentMap = latestRef.current.map
    const lights = visibleLights(currentMap.lights, currentMap.hiddenLayers)
    // CHAVE DE REVISÃO (Luz L4b): mesmas referências = mesma revisão, e lista
    // nova com o mesmo conteúdo também (comparação por valor, sem serializar
    // luzes, paredes e chão a cada snapshot). A sombra usa o chão INTEIRO, não
    // o recortado da tela (`lastFloorKey` muda a cada pedaço explorado e
    // refaria o contorno da cena toda a cada passo).
    const revisao = scene.revisaoDasLuzes.de([currentMap.lights, currentMap.walls, chaoQueLimita(currentMap), currentMap.hiddenLayers, scene.pilha.assinaturaDa('lights')])
    // Tarde e noite com tinta: quem acende é o mapa de luz, e o halo de sempre some.
    const semHalo = tintaDoJogador(latestRef.current.luz) !== null
    if (revisao === scene.lightsRev && semHalo === scene.lightsSemHalo) return
    scene.lightsRev = revisao
    scene.lightsSemHalo = semHalo
    // Sem luz não há sombra a recortar: nada de contornar o chão da cena
    // inteira (numa cidade de milhares de salas, isso travava o celular).
    const opcoes = lights.length === 0 || semHalo ? { occluders: [], showMarkers: false, semHalo } : { occluders: obstaculosDasLuzes(scene, currentMap), showMarkers: false }
    // CAMADAS (fatia 4b): a luz de camada escolhida desenha no nó dela, com renderer (e gradientes) próprio.
    const camadas = contextoDoJogador(currentMap)
    for (const { no, itens } of distribuir(lights, scene.pilha.nosDaFaixa('lights'), (l: Light) => camadas.camadaDe('luz', l))) {
      scene.luzesPorNo.de(no).draw(no, itens, opcoes)
    }
  }

  /** Pontos acesos das luzes vistas de longe; depende do zoom (tamanho em px de tela). */
  function redrawFarLights(scene: Scene): void {
    const currentMap = latestRef.current.map
    const luzes = visibleLights(currentMap.lights, currentMap.hiddenLayers)
    const points = farLightPoints(luzes)
    const key = JSON.stringify([points, scene.camera.scale, scene.pilha.assinaturaDa('farLights')])
    if (key === scene.lastFarLightsKey) return
    scene.lastFarLightsKey = key
    const nos = scene.pilha.nosDaFaixa('farLights')
    if (nos.length === 1) {
      drawFarLights(scene.farLights, points, scene.camera.scale)
      return
    }
    // CAMADAS (fatia 4b): o ponto aceso de longe da luz de camada escolhida vai ao nó dela.
    const camadas = contextoDoJogador(currentMap)
    for (const { no, itens } of distribuir(luzes, nos, (l: Light) => camadas.camadaDe('luz', l))) {
      if (no instanceof Graphics) drawFarLights(no, farLightPoints(itens), scene.camera.scale)
    }
  }

  /**
   * Halo nas portas que o token do jogador alcança (mesmo alcance que o mestre
   * valida, `lib/doorReach.ts`). Trancada não ganha halo: ela não abre com
   * toque — o toque nela responde "Trancada".
   */
  function redrawDoorHints(scene: Scene): void {
    const { map: currentMap, ownTokens: own } = latestRef.current
    const ownSet = new Set(own)
    const tokens = currentMap.tokens.filter((t) => ownSet.has(t.id))
    const doors = visibleWalls(currentMap).filter(
      (w) => w.door !== null && !w.door.locked && tokens.some((t) => tokenReachesDoor(t, w, currentMap.grid)),
    )
    const { scale } = scene.camera
    const key = JSON.stringify([doors.map((w) => [w.id, w.x1, w.y1, w.x2, w.y2, w.door?.open]), scale, scene.pilha.assinaturaDa('doorHints')])
    if (key === scene.lastDoorHintsKey) return
    scene.lastDoorHintsKey = key
    // CAMADAS (fatia 4b): o halo da porta de camada escolhida vai ao nó dela.
    const camadas = contextoDoJogador(currentMap)
    for (const { no, itens } of distribuir(doors, scene.pilha.nosDaFaixa('doorHints'), (w: Wall) => camadas.camadaDe('parede', w))) {
      if (!(no instanceof Graphics)) continue
      no.clear()
      for (const door of itens) {
        no.moveTo(door.x1, door.y1)
          .lineTo(door.x2, door.y2)
          .stroke({ width: DOOR_HINT_WIDTH_PX / scale, color: DOOR_HINT_COLOR, alpha: DOOR_HINT_ALPHA, cap: 'round' })
      }
    }
    scene.doorHintsCount = doors.length
    // Para o e2e: canvas WebGL não é legível pelo DOM.
    const el = containerRef.current
    if (el) el.dataset.doorHints = String(doors.length)
  }

  /** Pino ou porta sob o ponto da TELA, dentro da folga do dedo; `map` se é chão. Só o que o jogador vê. */
  function tapTargetAtScreen(scene: Scene, screenX: number, screenY: number): TapTarget {
    const map = latestRef.current.map
    const point = scene.world.toLocal({ x: screenX, y: screenY })
    return findTapTarget(visiblePins(map.pins ?? [], map.hiddenLayers), visibleWalls(map), point, DOOR_TAP_TOLERANCE_PX / scene.camera.scale)
  }

  /**
   * Pino sob o ponto da TELA: o pino como está desenhado (crescido no zoom
   * afastado, `pinSizeScale`), com a folga de dedo da porta limitada ao
   * tamanho dele — de longe, um toque ao lado não abre pino que não aparece.
   */
  function pinAtScreen(scene: Scene, screenX: number, screenY: number): string | null {
    const map = latestRef.current.map
    const point = scene.world.toLocal({ x: screenX, y: screenY })
    const scale = scene.camera.scale
    // O pino à vista (no tamanho desenhado) ou, no lance de uma escada que leva a outro
    // andar, o pino invisível dela ("Subir"/"Descer"). Escada sem ligação não tem pino no recorte.
    const pin =
      findPinAt(visiblePins(map.pins ?? [], map.hiddenLayers), point, pinTapTolerance(DOOR_TAP_TOLERANCE_PX, scale), pinSizeScale(scale), pinSizeFloor(scale)) ??
      findStairPinAt({ stairs: map.stairs, pins: map.pins ?? [], hiddenLayers: map.hiddenLayers }, point, DOOR_TAP_TOLERANCE_PX / scale)
    return pin === null ? null : pin.id
  }

  /** BILHETE NO LUGAR: bilhete sob o ponto da TELA, com a mesma folga de dedo do pino. A seta não abre nada. */
  function markAtScreen(scene: Scene, screenX: number, screenY: number): string | null {
    const point = scene.world.toLocal({ x: screenX, y: screenY })
    const marca = acharBilheteEm(latestRef.current.map.marcas ?? [], point, DOOR_TAP_TOLERANCE_PX / scene.camera.scale)
    return marca === null ? null : marca.id
  }

  /** DOCUMENTOS: o papel no chão sob o ponto da TELA (o de cima vence), com a folga de dedo do pino. Só quando alguém ouve o toque. */
  function papelAtScreen(scene: Scene, screenX: number, screenY: number): string | null {
    const { map, onPapelTocar: tocar } = latestRef.current
    if (tocar === undefined) return null
    const papeis = map.papeisNoChao ?? SEM_PAPEIS
    const point = scene.world.toLocal({ x: screenX, y: screenY })
    const folga = DOOR_TAP_TOLERANCE_PX / scene.camera.scale
    for (let i = papeis.length - 1; i >= 0; i--) {
      const papel = papeis[i]
      // O tamanho que o mestre deu ao papel (ausente = 1) cresce o alvo junto com o desenho.
      const alcance = map.grid * RAIO_DO_PAPEL_EM_CASAS * (papel.tamanho ?? 1) + folga
      if (Math.hypot(papel.x - point.x, papel.y - point.y) <= alcance) return papel.id
    }
    return null
  }

  /** DOCUMENTOS: o retângulo do papel `papelId` na janela (a leitura abre dele); `null` = não está no recorte de agora. */
  function papelNaTela(scene: Scene, papelId: string): RetanguloNaTela | null {
    const { map } = latestRef.current
    const papel = (map.papeisNoChao ?? SEM_PAPEIS).find((candidato) => candidato.id === papelId)
    if (papel === undefined) return null
    const centro = scene.world.toGlobal({ x: papel.x, y: papel.y })
    const caixa = scene.app.canvas.getBoundingClientRect()
    const lado = map.grid * RAIO_DO_PAPEL_EM_CASAS * (papel.tamanho ?? 1) * 2 * scene.camera.scale
    return { left: caixa.left + centro.x - lado / 2, top: caixa.top + centro.y - lado / 2, width: lado, height: lado }
  }

  /**
   * Ficha ALHEIA sob o ponto da TELA, com a mesma folga de dedo do pino. Só
   * quando alguém ouve o toque: sem quem abra o cartão, a ficha não pode
   * virar alvo de cursor à toa. Porta sob o mesmo
   * dedo: a ficha só ganha no miolo dela (`findTappedOtherToken`) — senão a
   * porta ao lado de um NPC nunca mais abria pelo toque.
   */
  function otherTokenAtScreen(scene: Scene, screenX: number, screenY: number): string | null {
    const { map, ownTokens: own, onTokenOpen: open } = latestRef.current
    if (open === undefined) return null
    const point = scene.world.toLocal({ x: screenX, y: screenY })
    const token = findTappedOtherToken(map.tokens, own, visibleWalls(map), point, map.grid, DOOR_TAP_TOLERANCE_PX / scene.camera.scale)
    return token === null ? null : token.id
  }

  /**
   * BATALHA F2 (S4): com a mira armada, a ficha sob o ponto da TELA — qualquer
   * uma desenhada agora, a dele inclusive —, a de cima primeiro, com a folga
   * de dedo do pino. A porta não disputa: mirando, o toque não abre porta.
   */
  function fichaDaMiraAtScreen(scene: Scene, screenX: number, screenY: number): string | null {
    const { map } = latestRef.current
    const point = scene.world.toLocal({ x: screenX, y: screenY })
    const desenhadas = map.tokens.filter((token) => scene.tokenViews.get(token.id)?.wrapper.visible === true)
    // Sem "fichas próprias" a pular: na mira, a dele também é alvo.
    const token = findOtherTokenAt(desenhadas, [], point, map.grid, DOOR_TAP_TOLERANCE_PX / scene.camera.scale)
    return token === null ? null : token.id
  }

  /** BATALHA F2 (S4): a posição de tela de uma ficha desenhada agora (`ConsultaDaFichaNaTela`), em px da janela. */
  function fichaNaTela(tokenId: string): FichaNaTela | null {
    const scene = sceneRef.current
    const view = scene?.tokenViews.get(tokenId)
    if (scene === null || view === undefined || !view.wrapper.visible) return null
    const naTela = scene.world.toGlobal(view.wrapper.position)
    const caixa = scene.app.canvas.getBoundingClientRect()
    return { x: caixa.left + naTela.x, y: caixa.top + naTela.y, raio: view.radius * scene.camera.scale }
  }

  /**
   * ITEM NO MAPA: a imagem de item no chão sob o ponto da TELA, a de cima
   * primeiro, com a folga de dedo do pino. Só quando alguém ouve o toque (como
   * a ficha alheia), e só o que veio no recorte e nas camadas à mostra.
   */
  function itemNoChaoAtScreen(scene: Scene, screenX: number, screenY: number): string | null {
    const { map, onItemNoChaoOpen: open } = latestRef.current
    if (open === undefined) return null
    const point = scene.world.toLocal({ x: screenX, y: screenY })
    const prop = itemNoChaoNoPonto(visibleProps(map.props, map.hiddenLayers), point, DOOR_TAP_TOLERANCE_PX / scene.camera.scale)
    return prop === null ? null : prop.id
  }

  /** BAÚ, CAIXA E BARRIL: o objeto fechado sob o dedo (o de cima vence), com a folga do toque na porta. */
  function objetoAbrivelAtScreen(scene: Scene, screenX: number, screenY: number): string | null {
    const { map, onObjetoAbrir: abrir } = latestRef.current
    if (abrir === undefined) return null
    const point = scene.world.toLocal({ x: screenX, y: screenY })
    const props = visibleProps(map.props, map.hiddenLayers)
    for (let i = props.length - 1; i >= 0; i--) {
      const prop = props[i]
      if (prop.abrivel === 'fechado' && distanciaAoObjeto(prop, point) <= DOOR_TAP_TOLERANCE_PX / scene.camera.scale) return prop.id
    }
    return null
  }

  /**
   * JOGOS DE MESA: a mesa de jogo sob o dedo (a de cima vence). Sem folga: só
   * DENTRO do tampo, para o toque perto da porta continuar sendo da porta.
   */
  function mesaDeJogoAtScreen(scene: Scene, screenX: number, screenY: number): string | null {
    const { map, onMesaTocar: tocar } = latestRef.current
    if (tocar === undefined) return null
    const point = scene.world.toLocal({ x: screenX, y: screenY })
    const props = visibleProps(map.props, map.hiddenLayers)
    for (let i = props.length - 1; i >= 0; i--) {
      const prop = props[i]
      if (ehMesaDeJogo(prop) && distanciaAoObjeto(prop, point) === 0) return prop.id
    }
    return null
  }

  /**
   * Pinta os pinos no tamanho deste zoom. `pins` já vem do recorte do mestre
   * (lib/fogFilter.ts) e das camadas ocultas: o que chega é o que se toca.
   */
  function paintPins(scene: Scene, pins: Pin[]): void {
    const sizeScale = pinSizeScale(scene.camera.scale)
    const sizeFloor = pinSizeFloorFor(pins, scene.camera.scale)
    scene.pinsSizeScale = sizeScale
    scene.pinsSizeFloor = sizeFloor
    // CAMADAS (fatia 4b): o pino de camada escolhida desenha no nó dela, com renderer próprio.
    const camadas = contextoDoJogador(latestRef.current.map)
    for (const { no, itens } of distribuir(pins, scene.pilha.nosDaFaixa('pins'), (p: Pin) => camadas.camadaDe('pino', p))) {
      scene.pinosPorNo.de(no).draw(no, itens, null, undefined, sizeScale, sizeFloor)
    }
  }

  /**
   * Os pinos pintados já não servem a este zoom: mudou o fator de tamanho
   * mínimo (de perto ele é sempre 1) ou o piso do pino reduzido (sem pino
   * reduzido ele é sempre 0; de perto, sempre `PIN_ESCALA_MIN`).
   */
  function pinsForaDoZoom(scene: Scene, pins: readonly Pin[]): boolean {
    const scale = scene.camera.scale
    return pinSizeScale(scale) !== scene.pinsSizeScale || pinSizeFloorFor(pins, scale) !== scene.pinsSizeFloor
  }

  /** Zoom: os pinos só repintam quando o tamanho deles na tela muda (`pinsForaDoZoom`). */
  function redrawPinsForZoom(scene: Scene): void {
    const map = latestRef.current.map
    const pins = visiblePins(map.pins ?? [], map.hiddenLayers)
    redrawSelosDosObjetos(scene)
    if (!pinsForaDoZoom(scene, pins)) return
    paintPins(scene, pins)
  }

  /**
   * BAÚ, CAIXA E BARRIL (16/11/2026): o selo nos objetos que o recorte deu como `'fechado'` (o minigame
   * ligado pelo mestre), nas camadas visíveis e com o meio na visão de agora. Mesmo fator de tela dos pinos;
   * o renderer só repinta quando a lista ou o tamanho mudam.
   */
  function redrawSelosDosObjetos(scene: Scene): void {
    const { map, vision } = latestRef.current
    const k = pinSizeScale(scene.camera.scale)
    scene.selosDosObjetosCount = scene.selosDosObjetos.desenhar(selosDosObjetos(visibleProps(map.props, map.hiddenLayers), vision, k), k)
    const el = containerRef.current
    const contagem = String(scene.selosDosObjetosCount)
    if (el && el.dataset.selosDosObjetos !== contagem) el.dataset.selosDosObjetos = contagem
  }

  /**
   * TODOS os pinos sob o ponto da TELA, do mais perto ao mais longe, com a
   * mesma folga de dedo de `pinAtScreen` (o pino como está desenhado, crescido
   * no zoom afastado). Só o toque curto pergunta por eles: com dois pinos no
   * mesmo ponto, o de baixo deixa de ser inalcançável.
   */
  function pinsAtScreen(scene: Scene, screenX: number, screenY: number): string[] {
    const map = latestRef.current.map
    const point = scene.world.toLocal({ x: screenX, y: screenY })
    const scale = scene.camera.scale
    const ids = findPinsAt(
      visiblePins(map.pins ?? [], map.hiddenLayers),
      point,
      pinTapTolerance(DOOR_TAP_TOLERANCE_PX, scale),
      pinSizeScale(scale),
      pinSizeFloor(scale),
    ).map(
      (pin) => pin.id,
    )
    // O pino invisível da escada que leva a outro andar entra por último, como em `pinAtScreen`.
    const stairPin = findStairPinAt({ stairs: map.stairs, pins: map.pins ?? [], hiddenLayers: map.hiddenLayers }, point, DOOR_TAP_TOLERANCE_PX / scale)
    return stairPin === null || ids.includes(stairPin.id) ? ids : [...ids, stairPin.id]
  }

  /**
   * TEXTO DA SALA: Sala cujo NOME está sob o ponto da tela e cujo texto já
   * chegou ao jogador. A caixa do rótulo é medida com todas as Salas (o rótulo
   * desvia das filhas) e com as fichas (o rótulo sai de baixo delas), como no
   * desenho; só depois se pergunta se aquela tem texto.
   */
  function roomTextAtScreen(scene: Scene, screenX: number, screenY: number): string | null {
    const map = latestRef.current.map
    const point = scene.world.toLocal({ x: screenX, y: screenY })
    // Mesmos rótulos do desenho (o prédio com a contagem de cômodos): a caixa do toque é a do nome desenhado.
    // NOMES DOS LUGARES: o toque na pílula é o toque no nome.
    const naPilula = scene.nomesDosLugares.lugarEm(screenX, screenY)
    if (naPilula !== null) {
      const lugar = map.regions.find((r) => r.id === naPilula)
      if (lugar !== undefined && hasEnterText(lugar.room)) return lugar.id
    }
    const rotulos = regioesSemPilula(regioesComContagem(visibleRegions(map.regions, map.hiddenLayers)), nomesDosLugaresLigados(map))
    const region = findRoomLabelAt(rotulos, point, map.grid, scene.camera.scale, roomLabelObstacles(map))
    return region !== null && hasEnterText(region.room) ? region.id : null
  }

  /**
   * MODO OLHAR: o toque curto em (`screenX`, `screenY`) acionaria algo do
   * jogador (pino, bilhete, ficha alheia, porta, nome de Sala)? A mesma busca
   * do toque de verdade, só que sem agir: no chão vazio não há recado.
   */
  function toqueAcionaria(scene: Scene, screenX: number, screenY: number): boolean {
    return (
      pinsAtScreen(scene, screenX, screenY).length > 0 ||
      markAtScreen(scene, screenX, screenY) !== null ||
      papelAtScreen(scene, screenX, screenY) !== null ||
      otherTokenAtScreen(scene, screenX, screenY) !== null ||
      itemNoChaoAtScreen(scene, screenX, screenY) !== null ||
      objetoAbrivelAtScreen(scene, screenX, screenY) !== null ||
      mesaDeJogoAtScreen(scene, screenX, screenY) !== null ||
      tapTargetAtScreen(scene, screenX, screenY).kind !== 'map' ||
      roomTextAtScreen(scene, screenX, screenY) !== null
    )
  }

  /**
   * Contornos do último avistamento neste instante: cria ou reusa a view de
   * cada um, atualiza o "há N s", esconde os que venceram e publica quantos
   * estão na tela em `data-last-seen-count`.
   */
  function syncLastSeen(scene: Scene, now: number): void {
    const { map: currentMap, settings: currentSettings } = latestRef.current
    scene.lastSeenMemory = forgetExpired(scene.lastSeenMemory, now)
    const live = liveGhosts(scene.lastSeenMemory, now)
    const liveIds = new Set(live.map((ghost) => ghost.tokenId))
    for (const [id, view] of scene.ghostViews) {
      if (!liveIds.has(id)) view.wrapper.visible = false
    }
    for (const ghost of live) {
      let view = scene.ghostViews.get(ghost.tokenId)
      if (view === undefined) {
        view = createGhostView()
        scene.lastSeen.addChild(view.wrapper)
        scene.ghostViews.set(ghost.tokenId, view)
      }
      paintGhostView(view, ghost, currentMap.grid, scene.camera.scale)
      const text = lastSeenLabel(ghost, now, currentSettings.showNames)
      if (view.label.text !== text) view.label.text = text
      // O "há N s" é a razão do contorno: aparece mesmo com os nomes desligados.
      sizeTokenLabel(view.label, scene.camera.scale, true)
      view.wrapper.position.set(ghost.x, ghost.y)
      view.wrapper.visible = true
    }
    scene.lastSeenCount = live.length
    // Contagem para o e2e escrita aqui, por todo caminho que sincroniza (pacote,
    // ticker e zoom): senão um zoom que vence o contorno deixa o DOM atrasado.
    const el = containerRef.current
    const count = String(live.length)
    if (el && el.dataset.lastSeenCount !== count) el.dataset.lastSeenCount = count
  }

  /** Só o zoom (ou a resolução) mudou: nada de chão ou névoa. */
  function redrawZoomLayers(scene: Scene): void {
    redrawGridLayer(scene)
    redrawPropsLayer(scene)
    redrawStairsLayer(scene)
    redrawWallsLayer(scene)
    redrawPortasNoTelhado(scene)
    redrawDoorHints(scene)
    redrawPinsForZoom(scene)
    redrawFarLights(scene)
    scene.roomNamesRenderer.setCameraScale(scene.camera.scale)
    scene.nomesDosLugares.setCameraScale(scene.camera.scale)
    // De perto, o corpo da nuvem esmaece (a sombra não): só opacidade.
    scene.nuvens.setTela(scene.camera.scale, scene.app.screen.width)
    const { showNames } = latestRef.current.settings
    for (const view of scene.tokenViews.values()) {
      sizeTokenView(view, scene.camera.scale, showNames)
      syncOwnerRing(view, scene.camera.scale)
      syncFacingNib(view, scene.camera.scale)
      placeCompanionLabel(view)
    }
    // O nome tem tamanho fixo na tela: o zoom muda a caixa dele no mundo, e quem se cruza.
    separarNomesDasFichas(scene.tokenViews, latestRef.current.map.tokens)
    syncLastSeen(scene, Date.now())
    // A borda da Muralha tem largura em px de tela.
    redrawMuralhas(scene)
  }

  /**
   * L7 (MUR): as Muralhas de pé na batalha (`muralhas`, do estado que o host manda), com a cara de pedra da Muralha do
   * mestre e da Arena (`pixi/drawZonas.ts`): o véu, a borda por fora, a nova entrando em 200 ms; a que acaba some junto
   * com o estado. Sob a névoa, como as paredes do mapa. Só desenha quando as Muralhas, a grade ou o zoom mudam; o
   * elemento conta as casas pintadas (`data-muralhas`), para a jornada. Hexagonal, nenhuma (como no mestre).
   */
  function redrawMuralhas(scene: Scene): void {
    const { muralhas: atuais, armadilhas: armadilhasAgora, map: atual } = latestRef.current
    const chave = [atuais, armadilhasAgora, atual.grid, atual.gridShape, scene.camera.scale]
    if (sameRefs(scene.ultimasMuralhas, chave)) return
    scene.ultimasMuralhas = chave
    const zonas = atual.gridShape === 'hex' ? [] : muralhasNoMapa(atuais, atual.grid)
    // L8 (ARM): as armadilhas que ele vê, na mesma camada (sob a névoa), com o véu de perigo.
    const armadilhas = atual.gridShape === 'hex' ? [] : armadilhasNoMapa(armadilhasAgora, atual.grid)
    desenharZonasNaCamada(scene.muralhasDaBatalha, [...armadilhas, ...zonas], scene.camera.scale, { ticker: scene.app.ticker, reducedMotion: prefersReducedMotion })
    const el = containerRef.current
    if (el) el.dataset.muralhas = String(zonas.reduce((casas, zona) => casas + zona.casas.length, 0))
    if (el) el.dataset.armadilhas = String(armadilhas.reduce((casas, zona) => casas + zona.casas.length, 0))
  }

  function redraw(scene: Scene): void {
    const {
      map: currentMap,
      vision: currentVision,
      explored: currentExplored,
      concealed: currentConcealed,
      hazards: currentHazards,
      gatilhos: currentTriggers,
      glimpses: currentGlimpses,
      peek: currentPeek,
      ownTokens: own,
      waitingTokens: waiting,
      settings: currentSettings,
    } = latestRef.current
    const hidden = currentMap.hiddenLayers
    // QUADRO PELA METADE (0.6.32): a camada que lançou no desenho volta a tentar a cada mudança.
    scene.quadro.liberar()
    // ESTILO DO MAPA: o da cena que o recorte trouxe (ele copia `...map`), antes de qualquer pintura.
    if (definirEstiloDaCena(estiloDoMapa(currentMap))) esquecerChavesDoEstilo(scene)
    // A pilha antes de qualquer pintura: os nós da lista de camadas do jogador.
    atualizarPilha(scene)
    // Antes de qualquer camada mudar: a foto da sala cujo teto vai fechar.
    naCamada('telhados (foto)', () => fotografarTelhadosQueFecham(scene, currentMap))
    const worldWidth = currentMap.width * currentMap.grid
    const worldHeight = currentMap.height * currentMap.grid

    naCamada('grade', () => redrawGridLayer(scene))
    // MODO BATALHA (B5): barato sem mudança (`definir` compara batalha e grade do mapa).
    naCamada('gradeDaBatalha', () => scene.gradeDaBatalha.definir(latestRef.current.batalha, currentMap))
    // Chão só da vizinhança conhecida: o contorno (caro) sai de dezenas de
    // peças, não das milhares da cena. Ordem preservada (peça que apaga).
    // Render fiel fica com o chão INTEIRO: ele rasteriza o mapa todo de uma
    // vez, e recortar faria a chave do chão mudar a cada pedaço explorado —
    // o mapa inteiro rasterizado de novo a cada passo.
    const drawnFloor = isRasterMode(currentMap)
      ? currentMap.floor
      : scene.culler.cull(currentMap, currentVision, currentExplored).floor
    scene.floorDrawn = drawnFloor.length
    // TERRENO DO CHÃO: com os efeitos do mapa, a peça com material vai para o terreno (acima das
    // texturas, só no conhecido); no modo leve e no render fiel ela volta à cor lisa, no chão de baixo.
    const comTerreno = efeitosDoMapaLigados(currentSettings) && !modoLeve && !isRasterMode(currentMap)
    naCamada('floor', () => redrawFloor(scene, { ...currentMap, floor: drawnFloor }, comTerreno))
    naCamada('terreno', () =>
      scene.terreno.atualizar(
        comTerreno && !currentMap.hiddenLayers.includes('salas')
          ? { cena: `${currentMap.id}|${pisoDe(drawnFloor[0] ?? {})}`, mapa: currentMap, floor: drawnFloor, importadas: currentMap.texturasImportadas }
          : null,
      ),
    )
    // ÁGUA: só a do recorte (a camada Chão escondida dos jogadores já não manda nenhuma). Sem os
    // efeitos do mapa ela fica parada, como a fumaça; o campo só se refaz quando a lista muda.
    // O entorno sai SÓ do que o jogador recebe (as salas, o Chão Liso desenhado e as construções do recorte):
    // a sala secreta que não chega a ele não abre buraco na água nem tira a margem da beira.
    const entornoDaAguaDoJogador = entornoDaAgua({
      largura: currentMap.width * currentMap.grid,
      altura: currentMap.height * currentMap.grid,
      regioes: currentMap.regions,
      ocultas: hidden,
      // As peças lisas que ele recebe e o Chão desenha (`redrawFloor`): a conta da metade só com elas.
      chao: isRasterMode(currentMap) || hidden.includes('salas') ? SEM_CHAO_DA_AGUA : comTerreno ? pecasLisas(drawnFloor) : drawnFloor,
      passo: currentMap.floorStyle.sampleStep,
      props: currentMap.props,
    })
    naCamada('agua', () => {
      scene.agua.atualizar({ cena: currentMap.id, aguas: currentMap.aguas ?? [], grid: currentMap.grid, entorno: entornoDaAguaDoJogador })
      // As pontes do recorte que a água cobre na Alta (sem a camada Objetos, nenhuma).
      scene.agua.setPontes(hidden.includes('objetos') ? undefined : currentMap.props)
      scene.agua.setAnimar(efeitosDoMapaLigados(currentSettings) && !modoLeve)
      scene.cachoeira.setAnimar(efeitosDoMapaLigados(currentSettings) && !modoLeve)
    })

    const regions = visibleRegions(currentMap.regions, hidden)
    scene.pisoDaCena.contexto = contextoDoPiso(scene, currentMap)
    naCamada('regions', () => scene.regionsRenderer.draw(scene.regionLayers, regions))
    const drawings = visibleDrawings(currentMap.drawings, hidden)
    // RELEVO: só das regiões e dos desenhos que chegaram no recorte. Modo leve
    // (o jogador desligou "Efeitos do mapa", ou o WebGL deste aparelho já caiu
    // uma vez): nada.
    const comRelevo = relevoLigado(currentMap) && efeitosDoMapaLigados(currentSettings) && !modoLeve
    // A origem de cada efeito sai só do conhecido (visão e explorado): a região
    // e o desenho chegam inteiros no recorte, e a sombra de uma costa (ou de
    // uma divisa) ainda na névoa cairia no que ele já viu (`ConhecidoDoRelevo`).
    naCamada('relevo', () => scene.relevo.atualizar(
      comRelevo
        ? {
            cena: currentMap.id,
            mapa: currentMap,
            // ÁGUA: fora do continente, região de água não é terra (`regioesDaTerra`).
            regioes: regioesDaTerra(currentMap, regions),
            desenhos: drawings,
            // PENHASCO: só os riscos que o recorte trouxe (junto do conhecido).
            penhascos: currentMap.penhascos,
            conhecido: { visao: currentVision, explorado: currentExplored },
            // TEXTURAS do recorte: o chão do alto da borda do penhasco Desenhado.
            texturas: currentMap.texturas,
          }
        : null,
    ))
    // BARRANCO: só o que o recorte trouxe (o que ele já viu). Vale até no modo leve:
    // o barranco segura a ficha, e a tela tem de mostrar por quê.
    const barrancoDoRecorte = currentMap.barranco
    // ABISMO: o mesmo molde; todos os do recorte são do piso do grupo.
    const abismosDoRecorte = currentMap.abismos
    scene.barrancoContainer.visible = barrancoDoRecorte !== undefined || abismosDoRecorte !== undefined
    // O material de cada barranco já vem escrito pelo mestre (`barrancoComMaterial`); o chão pintado
    // do recorte só escolhe a linha da borda no estilo Desenhado.
    naCamada('barranco', () => scene.barranco.atualizar(
      barrancoDoRecorte === undefined
        ? null
        : { barranco: barrancoDoRecorte, piso: pisoDoRecorte(barrancoDoRecorte), grid: currentMap.grid, chao: chaoPintadoDoPiso(currentMap, pisoDoRecorte(barrancoDoRecorte)) },
    ))
    naCamada('abismo', () => scene.abismo.atualizar(abismosDoRecorte === undefined ? null : { abismos: abismosDoRecorte, piso: abismosDoRecorte[0]?.piso ?? 0, grid: currentMap.grid, paredes: currentMap.walls }))
    // A CACHOEIRA: a água do recorte nos abismos do recorte (os dois só com o que ele conhece).
    naCamada('cachoeira', () => scene.cachoeira.atualizar(abismosDoRecorte === undefined ? null : { cena: currentMap.id, aguas: currentMap.aguas ?? [], abismos: abismosDoRecorte, piso: abismosDoRecorte[0]?.piso ?? 0, grid: currentMap.grid }))
    // TEXTURAS: só os passos que o recorte trouxe; o balde enche as formas do
    // recorte. Modo leve ("Efeitos do mapa" desligado, ou o WebGL já caiu): nada.
    naCamada('texturas', () => scene.texturas.atualizar(
      currentMap.texturas !== undefined && efeitosDoMapaLigados(currentSettings) && !modoLeve
        ? {
            // PISOS: o recorte só traz os passos do piso da ficha (todos com o mesmo
            // `piso`). A ficha que troca de piso cai em "cena nova": a pintura do piso
            // anterior sai NA HORA, em vez de ficar ~250 ms por cima da planta nova.
            cena: `${currentMap.id}|${pisoDe(currentMap.texturas[0] ?? {})}`,
            mapa: currentMap,
            passos: currentMap.texturas,
            importadas: currentMap.texturasImportadas,
            regioes: regions,
            desenhos: drawings,
          }
        : null,
    ))
    // CARIMBOS: só os objetos que o recorte trouxe. Ficam também no modo leve
    // (são o que o mestre pôs no mapa: a mata, o oásis, as pedras), só sem a
    // camada de sombras — a parte que pesa na memória do celular fraco.
    naCamada('carimbos', () => scene.carimbos.atualizar(
      currentMap.carimbos !== undefined
        ? {
            cena: currentMap.id,
            mapa: currentMap,
            carimbos: currentMap.carimbos,
            importados: currentMap.carimbosImportados,
            sombras: efeitosDoMapaLigados(currentSettings) && !modoLeve,
          }
        : null,
    ))
    // NUVENS: as mesmas do mestre (só o tamanho do mapa e o relógio). Modo leve
    // (sem "Efeitos do mapa", ou o WebGL já caiu uma vez): nenhuma, e nada roda por quadro.
    naCamada('nuvens', () => {
      scene.nuvens.setTela(scene.camera.scale, scene.app.screen.width)
      scene.nuvens.atualizar(
        nuvensLigadas(currentMap) && efeitosDoMapaLigados(currentSettings) && !modoLeve ? { cena: currentMap.id, mapa: currentMap } : null,
      )
    })
    // NEBLINA: é o mestre quem a põe, então fica à vista mesmo sem "Efeitos do
    // mapa" (aí parada); só o modo leve (o WebGL já caiu uma vez) a tira.
    naCamada('neblina', () => scene.neblina.atualizar(
      modoLeve || !temNeblina(currentMap)
        ? null
        : {
            largura: currentMap.width * currentMap.grid,
            altura: currentMap.height * currentMap.grid,
            grid: currentMap.grid,
            inteira: intensidadeDoMapaInteiro(currentMap),
            densidade: densidadeDoMapaInteiro(currentMap),
            pintada: currentMap.neblinaPintada,
            animar: efeitosDoMapaLigados(currentSettings),
          },
    ))
    // AMBIENTE: as partículas são movimento (saem no modo leve e sem "Efeitos do mapa"); o
    // abrigo vale também para a neblina. O seco vem SÓ das salas que o host pôs no recorte.
    // As poças do terreno saem só das peças já cortadas ao conhecido, e só quando o terreno se
    // desenha (a mesma lista e a mesma condição do `scene.terreno` acima: camada escondida, nada).
    naCamada('ambiente', () => atualizarAmbienteDoJogador(
      scene.ambiente,
      scene.neblina,
      currentMap,
      !modoLeve,
      !modoLeve && efeitosDoMapaLigados(currentSettings),
      comTerreno && !currentMap.hiddenLayers.includes('salas') ? drawnFloor : undefined,
    ))
    // PARTÍCULAS DA CENA: são só movimento, então saem sem "Efeitos do mapa" e no modo leve.
    // Só aparecem onde o jogador enxerga (a camada fica acima da névoa), e quem
    // diz se a cena não tem fogo é o host (`particulasDoJogador`). Ligar e
    // recortar são um passo só (`atualizarParticulasDoJogador`).
    naCamada('particulas', () => atualizarParticulasDoJogador(
      scene.particulas,
      currentMap.id,
      modoLeve || !efeitosDoMapaLigados(currentSettings) ? null : particulasDoJogador(currentMap),
      { ver: currentVision, esconder: currentConcealed },
    ))
    // Portão por referência (`contentChanged`): o passo da ficha não serializa as salas.
    // Sem perigo à vista a chave é vazia: não serializa as salas à toa.
    const perigosChanged = contentChanged(scene.perigosKey, [currentMap.perigos, currentMap.regions, hidden], () =>
      currentMap.perigos === undefined ? '' : JSON.stringify([currentMap.perigos, regions.map((r) => [r.id, r.points])]),
    )
    if (perigosChanged) naCamada('perigos', () => drawPerigos(scene.perigos, regions, currentMap.perigos ?? []))

    const nosDosDesenhos = scene.pilha.assinaturaDa('drawings')
    const nosDosCaminhos = scene.pilha.assinaturaDa('paths')
    // O estilo entra: virar Desenhado põe a trilha do pacote nos caminhos sem eles mudarem.
    if (contentChanged(scene.drawingsKey, [currentMap.drawings, hidden, nosDosDesenhos, nosDosCaminhos, desenhadoLigado()], () => JSON.stringify(drawings))) naCamada('drawings', () => {
      // Os do botão Desenho por baixo da borda da sala; o Caminho por cima (o
      // Texto tem renderer próprio e `drawDrawings` o pula). Cada nó da faixa
      // com os da camada dele; mapa de hoje = um nó, a mesma lista.
      const camadasDosDesenhos = contextoDoJogador(currentMap)
      const deDesenho = (d: Drawing) => camadasDosDesenhos.camadaDe('desenho', d)
      for (const { no, itens } of distribuir(drawings.filter(desenhoFicaSobAsSalas), scene.pilha.nosDaFaixa('drawings'), deDesenho)) {
        if (no instanceof Graphics) drawDrawings(no, itens)
      }
      const contextoDosCaminhos = contextoDoPiso(scene, currentMap)
      for (const { no, itens } of distribuir(drawings.filter((d) => !desenhoFicaSobAsSalas(d)), scene.pilha.nosDaFaixa('paths'), deDesenho)) {
        scene.caminhos.pintar(no, itens, (traco) => drawDrawings(traco, itens), contextoDosCaminhos)
      }
    })
    naCamada('props', () => redrawPropsLayer(scene))
    naCamada('stairs', () => redrawStairsLayer(scene))

    naCamada('walls', () => redrawWallsLayer(scene))
    naCamada('doorHints', () => redrawDoorHints(scene))
    const walls = visibleWalls(currentMap)
    scene.wallsCount = walls.length
    const raster = isRasterMode(currentMap)

    // Grade só dentro do piso (salas com parede + chão por peças): fora dele o
    // jogador não vê grade. Render fiel não tem contorno vetorial: vale o mapa.
    if (gridMaskChanged(scene, currentMap, walls, regions, raster)) naCamada('gridMask', () => {
      const floorPolygons = raster || hidden.includes('salas') ? [] : scene.floorRenderer.polygons()
      const hasFloor = raster
        ? (scene.gridMask.clear().rect(0, 0, worldWidth, worldHeight).fill({ color: 0xffffff }), true)
        : buildFloorMask(scene.gridMask, regions, walls, floorPolygons)
      scene.grid.visible = hasFloor
    })

    // PORTAS POR ATRAVESSAR: o prédio mostra quantos cômodos dele o jogador já viu (contados do próprio recorte).
    // NOMES DOS LUGARES: com a chave ligada, o nome com pílula não sai também na plaquinha.
    const comNomesDosLugares = nomesDosLugaresLigados(currentMap)
    const rotulos = regioesComContagem(regions)
    naCamada('roomNames', () => scene.roomNamesRenderer.draw(
      scene.roomNames,
      regioesSemPilula(rotulos, comNomesDosLugares),
      currentMap.grid,
      scene.camera.scale,
      roomLabelObstacles(currentMap),
    ))
    naCamada('nomesDosLugares', () => redrawNomesDosLugares(scene, currentMap, comNomesDosLugares ? rotulos : null, drawings, hidden, {
      conhecido: { visao: currentVision, explorado: currentExplored },
      // A camada das pílulas fica ACIMA do preto da zona oculta: lugar com o ponto da haste lá dentro não ganha pílula.
      ocultos: currentConcealed,
      // Modo leve (sem "Efeitos do mapa", ou o WebGL já caiu): o nome aparece já assentado.
      animar: efeitosDoMapaLigados(currentSettings) && !modoLeve,
    }))
    scene.nomesDosLugares.camada.visible = currentSettings.showNames
    naCamada('textLabels', () => scene.textLabelsRenderer.draw(scene.textLabels, drawings))
    scene.roomNames.visible = currentSettings.showNames
    scene.textLabels.visible = currentSettings.showNames
    // O rótulo de um nó criado (camada com opacidade própria) segue o mesmo "Mostrar nomes".
    for (const { no } of scene.pilha.nosDaFaixa('propLabels')) no.visible = currentSettings.showNames
    scene.naParede.rotulos.visible = currentSettings.showNames
    scene.construcoes.rotulos.visible = currentSettings.showNames
    scene.construcoes.atras.rotulos.visible = currentSettings.showNames

    naCamada('lights', () => redrawLights(scene))
    naCamada('hazards', () => redrawHazards(scene, currentHazards, currentVision))
    naCamada('triggers', () => redrawTriggers(scene, currentTriggers))
    naCamada('fog', () => redrawFog(scene, currentMap, currentVision, currentExplored, currentSettings.exploredBrightness, corposDaNevoa(scene, currentMap, currentVision, currentExplored)))
    naCamada('penumbra', () => atualizarPenumbra(scene, currentMap, currentVision, currentExplored, latestRef.current.olhares))
    naCamada('concealed', () => redrawConcealed(scene, currentConcealed))
    naCamada('farLights', () => redrawFarLights(scene))
    naCamada('roofs', () => redrawRoofs(scene, regions, currentPeek, currentMap.id, currentMap.grid))
    // FOGO (V4, P33): o brilho, as línguas, as fagulhas e a fumaça só onde ele
    // enxerga, ou em cima de um telhado que ele recebeu (o telhado fica acima da
    // névoa: a casa queimando vista de fora); nunca no preto da zona oculta.
    naCamada('fogos', () => scene.fogos.recortar({
      ver: [...currentVision, ...regions.filter((r) => roomHasRoof(r.room) && r.points.length >= 3).map((r) => r.points)],
      esconder: currentConcealed,
    }))
    if (currentGlimpses !== scene.lastRoofCut) {
      scene.lastRoofCut = currentGlimpses
      naCamada('roofCut', () => applyRoofCut(scene.roofs, scene.roofCut, currentGlimpses))
    }
    // Depois dos telhados: o que acabou de sair do pacote ainda está sumindo e segura a porta dele por cima.
    naCamada('portasNoTelhado', () => redrawPortasNoTelhado(scene))

    // O recorte do mestre já tirou daqui todo pino que este jogador não pode
    // ver (lib/fogFilter.ts): o que chegou é o que ele pode tocar.
    const marcas = currentMap.marcas ?? []
    if (contentChanged(scene.marksKey, [currentMap.marcas], () => JSON.stringify(marcas))) naCamada('marks', () => drawMarcas(scene.marks, marcas))
    const papeisNoChao = currentMap.papeisNoChao ?? SEM_PAPEIS
    if (contentChanged(scene.papeisKey, [currentMap.papeisNoChao, currentMap.grid], () => JSON.stringify([currentMap.grid, papeisNoChao]))) {
      naCamada('papeis', () => drawDocumentos(scene.papeis, papeisNoChao, currentMap.grid))
    }

    const pins = visiblePins(currentMap.pins ?? [], hidden)
    // Antes do `||`: o portão dos pinos guarda o que viu mesmo quando o zoom já pede a repintura.
    const pinsChanged = contentChanged(scene.pinsKey, [currentMap.pins, hidden, scene.pilha.assinaturaDa('pins')], () => JSON.stringify(pins))
    if (pinsChanged || pinsForaDoZoom(scene, pins)) naCamada('pins', () => paintPins(scene, pins))
    naCamada('selosDosObjetos', () => redrawSelosDosObjetos(scene))

    // Reaproveita a view por id e NUNCA destrói `Text` durante a sessão: Text
    // destruído antes de ser renderizado (3 redraws por movimento: otimista,
    // accepted, snapshot; ou token saindo da visão) derruba o Pixi 8.20 em
    // TexturePool.returnTexture — exceção no efeito desmonta o React. Token que
    // sai da visão só fica invisível; se voltar, a mesma view é reusada. A
    // memória fica limitada ao número de tokens já vistos; tudo morre no app.destroy.
    const ownSet = new Set(own)
    const waitingSet = new Set(waiting)
    // TERRENO ALTO: as fichas do piso de cima que ele vê daqui entram só no desenho (o arrasto e a prévia leem `map`).
    const { fichasDeCima: deCimaAgora } = latestRef.current
    const fichasNaTela = deCimaAgora.length === 0 ? currentMap.tokens : [...currentMap.tokens, ...deCimaAgora]
    const currentIds = new Set(fichasNaTela.map((t) => t.id))
    for (const [id, view] of scene.tokenViews) {
      if (currentIds.has(id)) continue
      view.wrapper.visible = false
      scene.tokenGlides.delete(id)
      scene.tokenTurns.delete(id)
      scene.marcadores.delete(id)
      // AURA DA FICHA: a ficha que saiu da visão leva a aura junto; voltando, ela acende de novo.
      scene.auras.esquecer(id)
    }
    // Deslize só dentro da MESMA cena: a ficha que chega a outra cena (ou a
    // primeira desenhada) aparece no lugar, sem atravessar a tela.
    const sameScene = scene.fittedMapId === currentMap.id
    const reducedMotion = prefersReducedMotion()
    const draggedId = scene.drag?.kind === 'token' ? scene.drag.tokenId : null
    const now = performance.now()
    let facingCount = 0
    let companionsCount = 0
    // CAMADAS (fatia 4b): a ficha de camada escolhida desenha no nó dela; as vistas seguem por id e só mudam de nó.
    const camadasDasFichas = contextoDoJogador(currentMap)
    const noDaFicha = noDoItem(scene.pilha.nosDaFaixa('tokens'), (t: Token) => camadasDasFichas.camadaDe('ficha', t))
    // BATALHA F3 (fatia T): a imagem da forma e os selos que o recorte da batalha mandou (só de fichas que ele vê).
    const { fotoDaForma, selosNasFichas } = latestRef.current
    // Uma ficha que lança não leva as outras: cada uma se refaz à parte.
    for (const token of fichasNaTela) naCamada('tokens', () => {
      const isOwn = ownSet.has(token.id)
      const isWaiting = waitingSet.has(token.id)
      // O pino do continente não leva a forma (nem o selo, abaixo), como não leva a vida.
      const forma = typeof token.pino === 'string' ? null : (fotoDaForma?.get(token.id) ?? null)
      const key = chaveDaVista(token, currentMap.grid, isOwn, isWaiting, forma)
      let view = scene.tokenViews.get(token.id)
      // Onde a ficha está desenhada agora; `null` = não estava na tela (nova, ou
      // voltando para a visão): aparece no lugar, sem vir de onde estava escondida.
      const shown = view?.wrapper.visible === true ? { x: view.wrapper.x, y: view.wrapper.y } : null
      // Idem para a frente: a ficha que volta à visão já chega virada, sem girar na frente do jogador.
      const shownFacing = view?.wrapper.visible === true && view.facing !== null ? view.facingNib.rotation : null
      if (!view) {
        const tokenId = token.id
        view = createTokenView(token, currentMap.grid, isOwn, isWaiting, forma)
        view.wrapper.on('pointerdown', (event: FederatedPointerEvent) => startTokenDrag(scene, tokenId, event))
        scene.tokens.addChild(view.wrapper)
        scene.tokenViews.set(tokenId, view)
      } else if (view.key !== key) {
        view.key = key
        paintTokenView(view, token, currentMap.grid, isOwn, isWaiting, forma)
      }
      const noDela = noDaFicha === undefined ? scene.tokens : noDaFicha(token)
      if (view.wrapper.parent !== noDela) noDela.addChild(view.wrapper)
      // Fora do `if` de propósito: trocar uma foto por outra não muda a chave.
      syncTokenPhoto(view, token, currentMap.grid, forma)
      syncSelosDaVista(view, view.pino === null ? textoDosSelosNaFicha(selosNasFichas?.get(token.id)) : '', scene.camera.scale)
      // A posse muda sem a view nascer de novo (o mestre atribui ou tira a ficha).
      // A ficha sob o dedo continua agarrada: a posse sozinha devolveria a mão aberta no meio do arrasto.
      syncTokenLift(view.wrapper, isOwn, token.id === draggedId)
      sizeTokenView(view, scene.camera.scale, currentSettings.showNames)
      syncOwnerRing(view, scene.camera.scale)
      syncFacing(view, token, scene.tokenTurns, { shown: shownFacing, now, animate: sameScene && !reducedMotion, cameraScale: scene.camera.scale })
      placeCompanionLabel(view)
      if (view.pino !== null) scene.marcadores.add(token.id)
      else scene.marcadores.delete(token.id)
      if (view.facing !== null) facingCount += 1
      if (view.companionColor !== null || view.companionLabel.text !== '') companionsCount += 1
      // Esconder-se: a própria ficha escondida sai esmaecida (`lib/tokenHiding.ts`).
      view.wrapper.alpha = playerTokenAlpha(token, isOwn)
      view.wrapper.visible = true
      // AURA DA FICHA: a mesma do mestre, atrás do disco e, o raio e a faísca, logo acima da moldura
      // e do aro de dono (por baixo da barra e do nome). O pino do continente não leva aura.
      scene.auras.sincronizar(token.id, view.wrapper, view.pino === null ? lerAura(token.aura) : null, view.radius, view.ring, 1)
      // A ficha sob o dedo é do arrasto (abaixo): não desliza atrás dele.
      const animate = sameScene && !reducedMotion && token.id !== draggedId
      // QUEM EMPURRA ACOMPANHA: a ficha que empurra ou puxa uma estátua anda na curva e no relógio da pedra.
      const curva = animate ? scene.estatuasDeslizando.curvaDaFicha(shown, { x: token.x, y: token.y }, currentMap.grid) : undefined
      const at = syncGlide(scene.tokenGlides, token.id, { shown, target: { x: token.x, y: token.y }, now, animate, ...(curva === undefined ? {} : { curva }) })
      view.wrapper.position.set(at.x, at.y)
    })
    // Depois de toda ficha com o nome no lugar e no tamanho do zoom: nenhum nome por cima do outro.
    naCamada('tokens (nomes)', () => separarNomesDasFichas(scene.tokenViews, currentMap.tokens))
    // Já, e não no próximo quadro: o toque que chega antes dele acharia a ordem velha.
    for (const { no } of scene.pilha.nosDaFaixa('tokens')) no.sortChildren()
    // Snapshot chegou no meio do arrasto: o token arrastado fica sob o dedo.
    const drag = scene.drag
    if (drag?.kind === 'token') scene.tokenViews.get(drag.tokenId)?.wrapper.position.set(drag.x, drag.y)
    // CAMPO DE BATALHA: as marcas do campo antes do anel da vez (que se põe por fora do anel do lado).
    naCamada('campo', () => scene.campo.sincronizar(latestRef.current.campo, scene.tokenViews, currentMap.grid, prefersReducedMotion()))
    naCamada('chaoDaBatalha', () => sincronizarChaoDaBatalha(scene, currentMap, latestRef.current.campo, latestRef.current.alcanceDaVez, latestRef.current.muralhas))
    // BATALHA F1: o anel da vez segue a ficha (que pode ter acabado de entrar ou sair da visão).
    naCamada('anelDaVez', () => syncAnelDaVez(scene, currentMap, latestRef.current.vezTokenId, now))
    // BATALHA F3: o Judge acompanha a ficha da vez (que pode ter acabado de andar, entrar ou sair da visão).
    naCamada('judge', () => syncJudge(scene, currentMap, latestRef.current.judge, latestRef.current.vezTokenId))

    // MAPA LEMBRADO: a volta a um trecho que mudou desde a última visita pisca.
    // Só com o que chegou no pacote: nada que a névoa ou o mestre escondem entra na conta.
    if (scene.revisit !== null && scene.revisit.mapId !== currentMap.id) stopRevisitPulse(scene)
    const changed = observeRevisit(revisitMemoryRef.current, {
      map: currentMap,
      vision: currentVision,
      explored: currentExplored,
      concealed: currentConcealed,
    })
    if (changed.length > 0) startRevisitPulse(scene, changed, currentMap.id)

    // Ficha alheia que saiu do pacote vira contorno; a que voltou apaga o dela; cena nova zera.
    const wallNow = Date.now()
    scene.lastSeenMemory = rememberSnapshot(scene.lastSeenMemory, currentMap, own, wallNow)
    naCamada('lastSeen', () => syncLastSeen(scene, wallNow))

    // Contagens para o e2e: canvas WebGL não é legível pelo DOM.
    const el = containerRef.current
    if (el) {
      el.dataset.revisitPulses = String(scene.revisit?.areas.length ?? 0)
      el.dataset.wallsCount = String(scene.wallsCount)
      el.dataset.wallsDrawn = String(scene.wallsDrawn)
      el.dataset.floorDrawn = String(scene.floorDrawn)
      el.dataset.tokensCount = String(currentMap.tokens.length)
      el.dataset.facingCount = String(facingCount)
      el.dataset.companionsCount = String(companionsCount)
      el.dataset.regionsCount = String(regions.filter((r) => !isDegenerateRegion(r.points)).length)
      el.dataset.labelsCount = String(drawings.filter((d) => d.kind === 'text').length)
      el.dataset.exploredCells = String(scene.exploredCells)
      el.dataset.concealedCount = String(scene.concealedCount)
      el.dataset.hazardsCount = String(scene.hazardsCount)
      el.dataset.triggersCount = String(scene.triggersCount)
      el.dataset.peekedRoofsCount = String(scene.peekedRoofsCount)
      el.dataset.pinsCount = String(pins.length)
      el.dataset.propsCount = String(scene.propsCount)
      el.dataset.propLabelsCount = String(scene.propLooksCount.labels)
      el.dataset.propImagesCount = String(scene.propLooksCount.images)
      el.dataset.ownTokens = own.join(',')
      // L7 (MUR): a casa de cada ficha dele, como o host a gravou ("id:col,row"): a jornada vê se a ficha passou da Muralha.
      el.dataset.casasDasProprias = currentMap.tokens.filter((t) => own.includes(t.id)).map((t) => `${t.id}:${Math.floor(t.x / currentMap.grid)},${Math.floor(t.y / currentMap.grid)}`).join(';')
      el.dataset.waitingTokens = currentMap.tokens.filter((t) => waitingSet.has(t.id)).map((t) => t.id).join(',')
    }

    // VÉU DA CHEGADA: chegar é a chave (`arrivalKey`) mudar. Registrada a cada
    // desenho, troque o mapa ou não: a chegada ao andar cuja memória já estava
    // na tela não troca o mapa (o id é o mesmo), e a chave velha guardada faria
    // a próxima troca de aba, pelas setas, tocar o véu de uma chegada antiga.
    const arrivedAt = latestRef.current.arrivalKey ?? currentMap.id
    const arrived = scene.arrivalKey !== null && arrivedAt !== scene.arrivalKey
    scene.arrivalKey = arrivedAt
    if (scene.fittedMapId !== currentMap.id) {
      scene.fittedMapId = currentMap.id
      // Mapa novo (viagem): a medida era em pontos do mapa de antes e mentiria aqui. O modo continua ligado.
      scene.measure = withMeasureArmed(MEASURE_OFF, scene.measure.armed)
      syncMeasure(scene)
      // O próprio rastro também era do mapa de antes.
      scene.ownLaser = { points: [], on: scene.ownLaser.on }
      const viewport = { width: scene.app.screen.width, height: scene.app.screen.height }
      // Enquadra o andar, mas nunca deixa a própria ficha fora da tela (andar enorme travava em 10%)
      // — e, sobre esse enquadramento, nunca deixa a ficha debaixo do painel flutuante.
      const fitted = arrivalCameraForFloor(currentMap, own, viewport, FIT_MARGIN)
      const mine = firstOwnToken(currentMap.tokens, own)
      const disc = mine === null ? null : { x: mine.x, y: mine.y, radius: tokenRadius(mine, currentMap.grid) }
      const arrival = arrivalCamera(fitted, disc, viewport, readObstacles())
      // Pelo caminho do app: o degrau do + do mapa de antes para aqui, e a pinça recomeça da câmera nova.
      setCameraFromApp(scene, arrival)
      // Pulso só quando a câmera foi atrás da ficha: é a resposta a "onde estou?".
      if (mine !== null && arrival !== fitted) startOwnerPulse(scene, mine.id)
      // O véu, depois do enquadramento: o primeiro quadro coberto já é o do lugar
      // novo. A primeira cena (entrar no jogo) não é chegada, e olhar outro andar
      // pelas abas troca o mapa sem mudar a chave.
      if (arrived) playArrivalVeil()
    }
    // Nomes e rótulos novos nascem na resolução do renderer: ajusta ao zoom atual.
    scene.textResolution.flush()
  }

  /** Fim do gesto do laser (soltou, ou desligou o modo no meio): a ponta apaga e o rastro esmaece sozinho. */
  function endOwnLaser(scene: Scene): void {
    if (scene.drag?.kind === 'laser') scene.drag = null
    scene.ownLaser = { points: pruneLaserTrail(scene.ownLaser.points, Date.now()), on: false }
    latestRef.current.onLaserEnd?.()
  }

  /**
   * Soltou a própria ficha perto da borda, ou debaixo do painel, com "Câmera
   * segue minha ficha" ligado (ver `followsOwnToken`): a câmera vai
   * até ela em `RECENTER_MS`, e de uma vez para quem pediu ao sistema menos
   * movimento. No miolo da tela a câmera fica onde está.
   */
  function recenterOnDrop(scene: Scene, own: OwnDisc): void {
    const viewport = { width: scene.app.screen.width, height: scene.app.screen.height }
    const target = recenterTarget(scene.camera, own, viewport, readObstacles())
    if (target === null) return
    if (prefersReducedMotion()) {
      setCameraFromApp(scene, target)
      return
    }
    // O recentrar assume a câmera: o degrau do + que andava para onde está.
    scene.zoomAnimation = null
    scene.cameraGlide = startCameraGlide(scene.camera, target, performance.now())
  }

  /**
   * A tela mudou de tamanho: o meio dela continua mostrando o mesmo ponto do
   * mapa, e a própria ficha à vista não sai da tela (`cameraOnResize`). Antes
   * do primeiro enquadramento não há câmera do jogador a guardar.
   */
  function reframeOnResize(scene: Scene): void {
    const before = scene.screenSize
    const after = { width: scene.app.screen.width, height: scene.app.screen.height }
    scene.screenSize = after
    if (scene.fittedMapId === null || (before.width === after.width && before.height === after.height)) return
    const { map: currentMap, ownTokens: own } = latestRef.current
    const mine = firstOwnToken(currentMap.tokens, own)
    const disc = mine === null ? null : { x: mine.x, y: mine.y, radius: tokenRadius(mine, currentMap.grid) }
    setCameraFromApp(scene, cameraOnResize(scene.camera, before, after, disc, readObstacles()))
  }

  /** AURA DA FICHA: o botão direito que desceu na própria ficha com aura; o `contextmenu` do mesmo clique abre o menu dela. */
  const direitoNaFichaRef = useRef<{ tokenId: string; x: number; y: number } | null>(null)
  /** AURA DA FICHA: o relógio do toque longo na própria ficha com aura. */
  const segurarNaFichaRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  function pararDeSegurarAFicha(): void {
    if (segurarNaFichaRef.current === null) return
    clearTimeout(segurarNaFichaRef.current)
    segurarNaFichaRef.current = null
  }

  function startTokenDrag(scene: Scene, tokenId: string, event: FederatedPointerEvent): void {
    // Toque novo: o botão direito de antes, que não virou menu, não vale mais.
    direitoNaFichaRef.current = null
    // Alt+clique ou modo Sinalizar sobre um token: deixa o evento subir para o palco sinalizar.
    // Modo Medir também: medir a partir da própria ficha é o caso mais comum, e ela não pode andar.
    // Modo Laser também: apontar a partir da própria ficha não pode arrastá-la.
    // "Marcar destino" também: marcar onde a própria ficha está é marcar, não andar. "Anotar", idem.
    const current = latestRef.current
    // MODO OLHAR: pegar a própria ficha é o começo de andar — o recado no lugar, e a ficha fica onde está.
    if (current.onAcaoNoOlhar !== undefined) {
      event.stopPropagation()
      current.onAcaoNoOlhar()
      return
    }
    // BATALHA F2 (S4): a mira também — a própria ficha vira alvo pelo toque no palco, e não anda.
    if (event.altKey || current.signalArmed || current.measureArmed || current.laserArmed || current.destinationArmed || current.noteArmed || current.aoEscolherFicha !== undefined) return
    event.stopPropagation()
    // Outro gesto já em curso (o segundo dedo nem chega aqui: a captura do palco o fez pinça).
    if (scene.drag !== null) return
    const view = scene.tokenViews.get(tokenId)?.wrapper
    if (!view) return
    // AURA DA FICHA: a própria ficha com aura tem menu (ligar e desligar); a emprestada e a sem aura, não.
    const temMenu = current.onMenuDaFicha !== undefined && current.ownTokens.includes(tokenId) && auraQueOJogadorLiga(current.map.tokens.find((t) => t.id === tokenId)) !== null
    // Botão direito nela: quem abre o menu é o `contextmenu` deste clique, e a ficha não anda.
    if (temMenu && event.button === 2) {
      direitoNaFichaRef.current = { tokenId, x: event.global.x, y: event.global.y }
      return
    }
    const world = scene.world.toLocal(event.global)
    // Pegou a ficha no meio de um deslize: ela para onde está e passa a seguir o dedo.
    scene.tokenGlides.delete(tokenId)
    // Pegou a ficha no meio do recentrar: a câmera para onde está, e a borda passa a mandar nela.
    scene.cameraGlide = null
    const origin = { x: view.x, y: view.y }
    const screen = { x: event.global.x, y: event.global.y }
    scene.drag = {
      kind: 'token',
      pointerId: event.pointerId,
      tokenId,
      offsetX: view.x - world.x,
      offsetY: view.y - world.y,
      x: view.x,
      y: view.y,
      origin,
      // O contorno do alcance também encolhe com o Lento (`passoMaximoDaFicha`).
      reach: reachOutline(latestRef.current.map, origin, passoMaximoDaFicha(latestRef.current.map, latestRef.current.map.tokens.find((t) => t.id === tokenId) ?? {})),
      label: null,
      caminho: null,
      previaChave: null,
      screenStart: screen,
      screenLast: screen,
      startX: screen.x,
      startY: screen.y,
      screenX: screen.x,
      screenY: screen.y,
      edgeArmed: false,
      edgeAt: null,
    }
    // Pegou: a ficha cresce e o cursor fecha a mão já no toque, antes de andar.
    // Ela é do jogador: só a própria ficha recebe o toque (`applyTokenTouch`).
    syncTokenLift(view, true, true)
    // Na tela também, com o mouse parado: o Pixi só trocaria o cursor no primeiro movimento.
    showCursorNow(event, TOKEN_HELD_CURSOR)
    // AURA DA FICHA: dedo (ou caneta) parado na ficha pelo tempo do toque longo abre o menu dela; o mouse tem o botão direito.
    pararDeSegurarAFicha()
    if (!temMenu || event.pointerType === 'mouse') return
    segurarNaFichaRef.current = setTimeout(() => {
      segurarNaFichaRef.current = null
      const arrasto = scene.drag
      // Soltou, virou pinça, ou andou mais que a tremida de um toque: não é segurar parado.
      if (arrasto === null || arrasto.kind !== 'token' || arrasto.screenStart !== screen || arrasto.edgeArmed) return
      const caixa = containerRef.current
      if (caixa === null) return
      // O gesto acaba aqui, sem andar: a ficha volta ao tamanho e ao lugar do mapa.
      scene.drag = null
      releaseTokenLift(scene, tokenId)
      const token = latestRef.current.map.tokens.find((t) => t.id === tokenId)
      if (token) view.position.set(token.x, token.y)
      syncTokenDrag(scene)
      const rect = caixa.getBoundingClientRect()
      latestRef.current.onMenuDaFicha?.(tokenId, rect.left + screen.x, rect.top + screen.y)
    }, SIGNAL_LONG_PRESS_MS)
  }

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
