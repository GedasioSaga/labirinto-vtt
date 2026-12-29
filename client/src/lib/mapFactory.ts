import type {
  MapData, Light, Token, CamadaId, GridSettings, MapScale, MeasurementMode, FloorPiece, FloorStyle, MapLine, MapMarker, MapFrame, RoomMeta,
  MovementRules, SceneFloor, NivelAlerta,
} from '../types/map'
import type { Point } from '../pixi/world'
import { alternarCadeado, alternarOlhoDoMestre } from './camadas/estado'
import { estiloDoMapa, type EstiloVisual } from './estiloDoMapa'
import { alertaDaCena, limitarFaccao } from './faccoes'
import { MODELO_PADRAO_DO_TETO, corDaPaleta, corDoTetoOuPadrao, corDoTetoValida, corPadraoDoModelo, type ModeloDoTeto } from './telhado/paletas'
import { defaultMeasurementModeForShape } from './measurement'
import { faceRangeCellsOrNull } from './tokenVulto'
import { foraDoChaoLivre, type OffFloor } from './offFloor'
import { moveBlocos, type Bloco } from './floorBlocks'
import { apagarBlocosDoChao } from './floorTool'
import { DEFAULT_FLOOR_STYLE } from './mapFile'
import { withoutAttachment } from './lightAttachment'
import { carryAttachedPins, carryPinsByTokenSteps } from './pinAttach'
import { carrierIdOf, followStep } from './carry'
import { mapaDoPiso, pisoDe } from './pisos'
import { leaveVehicle, moveTokenWithVehicle, passengerIdsOf } from './vehicle'
import { withRoomLabelStyle, type RoomLabelStylePatch } from './roomLabelStyle'
import { relevoLigado } from './relevo'
import { nomesDosLugaresLigados } from './nomesDosLugares'
import { nuvensLigadas } from './nuvens'
import { isContinente } from './marcadorDeContinente'
import { drawingBoundingBox } from './objectTransform'
export {
  setWallDoor, portaSozinhaNaSelecao, setWallDoorKind, MIN_DOOR_LENGTH, resizeDoorEnd, tirarPorta, setDoorLocked, setDoorSecret, setDoorOpensFrom,
  setDoorSemEspiar, revealSecretPassage, addDoorOnWall, addOpeningOnWall,
} from './fabricaDoMapa/portas'
export {
  addRegion, removeRegion, addRoom, updateRegionPoint, insertRegionPoint, removeRegionPoint, linkRegionWalls, smoothRegion, reparentRoom, moveRegion,
  rotateRegion, alignQuarterTurnToGrid, normalizeRectRoomOrder, resizeRoomDimensions, resizeRoomCornerLive, pecasDaPlantaDaCasa,
} from './fabricaDoMapa/salas'
export type { PivoDoGiro } from './fabricaDoMapa/salas'
export {
  addProp, removeProp, reordenarObjetos, setPropPosition, setPropLayer, trocarTipoDoMovel, trocarVistaDoMovel, trocarFormaDoTapete,
  trocarFormaDosPratos, trocarFogoDoMovel, trocarFormaDaPilha, trocarFormaDoChafariz, trocarAguaDoChafariz, trocarVentoDoMovel, trocarFormaDoMoinho,
  trocarFormaDaPonte, trocarNeveDaMontanha, trocarPintura, trocarFormaDaCova, trocarVersaoDoMovel, trocarTamanhoDoFogo, setCurvaDaCerca,
  setAparenciaDoMovel, definirVistaDosMoveis, definirTresQuartosDosMoveis,
} from './fabricaDoMapa/objetos'
export type { LadoDaPilha } from './fabricaDoMapa/objetos'
export {
  addWall, removeWall, updateWallPoint, comPontasMovidas, moveWall, setWallKindForWall, setWallThicknessForWall, setWallLineStyleForWall, setWallJanela, definirGrade, definirJanelaDePerto, comAlturaDaParede,
  definirFeitioDaParede, definirMaterialDaParede, setWallPassagem, setWallColor,
  portaTemParedeEmVolta,
} from './fabricaDoMapa/paredes'
export {
  addDrawing, removeDrawing, replaceDrawingWithMany, updateLinePoint, insertCurvePoint, removeCurvePoint, moveCurve, moveDrawing,
  resizeDrawingCornerLive, resizePropCornerLive, resizeCircleDrawingRadiusLive,
} from './fabricaDoMapa/desenhos'
export {
  addStair, removeStair, moveStair, updateStairPoint, setStairDirection, setStairShape, setStairStepWidth, setStairGeometry, setStairLength,
  setStairCurve, rotateStair, updateStairTransicao, mudarFeitioDaEscada,
} from './fabricaDoMapa/escadas'
export type { StairGeometry } from './fabricaDoMapa/escadas'
export {
  buildPin, addPin, updatePin, setPinPosition, removePin, DEFAULT_CONCEAL_ZONE_NAME, buildConcealZoneFromDraft, addConcealZone, updateConcealZone,
  removeConcealZone,
} from './fabricaDoMapa/pinos'

/**
 * Mapa novo nasce COM grade (qualidade de vida 26/11: o mapa sem grade abria
 * como um retângulo cinza liso, sem referência das casas). Antes nascia sem,
 * no estilo minimapa do Resident Evil; desligar continua a um clique no painel
 * Mapa. Mapa salvo continua com o `showGrid` dele (arquivo sem o campo abre
 * com grade, mapFile.ts).
 *
 * Exportada porque a tela de criação (screens/NewDungeonMap.tsx) precisa do
 * MESMO valor para o interruptor "Mostrar grade" nascer no estado em que o mapa
 * nasce. Repetir o literal lá seria um segundo lugar onde a tela e o mapa podem
 * divergir sem ninguém perceber — foi exatamente assim que a prévia passou a
 * prometer uma grade que o editor não desenhava.
 */
export const NEW_MAP_SHOW_GRID = true

