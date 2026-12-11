import { create } from 'zustand'
import { subscribeWithSelector } from 'zustand/middleware'
import type { MapData, Wall, Light, Region, Token, Prop, FeitioDaParede, DoorKind, PinceladaDeTextura, Carimbo } from '../types/map'
import { aplicarParedesDoDesenho, sincronizarParedesDosDesenhos, soltarParedesDoDesenho as soltarParedesNoMapa } from '../lib/paredesPresas'
import * as perigo from '../lib/perigo'
import { adicionarDesafio, atualizarDesafio, removerDesafio } from '../lib/desafios'
import { comCliqueParaAndar } from '../lib/cliqueParaAndar'
import { comFichasNoPadrao, comTamanhoAoEntrar, fichasForaDoPadrao } from '../lib/tamanhoAoEntrar'
import { comBarraPassagemNoMapa, comTapaVisaoNoMapa } from '../lib/obstaculosDeObjeto'
import { comMetalicoNoMapa } from '../lib/metalDoMapa'
import type { Selection } from '../types/tools'
import { clampFloorPolygonSides } from '../lib/floorTool'
import { clampTamanhoDePincel } from '../lib/floorBlocks'
import { corDaCamada } from '../lib/camadasDoChao'
import { paintRevealBrush as paintRevealBrushOnMap } from '../lib/concealBrush'
import * as mapFactory from '../lib/mapFactory'
import { mudarMaterialDaEscada } from '../lib/materialDaEscada'
import { estiloDoMapa } from '../lib/estiloDoMapa'
import { MATERIAL_PADRAO } from '../texturas/paredes/catalogo'
import { areaFechadaPorParedes, inserirPinturaDeBalde } from '../lib/baldeDeTinta'
import { abrirVaoDosDoisLados, desabarParede as desabarParedeNoMapa, type CorteNaParede } from '../lib/abrirVao'
import { abrirSalaParaCorredores as abrirSalaParaCorredoresNoMapa, bloqueioDaSala, corredoresDaSala, motivoSemCorredor, type MotivoSemCorredor } from '../lib/abrirCorredor'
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
import { cloneEntity, cloneLightComAFicha, cloneLinkedWalls, cloneRoomDescendants, type CloneableEntity, type Offset } from '../lib/entityClone'
import { ancestorsOf, descendantsOf, subtreeIds } from '../lib/roomNesting'
import { roomRotationOf, rotationDelta } from '../lib/roomRotation'
import { canInteract } from '../lib/itemTransform'
import { pullLever } from '../lib/lever'
import { comAcesaEm, comAmbienteDoPeriodo, comAtalhoDaNoite, comCenaExterna, comPeriodoFixo, comVisaoDoPeriodo, semAjusteDoPeriodo } from '../lib/periodo'
import { applyPatrolOp, setPassosDoPonto, setPatrolConfig } from '../lib/npcPatrol'
import { nomesDosLugaresLigados, temPilula } from '../lib/nomesDosLugares'
import { toggleTokenCondition as toggleConditionOnMap } from '../lib/tokenConditions'
import { alternarCondicaoPropria, tirarCondicaoPropriaDasFichas, trocarCondicaoPropriaNasFichas } from '../lib/condicoesProprias'
import { mudarFichaNoMapa } from '../lib/prazoDaCondicao'
import { mapaComAsLigacoes } from '../lib/ligarFicha'
import { mapaComAura } from '../lib/auras'
import { mapaComFormaVisivel } from '../lib/formaVisivel'
import { attachCarried, carrierIdOf, releaseCarried } from '../lib/carry'
import { boardVehicle, leaveVehicle, setVehicleSeats as setVehicleSeatsOnMap, vehicleCarrying } from '../lib/vehicle'
import { advanceHazard as advanceHazardOnMap, setRoomHazard as setRoomHazardOnMap } from '../lib/hazards'
import { setSelectionSecret as setSelectionSecretOnMap } from '../lib/batchSecret'
import { setRegionTrigger as setRegionTriggerOnMap, setRegionTriggerRevealed as setRegionTriggerRevealedOnMap } from '../lib/areaTriggers'
import { setArrivalText as setArrivalTextOnMap } from '../lib/arrivalText'
import { advanceConveyors as advanceConveyorsOnMap, setRoomConveyor as setRoomConveyorOnMap } from '../lib/conveyors'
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
import { alignableUnitCount, alignSelectionItems, distributeSelectionItems } from '../lib/alignDistribute'
import {
  BARRANCO_SEGURA_A_FICHA_TEXT, BLOCKED_MOVE_TEXT, DOOR_OPENED_BY_MOVE_TEXT, MURALHA_SEGURA_A_FICHA_TEXT, PAREDE_TRAVADA_SEGURA_O_VAO_TEXT, SALA_SECRETA_SEGURA_O_VAO_TEXT, TOOL_CLUSTERS,
  avisoDaSalaQueNaoAbriu, avisoDoCorredorAberto, avisoDoEndireitar,
} from '../components/labels'
import { endireitarMudariaAlgo, endireitarNoMapa } from '../lib/endireitar'
import { endireitarSalaMudariaAlgo, planoDeEndireitarSala, regioesDaSelecao } from '../lib/alinhamento'
import { useToastStore, type ToastAction } from './toastStore'
import { avisoDoFormato } from '../lib/versaoDoFormato'
import { useFechaduraDoMestreStore } from './fechaduraDoMestreStore'
import { fechaduraParaOMestre } from '../net/fechaduraDoMestre'
import { mapaComPapel, mapaComPapelMudado, mapaSemPapel } from '../documentos/noMapa'
import { caminhosComMaterial } from '../lib/terrenoDoChao'
import { avisarCamadaOculta, avisarCamadaTravada } from '../lib/avisoCamadaTravada'
import { camadaTravada, camadaTravadaDoItem, camadasTravadasDosItens, gestoNoPino } from '../lib/camadas/trava'
import { contextoDeCamadas, type ContextoDeCamadas } from '../lib/camadas/consulta'
import { alternarOlhoDosJogadores, definirOpacidade } from '../lib/camadas/estado'
import * as modeloDeCamadas from '../lib/camadas/modelo'
import { avisoDoMover, moverParaCamada as moverItensParaCamada, MOTIVO_CAMADA_PADRAO, nomeDaCamada } from '../lib/camadas/mover'
import { avisarViradaParaV2 } from '../lib/camadas/avisoDaVirada'
import type { ItemPorTipo, TipoDeObjeto } from '../lib/camadas/padrao'
import type { Agua, CamadaId } from '../types/map'
import { CAMADA_DO_ABISMO, comAbismos } from '../lib/abismo'
import { abismoPintadoOuVazio, comAbismoPintado } from '../lib/abismoPintado'
import { eraseFromDrawing } from '../lib/eraseGeometry'
import { arrastarPontoChave, editavelPorPontos, inserirPontoChave, removerPontoChave, trocarDesenhoPorPontos } from '../lib/pontosChave'
import { visibleRegions, visibleDrawings, visibleWalls } from '../lib/layers'
import { comPenhascos, riscarPenhasco as riscarPenhascoNaLista } from '../lib/penhasco'
import { barrancoOuVazio, comBarranco, ehParedeDoBarranco, paredesParaAndar } from '../lib/barranco'
import type { Casa } from '../lib/batalha/area'
import { ehParedeDaMuralha, paredesDaMuralhaNoMapa } from '../lib/batalha/zona'
import { comTemaDoAndar, comTemaDoAndarEmTodos } from '../lib/temasDoAmbiente'
import { comTexturas, comTexturasImportadas, FORCA_MAX, FORCA_MIN, FORCA_PADRAO, limitar, nomeDaTextura, PONTOS_DA_AREA_MAX, PREFIXO_IMPORTADA, salasPorCimaDasTexturas, semTexturaImportada, somarPincelada, TAMANHO_DO_PINCEL_MAX, TAMANHO_DO_PINCEL_MIN, TAMANHO_DO_PINCEL_PADRAO } from '../lib/texturas'
import { comNeblina, comNeblinaPintada, somarPinceladaDeNeblina } from '../lib/neblina'
import { comAguas, semCamposVazios } from '../lib/agua/dados'
import { CAMADA_DA_AGUA, CAMADA_DO_BARRANCO, semItensDoTerreno } from '../lib/terrenoNaSelecao'
import { isStairPin, stairMouth, stairPinOf } from '../lib/stairTravel'
import { INTENSIDADE_DA_QUANTIDADE, comAmbiente, comAmbientePintado, somarPinceladaDeAmbiente, temPincelDoEfeito, type MudancaDoAmbiente } from '../lib/ambiente'
import { alvoComParedes, caixaDoAlvo } from '../lib/baldeDeTextura'
import { texturaDoCatalogo } from '../texturas/catalogo'
import { comCarimbos, comCarimbosImportados, ehTipoImportado, DENSIDADE_MAX, DENSIDADE_MIN, DENSIDADE_PADRAO, ESPACO_DO_TRACO_MAX, ESPACO_DO_TRACO_MIN, idsDebaixoDaBorracha, LARGURA_DO_SPRAY_MAX, LARGURA_DO_SPRAY_MIN, LARGURA_DO_SPRAY_PADRAO, limitar as limitarCarimbo, nomeDoCarimbo, PREFIXO_IMPORTADO, semCarimboImportado, semCarimbos, carimboPorId, carimboDestravado, comMudancaDoCarimbo, soAsChaves, TAMANHO_DO_CARIMBO_MAX, TAMANHO_DO_CARIMBO_MIN, TAMANHO_DO_CARIMBO_PADRAO, TETO_DE_CARIMBOS, type ModoDoCarimbo } from '../lib/carimbos'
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
import type { MapStoreState } from './mapa/estado'
import { type AndadoNoArrasto } from './mapa/acoesDaCena'
export type { AndadoNoArrasto } from './mapa/acoesDaCena'
export type { MapClipboard } from './mapa/estadoDoEditor'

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
