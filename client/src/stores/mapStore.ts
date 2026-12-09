import { create } from 'zustand'
import { subscribeWithSelector } from 'zustand/middleware'
import type {
  MapData, Wall, Light, Region, Token, Prop, Drawing, DoorState, DoorSide, GridSettings, FeitioDaParede, MaterialDaParede, AcabamentoDaParede,
  Stair, StairDirection, StairShape, DoorKind, MapScale, MeasurementMode, DrawingCap, DrawingDash, FreehandTexture,
  FloorPiece, FloorStyle, MapLine, MapMarker, MapFrame, PinIcon, PinKind, RoomMeta, TokenCondition, CondicaoPropria, MovementRules, HazardKind, AreaTriggerKind, SceneFloor, NivelAlerta,
  TipoDePerigo, RotinaDoNpc, TipoMobilia, VistaMobilia, FormaDoTapete, FormaDosPratos, FogoDoMovel, FormaDaPilha, FormaDoChafariz, AguaDoChafariz, VentoDoMovel, FormaDaPonte, FormaDaCova, FormaDoMoinho, PassoDaPatrulha, RegionSplit, ParedesDoDesenho,
  AlturaDoPenhasco, ModoDoPenhasco, TracoDePenhasco,
  PinceladaDeTextura, RegionPoint as PontoDoMundo, Carimbo, Periodo, AmbienteDoPeriodo, NeblinaDoMapa, QuantidadeDeParticulas, EfeitoDoAmbiente,
} from '../types/map'
import { aplicarParedesDoDesenho, sincronizarParedesDosDesenhos, soltarParedesDoDesenho as soltarParedesNoMapa } from '../lib/paredesPresas'
import * as perigo from '../lib/perigo'
import { adicionarDesafio, atualizarDesafio, removerDesafio, type PatchDoDesafio } from '../lib/desafios'
import type { Desafio } from '../types/map'
import { comCliqueParaAndar } from '../lib/cliqueParaAndar'
import type { OffFloor } from '../lib/offFloor'
import { comFichasNoPadrao, comTamanhoAoEntrar, fichasForaDoPadrao } from '../lib/tamanhoAoEntrar'
import { comBarraPassagemNoMapa, comTapaVisaoNoMapa } from '../lib/obstaculosDeObjeto'
import { comMetalicoNoMapa } from '../lib/metalDoMapa'
import type { Camera, Point } from '../pixi/world'
import type { DoorMode, DrawingTool, RoomFreeKind, Selection } from '../types/tools'
import type { SnapTargetKind, SnapTargets } from '../pixi/grid'
import type { RoomCorner } from '../lib/roomOps'
import type { Corner, ResizeModifiers } from '../lib/objectTransform'
import type { StairSizePreset } from '../lib/stairs'
import type { TransicaoEscolhida } from '../transicoes/catalogo'
import { clampFloorPolygonSides, type FloorShapeKind } from '../lib/floorTool'
import { clampTamanhoDePincel, type Bloco, type TamanhoDePincel } from '../lib/floorBlocks'
import { corDaCamada, type CamadaDoChao } from '../lib/camadasDoChao'
import type { RoomLabelStylePatch } from '../lib/roomLabelStyle'
import type { AparenciaDoMovelPatch } from '../lib/mobilia'
import { paintRevealBrush as paintRevealBrushOnMap, type RevealBrushMode, type RevealBrushWidth } from '../lib/concealBrush'
import * as mapFactory from '../lib/mapFactory'
import { mudarMaterialDaEscada, type MudancaDoMaterialDaEscada } from '../lib/materialDaEscada'
import { estiloDoMapa, type EstiloVisual } from '../lib/estiloDoMapa'
import { MATERIAL_PADRAO } from '../texturas/paredes/catalogo'
import { areaFechadaPorParedes, inserirPinturaDeBalde, type BrushMode } from '../lib/baldeDeTinta'
import { abrirVaoDosDoisLados, desabarParede as desabarParedeNoMapa, type CorteNaParede } from '../lib/abrirVao'
import { abrirSalaParaCorredores as abrirSalaParaCorredoresNoMapa, bloqueioDaSala, corredoresDaSala, motivoSemCorredor, type MotivoSemCorredor } from '../lib/abrirCorredor'
import { comAlturaDoPiso, comEscadaNosPisos, comFichaNoPiso, comListaDoPiso, comPiso, comSelecaoNoPiso, ehPiso, mapaDoPiso, nascemNoPiso, pisoDe, type ItemParaPiso } from '../lib/pisos'
import { pinoNoPiso, selecaoNoPiso } from '../lib/pisoEmEdicao'
import { trocarFormaDoItem as trocarForma, type FormaDoItem } from '../lib/itemNoMapa'
import type { TamanhoDoFogo } from '../lib/mobilia/fogo'
import { apagarNaCamada, avisoDaRecusa, encherNaCamada, pintarNaCamada, type ResultadoNaCamada } from '../lib/camadasDoPincel'
import { linkDrawnWallToRoom } from '../lib/roomLink'
import { amarrarAoEstado as amarrarNoMapa, type AmarraDeEstado } from '../lib/estadoDoMundo'
import { comRotina } from '../lib/rotinaDoNpc'
import { chaveDeArrastoDeCor } from '../lib/historicoDeCor'
// Onda 3, item 13 (Frente A) — clonagem pura por tipo de entidade, usada por
// `duplicateSelected` (Ctrl+D) e `insertClonedEntityLive` (Alt+arrastar, ver
// pixi/PixiCanvas.tsx).
import { cloneEntity, cloneLightComAFicha, cloneLinkedWalls, cloneRoomDescendants, type CloneableEntity, type Offset } from '../lib/entityClone'
import { ancestorsOf, descendantsOf, subtreeIds } from '../lib/roomNesting'
import { roomRotationOf, rotationDelta } from '../lib/roomRotation'
import { canInteract } from '../lib/itemTransform'
import { pullLever } from '../lib/lever'
import {
  comAcesaEm,
  comAmbienteDoPeriodo,
  comAtalhoDaNoite,
  comCenaExterna,
  comPeriodoFixo,
  comVisaoDoPeriodo,
  semAjusteDoPeriodo,
  type IdDoAtalhoDaNoite,
  type PeriodoConfiguravel,
} from '../lib/periodo'
import { applyPatrolOp, setPassosDoPonto, setPatrolConfig, type ConfigDaPatrulha, type PatrolOp } from '../lib/npcPatrol'
import { nomesDosLugaresLigados, temPilula } from '../lib/nomesDosLugares'
import { toggleTokenCondition as toggleConditionOnMap } from '../lib/tokenConditions'
import { alternarCondicaoPropria, tirarCondicaoPropriaDasFichas, trocarCondicaoPropriaNasFichas } from '../lib/condicoesProprias'
import { mudarFichaNoMapa } from '../lib/prazoDaCondicao'
import { mapaComAsLigacoes, type MudancaDaLigacao } from '../lib/ligarFicha'
import { mapaComAura, type TipoDeAura } from '../lib/auras'
import { mapaComFormaVisivel } from '../lib/formaVisivel'
import { attachCarried, carrierIdOf, releaseCarried } from '../lib/carry'
import { boardVehicle, leaveVehicle, setVehicleSeats as setVehicleSeatsOnMap, vehicleCarrying } from '../lib/vehicle'
import { advanceHazard as advanceHazardOnMap, setRoomHazard as setRoomHazardOnMap } from '../lib/hazards'
import { setSelectionSecret as setSelectionSecretOnMap } from '../lib/batchSecret'
import { setRegionTrigger as setRegionTriggerOnMap, setRegionTriggerRevealed as setRegionTriggerRevealedOnMap } from '../lib/areaTriggers'
import { setArrivalText as setArrivalTextOnMap } from '../lib/arrivalText'
import { advanceConveyors as advanceConveyorsOnMap, setRoomConveyor as setRoomConveyorOnMap, type ConveyorSetting } from '../lib/conveyors'
import type { OwnerVisionRadii } from '../lib/imposedOccupancy'
import { setPinCabin as setPinCabinOnMap } from '../lib/cabins'

/** Ferramentas que criam Sala: mantêm o "Criar sala dentro" armado. */
const ROOM_TOOLS: ReadonlySet<string> = new Set(['room', 'roomCircle', 'roomPolygon', 'roomFree'])
// P10 ("não consigo entrar na casa"): `describeBlockedMove` no lugar de
// `resolveTokenMove` — as duas decidem passar/não passar pelo mesmo
// `findTokenPath`, mas esta diz QUEM barrou e se era porta, que é o que a
// tela precisa para explicar a recusa em vez de devolver o token em silêncio.
import { describeBlockedMove } from '../lib/moveValidation'
import { DEFAULT_PATH_WIDTH_CELLS, DEFAULT_TEXT_FONT_FAMILY, clampPathWidthCells, convertLineToCurve, convertCurveToLine } from '../lib/drawingFactory'
import { moveAreaSelection, areaSelectionBounds, type AreaBounds } from '../lib/areaSelection'
import { groupItems, NO_GROUPS, ungroupItems, type ItemGroups } from '../lib/itemGroups'
import { chaveDoItem, comGrupos, gruposDasCopias, gruposDoMapa } from '../lib/gruposSalvos'
import { existeNoMapa } from '../lib/tiposDoEditor'
import { linkBack, travelDestinationOf } from '../lib/pinTravel'
import { alignableUnitCount, alignSelectionItems, distributeSelectionItems, type AlignEdge, type DistributeAxis } from '../lib/alignDistribute'
import {
  BARRANCO_SEGURA_A_FICHA_TEXT, BLOCKED_MOVE_TEXT, DOOR_OPENED_BY_MOVE_TEXT, MURALHA_SEGURA_A_FICHA_TEXT, PAREDE_TRAVADA_SEGURA_O_VAO_TEXT, SALA_SECRETA_SEGURA_O_VAO_TEXT, TOOL_CLUSTERS,
  avisoDaSalaQueNaoAbriu, avisoDoCorredorAberto, avisoDoEndireitar,
} from '../components/labels'
import { endireitarMudariaAlgo, endireitarNoMapa, type IgnoradosNoEndireitar } from '../lib/endireitar'
import { endireitarSalaMudariaAlgo, planoDeEndireitarSala, regioesDaSelecao } from '../lib/alinhamento'
import { useToastStore, type ToastAction } from './toastStore'
import { avisoDoFormato } from '../lib/versaoDoFormato'
import { useFechaduraDoMestreStore } from './fechaduraDoMestreStore'
import { fechaduraParaOMestre } from '../net/fechaduraDoMestre'
import { mapaComPapel, mapaComPapelMudado, mapaSemPapel } from '../documentos/noMapa'
import type { DocumentoNoMapa } from '../documentos/tipos'
import { caminhosComMaterial } from '../lib/terrenoDoChao'
import { avisarCamadaOculta, avisarCamadaTravada } from '../lib/avisoCamadaTravada'
import { camadaTravada, camadaTravadaDoItem, camadasTravadasDosItens, gestoNoPino } from '../lib/camadas/trava'
import { contextoDeCamadas, type ContextoDeCamadas } from '../lib/camadas/consulta'
import { alternarOlhoDosJogadores, definirOpacidade } from '../lib/camadas/estado'
import * as modeloDeCamadas from '../lib/camadas/modelo'
import { avisoDoMover, moverParaCamada as moverItensParaCamada, MOTIVO_CAMADA_PADRAO, nomeDaCamada, type RefDeItem, type ResultadoDeMover } from '../lib/camadas/mover'
import { avisarViradaParaV2 } from '../lib/camadas/avisoDaVirada'
import type { ItemPorTipo, TipoDeObjeto } from '../lib/camadas/padrao'
import type { Abismo, AbismoPintado, Agua, BrilhoDoAbismo, CamadaId } from '../types/map'
import { CAMADA_DO_ABISMO, comAbismos } from '../lib/abismo'
import { abismoPintadoOuVazio, comAbismoPintado } from '../lib/abismoPintado'
import { eraseFromDrawing } from '../lib/eraseGeometry'
import { arrastarPontoChave, editavelPorPontos, inserirPontoChave, removerPontoChave, trocarDesenhoPorPontos } from '../lib/pontosChave'
import { visibleRegions, visibleDrawings, visibleWalls } from '../lib/layers'
import { comPenhascos, riscarPenhasco as riscarPenhascoNaLista, type LarguraDoPenhasco, type ResultadoDoRisco } from '../lib/penhasco'
import { barrancoOuVazio, comBarranco, ehParedeDoBarranco, paredesParaAndar, type AreaDoBarranco, type ModoDoBarranco, type PincelDaArea } from '../lib/barranco'
import type { Casa } from '../lib/batalha/area'
import { ehParedeDaMuralha, paredesDaMuralhaNoMapa } from '../lib/batalha/zona'
import type { AlturaDoBarranco, AlturaDoPiso, BarrancoDoMapa, EscolhaDoTema } from '../types/map'
import { comTemaDoAndar, comTemaDoAndarEmTodos } from '../lib/temasDoAmbiente'
import {
  comTexturas,
  comTexturasImportadas,
  FORCA_MAX,
  FORCA_MIN,
  FORCA_PADRAO,
  limitar,
  nomeDaTextura,
  PONTOS_DA_AREA_MAX,
  PREFIXO_IMPORTADA,
  salasPorCimaDasTexturas,
  semTexturaImportada,
  somarPincelada,
  TAMANHO_DO_PINCEL_MAX,
  TAMANHO_DO_PINCEL_MIN,
  TAMANHO_DO_PINCEL_PADRAO,
  type ModoDaTextura,
  type ResultadoDaTextura,
} from '../lib/texturas'
import { comNeblina, comNeblinaPintada, somarPinceladaDeNeblina, type ResultadoDaNeblina } from '../lib/neblina'
import { comAguas, semCamposVazios } from '../lib/agua/dados'
import { CAMADA_DA_AGUA, CAMADA_DO_BARRANCO, semItensDoTerreno, type AcertoNoTerreno } from '../lib/terrenoNaSelecao'
import { isStairPin, stairMouth, stairPinOf } from '../lib/stairTravel'
import { type EfeitoDeParticula } from '../lib/particulasDaCena'
import { INTENSIDADE_DA_QUANTIDADE, comAmbiente, comAmbientePintado, somarPinceladaDeAmbiente, temPincelDoEfeito, type MudancaDoAmbiente } from '../lib/ambiente'
import { alvoComParedes, caixaDoAlvo } from '../lib/baldeDeTextura'
import { texturaDoCatalogo } from '../texturas/catalogo'
import {
  comCarimbos,
  comCarimbosImportados,
  ehTipoImportado,
  DENSIDADE_MAX,
  DENSIDADE_MIN,
  DENSIDADE_PADRAO,
  ESPACO_DO_TRACO_MAX,
  ESPACO_DO_TRACO_MIN,
  idsDebaixoDaBorracha,
  LARGURA_DO_SPRAY_MAX,
  LARGURA_DO_SPRAY_MIN,
  LARGURA_DO_SPRAY_PADRAO,
  limitar as limitarCarimbo,
  nomeDoCarimbo,
  PREFIXO_IMPORTADO,
  semCarimboImportado,
  semCarimbos,
  carimboPorId,
  carimboDestravado,
  comMudancaDoCarimbo,
  soAsChaves,
  type MudancaDoCarimbo,
  TAMANHO_DO_CARIMBO_MAX,
  TAMANHO_DO_CARIMBO_MIN,
  TAMANHO_DO_CARIMBO_PADRAO,
  TETO_DE_CARIMBOS,
  type ModoDoCarimbo,
  type ResultadoDoCarimbo,
} from '../lib/carimbos'
import { carimboDoCatalogo, tracoDoCarimbo } from '../carimbos/catalogo'
import { consultaDaTerra, regioesDaTerra } from '../lib/relevo'
// Onda 4, item 24 (Frente C) — modelo canônico de seleção. `selection` do
// store deixa de ser `Selection | null` (um item) + `areaSelection` (campo
// paralelo) e vira UM `SelectionSet` só — ver CONTRATO no topo de
// selectionModel.ts.
import {
  EMPTY_SELECTION, selectionOfItem, selectionToAreaSelection, isSelectionEmpty, selectionFromItems, toggleSelectionItem,
  type SelectionSet, type SelectionItem,
} from '../lib/selectionModel'

/**
 * Quanto tempo o aviso de movimento barrado fica na tela. O dobro do `info`
 * padrão (4 s, toastStore.ts) de propósito: este texto não relata um fato
 * consumado, ENSINA um caminho ("escolha a ferramenta Porta e clique…") — 4 s
 * dá para ler ou para agir, não para os dois.
 */
const BLOCKED_MOVE_TOAST_MS = 8000

/** A textura que a ferramenta Texturas escolhe quando a escolhida some (a mais usada no continente). */
const TEXTURA_ESCOLHIDA_PADRAO = 'floresta'

/**
 * Chave de agrupamento do desfazer para o patch do pino que vem de um ARRASTO:
 * o deslizante "Tamanho" e o seletor nativo de "Outra cor…" mudam o valor a
 * cada passo, e cada passo viraria um Ctrl+Z. Patch só de escala (ou só de
 * cor) do mesmo pino, em sequência, é um passo só; qualquer outro, um por mudança.
 */
function chaveDoArrastoDoPino(id: string, patch: object): string | undefined {
  const campos = Object.keys(patch)
  if (campos.length !== 1) return undefined
  if (campos[0] === 'escala') return `pin-escala:${id}`
  if (campos[0] === 'cor') return `pin-cor:${id}`
  return undefined
}

/** A textura existe para ESTA cena: da biblioteca (ou do pacote que este aparelho tem) ou importada nela. */
function texturaNaCena(map: MapData, id: string): boolean {
  return texturaDoCatalogo(id) !== null || (map.texturasImportadas ?? []).some((t) => t.id === id)
}

/**
 * A parede que nasce por ferramenta com o Desenho escolhido nela (`wallFeitio`):
 * Linha grava `feitio: 'linha'`, e só com o mapa no Desenhado (fora dele o grupo
 * da ferramenta fica esmaecido e não vale); Pedra deixa a parede sem o campo.
 */
function comFeitioDaFerramenta(map: MapData, feitio: FeitioDaParede, wall: Wall): Wall {
  return feitio === 'linha' && estiloDoMapa(map) === 'desenhado' ? { ...wall, feitio: 'linha' } : wall
}

/**
 * A parede que a FERRAMENTA PAREDE risca com "Com textura" (`wallAcabamento`)
 * leva o material escolhido (`wallMaterial`, gravado em `Wall.material`); "Só
 * linhas" deixa a parede sem o campo, o desenho de hoje. Só o `addWall` (o traço
 * da ferramenta Parede) passa por aqui: as Salas, a Sala livre e o "Criar
 * paredes" da região nascem Só linhas (regra do usuário de 07/11/2026: "a padrão
 * seja a linha atual, só paredes específicas").
 */
function comMaterialDaFerramenta(s: Pick<MapStoreState, 'wallAcabamento' | 'wallMaterial'>, wall: Wall): Wall {
  return s.wallAcabamento === 'textura' ? { ...wall, material: s.wallMaterial } : wall
}

/** O carimbo que a ferramenta Carimbos escolhe quando o escolhido some (o mais usado no continente). */
const CARIMBO_ESCOLHIDO_PADRAO = 'pinheiro'

/** O Espaço do traço guardado: na faixa do controle, com duas casas (o controle anda de 2 em 2%). */
function espacoDoTraco(espaco: number): number {
  return limitarCarimbo(Math.round(espaco * 100) / 100, ESPACO_DO_TRACO_MIN, ESPACO_DO_TRACO_MAX)
}

/** O Espaço com que o traço deste carimbo começa. */
function espacoDoTracoDe(id: string): number {
  return espacoDoTraco(tracoDoCarimbo(id).espaco)
}

/**
 * Escolher um carimbo: o Espaço do traço volta ao dele, e o que prefere o
 * Traço (a sebe, `TracoDoCarimbo.preferido`) o liga. O próximo escolhido sem
 * essa preferência volta ao Carimbo, se o Traço estava ligado pelo anterior:
 * a árvore depois da sebe espalha, como sempre espalhou.
 */
function escolhaDoCarimbo(
  s: Pick<MapStoreState, 'carimboEscolhido' | 'carimboModo'>,
  id: string,
): Pick<MapStoreState, 'carimboEscolhido' | 'carimboModo' | 'carimboEspaco'> {
  const prefereOTraco = (tipo: string) => tracoDoCarimbo(tipo).preferido === true
  const modo: ModoDoCarimbo = prefereOTraco(id) ? 'traco' : s.carimboModo === 'traco' && prefereOTraco(s.carimboEscolhido) ? 'carimbo' : s.carimboModo
  return { carimboEscolhido: id, carimboModo: modo, carimboEspaco: espacoDoTracoDe(id) }
}

/** O carimbo existe para ESTA cena: da biblioteca (ou do pacote que este aparelho tem) ou importado nela. */
function carimboNaCena(map: MapData, id: string): boolean {
  return carimboDoCatalogo(id) !== null || (map.carimbosImportados ?? []).some((c) => c.id === id)
}

/**
 * Último aviso de movimento mostrado (motivo+parede, e quando). Um arrasto
 * barrado chama `moveTokenLive` a CADA pointermove: dezenas de recusas com o
 * mesmo motivo, e sem esta memória a pilha de avisos enche de cópias do mesmo
 * texto. Fora do state de propósito, igual aos timers de toastStore.ts: não é
 * dado de UI e não deve disparar render.
 */
let lastMoveNotice: { key: string; at: number } | null = null

/** Avisa uma vez por motivo: repete só depois do aviso anterior ter sumido. */
function noticeMoveOnce(key: string, text: string, actions?: ToastAction[]): void {
  const now = Date.now()
  if (lastMoveNotice !== null && lastMoveNotice.key === key && now - lastMoveNotice.at < BLOCKED_MOVE_TOAST_MS) return
  lastMoveNotice = { key, at: now }
  if (actions === undefined) useToastStore.getState().push('info', text, BLOCKED_MOVE_TOAST_MS)
  else useToastStore.getState().push('info', text, BLOCKED_MOVE_TOAST_MS, { actions })
}

/** A ficha barrada por uma porta trancada COM fechadura (o aviso leva "Tentar abrir"). */
export const DOOR_COM_FECHADURA_TEXT = 'A porta está trancada e tem fechadura: tente abrir com esta ficha.'

/**
 * Move o token e, quando alguma coisa barra, EXPLICA — em vez de devolver o
 * token para a origem em silêncio, que era a dor P10: o mestre arrastava para
 * dentro da casa, o token parava encostado e a tela não ganhava uma letra.
 *
 * Três saídas:
 *  - caminho livre: token no destino, nada dito;
 *  - porta fechada e destrancada que, aberta, libera o traço inteiro: a porta
 *    ABRE e o token passa. O gesto de arrastar para dentro do vão é o gesto de
 *    empurrar a porta; cabe no mesmo Ctrl+Z do arrasto (o snapshot do
 *    pointerdown em PixiCanvas cobre mapa inteiro) e o aviso diz que abriu.
 *    Trancada nunca abre assim — é a regra combinada, só o mestre destranca,
 *    e destrancar é decisão por botão, não por arrasto;
 *  - qualquer outra recusa: o token fica onde está e o aviso diz o motivo e o
 *    que fazer. Devolve o MESMO mapa (mesma referência), que é como o chamador
 *    sabe que não houve movimento.
 *
 * REALCE DA PAREDE QUE BARROU — POR QUE NÃO ESTÁ AQUI (medido em 17/09/2026):
 * a tentação é `set({ selection: parede })`, e funciona visualmente. Mas o
 * único realce por entidade do canvas é o do item ÚNICO selecionado
 * (`pixi/PixiCanvas.tsx`, `redrawShapes`: `selectionSingle(selection)`; com 2+
 * itens sai só o contorno do grupo), e selecionar uma parede de Sala repinta o
 * contorno da Sala INTEIRA (`pixi/drawRegions.ts`, `resolveHighlightedRegionId`).
 * Duas consequências medidas: o token perde o próprio realce e a borda oposta
 * da Sala (320 px à direita) passa a mudar de cor. Quem procura o token na
 * tela pelo que mudou passa a achá-lo 50 px à direita, DENTRO da Sala —
 * arrastar dali pega a Sala, não o token. Realçar sem esse efeito colateral
 * exige mexer nos renderers (`drawWalls.ts` e os outros), que não são desta
 * peça; enquanto isso o aviso explica, e a parede continua onde o mestre a vê.
 */
/**
 * As casas de `positions` que são de fichas do mapa, na ordem de assentar.
 * LEVAR FICHA JUNTO: quem leva anda primeiro (e arrasta quem vai junto);
 * ficha levada que TEM casa na lista assenta depois, na casa dela — senão o
 * arrasto de quem leva a tiraria do lugar escolhido.
 */
function emOrdemDeQuemLeva<T extends { id: string }>(map: MapData, positions: readonly T[]): T[] {
  const present = positions.filter((p) => map.tokens.some((t) => t.id === p.id))
  const isCarried = (id: string): boolean => {
    const token = map.tokens.find((t) => t.id === id)
    return token !== undefined && carrierIdOf(token) !== null
  }
  return [...present.filter((p) => !isCarried(p.id)), ...present.filter((p) => isCarried(p.id))]
}

/** L7 (MUR): sem Muralha de pé (fora da batalha, ou nenhuma zona com parede). */
const SEM_MURALHA: readonly Casa[] = []

function moveTokenExplaining(map: MapData, token: Token, targetX: number, targetY: number, muralha: readonly Casa[] = SEM_MURALHA): MapData {
  const from = { x: token.x, y: token.y }
  const to = { x: targetX, y: targetY }
  // PISOS NA MESMA CENA: só a parede do piso da ficha barra — a do piso de cima não existe aqui.
  // BARRANCO: a linha do barranco do piso segura o arrasto do mestre como parede (a visão passa por cima).
  const doPiso = paredesParaAndar(mapaDoPiso(map, pisoDe(token)).walls, map, pisoDe(token))
  // L7 (MUR): as casas da Muralha viram parede só enquanto ela dura (`paredesDaMuralhaNoMapa`; nunca vão ao arquivo).
  const paredes = muralha.length === 0 ? doPiso : [...doPiso, ...paredesDaMuralhaNoMapa(muralha, map.grid)]
  const blocked = describeBlockedMove(from, to, paredes, map.grid)
  if (blocked === null) return mapFactory.setTokenPosition(map, token.id, targetX, targetY)

  const door = map.walls.find((w) => w.id === blocked.wallId)?.door ?? null
  if (blocked.reason === 'door_closed' && blocked.opensPath && door !== null) {
    noticeMoveOnce(`opened:${blocked.wallId}`, DOOR_OPENED_BY_MOVE_TEXT)
    const opened = mapFactory.setWallDoor(map, blocked.wallId, { ...door, open: true })
    return mapFactory.setTokenPosition(opened, token.id, targetX, targetY)
  }

  // FECHADURA (decisão do dono, 01/12/2026): a ficha barrada pela porta trancada com fechadura não manda desligar
  // "Trancada" (era o caminho de abrir direto); o aviso oferece tentar abrir com ELA, no minigame.
  if (blocked.reason === 'door_locked' && fechaduraParaOMestre(map, blocked.wallId) !== null) {
    noticeMoveOnce(`fechadura:${blocked.wallId}`, DOOR_COM_FECHADURA_TEXT, [{ label: 'Tentar abrir', run: () => useFechaduraDoMestreStore.getState().pedir(blocked.wallId, [token.id]) }])
    return map
  }

  noticeMoveOnce(
    `${blocked.reason}:${blocked.wallId}`,
    ehParedeDaMuralha(blocked.wallId) ? MURALHA_SEGURA_A_FICHA_TEXT : ehParedeDoBarranco(blocked.wallId) ? BARRANCO_SEGURA_A_FICHA_TEXT : BLOCKED_MOVE_TEXT[blocked.reason],
  )
  return map
}

/**
 * A camada (a que guarda olho e cadeado: `camadaQueManda`) da entidade
 * selecionada, pelo ponto único (`lib/camadas/consulta.ts`): a escolhida do
 * item ou a padrão do tipo, com Chão respondendo por Salas no mapa de antes.
 * `null` quando o tipo não mora em camada ou a entidade sumiu. Usada pelo
 * olho e pelo cadeado para tirar da seleção o que deixou de ser mexível.
 */
function camadaDaSelecao(map: MapData, selection: Selection): CamadaId | null {
  const camadas = contextoDeCamadas(map)
  const daCamada = <K extends TipoDeObjeto>(tipo: K, item: ItemPorTipo[K] | undefined): CamadaId | null =>
    item === undefined ? null : camadas.camadaQueManda(camadas.camadaDe(tipo, item))
  switch (selection.kind) {
    case 'wall':
      return daCamada('parede', map.walls.find((w) => w.id === selection.id))
    case 'region':
      return daCamada('regiao', map.regions.find((r) => r.id === selection.id))
    case 'light':
      return daCamada('luz', map.lights.find((l) => l.id === selection.id))
    case 'token':
      return daCamada('ficha', map.tokens.find((t) => t.id === selection.id))
    case 'prop':
      return daCamada('objeto', map.props.find((p) => p.id === selection.id))
    case 'stair':
      return daCamada('escada', map.stairs.find((s) => s.id === selection.id))
    case 'drawing':
      return daCamada('desenho', map.drawings.find((d) => d.id === selection.id))
    case 'floor':
      return daCamada('peca', map.floor.find((p) => p.id === selection.id))
    case 'carimbo':
      // Pelo índice: depois do Ctrl+Z de um laço de milhares, um `find` por item pesaria.
      return daCamada('carimbo', carimboPorId(map.carimbos, selection.id))
    // Fase 4: a água mora em Chão e o risco do Barranco em Terreno (sem camada por item).
    case 'pin':
      return daCamada('pino', map.pins.find((p) => p.id === selection.id))
    case 'agua':
      return (map.aguas ?? []).some((a) => a.id === selection.id) ? camadas.camadaQueManda(CAMADA_DA_AGUA) : null
    case 'barranco':
      return (map.barranco?.riscos ?? []).some((r) => r.id === selection.id) ? camadas.camadaQueManda(CAMADA_DO_BARRANCO) : null
    case 'abismo':
      return (map.abismos ?? []).some((a) => a.id === selection.id) ? camadas.camadaQueManda(CAMADA_DO_ABISMO) : null
    default:
      return null
  }
}

/**
 * O item da seleção ainda está no mapa e o mestre pode mexer nele? A zona
 * oculta (Fase 4) não mora em camada: vale existir. O resto, pela camada.
 */
function itemDaSelecaoFica(map: MapData, item: Selection, sai: (camada: CamadaId) => boolean): boolean {
  if (item.kind === 'zone') return map.concealZones.some((zona) => zona.id === item.id)
  const camada = camadaDaSelecao(map, item)
  return camada !== null && !sai(camada)
}

/**
 * Caça de 12/11/2026 (E4): depois de Ctrl+Z ou Ctrl+Y o painel só mostra o
 * que existe no mapa NOVO e pode ser mexido. Sai da seleção o item que sumiu
 * ou cuja camada ficou oculta ou travada; o pino e a zona abertos que sumiram
 * fecham. O item que continua (o Ctrl+Z de um MOVIMENTO) fica selecionado.
 * Devolve só o que muda, para entrar no mesmo `set` da troca de mapa.
 */
function selecaoDepoisDoHistorico(
  map: MapData,
  state: Pick<MapStoreState, 'selection' | 'selectedPinId' | 'selectedConcealZoneId'>,
): Partial<Pick<MapStoreState, 'selection' | 'selectedPinId' | 'selectedConcealZoneId'>> {
  const camadas = contextoDeCamadas(map)
  const selection = state.selection.filter((item) => itemDaSelecaoFica(map, item, (camada) => !camadas.mestreVe(camada) || camadas.travada(camada)))
  const patch: Partial<Pick<MapStoreState, 'selection' | 'selectedPinId' | 'selectedConcealZoneId'>> = {}
  if (state.selectedPinId !== null && !map.pins.some((pin) => pin.id === state.selectedPinId)) patch.selectedPinId = null
  if (state.selectedConcealZoneId !== null && !map.concealZones.some((zone) => zone.id === state.selectedConcealZoneId)) patch.selectedConcealZoneId = null
  if (selection.length !== state.selection.length) {
    patch.selection = selection.length === 0 ? EMPTY_SELECTION : selection
    // O conjunto que encolheu até sobrar um pino ou uma zona abre no painel deles.
    if (selection.length === 1) Object.assign(patch, selecaoNoPainel(selection))
  }
  return patch
}

/** O que sobra da seleção depois do olho ou do cadeado: sai o item cuja camada, no mapa NOVO, o mestre não vê ou travou. */
function selecaoQueSobra(map: MapData, selection: SelectionSet, sai: (camada: CamadaId) => boolean): SelectionSet {
  return selection.filter((item) => {
    const camada = camadaDaSelecao(map, item)
    return camada === null || !sai(camada)
  })
}

/**
 * A ESCOLHA DO PAINEL: os três campos que dizem o que o painel mostra. São um
 * estado só com três gavetas exclusivas entre si — o conjunto (`selection`),
 * o pino aberto (`selectedPinId`) ou a zona oculta aberta
 * (`selectedConcealZoneId`) —, e quem os escreve passa por `escolhaNoPainel`
 * (abrir um fecha os outros) ou por `SEM_ESCOLHA` (fechar tudo). As escolhas
 * das ferramentas de terreno (risco do Barranco, água, abismo) moram nas
 * ferramentas; `pixi/escolhaDoEditor.ts` lê as seis de uma vez.
 */
type CamposDaSelecao = Pick<MapStoreState, 'selection' | 'selectedPinId' | 'selectedConcealZoneId'>

/** Nada escolhido: o conjunto vazio, e o pino e a zona fechados. */
export const SEM_ESCOLHA: Readonly<CamposDaSelecao> = { selection: EMPTY_SELECTION, selectedPinId: null, selectedConcealZoneId: null }

/** O que abre no painel: um conjunto (o vazio inclusive), um pino ou uma zona oculta. */
type EscolhaNoPainel = { kind: 'conjunto'; itens: SelectionSet } | { kind: 'pino'; id: string } | { kind: 'zona'; id: string }

/** A regra única da escolha do painel: abrir uma gaveta fecha as outras duas. */
function escolhaNoPainel(escolha: EscolhaNoPainel): CamposDaSelecao {
  switch (escolha.kind) {
    case 'pino':
      return { selection: EMPTY_SELECTION, selectedPinId: escolha.id, selectedConcealZoneId: null }
    case 'zona':
      return { selection: EMPTY_SELECTION, selectedPinId: null, selectedConcealZoneId: escolha.id }
    case 'conjunto':
      return { selection: escolha.itens, selectedPinId: null, selectedConcealZoneId: null }
  }
}

/**
 * FASE 4, UMA SELEÇÃO SÓ: o pino ou a zona oculta SOZINHOS no conjunto abrem
 * no painel deles (a cabeça com o ícone e o nome próprios, a ficha do pino ou
 * da zona), como no clique simples; o conjunto fica vazio. Com outro item
 * junto, ficam no conjunto e o que estava aberto fecha. Conjunto vazio só
 * limpa a seleção: o pino e a zona abertos continuam (fechar é do chamador).
 */
function selecaoNoPainel(selection: SelectionSet): Partial<CamposDaSelecao> {
  if (selection.length === 0) return { selection }
  const sozinho = selection.length === 1 ? selection[0] : undefined
  if (sozinho?.kind === 'pin') return escolhaNoPainel({ kind: 'pino', id: sozinho.id })
  if (sozinho?.kind === 'zone') return escolhaNoPainel({ kind: 'zona', id: sozinho.id })
  return escolhaNoPainel({ kind: 'conjunto', itens: selection })
}

/**
 * O conjunto que o Shift soma: a seleção comum MAIS o pino e a zona abertos no
 * painel (um pino sozinho mora lá, e o Shift seguinte o leva junto). Ficam de
 * fora o pino da escada (anda com a escada) e o de camada travada, as mesmas
 * barreiras do Shift+clique no próprio pino.
 */
function conjuntoDoShift(state: CamposDaSelecao & Pick<MapStoreState, 'map'>): SelectionSet {
  const abertos: SelectionItem[] = []
  const pino = state.selectedPinId === null ? undefined : state.map.pins.find((p) => p.id === state.selectedPinId)
  if (pino !== undefined && !isStairPin(pino) && gestoNoPino(state.map, pino).tipo !== 'barrado') abertos.push({ kind: 'pin', id: pino.id })
  const zonaId = state.selectedConcealZoneId
  if (zonaId !== null && state.map.concealZones.some((zona) => zona.id === zonaId)) abertos.push({ kind: 'zone', id: zonaId })
  return abertos.length === 0 ? state.selection : selectionFromItems([...abertos, ...state.selection])
}

/**
 * Onda 3, item 13 — localiza a entidade hoje selecionada e devolve o CLONE
 * pronto (id novo, deslocado por `offset`), tipado de forma que `kind` e
 * `entity` sempre casam entre si. `Selection.id` que não existe mais no mapa
 * (janela de corrida) devolve `null`, sem clonar nada.
 *
 * Switch explícito sobre `selection.kind` (em vez de um `Record` genérico
 * indexado por `selection.kind`) de propósito: um `Record<SelectionKind,
 * () => Entity>` faz o TypeScript perder a correlação entre o `kind` e o tipo
 * do `entity` devolvido — a única saída sem `as`/`!` seria estreitar caso a
 * caso, que é exatamente o que este switch já faz.
 */
function cloneSelectedEntity(map: MapData, selection: Selection, offset: Offset): CloneableEntity | null {
  switch (selection.kind) {
    case 'wall': {
      const entity = map.walls.find((w) => w.id === selection.id)
      return entity ? cloneEntity({ kind: 'wall', entity }, offset) : null
    }
    case 'light': {
      const entity = map.lights.find((l) => l.id === selection.id)
      return entity ? cloneEntity({ kind: 'light', entity }, offset) : null
    }
    case 'region': {
      const entity = map.regions.find((r) => r.id === selection.id)
      return entity ? cloneEntity({ kind: 'region', entity }, offset) : null
    }
    case 'token': {
      const entity = map.tokens.find((t) => t.id === selection.id)
      return entity ? cloneEntity({ kind: 'token', entity }, offset) : null
    }
    case 'prop': {
      const entity = map.props.find((p) => p.id === selection.id)
      return entity ? cloneEntity({ kind: 'prop', entity }, offset) : null
    }
    case 'stair': {
      const entity = map.stairs.find((s) => s.id === selection.id)
      return entity ? cloneEntity({ kind: 'stair', entity }, offset) : null
    }
    case 'drawing': {
      const entity = map.drawings.find((d) => d.id === selection.id)
      return entity ? cloneEntity({ kind: 'drawing', entity }, offset) : null
    }
    case 'floor': {
      const entity = map.floor.find((p) => p.id === selection.id)
      return entity ? cloneEntity({ kind: 'floor', entity }, offset) : null
    }
    case 'carimbo': {
      const entity = map.carimbos?.find((c) => c.id === selection.id)
      return entity ? cloneEntity({ kind: 'carimbo', entity }, offset) : null
    }
    case 'pin': {
      // O pino da escada anda com a escada: não se copia sozinho.
      const entity = map.pins.find((p) => p.id === selection.id)
      return entity && !isStairPin(entity) ? cloneEntity({ kind: 'pin', entity }, offset) : null
    }
    case 'zone': {
      const entity = map.concealZones.find((z) => z.id === selection.id)
      return entity ? cloneEntity({ kind: 'zone', entity }, offset) : null
    }
    case 'agua': {
      const entity = map.aguas?.find((a) => a.id === selection.id)
      return entity ? cloneEntity({ kind: 'agua', entity }, offset) : null
    }
    case 'barranco': {
      const entity = map.barranco?.riscos.find((r) => r.id === selection.id)
      return entity ? cloneEntity({ kind: 'barranco', entity }, offset) : null
    }
    case 'abismo': {
      const entity = map.abismos?.find((a) => a.id === selection.id)
      return entity ? cloneEntity({ kind: 'abismo', entity }, offset) : null
    }
  }
}