export function createEmptyMap(id: string, name: string, width: number, height: number, grid: number): MapData {
  return {
    id,
    name,
    width,
    height,
    grid,
    gridShape: 'square',
    showGrid: NEW_MAP_SHOW_GRID,
    // Grade do mapa novo quando o usuário ligar: preto translúcido aparece
    // sobre o chão marrom e sobre o fundo escuro (a grade de fora do piso usa
    // outra cor no PixiCanvas). Diverge DE PROPÓSITO do default que
    // deserializeMap (mapFile.ts) aplica a mapa antigo sem gridSettings.
    gridSettings: { color: '#000000', opacity: 0.25, lineWidth: 1, lineStyle: 'solid' },
    background: { type: 'color', src: '#2b2b2b' },
    walls: [],
    lights: [],
    regions: [],
    tokens: [],
    props: [],
    stairs: [],
    drawings: [],
    floor: [],
    floorStyle: { ...DEFAULT_FLOOR_STYLE },
    lines: [],
    markers: [],
    concealZones: [],
    pins: [],
    frame: null,
    fog: { mode: 'none', revealed: [] },
    hiddenLayers: [],
    lockedLayers: [],
    // Metros para mapa novo; mapa salvo sem scale continua em pés (mapFile.ts).
    scale: { unitsPerCell: 1.5, unit: 'm', precision: 1 },
    measurementMode: 'chessboard',
    ownerId: null,
    scenarioLink: null,
  }
}

export function addFloorPiece(map: MapData, piece: FloorPiece): MapData {
  return { ...map, floor: [...map.floor, piece] }
}

/** Várias peças de uma vez, na ordem dada — "Chão a partir da imagem" vira 1 undo, não N. */
export function addFloorPieces(map: MapData, pieces: FloorPiece[]): MapData {
  if (pieces.length === 0) return map
  return { ...map, floor: [...map.floor, ...pieces] }
}

export function updateFloorPiece(map: MapData, pieceId: string, patch: Partial<Omit<FloorPiece, 'id'>>): MapData {
  if (!map.floor.some((piece) => piece.id === pieceId)) return map
  return { ...map, floor: map.floor.map((piece) => (piece.id === pieceId ? { ...piece, ...patch } : piece)) }
}

export function removeFloorPiece(map: MapData, pieceId: string): MapData {
  if (!map.floor.some((piece) => piece.id === pieceId)) return map
  return { ...map, floor: map.floor.filter((piece) => piece.id !== pieceId) }
}

/** Move a peça `delta` posições na ordem de aplicação (negativo = mais cedo). */
export function reorderFloorPiece(map: MapData, pieceId: string, delta: number): MapData {
  const from = map.floor.findIndex((piece) => piece.id === pieceId)
  if (from < 0) return map
  const to = Math.max(0, Math.min(map.floor.length - 1, from + delta))
  if (to === from) return map
  const floor = [...map.floor]
  const [piece] = floor.splice(from, 1)
  floor.splice(to, 0, piece)
  return { ...map, floor }
}

export function moveFloorPiece(map: MapData, pieceId: string, dx: number, dy: number): MapData {
  const piece = map.floor.find((p) => p.id === pieceId)
  // Peça travada não sai do lugar (pedido de 28/09/2026), venha o arrasto de onde vier.
  if (!piece || piece.locked) return map
  const { shape } = piece
  const moved: FloorPiece['shape'] =
    shape.kind === 'corridor'
      ? { ...shape, points: shape.points.map((p) => ({ ...p, x: p.x + dx, y: p.y + dy })) }
      : shape.kind === 'poly'
        ? { ...shape, points: shape.points.map((p) => ({ x: p.x + dx, y: p.y + dy })) }
        : // Blocos andam em célula inteira — sair da grade é perder a única
          // promessa da forma (ver `moveBlocos`).
          shape.kind === 'blocos'
          ? moveBlocos(shape, dx, dy)
          : { ...shape, cx: shape.cx + dx, cy: shape.cy + dy }
  // Blocos com passo menor que meia célula não saem do lugar: o MESMO mapa, e
  // a seta ou o arrasto do conjunto não gastam passo vazio no desfazer.
  return moved === shape ? map : updateFloorPiece(map, pieceId, { shape: moved })
}

/**
 * Botão direito do pincel de blocos: apaga as células do chão numa entrada de
 * histórico só. Devolve o MESMO mapa quando o gesto não apagou nada — aí o
 * chamador não empurra um Ctrl+Z vazio (ver `apagarBlocosDoChao`).
 */
export function eraseFloorBlocks(map: MapData, blocos: readonly Bloco[], cell: number, novoId: () => string): MapData {
  const floor = apagarBlocosDoChao(map.floor, blocos, cell, novoId)
  return floor === null ? map : { ...map, floor }
}

export function setFloorStyle(map: MapData, patch: Partial<FloorStyle>): MapData {
  return { ...map, floorStyle: { ...map.floorStyle, ...patch } }
}

/** Traços e marcadores de uma vez — "Linhas e portas a partir da imagem" vira 1 undo. */
export function addMapDetails(map: MapData, lines: MapLine[], markers: MapMarker[]): MapData {
  if (lines.length === 0 && markers.length === 0) return map
  return { ...map, lines: [...map.lines, ...lines], markers: [...map.markers, ...markers] }
}

export function setMapFrame(map: MapData, frame: MapFrame | null): MapData {
  return { ...map, frame }
}

/** Resultado de "Recriar minimapa a partir da imagem" inteiro de uma vez: 1 undo. */
export function applyMinimapTrace(map: MapData, pieces: FloorPiece[], lines: MapLine[], markers: MapMarker[], style: Partial<FloorStyle>): MapData {
  return setFloorStyle(addMapDetails(addFloorPieces(map, pieces), lines, markers), style)
}

export function addLight(map: MapData, light: Light): MapData {
  return { ...map, lights: [...map.lights, light] }
}

export function removeLight(map: MapData, lightId: string): MapData {
  return { ...map, lights: map.lights.filter((l) => l.id !== lightId) }
}

export function addToken(map: MapData, token: Token): MapData {
  return { ...map, tokens: [...map.tokens, token] }
}

/**
 * Apagar a ficha solta a tocha que ela carregava: a luz fica onde está. E
 * tira a ficha do veículo que a levava — o id não fica ocupando lugar, nem
 * "embarca" sozinho uma ficha de mesmo id que chegue depois. A lanterna que o
 * puzzle pôs no barco é parte dele e sai junto: solta, ficaria acesa na água.
 */
