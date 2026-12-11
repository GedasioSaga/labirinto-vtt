import { create } from 'zustand'
import { subscribeWithSelector } from 'zustand/middleware'
import type { MapData, Prop, PinceladaDeTextura, Carimbo } from '../types/map'
import { aplicarParedesDoDesenho, sincronizarParedesDosDesenhos, soltarParedesDoDesenho as soltarParedesNoMapa } from '../lib/paredesPresas'
import * as perigo from '../lib/perigo'
import { adicionarDesafio, atualizarDesafio, removerDesafio } from '../lib/desafios'
import { comCliqueParaAndar } from '../lib/cliqueParaAndar'
import { comFichasNoPadrao, comTamanhoAoEntrar, fichasForaDoPadrao } from '../lib/tamanhoAoEntrar'
import { comBarraPassagemNoMapa, comTapaVisaoNoMapa } from '../lib/obstaculosDeObjeto'
import { comMetalicoNoMapa } from '../lib/metalDoMapa'
import { clampFloorPolygonSides } from '../lib/floorTool'
import { clampTamanhoDePincel } from '../lib/floorBlocks'
import { corDaCamada } from '../lib/camadasDoChao'
import { paintRevealBrush as paintRevealBrushOnMap } from '../lib/concealBrush'
import * as mapFactory from '../lib/mapFactory'
import { mudarMaterialDaEscada } from '../lib/materialDaEscada'
import { MATERIAL_PADRAO } from '../texturas/paredes/catalogo'
import { areaFechadaPorParedes, inserirPinturaDeBalde } from '../lib/baldeDeTinta'
import { abrirVaoDosDoisLados, desabarParede as desabarParedeNoMapa, type CorteNaParede } from '../lib/abrirVao'
import { abrirSalaParaCorredores as abrirSalaParaCorredoresNoMapa, bloqueioDaSala } from '../lib/abrirCorredor'
import { comAlturaDoPiso, comEscadaNosPisos, comFichaNoPiso, comListaDoPiso, comPiso, comSelecaoNoPiso, ehPiso, mapaDoPiso, nascemNoPiso, pisoDe, type ItemParaPiso } from '../lib/pisos'
import { pinoNoPiso, selecaoNoPiso } from '../lib/pisoEmEdicao'
import { trocarFormaDoItem as trocarForma } from '../lib/itemNoMapa'
import { apagarNaCamada, avisoDaRecusa, encherNaCamada, pintarNaCamada, type ResultadoNaCamada } from '../lib/camadasDoPincel'
import { linkDrawnWallToRoom } from '../lib/roomLink'
import { amarrarAoEstado as amarrarNoMapa } from '../lib/estadoDoMundo'
import { comRotina } from '../lib/rotinaDoNpc'
import { chaveDeArrastoDeCor } from '../lib/historicoDeCor'
// Onda 3, item 13 (Frente A) — clonagem pura por tipo de entidade, usada por
// `duplicateSelected` (Ctrl+D) e `insertClonedEntityLive` (Alt+arrastar, ver
// pixi/PixiCanvas.tsx).
import { cloneLinkedWalls, cloneRoomDescendants } from '../lib/entityClone'
import { roomRotationOf, rotationDelta } from '../lib/roomRotation'
import { canInteract } from '../lib/itemTransform'
import { pullLever } from '../lib/lever'
import { comAcesaEm, comAmbienteDoPeriodo, comAtalhoDaNoite, comCenaExterna, comPeriodoFixo, comVisaoDoPeriodo, semAjusteDoPeriodo } from '../lib/periodo'
import { applyPatrolOp, setPassosDoPonto, setPatrolConfig } from '../lib/npcPatrol'
import { toggleTokenCondition as toggleConditionOnMap } from '../lib/tokenConditions'
import { alternarCondicaoPropria, tirarCondicaoPropriaDasFichas, trocarCondicaoPropriaNasFichas } from '../lib/condicoesProprias'
import { mudarFichaNoMapa } from '../lib/prazoDaCondicao'
import { mapaComAsLigacoes } from '../lib/ligarFicha'
import { mapaComAura } from '../lib/auras'
import { mapaComFormaVisivel } from '../lib/formaVisivel'
import { attachCarried, releaseCarried } from '../lib/carry'
import { boardVehicle, leaveVehicle, setVehicleSeats as setVehicleSeatsOnMap, vehicleCarrying } from '../lib/vehicle'
import { advanceHazard as advanceHazardOnMap, setRoomHazard as setRoomHazardOnMap } from '../lib/hazards'
import { setSelectionSecret as setSelectionSecretOnMap } from '../lib/batchSecret'
import { setRegionTrigger as setRegionTriggerOnMap, setRegionTriggerRevealed as setRegionTriggerRevealedOnMap } from '../lib/areaTriggers'
import { setArrivalText as setArrivalTextOnMap } from '../lib/arrivalText'
import { advanceConveyors as advanceConveyorsOnMap, setRoomConveyor as setRoomConveyorOnMap } from '../lib/conveyors'
import { setPinCabin as setPinCabinOnMap } from '../lib/cabins'