/**
 * Insere uma entidade já clonada (`cloneSelectedEntity`/`cloneEntity`) no
 * array certo do `map` — despacho puro por `cloned.kind`, reusando os
 * `mapFactory.addXxx` que já existem (mesmos usados por `addWall`/`addToken`/
 * etc. abaixo), então a entidade clonada passa pela MESMA função de inserção
 * que uma entidade nova desenhada na mão passaria.
 */
function addClonedEntity(map: MapData, cloned: CloneableEntity): MapData {
  switch (cloned.kind) {
    case 'wall': return mapFactory.addWall(map, cloned.entity)
    case 'light': return mapFactory.addLight(map, cloned.entity)
    case 'region': return mapFactory.addRegion(map, cloned.entity)
    case 'token': return mapFactory.addToken(map, cloned.entity)
    case 'prop': return mapFactory.addProp(map, cloned.entity)
    case 'stair': return mapFactory.addStair(map, cloned.entity)
    case 'drawing': return mapFactory.addDrawing(map, cloned.entity)
    case 'floor': return mapFactory.addFloorPiece(map, cloned.entity)
    // Carimbo: a cena cheia (`TETO_DE_CARIMBOS`) não ganha a cópia.
    case 'carimbo': return (map.carimbos?.length ?? 0) >= TETO_DE_CARIMBOS ? map : comCarimbos(map, [...(map.carimbos ?? []), cloned.entity])
    case 'pin': return mapFactory.addPin(map, cloned.entity)
    case 'zone': return mapFactory.addConcealZone(map, cloned.entity)
    case 'agua': return comAguas(map, [...(map.aguas ?? []), cloned.entity])
    case 'barranco': {
      const barranco = barrancoOuVazio(map)
      return comBarranco(map, { ...barranco, riscos: [...barranco.riscos, cloned.entity] })
    }
    case 'abismo': return comAbismos(map, [...(map.abismos ?? []), cloned.entity])
  }
}