export function removeToken(map: MapData, tokenId: string): MapData {
  const carried = map.lights.some((l) => l.attachedTokenId === tokenId)
  const withoutRide = leaveVehicle(map, tokenId)
  return {
    ...withoutRide,
    tokens: withoutRide.tokens.filter((t) => t.id !== tokenId),
    lights: carried ? map.lights.flatMap((l) => (l.attachedTokenId !== tokenId ? [l] : l.daMelhoria === undefined ? [withoutAttachment(l)] : [])) : map.lights,
  }
}

/**
 * Posição da ficha. Todo caminho que move UMA ficha passa por aqui (arrasto,
 * seta, pedido do jogador, cena de fundo, reunir o grupo), e por isso é aqui
 * que a luz presa nela (tocha, `lib/lightAttachment.ts`) e o pino PRESO a ela
 * (`lib/pinAttach.ts`) andam junto.
 *
 * LEVAR FICHA JUNTO: as fichas que ela leva (`lib/carry.ts`) andam o MESMO
 * deslocamento, então o ferido acompanha em todos esses caminhos sem cada um
 * lembrar dele. Cada ficha levada tem o PRÓPRIO trajeto checado
 * (`followStep`): parede no caminho dela a deixa para trás, mesmo que quem
 * leva tenha passado. PISOS: só a planta do piso DELA (`mapaDoPiso`) barra —
 * no 1º piso, a parede do térreo não é parede. Ficha inexistente: mapa intocado.
 *
 * VEÍCULO (`lib/vehicle.ts`): quem está a bordo anda o MESMO deslocamento,
 * com a tocha e o pino presos nele, se o trajeto DELE é livre pela mesma
 * regra da ficha levada — barrado pela parede, fica onde está e desce. É o
 * que segura o passageiro quando o jogador dono do veículo anda pela rede: a
 * sessão valida só o passo do veículo. O passageiro que anda sozinho desce.
 *
 * MESMO LUGAR: a ficha que já está em (x, y) devolve o MESMO mapa — passo zero
 * não leva tocha, pino, levado nem passageiro. O arrasto manda a posição já
 * encaixada a cada pointermove, igual enquanto o ponteiro não sai da casa, e
 * quem chama lê a referência como "nada mudou": `moveTokenLive` não faz `set`
 * (o App não re-renderiza), `commitDragHistory` não empurra passo vazio e a
 * ponte do host não agenda snapshot para os jogadores (`mapChangeCause`).
 *
 * `rumo`: para onde o veículo com corpo ficou olhando no fim do arrasto da jogadora; ausente = o do passo reto.
 */
export function setTokenPosition(map: MapData, tokenId: string, x: number, y: number, rumo?: number): MapData {
  const moving = map.tokens.find((t) => t.id === tokenId)
  if (moving === undefined) return map
  if (moving.x === x && moving.y === y && (moving.corpo === undefined || rumo === undefined || rumo === moving.rotation)) return map
  const dx = x - moving.x
  const dy = y - moving.y
  const withVehicle = moveTokenWithVehicle(map, tokenId, x, y, rumo)
  // VEÍCULO: o grupo que anda o deslocamento inteiro é a ficha e quem continua
  // a bordo dela — o passageiro que a parede barrou já desceu e ficou.
  const group = new Set([tokenId, ...passengerIdsOf(withVehicle, tokenId)])
  const follows = (t: Token): boolean => {
    const carrierId = carrierIdOf(t)
    return !group.has(t.id) && carrierId !== null && group.has(carrierId)
  }
  const moved: MapData = {
    ...withVehicle,
    tokens: withVehicle.tokens.map((t) => (follows(t) ? followStep(mapaDoPiso(map, pisoDe(t)), t, dx, dy) : t)),
  }
  let pinned = moved
  // V3 dos veículos: no que tem corpo, o pino dele e os de quem vai a bordo já giraram com ele (`andarComOCorpo`).
  if (moving.corpo === undefined) for (const id of group) pinned = carryAttachedPins(pinned, id, dx, dy)
  // O pino preso à ficha LEVADA anda o passo real dela (zero se a parede a barrou).
  const followerIds = new Set(map.tokens.filter(follows).map((t) => t.id))
  return carryPinsByTokenSteps(pinned, map.tokens, followerIds)
}

/**
 * Prende a luz na ficha (`tokenId`) ou solta (`null`). Ficha ou luz
 * inexistente devolve o mapa intocado.
 *
 * Prender põe a luz no CENTRO da ficha: a tocha vai na mão de quem a carrega.
 * Presa com o afastamento que tinha, uma luz a 6 casas seguia a ficha como
 * satélite e, andando para a borda da vista, o halo sumia atrás do painel do
 * editor enquanto a ficha seguia à vista. Soltar deixa a luz onde está (no
 * lugar da ficha); o ponto de antes volta pelo desfazer.
 */
export function setLightAttachment(map: MapData, lightId: string, tokenId: string | null): MapData {
  if (!map.lights.some((l) => l.id === lightId)) return map
  if (tokenId === null) return { ...map, lights: map.lights.map((l) => (l.id === lightId ? withoutAttachment(l) : l)) }
  const carrier = map.tokens.find((t) => t.id === tokenId)
  if (carrier === undefined) return map
  return {
    ...map,
    lights: map.lights.map((l) => (l.id === lightId ? { ...l, x: carrier.x, y: carrier.y, attachedTokenId: tokenId } : l)),
  }
}

/** Renomeia só o token alvo. Id inexistente devolve o mapa pela mesma referência. */
export function renameToken(map: MapData, tokenId: string, name: string): MapData {
  if (!map.tokens.some((t) => t.id === tokenId)) return map
  return {
    ...map,
    tokens: map.tokens.map((t) => (t.id === tokenId ? { ...t, name } : t)),
  }
}

const DEFAULT_TOKEN_NAME_PATTERN = /^Token (\d+)$/