/** Ferramentas que criam Sala: mantêm o "Criar sala dentro" armado. */
const ROOM_TOOLS: ReadonlySet<string> = new Set(['room', 'roomCircle', 'roomPolygon', 'roomFree'])
import { DEFAULT_PATH_WIDTH_CELLS, DEFAULT_TEXT_FONT_FAMILY, clampPathWidthCells, convertLineToCurve, convertCurveToLine } from '../lib/drawingFactory'
import { moveAreaSelection, areaSelectionBounds } from '../lib/areaSelection'
import { groupItems, NO_GROUPS, ungroupItems, type ItemGroups } from '../lib/itemGroups'
import { comGrupos } from '../lib/gruposSalvos'
import { alignSelectionItems, distributeSelectionItems } from '../lib/alignDistribute'
import { PAREDE_TRAVADA_SEGURA_O_VAO_TEXT, SALA_SECRETA_SEGURA_O_VAO_TEXT, TOOL_CLUSTERS, avisoDaSalaQueNaoAbriu, avisoDoCorredorAberto, avisoDoEndireitar } from '../components/labels'
import { endireitarNoMapa } from '../lib/endireitar'
import { useToastStore } from './toastStore'
import { avisoDoFormato } from '../lib/versaoDoFormato'
import { mapaComPapel, mapaComPapelMudado, mapaSemPapel } from '../documentos/noMapa'
import { caminhosComMaterial } from '../lib/terrenoDoChao'
import { avisarCamadaOculta, avisarCamadaTravada } from '../lib/avisoCamadaTravada'
import { camadaTravada, camadaTravadaDoItem, camadasTravadasDosItens } from '../lib/camadas/trava'
import { contextoDeCamadas } from '../lib/camadas/consulta'
import { alternarOlhoDosJogadores, definirOpacidade } from '../lib/camadas/estado'
import * as modeloDeCamadas from '../lib/camadas/modelo'
import { avisoDoMover, moverParaCamada as moverItensParaCamada, MOTIVO_CAMADA_PADRAO, nomeDaCamada } from '../lib/camadas/mover'
import { avisarViradaParaV2 } from '../lib/camadas/avisoDaVirada'
import type { Agua, CamadaId } from '../types/map'
import { comAbismos } from '../lib/abismo'
import { abismoPintadoOuVazio, comAbismoPintado } from '../lib/abismoPintado'
import { eraseFromDrawing } from '../lib/eraseGeometry'
import { arrastarPontoChave, editavelPorPontos, inserirPontoChave, removerPontoChave, trocarDesenhoPorPontos } from '../lib/pontosChave'
import { visibleRegions, visibleDrawings, visibleWalls } from '../lib/layers'
import { comPenhascos, riscarPenhasco as riscarPenhascoNaLista } from '../lib/penhasco'
import { barrancoOuVazio, comBarranco } from '../lib/barranco'
import { comTemaDoAndar, comTemaDoAndarEmTodos } from '../lib/temasDoAmbiente'
import { comTexturas, comTexturasImportadas, FORCA_MAX, FORCA_MIN, FORCA_PADRAO, limitar, nomeDaTextura, PONTOS_DA_AREA_MAX, PREFIXO_IMPORTADA, salasPorCimaDasTexturas, semTexturaImportada, somarPincelada, TAMANHO_DO_PINCEL_MAX, TAMANHO_DO_PINCEL_MIN, TAMANHO_DO_PINCEL_PADRAO } from '../lib/texturas'
import { comNeblina, comNeblinaPintada, somarPinceladaDeNeblina } from '../lib/neblina'
import { comAguas, semCamposVazios } from '../lib/agua/dados'
import { CAMADA_DA_AGUA, semItensDoTerreno } from '../lib/terrenoNaSelecao'
import { INTENSIDADE_DA_QUANTIDADE, comAmbiente, comAmbientePintado, somarPinceladaDeAmbiente, temPincelDoEfeito, type MudancaDoAmbiente } from '../lib/ambiente'
import { alvoComParedes, caixaDoAlvo } from '../lib/baldeDeTextura'
import { comCarimbos, comCarimbosImportados, DENSIDADE_MAX, DENSIDADE_MIN, DENSIDADE_PADRAO, idsDebaixoDaBorracha, LARGURA_DO_SPRAY_MAX, LARGURA_DO_SPRAY_MIN, LARGURA_DO_SPRAY_PADRAO, limitar as limitarCarimbo, nomeDoCarimbo, PREFIXO_IMPORTADO, semCarimboImportado, semCarimbos, carimboPorId, carimboDestravado, comMudancaDoCarimbo, soAsChaves, TAMANHO_DO_CARIMBO_MAX, TAMANHO_DO_CARIMBO_MIN, TAMANHO_DO_CARIMBO_PADRAO, TETO_DE_CARIMBOS } from '../lib/carimbos'
import { consultaDaTerra, regioesDaTerra } from '../lib/relevo'
// Onda 4, item 24 (Frente C) — modelo canônico de seleção. `selection` do
// store deixa de ser `Selection | null` (um item) + `areaSelection` (campo
// paralelo) e vira UM `SelectionSet` só — ver CONTRATO no topo de
// selectionModel.ts.
import { EMPTY_SELECTION, selectionOfItem, selectionToAreaSelection, isSelectionEmpty, selectionFromItems, toggleSelectionItem } from '../lib/selectionModel'
import type { MapStoreState } from './mapa/estado'
import { chaveDoArrastoDoPino, pushPast } from './mapa/historico'
import { barradoPeloGesto } from './mapa/gesto'
import { GROUP_CREATED_TEXT, GROUP_NEEDS_TWO_TEXT, GROUP_UNDONE_TEXT, PORTA_TIRADA_TEXT, UNGROUP_NOTHING_TEXT, DOOR_LENGTH_BY_KIND } from './mapa/textos'
import { TEXTURA_ESCOLHIDA_PADRAO, texturaNaCena, comFeitioDaFerramenta, comMaterialDaFerramenta, CARIMBO_ESCOLHIDO_PADRAO, espacoDoTraco, espacoDoTracoDe, escolhaDoCarimbo, carimboNaCena, isValidDrawingWidth } from './mapa/escolhasDasFerramentas'
import { emOrdemDeQuemLeva, SEM_MURALHA, moveTokenExplaining } from './mapa/moverFicha'
import { selecaoDepoisDoHistorico, selecaoQueSobra, SEM_ESCOLHA, escolhaNoPainel, selecaoNoPainel, conjuntoDoShift, movedRoomIds, selectionBounds } from './mapa/selecao'
import { comGruposEspelhados, moverSelecaoNoArrasto, reparentRooms, settleRoomRotation, comEncaixeDe, endireitarSalas, semCampoAgua } from './mapa/ajudantes'
import { addClonedEntity, COPIA_NO_TETO_DE_CARIMBOS_TEXT, ESCADA_COLADA_SEM_LIGACAO_TEXT, type FicouDeFora, snapOffsetToGrid, cloneSelectionInto } from './mapa/copias'
export { selectAlignableUnitCount, selectEndireitarMudaria, selectCorredoresParaAbrir, selectBloqueioParaAbrir, selectMotivoSemCorredor, selectNomeNaPilula, mapChangeCause } from './mapa/seletores'
export { COPIA_NO_TETO_DE_CARIMBOS_TEXT, ESCADA_COLADA_SEM_LIGACAO_TEXT } from './mapa/copias'
export { SEM_ESCOLHA } from './mapa/selecao'
export { DOOR_COM_FECHADURA_TEXT } from './mapa/moverFicha'
export { GROUP_CREATED_TEXT, GROUP_NEEDS_TWO_TEXT, GROUP_UNDONE_TEXT, PORTA_TIRADA_TEXT, UNGROUP_NOTHING_TEXT, DOOR_LENGTH_BY_KIND } from './mapa/textos'
export { ligarSinalDeGesto, GESTO_EM_CURSO_TEXT, barradoPeloGesto } from './mapa/gesto'
export { pushPast } from './mapa/historico'
export type { AndadoNoArrasto } from './mapa/acoesDaCena'
export type { MapClipboard } from './mapa/estadoDoEditor'






























const initialMap = mapFactory.createEmptyMap('map_local', 'Mapa sem título', 30, 20, 64)




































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