interface MapStoreState {
  map: MapData
  past: MapData[]
  future: MapData[]
  camera: Camera
  /**
   * Onda 4, item 24 (migração do modelo de seleção) — conjunto CANÔNICO,
   * substitui os dois campos que existiam até aqui: `selection: Selection |
   * null` (um item, clique simples) e `areaSelection: AreaSelection | null`
   * (grupo, marquee — paralelo e independente do primeiro). `SelectionSet`
   * (lib/selectionModel.ts) representa os dois casos com a MESMA forma:
   * `[]` = nada selecionado (nunca `null`), 1 item = clique simples, N itens
   * = Shift+clique somando um a um OU marquee mesclado nela (ver
   * `pixi/PixiCanvas.tsx`, único consumidor do gesto). Consumidor que só
   * entende "um item" (drawEditHandles.ts, resolveHoverHit, drawRegions.ts —
   * todos fora da minha lista de arquivos) recebe `selectionSingle(selection)`
   * na borda, nunca o array cru.
   */
  selection: SelectionSet
  /** A5 — zona oculta aberta no painel. Fora de `selection` de propósito: a
   *  zona não participa de mover/duplicar/apagar em grupo. `null` = nenhuma. */
  selectedConcealZoneId: string | null
  /** Pino aberto no painel. Fora de `selection` pelo mesmo motivo da zona
   *  oculta: o pino não participa de mover/duplicar/apagar em grupo. */
  selectedPinId: string | null
  /** Tipo do PRÓXIMO pino a cravar (preferência de sessão, sem histórico). */
  pinKind: PinKind
  /** Ícone do PRÓXIMO pino a cravar. `null` = sem ícone, que é o pino de hoje. */
  pinIcon: PinIcon | null
  activeTool: DrawingTool
  /**
   * Substituído por `snapTargets` (Fase 1) — 3 toggles independentes por
   * tipo de entidade (token/wall/prop), no lugar de 1 booleano só. Ver
   * `setSnapEnabled` abaixo pro atalho de compatibilidade.
   */
  snapTargets: SnapTargets
  drawColor: string
  drawWidth: number
  drawFilled: boolean
  /** Opacidade de preenchimento (0–1) usada ao criar a PRÓXIMA forma
   *  preenchível (circle/rect/ellipse/polygon) — preferência de sessão,
   *  mesma classe de `drawFilled`. Não confundir com `setDrawingFillAlpha`,
   *  que edita uma forma já existente e selecionada. */
  drawFillAlpha: number
  drawFontSize: number
  drawFontFamily: string
  /**
   * Cor do PRÓXIMO caminho — a que o painel oferece com a ferramenta Caminho
   * na mão, ANTES do primeiro ponto. Preferência de sessão, mesma classe de
   * `drawColor`: o caminho já traçado guarda a própria cor em
   * `Drawing.color` e não muda quando esta aqui muda. É essa separação que faz
   * um caminho de terra e um de pedra conviverem no mesmo mapa.
   */
  pathColor: string
  /** Largura do PRÓXIMO caminho, em CÉLULAS da grade (ver `drawingFactory`). */
  pathWidthCells: number
  polygonSides: number
  /** Classificação (interior/exterior) da PRÓXIMA parede a desenhar —
   *  preferência de ferramenta, mesma classe de `polygonSides`. `undefined`
   *  === exterior (default, aparência idêntica à de antes desta fase). */
  wallKind: Wall['wallKind']
  /** Espessura (fina/média/grossa) da PRÓXIMA parede a desenhar — Fase 6,
   *  preferência de ferramenta, mesma classe de `wallKind`. EIXO SEPARADO:
   *  ver `Wall.thickness` (types/map.ts). `undefined` === 'medium'. */
  wallThickness: Wall['thickness']
  /** Ponta/canto (reto/arredondado) da PRÓXIMA parede a desenhar — Fase 6,
   *  preferência de ferramenta, mesma classe de `wallKind`. `undefined`
   *  === 'round'. Ver `Wall.lineStyle` (types/map.ts). */
  wallLineStyle: Wall['lineStyle']
  /** Pedra ou Linha da PRÓXIMA parede no Desenhado (`Wall.feitio`) — preferência de
   *  ferramenta, sem histórico e fora do map.json, mesma classe de `wallKind`. Vale
   *  para toda parede que nasce por ferramenta (`addWall`, `addWalls`, `addRoom`,
   *  `linkRegionWalls`), e só com o mapa no Desenhado; 'pedra' = sem o campo. */
  wallFeitio: FeitioDaParede
  setWallFeitio: (feitio: FeitioDaParede) => void
  /** Só linhas ou Com textura na PRÓXIMA parede (pedido de 07/11/2026) — preferência de
   *  ferramenta, sem histórico e fora do map.json, mesma classe de `wallFeitio`; vale
   *  SÓ na ferramenta Parede (`comMaterialDaFerramenta`). 'linhas' = sem `Wall.material`, o desenho de hoje. */
  wallAcabamento: AcabamentoDaParede
  setWallAcabamento: (acabamento: AcabamentoDaParede) => void
  /** O material da próxima parede Com textura; lembrado mesmo com "Só linhas". */
  wallMaterial: MaterialDaParede
  setWallMaterial: (material: MaterialDaParede) => void
  setWallThickness: (thickness: NonNullable<Wall['thickness']>) => void
  setWallLineStyle: (lineStyle: NonNullable<Wall['lineStyle']>) => void
  /** Troca `thickness`/`lineStyle` de uma Parede JÁ EXISTENTE e selecionada —
   *  espelho exato de `setWallKindForWall`. Com histórico. */
  setWallThicknessForWall: (id: string, thickness: Wall['thickness']) => void
  setWallLineStyleForWall: (id: string, lineStyle: Wall['lineStyle']) => void
  /** Liga/desliga 'Janela' numa parede sem porta (`Wall.janela`). Com histórico. */
  setWallJanela: (id: string, janela: boolean) => void
  /** "Deixa passar" / "Deixa ver" de uma parede (`blocksMove`/`blocksLight`). Com histórico. */
  setWallPassagem: (id: string, patch: { blocksMove?: boolean; blocksLight?: boolean }) => void
  /** Cor de uma parede; `null` volta à padrão. Com histórico. */
  setWallColor: (id: string, color: string | null) => void
  /** Tipo estrutural (`normal | double | gate`) da PRÓXIMA porta a nascer
   *  pela ferramenta "Porta" (`addDoorOnWall`) — preferência de ferramenta,
   *  mesma classe de `wallKind`/`polygonSides`. Não confundir com
   *  `setWallDoorKind`, que edita uma porta JÁ CRIADA e selecionada. */
  doorKind: DoorKind
  /** O que a ferramenta "Porta" abre na parede clicada: a porta de sempre
   *  (`'porta'`, o padrão — comportamento idêntico ao de antes deste campo)
   *  ou o VÃO ABERTO (`'vao'` → `mapFactory.addOpeningOnWall`). Preferência
   *  de ferramenta, sem histórico e fora do map.json, mesma classe de
   *  `doorKind`/`eraseMode`. */
  doorMode: DoorMode
  setDoorMode: (mode: DoorMode) => void
  /** O que o traçado da ferramenta "Sala livre" cria: a sala de sempre
   *  (`'sala'`, o padrão — comportamento idêntico ao de antes deste campo) ou
   *  só as paredes do traçado (`'parede'` → `addWalls`), com a linha podendo
   *  ficar aberta. Preferência de ferramenta, sem histórico e fora do
   *  map.json, mesma classe de `doorMode`/`polygonSides`. */
  roomFreeKind: RoomFreeKind
  setRoomFreeKind: (kind: RoomFreeKind) => void
  /** Liga o arredondar da Sala livre (sala ou parede): cada canto do traçado
   *  vira uma curva suave de trechos retos curtos (`lib/arredondarTracado`).
   *  Mesma classe de preferência de `roomFreeKind`; desligado (o padrão)
   *  mantém os cantos vivos de hoje. */
  roomFreeRounded: boolean
  setRoomFreeRounded: (rounded: boolean) => void
  /** Pincel de revelar: o que o PRÓXIMO arrasto faz (Alt inverte) e a largura
   *  do traço em quadrados. Preferência de ferramenta, sem histórico e fora do
   *  map.json, mesma classe de `doorMode`. */
  revealBrushMode: RevealBrushMode
  setRevealBrushMode: (mode: RevealBrushMode) => void
  revealBrushWidth: RevealBrushWidth
  setRevealBrushWidth: (width: RevealBrushWidth) => void
  /** Pincel de penhasco: o que o PRÓXIMO risco faz (Alt inverte) e a largura
   *  do pincel. Preferência de ferramenta, sem histórico e fora do map.json,
   *  mesma classe de `revealBrushMode`. */
  penhascoModo: ModoDoPenhasco
  setPenhascoModo: (modo: ModoDoPenhasco) => void
  penhascoLargura: LarguraDoPenhasco
  setPenhascoLargura: (largura: LarguraDoPenhasco) => void
  /** Altura da parede dos PRÓXIMOS riscos (o risco guarda a dele). Mesma classe da largura. */
  penhascoAltura: AlturaDoPenhasco
  setPenhascoAltura: (altura: AlturaDoPenhasco) => void
  /** Ferramenta Barranco (`lib/barranco.ts`): o modo (Risco, Área alta, Rampa),
   *  a altura dos PRÓXIMOS riscos e áreas, o que o traço da área faz e o
   *  pincel dela. Preferências, sem histórico e fora do map.json, como as do penhasco. */
  barrancoModo: ModoDoBarranco
  setBarrancoModo: (modo: ModoDoBarranco) => void
  barrancoAltura: AlturaDoBarranco
  setBarrancoAltura: (altura: AlturaDoBarranco) => void
  barrancoArea: AreaDoBarranco
  setBarrancoArea: (area: AreaDoBarranco) => void
  barrancoPincel: PincelDaArea
  setBarrancoPincel: (pincel: PincelDaArea) => void
  /** O risco escolhido (alça Virar, F, Delete); `null` = nenhum. Fora do histórico. */
  barrancoEscolhido: string | null
  setBarrancoEscolhido: (id: string | null) => void
  /**
   * Ferramenta Texturas (`lib/texturas.ts`): a textura escolhida na biblioteca,
   * o que o PRÓXIMO gesto faz (Pincel | Balde | Borracha; Alt troca o pincel
   * pela borracha), o tamanho do pincel (diâmetro em px do protótipo do
   * relevo) e a força. Preferências da ferramenta, sem histórico e fora do
   * map.json, como as do penhasco.
   */
  texturaEscolhida: string
  setTexturaEscolhida: (id: string) => void
  texturaModo: ModoDaTextura
  setTexturaModo: (modo: ModoDaTextura) => void
  texturaTamanho: number
  setTexturaTamanho: (tamanho: number) => void
  texturaForca: number
  setTexturaForca: (forca: number) => void
  /**
   * Ferramenta Carimbos (`lib/carimbos.ts`): o objeto escolhido na biblioteca,
   * o que o PRÓXIMO gesto faz (Carimbo | Traço | Borracha; Alt troca o
   * gesto de pôr pela borracha e a borracha pelo Carimbo), o tamanho do
   * objeto (% do natural), a largura do spray (e da borracha, em px do
   * protótipo do relevo) e a densidade do spray. Preferências da ferramenta,
   * sem histórico e fora do map.json, como as das texturas.
   */
  carimboEscolhido: string
  setCarimboEscolhido: (id: string) => void
  carimboModo: ModoDoCarimbo
  setCarimboModo: (modo: ModoDoCarimbo) => void
  carimboTamanho: number
  setCarimboTamanho: (tamanho: number) => void
  carimboLargura: number
  setCarimboLargura: (largura: number) => void
  carimboDensidade: number
  setCarimboDensidade: (densidade: number) => void
  /**
   * O "Espaço" do Traço (16/11/2026, `criarTraco`): de um objeto ao outro ao
   * longo do caminho, em frações do tamanho dele. Escolher um carimbo o põe
   * no do carimbo (`DefinicaoDeCarimbo.traco`; a sebe, emendada).
   */
  carimboEspaco: number
  setCarimboEspaco: (espaco: number) => void
  /**
   * "Os próximos barram a passagem" (Fase 6, 16/11/2026): a natureza saiu do
   * Objeto para o Carimbo, e a pedra que barrava como Objeto barra por aqui.
   * Liga o `Carimbo.barra` em cada um que o PRÓXIMO gesto solta; o que já está
   * no mapa não muda. Começa desligada: o carimbo de antes não barrava.
   */
  carimboBarra: boolean
  setCarimboBarra: (barra: boolean) => void
  /** Ponta do traço (N2/B2, "ponta da linha") da PRÓXIMA forma com traço
   *  (brush/line/curve) — preferência de ferramenta, mesma classe de
   *  `wallKind`/`doorKind`. Não confundir com `setDrawingCap`, que edita uma
   *  linha/pincel/curva JÁ CRIADA e selecionada. */
  drawCap: DrawingCap
  setDrawCap: (cap: DrawingCap) => void
  /** Estilo do traço ("Contínua | Tracejada | Pontilhada") da PRÓXIMA linha
   *  ou curva — preferência de ferramenta, mesma classe de `drawCap`. É o que
   *  separa passagem secreta / limite sugerido de parede. Não confundir com
   *  `setDrawingDash`, que edita uma linha/curva JÁ CRIADA e selecionada. */
  drawDash: DrawingDash
  setDrawDash: (dash: DrawingDash) => void
  /** Textura do PRÓXIMO traço livre (N1, "pincel: caneta/lápis/marcador",
   *  Fase 4) — preferência de ferramenta, mesma classe de `drawCap`. */
  drawTexture: FreehandTexture
  setDrawTexture: (texture: FreehandTexture) => void
  /** Modo do Pincel: 'traco' desenha traço livre, 'balde' enche de uma vez a
   *  área fechada clicada (`lib/baldeDeTinta.ts`). Preferência de sessão, mesma
   *  classe de `drawTexture`. */
  brushMode: BrushMode
  setBrushMode: (mode: BrushMode) => void
  /** Última forma de desenho ativada (Pincel a Polígono) — o botão "Desenho"
   *  da barra mostra o ícone dela e a reativa no clique. Preferência de
   *  sessão, mesma classe de `drawTexture`: não vai para o mapa nem para o
   *  localStorage. Só `setActiveTool` escreve aqui. */
  lastDrawingTool: DrawingTool
  /** Edita a textura de um freehand JÁ CRIADO e selecionado. Guarda por
   *  `d.kind` (não `'texture' in d`), mesmo motivo de `setDrawingCap`: campo
   *  opcional pode não existir como chave ainda num Drawing recém-criado sem
   *  a preferência `drawTexture`. */
  setDrawingTexture: (id: string, texture: FreehandTexture) => void
  /** Preset nomeado (P/M/G) da PRÓXIMA escada (N1, Fase 4) — preferência de
   *  sessão, mesma classe de `polygonSides`. Guarda o PRESET, não o
   *  `stepWidth` absoluto: assim o valor em px se ajusta ao `map.grid` do
   *  mapa aberto no momento da criação, em vez de travar num número que só
   *  faria sentido no grid em que foi escolhido. */
  stairSizePreset: StairSizePreset
  setStairSizePreset: (preset: StairSizePreset) => void
  /** Troca `stepWidth` de uma escada JÁ CRIADA e selecionada. Com histórico —
   *  mesmo padrão de `setStairDirection`. */
  setStairStepWidthForStair: (id: string, stepWidth: number) => void
  /** Comprimento de ponta a ponta da escada JÁ CRIADA (campo da ficha), com o
   *  começo parado — `mapFactory.setStairLength`. Com histórico. */
  setStairLength: (id: string, length: number) => void
  /** Gira a escada JÁ CRIADA `degrees` (horário) em volta do centro dela — campo
   *  Rotação e "Girar 90°" da ficha (`mapFactory.rotateStair`). Com histórico. */
  rotateStair: (id: string, degrees: number) => void
  /** Curva da escada pelo deslizante da ficha — SEM histórico, par de
   *  `commitDragHistory` no fim do gesto (`liveSliderChange` no App). */
  setStairCurveLive: (id: string, curva: number) => void
  /** Desenho da escada durante o arrasto de uma alça (`pixi/stairHandleGesture.ts`)
   *  — SEM histórico, par de `commitDragHistory(antes)` no pointerup. */
  setStairGeometryLive: (id: string, geometry: mapFactory.StairGeometry) => void
  /** Volta da cerca (graus; `undefined` = reta) durante o arrasto da alça de
   *  curvar (`pixi/cercaCurvaGesture.ts`) — SEM histórico, par de
   *  `commitDragHistory(antes)` no pointerup. */
  setCurvaDaCercaLive: (id: string, volta: number | undefined) => void
  /** Preferência de sessão da ferramenta Borracha (N1, "apagar parte ou
   *  objeto todo", Fase 4) — SEM histórico, mesma classe de `wallKind`.
   *  'objeto' (default) preserva o comportamento de hoje: `eraseAt`
   *  (PixiCanvas.tsx) remove a entidade inteira. */
  eraseMode: 'objeto' | 'parte'
  setEraseMode: (mode: 'objeto' | 'parte') => void
  /** Chão por peças — forma, operação e lados da PRÓXIMA peça que a
   *  ferramenta Chão cria. Preferência de sessão sem histórico, mesma classe
   *  de `polygonSides`/`eraseMode`. */
  floorShapeKind: FloorShapeKind
  setFloorShapeKind: (kind: FloorShapeKind) => void
  floorOp: FloorPiece['op']
  setFloorOp: (op: FloorPiece['op']) => void
  floorPolygonSides: number
  setFloorPolygonSides: (sides: number) => void
  /** Lado do pincel de blocos, em blocos (1, 2 ou 3) — mesma classe de
   *  preferência de sessão dos três acima. */
  floorBrushSize: TamanhoDePincel
  setFloorBrushSize: (tamanho: number) => void
  /** Camada da próxima peça de chão (Chão, Mar, Grama...) — vira a cor da
   *  peça ao criar (`lib/camadasDoChao.ts`). Preferência de sessão. */
  floorCamada: CamadaDoChao
  setFloorCamada: (camada: CamadaDoChao) => void
  /** CAMADAS DO PINCEL — a camada em que o pincel e o balde do Chão pintam
   *  (id de `FloorPiece`, ou `NOVA_CAMADA` = a próxima pincelada abre uma).
   *  `null` = a de cima do piso (`alvoDoPincel`). Preferência de sessão: fora
   *  do mapa e do desfazer, como `floorCamada`. */
  camadaDoPincelId: string | null
  setCamadaDoPincel: (id: string | null) => void
  /** Objetos (mobília): o móvel que o próximo clique da ferramenta põe no mapa
   *  (`stores/mobiliaNoPonto.ts`). Preferência de sessão, fora do mapa e do
   *  desfazer — mesma classe de `floorCamada`. */
  mobiliaTipo: TipoMobilia
  setMobiliaTipo: (tipo: TipoMobilia) => void
  /** Construção (12/11/2026): a construção que o próximo clique da ferramenta Construção põe. Preferência de
   *  sessão, separada do `mobiliaTipo` (voltar ao Objeto encontra o móvel que estava lá). */
  construcaoTipo: TipoMobilia
  setConstrucaoTipo: (tipo: TipoMobilia) => void
  /** Recorta um Drawing freehand/curve/line pela parte dentro do círculo
   *  (center, radius) — COM histórico, 0 a N `Drawing` novos (ver
   *  `eraseFromDrawing`, lib/eraseGeometry.ts). Sem efeito (nenhuma entrada
   *  de histórico) quando o círculo não toca o traço — `eraseFromDrawing`
   *  devolve a MESMA referência nesse caso. Kinds sem recorte possível
   *  (formas fechadas/texto) são decididos por `eraseDecisionForX` direto em
   *  PixiCanvas.tsx, reusando os removers já existentes (removeWall etc.) —
   *  não há ação de store equivalente pra eles, decisão binária não precisa
   *  de uma. */
  erasePartOfDrawing: (drawingId: string, center: Point, radius: number) => void
  setDrawColor: (color: string) => void
  setDrawWidth: (width: number) => void
  setDrawFilled: (filled: boolean) => void
  setDrawFillAlpha: (fillAlpha: number) => void
  setDrawFontSize: (size: number) => void
  setDrawFontFamily: (fontFamily: string) => void
  setPathColor: (color: string) => void
  setPathWidthCells: (widthCells: number) => void
  setPolygonSides: (sides: number) => void
  setWallKind: (kind: NonNullable<Wall['wallKind']>) => void
  setDoorKind: (kind: DoorKind) => void
  addDrawing: (drawing: Drawing) => void
  /** Tinta do balde do Pincel: entra por baixo dos traços, logo depois da
   *  última tinta (`inserirPinturaDeBalde`). */
  pintarComBalde: (pintura: Drawing) => void
  removeDrawing: (id: string) => void
  setCamera: (camera: Camera) => void
  /** Substitui o conjunto inteiro — clique simples (`selectionOfItem`),
   *  Shift+clique (`toggleSelectionItem`) ou limpar (`EMPTY_SELECTION`),
   *  sempre decididos no CHAMADOR (pixi/PixiCanvas.tsx); o store só grava.
   *  Fase 4: um pino ou uma zona SOZINHOS abrem no painel deles
   *  (`selectedPinId` / `selectedConcealZoneId`) e o conjunto fica vazio. */
  setSelection: (selection: SelectionSet) => void
  /** Shift+clique: soma ou tira `item` do conjunto, contando o pino e a zona
   *  abertos no painel como parte dele (Fase 4). Tirar o último fecha tudo. */
  alternarNaSelecao: (item: SelectionItem) => void
  /** Shift+laço: soma `itens` ao conjunto, com o pino e a zona abertos (Fase 4). */
  somarNaSelecao: (itens: readonly SelectionItem[]) => void
  /**
   * Grupos do editor (Ctrl+G), por id de mapa — cada cena guarda os seus.
   * É o ESPELHO de `MapData.grupos` (18/11/2026, `lib/gruposSalvos.ts`): o
   * grupo é salvo no arquivo, volta com o Ctrl+Z e acompanha Ctrl+D e Ctrl+V.
   * O `set` da store acerta o espelho a cada mapa novo (`comGruposEspelhados`).
   * Nunca vai ao jogador (`lib/fogFilter.ts` tira o campo). Mapa sem grupo
   * não tem chave (ausência = nenhum grupo).
   */
  itemGroups: Readonly<Record<string, ItemGroups>>
  /** Junta a seleção atual num grupo do mapa aberto. `false` = menos de 2
   *  itens, nada mudou. */
  groupSelected: () => boolean
  /** Desfaz o grupo de quem está selecionado. `false` = nenhum grupo tocado. */
  ungroupSelected: () => boolean
  /** Onda 4, item 24 — apaga TODOS os itens do conjunto (não só um), numa
   *  única entrada de histórico. Sem efeito se a seleção estiver vazia. */
  removeSelected: () => void
  /**
   * Onda 3, item 13 (Ctrl+D) — clona TODOS os itens da seleção (Onda 4, item
   * 24: "operações passam a valer para o conjunto inteiro"), cada um
   * deslocado por `map.grid` em X e Y (um quadrado abaixo e à direita —
   * permite apertar Ctrl+D várias vezes seguidas e ver a fileira de cópias
   * se afastando, sem empilhar exatamente em cima do original), insere no
   * mapa e SELECIONA o conjunto de cópias. Com histórico (1 entrada —
   * inserção e deslocamento de todo o conjunto juntos). Sem efeito se não há
   * seleção; item cujo id não existe mais no mapa é pulado, sem quebrar os
   * outros.
   */
  duplicateSelected: () => void
  /**
   * Área de transferência do editor (Ctrl+C/Ctrl+X/Ctrl+V). Guarda o MAPA de
   * origem inteiro (referência imutável, custo zero) e os itens copiados: a
   * colagem clona dali, então ela sobrevive à troca de cena e de mapa —
   * `loadMap` e a troca de cena de `adventureStore` não tocam neste campo.
   */
  clipboard: MapClipboard | null
  /** Ctrl+C — guarda a seleção sem mudar o mapa. `false` (e a área de
   *  transferência intacta) sem nada selecionado. */
  copySelected: () => boolean
  /** Ctrl+X — guarda a seleção e a tira do mapa (1 entrada de histórico).
   *  `false`, sem efeito, sem nada selecionado. */
  cutSelected: () => boolean
  /**
   * Ctrl+V — cola a área de transferência com o CENTRO do conjunto no ponto
   * dado (px de mundo), ajustado à grade do mapa aberto, e seleciona as
   * cópias. 1 entrada de histórico. `false`, sem efeito, se não há nada
   * copiado ou se nada do que foi copiado existia no mapa de origem.
   */
  pasteClipboardAt: (point: Point) => boolean
  /**
   * Par de `duplicateSelected`, para o Alt+arrastar (`pixi/PixiCanvas.tsx`):
   * insere uma entidade JÁ CLONADA (offset {0,0} — nasce exatamente sobre o
   * original) e seleciona-a, SEM HISTÓRICO — o gesto de arrasto que já está
   * em andamento fecha com `commitDragHistory(snapshotDeAntesDoClone)` no
   * pointerup, então "clonar" + "arrastar até a posição final" viram UMA
   * entrada de undo só, não duas.
   */
  insertClonedEntityLive: (cloned: CloneableEntity, sourceRegionId?: string) => void
  setActiveTool: (tool: DrawingTool) => void
  /** "Criar sala dentro": a próxima Sala desenhada tenta virar filha desta.
   *  Estado de UI, sem histórico. Limpo ao criar a sala e ao trocar para
   *  ferramenta que não cria Sala. */
  pendingParentRoomId: string | null
  setPendingParentRoom: (regionId: string | null) => void
  setSnapTarget: (kind: SnapTargetKind, on: boolean) => void
  /**
   * Compat: aplica o mesmo booleano aos 3 `snapTargets` de uma vez. Mantida
   * só porque `client/e2e/task-ctrl-reto.spec.ts`, `task-vertex-magnet.spec.ts`
   * e `task4-drawing-tools.spec.ts` chamam esta action direto pela store —
   * nenhuma UI nova a usa (GridControls fala só `snapTargets`/`setSnapTarget`).
   */
  setSnapEnabled: (enabled: boolean) => void
  addWall: (wall: Wall) => void
  /** Várias paredes num passo só de histórico: o traçado da Parede livre
   *  (Sala livre no modo "Parede") é UM desenho, e um Ctrl+Z tira todos os
   *  trechos de uma vez. Lista vazia não mexe no mapa. */
  addWalls: (walls: Wall[]) => void
  removeWall: (id: string) => void
  addLight: (light: Light) => void
  removeLight: (id: string) => void
  updateLight: (id: string, patch: Partial<Light>) => void
  /** Tocha presa na ficha: prende a luz em `tokenId` ou solta (`null`). Com histórico. */
  setLightAttachment: (id: string, tokenId: string | null) => void
  /** Luz L3: "Acesa em" da luz (`comAcesaEm`: os três períodos tiram o campo). Com histórico; sem mudança, sem passo. */
  setLightAcesaEm: (id: string, periodos: Periodo[]) => void
  /**
   * Variante "live" de updateLight, restrita ao raio: aplica no `map` SEM
   * empurrar pra `past` — pensada pro pointermove do arrasto da alça de raio
   * (drawEditHandles.ts). Par de commitDragHistory no pointerup, mesmo
   * padrão de updateCurvePointLive/moveCurveLive abaixo.
   */
  updateLightRadiusLive: (id: string, radius: number) => void
  addFloorPiece: (piece: FloorPiece) => void
  /** Várias peças numa entrada de histórico só ("Chão a partir da imagem de fundo"). */
  addFloorPieces: (pieces: FloorPiece[]) => void
  /**
   * DAR MATERIAL (CHÃO E CAMINHO, 12/11/2026): troca os caminhos antigos `ids` por peças de
   * Chão com material que não limitam (`caminhosComMaterial`), num passo de desfazer só.
   * Devolve quantos trocou (0 = nada mudou, nada entra no Ctrl+Z).
   */
  darMaterialAosCaminhos: (ids: readonly string[]) => number
  updateFloorPiece: (id: string, patch: Partial<Omit<FloorPiece, 'id'>>) => void
  /** Sem histórico — arrasto chama isto a cada pointermove e `commitDragHistory` no fim. */
  updateFloorPieceLive: (id: string, patch: Partial<Omit<FloorPiece, 'id'>>) => void
  removeFloorPiece: (id: string) => void
  reorderFloorPiece: (id: string, delta: number) => void
  moveFloorPiece: (id: string, dx: number, dy: number) => void
  moveFloorPieceLive: (id: string, dx: number, dy: number) => void
  /** Botão direito do pincel de blocos: apaga as células SÓ da camada ativa
   *  (`apagarNaCamada`) numa entrada de histórico só, e NENHUMA quando o
   *  gesto não achou chão para apagar. */
  eraseFloorBlocks: (blocos: Bloco[], cell: number) => void
  /** Pincelada do pincel de blocos: soma as células na camada ativa (ou abre
   *  a camada nova), numa entrada de histórico só. */
  paintFloorBlocks: (blocos: Bloco[], cell: number) => void
  /** Balde do Chão na camada ativa. `'vazio'` = não havia o que encher;
   *  `'recusado'` = camada travada ou escondida (o aviso já saiu). */
  fillFloorArea: (point: { x: number; y: number }) => 'ok' | 'vazio' | 'recusado'
  setFloorStyle: (patch: Partial<FloorStyle>) => void
  /** Traços e marcadores numa entrada de histórico só. */
  addMapDetails: (lines: MapLine[], markers: MapMarker[]) => void
  setMapFrame: (frame: MapFrame | null) => void
  /** Peças, linhas, marcadores e estilo da recriação de minimapa numa entrada de histórico só. */
  applyMinimapTrace: (pieces: FloorPiece[], lines: MapLine[], markers: MapMarker[], style: Partial<FloorStyle>) => void
  addRegion: (region: Region) => void
  removeRegion: (id: string) => void
  addRoom: (region: Region, walls: Wall[]) => void
  updateWallPoint: (wallId: string, endpoint: 0 | 1, x: number, y: number) => void
  /**
   * Arrasto da ponta da parede e do vértice da sala — SEM histórico, par de
   * `commitDragHistory(antes)` no pointerup, como o canto e o giro da sala.
   * Com `updateWallPoint`/`updateRegionPoint` cada movimento do mouse virava um
   * passo de desfazer: um arrasto custava dezenas de Ctrl+Z (17/11/2026).
   */
  updateWallPointLive: (wallId: string, endpoint: 0 | 1, x: number, y: number) => void
  updateRegionPointLive: (regionId: string, index: number, x: number, y: number) => void
  moveWall: (wallId: string, dx: number, dy: number) => void
  updateRegionPoint: (regionId: string, index: number, x: number, y: number) => void
  insertRegionPoint: (regionId: string, afterEdgeIndex: number, x: number, y: number, newWallId: string) => void
  removeRegionPoint: (regionId: string, index: number) => void
  moveRegion: (regionId: string, dx: number, dy: number) => void
  /** Fim de arrasto ou redimensionamento de Sala: recalcula a sala de fora
   *  (`reparentRoom`) das Salas mexidas — `regionIds`, ou as da seleção — a
   *  partir de `before` (snapshot do início do gesto). `sources`: cópia →
   *  original no Alt+arrastar. SEM histórico: o `commitDragHistory` do gesto
   *  fecha a entrada. */
  reparentAfterMoveLive: (before: MapData, regionIds?: string[], sources?: Record<string, string>) => void
  linkRegionWalls: (regionId: string) => void
  smoothRegion: (regionId: string) => void
  regionFillColor: string
  setRegionFillColor: (color: string) => void
  /** Cor de piso da próxima Sala (Sala, Sala Circular, Polígono Regular); Região usa `regionFillColor`. */
  roomFillColor: string
  setRoomFillColor: (color: string) => void
  setRegionColor: (id: string, color: string) => void
  regionFillPattern: Region['fillPattern']
  setRegionFillPattern: (pattern: Region['fillPattern']) => void
  setRegionPattern: (id: string, pattern: Region['fillPattern']) => void
  /** Espessura do contorno (px de mundo) da PRÓXIMA região/sala — Fase 6,
   *  preferência de ferramenta, mesma classe de `regionFillPattern`. Ver
   *  `Region.strokeWidth` (types/map.ts, `undefined` === 2). Preferência
   *  sempre nasce com valor concreto (2), não `undefined`, mesma convenção
   *  de `regionFillPattern` acima. */
  regionStrokeWidth: number
  setRegionStrokeWidth: (strokeWidth: number) => void
  /** Troca `strokeWidth` de uma Região JÁ EXISTENTE e selecionada. Com
   *  histórico — mesmo padrão de `setRegionPattern`. */
  setRegionStrokeWidthForRegion: (id: string, strokeWidth: number) => void
  /** Junção do vértice do contorno da PRÓXIMA região/sala — Fase 6,
   *  mesma classe de `regionStrokeWidth`. Ver `Region.strokeJoin`
   *  (types/map.ts, `undefined` === 'miter'). */
  regionStrokeJoin: 'round' | 'miter'
  setRegionStrokeJoin: (strokeJoin: 'round' | 'miter') => void
  setRegionStrokeJoinForRegion: (id: string, strokeJoin: 'round' | 'miter') => void
  /** "Tirar o fundo" (N2) da PRÓXIMA região/sala — preferência de ferramenta,
   *  mesma classe de `regionFillPattern`. Não confundir com `setRegionFilled`,
   *  que edita uma região JÁ CRIADA e selecionada. `Region.filled` (types/map.ts)
   *  é `undefined === true`; esta preferência já nasce `true` pelo mesmo motivo. */
  regionFillEnabled: boolean
  setRegionFillEnabled: (enabled: boolean) => void
  setRegionFilled: (id: string, filled: boolean) => void
  /** "É água" de uma Região/Sala JÁ CRIADA (`Region.agua`, `lib/relevo.ts`). Com histórico; desligar tira o campo. */
  setRegionAgua: (id: string, agua: boolean) => void
  /** SALA EM DUAS CORES: liga/ajusta a segunda cor; `null` volta a uma cor só. Com histórico. */
  setRegionSplit: (id: string, split: RegionSplit | null) => void
  /**
   * Trava/destrava uma Região/Sala JÁ CRIADA ("travar movimentação de item",
   * pedido de 18/09/2026: a ilha arrastada sem querer no meio da sessão).
   * Com histórico, mesmo motivo de `updateToken`/`updateProp`: travar muda
   * CONTEÚDO do mapa, não preferência de sessão — então Ctrl+Z desfaz.
   * Só `locked`, não `hidden`: `pixi/drawRegions.ts` ignora `Region.hidden`,
   * e ação sem efeito visível não ganha UI (ver ItemTransformControls.tsx).
   */
  setRegionLocked: (id: string, locked: boolean) => void
  /** "Travado" do desenho (caça 12/11, E2): o mesmo contrato de `setRegionLocked`, com Ctrl+Z. */
  setDrawingLocked: (id: string, locked: boolean) => void
  addToken: (token: Token) => void
  removeToken: (id: string) => void
  setTokenPosition: (id: string, x: number, y: number) => void
  /**
   * Várias fichas assentadas de uma vez ("Reunir o grupo aqui"), num passo só
   * do desfazer. Sem validar trajeto: as casas já vêm escolhidas livres. Lista
   * vazia (ou só de ids que não existem) não empurra histórico.
   */
  setTokenPositions: (positions: readonly { id: string; x: number; y: number }[]) => void
  /**
   * "ENVIAR PARA PERTO DE ›" (pedido de 25/11/2026): as fichas vão ao piso
   * `piso` (com o que anda com elas: a levada, a tocha, o pino preso) e
   * assentam nas casas de `positions`, já escolhidas livres
   * (`lib/enviarParaPerto.ts`), num passo só do desfazer. O editor vai ao
   * piso delas, com a seleção. Lista vazia (ou só de ids que não existem) não
   * empurra histórico.
   */
  levarFichasParaPerto: (positions: readonly { id: string; x: number; y: number }[], piso: number) => void
  /**
   * CARAVANA: as fichas que acompanham a caravana, SEM histórico. São
   * consequência da edição que as moveu (o arrasto já tem o seu passo), e o
   * Ctrl+Z desta volta ao retrato de antes com o grupo inteiro junto. Lista
   * vazia (ou só de ids que não existem) não mexe no mapa.
   */
  setTokenPositionsLive: (positions: readonly { id: string; x: number; y: number }[]) => void
  moveToken: (id: string, targetX: number, targetY: number) => void
  /**
   * LEVAR FICHA JUNTO: prende `carriedId` a `carrierId` (`lib/carry.ts`), com
   * histórico. Recusado pelas regras (a si mesma, cadeia): nada muda e o
   * desfazer não ganha passo.
   */
  carryToken: (carriedId: string, carrierId: string) => void
  /** Solta `carriedId` de quem o leva, com histórico. Sem vínculo: nada muda. */
  releaseCarriedToken: (carriedId: string) => void
  /** `imageData`: cópia auto-contida que viaja até o jogador (ver lib/tokenPhoto.ts). Omitido = sem cópia. */
  setTokenImage: (id: string, image: string | null, imageData?: string | null) => void
  /** Campo Nome do painel do token — com histórico, mesmo padrão de `setRoomName`. */
  renameToken: (id: string, name: string) => void
  /**
   * Patch de rotação/travar/ocultar/COR/TAMANHO de um Token JÁ EXISTENTE (F3,
   * contrato do agente C4 — `ItemTransformControls`; `color` entrou com a
   * escolha de cor da ficha, `size` com a escolha de tamanho em quadrados).
   * Mesmo padrão inline de `updateLight` acima: sem função em mapFactory.ts
   * porque o patch é reuso direto de `Partial<Pick<...>>`, sem lógica além do
   * merge. Com histórico — rotação/travar/ocultar/cor/tamanho mudam CONTEÚDO
   * do mapa, não preferência de sessão.
   *
   * `size` aqui é o número ESCOLHIDO no painel, em quadrados. O arrasto pela
   * alça de canto continua em `updateTokenLive` (sem histórico por frame, uma
   * entrada só no `pointerup`) — são dois gestos, não dois campos.
   *
   * `health` (barra de vida) entra pelo mesmo caminho: cada número confirmado
   * no painel é um Ctrl+Z, e `null` tira a barra da ficha. `vigia` (olhos do
   * guarda), `npc` (marca de NPC) e `publicName` ("Nome para os jogadores")
   * também: são conteúdo do mapa, Ctrl+Z desfaz. `congelado` (CONGELAR FICHA,
   * o interruptor ao lado do "Travado") desfaz como a trava; o "Congelar
   * todos" do Grupo é mudança de mesa (`adventureStore.congelarFichas`).
   */
  updateToken: (
    id: string,
    patch: Partial<Pick<Token, 'rotation' | 'locked' | 'congelado' | 'hidden' | 'color' | 'size' | 'health' | 'vigia' | 'npc' | 'publicName' | 'playerCharacter' | 'characterId'>>,
  ) => void
  /**
   * LIGAR FICHA AO TOKEN (painel Personagens, menu da seleção): a ficha de
   * cada token, a marca de NPC e a foto do retrato, em VÁRIOS tokens num
   * passo só do Ctrl+Z (`stores/ligarFichaNoToken.ts`). Lista vazia ou token
   * que não existe mais não gasta entrada de histórico.
   */
  ligarFichasAosTokens: (mudancas: readonly MudancaDaLigacao[]) => void
  /**
   * UMA FICHA POR TOKEN DE NPC (25/11/2026): a cópia própria de cada token
   * que dividia a ficha, FORA do Ctrl+Z e também em cada passo guardado
   * (`past`/`future`), para o desfazer nunca voltar ao token que divide a
   * ficha (`stores/fichaPropriaDoToken.ts`). Nada muda = nada muda.
   */
  religarFichasEmTodoOHistorico: (mudancas: readonly MudancaDaLigacao[]) => void
  /** AURA DA FICHA: o mestre escolhe a aura do token (começa ligada); `null` = "Sem aura". Um passo do Ctrl+Z; a mesma aura já ligada não deixa passo. */
  setTokenAura: (id: string, tipo: TipoDeAura | null) => void
  /** MUDAR FICHA: o cartão de transformação cuja imagem o token mostra fora da batalha; `null` = a imagem base. Um passo do Ctrl+Z. */
  setTokenFormaVisivel: (id: string, formaId: string | null) => void
  /**
   * CONDIÇÃO NA FICHA: marca a condição se ela não está na ficha, desmarca se
   * está (`lib/tokenConditions.ts`) — o clique do painel. Com histórico, mesmo
   * motivo da cor: é conteúdo do mapa, Ctrl+Z desfaz. Ficha que não existe não
   * gasta entrada de histórico. É ação própria, e não um `updateToken` com a
   * lista montada no componente, para dois cliques seguidos alternarem sobre o
   * estado ATUAL da ficha, nunca sobre uma cópia velha da renderização.
   */
  toggleTokenCondition: (id: string, condition: TokenCondition) => void
  /**
   * CONDIÇÃO CRIADA PELO MESTRE (`lib/condicoesProprias.ts`): marca ou desmarca
   * na ficha; a edição e a exclusão alcançam toda ficha DESTA cena que a leva.
   * Mesmo contrato de `toggleTokenCondition`: uma entrada de histórico (Ctrl+Z
   * desfaz), e nenhuma quando nada muda.
   */
  alternarCondicaoPropria: (id: string, condicao: CondicaoPropria) => void
  /**
   * PRAZO DA CONDIÇÃO pela ficha "Condições" (Fase C: "Faltam", "Perde",
   * "Tirar"): `mudar` recebe a ficha de AGORA e devolve a nova
   * (`porCondicaoNaFicha`, `tirarCondicaoDaFicha`). Mesmo contrato de
   * `toggleTokenCondition`: um passo do Ctrl+Z, nenhum quando nada muda.
   */
  mudarCondicoesDaFicha: (id: string, mudar: (token: Token) => Token) => void
  trocarCondicaoPropriaNasFichas: (condicao: CondicaoPropria) => void
  tirarCondicaoPropriaDasFichas: (condicaoId: string) => void
  /**
   * ROTINA DO NPC gravada pelo painel da ficha (`components/RotinaDaFichaControls.tsx`).
   * Edição do mestre: com histórico, o Ctrl+Z desfaz. `undefined` tira a chave
   * (a ficha grava como a de antes do campo existir).
   */
  setTokenRotina: (id: string, rotina: RotinaDoNpc | undefined) => void
  /**
   * ROTA DE PATRULHA: marcar ponto, tirar o último, apagar a rota ou avançar o
   * NPC um passo (`lib/npcPatrol.ts`). Mesmo contrato de `toggleTokenCondition`:
   * opera sobre a ficha ATUAL do store (o "marcar" grava onde ela está agora),
   * cada clique que muda o mapa é um Ctrl+Z, e o que não muda nada não gasta
   * entrada de histórico.
   */
  patrolAction: (id: string, op: PatrolOp) => void
  /** Velocidade e modo da patrulha automática (`setPatrolConfig`). Mudança do mestre: Ctrl+Z desfaz. */
  setPatrolConfig: (id: string, config: ConfigDaPatrulha) => void
  /** A macro do ponto `indice` da patrulha (`setPassosDoPonto`). Edição do mestre: Ctrl+Z desfaz. */
  setPatrolPassos: (id: string, indice: number, passos: readonly PassoDaPatrulha[]) => void
  /**
   * VEÍCULO: faz da ficha um veículo com `lugares`, troca os lugares, ou
   * desliga (`null`) — `lib/vehicle.ts`. Com histórico: Ctrl+Z desfaz.
   */
  setVehicleSeats: (id: string, lugares: number | null) => void
  /**
   * VEÍCULO: embarca (`aBordo`) ou desce a ficha `tokenId` do veículo
   * `vehicleId`, sobre o estado ATUAL do mapa. `false` = recusado (cheio,
   * não é veículo, a ficha não embarca) e nada mudou. Com histórico.
   */
  setVehiclePassenger: (vehicleId: string, tokenId: string, aBordo: boolean) => boolean
  addProp: (prop: Prop) => void
  removeProp: (id: string) => void
  /** "Pôr por cima / por baixo" (`mapFactory.reordenarObjetos`): um passo do Ctrl+Z; já na ponta, nenhum. */
  reordenarObjetos: (ids: readonly string[], lado: mapFactory.LadoDaPilha) => void
  moveProp: (id: string, x: number, y: number) => void
  /** Mesmo contrato de `updateToken`, para Prop. `playerLabel`/`playerImage`
   *  com `undefined` apagam o rótulo/a imagem do jogador (`stores/propPlayerLook.ts`). */
  updateProp: (id: string, patch: Partial<Pick<Prop, 'rotation' | 'locked' | 'hidden' | 'playerLabel' | 'playerImage' | 'item' | 'conteudo' | 'mobilia' | 'width' | 'height'>>) => void
  /**
   * ITEM NO MAPA: põe o item `id` na `forma` — imagem no chão, estrela ou pino
   * de item (`lib/itemNoMapa.ts`) —, com histórico, e a seleção segue o item na
   * forma nova. Nada a trocar (já nela, imagem sem imagem, não é item): nada,
   * nem entrada no desfazer.
   */
  trocarFormaDoItem: (id: string, forma: FormaDoItem) => void
  setShowGrid: (show: boolean) => void
  setGridShape: (shape: MapData['gridShape']) => void
  setGridSettings: (patch: Partial<GridSettings>) => void
  /**
   * Substitui `MapData.gridOffset` inteiro (F3, contrato do agente C5 —
   * "alinhar grade à imagem de fundo", `lib/gridAlign.ts` +
   * `GridAlignControls.tsx`). Commitado a cada mudança do campo numérico de
   * deslocamento — sem variante "live", porque não é gesto de arrasto
   * contínuo (input numérico, não pointermove).
   */
  setGridOffset: (offset: Point) => void
  /** Substitui `MapData.grid` (tamanho de célula) — par de `setGridOffset`
   *  no botão "Aplicar" de `GridAlignControls` (as duas juntas, 2 entradas de
   *  undo). Ver `mapFactory.setGridCellSize`. */
  setGridCellSize: (cellSize: number) => void
  /** Tamanho do mapa em quadros ("Configurações do mapa > Tamanho do mapa").
   *  1 entrada de undo; tamanho igual ou inválido não grava nada. Ver
   *  `mapFactory.setMapSize`. */
  setMapSize: (width: number, height: number) => void
  setBackground: (background: MapData['background']) => void
  /** Olho "Mestre vê" de uma camada (fatia 6: qualquer das 13 ou livre;
   *  `lib/camadas/estado.ts`). O item selecionado que some da tela sai da
   *  seleção — evita continuar "editando" algo que sumiu. */
  toggleLayerVisibility: (id: CamadaId) => void
  /** Onda 4, Frente D (camadas) — cadeado de uma camada. Mesmo cuidado de
   *  `toggleLayerVisibility`: o item selecionado que fica travado sai da
   *  seleção — a UI não deixa mais movê-lo. */
  toggleLayerLock: (id: CamadaId) => void
  /** Fatia 6 — olho "Jogadores veem". O primeiro uso vira o mapa v2
   *  (`paraVersao2`), sem mudar nada na tela; um passo de Ctrl+Z. */
  alternarOlhoDosJogadores: (id: CamadaId) => void
  /** Fatia 6 — opacidade da camada, de 0 a 1 (a mesma para mestre e
   *  jogadores). `gesto`: os valores de UM arrasto do slider emendam num passo
   *  só de Ctrl+Z (o slider manda o mesmo gesto do apertar ao soltar);
   *  ausente, um passo por chamada. Valor igual não grava nada. */
  definirOpacidadeDaCamada: (id: CamadaId, opacidade: number, gesto?: string) => void
  /** Fatia 7 — camada livre nova, logo acima de `acimaDe` (ou no topo). Um
   *  passo de Ctrl+Z por gesto, como as três abaixo. `null` no teto. */
  criarCamadaLivre: (acimaDe?: CamadaId) => CamadaId | null
  renomearCamada: (id: CamadaId, nome: string) => void
  /** `destino`: índice na lista de BAIXO para CIMA (0 = desenha por baixo de todas). */
  moverCamada: (id: CamadaId, destino: number) => void
  /** Os itens dela voltam à camada padrão do tipo, e o aviso diz quantos (com "Desfazer"). */
  apagarCamadaLivre: (id: CamadaId) => void
  /**
   * Fatia 8: os itens vão para `destino` num passo só do Ctrl+Z (ficha, menu
   * do clique direito e arrastar na lista). Camada travada não recebe nem
   * entrega (aviso com "Destravar"); o aviso do que moveu traz "Desfazer".
   */
  moverParaCamada: (refs: readonly RefDeItem[], destino: CamadaId) => ResultadoDeMover
  setPropLayer: (id: string, layer: Prop['layer']) => void
  /** PROPRIEDADES DO MÓVEL — "Tipo" do painel: troca o tipo no lugar, tamanho
   *  padrão do tipo novo. Um passo no desfazer; o que não muda nada não entra. */
  trocarTipoDoMovel: (id: string, tipo: TipoMobilia) => void
  /** PROPRIEDADES DO MÓVEL — "Preencher", "Cor" e "Cor da linha". Arrastar no
   *  seletor de uma cor emenda num passo só (como a cor do título da Sala);
   *  "Preencher" e "Padrão" são um passo cada; o que não muda nada não entra. */
  setAparenciaDoMovel: (id: string, patch: AparenciaDoMovelPatch) => void
  /** PROPRIEDADES DO MÓVEL — "Vista" (Frente | Lado) da cadeira e do baú: troca
   *  a vista no lugar, tamanho padrão da vista nova. Um passo no desfazer; a
   *  mesma vista ou um tipo sem vista não entram. */
  trocarVistaDoMovel: (id: string, vista: VistaMobilia) => void
  /** PROPRIEDADES DO MÓVEL — "Forma" (Retangular | Redondo) do tapete: troca a
   *  forma no lugar, tamanho padrão da forma nova. Um passo no desfazer; a
   *  mesma forma ou outro tipo não entram. */
  trocarFormaDoTapete: (id: string, forma: FormaDoTapete) => void
  /** PROPRIEDADES DOS PRATOS — "Forma" (Prato cheio | Prato vazio | Pilha) da mesa
   *  posta: troca a forma no lugar, o tamanho fica. Um passo no desfazer; a mesma
   *  forma ou outro tipo não entram. */
  trocarFormaDosPratos: (id: string, forma: FormaDosPratos) => void
  /** PROPRIEDADES DA LAREIRA E DA FORNALHA — "Fogo" (Aceso | Apagado): acende ou
   *  apaga no lugar, o tamanho fica. Um passo no desfazer; o mesmo estado ou
   *  outro tipo não entram. */
  trocarFogoDoMovel: (id: string, fogo: FogoDoMovel) => void
  /** PROPRIEDADES DOS TRONCOS E DO FENO — "Forma" (Pilha de toras | Lenha
   *  empilhada; Fardos empilhados | Monte de feno): a pegada da forma nova,
   *  centro no lugar. Um passo no desfazer; a mesma forma ou outro tipo não entram. */
  trocarFormaDaPilha: (id: string, forma: FormaDaPilha) => void
  /** PROPRIEDADES DO CHAFARIZ — "Forma" (Redondo | Quadrado) e "Água" (Ligada |
   *  Desligada): no lugar, o tamanho fica. Um passo no desfazer cada; o mesmo
   *  valor ou outro tipo não entram. */
  trocarFormaDoChafariz: (id: string, forma: FormaDoChafariz) => void
  trocarAguaDoChafariz: (id: string, agua: AguaDoChafariz) => void
  /** "Vento" dos objetos de VENTO (Girando | Parado): no lugar, o tamanho fica.
   *  Um passo no desfazer; o mesmo valor ou outro tipo não entram. */
  trocarVentoDoMovel: (id: string, vento: VentoDoMovel) => void
  /** "Forma" da PONTE (Madeira | Pedra | Corda): no lugar, o tamanho fica.
   *  Um passo no desfazer; a mesma forma ou outro tipo não entram. */
  trocarFormaDaPonte: (id: string, forma: FormaDaPonte) => void
  /** "Versão" da COVA (Fresca | Antiga | Com pedras): no lugar, o tamanho fica.
   *  Um passo no desfazer; a mesma versão ou outro tipo não entram. */
  trocarFormaDaCova: (id: string, forma: FormaDaCova) => void
  /** "Versão" de todo tipo da tabela `lib/mobilia/versoes.ts` (I0-a, 28/11/2026): no lugar, o tamanho fica.
   *  Um passo no desfazer; a mesma versão, versão desconhecida ou tipo sem versão não entram. */
  trocarVersaoDoMovel: (id: string, versao: string) => void
  /** "Neve" do painel da montanha (Sem | Com): só o desenho muda. */
  trocarNeveDaMontanha: (id: string, neve: import('../lib/mobilia/montanha').NeveDaMontanha) => void
  /** O painel da PINTURA de parede: a pintura, a moldura, o tamanho e a imagem do mestre. Um passo no desfazer. */
  trocarPintura: (id: string, mudanca: import('../lib/mobilia').MudancaDaPintura) => void
  /** "Forma" do MOINHO (Clássico | Torre): no lugar, o tamanho e o vento ficam.
   *  Um passo no desfazer; a mesma forma ou outro tipo não entram. */
  trocarFormaDoMoinho: (id: string, forma: FormaDoMoinho) => void
  /** PROPRIEDADES DO FOGO — "Tamanho" (Chama | Fogaréu | Incêndio): a pegada do
   *  tamanho, centro no lugar. Um passo no desfazer; o mesmo tamanho ou outro
   *  tipo não entram. */
  trocarTamanhoDoFogo: (id: string, tamanho: TamanhoDoFogo) => void
  /**
   * `typingKey`: a mesma chave em passos seguidos é UM Ctrl+Z — o seletor
   * nativo de "Cor da porta" manda uma cor por quadro do arrasto, com uma chave
   * por abertura (`porta-cor:<id>:<abertura>`, `lib/corDaPorta.ts:chaveDaCorDaPorta`). Ausente = um passo por mudança.
   */
  setWallDoor: (id: string, door: DoorState | null, typingKey?: string) => void
  setWallKindForWall: (id: string, kind: Wall['wallKind']) => void
  /** `kind` decide tanto `door.kind` da porta nova quanto o comprimento do
   *  vão (`DOOR_LENGTH_BY_KIND[kind]`, calculado aqui no store antes de
   *  chamar mapFactory) — o chamador (PixiCanvas) passa a preferência atual
   *  `doorKind`, não mais um `doorLength` literal. */
  addDoorOnWall: (wallId: string, point: { x: number; y: number }, kind: DoorKind) => void
  /** VÃO ABERTO na parede clicada: o trecho some e por ali se passa sempre
   *  (`mapFactory.addOpeningOnWall`). O comprimento do vão é UMA CÉLULA do
   *  mapa (`map.grid`) — a largura em que um token passa —, calculado aqui
   *  como `DOOR_LENGTH_BY_KIND` é para a porta: mapFactory recebe o número
   *  pronto. Com histórico (Ctrl+Z devolve a parede inteira). */
  addOpeningOnWall: (wallId: string, point: { x: number; y: number }) => void
  /** "Abrir vão aqui", o gesto sobre a parede no meio da sessão
   *  (`lib/abrirVao.abrirVaoDosDoisLados`): o vão de uma célula sai na parede
   *  clicada E na do prédio encostado, para a ficha passar de verdade. Com
   *  histórico (Ctrl+Z fecha o vão dos dois lados de uma vez). */
  abrirVaoAqui: (wallId: string, point: { x: number; y: number }) => void
  /** "Desabar": a parede clicada cai inteira, e o mesmo trecho da parede do
   *  outro lado junto (`lib/abrirVao.desabarParede`). Com histórico. */
  desabarParede: (wallId: string) => void
  /** "Abrir para o corredor" do painel da Sala (pedido 4 de 30/09/2026,
   *  `lib/abrirCorredor.abrirSalaParaCorredores`): a parede da Sala abre entre
   *  as duas linhas de cada corredor que encosta nela, e as linhas param na
   *  borda. Um Ctrl+Z desfaz tudo. Recusa (porta, trava, Sala secreta) e
   *  "nada a abrir" — inclusive o segundo clique, com tudo já aberto — não
   *  entram no histórico; a recusa diz o porquê num aviso. */
  abrirSalaParaCorredores: (salaId: string) => void
  /** Troca o tipo estrutural de uma porta JÁ CRIADA e redimensiona o vão pra
   *  `DOOR_LENGTH_BY_KIND[kind]`, centrado no meio do vão atual (ver
   *  mapFactory.setWallDoorKind). Com histórico. */
  setWallDoorKind: (wallId: string, kind: DoorKind) => void
  /** Alterna `DoorState.locked` de uma porta já criada. Com histórico. */
  setDoorLocked: (wallId: string, locked: boolean) => void
  /** Liga/desliga `DoorState.secret` (porta secreta; ligar fecha). Com histórico. */
  setDoorSecret: (wallId: string, secret: boolean) => void
  /** Porta de um lado: 'left'/'right' só abre de lá, `null` dos dois (mapFactory.setDoorOpensFrom). Com histórico. */
  setDoorOpensFrom: (wallId: string, side: DoorSide | null) => void
  /** Liga/desliga `DoorState.semEspiar` (`true` = o jogador não espia por esta porta; mapFactory.setDoorSemEspiar). Com histórico. */
  setDoorSemEspiar: (wallId: string, semEspiar: boolean) => void
  /** "Revelar passagem": tira o segredo da porta e o oculto da sala ligada
   *  (mapFactory.revealSecretPassage). Um passo de histórico só. */
  revealSecretPassage: (wallId: string) => void
  /** Botão "Virar porta" do painel: porta de `DOOR_LENGTH_BY_KIND[doorKind]`
   *  no MEIO da parede selecionada, partindo a parede como a ferramenta Porta
   *  (mantém o vínculo com a Sala). Antes o painel virava o LADO INTEIRO da
   *  sala em porta (bug P10). Deixa a porta nova selecionada, para o mestre
   *  seguir em Aberta/Trancada. Parede inexistente ou que já é porta: nada. */
  turnWallIntoDoor: (wallId: string) => void
  /** "Virar parede sólida" do Mais ações: a porta sai e a parede fica um pedaço só (`mapFactory.tirarPorta`). Com histórico. */
  tirarPorta: (wallId: string) => void
  addStair: (stair: Stair) => void
  removeStair: (id: string) => void
  moveStair: (id: string, dx: number, dy: number) => void
  updateStairPoint: (stairId: string, segmentIndex: number, endpoint: 0 | 1, x: number, y: number) => void
  setStairDirection: (id: string, direction: StairDirection) => void
  /** "Reta" / "Espiral" da escada selecionada, com desfazer. */
  setStairShape: (id: string, shape: StairShape) => void
  /** ESCADA COM MATERIAL (16/11/2026): "Só linhas" / "Com textura", o material, o tom e os feitios. Um Ctrl+Z por clique. */
  setStairMaterial: (id: string, mudanca: MudancaDoMaterialDaEscada) => void
  /** PISOS NA MESMA CENA: o mestre põe a ficha em outro piso. Com histórico; nada muda, nenhuma entrada. */
  setTokenPiso: (id: string, piso: number) => void
  /** PISOS NA MESMA CENA: o piso da escada e/ou o piso a que ela leva (`null` = enfeite). Com histórico. */
  setStairPisos: (id: string, mudanca: { piso?: number; levaAoPiso?: number | null }) => void
  /** TRANSIÇÃO ESPECIAL da escada (`undefined` = nenhuma). Com histórico. */
  setStairTransicao: (id: string, transicao: TransicaoEscolhida | undefined) => void
  /**
   * PISOS NA MESMA CENA — o piso que o EDITOR mostra e em que ele constrói
   * (0 = térreo). Vista do mestre: não vai ao arquivo, não entra no desfazer,
   * não vai ao jogador. Tudo que um passo com histórico cria nasce neste piso
   * (`nascemNoPiso`); o canvas desenha e mira só nele (`mapaDoPiso`).
   */
  pisoAtivo: number
  /** Troca o piso em edição. A seleção sai: item de outro piso fica invisível, e Delete não apaga o que não se vê. */
  setPisoAtivo: (piso: number) => void
  /** "Levar ao piso" da seleção inteira (sala com paredes e sub-salas, ficha com a luz presa). Com histórico; o editor vai junto, com a seleção. */
  moverSelecaoAoPiso: (piso: number) => void
  /**
   * TERRENO ALTO: a "Altura" do piso `piso` sobre o de baixo (`MapData.alturaDosPisos`),
   * que borra e escurece a vista de baixo no editor e no jogador. Com histórico; a
   * mesma altura não gasta passo, e a média tira a entrada (`comAlturaDoPiso`).
   */
  definirAlturaDoPiso: (piso: number, altura: AlturaDoPiso) => void
  /**
   * TEMA DO AMBIENTE do andar da tela, o mesmo na barra dos andares e em
   * Configurar > Ambiente (`comTemaDoAndar`): com andares, o próprio do andar;
   * sem, o do mapa. Com histórico; `juntar` (o arrasto da força, da cor) emenda
   * os passos num Ctrl+Z só; a mesma escolha não gasta passo.
   */
  definirTemaDoAndar: (piso: number, tema: EscolhaDoTema | undefined, juntar?: string) => void
  /** "Usar em todos os andares": o tema do andar `piso` vira o do mapa e nenhum andar fica com o próprio. Com histórico. */
  usarTemaDoAndarEmTodos: (piso: number) => void
  setRoomName: (id: string, name: string) => void
  /** Arrasto do rótulo da Sala — SEM histórico, par de `commitDragHistory(before)`
   *  no pointerup, mesmo padrão de `resizeRoomCornerLive`. */
  setRoomLabelOffsetLive: (id: string, offset: { x: number; y: number }) => void
  /** A5 — "Jogadores veem o nome" (invertido: `true` esconde). Com histórico. */
  setRoomNameHiddenFromPlayers: (id: string, hidden: boolean) => void
  /** ESTILO DO TÍTULO — plaquinha, tamanho, cor e orientação do nome. Com
   *  histórico; arrastar o tamanho ou a cor vira um passo só de Ctrl+Z. */
  setRoomLabelStyle: (id: string, patch: RoomLabelStylePatch) => void
  /** TETO DE CONSTRUÇÃO — liga/desliga `RoomMeta.roof` da Sala, com histórico. */
  setRoomRoof: (id: string, roof: boolean) => void
  /** MODELO E COR DO TELHADO da Sala (`RoomMeta.modeloDoTeto` / `corDoTeto`), com histórico. */
  setRoomRoofStyle: (id: string, patch: mapFactory.RoomRoofStylePatch) => void
  /** CHAMINÉ do telhado da Sala (`RoomMeta.chamine`, Meio-Termo), com histórico. */
  definirChamine: (id: string, ligada: boolean) => void
  /** GRADE DE PRISÃO numa janela sem porta (`Wall.grade`, MT10). Com histórico; o que não muda nada não gasta entrada. */
  definirGrade: (id: string, ligada: boolean) => void
  /** FEITIO da parede no Desenhado (`Wall.feitio`): Pedra ou Linha, com os pedaços da mesma parede partida por porta. Com histórico; o que não muda nada não gasta entrada. */
  definirFeitioDaParede: (id: string, feitio: FeitioDaParede) => void
  /** TEXTURA da parede (`Wall.material`): o material, ou `null` para Só linhas, com os pedaços da mesma parede partida por porta. Com histórico; o que não muda nada não gasta entrada. */
  definirMaterialDaParede: (id: string, material: MaterialDaParede | null) => void
  /** VISTA DOS MÓVEIS da cena (`MapData.vistaDosMoveis`, Meio-Termo), com histórico; `undefined` = "de cima". Apaga as escolhas por objeto no mesmo passo do desfazer. */
  definirVistaDosMoveis: (vista: MapData['vistaDosMoveis']) => void
  /** VISTA 3/4 POR OBJETO (`Prop.mobiliaTresQuartos`): os móveis de `ids` em 3/4 ou de cima, num passo só do desfazer; o que não muda nada não gasta entrada. */
  definirTresQuartosDosMoveis: (ids: readonly string[], ligada: boolean) => void
  /** MANCHAS DO CHÃO da cena (`MapData.manchasDoChao`, Meio-Termo), com histórico; desligar tira o campo. */
  definirManchasDoChao: (ligadas: boolean) => void
  /** ESTILO DO MAPA da cena (`MapData.estiloVisual`: Atual, Simples ou Desenhado), com histórico; o Atual tira o campo. */
  definirEstiloVisual: (estilo: EstiloVisual) => void
  /** CÔMODO LEMBRADO — liga/desliga `RoomMeta.comodo` da Sala, com histórico (ligar desliga o teto). */
  setRoomComodo: (id: string, comodo: boolean) => void
  /** TEXTO DA SALA — "Ao entrar, o jogador lê" / "Nota do mestre". Com histórico, como `setRoomName`. */
  setRoomTexts: (id: string, patch: Partial<Pick<RoomMeta, 'textoAoEntrar' | 'notaDoMestre'>>) => void
  /** FACÇÃO — quem manda na Sala ou distrito (texto em branco tira). Com histórico, como `setRoomName`. */
  setRoomFaccao: (id: string, faccao: string) => void
  /** NÍVEL DE ALERTA da cena (calmo, atento, caçada). Com histórico; o mesmo nível não grava. */
  setSceneAlerta: (nivel: NivelAlerta) => void
  /** ZONA DE PERIGO — pinta a Sala com um perigo, troca ou limpa (`null`). Com histórico. */
  setRoomHazard: (roomId: string, kind: HazardKind | null) => void
  /** ZONA DE PERIGO — "Avançar um passo" pelas portas abertas. Com histórico; nada muda = nada grava. */
  advanceHazard: (hazardId: string) => void
  /** PERIGO QUE SE ALASTRA — fogo ou água novos presos à Sala (`lib/perigo.ts`). Com histórico. */
  porPerigoNaSala: (salaId: string, tipo: TipoDePerigo) => void
  /** Um passo do perigo pelas portas abertas. Com histórico: apertou sem querer, Ctrl+Z desfaz. */
  avancarPerigo: (perigoId: string) => void
  apagarPerigo: (perigoId: string) => void
  /** GATILHO DE ÁREA — marca a Região/Sala como armadilha/alarme, troca ou limpa (`null`). Com histórico. */
  setRegionTrigger: (regionId: string, kind: AreaTriggerKind | null) => void
  /** GATILHO DE ÁREA — "Mostrar aos jogadores". Com histórico; nada muda = nada grava. */
  setRegionTriggerRevealed: (regionId: string, revealed: boolean) => void
  /** SALA ESCURA — liga/desliga `RoomMeta.dark` da Sala, com histórico. */
  setRoomDark: (id: string, dark: boolean) => void
  /** VER ATRAVÉS DAS PAREDES — liga/desliga um dos dois interruptores da Sala, com histórico. */
  setRoomSeeThrough: (id: string, campo: mapFactory.VerAtravesDaSala, ligado: boolean) => void
  /** "Raio de visão aqui" da Sala; `null` volta ao raio do jogador. Com histórico. */
  setRoomVisionRadius: (id: string, raio: number | null) => void
  /** ESTEIRA — liga a esteira da Sala (direção e passo), troca ou desliga (`null`). Com histórico. */
  setRoomConveyor: (roomId: string, setting: ConveyorSetting | null) => void
  /**
   * ESTEIRA — "Avançar esteiras": todas as esteiras da cena empurram as fichas. Com histórico; ninguém anda = nada grava.
   * `radii`: o raio que o host aplica a cada ficha com dono na sala aberta (`HostSession.tokenVisionRadii`); sem sala, omitir.
   */
  advanceConveyors: (radii?: OwnerVisionRadii) => void
  /** CABINE CONTÍNUA — liga o pino à próxima parada da cena, troca ou desliga (`null`). Com histórico. */
  setPinCabin: (pinId: string, targetId: string | null) => void
  /** A5 — "Oculto para jogadores" de Token/Região/Objeto/Escada/Desenho. Com histórico. */
  setItemSecret: (kind: mapFactory.SecretKind, id: string, secret: boolean) => void
  /** "Oculto para jogadores" EM LOTE: todos os itens da seleção que aceitam
   *  (`lib/batchSecret.ts`), num passo só do desfazer. Nada mudando, não
   *  gasta entrada de histórico. */
  setSelectionSecret: (secret: boolean) => void
  /** A5 — abre a zona no painel e limpa a seleção comum (`null` fecha). */
  /** Abre o pino no painel e limpa a seleção comum (`null` fecha). */
  setSelectedPin: (id: string | null) => void
  setPinKind: (kind: PinKind) => void
  setPinIcon: (icon: PinIcon | null) => void
  addPin: (pin: MapData['pins'][number]) => void
  /**
   * Troca a lista de pinos inteira num passo só do desfazer. É a ligação do
   * ATALHO NA MESMA CENA (`lib/pinTravel.ts`, `linkWithinScene`): os dois
   * lados da mão dupla moram neste mapa e entram e saem juntos no Ctrl+Z.
   * A mesma lista (mesma referência) não empilha nada.
   */
  replacePins: (pins: MapData['pins']) => void
  /**
   * Troca a lista de pinos SEM passo novo do desfazer: o acerto entra no passo
   * que acabou de ser empilhado. É o guardião da mão dupla
   * (`stores/adventureStore.ts`, `syncTravelLinks`) acertando o par de um
   * ATALHO NA MESMA CENA quando a origem é apagada, deixa de ser de viagem ou
   * é religada a outra cena: o Ctrl+Z desse gesto devolve os dois pinos
   * juntos, ligados como estavam. A mesma lista não muda nada.
   */
  settlePins: (pins: MapData['pins']) => void
  /** Com histórico. `destino` só muda o lado DESTA cena: o par da outra cena é
   *  mantido em dia por `stores/adventureStore.ts`, fora deste desfazer. */
  updatePin: (
    id: string,
    patch: Partial<Pick<MapData['pins'][number], 'kind' | 'icon' | 'semHaste' | 'cor' | 'escala' | 'description' | 'nome' | 'image' | 'locked' | 'destino' | 'passagem' | 'passe' | 'mudo' | 'motivo' | 'rotulo' | 'saidas' | 'item' | 'abreCom' | 'presoA' | 'portaLigada' | 'aguaLigada' | 'minigame' | 'marco' | 'lerDePerto' | 'segredo' | 'colecao' | 'loja' | 'daVista' | 'transicao' | 'cenario'>>,
  ) => void
  /**
   * ALAVANCA: o mestre aciona pelo painel — a porta ligada abre ou fecha, com
   * histórico. Porta trancada ou alavanca solta: nada, nem entrada no desfazer.
   */
  pullLever: (pinId: string) => void
  /** Arrasto do pino — SEM histórico, par de `commitDragHistory(before)` no
   *  pointerup, mesmo padrão de `moveTokenLive`/`movePropLive`. */
  movePinLive: (id: string, x: number, y: number) => void
  removePin: (id: string) => void
  /** DESAFIOS (minigames fora do pino, página Jogos): criar, mudar e apagar, com Ctrl+Z. */
  addDesafio: (desafio: Desafio) => void
  /** `chave`: mudanças seguidas com a mesma chave (o deslizante do "Tamanho" do selo) viram UM passo do Ctrl+Z. */
  updateDesafio: (id: string, patch: PatchDoDesafio, chave?: string) => void
  /** Arrasto do selo no mapa (mover e o canto do tamanho) — SEM histórico, par de `commitDragHistory(antes)` no pointerup. */
  mudarDesafioLive: (id: string, patch: PatchDoDesafio) => void
  removeDesafio: (id: string) => void
  /** DOCUMENTOS (o papel no chão, página Documentos): pôr, mudar e tirar, com Ctrl+Z (`documentos/noMapa.ts`). */
  addPapelNoMapa: (papel: DocumentoNoMapa) => void
  /** `chave`: mudanças seguidas com a mesma chave (o deslizante do "Tamanho") viram UM passo do Ctrl+Z. */
  mudarPapelNoMapa: (id: string, mudar: (papel: DocumentoNoMapa) => DocumentoNoMapa, chave?: string) => void
  /** Arrasto do papel no mapa (mover e o canto do tamanho) — SEM histórico, par de `commitDragHistory(antes)` no pointerup. */
  mudarPapelNoMapaLive: (id: string, mudar: (papel: DocumentoNoMapa) => DocumentoNoMapa) => void
  removePapelNoMapa: (id: string) => void
  setSelectedConcealZone: (id: string | null) => void
  addConcealZone: (zone: MapData['concealZones'][number]) => void
  updateConcealZone: (id: string, patch: Partial<Pick<MapData['concealZones'][number], 'name' | 'revealed'>>) => void
  removeConcealZone: (id: string) => void
  /**
   * ESTADO DO MUNDO — "Depende do estado" do painel: grava a regra na porta,
   * no pino, na zona ou na luz e já põe o elemento no efeito de `valorAtual`
   * (`null` = estado sem valor conhecido, só grava a regra). Com histórico:
   * amarrar é edição do mestre, desfaz com Ctrl+Z. Quem sabe o valor atual é
   * `useAdventureStore.amarrarAoEstado`, que chama esta.
   */
  amarrarAoEstado: (amarra: AmarraDeEstado, valorAtual: string | null) => void
  /**
   * Um traço inteiro do Pincel de revelar, num Ctrl+Z só. Devolve se o traço
   * passou por alguma zona oculta ativa (o chamador avisa quando não passou).
   * Traço que não muda nada não gasta entrada de histórico.
   */
  paintRevealBrush: (stroke: Point[], radius: number, mode: RevealBrushMode) => boolean
  resizeRoomDimensions: (id: string, wPx: number, hPx: number) => void
  /** Variante "live" do resize por canto — SEM histórico, aplica direto no
   *  `map` a cada pointermove do arrasto. Par de `commitDragHistory(before)`
   *  no pointerup, mesmo padrão de `updateLightRadiusLive`. */
  resizeRoomCornerLive: (id: string, corner: RoomCorner, x: number, y: number, passo?: number) => void
  /** Alça de ponta da porta (`mapFactory.resizeDoorEnd`), SEM histórico: par de
   *  `commitDragHistory(before)` no pointerup (`pixi/doorEndGesture.ts`). */
  resizeDoorEndLive: (wallId: string, ponta: 0 | 1, x: number, y: number, passo?: number) => void
  /** Esc no meio de um gesto que só mexe em paredes: as paredes voltam às de `before`, SEM histórico. */
  restoreWallsLive: (before: MapData) => void
  /**
   * GIRAR SALA — os botões −90°/+90° do painel. Gira a Sala e as sub-salas
   * `degrees` graus (positivo = horário) em torno do centro dela, COM
   * histórico: um Ctrl+Z desfaz. Recalcula a sala de fora e a ordem dos
   * cantos na mesma entrada. Giro nulo ou id que não é Sala: nada, nem
   * entrada de histórico.
   */
  rotateRoom: (id: string, degrees: number) => void
  /** O campo "Rotação": leva a Sala ao ângulo `degrees` girando pela diferença. */
  setRoomRotation: (id: string, degrees: number) => void
  /**
   * Arrasto da alça de girar — SEM histórico: gira a sala MAIS `degrees` graus
   * sobre o mapa de agora, como `resizeRoomCornerLive` e `moveRegionLive`.
   * Sobre o mapa de agora, e não refeito a partir do mapa do pointerdown: numa
   * sessão em rede a ficha que o jogador anda no meio do arrasto chega por
   * `setTokenPosition`, e refazer a partir do mapa velho a apagaria. O pivô
   * não anda (o centróide de área girado é o próprio centróide). Par de
   * `finishRoomRotationLive(before, id)` + `commitDragHistory(before)` no pointerup.
   */
  rotateRoomLive: (id: string, degrees: number) => void
  /** Fecha o arrasto de giro: sala de fora e ordem dos cantos, uma vez só. SEM histórico. */
  finishRoomRotationLive: (before: MapData, id: string) => void
  /** Giro do OBJETO ao vivo, pela alça (`pixi/roomRotateGesture.ts`): SEM histórico, par de
   *  `commitDragHistory(before)` no pointerup. `undefined` tira o campo (o Esc devolve o de antes). */
  setPropRotationLive: (id: string, rotation: number | undefined) => void
  /**
   * Variantes "live" de resize por canto (B3, bug3 "mover e redimensionar"),
   * para os kinds que não tinham resize algum antes desta fase: Drawing
   * rect/ellipse/polygon e Prop — SEM histórico, par de `commitDragHistory`
   * no pointerup, mesmo padrão de `resizeRoomCornerLive` acima. Geometria em
   * `lib/objectTransform.ts` (agente B3); esta ação só aplica no `map`.
   */
  /** `modifiers` (Onda 3, item 17): Shift preserva a proporção original,
   *  Alt redimensiona a partir do centro — ver `lib/objectTransform.ts`. */
  resizeDrawingCornerLive: (drawingId: string, corner: Corner, x: number, y: number, modifiers: ResizeModifiers) => void
  resizePropCornerLive: (propId: string, corner: Corner, x: number, y: number, modifiers: ResizeModifiers) => void
  /**
   * Onda 3, item 18 — variante "live" do raio de um Drawing 'circle' (alça
   * de raio nova, `pixi/drawEditHandles.ts`), mesmo padrão SEM histórico de
   * `updateLightRadiusLive`. Par de `commitDragHistory` no pointerup.
   */
  resizeCircleDrawingRadiusLive: (drawingId: string, x: number, y: number) => void
  /**
   * Patch "live" (sem histórico) de Token, restrito a `size` — par do resize
   * por canto de Token (B3): Token é sempre círculo centrado em (x,y), então
   * redimensionar por canto só muda o multiplicador `size`, nunca posição.
   * Mesmo padrão inline de `updateLightRadiusLive`/`updateToken` acima: sem
   * função em mapFactory.ts porque é merge direto, sem lógica adicional.
   */
  updateTokenLive: (id: string, patch: Partial<Pick<Token, 'size'>>) => void
  setMapScale: (scale: MapScale) => void
  setMeasurementMode: (mode: MeasurementMode) => void
  /** Passo máximo e ocupação das fichas dos jogadores na cena aberta; `undefined` = livre. */
  setMovementRules: (movement: MovementRules | undefined) => void
  /** MAPA-MUNDI: o grupo anda como uma caravana só, que o mestre move (`lib/caravan.ts`). Com desfazer. */
  setWorldMap: (worldMap: boolean) => void
  /** "Tipo de mapa" da cena aberta: Continente desenha a ficha de jogador como pino; Normal tira a caravana junto. Com desfazer. */
  setTipoDeMapa: (tipo: mapFactory.TipoDeMapa) => void
  /** Chave "Relevo" da cena aberta (`lib/relevo.ts`): luz, sombra no mar e nas fronteiras. Com desfazer. */
  setRelevo: (ligado: boolean) => void
  /** Chave "Nomes dos lugares" da cena aberta (`lib/nomesDosLugares.ts`): o nome de cada região numa pílula. Com desfazer. */
  setNomesDosLugares: (ligado: boolean) => void
  /** Chave "Nuvens" da cena aberta (`lib/nuvens.ts`): nuvens finas passando, com a sombra no chão. Com desfazer. */
  setNuvens: (ligado: boolean) => void
  /** Chave "Clicar para andar" da cena aberta (`lib/cliqueParaAndar.ts`): o jogador clica no chão e a ficha anda. Com desfazer. */
  setCliqueParaAndar: (ligado: boolean) => void
  /**
   * PENHASCO (`lib/penhasco.ts`): solta um risco do pincel. Um risco é UM passo
   * no desfazer; risco que não muda nada (sem costa debaixo, borracha no
   * vazio) não vira passo e devolve o motivo para a tela dizer.
   */
  riscarPenhasco: (traco: Omit<TracoDePenhasco, 'id'>) => ResultadoDoRisco
  /** Tira todos os riscos de penhasco da cena aberta. Com desfazer. */
  apagarTodosOsPenhascos: () => void
  /**
   * BARRANCO (`lib/barranco.ts`): troca o barranco da cena aberta num passo do
   * desfazer (risco, área, rampa, virar, altura, apagar). `mudar` recebe o
   * barranco (ou um vazio na grade de agora) e o piso em edição; devolver o
   * MESMO barranco não gasta passo. `false` = nada mudou ou Terreno travado.
   */
  mudarBarranco: (mudar: (barranco: BarrancoDoMapa, piso: number) => BarrancoDoMapa) => boolean
  /**
   * ABISMO POR PINCEL (`lib/abismoPintado.ts`): troca os quadrados cavados da
   * cena aberta num passo do desfazer (um traço do pincel inteiro, ou apagar o
   * do piso). `mudar` recebe o abismo pintado (ou um vazio na grade de agora) e
   * o piso em edição; devolver o MESMO não gasta passo. `false` = nada mudou ou
   * Terreno travado.
   */
  mudarAbismoPintado: (mudar: (pintado: AbismoPintado, piso: number) => AbismoPintado) => boolean
  /**
   * TEXTURAS (`lib/texturas.ts`): solta uma pincelada do pincel ou da borracha.
   * Uma pincelada é UM passo no desfazer; a borracha onde não há textura não
   * vira passo e devolve o motivo para a tela dizer.
   */
  pintarTextura: (pincelada: { tipo: 'pincel'; textura: string; forca: number; raio: number; pontos: PontoDoMundo[] } | { tipo: 'borracha'; forca: number; raio: number; pontos: PontoDoMundo[] }) => ResultadoDaTextura
  /**
   * Balde: enche com a textura escolhida a área fechada por paredes em volta do
   * ponto, ou a forma pintada debaixo dele (`alvoComParedes`,
   * `lib/baldeDeTextura.ts`). `esvaziar` (Alt + clique): tira a textura dessa
   * forma. Um passo no desfazer.
   */
  encherComTextura: (ponto: PontoDoMundo, esvaziar?: boolean) => ResultadoDaTextura
  /** Acrescenta uma textura importada (o ladrilho já reduzido) e a deixa escolhida. Com desfazer. Devolve o id. */
  importarTextura: (nome: string, imagem: string) => string
  /** Tira uma textura importada e o que ela pintava. Com desfazer. */
  removerTexturaImportada: (id: string) => void
  /** Tira tudo o que a ferramenta Texturas pintou na cena aberta (as importadas ficam na biblioteca). Com desfazer. */
  apagarTodasAsTexturas: () => void
  /** ÁGUA (`lib/agua/`): põe um rio, lago ou mar no piso em edição. Com desfazer. */
  porAgua: (agua: Agua) => void
  /** ÁGUA: muda uma água (cor, tipo, largura, ajustes, nome, "Barra a passagem"). `juntar` junta o arrasto de um controle num passo só. */
  mudarAgua: (id: string, mudanca: Partial<Omit<Agua, 'id'>>, juntar?: string) => void
  /** ÁGUA: tira uma água. Com desfazer. */
  apagarAgua: (id: string) => void
  /** ABISMO (`lib/abismo.ts`): põe um abismo no piso em edição. A camada Terreno travada recusa. Com desfazer. */
  porAbismo: (abismo: Abismo) => void
  /** ABISMO: muda o brilho do fundo (`null` = sem brilho). Com desfazer. */
  mudarAbismo: (id: string, brilho: BrilhoDoAbismo | null) => void
  /** ABISMO: tira um abismo. Com desfazer. */
  apagarAbismo: (id: string) => void
  /**
   * BORRACHA GERAL NO TERRENO (Fase 4): tira o carimbo, a água ou o risco do
   * Barranco que a Borracha achou (`terrenoNoPonto`). O carimbo travado fica;
   * a camada travada barra com o aviso. Um passo no Ctrl+Z (a passada da
   * Borracha junta os seus num só).
   */
  apagarItemDoTerreno: (item: AcertoNoTerreno) => void
  /** NEBLINA (`lib/neblina.ts`): UMA pincelada do pincel de Neblina no piso em edição, um passo no desfazer (mesmo dividida em pedaços). */
  pintarNeblina: (pincelada: { tipo: 'pincel' | 'borracha'; forca: number; raio: number; pontos: PontoDoMundo[]; densidade?: number }) => ResultadoDaNeblina
  /** Tira a neblina pintada do piso em edição (a chave do mapa inteiro fica). Com desfazer. */
  apagarTodaANeblinaPintada: () => void
  /**
   * A chave, a intensidade e a densidade da neblina do mapa inteiro.
   * `juntar`: o arrasto daquele controle vira um passo só no desfazer (cada controle o seu).
   */
  setNeblinaDoMapa: (neblina: NeblinaDoMapa, juntar?: 'intensidade' | 'densidade') => void
  /** PARTÍCULAS DA CENA (`lib/particulasDaCena.ts`): a quantidade de um efeito (`null` = desligado). Com desfazer. */
  setParticulasDaCena: (efeito: EfeitoDeParticula, quantidade: QuantidadeDeParticulas | null) => void
  /**
   * AMBIENTE (`lib/ambiente.ts`): a chave do mapa inteiro, o vento e as opções.
   * `juntar`: o arrasto daquele controle vira um passo só no desfazer.
   */
  setAmbiente: (mudanca: MudancaDoAmbiente, juntar?: string) => void
  /** AMBIENTE: UMA pincelada do pincel do Ambiente (um efeito) no piso em edição, um passo no desfazer. */
  pintarAmbiente: (pincelada: { efeito: EfeitoDoAmbiente; tipo: 'pincel' | 'borracha'; forca: number; raio: number; pontos: PontoDoMundo[] }) => ResultadoDaNeblina
  /** Tira o efeito pintado do piso em edição (a chave do mapa inteiro fica). Com desfazer. */
  apagarTodoOAmbientePintado: (efeito: EfeitoDoAmbiente) => void
  /**
   * CARIMBOS (`lib/carimbos.ts`): grava os objetos que UM gesto soltou (um
   * clique ou um spray inteiro) — um passo no desfazer. Acima do teto da cena
   * entra só o que cabe, e o resultado diz.
   */
  carimbar: (novos: readonly Carimbo[]) => ResultadoDoCarimbo
  /** Borracha: tira os objetos debaixo do caminho (`idsDebaixoDaBorracha`). Um passo no desfazer; no vazio, nada. */
  apagarCarimbos: (caminho: PontoDoMundo[], raio: number) => ResultadoDoCarimbo
  /** Acrescenta um carimbo importado (a imagem já reduzida) e o deixa escolhido. Com desfazer. Devolve o id. */
  importarCarimbo: (nome: string, imagem: string) => string
  /** Tira um carimbo importado e os objetos dele. Com desfazer. */
  removerCarimboImportado: (id: string) => void
  /** Tira todos os objetos da cena aberta (os importados ficam na biblioteca). Com desfazer. */
  apagarTodosOsCarimbos: () => void
  /**
   * CARIMBO EDITÁVEL (Fase 2): troca o tipo, o tamanho, o giro ou o cadeado de
   * um carimbo posto. Um passo no desfazer; `juntar` junta o arrasto de um
   * controle (o tamanho) num passo só. O travado só destrava; a camada
   * travada barra e avisa; o que já vale não vira passo.
   */
  mudarCarimbo: (id: string, mudanca: MudancaDoCarimbo, juntar?: string) => void
  /**
   * ALÇAS DO CARIMBO (16/11/2026): o tamanho e o giro do quadro de agora, SEM
   * histórico — o canto e a bolinha de girar fecham o arrasto inteiro com
   * `commitDragHistory`, e o Esc devolve o de antes por aqui mesmo. Quem pega
   * a alça já conferiu o cadeado e a camada; o travado continua não mudando.
   * O giro vem com o `giroLivre` do importado (a bolinha o liga; o Esc devolve o de antes).
   */
  mudarCarimboLive: (id: string, mudanca: Pick<MudancaDoCarimbo, 'tamanho' | 'giro' | 'giroLivre'>) => void
  /** TEXTO DE CHEGADA da cena aberta (`lib/arrivalText.ts`); vazio tira. Com desfazer; o mesmo texto não vira passo. */
  setArrivalText: (text: string) => void
  /** DIA/TARDE/NOITE: a cena aberta é externa e segue o período da sessão (`comCenaExterna`, `lib/periodo.ts`). Com desfazer. */
  setOutdoor: (outdoor: boolean) => void
  /**
   * AMBIENTE DA CENA (Luz L4c, painel da página Cena; funções puras em
   * `lib/periodo.ts`). Cada uma é UM passo de desfazer, e nada muda = nenhum
   * passo. `setAmbienteDaCena` com `typingKey` emenda os quadros do seletor
   * de cor nativo; `setAmbienteDaCenaLive` é o arrasto da força, SEM passo,
   * fechado pelo `commitDragHistory` do App (`liveSliderChange`).
   */
  setPeriodoFixo: (periodo: Periodo | undefined) => void
  setAmbienteDaCena: (periodo: PeriodoConfiguravel, patch: AmbienteDoPeriodo, typingKey?: string) => void
  setAmbienteDaCenaLive: (periodo: PeriodoConfiguravel, patch: AmbienteDoPeriodo) => void
  setVisaoDoPeriodo: (periodo: PeriodoConfiguravel, casas: number | undefined) => void
  aplicarAtalhoDaNoite: (id: IdDoAtalhoDaNoite) => void
  voltarAoPadraoDoPeriodo: (periodo: PeriodoConfiguravel) => void
  /** MAPA POR ANDARES: de que prédio a cena é andar, e o rótulo da aba do jogador. `undefined` = cena comum. Com desfazer. */
  setSceneFloor: (andar: SceneFloor | undefined) => void
  /** "Visão nesta cena" em quadrados; `undefined` = sem valor. Com histórico. */
  setSceneVisionCells: (cells: number | undefined) => void
  /** "Cena escura" (`MapData.dark`). Com histórico. */
  setSceneDark: (dark: boolean) => void
  /** "Fora do Chão" da cena aberta (`MapData.offFloor`, `lib/offFloor.ts`). Com histórico; escolher o que já vale não cria passo. */
  setSceneOffFloor: (offFloor: OffFloor) => void
  /** "Rostos só de perto: N casas" da cena; `null` desliga. Ver `mapFactory.setFaceRangeCells`. */
  setFaceRangeCells: (cells: number | null) => void
  /**
   * "Tamanho da ficha ao entrar" da cena aberta (`lib/tamanhoAoEntrar.ts`);
   * `undefined` = "Não mudar". Com histórico; escolher o que já vale não cria passo.
   */
  setTamanhoDaFichaAoEntrar: (tamanho: number | undefined) => void
  /** ARMADILHAS > Jumpscare (Configurações do mapa): `false` desliga o susto da cobra neste mapa. Com Ctrl+Z. */
  setJumpscareDoMapa: (ligado: boolean) => void
  /**
   * "Aplicar às fichas desta cena (N)": toda ficha da cena aberta no padrão
   * dela, num passo só do Ctrl+Z. Devolve quantas mudaram (0 = nada mudou,
   * nenhum passo).
   */
  aplicarTamanhoDaCenaAsFichas: () => number
  setScenarioLink: (value: string | null) => void
  setPropLinkedPath: (id: string, path: string | null) => void
  /** "Barra a passagem" do objeto (`Prop.barraPassagem`, `lib/obstaculosDeObjeto.ts`). Com histórico; escolher o que já vale não cria passo. */
  setPropBarraPassagem: (id: string, barra: boolean) => void
  /** "Tapa a visão" da construção (`Prop.tapaVisao`, `lib/obstaculosDeObjeto.ts`). Com histórico; escolher o que já vale não cria passo. */
  setPropTapaVisao: (id: string, tapa: boolean) => void
  /** "Metálico" do objeto (`Prop.metalico`, `lib/metalDoMapa.ts`, L7g). Com histórico; escolher o que já vale não cria passo. */
  setPropMetalico: (id: string, metalico: boolean) => void
  updateCurvePoint: (drawingId: string, index: number, x: number, y: number) => void
  insertCurvePoint: (drawingId: string, afterIndex: number, x: number, y: number) => void
  removeCurvePoint: (drawingId: string, index: number) => void
  moveCurve: (drawingId: string, dx: number, dy: number) => void
  /**
   * Variantes "live" de updateCurvePoint/moveCurve: aplicam a mudança no
   * `map` SEM empurrar pra `past` — pensadas pro pointermove de um arrasto
   * de ponto/corpo de Curva, que dispara a cada micro-movimento do mouse.
   * Usar a versão com histórico aí faria cada pixel de arrasto virar uma
   * entrada de undo, exigindo dezenas de Ctrl+Z pra desfazer um gesto só.
   * Ver commitDragHistory abaixo pro outro lado do par.
   */
  updateCurvePointLive: (drawingId: string, index: number, x: number, y: number) => void
  moveCurveLive: (drawingId: string, dx: number, dy: number) => void
  /*
   * EDITAR O TRAÇO DO PINCEL E O POLÍGONO pelas alças de ponto-chave
   * (`lib/pontosChave.ts`). São as ÚNICAS portas por onde os pontos de um
   * `freehand`/`polygon` mudam numa edição de alça — quem precisa reagir a
   * isso (ex.: o que estiver preso ao desenho) escuta estas três.
   *
   * `keyIndex`/`afterKeyIndex` são índices em `pontosChaveDoDesenho(desenho)`,
   * não em `points`.
   */
  /** Arrasto de alça, SEM histórico: recalcula a partir do desenho em `base`
   *  (o mapa de quando o gesto começou). Par de `commitDragHistory` no pointerup. */
  updateDrawingKeyPointLive: (base: MapData, drawingId: string, keyIndex: number, x: number, y: number) => void
  /** Bolinha vazada: cria o ponto-chave no meio do trecho, COM histórico (um
   *  passo). Devolve o índice do ponto-chave novo, para o arrasto que segue
   *  (sem segundo passo), ou `null` quando o trecho não aceita. */
  insertDrawingKeyPoint: (drawingId: string, afterKeyIndex: number) => number | null
  /** Duplo clique na alça: tira o ponto-chave, COM histórico. `false` (e nenhum
   *  passo) quando não pode — mínimo de pontos-chave, âncora da fechadura. */
  removeDrawingKeyPoint: (drawingId: string, keyIndex: number) => boolean
  /**
   * Fecha um gesto de arrasto (drag) num único snapshot de undo: `before` é
   * o `map` capturado ANTES do gesto começar (no pointerdown), guardado numa
   * variável local do PixiCanvas. Chamado uma vez no pointerup/pointerupoutside,
   * empurra esse snapshot pro topo de `past` — não o estado atual, que já é o
   * resultado final do arrasto. Não faz nada se `before` for igual (mesma
   * referência) ao `map` atual, ou seja, o gesto não mudou nada de verdade
   * (ex.: clique sem arrasto real).
   *
   * Se um jogador mudou o mapa durante o gesto (`applyPlayerChange`), essas
   * mudanças são reaplicadas em `before` antes de ir pra `past` — desfazer o
   * arrasto do mestre não pode devolver a ficha do jogador. Gesto em que só o
   * jogador mexeu não vira passo de desfazer.
   */
  commitDragHistory: (before: MapData) => void
  /**
   * Mudança feita por um JOGADOR na cena aberta (chega pela ponte do host,
   * `net/playerChanges.ts`, já validada). Não cria passo de desfazer: o Ctrl+Z
   * do mestre desfaz só o que o mestre fez. `transform` também é reaplicado em
   * cada snapshot de `past`/`future` — o snapshot é o mapa inteiro, e sem isso
   * desfazer uma parede do mestre devolveria a ficha do jogador para onde
   * estava antes. `transform` precisa ser pura, valer para qualquer versão do
   * mapa (ex.: "ficha t1 vai para (x, y)") e devolver o próprio mapa quando
   * não muda nada.
   */
  applyPlayerChange: (transform: (map: MapData) => MapData) => void
  updateLinePoint: (drawingId: string, endpoint: 0 | 1, x: number, y: number) => void
  moveDrawing: (drawingId: string, dx: number, dy: number) => void
  /**
   * Variantes "live" de mover corpo (onda 1, item 3 do PLANO-REFINAMENTO.md)
   * — mesma assinatura de moveToken/moveProp/moveWall/moveRegion/moveStair/
   * moveDrawing, SEM histórico, para o pointermove do arrasto em
   * pixi/PixiCanvas.tsx. Par de commitDragHistory no pointerup/
   * pointerupoutside, mesmo padrão de updateCurvePointLive/moveCurveLive.
   */
  /**
   * `atravessar`: Ctrl segurado no arrasto do MESTRE (pedido de 10/11/2026) —
   * a ficha vai aonde o ponteiro a pôs, sem parede, porta nem barranco no
   * caminho, e a porta fechada não abre. Só o editor passa `true`; o jogador
   * nunca chega aqui (o pedido dele passa por `validateTokenMove` no host).
   */
  moveTokenLive: (id: string, targetX: number, targetY: number, atravessar?: boolean, muralha?: readonly Casa[]) => void
  movePropLive: (id: string, x: number, y: number) => void
  /** Esc no meio de mover objeto: os objetos voltam aos de `before` (a cópia do Alt some), SEM
   *  histórico; a seleção perde o que deixou de existir. */
  cancelPropDragLive: (before: MapData) => void
  moveWallLive: (wallId: string, dx: number, dy: number) => void
  moveRegionLive: (regionId: string, dx: number, dy: number) => void
  moveStairLive: (id: string, dx: number, dy: number) => void
  moveDrawingLive: (drawingId: string, dx: number, dy: number) => void
  /**
   * Variantes "live" dos 3 sliders de propriedade (onda 1, item 4) — par de
   * commitDragHistory no fim do gesto (pointerup do arrasto no canvas, ou
   * debounce de inatividade no slider de App.tsx — ver comentário no
   * respectivo call site em App.tsx sobre por que não é pointerup real ali).
   */
  updateLightIntensityLive: (id: string, intensity: number) => void
  setDrawingFillAlphaLive: (id: string, fillAlpha: number) => void
  setRegionStrokeWidthForRegionLive: (id: string, strokeWidth: number) => void
  /**
   * Variante "live" de mover o CONJUNTO inteiro: aplica `lib/areaSelection.ts`
   * → `moveAreaSelection` (via `selectionToAreaSelection(selection)`) no
   * `map` SEM empurrar pra `past` — pointermove do arrasto do grupo (`mode
   * === 'dragging-area-selection'`, disparado só quando `selection.length >
   * 1`, ver PixiCanvas.tsx). Par de `commitDragHistory(before)` no
   * pointerup, mesmo padrão de `moveCurveLive`/`resizeRoomCornerLive`. Sem
   * efeito (`{}`) se a seleção estiver vazia. `andado`: quanto o arrasto já
   * andou ao todo — com ele a peça de chão de blocos acompanha o conjunto em
   * célula inteira (`moverSelecaoNoArrasto`).
   */
  moveSelectionLive: (dx: number, dy: number, andado?: AndadoNoArrasto) => void
  /**
   * Variante COM histórico de mover o conjunto inteiro por delta fixo — usada
   * pelo nudge por seta (Onda 1, item 7): cada tecla é UMA entrada de undo,
   * não um gesto contínuo, então não passa por `moveSelectionLive`. Reusa a
   * MESMA `moveAreaSelection` (7 kinds, já resolve o caso Região+Parede
   * vinculada sem somar o delta 2×) — sem efeito se a seleção estiver vazia,
   * ou se nada de fato mudar (todo item travado, por exemplo).
   */
  moveSelectionBy: (dx: number, dy: number) => void
  /**
   * Alinhar e distribuir os itens selecionados (`lib/alignDistribute.ts`):
   * UMA entrada de histórico por clique — um Ctrl+Z devolve o conjunto
   * inteiro. Sem efeito (nem histórico) quando nada precisa andar: menos de 2
   * itens para alinhar, menos de 3 para distribuir, ou já no lugar.
   */
  alignSelection: (edge: AlignEdge) => void
  distributeSelection: (axis: DistributeAxis) => void
  updateTextLabel: (id: string, patch: Partial<{ text: string; color: string; fontSize: number }>) => void
  setTextFontFamily: (id: string, fontFamily: string) => void
  /**
   * Edita fillAlpha/filled de uma forma JÁ CRIADA e selecionada (circle/rect/
   * ellipse/polygon). Sem efeito quando o id não existe ou é de um kind sem
   * esse campo (freehand/line/curve/text) — narrowing via `'fillAlpha' in d`
   * / `'filled' in d`, que o TypeScript resolve sobre a união `Drawing`.
   */
  setDrawingFillAlpha: (id: string, fillAlpha: number) => void
  setDrawingFilled: (id: string, filled: boolean) => void
  /**
   * Edita `cap` de um Drawing line/freehand/curve JÁ CRIADO e selecionado
   * (N2/B2, "ponta da linha"). Guarda por `d.kind` (não `'cap' in d`, ao
   * contrário de `setDrawingFilled`/`setDrawingFillAlpha` acima) porque `cap`
   * é campo OPCIONAL — pode não existir como chave ainda num Drawing recém-
   * criado sem a preferência `drawCap` — então `'cap' in d` daria falso
   * negativo bem antes de dar falso positivo. Sem efeito em rect/ellipse/
   * polygon/circle/text (kinds sem `cap` no schema).
   */
  setDrawingCap: (id: string, cap: DrawingCap) => void
  /**
   * Edita `dash` de uma linha/curva JÁ CRIADA e selecionada. Guarda por
   * `d.kind` pelo mesmo motivo de `setDrawingCap`: `dash` é campo OPCIONAL e
   * nem existe como chave num traço contínuo, então `'dash' in d` daria falso
   * negativo. Sem efeito nos outros kinds (sem `dash` no schema) — Pincel
   * fica de fora de propósito: a aparência do traço livre é `texture`
   * (caneta/lápis/marcador), e cruzar as duas não foi pedido.
   */
  setDrawingDash: (id: string, dash: DrawingDash) => void
  /** Cor de um desenho JÁ EXISTENTE (qualquer kind, texto incluso), com
   *  histórico. Auditoria 14/09: retângulo, linha e pincel desenhados não
   *  tinham como trocar de cor — só apagar e redesenhar. Não confundir com
   *  `setDrawColor`, a preferência do PRÓXIMO desenho. */
  setDrawingColor: (id: string, color: string) => void
  /** Variante sem histórico de `setDrawingColor`, para o seletor de cor que
   *  dispara a cada movimento — mesmo par de `setDrawingFillAlphaLive`. */
  setDrawingColorLive: (id: string, color: string) => void
  /** Espessura de um desenho JÁ EXISTENTE (texto não tem), com histórico.
   *  Valor não finito ou menor que 1 é ignorado. */
  setDrawingWidth: (id: string, width: number) => void
  /** Variante sem histórico de `setDrawingWidth`, para o arrasto do slider. */
  setDrawingWidthLive: (id: string, width: number) => void
  /**
   * PAREDES AO REDOR: muda as paredes presas do desenho — `patch` mesclado no
   * que ele tem (`mesclarParedesDoDesenho`: ligar parte do padrão; Invisível
   * passa a "Vê mas não passa"). Com histórico; os quadros seguidos do
   * seletor de cor viram UM passo (`chaveDeArrastoDeCor`). Nada mudou = nada
   * no histórico. As presas em si a store refaz sozinha (`set`, abaixo).
   */
  setParedesDoDesenho: (id: string, patch: Partial<ParedesDoDesenho>) => void
  /** SOLTAR: as presas viram paredes comuns e o desenho desliga as paredes ao redor. Um passo. */
  soltarParedesDoDesenho: (id: string) => void
  /**
   * Leitura B do pedido do usuário (B2, "dobrar a linha"): converte um
   * Drawing `kind:'line'` selecionado em `kind:'curve'`, preservando
   * id/cor/espessura/cap (`lib/drawingFactory.ts` → `convertLineToCurve`).
   * A partir daí, todo o mecanismo de edição de Curva já existente (midpoint
   * vazado, inserir/arrastar ponto de controle) passa a servir a entidade
   * convertida, sem código extra. No-op (mesma referência) se o id não
   * existir ou não for `line` — a função pura já garante isso, aqui só
   * decide se entra no histórico.
   */
  convertDrawingToCurve: (id: string) => void
  /**
   * Sentido inverso (F4, contrato do Agente B — "trecho pra colar item 2"):
   * converte um Drawing `kind:'curve'` de EXATAMENTE 2 pontos de controle de
   * volta para `kind:'line'`, preservando id/cor/espessura/cap
   * (`lib/drawingFactory.ts` → `convertCurveToLine`). No-op (mesma
   * referência) se a curve tiver 3+ pontos (perderia os pontos
   * intermediários — `convertCurveToLine` recusa) ou o id não for curve.
   */
  convertDrawingToLine: (id: string) => void
  /**
   * Pedido 5 (30/09/2026): "apertando alt, para ela ficar em angulos retos".
   * Endireita cada Linha, Caminho e Parede solta da seleção
   * (`lib/endireitar.ts`): a Linha e a Parede vão para o mais perto de 0°, 45°
   * e 90°; o Caminho, só para deitado ou em pé (0° e 90°). Um passo SÓ de
   * desfazer para a seleção inteira.
   * Nada mudou (tudo reto, nada aceito, tudo preso ou travado): nada entra no
   * histórico — um Ctrl+Z vazio desfaria outra coisa sem o mestre perceber.
   * Avisa só do que ficou de fora por estar preso ou travado.
   */
  endireitarSelecionados: () => { alterados: number; ignorados: IgnoradosNoEndireitar }
  loadMap: (map: MapData) => void
  undo: () => void
  redo: () => void
}