/**
 * Nome sugerido ao adicionar token: "Token N" com o menor N ≥ 1 ainda livre.
 * Antes todo token nascia "Token" e a lista de atribuir jogador mostrava
 * vários itens idênticos, sem como saber qual era qual.
 */
export function nextTokenName(tokens: readonly Pick<Token, 'name'>[]): string {
  const used = new Set<number>()
  for (const token of tokens) {
    const match = DEFAULT_TOKEN_NAME_PATTERN.exec(token.name)
    if (match) used.add(Number(match[1]))
  }
  let n = 1
  while (used.has(n)) n += 1
  return `Token ${n}`
}

/**
 * Foto do token: o arquivo no disco do mestre (`image`) e a cópia embutida que
 * viaja até o jogador (`imageData`) andam JUNTAS, sempre. Separá-las em duas
 * chamadas deixaria o mapa passar por um estado em que a foto na tela do
 * mestre e a foto na tela do jogador são de pessoas diferentes — e daria duas
 * entradas de desfazer para um gesto só. `imageData` omitido limpa a cópia, que
 * é o certo tanto para "Remover imagem" quanto para uma foto nova sem cópia.
 */
export function setTokenImage(map: MapData, tokenId: string, image: string | null, imageData: string | null = null): MapData {
  return {
    ...map,
    tokens: map.tokens.map((t) => (t.id === tokenId ? { ...t, image, imageData } : t)),
  }
}

export function setShowGrid(map: MapData, showGrid: boolean): MapData {
  return { ...map, showGrid }
}

export function setBackground(map: MapData, background: MapData['background']): MapData {
  return { ...map, background }
}

/**
 * Muda o formato da grade E reseta `measurementMode` pro default daquele
 * formato (`defaultMeasurementModeForShape`, lib/measurement.ts) — sem isso,
 * um mapa quadrado em `'manhattan'` que vira hex fica com um modo que não
 * existe lá (`measurementModesForShape('hex')` não inclui `'manhattan'`).
 */
export function setGridShape(map: MapData, gridShape: MapData['gridShape']): MapData {
  return { ...map, gridShape, measurementMode: defaultMeasurementModeForShape(gridShape) }
}

export function setGridSettings(map: MapData, patch: Partial<GridSettings>): MapData {
  return { ...map, gridSettings: { ...map.gridSettings, ...patch } }
}

/**
 * Muda `MapData.gridOffset` inteiro (F3, "alinhar grade à imagem" — contrato
 * do agente C5, `lib/gridAlign.ts`). Substitui o objeto inteiro em vez de
 * fazer patch parcial — mesma convenção de `setMapScale`/`setBackground`
 * abaixo, porque `{x,y}` é sempre editado como par (não há campo "só x").
 */
export function setGridOffset(map: MapData, offset: Point): MapData {
  return { ...map, gridOffset: offset }
}

/**
 * Muda `MapData.grid` (tamanho de célula em px de mundo) — hoje só definido
 * na criação do mapa (`createEmptyMap`), sem setter próprio até este
 * contrato (C5) precisar de um pro botão "Aplicar" de `GridAlignControls`.
 * Nome `setGridCellSize`, não `setGrid`, pra não colidir por leitura com
 * `setGridShape`/`setGridSettings`/`setGridOffset` (todos editam campo
 * DIFERENTE de `MapData`, não o mesmo `grid`).
 */
export function setGridCellSize(map: MapData, cellSize: number): MapData {
  return { ...map, grid: cellSize }
}

/** Teto do lado do mapa, em casas (caça de 12/11/2026, E15, decisão 18: o mestre escolheu 500). */
export const MAP_SIDE_MAX = 500

/**
 * Lado digitado acima do teto vira o teto (caça 12/11, P22): "Criar mapa" e a
 * janela "Tamanho do mapa" criam ou aplicam com 500 e dizem isto, em vez de
 * recusar. Abaixo do teto o valor passa como veio (quem valida é o chamador).
 */
export function ladoNoTeto(value: number): number {
  return value > MAP_SIDE_MAX ? MAP_SIDE_MAX : value
}

/** O aviso de quando o lado digitado passou do teto e virou `MAP_SIDE_MAX`. */
export const AVISO_DO_TETO_DO_MAPA = `O mapa tem no máximo ${MAP_SIDE_MAX} casas de lado.`

/** Lado do mapa aceito por `setMapSize`: inteiro de 1 a `MAP_SIDE_MAX` casas. */
export function isValidMapSide(value: number): boolean {
  return Number.isInteger(value) && value >= 1 && value <= MAP_SIDE_MAX
}

/**
 * Quantas peças ficam FORA do retângulo do mapa (caça 12/11, E15): parede,
 * sala, objeto, ficha, luz, escada, pino e desenho com algum ponto além da
 * borda. É o que o aviso de diminuir o mapa conta.
 */
export function pecasForaDoMapa(map: MapData): number {
  const maxX = map.width * map.grid
  const maxY = map.height * map.grid
  const fora = (x: number, y: number) => x < 0 || y < 0 || x > maxX || y > maxY
  const algumFora = (pontos: readonly { x: number; y: number }[]) => pontos.some((p) => fora(p.x, p.y))
  return (
    map.walls.filter((w) => fora(w.x1, w.y1) || fora(w.x2, w.y2)).length +
    map.regions.filter((r) => algumFora(r.points)).length +
    map.props.filter((p) => fora(p.x, p.y)).length +
    map.tokens.filter((t) => fora(t.x, t.y)).length +
    map.lights.filter((l) => fora(l.x, l.y)).length +
    map.stairs.filter((s) => s.segments.some((lance) => fora(lance.x1, lance.y1) || fora(lance.x2, lance.y2))).length +
    map.pins.filter((p) => fora(p.x, p.y)).length +
    map.drawings.filter((d) => {
      const caixa = drawingBoundingBox(d)
      return caixa !== null && (fora(caixa.minX, caixa.minY) || fora(caixa.maxX, caixa.maxY))
    }).length
  )
}