const initialMap = mapFactory.createEmptyMap('map_local', 'Mapa sem título', 30, 20, 64)

export const GROUP_CREATED_TEXT = 'Grupo criado: um clique em qualquer parte pega tudo. Ctrl+Shift+G desfaz'
export const GROUP_NEEDS_TWO_TEXT = 'Selecione 2 ou mais itens para agrupar'
export const GROUP_UNDONE_TEXT = 'Grupo desfeito'
/** O aviso de tirar a porta sozinha (`removeSelected`), o mesmo para o teclado e o botão "Tirar porta". */
export const PORTA_TIRADA_TEXT = 'Porta tirada; a parede ficou inteira — Ctrl+Z desfaz'
export const UNGROUP_NOTHING_TEXT = 'Nada do que está selecionado faz parte de um grupo'

/**
 * Comprimento padrão (px de mundo) do vão que a ferramenta "Porta" abre ao
 * clicar em cima de uma parede, por `DoorKind` — antes desta fase era um
 * único literal (`DOOR_LENGTH = 32`, hoje só o caso `normal`). `double`/`gate`
 * pedem vão mais largo pra ler como porta dupla/portão na escala usual do
 * grid (64px, ver createEmptyMap acima). Usado tanto por `addDoorOnWall`
 * (porta nova) quanto por `setWallDoorKind` (porta existente trocando de
 * tipo) — ambos calculam o comprimento aqui e passam o número pronto pra
 * mapFactory, que não conhece esta tabela (mesma separação de
 * responsabilidade de `wallKind`/`buildWallFromDraft`).
 */
export const DOOR_LENGTH_BY_KIND: Record<DoorKind, number> = { normal: 32, double: 64, gate: 96 }

/**
 * Onda 3, item 20 (Frente D) — cap do histórico de undo/redo. `past` guarda a
 * REFERÊNCIA do `map` anterior a cada ação (nunca `structuredClone`), sem
 * limite algum antes desta mudança: numa sessão longa (app desktop Tauri,
 * fica aberto por horas) isso é vazamento de memória de verdade, não
 * estética. Justificativa completa do número 50 (medição sobre
 * `lib/__fixtures__/legacy-map.json`, um mapa real, e projeção pra "mapa
 * grande") em `stores/historyCap.test.ts:1-38` — não repetida aqui pra não
 * ter duas fontes de verdade sobre a mesma conta.
 */
const HISTORY_CAP = 50

/**
 * Empurra `entry` no topo de `past`, descartando a entrada MAIS ANTIGA
 * quando o cap estoura — nunca a mais recente. Compartilhada pelos dois
 * pontos de push (`withHistory` e `commitDragHistory`) pra não divergir —
 * `stores/historyCap.test.ts` cobre os dois. Exportada para o passo de
 * desfazer guardado numa cena de FUNDO ("Aplicar às fichas desta cena",
 * `adventureStore.aplicarTamanhoAsFichasDaCena`), com o mesmo teto.
 */
export function pushPast(past: MapData[], entry: MapData): MapData[] {
  const next = [...past, entry]
  return next.length > HISTORY_CAP ? next.slice(next.length - HISTORY_CAP) : next
}

/** Salas movidas por uma seleção: as selecionadas e as donas das paredes selecionadas. */
function movedRoomIds(map: MapData, selection: readonly SelectionItem[]): string[] {
  const ids = new Set<string>()
  for (const item of selection) {
    if (item.kind === 'region') ids.add(item.id)
    if (item.kind === 'wall') {
      const regionId = map.walls.find((w) => w.id === item.id)?.regionId
      if (regionId !== undefined) ids.add(regionId)
    }
  }
  return [...ids]
}

/** O que Ctrl+C/Ctrl+X guardou (campo `clipboard` do estado). */
export interface MapClipboard {
  /** Mapa de onde os itens vieram, como estava no Ctrl+C/Ctrl+X. */
  readonly source: MapData
  readonly items: SelectionSet
  /** Centro do conjunto, em px de mundo do mapa de origem. */
  readonly center: Point
  /** Veio de Ctrl+X e ainda não foi colado: a primeira colagem devolve o
   *  próprio item, então a Sala mantém o nome sem "(cópia)". */
  readonly cut: boolean
}

/** Retângulo que envolve os itens da seleção, a peça de chão inclusive: todos
 *  os tipos passam por `areaSelectionBounds`, pela tabela (`lib/tiposDoEditor.ts`). */
function selectionBounds(map: MapData, selection: SelectionSet): AreaBounds | null {
  return areaSelectionBounds(map, selectionToAreaSelection(selection))
}

/**
 * SINAL DE GESTO EM CURSO (análise de 18/11/2026). O canvas diz se há um
 * arrasto com o botão apertado (`ligarSinalDeGesto`, em `pixi/PixiCanvas.tsx`);
 * com ele ligado, a store barra o que mexeria no mapa por baixo do arrasto:
 * Ctrl+Z, Ctrl+Y, Delete, Ctrl+D, Ctrl+X, Ctrl+V, Ctrl+G e as setas. O
 * desfazer no meio do arrasto tirava a ação ANTERIOR e, ao soltar, o arrasto
 * empilhava o mapa de antes e zerava o refazer. Mora aqui, e não em quem
 * chama: o atalho, o botão e o menu passam todos pelas mesmas ações.
 *
 * Um conjunto, e não um sinal só: com dois canvas montados, o segundo não
 * apaga o sinal do primeiro, e qualquer um com o botão apertado barra.
 */
const sinaisDeGesto = new Set<() => boolean>()

function gestoEmCurso(): boolean {
  for (const sinal of sinaisDeGesto) if (sinal()) return true
  return false
}

/** Liga o sinal de um canvas. Devolve o desligar, que tira só este sinal. */
export function ligarSinalDeGesto(sinal: () => boolean): () => void {
  sinaisDeGesto.add(sinal)
  return () => {
    sinaisDeGesto.delete(sinal)
  }
}

export const GESTO_EM_CURSO_TEXT = 'Solte o arrasto primeiro'
export const COPIA_NO_TETO_DE_CARIMBOS_TEXT = 'A cena chegou ao limite de objetos: parte da cópia ficou de fora'
export const ESCADA_COLADA_SEM_LIGACAO_TEXT = 'A escada colada não leva mais ao outro andar. Ligue de novo em "Leva a…"'

/**
 * O gesto em curso segura a ação, e o mestre ouve por quê (um aviso só, por
 * mais teclas que venham). Exportado para o atalho que faz mais que chamar a
 * store (o Delete do canvas também apaga o pino e a zona abertos, e avisa o
 * que sumiu): ele pergunta antes, e não promete o que não aconteceu.
 */
export function barradoPeloGesto(): boolean {
  if (!gestoEmCurso()) return false
  useToastStore.getState().push('info', GESTO_EM_CURSO_TEXT, undefined, { chave: 'gesto-em-curso' })
  return true
}

/**
 * GRUPOS SALVOS: `itemGroups[map.id]` é o espelho de `MapData.grupos`, que é
 * quem vai ao arquivo e ao desfazer (`lib/gruposSalvos.ts`). Todo mapa novo
 * passa pelo `set` da store, e é lá que o espelho se acerta: no MESMO mapa,
 * quando a lista mudou (agrupar, colar, Ctrl+Z); em OUTRO mapa, sempre. Todo
 * grupo nasce no próprio mapa (`gravarGrupos`), então o mapa que chega sem o
 * campo não tem grupo — o espelho velho daquele id (a aventura descartada e
 * reaberta na mesma sessão) não ressuscita grupo que não foi salvo.
 */
function comGruposEspelhados(state: MapStoreState, pedido: Partial<MapStoreState>, map: MapData): Partial<MapStoreState> {
  if (pedido.itemGroups !== undefined) return pedido
  const nadaMudou = map.id === state.map.id
    ? map.grupos === state.map.grupos
    : map.grupos === undefined && state.itemGroups[map.id] === undefined
  if (nadaMudou) return pedido
  return { ...pedido, itemGroups: { ...state.itemGroups, [map.id]: gruposDoMapa(map) } }
}

/**
 * A camada em que a cópia cairia no mapa de destino. `null`: o tipo não mora
 * em camada (a zona oculta). A água, o risco do Barranco e o abismo moram
 * presos na camada deles, sem camada por item.
 */