/**
 * Muda `MapData.width`/`height` (em quadros), mantendo id, grade e tudo o que
 * está desenhado no mesmo lugar do mundo: aumentar acrescenta à direita e
 * embaixo, diminuir corta de lá sem apagar item nenhum. Mesmo id e mesma grade
 * é o que faz a sessão de rede carregar o explorado de cada jogador para o
 * tamanho novo (`hostSession.existingMemory`).
 *
 * Valor inválido ou tamanho igual devolve o PRÓPRIO mapa: a store não grava
 * entrada de undo e a ponte não manda nada aos jogadores.
 */
export function setMapSize(map: MapData, width: number, height: number): MapData {
  if (!isValidMapSide(width) || !isValidMapSide(height)) return map
  if (map.width === width && map.height === height) return map
  return { ...map, width, height }
}

/**
 * Esconde/mostra uma LayerId inteira em `map.hiddenLayers` — toggle simples
 * de presença no array. A limpeza de seleção quando o item selecionado fica
 * invisível é responsabilidade do STORE (mapStore.ts), não desta função
 * pura: aqui não há acesso a `selection`.
 */
export function toggleLayerVisibility(map: MapData, layerId: CamadaId): MapData {
  // Fatia 6: o olho "Mestre vê" de toda camada (`lib/camadas/estado.ts`). As 9 de antes num mapa de antes: o toggle de sempre.
  return alternarOlhoDoMestre(map, layerId)
}

/**
 * Trava/destrava uma LayerId inteira em `map.lockedLayers` — mesmo toggle
 * simples de presença no array de `toggleLayerVisibility` acima (Onda 4,
 * Frente D — CONTRATO pede espelho exato). Item na camada travada continua
 * visível (independente de hiddenLayers), só não pode ser selecionado/movido
 * — ver `lib/layers.ts` (isLayerLocked/canInteractInLayer). Limpeza de
 * seleção quando o item selecionado fica travado é responsabilidade do
 * STORE, não desta função pura — mesma separação de toggleLayerVisibility.
 */
export function toggleLayerLock(map: MapData, layerId: CamadaId): MapData {
  return alternarCadeado(map, layerId)
}

export function setScenarioLink(map: MapData, scenarioLink: string | null): MapData {
  return { ...map, scenarioLink }
}

// ─────────────────────────────────────────────────────────────
// SALA: identidade + resize (F2) — contrato do agente B3. `resizeRoomDimensions`
// e `resizeRoomCornerLive` sincronizam as paredes vinculadas via `regionId`
// (ferramenta Sala cria as 4 paredes do contorno já vinculadas, ver
// buildRoomFromDraft/drawingFactory.ts), reusando `syncLinkedWallsToPoints`
// (lib/roomLink.ts) — mesma função que `updateRegionPoint` já usa; porta e
// pedaços da aresta ficam na mesma posição relativa. Sem essa
// sincronização a Sala "redimensiona" visualmente mas as paredes ficam para
// trás, desalinhadas do contorno novo.
// ─────────────────────────────────────────────────────────────

/** Renomeia a Sala (`region.room.name`). Sem efeito se a região não existir
 *  ou não for uma Sala (`room` ausente) — devolve `map` pela mesma referência. */
export function setRoomName(map: MapData, id: string, name: string): MapData {
  const region = map.regions.find((r) => r.id === id)
  if (!region || !region.room) return map

  return {
    ...map,
    regions: map.regions.map((r) => (r.id === id && r.room ? { ...r, room: { ...r.room, name } } : r)),
  }
}

/** Posição do rótulo da Sala relativa à âncora (`RoomMeta.labelOffset`).
 * Região comum ou id inexistente devolve o mesmo `map`, para
 * `commitDragHistory` não gravar entrada vazia. */
export function setRoomLabelOffset(map: MapData, id: string, offset: { x: number; y: number }): MapData {
  const region = map.regions.find((r) => r.id === id)
  if (!region || !region.room) return map
  // Sem offset é o mesmo que (0,0): um clique parado no nome não vira Ctrl+Z vazio.
  const current = region.room.labelOffset ?? { x: 0, y: 0 }
  if (current.x === offset.x && current.y === offset.y) return map

  return {
    ...map,
    regions: map.regions.map((r) => (r.id === id && r.room ? { ...r, room: { ...r.room, labelOffset: { x: offset.x, y: offset.y } } } : r)),
  }
}

/** A5 — "Jogadores veem o nome". Região comum, id inexistente ou valor igual
 * devolve o mesmo `map` (sem entrada de histórico vazia). */
export function setRoomNameHiddenFromPlayers(map: MapData, id: string, hidden: boolean): MapData {
  const region = map.regions.find((r) => r.id === id)
  if (!region || !region.room || !!region.room.nameHiddenFromPlayers === hidden) return map
  return {
    ...map,
    regions: map.regions.map((r) => (r.id === id && r.room ? { ...r, room: { ...r.room, nameHiddenFromPlayers: hidden } } : r)),
  }
}

/** ESTILO DO TÍTULO — plaquinha, tamanho, cor e orientação do nome da Sala.
 * Mesmo contrato de `setRoomNameHiddenFromPlayers`: região comum, id
 * inexistente ou nada mudando devolve o mesmo `map`. */
export function setRoomLabelStyle(map: MapData, id: string, patch: RoomLabelStylePatch): MapData {
  const region = map.regions.find((r) => r.id === id)
  if (!region || !region.room) return map
  const before = region.room
  const after = withRoomLabelStyle(before, patch)
  if (
    after.labelPlate === before.labelPlate &&
    after.labelScale === before.labelScale &&
    after.labelColor === before.labelColor &&
    after.labelVertical === before.labelVertical
  ) return map
  return {
    ...map,
    regions: map.regions.map((r) => (r.id === id ? { ...r, room: after } : r)),
  }
}

/** TETO DE CONSTRUÇÃO — "Teto fechado para jogadores" (`RoomMeta.roof`).
 * Mesmo contrato de `setRoomNameHiddenFromPlayers`: região comum, id
 * inexistente ou valor igual devolve o mesmo `map`, para não gravar entrada de
 * histórico vazia (Ctrl+Z tem de desfazer um clique, não um não-clique). */