function camadaDoClone(camadas: ContextoDeCamadas, cloned: CloneableEntity): CamadaId | null {
  switch (cloned.kind) {
    case 'wall': return camadas.camadaDe('parede', cloned.entity)
    case 'light': return camadas.camadaDe('luz', cloned.entity)
    case 'region': return camadas.camadaDe('regiao', cloned.entity)
    case 'token': return camadas.camadaDe('ficha', cloned.entity)
    case 'prop': return camadas.camadaDe('objeto', cloned.entity)
    case 'stair': return camadas.camadaDe('escada', cloned.entity)
    case 'drawing': return camadas.camadaDe('desenho', cloned.entity)
    case 'floor': return camadas.camadaDe('peca', cloned.entity)
    case 'carimbo': return camadas.camadaDe('carimbo', cloned.entity)
    case 'pin': return camadas.camadaDe('pino', cloned.entity)
    case 'zone': return null
    case 'agua': return CAMADA_DA_AGUA
    case 'barranco': return CAMADA_DO_BARRANCO
    case 'abismo': return CAMADA_DO_ABISMO
  }
}

/**
 * CARIMBO IMPORTADO colado em OUTRA cena leva a imagem dele: sem a entrada em
 * `carimbosImportados` do destino, o objeto nascia invisível e ainda barrava a
 * passagem (análise de 18/11/2026). A imagem é um `data:` inteiro, então copiar
 * a entrada basta. Tipo da biblioteca, ou entrada que o destino já tem: o mesmo mapa.
 */
function comImagemDoCarimbo(target: MapData, source: MapData, tipo: string): MapData {
  if (!ehTipoImportado(tipo)) return target
  const doDestino = target.carimbosImportados ?? []
  if (doDestino.some((importado) => importado.id === tipo)) return target
  const importado = source.carimbosImportados?.find((candidato) => candidato.id === tipo)
  return importado === undefined ? target : comCarimbosImportados(target, [...doDestino, importado])
}

/**
 * Liga cada parede e cada sub-sala da Sala copiada à cópia dela, para o grupo
 * acompanhar a cópia (`comGruposDoLote`). Pela ORDEM: `cloneLinkedWalls` e
 * `cloneRoomDescendants` (lib/entityClone.ts) devolvem as cópias na ordem das
 * listas de origem. Contagem que não bate (a regra de lá mudou): não anota
 * nada, e o grupo daquela Sala só não acompanha.
 */
function anotarCopiasDaSala(
  copiaDe: Map<string, SelectionItem>,
  source: MapData,
  salaId: string,
  paredes: readonly Wall[],
  dentro: { regions: Region[]; walls: Wall[] },
): void {
  const paredesDe = (regionId: string): Wall[] => source.walls.filter((w) => w.regionId === regionId)
  const anotar = (kind: 'wall' | 'region', originais: readonly { id: string }[], copias: readonly { id: string }[]): void => {
    if (originais.length !== copias.length) return
    originais.forEach((original, i) => copiaDe.set(chaveDoItem({ kind, id: original.id }), { kind, id: copias[i].id }))
  }
  anotar('wall', paredesDe(salaId), paredes)
  const idsDeDentro = new Set(descendantsOf(source.regions, salaId).map((r) => r.id))
  const subSalas = source.regions.filter((r) => idsDeDentro.has(r.id))
  anotar('region', subSalas, dentro.regions)
  anotar('wall', subSalas.flatMap((sub) => paredesDe(sub.id)), dentro.walls)
}

/**
 * TOCHA DO LOTE (análise de 18/11/2026). A luz copiada junto com a ficha dela
 * fica presa à CÓPIA da ficha, e a ficha copiada traz a tocha que não estava
 * na seleção — antes a cópia da ficha saía sem luz. `fichaDaLuz`: id da luz
 * copiada → id da ficha ORIGINAL a que a luz de origem estava presa.
 * `luzesNoLote`: ids das luzes de origem que a seleção já copiou.
 */
function comTochasDoLote(
  map: MapData,
  source: MapData,
  offset: Offset,
  copiaDaFicha: ReadonlyMap<string, string>,
  fichaDaLuz: ReadonlyMap<string, string>,
  luzesNoLote: ReadonlySet<string>,
): MapData {
  if (copiaDaFicha.size === 0) return map
  const novaFicha = (luz: Light): string | undefined => {
    const original = fichaDaLuz.get(luz.id)
    return original === undefined ? undefined : copiaDaFicha.get(original)
  }
  const trazidas = source.lights
    .filter((luz) => luz.attachedTokenId !== undefined && copiaDaFicha.has(luz.attachedTokenId) && !luzesNoLote.has(luz.id))
    .map((luz) => cloneLightComAFicha(luz, offset, copiaDaFicha))
  if (trazidas.length === 0 && !map.lights.some((luz) => novaFicha(luz) !== undefined)) return map
  const presas = map.lights.map((luz) => {
    const ficha = novaFicha(luz)
    return ficha === undefined ? luz : { ...luz, attachedTokenId: ficha }
  })
  return { ...map, lights: [...presas, ...trazidas] }
}

/** Os grupos das cópias do lote entram no mapa de destino, no mesmo passo do desfazer (`gruposDasCopias`). */
function comGruposDoLote(map: MapData, source: MapData, copiaDe: ReadonlyMap<string, SelectionItem>): MapData {
  const daOrigem = gruposDoMapa(source)
  if (daOrigem.length === 0 || copiaDe.size < 2) return map
  const novos = gruposDasCopias(daOrigem, copiaDe, (membro) => existeNoMapa(source, membro.kind, membro.id), () => `grupo_${crypto.randomUUID()}`)
  return novos.length === 0 ? map : comGrupos(map, [...gruposDoMapa(map), ...novos])
}

/** Quanto o arrasto do conjunto já andou, antes e depois deste passo (px de mundo). */
export interface AndadoNoArrasto {
  readonly antes: Point
  readonly depois: Point
}

/**
 * O passo de um ARRASTO do conjunto (`moveSelectionLive`). A peça de chão de
 * BLOCOS anda em célula inteira (`moveBlocos`), e o passo de um quadro do
 * arrasto quase nunca chega a meia célula: somado quadro a quadro, ela nunca
 * sairia do lugar. Com `andado`, ela anda pela diferença do TOTAL do arrasto
 * arredondado à célula dela — acompanha o conjunto e continua na grade.
 * Sem `andado`, ou sem peça de blocos na seleção: o `moveAreaSelection` de sempre.
 */
function moverSelecaoNoArrasto(map: MapData, selection: SelectionSet, dx: number, dy: number, andado: AndadoNoArrasto | undefined): MapData {
  const area = selectionToAreaSelection(selection)
  const pecas = area.pecasDeChao
  if (andado === undefined || pecas === undefined) return moveAreaSelection(map, area, dx, dy)
  const ehDeBlocos = (id: string): boolean => map.floor.find((p) => p.id === id)?.shape.kind === 'blocos'
  const deBlocos = pecas.filter(ehDeBlocos)
  if (deBlocos.length === 0) return moveAreaSelection(map, area, dx, dy)
  let next = moveAreaSelection(map, { ...area, pecasDeChao: pecas.filter((id) => !ehDeBlocos(id)) }, dx, dy)
  for (const id of deBlocos) {
    const peca = next.floor.find((p) => p.id === id)
    if (peca === undefined || peca.shape.kind !== 'blocos') continue
    const celula = peca.shape.cell
    const passo = (antes: number, depois: number): number => (Math.round(depois / celula) - Math.round(antes / celula)) * celula
    next = mapFactory.moveFloorPiece(next, id, passo(andado.antes.x, andado.depois.x), passo(andado.antes.y, andado.depois.y))
  }
  return next
}

/** O que o lote de cópias deixou de fora, para quem chamou avisar o mestre. */
interface FicouDeFora {
  /** Camadas travadas que seguraram algum item (o aviso traz o "Destravar"). */
  readonly travadas: readonly CamadaId[]
  /** Camadas ocultas do mestre que seguraram algum item (o aviso traz o "Mostrar"). */
  readonly ocultas: readonly CamadaId[]
  /** A cena cheia (`TETO_DE_CARIMBOS`) recusou algum carimbo. */
  readonly tetoDeCarimbos: boolean
  /** Escadas recortadas que tinham ligação com outro andar e voltaram sem ela (coladas em outra cena). */
  readonly escadasSemLigacao: number
}

interface LoteDeCopias extends FicouDeFora {
  map: MapData
  items: SelectionItem[]
}

/** Deslocamento em múltiplos da grade: a cópia colada fica alinhada como o original. */
function snapOffsetToGrid(delta: number, grid: number): number {
  return grid > 0 ? Math.round(delta / grid) * grid : delta
}

/**
 * Clona os itens `selection` de `source` para dentro de `target`, deslocados
 * por `offset`. Mesma regra do Ctrl+D: Sala leva paredes e sub-salas; parede
 * de Sala também selecionada e sub-sala de Sala selecionada não se copiam de
 * novo; cópia que caiu dentro de outra Sala vira filha dela. `source` e
 * `target` são o MESMO mapa no Ctrl+D e podem ser mapas diferentes no Ctrl+V
 * (outra cena, outro mapa). `recorte`: o lote é a volta do que foi recortado
 * (Ctrl+X e a primeira colagem), não uma cópia — a Sala mantém o nome do
 * original e a escada ligada a outro andar volta ligada.
 *
 * O LOTE É UM SÓ (análise de 18/11/2026): os ids trocam DENTRO dele. A tocha
 * copiada com a ficha fica presa à cópia da ficha (`comTochasDoLote`), o grupo
 * copiado inteiro vira grupo das cópias (`comGruposDoLote`), o carimbo
 * importado leva a imagem (`comImagemDoCarimbo`). E a cópia respeita o
 * destino: camada travada ou oculta do mestre não recebe item (ele nasceria
 * num lugar que o clique não alcança, já selecionado), e a cena cheia de
 * carimbos não ganha id fantasma na seleção. O que ficou de fora volta em
 * `FicouDeFora`, para quem chamou avisar.
 */
function cloneSelectionInto(
  target: MapData,
  source: MapData,
  selection: SelectionSet,
  offset: Offset,
  recorte: boolean,
): LoteDeCopias {
  const items: SelectionItem[] = []
  // Cópia de Sala → Sala original, para a cópia herdar as arestas que estavam sobre a mãe.
  const sources: Record<string, string> = {}
  const selectedRegionIds = new Set(selection.filter((item) => item.kind === 'region').map((item) => item.id))
  // Sala selecionada leva as sub-salas: elas e as paredes delas não se copiam de novo.
  const coveredRegionIds = new Set<string>()
  for (const id of selectedRegionIds) {
    for (const d of descendantsOf(source.regions, id)) coveredRegionIds.add(d.id)
  }
  const camadas = contextoDeCamadas(target)
  const travadas = new Set<CamadaId>()
  const ocultas = new Set<CamadaId>()
  let tetoDeCarimbos = false
  let escadasSemLigacao = 0
  // Original → cópia de tudo o que o lote copiou, as paredes e as sub-salas que vêm com a Sala inclusive.
  const copiaDe = new Map<string, SelectionItem>()
  const copiaDaFicha = new Map<string, string>()
  const fichaDaLuz = new Map<string, string>()
  const luzesNoLote = new Set<string>()
  let next = target
  for (const item of selection) {
    if (item.kind === 'region' && coveredRegionIds.has(item.id)) continue
    // Parede de uma Sala que também está selecionada já vem junto com a Sala.
    const wallRegionId = item.kind === 'wall' ? source.walls.find((w) => w.id === item.id)?.regionId ?? '' : ''
    if (item.kind === 'wall' && (selectedRegionIds.has(wallRegionId) || coveredRegionIds.has(wallRegionId))) continue
    const cloned = cloneSelectedEntity(source, item, offset)
    if (!cloned) continue
    // CADEADO E OLHO DA CAMADA DE DESTINO: o que cairia em camada travada ou oculta fica de fora.
    const camada = camadaDoClone(camadas, cloned)
    if (camada !== null && camadas.travada(camada)) {
      travadas.add(camadas.camadaQueManda(camada))
      continue
    }
    if (camada !== null && !camadas.mestreVe(camada)) {
      ocultas.add(camadas.camadaQueManda(camada))
      continue
    }
    if (cloned.kind === 'carimbo') {
      // A cena cheia não ganha a cópia — e o id que não entrou não vai para a seleção.
      if ((next.carimbos?.length ?? 0) >= TETO_DE_CARIMBOS) {
        tetoDeCarimbos = true
        continue
      }
      next = comImagemDoCarimbo(next, source, cloned.entity.tipo)
    }
    const named = recorte ? withSourceRoomName(cloned, source, item.id) : comNomeNumerado(cloned, next)
    next = addClonedEntity(next, withoutMissingParent(withSourceFloorColor(named, source, next), next))
    copiaDe.set(chaveDoItem(item), { kind: cloned.kind, id: cloned.entity.id })
    if (cloned.kind === 'region') {
      sources[cloned.entity.id] = item.id
      const inner = cloneRoomDescendants(source.regions, source.walls, item.id, cloned.entity.id, offset)
      const paredes = cloneLinkedWalls(source.walls, item.id, cloned.entity.id, offset)
      anotarCopiasDaSala(copiaDe, source, item.id, paredes, inner)
      next = {
        ...next,
        regions: [...next.regions, ...inner.regions],
        walls: [...next.walls, ...paredes, ...inner.walls],
      }
    }
    if (cloned.kind === 'token') copiaDaFicha.set(item.id, cloned.entity.id)
    if (cloned.kind === 'light') {
      luzesNoLote.add(item.id)
      const fichaOriginal = source.lights.find((l) => l.id === item.id)?.attachedTokenId
      if (fichaOriginal !== undefined) fichaDaLuz.set(cloned.entity.id, fichaOriginal)
    }
    if (cloned.kind === 'stair' && recorte) {
      // ESCADA QUE LEVA A OUTRO ANDAR: recortar apaga o pino invisível dela e o
      // guardião da mão dupla desliga o par (`removeStair`). A escada que volta
      // à MESMA cena volta com o pino (id novo, na boca dela, o mesmo destino),
      // e o guardião religa o par do outro andar. Em outra cena, ou com a
      // original já de volta pelo Ctrl+Z, ela chega sem ligação — e o mestre ouve.
      const pino = stairPinOf(source, item.id)
      const destino = pino === undefined ? null : travelDestinationOf(pino)
      if (pino !== undefined && destino !== null) {
        const boca = stairMouth(cloned.entity)
        if (boca !== null && source.id === target.id && !target.stairs.some((s) => s.id === item.id)) {
          const novoPino = crypto.randomUUID()
          next = mapFactory.addPin(next, { ...pino, id: novoPino, escadaId: cloned.entity.id, x: boca.x, y: boca.y })
          // Par NESTA MESMA cena: o guardião só religa par de outra cena
          // (`syncTravelLinks`), e o recorte já desligou este. A volta é gravada
          // aqui, no mesmo passo do desfazer. Par de outra cena: `linkBack` não acha o id e não muda nada.
          // Par que já foi religado a outro pino (`displaced`) fica com a ligação nova.
          const religado = linkBack(next, destino.pinId, { sceneId: destino.sceneId, pinId: novoPino })
          if (religado.displaced === null) next = religado.map
        } else {
          escadasSemLigacao += 1
        }
      }
    }
    items.push({ kind: cloned.kind, id: cloned.entity.id })
  }
  next = comTochasDoLote(next, source, offset, copiaDaFicha, fichaDaLuz, luzesNoLote)
  next = comGruposDoLote(next, source, copiaDe)
  // Cópia de sub-sala que caiu fora da mãe vira sala de topo (ou filha de onde caiu).
  return {
    map: reparentRooms(next, movedRoomIds(next, items), source, sources),
    items,
    travadas: [...travadas],
    ocultas: [...ocultas],
    tetoDeCarimbos,
    escadasSemLigacao,
  }
}

/** O número no fim do nome do token ("Marinheiro 3"), que a cópia troca pelo próximo livre. */
const NUMERO_NO_FIM_DO_NOME = /\s+\d+$/

/**
 * A cópia do token ganha número: "Marinheiro" vira "Marinheiro 2", depois
 * "Marinheiro 3" (o primeiro que nenhum token de `next` usa). Antes todas as
 * cópias saíam com o mesmo nome, e na lista não dava para saber qual era qual.
 */
function comNomeNumerado(cloned: CloneableEntity, next: MapData): CloneableEntity {
  if (cloned.kind !== 'token') return cloned
  const base = cloned.entity.name.replace(NUMERO_NO_FIM_DO_NOME, '').trim()
  if (base === '') return cloned
  const usados = new Set(next.tokens.map((token) => token.name.trim()))
  let numero = 2
  while (usados.has(`${base} ${numero}`)) numero += 1
  return { kind: 'token', entity: { ...cloned.entity, name: `${base} ${numero}` } }
}

/** A Sala clonada volta ao nome do original (sem o "(cópia)" de `cloneRegion`). */
function withSourceRoomName(cloned: CloneableEntity, source: MapData, sourceId: string): CloneableEntity {
  if (cloned.kind !== 'region' || cloned.entity.room === undefined) return cloned
  const original = source.regions.find((r) => r.id === sourceId)?.room
  if (original === undefined) return cloned
  return { kind: 'region', entity: { ...cloned.entity, room: { ...cloned.entity.room, name: original.name } } }
}

/**
 * Pedaço de chão sem cor própria pinta com a cor do chão do MAPA
 * (`floorStyle.fillColor`, ver drawFloor). Colado numa cena de chão de outra
 * cor, ele trocaria de cor sozinho — então leva a cor de onde veio. Buraco
 * (`subtract`) não pinta nada e fica como está. No MESMO mapa não fixa nada:
 * `source` é o mapa da hora do Ctrl+C, e a cor do chão trocada depois vale
 * para o pedaço colado como vale para o resto do chão.
 */
function withSourceFloorColor(cloned: CloneableEntity, source: MapData, target: MapData): CloneableEntity {
  if (source.id === target.id) return cloned
  if (cloned.kind !== 'floor' || cloned.entity.op !== 'add' || cloned.entity.fillColor !== undefined) return cloned
  const color = source.floorStyle.fillColor
  if (color === target.floorStyle.fillColor) return cloned
  return { kind: 'floor', entity: { ...cloned.entity, fillColor: color } }
}

/**
 * Sub-sala colada em outro mapa: a mãe ficou no mapa de origem, e o
 * `parentId` apontaria para um id que não existe aqui (`reparentRoom` só
 * troca a mãe quando acha outra; sem mãe nova, o id órfão ficava).
 */
function withoutMissingParent(cloned: CloneableEntity, target: MapData): CloneableEntity {
  if (cloned.kind !== 'region' || cloned.entity.parentId === undefined) return cloned
  const parentId = cloned.entity.parentId
  if (target.regions.some((r) => r.id === parentId)) return cloned
  const { parentId: _orphan, ...entity } = cloned.entity
  return { kind: 'region', entity }
}

/**
 * Recalcula a mãe (e as arestas que saíram de cima da parede da mãe) de cada
 * Sala movida, redimensionada ou duplicada. `before` é o mapa de antes do
 * gesto; `sources` liga cópia → sala original (Ctrl+D, Alt+arrastar). Sub-sala
 * que andou junto com a mãe da mesma lista fica como está; filhas diretas
 * também passam, porque a mãe redimensionada pode ter se afastado delas.
 */
function reparentRooms(map: MapData, regionIds: readonly string[], before?: MapData, sources: Readonly<Record<string, string>> = {}): MapData {
  const ids = new Set(regionIds)
  let next = map
  for (const id of ids) {
    if (ancestorsOf(next.regions, id).some((a) => ids.has(a.id))) continue
    next = mapFactory.reparentRoom(next, id, before, sources[id] ?? id)
  }
  for (const child of next.regions.filter((r) => r.parentId !== undefined && ids.has(r.parentId) && !ids.has(r.id))) {
    next = mapFactory.reparentRoom(next, child.id, before)
  }
  return next
}

/**
 * Fecha um giro de Sala. Primeiro a sala de fora — a girada pode ter saído da
 * mãe, ou tirado uma aresta de cima da parede dela, e essa aresta ganha
 * parede. Depois a ordem dos cantos das salas retangulares que ficaram retas:
 * nesta ordem, porque `reparentRoom` compara as arestas de antes e de depois
 * pelo índice, e a reordenação muda o índice. `before` é o mapa de antes do gesto.
 */
function settleRoomRotation(map: MapData, id: string, before: MapData): MapData {
  const reparented = reparentRooms(map, [id], before)
  return mapFactory.normalizeRectRoomOrder(reparented, subtreeIds(before.regions, id))
}

/**
 * GRADE LEMBRA A ESCOLHA: o mapa que volta pelo Ctrl+Z (ou pelo refazer) fica
 * com os interruptores de grade do mapa de AGORA. A escolha não entra no
 * histórico (`setSnapTarget`), então sem isto desfazer uma parede de antes de
 * ligar a grade a desligaria no arquivo, sem o mestre ter pedido. Mesma escolha
 * (a referência de sempre, ou nenhuma): o MESMO mapa.
 */
function comEncaixeDe(alvo: MapData, agora: MapData): MapData {
  if (alvo.encaixeNaGrade === agora.encaixeNaGrade) return alvo
  if (agora.encaixeNaGrade !== undefined) return { ...alvo, encaixeNaGrade: agora.encaixeNaGrade }
  const { encaixeNaGrade: _deAntes, ...semEncaixe } = alvo
  return semEncaixe
}

/**
 * ENDIREITAR SALA (17/11/2026, `lib/alinhamento.ts` → `planoDeEndireitarSala`):
 * as salas que a seleção alcança, cada uma pelo plano dela. A retangular gira
 * de volta à reta pelo caminho do campo "Rotação" (`rotateRegion` +
 * `settleRoomRotation`: sub-salas, grade, sala de fora e ordem dos cantos). O
 * polígono troca os cantos um a um por `updateRegionPoint`, que leva junto as
 * paredes presas a cada lado, a porta inclusive. Sala travada fica e é contada.
 * Nada a mudar devolve o MESMO `map`.
 */
function endireitarSalas(map: MapData, selection: SelectionSet): { map: MapData; alteradas: number; travadas: number } {
  let atual = map
  let alteradas = 0
  let travadas = 0
  for (const { id } of regioesDaSelecao(map, selection)) {
    const regiao = atual.regions.find((r) => r.id === id)
    if (regiao === undefined) continue
    const plano = planoDeEndireitarSala(regiao, atual.grid)
    if (plano === null) continue
    if (!canInteract(regiao)) {
      travadas += 1
      continue
    }
    const antes = atual
    if (plano.tipo === 'giro') {
      const girado = mapFactory.rotateRegion(antes, id, plano.graus)
      atual = girado === antes ? antes : settleRoomRotation(girado, id, antes)
    } else {
      plano.pontos.forEach((ponto, i) => {
        const de = regiao.points[i]
        if (de.x !== ponto.x || de.y !== ponto.y) atual = mapFactory.updateRegionPoint(atual, id, i, ponto.x, ponto.y)
      })
    }
    if (atual !== antes) alteradas += 1
  }
  return { map: atual, alteradas, travadas }
}

/** Espessura mínima de desenho — mesmo `min` do slider de DrawingStyleControls. */
const MIN_DRAWING_WIDTH = 1

function isValidDrawingWidth(width: number): boolean {
  return Number.isFinite(width) && width >= MIN_DRAWING_WIDTH
}

type MapTransform = (map: MapData) => MapData

/**
 * Mudanças do jogador em ordem de chegada (`applyPlayerChange`), numeradas —
 * `commitDragHistory` reaplica em `before` as que chegaram depois do começo do
 * gesto. O cap só limita memória: um gesto do mestre não dura 200 movimentos.
 */
const PLAYER_LOG_CAP = 200
let playerSeq = 0
let playerLog: { seq: number; transform: MapTransform }[] = []
/** Quantas mudanças do jogador já estavam no mapa da última vez que ele virou o `map` atual. */
const playerSeqOfMap = new WeakMap<MapData, number>()
/**
 * Mapa que nasceu só de mudanças do jogador → o último mapa do MESTRE de onde
 * ele veio. Guarda a base, não o pai imediato: uma cadeia pai→pai prenderia na
 * memória todo movimento de jogador de uma sessão em que o mestre fica parado.
 */
const masterBaseOfMap = new WeakMap<MapData, MapData>()

/** `before` com as mudanças do jogador que chegaram depois dele. */
function withLaterPlayerChanges(before: MapData): MapData {
  const since = playerSeqOfMap.get(before) ?? playerSeq
  return playerLog.reduce((map, entry) => (entry.seq > since ? entry.transform(map) : map), before)
}

/** `map` saiu de `before` só por mudanças do jogador (ou é o próprio `before`)? */
function changedOnlyByPlayer(map: MapData, before: MapData): boolean {
  if (map === before) return true
  const base = masterBaseOfMap.get(map)
  return base !== undefined && base === (masterBaseOfMap.get(before) ?? before)
}

/**
 * Edição contínua no mesmo campo de texto (rótulo, nome de sala, nome de
 * ficha) vira UM passo de desfazer: a chave diz qual campo, e `map` é o mapa
 * que a última letra produziu. Qualquer outra mudança do mestre no meio troca
 * o `map` atual e encerra a edição; trocar a seleção, desfazer e refazer também.
 */
interface TypingEdit {
  key: string
  map: MapData
}

/** A região sem a chave "É água": o mesmo formato de antes da chave existir. */
function semCampoAgua(regiao: Region): Region {
  const { agua: _agua, ...resto } = regiao
  return resto
}