export function setRoomRoof(map: MapData, id: string, roof: boolean): MapData {
  const region = map.regions.find((r) => r.id === id)
  if (!region || !region.room || !!region.room.roof === roof) return map
  // Ligar o teto desliga o Cômodo (`setRoomComodo`): os dois nunca ficam juntos no painel.
  const semComodo = roof && region.room.comodo !== undefined ? { comodo: false } : {}
  return {
    ...map,
    regions: map.regions.map((r) => (r.id === id && r.room ? { ...r, room: { ...r.room, roof, ...semComodo } } : r)),
  }
}

/** O que o painel muda no telhado: o modelo, a cor (`null` volta à cor padrão do modelo) ou os dois. */
export interface RoomRoofStylePatch {
  modelo?: ModeloDoTeto
  cor?: string | null
}

/** MODELO E COR DO TELHADO (`RoomMeta.modeloDoTeto` / `corDoTeto`). Grava só o
 * que difere do padrão (`undefined` === telha, e a cor === a primeira do
 * modelo), para o arquivo de um mapa que nunca mexeu nisso sair igual. Trocar
 * de modelo larga a cor que era da paleta do modelo de antes (ela vira a padrão
 * do novo); cor livre continua. Cor inválida no patch é ignorada. Mesmo contrato
 * de `setRoomRoof`: região comum, id inexistente ou nada diferente NA TELA
 * devolve o mesmo `map`. */
export function setRoomRoofStyle(map: MapData, id: string, patch: RoomRoofStylePatch): MapData {
  const region = map.regions.find((r) => r.id === id)
  if (!region || !region.room) return map
  const antes = region.room
  const modeloAntes: ModeloDoTeto = antes.modeloDoTeto ?? MODELO_PADRAO_DO_TETO
  const modelo: ModeloDoTeto = patch.modelo ?? modeloAntes
  let cor = antes.corDoTeto
  if (patch.cor === null) cor = undefined
  else if (patch.cor !== undefined && corDoTetoValida(patch.cor)) cor = patch.cor.toLowerCase()
  else if (modelo !== modeloAntes && cor !== undefined && corDaPaleta(modeloAntes, cor) !== null) cor = undefined
  if (cor !== undefined && cor === corPadraoDoModelo(modelo)) cor = undefined
  if (modelo === modeloAntes && corDoTetoOuPadrao(modelo, cor) === corDoTetoOuPadrao(modeloAntes, antes.corDoTeto)) return map
  const { modeloDoTeto: _modelo, corDoTeto: _cor, ...semEstilo } = antes
  const room: RoomMeta = {
    ...semEstilo,
    ...(modelo === MODELO_PADRAO_DO_TETO ? {} : { modeloDoTeto: modelo }),
    ...(cor === undefined ? {} : { corDoTeto: cor }),
  }
  return { ...map, regions: map.regions.map((r) => (r.id === id ? { ...r, room } : r)) }
}

/** CHAMINÉ do telhado da Sala (`RoomMeta.chamine`, Meio-Termo). Ligar grava
 * `true`; desligar TIRA o campo (o arquivo do mapa que nunca mexeu nisso sai
 * igual). Mesmo contrato de `setRoomRoof`: região comum, id inexistente ou
 * valor igual devolve o mesmo `map`. Não exige o teto: o desenho só sai com ele. */
export function definirChamine(map: MapData, id: string, ligada: boolean): MapData {
  const region = map.regions.find((r) => r.id === id)
  if (!region || !region.room || (region.room.chamine === true) === ligada) return map
  const { chamine: _antes, ...semChamine } = region.room
  const room: RoomMeta = ligada ? { ...semChamine, chamine: true } : semChamine
  return { ...map, regions: map.regions.map((r) => (r.id === id ? { ...r, room } : r)) }
}

/** MANCHAS DO CHÃO da cena (`MapData.manchasDoChao`, Meio-Termo). Desligar
 * TIRA o campo (ausente = desligadas); o mesmo estado devolve o mesmo `map`. */
export function definirManchasDoChao(map: MapData, ligadas: boolean): MapData {
  if ((map.manchasDoChao === true) === ligadas) return map
  const { manchasDoChao: _antes, ...semManchas } = map
  return ligadas ? { ...semManchas, manchasDoChao: true } : semManchas
}

/** ESTILO DO MAPA da cena (`MapData.estiloVisual`, `lib/estiloDoMapa.ts`). O
 * Atual TIRA o campo (ausente = Atual); o mesmo estilo devolve o mesmo `map`. */
export function definirEstiloVisual(map: MapData, estilo: EstiloVisual): MapData {
  if (estiloDoMapa(map) === estilo) return map
  const { estiloVisual: _antes, ...semEstilo } = map
  return estilo === 'atual' ? semEstilo : { ...semEstilo, estiloVisual: estilo }
}

/** CÔMODO LEMBRADO — "Cômodo: aparece só depois de visto" (`RoomMeta.comodo`).
 * Mesmo contrato de `setRoomRoof`: região comum, id inexistente ou valor igual
 * devolve o mesmo `map`. Ligar desliga o teto, na MESMA entrada de histórico:
 * um Ctrl+Z desfaz o clique inteiro. */
export function setRoomComodo(map: MapData, id: string, comodo: boolean): MapData {
  const region = map.regions.find((r) => r.id === id)
  if (!region || !region.room || (region.room.comodo === true) === comodo) return map
  const semTeto = comodo && region.room.roof !== undefined ? { roof: false } : {}
  return {
    ...map,
    regions: map.regions.map((r) => (r.id === id && r.room ? { ...r, room: { ...r.room, comodo, ...semTeto } } : r)),
  }
}

/** TEXTO DA SALA — "Ao entrar, o jogador lê" e "Nota do mestre" (`RoomMeta`).
 * Mesmo contrato de `setRoomRoof`: região comum, id inexistente ou nada
 * diferente devolve o mesmo `map`, sem entrada de histórico vazia. */
export function setRoomTexts(map: MapData, id: string, patch: Partial<Pick<RoomMeta, 'textoAoEntrar' | 'notaDoMestre'>>): MapData {
  const region = map.regions.find((r) => r.id === id)
  if (!region || !region.room) return map
  const room = region.room
  const changed =
    ('textoAoEntrar' in patch && patch.textoAoEntrar !== room.textoAoEntrar) || ('notaDoMestre' in patch && patch.notaDoMestre !== room.notaDoMestre)
  if (!changed) return map
  return {
    ...map,
    regions: map.regions.map((r) => (r.id === id && r.room ? { ...r, room: { ...r.room, ...patch } } : r)),
  }
}

/** SALA ESCURA — "Sala escura" (`RoomMeta.dark`). Mesmo contrato de
 * `setRoomRoof`: região comum, id inexistente ou valor igual devolve o mesmo
 * `map`. Desligar TIRA o campo: sala clara fica igual à de antes dele. */
export function setRoomDark(map: MapData, id: string, dark: boolean): MapData {
  const region = map.regions.find((r) => r.id === id)
  if (!region || !region.room || (region.room.dark === true) === dark) return map
  return {
    ...map,
    regions: map.regions.map((r) => {
      if (r.id !== id || !r.room) return r
      const { dark: _antes, ...room } = r.room
      return { ...r, room: dark ? { ...room, dark: true } : room }
    }),
  }
}

/** Os dois interruptores de "ver através das paredes" da Sala (`RoomMeta`). */
export type VerAtravesDaSala = 'dentroVeFora' | 'foraVeDentro'

/** VER ATRAVÉS DAS PAREDES — "De dentro, vê lá fora" / "De fora, vê aqui
 * dentro". Mesmo contrato de `setRoomDark`: região comum, id inexistente ou
 * valor igual devolve o mesmo `map`; desligar TIRA o campo. Ligar não mexe no
 * teto: com os dois, quem vence é o teto (`lib/fogFilter.ts`), e desligar o
 * teto devolve o que o mestre tinha escolhido aqui. */
export function setRoomSeeThrough(map: MapData, id: string, campo: VerAtravesDaSala, ligado: boolean): MapData {
  const region = map.regions.find((r) => r.id === id)
  if (!region || !region.room || (region.room[campo] === true) === ligado) return map
  return {
    ...map,
    regions: map.regions.map((r) => {
      if (r.id !== id || !r.room) return r
      const room: RoomMeta = { ...r.room }
      if (ligado) room[campo] = true
      else delete room[campo]
      return { ...r, room }
    }),
  }
}

/**
 * FACÇÃO da Sala (`RoomMeta.faccao`). Guarda o que o mestre digitou, só no
 * teto — aparar a cada tecla comeria o espaço entre "Guarda" e "Carmesim" no
 * meio da digitação; quem lê apara (`lib/faccoes.ts`). Texto em branco tira o
 * campo. Mesmo contrato de `setRoomTexts`: região comum, id inexistente ou
 * nada diferente devolve o mesmo `map`.
 */
export function setRoomFaccao(map: MapData, id: string, texto: string): MapData {
  const region = map.regions.find((r) => r.id === id)
  if (!region || !region.room) return map
  const faccao = texto.trim() === '' ? undefined : limitarFaccao(texto)
  if (faccao === region.room.faccao) return map
  const { faccao: _anterior, ...semFaccao } = region.room
  const room: RoomMeta = faccao === undefined ? semFaccao : { ...semFaccao, faccao }
  return { ...map, regions: map.regions.map((r) => (r.id === id ? { ...r, room } : r)) }
}

/** NÍVEL DE ALERTA da cena. Voltar a calmo tira o campo; o mesmo nível devolve o mesmo `map`. */
export function setSceneAlerta(map: MapData, nivel: NivelAlerta): MapData {
  if (nivel === alertaDaCena(map)) return map
  const { alerta: _anterior, ...semAlerta } = map
  return nivel === 'calmo' ? semAlerta : { ...semAlerta, alerta: nivel }
}

/** "Raio de visão aqui" da Sala (`RoomMeta.raioDeVisao`); `null` tira o campo
 * e a Sala volta ao raio do jogador. Mesmo contrato de `setRoomRoof`: região
 * comum, id inexistente ou nada diferente devolve o mesmo `map`. */
export function setRoomVisionRadius(map: MapData, id: string, raio: number | null): MapData {
  const region = map.regions.find((r) => r.id === id)
  if (!region || !region.room || (region.room.raioDeVisao ?? null) === raio) return map
  const { raioDeVisao: _antigo, ...room } = region.room
  const next: RoomMeta = raio === null ? room : { ...room, raioDeVisao: raio }
  return { ...map, regions: map.regions.map((r) => (r.id === id ? { ...r, room: next } : r)) }
}

/** Entidades que aceitam "Oculto para jogadores" (`PlayerSecret` em types/map.ts). */
export type SecretKind = 'token' | 'region' | 'prop' | 'stair' | 'drawing' | 'pin'

function withSecret<T extends { id: string; secret?: boolean }>(items: T[], id: string, secret: boolean): T[] | null {
  const item = items.find((i) => i.id === id)
  if (!item || !!item.secret === secret) return null
  return items.map((i) => (i.id === id ? { ...i, secret } : i))
}

/** A5 — liga/desliga "Oculto para jogadores". Id inexistente ou valor igual devolve o mesmo `map`. */
export function setItemSecret(map: MapData, kind: SecretKind, id: string, secret: boolean): MapData {
  switch (kind) {
    case 'token': {
      const tokens = withSecret(map.tokens, id, secret)
      return tokens ? { ...map, tokens } : map
    }
    case 'region': {
      const regions = withSecret(map.regions, id, secret)
      return regions ? { ...map, regions } : map
    }
    case 'prop': {
      const props = withSecret(map.props, id, secret)
      return props ? { ...map, props } : map
    }
    case 'stair': {
      const stairs = withSecret(map.stairs, id, secret)
      return stairs ? { ...map, stairs } : map
    }
    case 'drawing': {
      const drawings = withSecret(map.drawings, id, secret)
      return drawings ? { ...map, drawings } : map
    }
    case 'pin': {
      const pins = withSecret(map.pins, id, secret)
      return pins ? { ...map, pins } : map
    }
  }
}

// ─────────────────────────────────────────────────────────────
// MEDIÇÃO + ESCALA (F2) — contrato do agente B4. `scale`/`measurementMode`
// são campos simples de MapData, mesma classe de setShowGrid/setGridSettings.
// ─────────────────────────────────────────────────────────────
export function setMapScale(map: MapData, scale: MapScale): MapData {
  return { ...map, scale }
}