export const useMapStore = create<MapStoreState>()(subscribeWithSelector((setDaStore, get, api) => {
  /**
   * PAREDES AO REDOR — o ponto central: TODO `set` que troca o mapa passa por
   * aqui, e as paredes presas aos desenhos são acertadas a partir deles
   * (`sincronizarParedesDosDesenhos`, comparando o mapa de agora com o novo)
   * ANTES de o mapa virar estado. Assim nenhum assinante (render, envio ao
   * jogador, histórico) vê um desenho movido com as paredes no lugar antigo, e
   * nenhum caminho que muda desenho precisa lembrar das paredes: mover ao vivo,
   * alças, cantos, borracha, apagar, colar, desfazer e trocar de cena saem
   * certos pelo mesmo lugar. Também vira o `setState` público
   * (`api.setState`), que a aventura usa para trocar de cena.
   *
   * Sem o `replace` do zustand: a store só mescla, e o estado tem forma fixa.
   */
  const set = (parcial: Partial<MapStoreState> | ((state: MapStoreState) => Partial<MapStoreState>)): void => {
    setDaStore((state) => {
      const pedido = typeof parcial === 'function' ? parcial(state) : parcial
      if (pedido.map === undefined || pedido.map === state.map) return pedido
      const sincronizado = sincronizarParedesDosDesenhos(state.map, pedido.map)
      // GRUPOS SALVOS: o espelho `itemGroups` acompanha `MapData.grupos` (`comGruposEspelhados`).
      const comParedes = comGruposEspelhados(state, sincronizado === pedido.map ? pedido : { ...pedido, map: sincronizado }, sincronizado)
      // GRADE LEMBRA A ESCOLHA: OUTRO mapa virou o atual (abrir, trocar de cena)
      // e ele guarda a escolha do mestre — os interruptores voltam a ela. Mapa
      // sem o campo (todo mapa antigo) deixa os interruptores como estão.
      const encaixe = sincronizado.encaixeNaGrade
      if (encaixe === undefined || pedido.snapTargets !== undefined || sincronizado.id === state.map.id) return comParedes
      return { ...comParedes, snapTargets: { ...encaixe } }
    })
  }
  api.setState = set

  /**
   * Toda action que muda conteúdo do mapa (não estado de UI/ferramenta como
   * activeTool/camera/selection/snapTargets) passa por aqui: empurra o `map`
   * atual pro topo de `past` antes de aplicar `updater`, e zera `future` —
   * qualquer redo pendente é descartado assim que uma ação nova acontece.
   * Os mapas nunca são mutados in-place (sempre spread novo), então guardar a
   * referência antiga em `past` já basta como snapshot, sem precisar de
   * `structuredClone`. `pushPast` (acima) poda a entrada mais antiga quando
   * `past` estoura `HISTORY_CAP`.
   *
   * `typingKey` (só campos de texto): letra seguinte no mesmo campo, sem outra
   * mudança do mestre no meio, atualiza o mapa sem empurrar passo novo — ver
   * `TypingEdit`.
   *
   * `pisoDoQueNasce`: o piso de quem nasce no passo, quando não é o da tela —
   * o passo que só parte uma coisa que já existe, num piso que pode não ser o
   * em edição (ver `abrirSalaParaCorredores`). Ausente = o piso em edição.
   */
  let typingEdit: TypingEdit | null = null
  const withHistory = (updater: (map: MapData) => MapData, typingKey?: string, pisoDoQueNasce?: number) => {
    const prevMap = get().map
    // PISOS NA MESMA CENA: o que o passo criou nasce no piso em edição (ou no `pisoDoQueNasce`).
    // As paredes presas já saem certas AQUI (o `set` refaria igual): o mapa
    // guardado na edição contínua é o mesmo que vira estado.
    // SALA POR CIMA DA TEXTURA (`salasPorCimaDasTexturas`): a sala nova num piso com textura ganha o passo dela, no mesmo desfazer.
    const nextMap = sincronizarParedesDosDesenhos(prevMap, salasPorCimaDasTexturas(prevMap, nascemNoPiso(prevMap, updater(prevMap), pisoDoQueNasce ?? get().pisoAtivo)))
    const continuesTyping = typingKey !== undefined && typingEdit !== null && typingEdit.key === typingKey && typingEdit.map === prevMap
    typingEdit = typingKey === undefined ? null : { key: typingKey, map: nextMap }
    if (continuesTyping) {
      set({ map: nextMap, future: [] })
      return
    }
    set((state) => ({
      map: nextMap,
      past: pushPast(state.past, prevMap),
      future: [],
    }))
  }

  /** O passo só entra no desfazer quando o mapa mudou de verdade (Ambiente da cena, Luz L4c). */
  const passoSeMudou = (updater: (map: MapData) => MapData, typingKey?: string) => {
    if (updater(get().map) === get().map) return
    withHistory(updater, typingKey)
  }

  /** Resultado de "Abrir vão aqui"/"Desabar parede" (`lib/abrirVao`). Parede
   *  travada no trecho recusa o gesto: nada muda, nada entra no histórico (um
   *  Ctrl+Z vazio desfaria "nada"), e o mestre ouve o porquê. */
  const aplicarCorteNaParede = (corte: CorteNaParede) => {
    if (corte.travadaNoCaminho) {
      useToastStore.getState().push('info', PAREDE_TRAVADA_SEGURA_O_VAO_TEXT)
      return
    }
    withHistory(() => corte.map)
    if (corte.salaSecretaPoupada) useToastStore.getState().push('info', SALA_SECRETA_SEGURA_O_VAO_TEXT)
  }

  /**
   * CADEADO DA CAMADA (fase 3, fatia 5): o gesto que cria, mexe ou apaga item
   * de camada travada para aqui — nada muda, nada entra no Ctrl+Z — e o
   * mestre ouve qual camada segurou, com "Destravar" (um aviso por camada).
   * A pergunta vai ao ponto único (`lib/camadas/trava.ts`).
   */
  const barradoPelaCamada = (travadas: readonly CamadaId[]): boolean => {
    for (const camada of travadas) avisarCamadaTravada(camada)
    return travadas.length > 0
  }
  /** O que o Ctrl+D ou o Ctrl+V deixaram de fora (`FicouDeFora`): um aviso por motivo, com o botão que resolve quando há. */
  const avisarOQueFicouDeFora = (lote: FicouDeFora): void => {
    for (const camada of lote.travadas) avisarCamadaTravada(camada)
    for (const camada of lote.ocultas) avisarCamadaOculta(camada)
    if (lote.tetoDeCarimbos) useToastStore.getState().push('info', COPIA_NO_TETO_DE_CARIMBOS_TEXT)
    if (lote.escadasSemLigacao > 0) useToastStore.getState().push('info', ESCADA_COLADA_SEM_LIGACAO_TEXT)
  }
  /**
   * GRUPOS SALVOS: o grupo mora no mapa (`MapData.grupos`), então agrupar e
   * desagrupar são um passo do desfazer e vão para o arquivo. O espelho
   * `itemGroups` é acertado aqui também, para o caso em que o mapa não muda
   * (desagrupar um grupo que só existia no espelho).
   */
  const gravarGrupos = (mapId: string, grupos: ItemGroups): void => {
    if (comGrupos(get().map, grupos) !== get().map) withHistory((map) => comGrupos(map, grupos))
    set((state) => ({ itemGroups: { ...state.itemGroups, [mapId]: grupos } }))
  }
  /** Pinceladas de textura, penhascos e relevo moram presos em Terreno, sem camada por item. */
  const terrenoBarrado = (): boolean => {
    const travada = camadaTravada(get().map, 'terreno')
    return barradoPelaCamada(travada === null ? [] : [travada])
  }
  /** Fase 4: a água (e a lava) mora em Chão, sem camada por item: o cadeado de Chão a segura. */
  const aguaBarrada = (): boolean => {
    const travada = camadaTravada(get().map, CAMADA_DA_AGUA)
    return barradoPelaCamada(travada === null ? [] : [travada])
  }

  /** Gesto do pincel/balde numa camada: recusa vira aviso; o que não mudou o
   *  mapa não gasta Ctrl+Z (arrastar a borracha por onde não havia chão). */
  const aplicarNaCamada = (resultado: ResultadoNaCamada) => {
    if (resultado.recusa) {
      const camada = resultado.camadaQueRecusa
      // Recusa da camada do MAPA (Chão travada ou escondida): o aviso das Camadas, com o botão que resolve.
      if (camada !== undefined) {
        if (resultado.recusa === 'travada') avisarCamadaTravada(camada)
        else avisarCamadaOculta(camada)
        return
      }
      useToastStore.getState().push('info', avisoDaRecusa(resultado.recusa, resultado.nome ?? 'A camada'))
      return
    }
    const atual = get().map
    if (resultado.map !== atual) withHistory(() => resultado.map)
    if (resultado.ativaId !== get().camadaDoPincelId) set({ camadaDoPincelId: resultado.ativaId })
  }

  return {
    map: initialMap,
    past: [],
    future: [],
    camera: { x: 0, y: 0, scale: 1 },
    ...SEM_ESCOLHA,
    pinKind: 'exclamacao',
    pinIcon: null,
    activeTool: 'select',
    snapTargets: { token: false, wall: false, prop: false },
    drawColor: '#ffffff',
    drawWidth: 4,
    drawFilled: false,
    drawFillAlpha: 0.5,
    drawFontSize: 16,
    drawFontFamily: DEFAULT_TEXT_FONT_FAMILY,
    // Terra batida: o primeiro caminho já nasce parecendo trilha, e não um
    // risco branco por cima da planta (que é o default do Desenho).
    pathColor: '#8a6a45',
    pathWidthCells: DEFAULT_PATH_WIDTH_CELLS,
    polygonSides: 6,
    wallKind: undefined,
    wallThickness: undefined,
    wallLineStyle: undefined,
    wallFeitio: 'pedra',
    wallAcabamento: 'linhas',
    wallMaterial: MATERIAL_PADRAO,
    doorKind: 'normal',
    doorMode: 'porta',
    roomFreeKind: 'sala',
    roomFreeRounded: false,
    revealBrushMode: 'revelar',
    // Um quadrado de largura: o corredor recém-andado, que é o pedido.
    revealBrushWidth: 1,
    penhascoModo: 'riscar',
    penhascoLargura: 'media',
    penhascoAltura: 'medio',
    barrancoModo: 'risco',
    barrancoAltura: 'medio',
    barrancoArea: 'subir',
    barrancoPincel: 'medio',
    barrancoEscolhido: null,
    texturaEscolhida: TEXTURA_ESCOLHIDA_PADRAO,
    texturaModo: 'pincel',
    texturaTamanho: TAMANHO_DO_PINCEL_PADRAO,
    texturaForca: FORCA_PADRAO,
    carimboEscolhido: CARIMBO_ESCOLHIDO_PADRAO,
    carimboModo: 'carimbo',
    carimboTamanho: TAMANHO_DO_CARIMBO_PADRAO,
    carimboLargura: LARGURA_DO_SPRAY_PADRAO,
    carimboDensidade: DENSIDADE_PADRAO,
    carimboEspaco: espacoDoTracoDe(CARIMBO_ESCOLHIDO_PADRAO),
    carimboBarra: false,
    drawCap: 'round',
    drawDash: 'solid',
    drawTexture: 'pen',
    brushMode: 'traco',
    lastDrawingTool: 'brush',
    stairSizePreset: 'medium',
    eraseMode: 'objeto',
    floorShapeKind: 'rect',
    floorOp: 'add',
    floorPolygonSides: 6,
    floorBrushSize: 1,
    floorCamada: 'chao',
    camadaDoPincelId: null,
    mobiliaTipo: 'mesa',
    construcaoTipo: 'torreDePedra',
    regionFillColor: '#3a7ad0',
    // Marrom, igual ao chão do mapa novo (minimapa do RE4): Sala nova não nasce azul.
    roomFillColor: '#a8776a',
    pendingParentRoomId: null,
    setPendingParentRoom: (regionId) => set({ pendingParentRoomId: regionId }),
    regionFillPattern: 'solid',
    regionFillEnabled: true,
    regionStrokeWidth: 2,
    regionStrokeJoin: 'miter',
    setCamera: (camera) => set({ camera }),
    // Selecionar algo no mapa fecha a zona oculta do painel; limpar a seleção não.
    // O pino ou a zona sozinhos abrem no painel deles (`selecaoNoPainel`).
    setSelection: (selection) => {
      // Outro alvo selecionado: a próxima letra já é outra edição, outro passo.
      typingEdit = null
      set(selecaoNoPainel(selection))
    },
    alternarNaSelecao: (item) => {
      typingEdit = null
      const depois = toggleSelectionItem(conjuntoDoShift(get()), item)
      // Saiu o último (o pino ou a zona abertos inclusive): nada fica aberto.
      set(isSelectionEmpty(depois) ? SEM_ESCOLHA : selecaoNoPainel(depois))
    },
    somarNaSelecao: (itens) => {
      typingEdit = null
      set(selecaoNoPainel(selectionFromItems([...conjuntoDoShift(get()), ...itens])))
    },
    itemGroups: {},
    groupSelected: () => {
      // O grupo mora no mapa e ocupa um passo do desfazer: no meio do arrasto, o passo cairia por baixo dele.
      if (barradoPeloGesto()) return false
      const { map, selection, itemGroups } = get()
      const antes = itemGroups[map.id] ?? NO_GROUPS
      const depois = groupItems(antes, selection, `grupo_${crypto.randomUUID()}`)
      // Os avisos não dizem "N itens": o painel já conta, e repetir a contagem
      // num aviso que fica 4 s na tela a faria sobreviver à seleção que descreve.
      if (depois === antes) {
        useToastStore.getState().push('info', GROUP_NEEDS_TWO_TEXT)
        return false
      }
      gravarGrupos(map.id, depois)
      useToastStore.getState().push('info', GROUP_CREATED_TEXT)
      return true
    },
    ungroupSelected: () => {
      if (barradoPeloGesto()) return false
      const { map, selection, itemGroups } = get()
      const antes = itemGroups[map.id] ?? NO_GROUPS
      const depois = ungroupItems(antes, selection)
      if (depois === antes) {
        useToastStore.getState().push('info', UNGROUP_NOTHING_TEXT)
        return false
      }
      gravarGrupos(map.id, depois)
      useToastStore.getState().push('info', GROUP_UNDONE_TEXT)
      return true
    },
    removeSelected: () => {
      const { selection } = get()
      if (isSelectionEmpty(selection) || barradoPeloGesto()) return
      // A PORTA SOZINHA sai e a parede fica inteira, um pedaço só (`tirarPorta`),
      // num passo de Ctrl+Z — apagar o pedaço deixava um buraco.
      const porta = mapFactory.portaSozinhaNaSelecao(get().map, selection)
      if (porta !== null) {
        withHistory((map) => mapFactory.tirarPorta(map, porta.id))
        set({ selection: EMPTY_SELECTION })
        // Daqui, e não de quem chama: Delete, Backspace e o botão "Tirar porta" passam todos por aqui.
        useToastStore.getState().push('info', PORTA_TIRADA_TEXT)
        return
      }
      // Um `withHistory` só para o conjunto inteiro (1 entrada de undo pro
      // Delete todo, não N) — despacho por `item.kind` reusa mapFactory
      // direto (mesmas funções que os removers de 1 item já chamam por
      // baixo), sem passar pelas actions com histórico próprio.
      withHistory((map) => {
        let next = map
        // Carimbos aos milhares: juntos, um filtro só no fim (não um por item).
        // Fase 4: águas e riscos do Barranco também, no mesmo passo.
        const carimbos = new Set<string>()
        const aguas = new Set<string>()
        const riscos = new Set<string>()
        const abismos = new Set<string>()
        for (const item of selection) {
          switch (item.kind) {
            case 'token': next = mapFactory.removeToken(next, item.id); break
            case 'wall': next = mapFactory.removeWall(next, item.id); break
            case 'light': next = mapFactory.removeLight(next, item.id); break
            case 'region': next = mapFactory.removeRegion(next, item.id); break
            case 'stair': next = mapFactory.removeStair(next, item.id); break
            case 'prop': next = mapFactory.removeProp(next, item.id); break
            case 'drawing': next = mapFactory.removeDrawing(next, item.id); break
            case 'floor': next = mapFactory.removeFloorPiece(next, item.id); break
            case 'carimbo': carimbos.add(item.id); break
            case 'pin': next = mapFactory.removePin(next, item.id); break
            case 'zone': next = mapFactory.removeConcealZone(next, item.id); break
            case 'agua': aguas.add(item.id); break
            case 'barranco': riscos.add(item.id); break
            case 'abismo': abismos.add(item.id); break
            default: {
              // Exaustivo pelo compilador: tipo novo em `SelectionKind` sem regra de apagar não compila.
              const semRegra: never = item.kind
              throw new Error(`removeSelected: tipo sem regra de apagar: ${String(semRegra)}`)
            }
          }
        }
        return semItensDoTerreno(semCarimbos(next, carimbos), aguas, riscos, abismos)
      })
      // O pino e a zona abertos no painel que saíram com o conjunto fecham.
      const { selectedPinId, selectedConcealZoneId } = get()
      const saiuOPino = selectedPinId !== null && selection.some((item) => item.kind === 'pin' && item.id === selectedPinId)
      const saiuAZona = selectedConcealZoneId !== null && selection.some((item) => item.kind === 'zone' && item.id === selectedConcealZoneId)
      set({ selection: EMPTY_SELECTION, ...(saiuOPino ? { selectedPinId: null } : {}), ...(saiuAZona ? { selectedConcealZoneId: null } : {}) })
    },
    duplicateSelected: () => {
      const { map, selection } = get()
      if (isSelectionEmpty(selection) || barradoPeloGesto()) return
      // Com Sala na seleção, a cópia nasce ao lado (largura do conjunto + 1
      // célula), sem cobrir o original nem sobrepor os nomes.
      const hasRoom = selection.some((item) => item.kind === 'region' && map.regions.find((r) => r.id === item.id)?.room !== undefined)
      const bounds = hasRoom ? areaSelectionBounds(map, selectionToAreaSelection(selection)) : null
      const offset = bounds ? { dx: bounds.maxX - bounds.minX + map.grid, dy: 0 } : { dx: map.grid, dy: map.grid }
      const lote = cloneSelectionInto(map, map, selection, offset, false)
      avisarOQueFicouDeFora(lote)
      // Nenhum item entrou (não existia mais no mapa, ou a camada e o teto
      // seguraram tudo): sem passo vazio no desfazer, e a seleção antiga fica.
      if (lote.items.length === 0) return
      withHistory(() => lote.map)
      set(selecaoNoPainel(lote.items))
    },
    clipboard: null,
    copySelected: () => {
      const { map, selection } = get()
      const bounds = selectionBounds(map, selection)
      if (bounds === null) return false
      const center = { x: (bounds.minX + bounds.maxX) / 2, y: (bounds.minY + bounds.maxY) / 2 }
      set({ clipboard: { source: map, items: selection, center, cut: false } })
      return true
    },
    cutSelected: () => {
      if (barradoPeloGesto() || !get().copySelected()) return false
      const { clipboard } = get()
      if (clipboard !== null) set({ clipboard: { ...clipboard, cut: true } })
      get().removeSelected()
      return true
    },
    pasteClipboardAt: (point) => {
      const { clipboard, map } = get()
      if (clipboard === null || barradoPeloGesto()) return false
      const offset = {
        dx: snapOffsetToGrid(point.x - clipboard.center.x, map.grid),
        dy: snapOffsetToGrid(point.y - clipboard.center.y, map.grid),
      }
      const result = cloneSelectionInto(map, clipboard.source, clipboard.items, offset, clipboard.cut)
      // Camada travada ou oculta, cena cheia de carimbos, escada que perdeu a ligação: o mestre ouve.
      avisarOQueFicouDeFora(result)
      if (result.items.length === 0) return false
      withHistory(() => result.map)
      // Depois da primeira colagem, o que foi recortado já voltou: as próximas são cópias.
      // Um pino ou uma zona colados sozinhos abrem no painel deles (`selecaoNoPainel`).
      set({ ...selecaoNoPainel(result.items), ...(clipboard.cut ? { clipboard: { ...clipboard, cut: false } } : {}) })
      return true
    },
    insertClonedEntityLive: (cloned, sourceRegionId) => set((state) => {
      const withEntity = addClonedEntity(state.map, cloned)
      const zero = { dx: 0, dy: 0 }
      const inner = cloned.kind === 'region' && sourceRegionId !== undefined
        ? cloneRoomDescendants(state.map.regions, state.map.walls, sourceRegionId, cloned.entity.id, zero)
        : null
      const map = cloned.kind === 'region' && sourceRegionId !== undefined && inner
        ? {
            ...withEntity,
            regions: [...withEntity.regions, ...inner.regions],
            walls: [...withEntity.walls, ...cloneLinkedWalls(state.map.walls, sourceRegionId, cloned.entity.id, zero), ...inner.walls],
          }
        : withEntity
      return { map, selection: selectionOfItem({ kind: cloned.kind, id: cloned.entity.id }) }
    }),
    setActiveTool: (tool) => set((state) => {
      // Forma de desenho vira a "última forma" do botão Desenho, também quando
      // é reescolhida (a setinha escolhe a mesma forma que já está ativa).
      const lastDrawing = TOOL_CLUSTERS.drawing.tools.includes(tool) ? { lastDrawingTool: tool } : {}
      // Reescolher a mesma ferramenta (setinha de variantes) não é troca: a
      // sala recém-criada continua selecionada com o Nome no painel.
      if (tool === state.activeTool) return lastDrawing
      // "Criar sala dentro" só vale enquanto a ferramenta cria Sala.
      const pending = ROOM_TOOLS.has(tool) ? {} : { pendingParentRoomId: null }
      // Auditoria 14/09: com a Luz ativa o painel ainda mostrava a Escada
      // selecionada antes, e o Preenchimento aparecia com a Linha por causa de
      // um retângulo que ficou selecionado. Ferramenta que cria limpa a
      // seleção; Selecionar mantém.
      if (tool === 'select' || isSelectionEmpty(state.selection)) return { activeTool: tool, ...lastDrawing, ...pending }
      return { activeTool: tool, selection: EMPTY_SELECTION, ...lastDrawing, ...pending }
    }),
    // GRADE LEMBRA A ESCOLHA (17/11/2026): o interruptor do painel grava a
    // escolha também no mapa (`MapData.encaixeNaGrade`), que vai ao arquivo e
    // volta ao abrir. Sem histórico: é preferência de edição, e um Ctrl+Z que
    // "só desliga a grade" pareceria não fazer nada. O `setSnapEnabled` abaixo
    // é o atalho dos testes e continua só na sessão.
    setSnapTarget: (kind, on) => set((state) => {
      const snapTargets = { ...state.snapTargets, [kind]: on }
      return { snapTargets, map: { ...state.map, encaixeNaGrade: snapTargets } }
    }),
    setSnapEnabled: (enabled) => set({ snapTargets: { token: enabled, wall: enabled, prop: enabled } }),
    setDrawColor: (color) => set({ drawColor: color }),
    setDrawWidth: (width) => set({ drawWidth: width }),
    setDrawFilled: (filled) => set({ drawFilled: filled }),
    setDrawFillAlpha: (fillAlpha) => set({ drawFillAlpha: fillAlpha }),
    setDrawFontSize: (size) => set({ drawFontSize: size }),
    setDrawFontFamily: (fontFamily) => set({ drawFontFamily: fontFamily }),
    setPathColor: (color) => set({ pathColor: color }),
    setPathWidthCells: (widthCells) => set({ pathWidthCells: clampPathWidthCells(widthCells) }),
    setPolygonSides: (sides) => set({ polygonSides: sides }),
    setWallKind: (kind) => set({ wallKind: kind }),
    setWallThickness: (thickness) => set({ wallThickness: thickness }),
    setWallLineStyle: (lineStyle) => set({ wallLineStyle: lineStyle }),
    setWallFeitio: (feitio) => set({ wallFeitio: feitio }),
    setWallAcabamento: (acabamento) => set({ wallAcabamento: acabamento }),
    setWallMaterial: (material) => set({ wallMaterial: material }),
    setDoorKind: (kind) => set({ doorKind: kind }),
    setDoorMode: (mode) => set({ doorMode: mode }),
    setRoomFreeKind: (kind) => set({ roomFreeKind: kind }),
    setRoomFreeRounded: (rounded) => set({ roomFreeRounded: rounded }),
    setRevealBrushMode: (mode) => set({ revealBrushMode: mode }),
    setRevealBrushWidth: (width) => set({ revealBrushWidth: width }),
    setPenhascoModo: (modo) => set({ penhascoModo: modo }),
    setPenhascoLargura: (largura) => set({ penhascoLargura: largura }),
    setPenhascoAltura: (altura) => set({ penhascoAltura: altura }),
    setBarrancoModo: (modo) => set({ barrancoModo: modo }),
    setBarrancoAltura: (altura) => set({ barrancoAltura: altura }),
    setBarrancoArea: (area) => set({ barrancoArea: area }),
    setBarrancoPincel: (pincel) => set({ barrancoPincel: pincel }),
    setBarrancoEscolhido: (id) => set({ barrancoEscolhido: id }),
    setTexturaEscolhida: (id) => set({ texturaEscolhida: id }),
    setTexturaModo: (modo) => set({ texturaModo: modo }),
    setTexturaTamanho: (tamanho) => {
      if (Number.isFinite(tamanho)) set({ texturaTamanho: limitar(Math.round(tamanho), TAMANHO_DO_PINCEL_MIN, TAMANHO_DO_PINCEL_MAX) })
    },
    setTexturaForca: (forca) => {
      if (Number.isFinite(forca)) set({ texturaForca: limitar(Math.round(forca * 100) / 100, FORCA_MIN, FORCA_MAX) })
    },
    setCarimboEscolhido: (id) => set(escolhaDoCarimbo(get(), id)),
    setCarimboModo: (modo) => set({ carimboModo: modo }),
    setCarimboEspaco: (espaco) => {
      if (Number.isFinite(espaco)) set({ carimboEspaco: espacoDoTraco(espaco) })
    },
    setCarimboTamanho: (tamanho) => {
      if (Number.isFinite(tamanho)) set({ carimboTamanho: limitarCarimbo(Math.round(tamanho), TAMANHO_DO_CARIMBO_MIN, TAMANHO_DO_CARIMBO_MAX) })
    },
    setCarimboLargura: (largura) => {
      if (Number.isFinite(largura)) set({ carimboLargura: limitarCarimbo(Math.round(largura), LARGURA_DO_SPRAY_MIN, LARGURA_DO_SPRAY_MAX) })
    },
    setCarimboDensidade: (densidade) => {
      if (Number.isFinite(densidade)) set({ carimboDensidade: limitarCarimbo(Math.round(densidade * 100) / 100, DENSIDADE_MIN, DENSIDADE_MAX) })
    },
    setCarimboBarra: (barra) => set({ carimboBarra: barra }),
    setDrawCap: (cap) => set({ drawCap: cap }),
    setDrawDash: (dash) => set({ drawDash: dash }),
    setDrawTexture: (texture) => set({ drawTexture: texture }),
    setBrushMode: (mode) => set({ brushMode: mode }),
    setDrawingTexture: (id, texture) => withHistory((map) => ({
      ...map,
      drawings: map.drawings.map((d) => (d.id === id && d.kind === 'freehand' ? { ...d, texture } : d)),
    })),
    setStairSizePreset: (preset) => set({ stairSizePreset: preset }),
    setStairStepWidthForStair: (id, stepWidth) => withHistory((map) => mapFactory.setStairStepWidth(map, id, stepWidth)),
    setStairLength: (id, length) => {
      // Igual ao de agora (ou limitado ao mesmo valor): nenhum passo de desfazer vazio.
      if (mapFactory.setStairLength(get().map, id, length) === get().map) return
      withHistory((map) => mapFactory.setStairLength(map, id, length))
    },
    rotateStair: (id, degrees) => {
      // Giro de 0° (ou escada sem lance): nenhum passo de desfazer vazio.
      if (mapFactory.rotateStair(get().map, id, degrees) === get().map) return
      withHistory((map) => mapFactory.rotateStair(map, id, degrees))
    },
    setStairCurveLive: (id, curva) => set((state) => ({ map: mapFactory.setStairCurve(state.map, id, curva) })),
    setStairGeometryLive: (id, geometry) => set((state) => ({ map: mapFactory.setStairGeometry(state.map, id, geometry) })),
    setCurvaDaCercaLive: (id, volta) => set((state) => ({ map: mapFactory.setCurvaDaCerca(state.map, id, volta) })),
    setEraseMode: (mode) => set({ eraseMode: mode }),
    setFloorShapeKind: (kind) => set({ floorShapeKind: kind }),
    setFloorOp: (op) => set({ floorOp: op }),
    setFloorPolygonSides: (sides) => set({ floorPolygonSides: clampFloorPolygonSides(sides) }),
    setFloorBrushSize: (tamanho) => set({ floorBrushSize: clampTamanhoDePincel(tamanho) }),
    setFloorCamada: (camada) => set({ floorCamada: camada }),
    setCamadaDoPincel: (id) => set({ camadaDoPincelId: id }),
    setMobiliaTipo: (tipo) => set({ mobiliaTipo: tipo }),
    setConstrucaoTipo: (tipo) => set({ construcaoTipo: tipo }),
    erasePartOfDrawing: (drawingId, center, radius) => {
      const { map } = get()
      const drawing = map.drawings.find((d) => d.id === drawingId)
      if (!drawing) return
      const replacements = eraseFromDrawing(drawing, center, radius)
      // Círculo não tocou o traço — eraseFromDrawing devolve a MESMA
      // referência nesse caso (ver eraseGeometry.ts) — não gera entrada de
      // histórico à toa.
      if (replacements.length === 1 && replacements[0] === drawing) return
      withHistory((m) => mapFactory.replaceDrawingWithMany(m, drawingId, replacements))
    },
    // Trecho desenhado sobre o lado de uma Sala do piso em edição vira parede
    // dela (parede parcial); a Sala de outro piso, ali embaixo, não conta.
    // A parede nasce com o Desenho escolhido na ferramenta (`comFeitioDaFerramenta`).
    addWall: (wall) =>
      withHistory((map) => mapFactory.addWall(map, linkDrawnWallToRoom(mapaDoPiso(map, get().pisoAtivo).regions, comMaterialDaFerramenta(get(), comFeitioDaFerramenta(map, get().wallFeitio, wall))))),
    addWalls: (walls) => {
      // Traçado vazio não gasta entrada de undo que não desfaz nada.
      if (walls.length === 0) return
      withHistory((map) => {
        // Mesma regra do `addWall`, trecho a trecho: o que cair sobre o lado
        // de uma Sala do piso em edição vira parede dela.
        const regions = mapaDoPiso(map, get().pisoAtivo).regions
        const feitio = get().wallFeitio
        return walls.reduce((next, wall) => mapFactory.addWall(next, linkDrawnWallToRoom(regions, comFeitioDaFerramenta(map, feitio, wall))), map)
      })
    },
    removeWall: (id) => withHistory((map) => mapFactory.removeWall(map, id)),
    addLight: (light) => withHistory((map) => mapFactory.addLight(map, light)),
    removeLight: (id) => withHistory((map) => mapFactory.removeLight(map, id)),
    updateLight: (id, patch) => withHistory((map) => ({
      ...map,
      lights: map.lights.map((l) => (l.id === id ? { ...l, ...patch } : l)),
    })),
    setLightAttachment: (id, tokenId) => withHistory((map) => mapFactory.setLightAttachment(map, id, tokenId)),
    setLightAcesaEm: (id, periodos) =>
      withHistory((map) => {
        let mudou = false
        const lights = map.lights.map((l) => {
          if (l.id !== id) return l
          const nova = comAcesaEm(l, periodos)
          mudou = nova !== l
          return nova
        })
        return mudou ? { ...map, lights } : map
      }),
    updateLightRadiusLive: (id, radius) => set((state) => ({
      map: {
        ...state.map,
        lights: state.map.lights.map((l) => (l.id === id ? { ...l, radius } : l)),
      },
    })),
    addFloorPiece: (piece) => withHistory((map) => mapFactory.addFloorPiece(map, piece)),
    darMaterialAosCaminhos: (ids) => {
      const troca = caminhosComMaterial(get().map, ids)
      if (troca === null) return 0
      const primeiro = get().map.drawings.find((d) => ids.includes(d.id))
      // A peça nasce no piso do caminho, não no da tela.
      withHistory(() => troca.map, undefined, primeiro?.piso ?? 0)
      return troca.quantos
    },
    addFloorPieces: (pieces) => {
      // Lista vazia não gasta entrada de undo que não desfaz nada.
      if (pieces.length === 0) return
      withHistory((map) => mapFactory.addFloorPieces(map, pieces))
    },
    // A cor da peça emenda os quadros do seletor num passo só (`chaveDeArrastoDeCor`).
    updateFloorPiece: (id, patch) =>
      withHistory((map) => mapFactory.updateFloorPiece(map, id, patch), chaveDeArrastoDeCor(`floor-piece:${id}`, patch, ['fillColor'])),
    updateFloorPieceLive: (id, patch) => set((state) => ({ map: mapFactory.updateFloorPiece(state.map, id, patch) })),
    removeFloorPiece: (id) => withHistory((map) => mapFactory.removeFloorPiece(map, id)),
    reorderFloorPiece: (id, delta) => withHistory((map) => mapFactory.reorderFloorPiece(map, id, delta)),
    moveFloorPiece: (id, dx, dy) => withHistory((map) => mapFactory.moveFloorPiece(map, id, dx, dy)),
    moveFloorPieceLive: (id, dx, dy) => set((state) => ({ map: mapFactory.moveFloorPiece(state.map, id, dx, dy) })),
    // PISOS NA MESMA CENA: pincel, borracha e balde agem só no piso em edição.
    eraseFloorBlocks: (blocos, cell) => {
      const { map, pisoAtivo, camadaDoPincelId } = get()
      aplicarNaCamada(apagarNaCamada(map, pisoAtivo, camadaDoPincelId, blocos, cell, () => crypto.randomUUID()))
    },
    paintFloorBlocks: (blocos, cell) => {
      const { map, pisoAtivo, camadaDoPincelId, floorCamada } = get()
      aplicarNaCamada(pintarNaCamada(map, pisoAtivo, camadaDoPincelId, blocos, cell, { novoId: () => crypto.randomUUID(), cor: corDaCamada(floorCamada) }))
    },
    fillFloorArea: (point) => {
      const { map, pisoAtivo, camadaDoPincelId, floorCamada } = get()
      const resultado = encherNaCamada(map, pisoAtivo, camadaDoPincelId, point, { novoId: () => crypto.randomUUID(), cor: corDaCamada(floorCamada) })
      aplicarNaCamada(resultado)
      if (resultado.recusa) return 'recusado'
      return resultado.vazio ? 'vazio' : 'ok'
    },
    setFloorStyle: (patch) =>
      withHistory((map) => mapFactory.setFloorStyle(map, patch), chaveDeArrastoDeCor('floor-style', patch, ['fillColor', 'strokeColor'])),
    addMapDetails: (lines, markers) => {
      if (lines.length === 0 && markers.length === 0) return
      const { map } = get()
      // Linhas em Paredes, marcadores em Portas: a camada travada recusa o passo inteiro (é um gesto só).
      if (barradoPelaCamada([...camadasTravadasDosItens(map, 'linha', lines), ...camadasTravadasDosItens(map, 'marcador', markers)])) return
      withHistory((current) => mapFactory.addMapDetails(current, lines, markers))
    },
    setMapFrame: (frame) => withHistory((map) => mapFactory.setMapFrame(map, frame)),
    applyMinimapTrace: (pieces, lines, markers, style) => {
      const { map } = get()
      const travadas = [
        ...camadasTravadasDosItens(map, 'peca', pieces),
        ...camadasTravadasDosItens(map, 'linha', lines),
        ...camadasTravadasDosItens(map, 'marcador', markers),
      ]
      if (barradoPelaCamada([...new Set(travadas)])) return
      withHistory((current) => mapFactory.applyMinimapTrace(current, pieces, lines, markers, style))
    },
    addRegion: (region) => withHistory((map) => mapFactory.addRegion(map, region)),
    removeRegion: (id) => withHistory((map) => mapFactory.removeRegion(map, id)),
    addRoom: (region, walls) =>
      withHistory((map) => mapFactory.addRoom(map, region, walls.map((wall) => comFeitioDaFerramenta(map, get().wallFeitio, wall)))),
    updateWallPoint: (wallId, endpoint, x, y) => {
      const before = get().map
      const after = mapFactory.updateWallPoint(before, wallId, endpoint, x, y)
      if (after === before) return
      withHistory(() => after)
    },
    updateWallPointLive: (wallId, endpoint, x, y) => set((state) => {
      const parede = state.map.walls.find((w) => w.id === wallId)
      if (parede === undefined) return {}
      const ponta = endpoint === 0 ? { x: parede.x1, y: parede.y1 } : { x: parede.x2, y: parede.y2 }
      // Mesmo ponto (a mão parada, presa no grude): nada muda e nenhum redesenho acorda.
      if (ponta.x === x && ponta.y === y) return {}
      const map = mapFactory.updateWallPoint(state.map, wallId, endpoint, x, y)
      return map === state.map ? {} : { map }
    }),
    updateRegionPointLive: (regionId, index, x, y) => set((state) => {
      const regiao = state.map.regions.find((r) => r.id === regionId)
      if (regiao === undefined || index < 0 || index >= regiao.points.length) return {}
      const atual = regiao.points[index]
      if (atual.x === x && atual.y === y) return {}
      return { map: mapFactory.updateRegionPoint(state.map, regionId, index, x, y) }
    }),
    moveWall: (wallId, dx, dy) => withHistory((map) => mapFactory.moveWall(map, wallId, dx, dy)),
    updateRegionPoint: (regionId, index, x, y) => withHistory((map) => mapFactory.updateRegionPoint(map, regionId, index, x, y)),
    insertRegionPoint: (regionId, afterEdgeIndex, x, y, newWallId) => withHistory((map) => mapFactory.insertRegionPoint(map, regionId, afterEdgeIndex, x, y, newWallId)),
    removeRegionPoint: (regionId, index) => {
      const before = get().map
      const after = mapFactory.removeRegionPoint(before, regionId, index)
      if (after === before) return
      withHistory(() => after)
    },
    moveRegion: (regionId, dx, dy) => withHistory((map) => reparentRooms(mapFactory.moveRegion(map, regionId, dx, dy), [regionId], map)),
    reparentAfterMoveLive: (before, regionIds, sources) => set((state) => {
      const ids = regionIds ?? movedRoomIds(state.map, state.selection)
      const map = reparentRooms(state.map, ids, before, sources)
      return map === state.map ? {} : { map }
    }),
    linkRegionWalls: (regionId) => {
      const before = get().map
      const ligadas = mapFactory.linkRegionWalls(before, regionId)
      if (ligadas === before) return
      // Só as paredes que nasceram agora levam o Desenho escolhido na ferramenta.
      const antigas = new Set(before.walls.map((w) => w.id))
      const feitio = get().wallFeitio
      const after = { ...ligadas, walls: ligadas.walls.map((w) => (antigas.has(w.id) ? w : comFeitioDaFerramenta(before, feitio, w))) }
      withHistory(() => after)
    },
    smoothRegion: (regionId) => {
      const before = get().map
      const after = mapFactory.smoothRegion(before, regionId)
      if (after === before) return
      withHistory(() => after)
    },
    setRegionFillColor: (color) => set({ regionFillColor: color }),
    setRoomFillColor: (color) => set({ roomFillColor: color }),
    setRegionColor: (id, color) => withHistory((map) => ({
      ...map,
      regions: map.regions.map((r) => (r.id === id ? { ...r, fillColor: color } : r)),
    })),
    setRegionFillPattern: (pattern) => set({ regionFillPattern: pattern }),
    setRegionPattern: (id, pattern) => withHistory((map) => ({
      ...map,
      regions: map.regions.map((r) => (r.id === id ? { ...r, fillPattern: pattern } : r)),
    })),
    setRegionStrokeWidth: (strokeWidth) => set({ regionStrokeWidth: strokeWidth }),
    setRegionStrokeWidthForRegion: (id, strokeWidth) => withHistory((map) => ({
      ...map,
      regions: map.regions.map((r) => (r.id === id ? { ...r, strokeWidth } : r)),
    })),
    setRegionStrokeJoin: (strokeJoin) => set({ regionStrokeJoin: strokeJoin }),
    setRegionStrokeJoinForRegion: (id, strokeJoin) => withHistory((map) => ({
      ...map,
      regions: map.regions.map((r) => (r.id === id ? { ...r, strokeJoin } : r)),
    })),
    setRegionFillEnabled: (enabled) => set({ regionFillEnabled: enabled }),
    setRegionFilled: (id, filled) => withHistory((map) => ({
      ...map,
      regions: map.regions.map((r) => (r.id === id ? { ...r, filled } : r)),
    })),
    setRegionAgua: (id, agua) => {
      const atual = get().map.regions.find((r) => r.id === id)
      // Sem mudança (ou região que sumiu), sem passo vazio no desfazer.
      if (atual === undefined || (atual.agua === true) === agua) return
      withHistory((map) => ({
        ...map,
        // Desligada, o campo sai: a região volta a ser como todo mapa salvo antes da chave.
        regions: map.regions.map((r) => (r.id !== id ? r : agua ? { ...r, agua: true } : semCampoAgua(r))),
      }))
    },
    setRegionSplit: (id, split) => withHistory((map) => ({
      ...map,
      regions: map.regions.map((r) => {
        if (r.id !== id) return r
        if (split !== null) return { ...r, split }
        const { split: _split, ...umaCor } = r
        return umaCor
      }),
    })),
    setRegionLocked: (id, locked) => withHistory((map) => ({
      ...map,
      regions: map.regions.map((r) => (r.id === id ? { ...r, locked } : r)),
    })),
    setDrawingLocked: (id, locked) => withHistory((map) => ({
      ...map,
      drawings: map.drawings.map((d) => (d.id === id ? { ...d, locked } : d)),
    })),
    addToken: (token) => withHistory((map) => mapFactory.addToken(map, token)),
    removeToken: (id) => withHistory((map) => mapFactory.removeToken(map, id)),
    setTokenPosition: (id, x, y) => withHistory((map) => mapFactory.setTokenPosition(map, id, x, y)),
    setTokenPositions: (positions) => {
      const ordered = emOrdemDeQuemLeva(get().map, positions)
      if (ordered.length === 0) return
      withHistory((m) => ordered.reduce((acc, p) => mapFactory.setTokenPosition(acc, p.id, p.x, p.y), m))
    },
    levarFichasParaPerto: (positions, piso) => {
      if (!ehPiso(piso)) return
      const ordered = emOrdemDeQuemLeva(get().map, positions)
      if (ordered.length === 0) return
      const fichas: ItemParaPiso[] = ordered.map((p) => ({ kind: 'token', id: p.id }))
      withHistory((m) => ordered.reduce((acc, p) => mapFactory.setTokenPosition(acc, p.id, p.x, p.y), comSelecaoNoPiso(m, fichas, piso)), undefined, piso)
      if (get().pisoAtivo !== piso) set({ pisoAtivo: piso, pendingParentRoomId: null })
    },
    carryToken: (carriedId, carrierId) => {
      const { map } = get()
      const next = attachCarried(map, carriedId, carrierId)
      if (next !== map) withHistory(() => next)
    },
    releaseCarriedToken: (carriedId) => {
      const { map } = get()
      const next = releaseCarried(map, carriedId)
      if (next !== map) withHistory(() => next)
    },
    setTokenPositionsLive: (positions) => {
      const { map } = get()
      const present = positions.filter((p) => map.tokens.some((t) => t.id === p.id))
      if (present.length === 0) return
      set({ map: present.reduce((acc, p) => mapFactory.setTokenPosition(acc, p.id, p.x, p.y), map) })
    },
    moveToken: (id, targetX, targetY) => {
      const { map } = get()
      const token = map.tokens.find((t) => t.id === id)
      if (!token) return
      // Mesma explicação de moveTokenLive (abaixo). Recusa não mexe no mapa,
      // então também não empurra histórico: Ctrl+Z não ganha um passo que não
      // mudou nada (antes, `withHistory` rodava mesmo com o token parado).
      const next = moveTokenExplaining(map, token, targetX, targetY)
      if (next !== map) withHistory(() => next)
    },
    setTokenImage: (id, image, imageData = null) => withHistory((map) => mapFactory.setTokenImage(map, id, image, imageData)),
    renameToken: (id, name) => withHistory((map) => mapFactory.renameToken(map, id, name), `token-name:${id}`),
    updateToken: (id, patch) => withHistory((map) => ({
      ...map,
      tokens: map.tokens.map((t) => (t.id === id ? { ...t, ...patch } : t)),
    })),
    ligarFichasAosTokens: (mudancas) => passoSeMudou((map) => mapaComAsLigacoes(map, mudancas)),
    religarFichasEmTodoOHistorico: (mudancas) => {
      if (mudancas.length === 0) return
      const religar = (map: MapData) => mapaComAsLigacoes(map, mudancas)
      set((state) => ({ map: religar(state.map), past: state.past.map(religar), future: state.future.map(religar) }))
    },
    setTokenAura: (id, tipo) => passoSeMudou((map) => mapaComAura(map, id, tipo)),
    setTokenFormaVisivel: (id, formaId) => passoSeMudou((map) => mapaComFormaVisivel(map, id, formaId)),
    toggleTokenCondition: (id, condition) => {
      const next = toggleConditionOnMap(get().map, id, condition)
      if (next !== get().map) withHistory(() => next)
    },
    alternarCondicaoPropria: (id, condicao) => {
      const next = alternarCondicaoPropria(get().map, id, condicao)
      if (next !== get().map) withHistory(() => next)
    },
    mudarCondicoesDaFicha: (id, mudar) => passoSeMudou((map) => mudarFichaNoMapa(map, id, mudar)),
    trocarCondicaoPropriaNasFichas: (condicao) => {
      const next = trocarCondicaoPropriaNasFichas(get().map, condicao)
      if (next !== get().map) withHistory(() => next)
    },
    tirarCondicaoPropriaDasFichas: (condicaoId) => {
      const next = tirarCondicaoPropriaDasFichas(get().map, condicaoId)
      if (next !== get().map) withHistory(() => next)
    },
    setTokenRotina: (id, rotina) => withHistory((map) => ({
      ...map,
      tokens: map.tokens.map((t) => (t.id === id ? comRotina(t, rotina) : t)),
    })),
    patrolAction: (id, op) => {
      const next = applyPatrolOp(get().map, id, op)
      if (next !== get().map) withHistory(() => next)
    },
    setPatrolConfig: (id, config) => {
      const next = setPatrolConfig(get().map, id, config)
      if (next !== get().map) withHistory(() => next)
    },
    setPatrolPassos: (id, indice, passos) => {
      const next = setPassosDoPonto(get().map, id, indice, passos)
      if (next !== get().map) withHistory(() => next)
    },
    setVehicleSeats: (id, lugares) => {
      const next = setVehicleSeatsOnMap(get().map, id, lugares)
      if (next !== get().map) withHistory(() => next)
    },
    setVehiclePassenger: (vehicleId, tokenId, aBordo) => {
      const { map } = get()
      if (!aBordo) {
        const next = vehicleCarrying(map, tokenId)?.id === vehicleId ? leaveVehicle(map, tokenId) : map
        if (next !== map) withHistory(() => next)
        return true
      }
      const result = boardVehicle(map, vehicleId, tokenId)
      if (!result.ok) return false
      if (result.map !== map) withHistory(() => result.map)
      return true
    },
    addProp: (prop) => withHistory((map) => mapFactory.addProp(map, prop)),
    removeProp: (id) => withHistory((map) => mapFactory.removeProp(map, id)),
    reordenarObjetos: (ids, lado) => {
      if (mapFactory.reordenarObjetos(get().map, ids, lado) === get().map) return
      withHistory((map) => mapFactory.reordenarObjetos(map, ids, lado))
    },
    moveProp: (id, x, y) => withHistory((map) => mapFactory.setPropPosition(map, id, x, y)),
    updateProp: (id, patch) => withHistory((map) => ({
      ...map,
      props: map.props.map((p) => (p.id === id ? { ...p, ...patch } : p)),
    })),
    trocarFormaDoItem: (id, forma) => {
      const antes = get().map
      const depois = trocarForma(antes, id, forma)
      if (depois === antes) return
      withHistory((map) => trocarForma(map, id, forma))
      const virouPino = get().map.pins.some((p) => p.id === id)
      set(
        virouPino
          ? escolhaNoPainel({ kind: 'pino', id })
          : // A zona aberta fica como estava (este caminho nunca a tocou).
            { selectedPinId: null, selection: selectionOfItem({ kind: 'prop', id }) },
      )
    },
    addDrawing: (drawing) => withHistory((map) => mapFactory.addDrawing(map, drawing)),
    pintarComBalde: (pintura) => withHistory((map) => ({ ...map, drawings: inserirPinturaDeBalde(map.drawings, pintura) })),
    removeDrawing: (id) => withHistory((map) => mapFactory.removeDrawing(map, id)),
    setShowGrid: (show) => withHistory((map) => mapFactory.setShowGrid(map, show)),
    setGridShape: (shape) => withHistory((map) => mapFactory.setGridShape(map, shape)),
    setGridSettings: (patch) => withHistory((map) => mapFactory.setGridSettings(map, patch)),
    setGridOffset: (offset) => withHistory((map) => mapFactory.setGridOffset(map, offset)),
    setGridCellSize: (cellSize) => withHistory((map) => mapFactory.setGridCellSize(map, cellSize)),
    setMapSize: (width, height) => {
      const antes = get().map
      const next = mapFactory.setMapSize(antes, width, height)
      if (next === antes) return
      withHistory(() => next)
      // Caça 12/11 (E15, decisão 18): diminuir não apaga nada, mas o que ficou além da borda é dito.
      const diminuiu = width < antes.width || height < antes.height
      const fora = diminuiu ? mapFactory.pecasForaDoMapa(next) : 0
      if (fora > 0) {
        useToastStore.getState().push('info', `${fora === 1 ? '1 peça ficou' : `${fora} peças ficaram`} fora do mapa; aumente de volta ou mova-as.`)
      }
    },
    setBackground: (background) => withHistory((map) => mapFactory.setBackground(map, background)),
    toggleLayerVisibility: (id) => {
      const eraDeAntes = get().map.versaoDasCamadas !== 2
      withHistory((m) => mapFactory.toggleLayerVisibility(m, id))
      if (eraDeAntes && get().map.versaoDasCamadas === 2) avisarViradaParaV2(get().map.id)
      // Onda 4, item 24 — `selection` é um CONJUNTO: só sai o que ficou
      // invisível para o mestre; o resto da seleção fica.
      const { map, selection } = get()
      const camadas = contextoDeCamadas(map)
      const remaining = selecaoQueSobra(map, selection, (camada) => !camadas.mestreVe(camada))
      if (remaining.length !== selection.length) set(selecaoNoPainel(remaining))
    },
    toggleLayerLock: (id) => {
      const eraDeAntes = get().map.versaoDasCamadas !== 2
      withHistory((m) => mapFactory.toggleLayerLock(m, id))
      if (eraDeAntes && get().map.versaoDasCamadas === 2) avisarViradaParaV2(get().map.id)
      const { map, selection } = get()
      const camadas = contextoDeCamadas(map)
      const remaining = selecaoQueSobra(map, selection, (camada) => camadas.travada(camada))
      if (remaining.length !== selection.length) set(selecaoNoPainel(remaining))
    },
    alternarOlhoDosJogadores: (id) => withHistory((map) => alternarOlhoDosJogadores(map, id)),
    definirOpacidadeDaCamada: (id, opacidade, gesto) => {
      if (definirOpacidade(get().map, id, opacidade) === get().map) return
      // O mesmo gesto (um arrasto do slider) emenda num passo só de Ctrl+Z; gesto novo, passo novo.
      withHistory((map) => definirOpacidade(map, id, opacidade), gesto === undefined ? undefined : `camada-opacidade:${id}:${gesto}`)
    },
    criarCamadaLivre: (acimaDe) => {
      const criada = modeloDeCamadas.criarCamadaLivre(get().map, { acimaDe })
      if (criada === null) {
        useToastStore.getState().push('info', modeloDeCamadas.AVISO_DO_TETO, undefined, { chave: 'camadas-teto' })
        return null
      }
      withHistory(() => criada.map)
      return criada.id
    },
    renomearCamada: (id, nome) => {
      const depois = modeloDeCamadas.renomearCamada(get().map, id, nome)
      if (depois !== get().map) withHistory(() => depois)
    },
    moverCamada: (id, destino) => {
      const depois = modeloDeCamadas.moverCamada(get().map, id, destino)
      if (depois !== get().map) withHistory(() => depois)
    },
    apagarCamadaLivre: (id) => {
      const nome = get().map.modeloCamadas?.ordem.find((c) => c.id === id)?.nome
      const apagada = modeloDeCamadas.apagarCamadaLivre(get().map, id)
      if (apagada.map === get().map) return
      withHistory(() => apagada.map)
      const depois = get().map
      // 8 s: o aviso é longo (nome, quantos, se estavam escondidos) e tem um botão.
      useToastStore.getState().push('info', modeloDeCamadas.avisoDaCamadaApagada(nome, apagada), modeloDeCamadas.DURACAO_DO_AVISO_DE_APAGAR, {
        // Desfaz só enquanto nada mudou depois (senão o Ctrl+Z levaria outro passo); mudou, e o botão diz o que fazer em vez de calar.
        actions: [{ label: 'Desfazer', run: () => (get().map === depois ? get().undo() : useToastStore.getState().push('info', modeloDeCamadas.AVISO_DESFAZER_DEPOIS_DE_OUTRA)) }],
      })
    },
    moverParaCamada: (refs, destino) => {
      const antes = get().map
      const movido = moverItensParaCamada(antes, refs, destino)
      if (movido.map === antes) {
        if (movido.camadaQueRecusa !== undefined) avisarCamadaTravada(movido.camadaQueRecusa)
        else if (movido.recusa === 'origem-travada') useToastStore.getState().push('info', 'O item está travado: destrave na ficha para mudar de camada.')
        else if (movido.recusa === 'tipo-na-padrao') useToastStore.getState().push('info', MOTIVO_CAMADA_PADRAO)
        return movido
      }
      withHistory(() => movido.map)
      const depois = get().map
      useToastStore.getState().push('info', avisoDoMover(movido, nomeDaCamada(depois, destino)), undefined, {
        // Como o "apagar camada": desfaz só enquanto nada mudou depois; mudou, e o botão diz o que fazer.
        actions: [{ label: 'Desfazer', run: () => (get().map === depois ? get().undo() : useToastStore.getState().push('info', modeloDeCamadas.AVISO_DESFAZER_DEPOIS_DE_OUTRA)) }],
      })
      // Foi para uma camada que o mestre não vê: o item some da tela, e o aviso diz onde está, com "Mostrar".
      if (!contextoDeCamadas(depois).mestreVe(destino)) avisarCamadaOculta(destino)
      return movido
    },
    setPropLayer: (id, layer) => withHistory((map) => mapFactory.setPropLayer(map, id, layer)),
    trocarTipoDoMovel: (id, tipo) => {
      if (mapFactory.trocarTipoDoMovel(get().map, id, tipo) === get().map) return
      withHistory((map) => mapFactory.trocarTipoDoMovel(map, id, tipo))
    },
    setAparenciaDoMovel: (id, patch) => {
      if (mapFactory.setAparenciaDoMovel(get().map, id, patch) === get().map) return
      // Só o seletor de UMA cor emenda (o arrasto manda uma cor por quadro, como o
      // da cor do título da Sala); "Preencher" e "Padrão" (null) são um passo cada.
      const chaves = Object.keys(patch)
      const arrastoDeCor =
        chaves.length === 1 &&
        (typeof patch.cor === 'string' ||
          typeof patch.corDaLinha === 'string' ||
          typeof patch.corDoTravesseiro === 'string' ||
          typeof patch.corDoCobertor === 'string')
      const typingKey = arrastoDeCor ? `prop-mobilia:${id}:${chaves[0]}` : undefined
      withHistory((map) => mapFactory.setAparenciaDoMovel(map, id, patch), typingKey)
    },
    trocarVistaDoMovel: (id, vista) => {
      if (mapFactory.trocarVistaDoMovel(get().map, id, vista) === get().map) return
      withHistory((map) => mapFactory.trocarVistaDoMovel(map, id, vista))
    },
    trocarFormaDoTapete: (id, forma) => {
      if (mapFactory.trocarFormaDoTapete(get().map, id, forma) === get().map) return
      withHistory((map) => mapFactory.trocarFormaDoTapete(map, id, forma))
    },
    trocarFormaDosPratos: (id, forma) => {
      if (mapFactory.trocarFormaDosPratos(get().map, id, forma) === get().map) return
      withHistory((map) => mapFactory.trocarFormaDosPratos(map, id, forma))
    },
    trocarFogoDoMovel: (id, fogo) => {
      if (mapFactory.trocarFogoDoMovel(get().map, id, fogo) === get().map) return
      withHistory((map) => mapFactory.trocarFogoDoMovel(map, id, fogo))
    },
    trocarFormaDaPilha: (id, forma) => {
      if (mapFactory.trocarFormaDaPilha(get().map, id, forma) === get().map) return
      withHistory((map) => mapFactory.trocarFormaDaPilha(map, id, forma))
    },
    trocarFormaDoChafariz: (id, forma) => {
      if (mapFactory.trocarFormaDoChafariz(get().map, id, forma) === get().map) return
      withHistory((map) => mapFactory.trocarFormaDoChafariz(map, id, forma))
    },
    trocarAguaDoChafariz: (id, agua) => {
      if (mapFactory.trocarAguaDoChafariz(get().map, id, agua) === get().map) return
      withHistory((map) => mapFactory.trocarAguaDoChafariz(map, id, agua))
    },
    trocarVentoDoMovel: (id, vento) => {
      if (mapFactory.trocarVentoDoMovel(get().map, id, vento) === get().map) return
      withHistory((map) => mapFactory.trocarVentoDoMovel(map, id, vento))
    },
    trocarFormaDaPonte: (id, forma) => {
      if (mapFactory.trocarFormaDaPonte(get().map, id, forma) === get().map) return
      withHistory((map) => mapFactory.trocarFormaDaPonte(map, id, forma))
    },
    trocarFormaDaCova: (id, forma) => {
      if (mapFactory.trocarFormaDaCova(get().map, id, forma) === get().map) return
      withHistory((map) => mapFactory.trocarFormaDaCova(map, id, forma))
    },
    trocarVersaoDoMovel: (id, versao) => {
      if (mapFactory.trocarVersaoDoMovel(get().map, id, versao) === get().map) return
      withHistory((map) => mapFactory.trocarVersaoDoMovel(map, id, versao))
    },
    trocarPintura: (id, mudanca) => {
      if (mapFactory.trocarPintura(get().map, id, mudanca) === get().map) return
      withHistory((map) => mapFactory.trocarPintura(map, id, mudanca))
    },
    trocarNeveDaMontanha: (id, neve) => {
      if (mapFactory.trocarNeveDaMontanha(get().map, id, neve) === get().map) return
      withHistory((map) => mapFactory.trocarNeveDaMontanha(map, id, neve))
    },
    trocarFormaDoMoinho: (id, forma) => {
      if (mapFactory.trocarFormaDoMoinho(get().map, id, forma) === get().map) return
      withHistory((map) => mapFactory.trocarFormaDoMoinho(map, id, forma))
    },
    trocarTamanhoDoFogo: (id, tamanho) => {
      if (mapFactory.trocarTamanhoDoFogo(get().map, id, tamanho) === get().map) return
      withHistory((map) => mapFactory.trocarTamanhoDoFogo(map, id, tamanho))
    },
    setWallDoor: (id, door, typingKey) => withHistory((map) => mapFactory.setWallDoor(map, id, door), typingKey),
    setWallKindForWall: (id, kind) => withHistory((map) => mapFactory.setWallKindForWall(map, id, kind)),
    setWallThicknessForWall: (id, thickness) => withHistory((map) => mapFactory.setWallThicknessForWall(map, id, thickness)),
    setWallLineStyleForWall: (id, lineStyle) => withHistory((map) => mapFactory.setWallLineStyleForWall(map, id, lineStyle)),
    setWallJanela: (id, janela) => withHistory((map) => mapFactory.setWallJanela(map, id, janela)),
    setWallPassagem: (id, patch) => withHistory((map) => mapFactory.setWallPassagem(map, id, patch)),
    setWallColor: (id, color) => withHistory((map) => mapFactory.setWallColor(map, id, color)),
    addDoorOnWall: (wallId, point, kind) => withHistory((map) =>
      mapFactory.addDoorOnWall(map, wallId, point, DOOR_LENGTH_BY_KIND[kind], kind),
    ),
    addOpeningOnWall: (wallId, point) => withHistory((map) =>
      mapFactory.addOpeningOnWall(map, wallId, point, map.grid),
    ),
    abrirVaoAqui: (wallId, point) => {
      const map = get().map
      aplicarCorteNaParede(abrirVaoDosDoisLados(map, wallId, point, map.grid))
    },
    desabarParede: (wallId) => aplicarCorteNaParede(desabarParedeNoMapa(get().map, wallId)),
    abrirSalaParaCorredores: (salaId) => {
      const map = get().map
      const sala = map.regions.find((r) => r.id === salaId)
      if (sala === undefined) return
      const abertura = abrirSalaParaCorredoresNoMapa(map, salaId)
      const avisos = useToastStore.getState()
      if (abertura.motivo !== 'ok') {
        const aviso = avisoDaSalaQueNaoAbriu(abertura.motivo, bloqueioDaSala(map, sala) === 'travada')
        if (aviso !== null) avisos.push('info', aviso)
        return
      }
      // Os pedaços da parede cortada são da Sala e ficam no piso DELA. A Sala
      // selecionada pode não estar no piso da tela: o Ctrl+Z depois de "Levar
      // ao piso" devolve a Sala e deixa a tela no piso para onde ela tinha ido.
      withHistory(() => abertura.map, undefined, pisoDe(sala))
      avisos.push('info', avisoDoCorredorAberto(sala.room?.name ?? '', abertura.corredores))
      if (abertura.salaSecretaPoupada) avisos.push('info', SALA_SECRETA_SEGURA_O_VAO_TEXT)
    },
    setWallDoorKind: (wallId, kind) => withHistory((map) =>
      mapFactory.setWallDoorKind(map, wallId, kind, DOOR_LENGTH_BY_KIND[kind]),
    ),
    setDoorLocked: (wallId, locked) => withHistory((map) => mapFactory.setDoorLocked(map, wallId, locked)),
    setDoorSecret: (wallId, secret) => withHistory((map) => mapFactory.setDoorSecret(map, wallId, secret)),
    setDoorOpensFrom: (wallId, side) => withHistory((map) => mapFactory.setDoorOpensFrom(map, wallId, side)),
    setDoorSemEspiar: (wallId, semEspiar) => withHistory((map) => mapFactory.setDoorSemEspiar(map, wallId, semEspiar)),
    revealSecretPassage: (wallId) => withHistory((map) => mapFactory.revealSecretPassage(map, wallId)),
    tirarPorta: (wallId) => withHistory((map) => mapFactory.tirarPorta(map, wallId)),
    turnWallIntoDoor: (wallId) => {
      const { map, doorKind } = get()
      const wall = map.walls.find((w) => w.id === wallId)
      if (!wall || wall.door !== null) return
      const before = new Set(map.walls.map((w) => w.id))
      const middle = { x: (wall.x1 + wall.x2) / 2, y: (wall.y1 + wall.y2) / 2 }
      withHistory((m) => mapFactory.addDoorOnWall(m, wallId, middle, DOOR_LENGTH_BY_KIND[doorKind], doorKind))
      // A parede virou de 1 a 3 pedaços novos: seleciona o pedaço que é a porta.
      const door = get().map.walls.find((w) => w.door !== null && !before.has(w.id))
      if (door !== undefined) set({ selection: selectionOfItem({ kind: 'wall', id: door.id }) })
    },
    addStair: (stair) => withHistory((map) => mapFactory.addStair(map, stair)),
    removeStair: (id) => withHistory((map) => mapFactory.removeStair(map, id)),
    moveStair: (id, dx, dy) => withHistory((map) => mapFactory.moveStair(map, id, dx, dy)),
    updateStairPoint: (stairId, segmentIndex, endpoint, x, y) => withHistory((map) =>
      mapFactory.updateStairPoint(map, stairId, segmentIndex, endpoint, x, y),
    ),
    setStairDirection: (id, direction) => withHistory((map) => mapFactory.setStairDirection(map, id, direction)),
    setStairShape: (id, shape) => withHistory((map) => mapFactory.setStairShape(map, id, shape)),
    setStairMaterial: (id, mudanca) => withHistory((map) => mudarMaterialDaEscada(map, id, mudanca)),
    // O editor vai junto com a ficha ou a escada que saiu do piso em edição:
    // sem isso ela sumia da tela e continuava selecionada, no painel.
    setTokenPiso: (id, piso) => {
      if (comFichaNoPiso(get().map, id, piso) === get().map) return
      withHistory((map) => comFichaNoPiso(map, id, piso))
      set({ pisoAtivo: piso })
    },
    setStairPisos: (id, mudanca) => {
      if (comEscadaNosPisos(get().map, id, mudanca) === get().map) return
      withHistory((map) => comEscadaNosPisos(map, id, mudanca))
      const { map, pisoAtivo } = get()
      if (!mapaDoPiso(map, pisoAtivo).stairs.some((s) => s.id === id)) {
        const stair = map.stairs.find((s) => s.id === id)
        if (stair !== undefined) set({ pisoAtivo: pisoDe(stair) })
      }
    },
    setStairTransicao: (id, transicao) => {
      if (mapFactory.updateStairTransicao(get().map, id, transicao) === get().map) return
      withHistory((map) => mapFactory.updateStairTransicao(map, id, transicao))
    },
    pisoAtivo: 0,
    setPisoAtivo: (piso) => {
      if (!ehPiso(piso) || piso === get().pisoAtivo) return
      set({ pisoAtivo: piso, ...SEM_ESCOLHA, pendingParentRoomId: null })
    },
    moverSelecaoAoPiso: (piso) => {
      const { map, selection } = get()
      if (!ehPiso(piso) || comSelecaoNoPiso(map, selection, piso) === map) return
      withHistory((current) => comSelecaoNoPiso(current, selection, piso))
      set({ pisoAtivo: piso, pendingParentRoomId: null })
    },
    definirAlturaDoPiso: (piso, altura) => {
      if (!ehPiso(piso)) return
      passoSeMudou((map) => comAlturaDoPiso(map, piso, altura))
    },
    definirTemaDoAndar: (piso, tema, juntar) => {
      if (!ehPiso(piso)) return
      passoSeMudou((map) => comTemaDoAndar(map, piso, tema), juntar)
    },
    usarTemaDoAndarEmTodos: (piso) => {
      if (!ehPiso(piso)) return
      passoSeMudou((map) => comTemaDoAndarEmTodos(map, piso))
    },
    setRoomName: (id, name) => withHistory((map) => mapFactory.setRoomName(map, id, name), `room-name:${id}`),
    setRoomLabelOffsetLive: (id, offset) => set((state) => ({ map: mapFactory.setRoomLabelOffset(state.map, id, offset) })),
    // As fábricas abaixo devolvem o mesmo `map` quando nada muda: sem entrada de histórico vazia.
    setRoomNameHiddenFromPlayers: (id, hidden) => {
      if (mapFactory.setRoomNameHiddenFromPlayers(get().map, id, hidden) === get().map) return
      withHistory((map) => mapFactory.setRoomNameHiddenFromPlayers(map, id, hidden))
    },
    setRoomLabelStyle: (id, patch) => {
      if (mapFactory.setRoomLabelStyle(get().map, id, patch) === get().map) return
      // Só o slider e o seletor de cor emendam: liga/desliga é um passo cada.
      const continuous = patch.plate === undefined && patch.vertical === undefined
      const typingKey = continuous ? `room-label-style:${id}:${Object.keys(patch).sort().join(',')}` : undefined
      withHistory((map) => mapFactory.setRoomLabelStyle(map, id, patch), typingKey)
    },
    setRoomRoof: (id, roof) => {
      if (mapFactory.setRoomRoof(get().map, id, roof) === get().map) return
      withHistory((map) => mapFactory.setRoomRoof(map, id, roof))
    },
    setRoomRoofStyle: (id, patch) => {
      if (mapFactory.setRoomRoofStyle(get().map, id, patch) === get().map) return
      // O seletor nativo de cor dispara a cada arraste: "Outra cor…" emenda num passo só de Ctrl+Z.
      const typingKey = patch.modelo === undefined && patch.cor !== undefined && patch.cor !== null ? `room-roof-color:${id}` : undefined
      withHistory((map) => mapFactory.setRoomRoofStyle(map, id, patch), typingKey)
    },
    definirChamine: (id, ligada) => {
      if (mapFactory.definirChamine(get().map, id, ligada) === get().map) return
      withHistory((map) => mapFactory.definirChamine(map, id, ligada))
    },
    definirGrade: (id, ligada) => {
      if (mapFactory.definirGrade(get().map, id, ligada) === get().map) return
      withHistory((map) => mapFactory.definirGrade(map, id, ligada))
    },
    definirFeitioDaParede: (id, feitio) => {
      if (mapFactory.definirFeitioDaParede(get().map, id, feitio) === get().map) return
      withHistory((map) => mapFactory.definirFeitioDaParede(map, id, feitio))
    },
    definirMaterialDaParede: (id, material) => {
      if (mapFactory.definirMaterialDaParede(get().map, id, material) === get().map) return
      withHistory((map) => mapFactory.definirMaterialDaParede(map, id, material))
    },
    definirVistaDosMoveis: (vista) => {
      if (mapFactory.definirVistaDosMoveis(get().map, vista) === get().map) return
      withHistory((map) => mapFactory.definirVistaDosMoveis(map, vista))
    },
    definirTresQuartosDosMoveis: (ids, ligada) => {
      if (mapFactory.definirTresQuartosDosMoveis(get().map, ids, ligada) === get().map) return
      withHistory((map) => mapFactory.definirTresQuartosDosMoveis(map, ids, ligada))
    },
    definirManchasDoChao: (ligadas) => {
      if (mapFactory.definirManchasDoChao(get().map, ligadas) === get().map) return
      withHistory((map) => mapFactory.definirManchasDoChao(map, ligadas))
    },
    definirEstiloVisual: (estilo) => {
      // O mesmo estilo devolve o mesmo mapa: sem passo vazio no desfazer.
      if (mapFactory.definirEstiloVisual(get().map, estilo) === get().map) return
      withHistory((map) => mapFactory.definirEstiloVisual(map, estilo))
    },
    setRoomComodo: (id, comodo) => {
      if (mapFactory.setRoomComodo(get().map, id, comodo) === get().map) return
      withHistory((map) => mapFactory.setRoomComodo(map, id, comodo))
    },
    setRoomTexts: (id, patch) => {
      if (mapFactory.setRoomTexts(get().map, id, patch) === get().map) return
      withHistory((map) => mapFactory.setRoomTexts(map, id, patch))
    },
    setRoomFaccao: (id, faccao) => {
      if (mapFactory.setRoomFaccao(get().map, id, faccao) === get().map) return
      withHistory((map) => mapFactory.setRoomFaccao(map, id, faccao), `room-faccao:${id}`)
    },
    setSceneAlerta: (nivel) => {
      if (mapFactory.setSceneAlerta(get().map, nivel) === get().map) return
      withHistory((map) => mapFactory.setSceneAlerta(map, nivel))
    },
    setRoomHazard: (roomId, kind) => {
      // Um id só para as duas chamadas: a conferência e a gravação criam a MESMA zona.
      const id = crypto.randomUUID()
      if (setRoomHazardOnMap(get().map, roomId, kind, () => id) === get().map) return
      withHistory((map) => setRoomHazardOnMap(map, roomId, kind, () => id))
    },
    advanceHazard: (hazardId) => {
      if (advanceHazardOnMap(get().map, hazardId) === get().map) return
      withHistory((map) => advanceHazardOnMap(map, hazardId))
    },
    porPerigoNaSala: (salaId, tipo) => {
      const id = `perigo_${crypto.randomUUID()}`
      if (perigo.porPerigoNaSala(get().map, salaId, tipo, id) === get().map) return
      withHistory((map) => perigo.porPerigoNaSala(map, salaId, tipo, id))
    },
    avancarPerigo: (perigoId) => {
      if (perigo.avancarPerigo(get().map, perigoId) === get().map) return
      withHistory((map) => perigo.avancarPerigo(map, perigoId))
    },
    apagarPerigo: (perigoId) => {
      if (perigo.apagarPerigo(get().map, perigoId) === get().map) return
      withHistory((map) => perigo.apagarPerigo(map, perigoId))
    },
    setRegionTrigger: (regionId, kind) => {
      // Um id só para as duas chamadas: a conferência e a gravação criam o MESMO gatilho.
      const id = crypto.randomUUID()
      if (setRegionTriggerOnMap(get().map, regionId, kind, () => id) === get().map) return
      withHistory((map) => setRegionTriggerOnMap(map, regionId, kind, () => id))
    },
    setRegionTriggerRevealed: (regionId, revealed) => {
      if (setRegionTriggerRevealedOnMap(get().map, regionId, revealed) === get().map) return
      withHistory((map) => setRegionTriggerRevealedOnMap(map, regionId, revealed))
    },
    setRoomDark: (id, dark) => {
      if (mapFactory.setRoomDark(get().map, id, dark) === get().map) return
      withHistory((map) => mapFactory.setRoomDark(map, id, dark))
    },
    setRoomSeeThrough: (id, campo, ligado) => {
      if (mapFactory.setRoomSeeThrough(get().map, id, campo, ligado) === get().map) return
      withHistory((map) => mapFactory.setRoomSeeThrough(map, id, campo, ligado))
    },
    setRoomVisionRadius: (id, raio) => {
      if (mapFactory.setRoomVisionRadius(get().map, id, raio) === get().map) return
      withHistory((map) => mapFactory.setRoomVisionRadius(map, id, raio))
    },
    setRoomConveyor: (roomId, setting) => {
      // Um id só para as duas chamadas: a conferência e a gravação criam a MESMA esteira.
      const id = crypto.randomUUID()
      if (setRoomConveyorOnMap(get().map, roomId, setting, () => id) === get().map) return
      withHistory((map) => setRoomConveyorOnMap(map, roomId, setting, () => id))
    },
    advanceConveyors: (radii) => {
      if (advanceConveyorsOnMap(get().map, radii) === get().map) return
      withHistory((map) => advanceConveyorsOnMap(map, radii))
    },
    setPinCabin: (pinId, targetId) => {
      if (setPinCabinOnMap(get().map, pinId, targetId) === get().map) return
      withHistory((map) => setPinCabinOnMap(map, pinId, targetId))
    },
    setItemSecret: (kind, id, secret) => {
      if (mapFactory.setItemSecret(get().map, kind, id, secret) === get().map) return
      withHistory((map) => mapFactory.setItemSecret(map, kind, id, secret))
    },
    setSelectionSecret: (secret) => {
      const { map, selection } = get()
      if (setSelectionSecretOnMap(map, selection, secret) === map) return
      withHistory((current) => setSelectionSecretOnMap(current, selection, secret))
    },
    setSelectedPin: (id) => set(id === null ? { selectedPinId: null } : escolhaNoPainel({ kind: 'pino', id })),
    setPinKind: (kind) => set({ pinKind: kind }),
    setPinIcon: (icon) => set({ pinIcon: icon }),
    // Sem cadeado aqui: escada, viagem e "Passar para pede" passam por estas
    // ações, e o pino deles segue a escada ou é estado de sessão. Quem recusa
    // camada travada é o gesto (`stores/pinoPeloGesto.ts`, `PixiCanvas`).
    addPin: (pin) => withHistory((map) => mapFactory.addPin(map, pin)),
    replacePins: (pins) => {
      if (get().map.pins === pins) return
      withHistory((map) => ({ ...map, pins }))
    },
    settlePins: (pins) => {
      if (get().map.pins === pins) return
      set((state) => ({ map: { ...state.map, pins } }))
    },
    updatePin: (id, patch) => {
      if (mapFactory.updatePin(get().map, id, patch) === get().map) return
      withHistory((map) => mapFactory.updatePin(map, id, patch), chaveDoArrastoDoPino(id, patch))
    },
    pullLever: (pinId) => {
      if (pullLever(get().map, pinId) === get().map) return
      withHistory((map) => pullLever(map, pinId))
    },
    movePinLive: (id, x, y) => set((state) => ({ map: mapFactory.setPinPosition(state.map, id, x, y) })),
    removePin: (id) => {
      if (mapFactory.removePin(get().map, id) === get().map) return
      withHistory((map) => mapFactory.removePin(map, id))
      if (get().selectedPinId === id) set({ selectedPinId: null })
    },
    addDesafio: (desafio) => withHistory((map) => adicionarDesafio(map, desafio)),
    updateDesafio: (id, patch, chave) => {
      if (atualizarDesafio(get().map, id, patch) === get().map) return
      // Digitar o nome é UM passo do desfazer, como o nome do pino.
      const soONome = Object.keys(patch).length === 1 && 'nome' in patch
      withHistory((map) => atualizarDesafio(map, id, patch), chave ?? (soONome ? `desafio-nome:${id}` : undefined))
    },
    mudarDesafioLive: (id, patch) => {
      const proximo = atualizarDesafio(get().map, id, patch)
      if (proximo !== get().map) set({ map: proximo })
    },
    removeDesafio: (id) => {
      if (removerDesafio(get().map, id) === get().map) return
      withHistory((map) => removerDesafio(map, id))
    },
    addPapelNoMapa: (papel) => passoSeMudou((map) => mapaComPapel(map, papel)),
    mudarPapelNoMapa: (id, mudar, chave) => passoSeMudou((map) => mapaComPapelMudado(map, id, mudar), chave),
    mudarPapelNoMapaLive: (id, mudar) => {
      const proximo = mapaComPapelMudado(get().map, id, mudar)
      if (proximo !== get().map) set({ map: proximo })
    },
    removePapelNoMapa: (id) => passoSeMudou((map) => mapaSemPapel(map, id)),
    setSelectedConcealZone: (id) => set(id === null ? { selectedConcealZoneId: null } : escolhaNoPainel({ kind: 'zona', id })),
    addConcealZone: (zone) => withHistory((map) => mapFactory.addConcealZone(map, zone)),
    updateConcealZone: (id, patch) => {
      if (mapFactory.updateConcealZone(get().map, id, patch) === get().map) return
      withHistory((map) => mapFactory.updateConcealZone(map, id, patch))
    },
    removeConcealZone: (id) => {
      if (mapFactory.removeConcealZone(get().map, id) === get().map) return
      withHistory((map) => mapFactory.removeConcealZone(map, id))
      if (get().selectedConcealZoneId === id) set({ selectedConcealZoneId: null })
    },
    amarrarAoEstado: (amarra, valorAtual) => {
      if (amarrarNoMapa(get().map, amarra, valorAtual) === get().map) return
      withHistory((map) => amarrarNoMapa(map, amarra, valorAtual))
    },
    paintRevealBrush: (stroke, radius, mode) => {
      const { map, pisoAtivo } = get()
      const result = paintRevealBrushOnMap(map, stroke, radius, mode, pisoAtivo)
      if (result.map !== map) withHistory(() => result.map)
      return result.hitZone
    },
    resizeRoomDimensions: (id, wPx, hPx) => withHistory((map) => reparentRooms(mapFactory.resizeRoomDimensions(map, id, wPx, hPx), [id], map)),
    resizeRoomCornerLive: (id, corner, x, y, passo) => set((state) => ({
      map: mapFactory.resizeRoomCornerLive(state.map, id, corner, x, y, passo),
    })),
    resizeDoorEndLive: (wallId, ponta, x, y, passo) => set((state) => {
      const map = mapFactory.resizeDoorEnd(state.map, wallId, ponta, x, y, passo)
      return map === state.map ? {} : { map }
    }),
    restoreWallsLive: (before) => set((state) => (state.map.walls === before.walls ? {} : { map: { ...state.map, walls: before.walls } })),
    rotateRoom: (id, degrees) => {
      const before = get().map
      // Travada não gira, nem por um caminho que esqueça de conferir: o painel
      // desabilita o campo e o canvas não desenha a alça, isto é a última rede.
      const region = before.regions.find((r) => r.id === id)
      if (!region?.room || !canInteract(region)) return
      const rotated = mapFactory.rotateRegion(before, id, degrees)
      if (rotated === before) return
      withHistory(() => settleRoomRotation(rotated, id, before))
    },
    setRoomRotation: (id, degrees) => {
      const region = get().map.regions.find((r) => r.id === id)
      if (!region?.room || !Number.isFinite(degrees)) return
      get().rotateRoom(id, rotationDelta(roomRotationOf(region.room), degrees))
    },
    // Cada quadro em volta do centro: o Esc gira de volta e o soltar põe na grade contando com isso.
    rotateRoomLive: (id, degrees) => set((state) => ({ map: mapFactory.rotateRegion(state.map, id, degrees, 'centro') })),
    finishRoomRotationLive: (before, id) => set((state) => {
      // Na grade antes da sala de fora: `reparentRooms` precisa ver a sala onde ela fica.
      const map = settleRoomRotation(mapFactory.alignQuarterTurnToGrid(state.map, id, before), id, before)
      return map === state.map ? {} : { map }
    }),
    setPropRotationLive: (id, rotation) => set((state) => {
      const prop = state.map.props.find((p) => p.id === id)
      // Mesmo giro (ou objeto que sumiu): nada muda, e nenhum render acorda.
      if (!prop || prop.rotation === rotation) return {}
      const { rotation: _antes, ...semGiro } = prop
      const novo: Prop = rotation === undefined ? semGiro : { ...prop, rotation }
      return { map: { ...state.map, props: state.map.props.map((p) => (p.id === id ? novo : p)) } }
    }),
    resizeDrawingCornerLive: (drawingId, corner, x, y, modifiers) => set((state) => ({
      map: mapFactory.resizeDrawingCornerLive(state.map, drawingId, corner, x, y, modifiers),
    })),
    resizePropCornerLive: (propId, corner, x, y, modifiers) => set((state) => ({
      map: mapFactory.resizePropCornerLive(state.map, propId, corner, x, y, modifiers),
    })),
    resizeCircleDrawingRadiusLive: (drawingId, x, y) => set((state) => ({
      map: mapFactory.resizeCircleDrawingRadiusLive(state.map, drawingId, x, y),
    })),
    updateTokenLive: (id, patch) => set((state) => ({
      map: { ...state.map, tokens: state.map.tokens.map((t) => (t.id === id ? { ...t, ...patch } : t)) },
    })),
    setMapScale: (scale) => withHistory((map) => mapFactory.setMapScale(map, scale)),
    setMeasurementMode: (mode) => withHistory((map) => mapFactory.setMeasurementMode(map, mode)),
    setMovementRules: (movement) => withHistory((map) => mapFactory.setMovementRules(map, movement)),
    setWorldMap: (worldMap) => withHistory((map) => mapFactory.setWorldMap(map, worldMap)),
    setTipoDeMapa: (tipo) => {
      // O mesmo tipo devolve o mesmo mapa: sem passo vazio no desfazer.
      if (mapFactory.setTipoDeMapa(get().map, tipo) === get().map) return
      withHistory((map) => mapFactory.setTipoDeMapa(map, tipo))
    },
    setRelevo: (ligado) => {
      // O mesmo valor devolve o mesmo mapa: sem passo vazio no desfazer.
      if (mapFactory.setRelevo(get().map, ligado) === get().map) return
      withHistory((map) => mapFactory.setRelevo(map, ligado))
    },
    riscarPenhasco: (traco) => {
      // Fase 4: o cadeado de Terreno segura o penhasco, como já segurava a textura e o barranco
      // (riscar e apagar). Nada riscado, nada no Ctrl+Z.
      if (terrenoBarrado()) return 'camada-travada'
      const { map, pisoAtivo } = get()
      // PISOS: o risco e a borracha mexem só nos riscos do piso em edição, e a
      // costa é a da terra que o relevo DESTE piso desenha (camadas à vista).
      const doPiso = mapaDoPiso(map, pisoAtivo)
      const antes = doPiso.penhascos ?? []
      // A mesma terra que o relevo desenha: fora do continente, sem as regiões de água.
      const naTerra = consultaDaTerra(regioesDaTerra(map, visibleRegions(doPiso.regions, map.hiddenLayers)))
      const { lista, resultado } = riscarPenhascoNaLista(antes, { ...traco, id: crypto.randomUUID() }, naTerra)
      if (lista !== antes) withHistory((m) => comPenhascos(m, comListaDoPiso(m.penhascos ?? [], lista, pisoAtivo)))
      return resultado
    },
    pintarTextura: (pincelada) => {
      if (terrenoBarrado()) return 'camada-travada'
      const { map, pisoAtivo } = get()
      if (pincelada.tipo === 'pincel' && !texturaNaCena(map, pincelada.textura)) {
        set({ texturaEscolhida: TEXTURA_ESCOLHIDA_PADRAO })
        return 'textura-ausente'
      }
      // As formas e os passos do piso em edição, como a tela os mostra: os de outro piso, ali embaixo, não contam.
      const doPiso = mapaDoPiso(map, pisoAtivo)
      const antes = doPiso.texturas ?? []
      // Pelo MAPA, não pela lista: no mapa v2 Desenhos é camada própria, fora de Anotações.
      const regioes = visibleRegions(doPiso.regions, map)
      const desenhos = visibleDrawings(doPiso.drawings, map)
      const passo: PinceladaDeTextura = { ...pincelada, id: crypto.randomUUID() }
      const { lista, resultado } = somarPincelada(antes, passo, (alvo) => caixaDoAlvo(alvo, regioes, desenhos))
      // O passo novo ganha o piso em edição no `withHistory` (`nascemNoPiso`).
      if (lista !== antes) withHistory((m) => comTexturas(m, comListaDoPiso(m.texturas ?? [], lista, pisoAtivo)))
      return resultado
    },
    encherComTextura: (ponto, esvaziar = false) => {
      if (terrenoBarrado()) return 'camada-travada'
      const { map, texturaEscolhida, texturaForca, pisoAtivo } = get()
      // Importada de outra cena (ou desfeita), textura de um pacote que saiu: o passo seria órfão — gravado e invisível.
      if (!esvaziar && !texturaNaCena(map, texturaEscolhida)) {
        set({ texturaEscolhida: TEXTURA_ESCOLHIDA_PADRAO })
        return 'textura-ausente'
      }
      // A forma é a que esta tela mostra: as paredes, as regiões e os desenhos do piso em edição, nas camadas à vista.
      const doPiso = mapaDoPiso(map, pisoAtivo)
      const regioes = visibleRegions(doPiso.regions, map)
      const desenhos = visibleDrawings(doPiso.drawings, map)
      const area = areaFechadaPorParedes({ ...doPiso, walls: visibleWalls(doPiso.walls, map) }, ponto)
      const alvo = alvoComParedes(regioes, desenhos, ponto, area, doPiso.grid)
      if (alvo === null) return 'fora-de-forma'
      // Contorno que a leitura do mapa salvo jogaria fora (a caverna de mil pilares): nada gravado, o clique avisa.
      if (alvo.tipo === 'area' && alvo.pontos.length > PONTOS_DA_AREA_MAX) return 'area-grande'
      const antes = doPiso.texturas ?? []
      const passo: PinceladaDeTextura = esvaziar
        ? { id: crypto.randomUUID(), tipo: 'esvaziar', alvo }
        : { id: crypto.randomUUID(), tipo: 'balde', textura: texturaEscolhida, forca: texturaForca, alvo }
      const { lista, resultado } = somarPincelada(antes, passo, (a) => caixaDoAlvo(a, regioes, desenhos))
      if (lista !== antes) withHistory((m) => comTexturas(m, comListaDoPiso(m.texturas ?? [], lista, pisoAtivo)))
      return resultado
    },
    importarTextura: (nome, imagem) => {
      const id = PREFIXO_IMPORTADA + crypto.randomUUID()
      withHistory((m) => comTexturasImportadas(m, [...(m.texturasImportadas ?? []), { id, nome: nomeDaTextura(nome), imagem }]))
      set({ texturaEscolhida: id, texturaModo: get().texturaModo === 'borracha' ? 'pincel' : get().texturaModo })
      return id
    },
    removerTexturaImportada: (id) => {
      if (semTexturaImportada(get().map, id) === get().map) return
      withHistory((m) => semTexturaImportada(m, id))
      if (get().texturaEscolhida === id) set({ texturaEscolhida: TEXTURA_ESCOLHIDA_PADRAO })
    },
    apagarTodasAsTexturas: () => {
      // PISOS: "todas" as que a tela mostra, as do piso em edição; as dos outros pisos ficam.
      const { map, pisoAtivo } = get()
      if ((mapaDoPiso(map, pisoAtivo).texturas ?? []).length === 0) return
      if (terrenoBarrado()) return
      withHistory((m) => comTexturas(m, comListaDoPiso(m.texturas ?? [], [], pisoAtivo)))
    },
    porAgua: (agua) => {
      if (aguaBarrada()) return
      const { pisoAtivo } = get()
      withHistory((m) => comAguas(m, [...(m.aguas ?? []), comPiso(agua, pisoAtivo)]))
    },
    mudarAgua: (id, mudanca, juntar) => {
      const antes = get().map.aguas ?? []
      if (!antes.some((a) => a.id === id)) return
      if (aguaBarrada()) return
      // LAVA (decisão do mestre de 15/11/2026): a água que vira lava passa a barrar a passagem, no mesmo passo do
      // desfazer (um Ctrl+Z volta a água e a chave juntas). Ele desliga no painel; a lava que volta a ser água fica como está.
      const viraLava = (a: Agua): boolean => mudanca.liquido === 'lava' && a.liquido !== 'lava'
      withHistory(
        (m) => comAguas(m, (m.aguas ?? []).map((a) => (a.id === id ? semCamposVazios({ ...a, ...mudanca, ...(viraLava(a) ? { barra: true as const } : {}) }) : a))),
        juntar === undefined ? undefined : `agua-${id}-${juntar}`,
      )
    },
    apagarItemDoTerreno: (item) => {
      const map = get().map
      switch (item.kind) {
        case 'carimbo': {
          const carimbo = carimboPorId(map.carimbos, item.id)
          if (carimbo === undefined || !carimboDestravado(carimbo)) return
          if (barradoPelaCamada(camadasTravadasDosItens(map, 'carimbo', [carimbo]))) return
          withHistory((m) => semCarimbos(m, new Set([item.id])))
          return
        }
        case 'agua':
          get().apagarAgua(item.id)
          return
        case 'barranco': {
          if (!(map.barranco?.riscos ?? []).some((r) => r.id === item.id)) return
          if (terrenoBarrado()) return
          withHistory((m) => semItensDoTerreno(m, new Set(), new Set([item.id])))
          return
        }
        case 'abismo':
          get().apagarAbismo(item.id)
          return
      }
    },
    porAbismo: (abismo) => {
      if (terrenoBarrado()) return
      const { pisoAtivo } = get()
      withHistory((m) => comAbismos(m, [...(m.abismos ?? []), comPiso(abismo, pisoAtivo)]))
    },
    mudarAbismo: (id, brilho) => {
      const antes = get().map.abismos ?? []
      const abismo = antes.find((a) => a.id === id)
      if (abismo === undefined || (abismo.brilho ?? null) === brilho) return
      if (terrenoBarrado()) return
      withHistory((m) =>
        comAbismos(
          m,
          (m.abismos ?? []).map((a) => {
            if (a.id !== id) return a
            const { brilho: _antes, ...resto } = a
            return brilho === null ? resto : { ...resto, brilho }
          }),
        ),
      )
    },
    apagarAbismo: (id) => {
      if (!(get().map.abismos ?? []).some((a) => a.id === id)) return
      if (terrenoBarrado()) return
      withHistory((m) => comAbismos(m, (m.abismos ?? []).filter((a) => a.id !== id)))
    },
    apagarAgua: (id) => {
      if (!(get().map.aguas ?? []).some((a) => a.id === id)) return
      if (aguaBarrada()) return
      withHistory((m) => comAguas(m, (m.aguas ?? []).filter((a) => a.id !== id)))
    },
    pintarNeblina: (pincelada) => {
      const { map, pisoAtivo } = get()
      const antes = mapaDoPiso(map, pisoAtivo).neblinaPintada ?? []
      // A densidade só vale para o pincel (a borracha só tira).
      const { densidade, ...resto } = pincelada
      const passo = { ...resto, id: crypto.randomUUID(), ...(resto.tipo === 'pincel' && densidade !== undefined ? { densidade } : {}) }
      // O teto conta o mapa todo (todos os pisos): é o que a leitura do arquivo aplica.
      const { lista, resultado } = somarPinceladaDeNeblina(antes, passo, (map.neblinaPintada ?? []).length)
      // Os passos novos (um, ou os pedaços de um traço longo) ganham o piso em edição; `nascemNoPiso` não conhece a neblina.
      if (lista !== antes) {
        const comOPiso = lista.map((p, i) => (i >= antes.length ? comPiso(p, pisoAtivo) : p))
        withHistory((m) => comNeblinaPintada(m, comListaDoPiso(m.neblinaPintada ?? [], comOPiso, pisoAtivo)))
      }
      return resultado
    },
    apagarTodaANeblinaPintada: () => {
      const { map, pisoAtivo } = get()
      if ((mapaDoPiso(map, pisoAtivo).neblinaPintada ?? []).length === 0) return
      withHistory((m) => comNeblinaPintada(m, comListaDoPiso(m.neblinaPintada ?? [], [], pisoAtivo)))
    },
    setNeblinaDoMapa: (neblina, juntar) => {
      // O mesmo valor devolve o mesmo mapa: sem passo vazio no desfazer.
      if (comNeblina(get().map, neblina) === get().map) return
      withHistory((map) => comNeblina(map, neblina), juntar === undefined ? undefined : `neblina-${juntar}`)
    },
    setParticulasDaCena: (efeito, quantidade) => {
      // AMBIENTE: fumaça e brasas moram na chave do Ambiente; `particulas` é derivado dela (`lib/ambiente.ts`).
      const mudanca: MudancaDoAmbiente = { [efeito]: quantidade === null ? null : { ligada: true, intensidade: INTENSIDADE_DA_QUANTIDADE[quantidade] } }
      if (comAmbiente(get().map, mudanca) === get().map) return
      withHistory((map) => comAmbiente(map, mudanca))
    },
    setAmbiente: (mudanca, juntar) => {
      // O mesmo valor devolve o mesmo mapa: sem passo vazio no desfazer.
      if (comAmbiente(get().map, mudanca) === get().map) return
      withHistory((map) => comAmbiente(map, mudanca), juntar === undefined ? undefined : `ambiente-${juntar}`)
    },
    pintarAmbiente: (pincelada) => {
      const { map, pisoAtivo } = get()
      const antes = mapaDoPiso(map, pisoAtivo).ambientePintado ?? []
      const passo = { ...pincelada, id: crypto.randomUUID() }
      // O teto conta o mapa todo (todos os pisos e efeitos): é o que a leitura do arquivo aplica.
      const { lista, resultado } = somarPinceladaDeAmbiente(antes, passo, (map.ambientePintado ?? []).length)
      if (lista !== antes) {
        const comOPiso = lista.map((p, i) => (i >= antes.length ? comPiso(p, pisoAtivo) : p))
        withHistory((m) => comAmbientePintado(m, comListaDoPiso(m.ambientePintado ?? [], comOPiso, pisoAtivo)))
      }
      return resultado
    },
    apagarTodoOAmbientePintado: (efeito) => {
      const { map, pisoAtivo } = get()
      const doPiso = mapaDoPiso(map, pisoAtivo).ambientePintado ?? []
      if (!temPincelDoEfeito(doPiso, efeito)) return
      const fica = doPiso.filter((p) => p.efeito !== efeito)
      withHistory((m) => comAmbientePintado(m, comListaDoPiso(m.ambientePintado ?? [], fica, pisoAtivo)))
    },
    carimbar: (novos) => {
      const { map } = get()
      const tipo = novos[0]?.tipo
      if (tipo === undefined) return 'carimbou'
      if (barradoPelaCamada(camadasTravadasDosItens(map, 'carimbo', novos))) return 'camada-travada'
      // Importado de outra cena (ou desfeito), carimbo de um pacote que saiu: o objeto seria órfão — gravado e invisível.
      if (novos.some((c) => !carimboNaCena(map, c.tipo))) {
        set(escolhaDoCarimbo(get(), CARIMBO_ESCOLHIDO_PADRAO))
        return 'tipo-ausente'
      }
      const antes = map.carimbos ?? []
      const cabem = novos.slice(0, Math.max(0, TETO_DE_CARIMBOS - antes.length))
      // "Os próximos barram a passagem" (Fase 6): o campo só existe ligado, como na ficha do carimbo.
      const entram = get().carimboBarra ? cabem.map((c): Carimbo => ({ ...c, barra: true })) : cabem
      if (entram.length > 0) withHistory((m) => comCarimbos(m, [...(m.carimbos ?? []), ...entram]))
      return entram.length < novos.length ? 'teto' : 'carimbou'
    },
    apagarCarimbos: (caminho, raio) => {
      // PISOS: a borracha alcança só os objetos do piso em edição.
      const { map, pisoAtivo } = get()
      const antes = mapaDoPiso(map, pisoAtivo).carimbos
      const sai = idsDebaixoDaBorracha(antes, caminho, raio)
      if (antes === undefined || sai.size === 0) return 'nada-a-apagar'
      // O de camada travada fica onde está (e avisa); o livre ao lado sai.
      const presos = antes.filter((c) => sai.has(c.id) && camadaTravadaDoItem(map, 'carimbo', c) !== null)
      barradoPelaCamada(camadasTravadasDosItens(map, 'carimbo', presos))
      if (presos.length === sai.size) return 'camada-travada'
      const ficam = new Set(presos.map((c) => c.id))
      withHistory((m) => comCarimbos(m, (m.carimbos ?? []).filter((c) => !sai.has(c.id) || ficam.has(c.id))))
      return 'apagou'
    },
    importarCarimbo: (nome, imagem) => {
      const id = PREFIXO_IMPORTADO + crypto.randomUUID()
      withHistory((m) => comCarimbosImportados(m, [...(m.carimbosImportados ?? []), { id, nome: nomeDoCarimbo(nome), imagem }]))
      set({ ...escolhaDoCarimbo(get(), id), carimboModo: 'carimbo' })
      return id
    },
    removerCarimboImportado: (id) => {
      if (semCarimboImportado(get().map, id) === get().map) return
      withHistory((m) => semCarimboImportado(m, id))
      if (get().carimboEscolhido === id) set(escolhaDoCarimbo(get(), CARIMBO_ESCOLHIDO_PADRAO))
    },
    mudarCarimbo: (id, mudanca, juntar) => {
      const { map } = get()
      const antes = carimboPorId(map.carimbos, id)
      if (antes === undefined) return
      // As chaves (cadeado, passagem, visão) sempre passam: é por elas que se destrava; o resto, só no destravado.
      if (!soAsChaves(mudanca) && !carimboDestravado(antes)) return
      if (barradoPelaCamada(camadasTravadasDosItens(map, 'carimbo', [antes]))) return
      if (comMudancaDoCarimbo(antes, mudanca) === antes) return
      withHistory(
        (m) => comCarimbos(m, (m.carimbos ?? []).map((c) => (c.id === id ? comMudancaDoCarimbo(c, mudanca) : c))),
        juntar === undefined ? undefined : `carimbo-${id}-${juntar}`,
      )
    },
    mudarCarimboLive: (id, mudanca) => set((state) => {
      const antes = carimboPorId(state.map.carimbos, id)
      if (antes === undefined || !carimboDestravado(antes)) return {}
      const depois = comMudancaDoCarimbo(antes, mudanca)
      // O mesmo tamanho e o mesmo giro (o ponteiro parado): nada muda, e nenhum render acorda.
      if (depois === antes) return {}
      return { map: comCarimbos(state.map, (state.map.carimbos ?? []).map((c) => (c.id === id ? depois : c))) }
    }),
    apagarTodosOsCarimbos: () => {
      const { map, pisoAtivo } = get()
      const doPiso = mapaDoPiso(map, pisoAtivo).carimbos ?? []
      if (doPiso.length === 0) return
      // Os de camada travada ficam (e avisam); sem nenhum livre, nada muda.
      const presos = doPiso.filter((c) => camadaTravadaDoItem(map, 'carimbo', c) !== null)
      barradoPelaCamada(camadasTravadasDosItens(map, 'carimbo', presos))
      if (presos.length === doPiso.length) return
      withHistory((m) => comCarimbos(m, comListaDoPiso(m.carimbos ?? [], presos, pisoAtivo)))
    },
    apagarTodosOsPenhascos: () => {
      const { map, pisoAtivo } = get()
      if ((mapaDoPiso(map, pisoAtivo).penhascos ?? []).length === 0) return
      if (terrenoBarrado()) return
      withHistory((m) => comPenhascos(m, comListaDoPiso(m.penhascos ?? [], [], pisoAtivo)))
    },
    mudarBarranco: (mudar) => {
      // O barranco mora preso em Terreno, como o penhasco e as texturas: Terreno travado recusa com o aviso.
      if (terrenoBarrado()) return false
      const { map, pisoAtivo } = get()
      const antes = barrancoOuVazio(map)
      const depois = mudar(antes, pisoAtivo)
      if (depois === antes) return false
      withHistory((m) => comBarranco(m, depois))
      return true
    },
    mudarAbismoPintado: (mudar) => {
      // O abismo pintado mora preso em Terreno, como o contornado e o barranco: Terreno travado recusa com o aviso.
      if (terrenoBarrado()) return false
      const { map, pisoAtivo } = get()
      const antes = abismoPintadoOuVazio(map)
      const depois = mudar(antes, pisoAtivo)
      if (depois === antes) return false
      withHistory((m) => comAbismoPintado(m, depois))
      return true
    },
    setNomesDosLugares: (ligado) => {
      // O mesmo valor devolve o mesmo mapa: sem passo vazio no desfazer.
      if (mapFactory.setNomesDosLugares(get().map, ligado) === get().map) return
      withHistory((map) => mapFactory.setNomesDosLugares(map, ligado))
    },
    setNuvens: (ligado) => {
      // O mesmo valor devolve o mesmo mapa: sem passo vazio no desfazer.
      if (mapFactory.setNuvens(get().map, ligado) === get().map) return
      withHistory((map) => mapFactory.setNuvens(map, ligado))
    },
    setCliqueParaAndar: (ligado) => {
      // O mesmo valor devolve o mesmo mapa: sem passo vazio no desfazer.
      if (comCliqueParaAndar(get().map, ligado) === get().map) return
      withHistory((map) => comCliqueParaAndar(map, ligado))
    },
    setArrivalText: (text) => {
      // O mesmo texto devolve o mesmo mapa: sem passo vazio no desfazer.
      if (setArrivalTextOnMap(get().map, text) === get().map) return
      withHistory((map) => setArrivalTextOnMap(map, text))
    },
    setOutdoor: (outdoor) => withHistory((map) => comCenaExterna(map, outdoor)),
    setPeriodoFixo: (periodo) => passoSeMudou((map) => comPeriodoFixo(map, periodo)),
    setAmbienteDaCena: (periodo, patch, typingKey) => passoSeMudou((map) => comAmbienteDoPeriodo(map, periodo, patch), typingKey),
    setAmbienteDaCenaLive: (periodo, patch) => {
      const map = get().map
      const next = comAmbienteDoPeriodo(map, periodo, patch)
      if (next !== map) set({ map: next })
    },
    setVisaoDoPeriodo: (periodo, casas) => passoSeMudou((map) => comVisaoDoPeriodo(map, periodo, casas), `ambiente:${periodo}:visao`),
    aplicarAtalhoDaNoite: (id) => passoSeMudou((map) => comAtalhoDaNoite(map, id)),
    voltarAoPadraoDoPeriodo: (periodo) => passoSeMudou((map) => semAjusteDoPeriodo(map, periodo)),
    setSceneFloor: (andar) => withHistory((map) => mapFactory.setSceneFloor(map, andar)),
    setSceneVisionCells: (cells) => withHistory((map) => mapFactory.setSceneVisionCells(map, cells)),
    setSceneDark: (dark) => {
      if (mapFactory.setSceneDark(get().map, dark) === get().map) return
      withHistory((map) => mapFactory.setSceneDark(map, dark))
    },
    setSceneOffFloor: (offFloor) => passoSeMudou((map) => mapFactory.setSceneOffFloor(map, offFloor)),
    setFaceRangeCells: (cells) => withHistory((map) => mapFactory.setFaceRangeCells(map, cells)),
    setTamanhoDaFichaAoEntrar: (tamanho) => passoSeMudou((map) => comTamanhoAoEntrar(map, tamanho)),
    setJumpscareDoMapa: (ligado) =>
      passoSeMudou((map) => {
        if (ligado === (map.semJumpscare !== true)) return map
        if (!ligado) return { ...map, semJumpscare: true }
        const { semJumpscare: _desligado, ...semCampo } = map
        return semCampo
      }),
    aplicarTamanhoDaCenaAsFichas: () => {
      const quantas = fichasForaDoPadrao(get().map)
      if (quantas > 0) withHistory(comFichasNoPadrao)
      return quantas
    },
    setScenarioLink: (value) => withHistory((map) => mapFactory.setScenarioLink(map, value)),
    setPropBarraPassagem: (id, barra) => passoSeMudou((map) => comBarraPassagemNoMapa(map, id, barra)),
    setPropTapaVisao: (id, tapa) => passoSeMudou((map) => comTapaVisaoNoMapa(map, id, tapa)),
    setPropMetalico: (id, metalico) => passoSeMudou((map) => comMetalicoNoMapa(map, id, metalico)),
    setPropLinkedPath: (id, path) => withHistory((map) => ({
      ...map,
      props: map.props.map((p) => (p.id === id ? { ...p, linkedMapPath: path } : p)),
    })),
    updateCurvePoint: (drawingId, index, x, y) => withHistory((map) => ({
      ...map,
      drawings: map.drawings.map((d) =>
        d.id === drawingId && d.kind === 'curve' ? { ...d, points: d.points.map((p, i) => i === index ? { x, y } : p) } : d,
      ),
    })),
    insertCurvePoint: (drawingId, afterIndex, x, y) => withHistory((map) => mapFactory.insertCurvePoint(map, drawingId, afterIndex, x, y)),
    removeCurvePoint: (drawingId, index) => {
      const before = get().map
      const after = mapFactory.removeCurvePoint(before, drawingId, index)
      if (after === before) return
      withHistory(() => after)
    },
    moveCurve: (drawingId, dx, dy) => withHistory((map) => mapFactory.moveCurve(map, drawingId, dx, dy)),
    updateCurvePointLive: (drawingId, index, x, y) => set((state) => ({
      map: {
        ...state.map,
        drawings: state.map.drawings.map((d) =>
          d.id === drawingId && d.kind === 'curve' ? { ...d, points: d.points.map((p, i) => i === index ? { x, y } : p) } : d,
        ),
      },
    })),
    moveCurveLive: (drawingId, dx, dy) => set((state) => ({ map: mapFactory.moveCurve(state.map, drawingId, dx, dy) })),
    updateDrawingKeyPointLive: (base, drawingId, keyIndex, x, y) => {
      const doInicio = base.drawings.find((d) => d.id === drawingId)
      if (doInicio === undefined || !editavelPorPontos(doInicio)) return
      const arrastado = arrastarPontoChave(doInicio, keyIndex, x, y)
      set((state) => {
        const map = trocarDesenhoPorPontos(state.map, drawingId, () => arrastado)
        return map === state.map ? {} : { map }
      })
    },
    insertDrawingKeyPoint: (drawingId, afterKeyIndex) => {
      const atual = get().map.drawings.find((d) => d.id === drawingId)
      if (atual === undefined || !editavelPorPontos(atual)) return null
      const inserido = inserirPontoChave(atual, afterKeyIndex)
      if (inserido === null) return null
      withHistory((map) => trocarDesenhoPorPontos(map, drawingId, () => inserido.desenho))
      return inserido.chave
    },
    removeDrawingKeyPoint: (drawingId, keyIndex) => {
      const atual = get().map.drawings.find((d) => d.id === drawingId)
      if (atual === undefined || !editavelPorPontos(atual)) return false
      const removido = removerPontoChave(atual, keyIndex)
      if (removido === null) return false
      withHistory((map) => trocarDesenhoPorPontos(map, drawingId, () => removido))
      return true
    },
    commitDragHistory: (before) => set((state) =>
      changedOnlyByPlayer(state.map, before) ? {} : { past: pushPast(state.past, withLaterPlayerChanges(before)), future: [] },
    ),
    applyPlayerChange: (transform) => {
      const prevMap = get().map
      const nextMap = transform(prevMap)
      if (nextMap === prevMap) return
      playerSeq += 1
      playerLog.push({ seq: playerSeq, transform })
      if (playerLog.length > PLAYER_LOG_CAP) playerLog = playerLog.slice(playerLog.length - PLAYER_LOG_CAP)
      playerSeqOfMap.set(nextMap, playerSeq)
      masterBaseOfMap.set(nextMap, masterBaseOfMap.get(prevMap) ?? prevMap)
      // A letra seguinte do mestre continua o mesmo passo, agora sobre o mapa com a mudança do jogador.
      if (typingEdit !== null && typingEdit.map === prevMap) typingEdit = { key: typingEdit.key, map: nextMap }
      // PISOS NA MESMA CENA: o jogador levou a ficha a outro piso pela escada.
      // O editor fica onde o mestre está; a ficha, agora invisível aqui, sai
      // da seleção — senão o Delete dele apagaria o que ele não vê. O pino
      // preso a ela (`presoA`) sobe junto, e o selecionado mora fora de `selection`.
      const { selection, selectedPinId, pisoAtivo } = get()
      const naTela = selecaoNoPiso(nextMap, pisoAtivo, selection)
      const pinoNaTela = pinoNoPiso(nextMap, pisoAtivo, selectedPinId)
      set((state) => ({
        map: nextMap,
        past: state.past.map(transform),
        future: state.future.map(transform),
        ...(naTela === selection ? {} : { selection: naTela }),
        ...(pinoNaTela === selectedPinId ? {} : { selectedPinId: pinoNaTela }),
      }))
    },
    updateLinePoint: (drawingId, endpoint, x, y) => {
      const before = get().map
      const after = mapFactory.updateLinePoint(before, drawingId, endpoint, x, y)
      if (after === before) return
      withHistory(() => after)
    },
    moveDrawing: (drawingId, dx, dy) => withHistory((map) => mapFactory.moveDrawing(map, drawingId, dx, dy)),
    moveTokenLive: (id, targetX, targetY, atravessar = false, muralha = SEM_MURALHA) => {
      const { map } = get()
      const token = map.tokens.find((t) => t.id === id)
      if (!token) return
      // Mesma colisão de antes — sem isto o token atravessaria parede durante
      // o arrasto e só "corrigiria" ao soltar. A diferença é que a recusa
      // agora FALA (ver moveTokenExplaining). Barrado, `next` volta pela
      // MESMA referência: o `set` nem acontece e nenhum render acorda.
      // Com o Ctrl do mestre a ficha vai direto: nada barra, nada avisa e a
      // porta não abre (ela atravessa, não empurra). Quem vai levado ou a
      // bordo segue a regra dele (`setTokenPosition`).
      // L7 (MUR): na batalha, a Muralha de pé (`muralha`, as casas que o canvas lê da cena) segura como a parede.
      const next = atravessar ? mapFactory.setTokenPosition(map, token.id, targetX, targetY) : moveTokenExplaining(map, token, targetX, targetY, muralha)
      if (next !== map) set({ map: next })
    },
    movePropLive: (id, x, y) => set((state) => ({ map: mapFactory.setPropPosition(state.map, id, x, y) })),
    cancelPropDragLive: (before) => set((state) => {
      const ids = new Set(before.props.map((p) => p.id))
      const selection = state.selection.filter((item) => item.kind !== 'prop' || ids.has(item.id))
      return { map: { ...state.map, props: before.props }, ...(selection.length === state.selection.length ? {} : { selection }) }
    }),
    moveWallLive: (wallId, dx, dy) => set((state) => ({ map: mapFactory.moveWall(state.map, wallId, dx, dy) })),
    moveRegionLive: (regionId, dx, dy) => set((state) => ({ map: mapFactory.moveRegion(state.map, regionId, dx, dy) })),
    moveStairLive: (id, dx, dy) => set((state) => ({ map: mapFactory.moveStair(state.map, id, dx, dy) })),
    moveDrawingLive: (drawingId, dx, dy) => set((state) => ({ map: mapFactory.moveDrawing(state.map, drawingId, dx, dy) })),
    updateLightIntensityLive: (id, intensity) => set((state) => ({
      map: { ...state.map, lights: state.map.lights.map((l) => (l.id === id ? { ...l, intensity } : l)) },
    })),
    setDrawingFillAlphaLive: (id, fillAlpha) => set((state) => ({
      map: { ...state.map, drawings: state.map.drawings.map((d) => (d.id === id && 'fillAlpha' in d ? { ...d, fillAlpha } : d)) },
    })),
    setRegionStrokeWidthForRegionLive: (id, strokeWidth) => set((state) => ({
      map: { ...state.map, regions: state.map.regions.map((r) => (r.id === id ? { ...r, strokeWidth } : r)) },
    })),
    moveSelectionLive: (dx, dy, andado) => set((state) =>
      isSelectionEmpty(state.selection)
        ? {}
        : { map: moverSelecaoNoArrasto(state.map, state.selection, dx, dy, andado) },
    ),
    moveSelectionBy: (dx, dy) => {
      const { map, selection } = get()
      if (isSelectionEmpty(selection) || barradoPeloGesto()) return
      const moved = moveAreaSelection(map, selectionToAreaSelection(selection), dx, dy)
      if (moved === map) return
      const after = reparentRooms(moved, movedRoomIds(moved, selection), map)
      withHistory(() => after)
    },
    alignSelection: (edge) => {
      const { map, selection } = get()
      const aligned = alignSelectionItems(map, selection, edge)
      if (aligned === map) return
      const after = reparentRooms(aligned, movedRoomIds(aligned, selection), map)
      withHistory(() => after)
    },
    distributeSelection: (axis) => {
      const { map, selection } = get()
      const distributed = distributeSelectionItems(map, selection, axis)
      if (distributed === map) return
      const after = reparentRooms(distributed, movedRoomIds(distributed, selection), map)
      withHistory(() => after)
    },
    updateTextLabel: (id, patch) => withHistory(
      (map) => ({
        ...map,
        drawings: map.drawings.map((d) =>
          d.id === id && d.kind === 'text' ? { ...d, ...patch } : d,
        ),
      }),
      // Só digitar agrupa; cor e tamanho continuam um passo por mudança.
      patch.text !== undefined && patch.color === undefined && patch.fontSize === undefined ? `text:${id}` : undefined,
    ),
    setTextFontFamily: (id, fontFamily) => withHistory((map) => ({
      ...map,
      drawings: map.drawings.map((d) =>
        d.id === id && d.kind === 'text' ? { ...d, fontFamily } : d,
      ),
    })),
    setDrawingFillAlpha: (id, fillAlpha) => withHistory((map) => ({
      ...map,
      drawings: map.drawings.map((d) => (d.id === id && 'fillAlpha' in d ? { ...d, fillAlpha } : d)),
    })),
    setDrawingColor: (id, color) => withHistory((map) => ({
      ...map,
      drawings: map.drawings.map((d) => (d.id === id ? { ...d, color } : d)),
    })),
    setDrawingColorLive: (id, color) => set((state) => ({
      map: { ...state.map, drawings: state.map.drawings.map((d) => (d.id === id ? { ...d, color } : d)) },
    })),
    setDrawingWidth: (id, width) => {
      if (!isValidDrawingWidth(width)) return
      withHistory((map) => ({
        ...map,
        drawings: map.drawings.map((d) => (d.id === id && d.kind !== 'text' ? { ...d, width } : d)),
      }))
    },
    setDrawingWidthLive: (id, width) => {
      if (!isValidDrawingWidth(width)) return
      set((state) => ({
        map: { ...state.map, drawings: state.map.drawings.map((d) => (d.id === id && d.kind !== 'text' ? { ...d, width } : d)) },
      }))
    },
    setParedesDoDesenho: (id, patch) => {
      const map = get().map
      // Opção que já estava assim (ou desenho que não aceita paredes): nem passo de desfazer.
      if (aplicarParedesDoDesenho(map, id, patch) === map) return
      withHistory((m) => aplicarParedesDoDesenho(m, id, patch), chaveDeArrastoDeCor(`paredes-do-desenho:${id}`, patch, ['cor']))
    },
    soltarParedesDoDesenho: (id) => {
      const map = get().map
      const solto = soltarParedesNoMapa(map, id, () => crypto.randomUUID())
      if (solto !== map) withHistory(() => solto)
    },
    setDrawingFilled: (id, filled) => withHistory((map) => ({
      ...map,
      drawings: map.drawings.map((d) => (d.id === id && 'filled' in d ? { ...d, filled } : d)),
    })),
    setDrawingCap: (id, cap) => withHistory((map) => ({
      ...map,
      drawings: map.drawings.map((d) =>
        d.id === id && (d.kind === 'line' || d.kind === 'freehand' || d.kind === 'curve') ? { ...d, cap } : d,
      ),
    })),
    setDrawingDash: (id, dash) => withHistory((map) => ({
      ...map,
      drawings: map.drawings.map((d) => (d.id === id && (d.kind === 'line' || d.kind === 'curve') ? { ...d, dash } : d)),
    })),
    convertDrawingToCurve: (id) => withHistory((map) => ({
      ...map,
      drawings: map.drawings.map((d) => (d.id === id ? convertLineToCurve(d) : d)),
    })),
    convertDrawingToLine: (id) => withHistory((map) => ({
      ...map,
      drawings: map.drawings.map((d) => (d.id === id ? convertCurveToLine(d) : d)),
    })),
    endireitarSelecionados: () => {
      const { map, selection } = get()
      const resultado = endireitarNoMapa(map, selection)
      // SALAS (17/11/2026): a sala selecionada, e a dona da parede de sala
      // selecionada, endireitam inteiras, no mesmo passo de desfazer das soltas.
      const salas = endireitarSalas(resultado.map, selection)
      if (salas.map !== map) withHistory(() => salas.map)
      // A parede de sala deixou de "ficar de fora": quem cuida dela é a sala.
      const ignorados = { ...resultado.ignorados, sala: 0, travados: resultado.ignorados.travados + salas.travadas }
      const aviso = avisoDoEndireitar(ignorados)
      if (aviso !== null) useToastStore.getState().push('info', aviso)
      return { alterados: resultado.alterados + salas.alteradas, ignorados }
    },
    loadMap: (map) => {
      typingEdit = null
      // Outro mapa começa no térreo: o piso em edição do anterior pode nem existir nele.
      // GRADE LEMBRA A ESCOLHA: o mapa que guarda os interruptores de grade os traz de volta (reabrir o mesmo mapa inclusive).
      const encaixe = map.encaixeNaGrade === undefined ? {} : { snapTargets: { ...map.encaixeNaGrade } }
      set({ map, ...SEM_ESCOLHA, past: [], future: [], pisoAtivo: 0, camadaDoPincelId: null, ...encaixe })
      // GUARDA DO FORMATO (08/12/2026): mapa gravado por versão mais nova abre, com o aviso (`lib/versaoDoFormato.ts`).
      const aviso = avisoDoFormato(map)
      // Aviso comum, sem prazo: quem decide que leu é a pessoa (não é erro: o mapa abriu).
      if (aviso !== null) useToastStore.getState().push('info', aviso, null)
    },
    undo: () => {
      const { past, map } = get()
      if (past.length === 0 || barradoPeloGesto()) return
      typingEdit = null
      const previous = comEncaixeDe(past[past.length - 1], map)
      set((state) => ({
        map: previous,
        past: state.past.slice(0, -1),
        future: [...state.future, map],
        ...selecaoDepoisDoHistorico(previous, state),
      }))
    },
    redo: () => {
      const { future, map } = get()
      if (future.length === 0 || barradoPeloGesto()) return
      typingEdit = null
      const next = comEncaixeDe(future[future.length - 1], map)
      set((state) => ({
        map: next,
        future: state.future.slice(0, -1),
        past: [...state.past, map],
        ...selecaoDepoisDoHistorico(next, state),
      }))
    },
  }
}))

// Todo mapa que vira o atual guarda quantas mudanças do jogador ele já tem — é
// o ponto de partida de `withLaterPlayerChanges` quando ele for o `before` de
// um gesto. Sempre sobrescreve: um snapshot que volta pelo Ctrl+Z, ou uma cena
// que volta ao editor, já traz tudo o que o jogador fez até agora (as mudanças
// dele passaram por `past`/`future`), e o número antigo faria o gesto seguinte
// reaplicar mudanças velhas — até de outra cena.
playerSeqOfMap.set(useMapStore.getState().map, playerSeq)
useMapStore.subscribe((state) => state.map, (map) => {
  playerSeqOfMap.set(map, playerSeq)
})

// TEXTURAS: a importada escolhida mora no mapa. Quando ela some — Ctrl+Z da
// importação, outra cena aberta, refazer, o mestre a remove —, a escolhida
// volta para a padrão; senão o próximo gesto gravaria um passo órfão (no
// arquivo e no desfazer, mas invisível) e nenhuma miniatura ficaria marcada.
useMapStore.subscribe((state) => state.map.texturasImportadas, () => {
  const { map, texturaEscolhida } = useMapStore.getState()
  if (!texturaNaCena(map, texturaEscolhida)) useMapStore.setState({ texturaEscolhida: TEXTURA_ESCOLHIDA_PADRAO })
})