export function setMeasurementMode(map: MapData, measurementMode: MeasurementMode): MapData {
  return { ...map, measurementMode }
}

/** Regras de movimento da cena. `undefined` tira o campo: a cena volta a ser livre, igual a mapa antigo. */
export function setMovementRules(map: MapData, movement: MovementRules | undefined): MapData {
  if (movement === undefined) {
    const { movement: _livre, ...rest } = map
    return rest
  }
  return { ...map, movement }
}

/**
 * "Grupo anda junto (caravana)" (`lib/caravan.ts`). Caravana só existe dentro
 * do Continente: ligar marca a cena como Continente também. Desligar tira só a
 * caravana — a cena continua Continente, com o pino de cada jogador.
 */
export function setWorldMap(map: MapData, worldMap: boolean): MapData {
  if (worldMap) return map.worldMap === true && map.continente === true ? map : { ...map, continente: true, worldMap: true }
  if (map.worldMap === undefined) return map
  const { worldMap: _comum, ...rest } = map
  return rest
}

/** "Tipo de mapa" da cena (`MapData.continente`). */
export type TipoDeMapa = 'normal' | 'continente'

/**
 * "Tipo de mapa": Continente põe o campo; Normal tira o Continente E a caravana
 * (que só existe dentro dele), e a cena volta a ser a de sempre, igual a mapa
 * antigo. Valor igual devolve o mesmo `map`: sem passo vazio no desfazer.
 */
export function setTipoDeMapa(map: MapData, tipo: TipoDeMapa): MapData {
  if (tipo === 'continente') return map.continente === true ? map : { ...map, continente: true }
  if (map.continente === undefined && map.worldMap === undefined) return map
  const { continente: _continente, worldMap: _caravana, ...rest } = map
  return rest
}

/**
 * Chave "Relevo" da cena (`lib/relevo.ts`). Igual ao padrão do tipo de mapa
 * tira o campo (a cena volta a seguir o tipo, como mapa antigo); diferente
 * grava a escolha. Valor igual ao de agora devolve o mesmo `map`: sem passo
 * vazio no desfazer.
 */
export function setRelevo(map: MapData, ligado: boolean): MapData {
  if (relevoLigado(map) === ligado) return map
  if (ligado === isContinente(map)) {
    const { relevo: _padrao, ...rest } = map
    return rest
  }
  return { ...map, relevo: ligado }
}

/**
 * Chave "Nomes dos lugares" da cena (`lib/nomesDosLugares.ts`). Mesmo molde
 * de `setRelevo`: igual ao padrão do tipo tira o campo, diferente grava, e o
 * mesmo valor devolve o mesmo `map` (sem passo vazio no desfazer).
 */
export function setNomesDosLugares(map: MapData, ligado: boolean): MapData {
  if (nomesDosLugaresLigados(map) === ligado) return map
  if (ligado === isContinente(map)) {
    const { nomesDosLugares: _padrao, ...rest } = map
    return rest
  }
  return { ...map, nomesDosLugares: ligado }
}

/**
 * Chave "Nuvens" da cena (`lib/nuvens.ts`). Mesmo molde de `setRelevo`: igual
 * ao padrão do tipo tira o campo, diferente grava, e o mesmo valor devolve o
 * mesmo `map` (sem passo vazio no desfazer).
 */
export function setNuvens(map: MapData, ligado: boolean): MapData {
  if (nuvensLigadas(map) === ligado) return map
  if (ligado === isContinente(map)) {
    const { nuvens: _padrao, ...rest } = map
    return rest
  }
  return { ...map, nuvens: ligado }
}

/** MAPA POR ANDARES (`lib/buildingFloors.ts`): `undefined` tira o campo, e a cena volta a ser comum. */
export function setSceneFloor(map: MapData, andar: SceneFloor | undefined): MapData {
  if (andar !== undefined) return { ...map, andar }
  if (map.andar === undefined) return map
  const { andar: _comum, ...rest } = map
  return rest
}

/**
 * "Visão nesta cena" (lib/sceneVision.ts). `undefined` TIRA o campo em vez de
 * gravar `"visionCells": null`: cena sem valor fica igual a cena de antes dele.
 */
export function setSceneVisionCells(map: MapData, visionCells: number | undefined): MapData {
  if (visionCells === undefined) {
    const { visionCells: _semValor, ...rest } = map
    return rest
  }
  return { ...map, visionCells }
}

/**
 * "Cena escura" (`MapData.dark`, `lib/darkness.ts`). Desligar TIRA o campo,
 * como `setSceneVisionCells`; valor igual devolve o mesmo `map`.
 */
export function setSceneDark(map: MapData, dark: boolean): MapData {
  if ((map.dark === true) === dark) return map
  if (dark) return { ...map, dark: true }
  const { dark: _antes, ...rest } = map
  return rest
}

/**
 * "Fora do Chão" da cena (`MapData.offFloor`, `lib/offFloor.ts`). Grava o valor
 * escolhido, os dois: a cena que o mestre voltou para Bloqueado guarda
 * `'blocked'`, e o andar novo criado por escada herda a escolha. Escolher o
 * que já vale devolve o mesmo `map` (cena de antes, sem o campo, continua sem
 * ele ao escolher Bloqueado).
 */
export function setSceneOffFloor(map: MapData, offFloor: OffFloor): MapData {
  if (foraDoChaoLivre(map) === (offFloor === 'free')) return map
  return { ...map, offFloor }
}

/**
 * "Rostos só de perto": `cells` de 1 a 99 liga a opção da cena; `null` (ou
 * valor fora da faixa) desliga e TIRA o campo do mapa, para o arquivo gravar
 * como a cena de sempre (`lib/tokenVulto.ts`).
 */
export function setFaceRangeCells(map: MapData, cells: number | null): MapData {
  const valid = faceRangeCellsOrNull(cells)
  if (valid !== null) return { ...map, faceRangeCells: valid }
  if (!('faceRangeCells' in map)) return map
  const { faceRangeCells: _desligada, ...rest } = map
  return rest
}