// CARIMBOS: o mesmo cuidado com o importado escolhido — quando ele some do
// mapa (Ctrl+Z, outra cena, remover), a escolha volta para o pinheiro.
useMapStore.subscribe((state) => state.map.carimbosImportados, () => {
  const { map, carimboEscolhido } = useMapStore.getState()
  if (!carimboNaCena(map, carimboEscolhido)) useMapStore.setState(escolhaDoCarimbo(useMapStore.getState(), CARIMBO_ESCOLHIDO_PADRAO))
})

/** Última contagem de `selectAlignableUnitCount` e as referências de onde ela saiu. */
let lastAlignableCount: { map: MapData; selection: SelectionSet; count: number } | null = null

/**
 * Quantos blocos o painel "Alinhar e distribuir" deve contar: blocos que andam
 * inteiros, não entradas da seleção. O laço numa Sala sozinha põe 5 entradas
 * (a região e as 4 paredes), mas é 1 bloco — com `selection.length` o painel
 * mostraria botões clicáveis que não fazem nada. Seletor de número: o
 * componente só re-renderiza quando a contagem muda.
 *
 * O zustand reavalia o seletor a cada `set()` da store, inclusive o
 * `setCamera` de cada pointermove de pan e de cada evento de roda, e a conta
 * custa ~3 a 11 ms com 40 Salas selecionadas num mapa grande (a09-blocos).
 * Ela só depende de `map` e `selection`, que nunca mudam no lugar (toda ação
 * monta um objeto novo), então com as duas referências iguais vale a última.
 */
export function selectAlignableUnitCount(state: Pick<MapStoreState, 'map' | 'selection'>): number {
  const last = lastAlignableCount
  if (last !== null && last.map === state.map && last.selection === state.selection) return last.count
  const count = alignableUnitCount(state.map, state.selection)
  lastAlignableCount = { map: state.map, selection: state.selection, count }
  return count
}

/** Última resposta de `selectEndireitarMudaria` e as referências de onde ela saiu. */
let ultimoEndireitarMudaria: { map: MapData; selection: SelectionSet; mudaria: boolean } | null = null

/**
 * O botão "Endireitar" do painel aparece (`components/EndireitarControl.tsx`):
 * o clique mudaria alguma coisa na seleção (`lib/endireitar.ts` →
 * `endireitarMudariaAlgo`). Mesmo cuidado de `selectAlignableUnitCount`: o
 * zustand reavalia o seletor a cada `set()`, o `setCamera` do pan inclusive, e
 * a conta procura encostos no piso inteiro (~3,7 ms com uma linha torta num
 * mapa de 14 mil paredes). Ela só depende de `map` e `selection`, então com
 * as duas referências iguais vale a última resposta.
 */
export function selectEndireitarMudaria(state: Pick<MapStoreState, 'map' | 'selection'>): boolean {
  const ultimo = ultimoEndireitarMudaria
  if (ultimo !== null && ultimo.map === state.map && ultimo.selection === state.selection) return ultimo.mudaria
  // A sala torta da seleção (17/11/2026) também põe o botão no menu.
  const mudaria = endireitarMudariaAlgo(state.map, state.selection) || endireitarSalaMudariaAlgo(state.map, state.selection)
  ultimoEndireitarMudaria = { map: state.map, selection: state.selection, mudaria }
  return mudaria
}

/** O que a linha "Abrir para o corredor" do painel da Sala mostra, e de qual mapa e Sala saiu. */
interface AberturaNoPainel {
  map: MapData
  salaId: string
  corredores: number
  bloqueio: ReturnType<typeof bloqueioDaSala>
  /** Sem corredor nenhum e com parede encostando: o que acertar no desenho. */
  semCorredor: MotivoSemCorredor | null
}

/** Última resposta de `selectCorredoresParaAbrir` / `selectBloqueioParaAbrir` / `selectMotivoSemCorredor`. */
let ultimaAberturaNoPainel: AberturaNoPainel | null = null

/**
 * A conta e o motivo da linha "Abrir para o corredor" numa passada só, com a
 * última resposta guardada. Mesmo cuidado de `selectEndireitarMudaria`: o
 * zustand reavalia o seletor a cada `set()`, o `setCamera` do pan inclusive,
 * e a conta passa por toda parede do piso (`lib/abrirCorredor.ts`). Ela só
 * depende do mapa e da Sala, então com os dois iguais vale a última resposta;
 * quando o mapa muda a cada quadro (a Sala arrastada), o que segura o custo é
 * a lib medir contra a borda só as paredes perto dela.
 */
function aberturaNoPainel(map: MapData, salaId: string): AberturaNoPainel {
  const ultima = ultimaAberturaNoPainel
  if (ultima !== null && ultima.map === map && ultima.salaId === salaId) return ultima
  const sala = map.regions.find((r) => r.id === salaId)
  const corredores = corredoresDaSala(map, salaId).length
  const nova: AberturaNoPainel = {
    map,
    salaId,
    corredores,
    bloqueio: sala === undefined ? null : bloqueioDaSala(map, sala),
    // Com corredor a abrir o motivo seria `null` de qualquer jeito: a segunda
    // leitura da borda só acontece na Sala sem nada a abrir.
    semCorredor: corredores > 0 ? null : motivoSemCorredor(map, salaId),
  }
  ultimaAberturaNoPainel = nova
  return nova
}

/**
 * Quantos corredores o "Abrir para o corredor" ainda abre na Sala
 * (`components/RoomControls.tsx`): CORREDORES, par de linhas, e não paredes, e
 * só os que têm o que fazer — 0 faz a linha sumir. Conta também os que a Sala
 * travada ou secreta recusaria: aí a linha aparece desabilitada, com o motivo
 * (`selectBloqueioParaAbrir`). Seletor de número: o painel só re-renderiza
 * quando a conta muda.
 */
export function selectCorredoresParaAbrir(state: Pick<MapStoreState, 'map'>, salaId: string): number {
  return aberturaNoPainel(state.map, salaId).corredores
}

/** Por que a Sala não abriria para o corredor ('secreta' ou 'travada', `lib/abrirCorredor.bloqueioDaSala`), ou `null`. */
export function selectBloqueioParaAbrir(state: Pick<MapStoreState, 'map'>, salaId: string): ReturnType<typeof bloqueioDaSala> {
  return aberturaNoPainel(state.map, salaId).bloqueio
}

/**
 * Por que a Sala, com parede solta encostando, não tem corredor nenhum
 * (`lib/abrirCorredor.motivoSemCorredor`), ou `null`: com motivo, a linha
 * "Abrir para o corredor" aparece desabilitada e diz o que acertar no desenho;
 * sem motivo e sem conta, some.
 */
export function selectMotivoSemCorredor(state: Pick<MapStoreState, 'map'>, salaId: string): MotivoSemCorredor | null {
  return aberturaNoPainel(state.map, salaId).semCorredor
}

/**
 * O nome desta Sala sai na PÍLULA de "Nomes dos lugares", não na plaquinha:
 * a chave da cena está ligada e a Sala tem nome e polígono. A pílula não usa o
 * estilo do título (tamanho, cor, fundo, orientação), então o painel troca
 * esses controles por uma dica — senão eles mexeriam em nada na tela.
 */
export function selectNomeNaPilula(state: Pick<MapStoreState, 'map'>, salaId: string): boolean {
  if (!nomesDosLugaresLigados(state.map)) return false
  const sala = state.map.regions.find((r) => r.id === salaId)
  return sala !== undefined && temPilula(sala)
}

/** O pedaço da store que diz de onde veio o `map` atual. */
interface MapHistoryView {
  map: MapData
  past: readonly MapData[]
  future: readonly MapData[]
}

/**
 * Por que o `map` mudou entre `previous` e `state`: `'history'` quando ele é
 * o retrato do topo do desfazer (`undo`) ou do refazer (`redo`) de antes, e
 * `'edit'` para toda outra mudança (as ações nunca reaproveitam um retrato
 * guardado: sempre montam um mapa novo). `null` = o mapa não mudou.
 */
export function mapChangeCause(state: MapHistoryView, previous: MapHistoryView): 'edit' | 'history' | null {
  if (state.map === previous.map) return null
  const undone = previous.past[previous.past.length - 1]
  const redone = previous.future[previous.future.length - 1]
  return state.map === undone || state.map === redone ? 'history' : 'edit'
}
