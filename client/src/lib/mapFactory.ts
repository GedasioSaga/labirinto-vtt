import type {
  MapData, Wall, Light, Token, Prop, Drawing, CamadaId, GridSettings, FeitioDaParede, MaterialDaParede, Stair, StairDirection, StairShape, MapScale,
  MeasurementMode, FloorPiece, FloorStyle, MapLine, MapMarker, MapFrame, ConcealZone, Pin, PinIcon, PinKind, RoomMeta, MovementRules, SceneFloor,
  NivelAlerta, TipoMobilia, VistaMobilia, FormaDoTapete, FormaDosPratos, FogoDoMovel, FormaDaPilha,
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
import { sameDestination, sameExits } from './pinTravel'
import { minigamePadrao, passageOf, sameMinigame } from './pins'
import { sameLock } from './pinLock'
import { samePinPass } from './pinPass'
import { sameColecao } from './colecao'
import { sameLoja } from './loja'
import { sameTransicao, type TransicaoEscolhida } from '../transicoes/catalogo'
import { sameCenario } from '../cenario/catalogo'
import { withoutAttachment } from './lightAttachment'
import { seatStairPins, withoutStairPins } from './stairTravel'
import { clampStairLength, withStairLength } from './stairCurve'
import { segmentosDaForma, trechosDaUAjustados } from './stairs'
import { rotateStairBy } from './stairRotation'
import { carryAttachedPins, carryPinsByTokenSteps } from './pinAttach'
import {
  aceitaCurva, aceitaVista, comAparenciaDoMovel, fogoDoMovel, formaDaPilhaDoMovel, formaDosPratos, movelComOutraFormaDaPilha, movelComOutroFogo, pratosComOutraForma, comCurvaGravada, formaDoTapete, mesmaAparenciaDoMovel, movelComOutraForma, movelComOutraVista,
  movelComOutroTipo, normalizarCurvaDaCerca, vistaDoMovel, movelComOutraFormaDoChafariz, movelComOutraAguaDoChafariz, movelComOutroVento,
  movelComOutraFormaDaPonte, movelComOutraFormaDoMoinho, movelComOutraFormaDaCova, comTresQuartosGravado, movelComOutraVersao,
  type AparenciaDoMovelPatch,
} from './mobilia'
import { aceitaTresQuartos } from './mobilia/vistaTresQuartos'
import { ehPonte, formaDaPonte, type FormaDaPonte } from './mobilia/ponte'
import { ehCova, formaDaCova, type FormaDaCova } from './mobilia/cova'
import { ehMontanha, neveDaMontanha, type NeveDaMontanha } from './mobilia/montanha'
import { movelComOutraNeveDaMontanha, movelComOutraPintura, type MudancaDaPintura } from './mobilia'
import { aguaDoChafariz, formaDoChafariz, type AguaDoChafariz, type FormaDoChafariz } from './mobilia/chafariz'
import { ehMovelDeVento, formaDoMoinho, ventoDoMovel, type FormaDoMoinho, type VentoDoMovel } from './mobilia/cataVento'
import { CASAS_DO_TAMANHO_DO_FOGO, tamanhoDoFogo, type TamanhoDoFogo } from './mobilia/fogo'
import { ehMovelQueAcende } from './mobilia/fogoDeCasa'
import { carrierIdOf, followStep } from './carry'
import { mapaDoPiso, pisoDe } from './pisos'
import { leaveVehicle, moveTokenWithVehicle, passengerIdsOf } from './vehicle'
import { withRoomLabelStyle, type RoomLabelStylePatch } from './roomLabelStyle'
import { relevoLigado } from './relevo'
import { nomesDosLugaresLigados } from './nomesDosLugares'
import { nuvensLigadas } from './nuvens'
import { isContinente } from './marcadorDeContinente'
import { contextoDeCamadas } from './camadas/consulta'
import {
  resizeRectDrawing, resizeEllipseDrawing, resizePolygonDrawing, resizePropBox, resizeCircleDrawingRadius,
  drawingBoundingBox,
  type Corner, type ResizeModifiers,
} from './objectTransform'
import { EDGE_PIECE_EPSILON } from './fabricaDoMapa/portas'
export {
  setWallDoor, portaSozinhaNaSelecao, setWallDoorKind, MIN_DOOR_LENGTH, resizeDoorEnd, tirarPorta, setDoorLocked, setDoorSecret, setDoorOpensFrom,
  setDoorSemEspiar, revealSecretPassage, addDoorOnWall, addOpeningOnWall,
} from './fabricaDoMapa/portas'
import { moveRegion } from './fabricaDoMapa/salas'
export {
  addRegion, removeRegion, addRoom, updateRegionPoint, insertRegionPoint, removeRegionPoint, linkRegionWalls, smoothRegion, reparentRoom, moveRegion,
  rotateRegion, alignQuarterTurnToGrid, normalizeRectRoomOrder, resizeRoomDimensions, resizeRoomCornerLive,
} from './fabricaDoMapa/salas'
export type { PivoDoGiro } from './fabricaDoMapa/salas'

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

export function addWall(map: MapData, wall: Wall): MapData {
  return { ...map, walls: [...map.walls, wall] }
}

export function removeWall(map: MapData, wallId: string): MapData {
  return { ...map, walls: map.walls.filter((w) => w.id !== wallId) }
}

export function addLight(map: MapData, light: Light): MapData {
  return { ...map, lights: [...map.lights, light] }
}

export function removeLight(map: MapData, lightId: string): MapData {
  return { ...map, lights: map.lights.filter((l) => l.id !== lightId) }
}

export function updateWallPoint(map: MapData, wallId: string, endpoint: 0 | 1, x: number, y: number): MapData {
  const wall = map.walls.find((w) => w.id === wallId)
  if (!wall || wall.regionId !== undefined) return map

  return {
    ...map,
    walls: map.walls.map((w) =>
      w.id === wallId ? (endpoint === 0 ? { ...w, x1: x, y1: y } : { ...w, x2: x, y2: y }) : w,
    ),
  }
}

export function moveWall(map: MapData, wallId: string, dx: number, dy: number): MapData {
  const wall = map.walls.find((w) => w.id === wallId)
  if (!wall) return map
  if (wall.regionId !== undefined) return moveRegion(map, wall.regionId, dx, dy)

  return {
    ...map,
    walls: map.walls.map((w) =>
      w.id === wallId ? { ...w, x1: w.x1 + dx, y1: w.y1 + dy, x2: w.x2 + dx, y2: w.y2 + dy } : w,
    ),
  }
}

export function addToken(map: MapData, token: Token): MapData {
  return { ...map, tokens: [...map.tokens, token] }
}

/**
 * Apagar a ficha solta a tocha que ela carregava: a luz fica onde está. E
 * tira a ficha do veículo que a levava — o id não fica ocupando lugar, nem
 * "embarca" sozinho uma ficha de mesmo id que chegue depois.
 */
export function removeToken(map: MapData, tokenId: string): MapData {
  const carried = map.lights.some((l) => l.attachedTokenId === tokenId)
  const withoutRide = leaveVehicle(map, tokenId)
  return {
    ...withoutRide,
    tokens: withoutRide.tokens.filter((t) => t.id !== tokenId),
    lights: carried ? map.lights.map((l) => (l.attachedTokenId === tokenId ? withoutAttachment(l) : l)) : map.lights,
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
 */
export function setTokenPosition(map: MapData, tokenId: string, x: number, y: number): MapData {
  const moving = map.tokens.find((t) => t.id === tokenId)
  if (moving === undefined) return map
  if (moving.x === x && moving.y === y) return map
  const dx = x - moving.x
  const dy = y - moving.y
  const withVehicle = moveTokenWithVehicle(map, tokenId, x, y)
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
  for (const id of group) pinned = carryAttachedPins(pinned, id, dx, dy)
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

export function addProp(map: MapData, prop: Prop): MapData {
  return { ...map, props: [...map.props, prop] }
}

export function removeProp(map: MapData, propId: string): MapData {
  return { ...map, props: map.props.filter((p) => p.id !== propId) }
}

/** "Pôr por cima" ou "Pôr por baixo" do menu do botão direito no objeto. */
export type LadoDaPilha = 'cima' | 'baixo'

/**
 * PÔR POR CIMA / POR BAIXO (pedido de 12/11/2026): os objetos `ids` vão para o
 * fim (cima) ou o começo (baixo) da lista, na ordem em que já estavam entre si.
 * A lista É a pilha: o último é desenhado por cima, no editor e no jogador, e
 * o clique o pega primeiro (`findPropAt`). O chão e a mesa posta seguem nas
 * faixas deles (`emOrdemDeDesenho`): o tapete "por cima" sobe só entre os de
 * chão. Nada muda (mesmo `map`) quando os objetos já estão na ponta pedida.
 */
export function reordenarObjetos(map: MapData, ids: readonly string[], lado: LadoDaPilha): MapData {
  const escolhidos = new Set(ids)
  if (!map.props.some((p) => escolhidos.has(p.id))) return map
  // Caça 12/11 (E12, decisão 16): a CAMADA manda sempre. Cada objeto só troca de lugar
  // entre os da mesma camada, nas posições que eles já ocupam na lista; os de outra
  // camada ficam onde estão. Ordem visível igual devolve o próprio mapa (sem passo vazio).
  const camadas = contextoDeCamadas(map)
  const camadaDe = (p: Prop) => camadas.camadaDe('objeto', p)
  const props = [...map.props]
  for (const camada of new Set(map.props.filter((p) => escolhidos.has(p.id)).map(camadaDe))) {
    const posicoes = props.flatMap((p, i) => (camadaDe(p) === camada ? [i] : []))
    const daCamada = posicoes.map((i) => props[i])
    const movidos = daCamada.filter((p) => escolhidos.has(p.id))
    const resto = daCamada.filter((p) => !escolhidos.has(p.id))
    const nova = lado === 'cima' ? [...resto, ...movidos] : [...movidos, ...resto]
    posicoes.forEach((posicao, k) => {
      props[posicao] = nova[k]
    })
  }
  return props.every((p, i) => p === map.props[i]) ? map : { ...map, props }
}

export function setPropPosition(map: MapData, propId: string, x: number, y: number): MapData {
  return {
    ...map,
    props: map.props.map((p) => (p.id === propId ? { ...p, x, y } : p)),
  }
}

export function setPropLayer(map: MapData, propId: string, layer: Prop['layer']): MapData {
  return {
    ...map,
    props: map.props.map((p) => (p.id === propId ? { ...p, layer } : p)),
  }
}

/**
 * "Tipo" do painel do móvel: troca o tipo no lugar (`movelComOutroTipo`), no
 * tamanho padrão do tipo novo na grade do mapa. Objeto que não é móvel, id que
 * não existe ou o mesmo tipo devolvem o MESMO mapa — a store usa isso para não
 * empilhar passo vazio no desfazer.
 */
export function trocarTipoDoMovel(map: MapData, propId: string, tipo: TipoMobilia): MapData {
  const alvo = map.props.find((p) => p.id === propId)
  if (alvo?.mobilia === undefined || alvo.mobilia === tipo) return map
  return { ...map, props: map.props.map((p) => (p === alvo ? movelComOutroTipo(p, tipo, map.grid) : p)) }
}

/**
 * "Vista" do painel do móvel (Frente | Lado), só nos tipos com vista
 * (`TIPOS_COM_VISTA`): o tamanho vai para o padrão da vista nova na grade do
 * mapa; centro, giro, camada, cores, trava e rótulo ficam (`movelComOutraVista`).
 * A mesma vista, tipo sem vista ou id que não existe devolvem o MESMO mapa — a
 * store usa isso para não empilhar passo vazio no desfazer.
 */
export function trocarVistaDoMovel(map: MapData, propId: string, vista: VistaMobilia): MapData {
  const alvo = map.props.find((p) => p.id === propId)
  if (alvo === undefined || !aceitaVista(alvo.mobilia) || vistaDoMovel(alvo) === vista) return map
  return { ...map, props: map.props.map((p) => (p === alvo ? movelComOutraVista(p, vista, map.grid) : p)) }
}

/**
 * "Forma" do painel do tapete (Retangular | Redondo): o tamanho vai para o
 * padrão da forma nova na vista atual, na grade do mapa; centro, giro, vista,
 * camada, cores, trava e rótulo ficam (`movelComOutraForma`). A mesma forma,
 * outro tipo ou id que não existe devolvem o MESMO mapa — a store usa isso
 * para não empilhar passo vazio no desfazer.
 */
export function trocarFormaDoTapete(map: MapData, propId: string, forma: FormaDoTapete): MapData {
  const alvo = map.props.find((p) => p.id === propId)
  if (alvo?.mobilia !== 'tapete' || formaDoTapete(alvo) === forma) return map
  return { ...map, props: map.props.map((p) => (p === alvo ? movelComOutraForma(p, forma, map.grid) : p)) }
}

/**
 * "Forma" do painel dos PRATOS (Prato cheio | Prato vazio | Pilha), a mesa
 * posta: a pegada fica (`pratosComOutraForma`). A mesma forma, outro tipo ou
 * id que não existe devolvem o MESMO mapa (a store não empilha passo vazio).
 */
export function trocarFormaDosPratos(map: MapData, propId: string, forma: FormaDosPratos): MapData {
  const alvo = map.props.find((p) => p.id === propId)
  if (alvo?.mobilia !== 'pratos' || formaDosPratos(alvo) === forma) return map
  return { ...map, props: map.props.map((p) => (p === alvo ? pratosComOutraForma(p, forma) : p)) }
}

/**
 * "Fogo" do painel da LAREIRA, da FORNALHA e do FORNO DE PÃO (Aceso | Apagado),
 * e "Luz" do HOLOFOTE (14/11/2026): a pegada fica (`movelComOutroFogo`). O
 * mesmo estado, outro tipo ou id que não existe devolvem o MESMO mapa (a store
 * não empilha passo vazio).
 */
export function trocarFogoDoMovel(map: MapData, propId: string, fogo: FogoDoMovel): MapData {
  const alvo = map.props.find((p) => p.id === propId)
  if (alvo === undefined || !ehMovelQueAcende(alvo.mobilia) || fogoDoMovel(alvo) === fogo) return map
  return { ...map, props: map.props.map((p) => (p === alvo ? movelComOutroFogo(p, fogo) : p)) }
}

/**
 * "Forma" do painel dos TRONCOS (Pilha de toras | Lenha empilhada) e do FENO
 * (Fardos empilhados | Monte de feno): a pegada vai para a da forma nova na
 * grade do mapa, com o centro no lugar (`movelComOutraFormaDaPilha`). A mesma
 * forma, forma do outro objeto, outro tipo ou id que não existe devolvem o
 * MESMO mapa (a store não empilha passo vazio).
 */
export function trocarFormaDaPilha(map: MapData, propId: string, forma: FormaDaPilha): MapData {
  const alvo = map.props.find((p) => p.id === propId)
  if (alvo === undefined || formaDaPilhaDoMovel(alvo) === undefined || formaDaPilhaDoMovel(alvo) === forma) return map
  const trocado = movelComOutraFormaDaPilha(alvo, forma, map.grid)
  return trocado === alvo ? map : { ...map, props: map.props.map((p) => (p === alvo ? trocado : p)) }
}

/**
 * "Forma" do painel do CHAFARIZ (Redondo | Quadrado): a pegada e a água ficam
 * (`movelComOutraFormaDoChafariz`). A mesma forma, outro tipo ou id que não
 * existe devolvem o MESMO mapa (a store não empilha passo vazio).
 */
export function trocarFormaDoChafariz(map: MapData, propId: string, forma: FormaDoChafariz): MapData {
  const alvo = map.props.find((p) => p.id === propId)
  if (alvo?.mobilia !== 'chafariz' || formaDoChafariz(alvo.mobiliaForma) === forma) return map
  return { ...map, props: map.props.map((p) => (p === alvo ? movelComOutraFormaDoChafariz(p, forma) : p)) }
}

/**
 * "Água" do painel do CHAFARIZ (Ligada | Desligada): a pegada e a forma ficam
 * (`movelComOutraAguaDoChafariz`). O mesmo estado, outro tipo ou id que não
 * existe devolvem o MESMO mapa.
 */
export function trocarAguaDoChafariz(map: MapData, propId: string, agua: AguaDoChafariz): MapData {
  const alvo = map.props.find((p) => p.id === propId)
  if (alvo?.mobilia !== 'chafariz' || aguaDoChafariz(alvo.mobiliaForma) === agua) return map
  return { ...map, props: map.props.map((p) => (p === alvo ? movelComOutraAguaDoChafariz(p, agua) : p)) }
}

/**
 * "Vento" do painel dos objetos de VENTO (Girando | Parado): a pegada fica
 * (`movelComOutroVento`). O mesmo estado, outro tipo ou id que não existe
 * devolvem o MESMO mapa.
 */
export function trocarVentoDoMovel(map: MapData, propId: string, vento: VentoDoMovel): MapData {
  const alvo = map.props.find((p) => p.id === propId)
  if (alvo === undefined || !ehMovelDeVento(alvo.mobilia) || ventoDoMovel(alvo.mobiliaForma) === vento) return map
  return { ...map, props: map.props.map((p) => (p === alvo ? movelComOutroVento(p, vento) : p)) }
}

/**
 * "Forma" do painel do MOINHO (Clássico | Torre): a pegada e o vento ficam
 * (`movelComOutraFormaDoMoinho`). A mesma forma, outro tipo ou id que não
 * existe devolvem o MESMO mapa.
 */
export function trocarFormaDoMoinho(map: MapData, propId: string, forma: FormaDoMoinho): MapData {
  const alvo = map.props.find((p) => p.id === propId)
  if (alvo?.mobilia !== 'moinho' || formaDoMoinho(alvo.mobiliaForma) === forma) return map
  return { ...map, props: map.props.map((p) => (p === alvo ? movelComOutraFormaDoMoinho(p, forma) : p)) }
}

/**
 * "Forma" do painel da PONTE (Madeira | Pedra | Corda): a pegada fica
 * (`movelComOutraFormaDaPonte`). A mesma forma, outro tipo ou id que não
 * existe devolvem o MESMO mapa (a store não empilha passo vazio).
 */
export function trocarFormaDaPonte(map: MapData, propId: string, forma: FormaDaPonte): MapData {
  const alvo = map.props.find((p) => p.id === propId)
  if (alvo === undefined || !ehPonte(alvo.mobilia) || formaDaPonte(alvo.mobiliaForma) === forma) return map
  return { ...map, props: map.props.map((p) => (p === alvo ? movelComOutraFormaDaPonte(p, forma) : p)) }
}

/**
 * "Versão" do painel da COVA (Fresca | Antiga | Com pedras): a pegada fica
 * (`movelComOutraFormaDaCova`). A mesma versão, outro tipo ou id que não
 * existe devolvem o MESMO mapa (a store não empilha passo vazio).
 */
/**
 * "Neve" do painel da MONTANHA (Sem | Com, 16/11/2026): só o desenho muda, a pegada fica. A mesma neve, outro
 * tipo ou id que não existe devolvem o MESMO mapa (a store não empilha passo vazio).
 */
export function trocarNeveDaMontanha(map: MapData, propId: string, neve: NeveDaMontanha): MapData {
  const alvo = map.props.find((p) => p.id === propId)
  if (alvo === undefined || !ehMontanha(alvo.mobilia) || neveDaMontanha(alvo.mobiliaForma) === neve) return map
  return { ...map, props: map.props.map((p) => (p === alvo ? movelComOutraNeveDaMontanha(p, neve) : p)) }
}

/**
 * O painel da PINTURA de parede (28/11/2026): a pintura, a moldura, o tamanho e a imagem do mestre num passo só
 * (`movelComOutraPintura`). Nada mudando, outro tipo ou id que não existe devolvem o MESMO mapa.
 */
export function trocarPintura(map: MapData, propId: string, mudanca: MudancaDaPintura): MapData {
  const alvo = map.props.find((p) => p.id === propId)
  if (alvo === undefined) return map
  const trocado = movelComOutraPintura(alvo, mudanca, map.grid)
  if (trocado === alvo) return map
  return { ...map, props: map.props.map((p) => (p === alvo ? trocado : p)) }
}

export function trocarFormaDaCova(map: MapData, propId: string, forma: FormaDaCova): MapData {
  const alvo = map.props.find((p) => p.id === propId)
  if (alvo === undefined || !ehCova(alvo.mobilia) || formaDaCova(alvo.mobiliaForma) === forma) return map
  return { ...map, props: map.props.map((p) => (p === alvo ? movelComOutraFormaDaCova(p, forma) : p)) }
}

/**
 * "Versão" do painel de todo tipo da tabela `lib/mobilia/versoes.ts` (I0-a, 28/11/2026): só o desenho muda, a
 * pegada fica (`movelComOutraVersao`). A mesma versão, versão que o tipo não conhece, tipo sem versão ou id que não
 * existe devolvem o MESMO mapa (a store não empilha passo vazio).
 */
export function trocarVersaoDoMovel(map: MapData, propId: string, versao: string): MapData {
  const alvo = map.props.find((p) => p.id === propId)
  if (alvo === undefined) return map
  const trocado = movelComOutraVersao(alvo, versao)
  if (trocado === alvo) return map
  return { ...map, props: map.props.map((p) => (p === alvo ? trocado : p)) }
}

/**
 * "Tamanho" do painel do FOGO (Chama, Fogaréu, Incêndio): a pegada vai para a
 * do tamanho na grade do mapa, com o centro no lugar (giro, camada, trava e
 * rótulo ficam). O mesmo tamanho, outro tipo ou id que não existe devolvem o
 * MESMO mapa — a store usa isso para não empilhar passo vazio no desfazer.
 */
export function trocarTamanhoDoFogo(map: MapData, propId: string, tamanho: TamanhoDoFogo): MapData {
  const alvo = map.props.find((p) => p.id === propId)
  if (alvo?.mobilia !== 'fogo' || tamanhoDoFogo(alvo.width, alvo.height, map.grid) === tamanho) return map
  const casas = CASAS_DO_TAMANHO_DO_FOGO[tamanho]
  const novo = { ...alvo, width: casas.largura * map.grid, height: casas.altura * map.grid }
  return { ...map, props: map.props.map((p) => (p === alvo ? novo : p)) }
}

/**
 * CERCA CURVA: a volta da cerca `propId` em graus (`undefined` = reta), pela
 * mesma porta do arquivo (`normalizarCurvaDaCerca`: só na cerca, até meia
 * volta). Objeto que não é cerca, id que não existe ou a mesma volta devolvem
 * o MESMO mapa.
 */
export function setCurvaDaCerca(map: MapData, propId: string, volta: number | undefined): MapData {
  const alvo = map.props.find((p) => p.id === propId)
  // A sebe (MT5) curva como a cerca (`aceitaCurva`).
  if (alvo === undefined || !aceitaCurva(alvo.mobilia)) return map
  const curvada = comCurvaGravada(alvo, normalizarCurvaDaCerca(alvo.mobilia, volta))
  return curvada === alvo ? map : { ...map, props: map.props.map((p) => (p === alvo ? curvada : p)) }
}

/**
 * "Preencher", "Cor" e "Cor da linha" do painel do móvel (`comAparenciaDoMovel`).
 * Objeto que não é móvel, id que não existe ou pedido que não muda nada (cor
 * torta, "Preencher" já ligado, "Padrão" sem cor própria) devolvem o MESMO mapa.
 */
export function setAparenciaDoMovel(map: MapData, propId: string, patch: AparenciaDoMovelPatch): MapData {
  const alvo = map.props.find((p) => p.id === propId)
  if (alvo?.mobilia === undefined) return map
  const pintado = comAparenciaDoMovel(alvo, patch)
  if (mesmaAparenciaDoMovel(pintado, alvo)) return map
  return { ...map, props: map.props.map((p) => (p === alvo ? pintado : p)) }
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

export function setWallKindForWall(map: MapData, wallId: string, wallKind: Wall['wallKind']): MapData {
  return {
    ...map,
    walls: map.walls.map((w) => (w.id === wallId ? { ...w, wallKind } : w)),
  }
}

/** Espelho exato de `setWallKindForWall`, para `Wall.thickness` (Fase 6,
 *  pedido "poligono finos ou medios ou gordos" aplicado a Parede). */
export function setWallThicknessForWall(map: MapData, wallId: string, thickness: Wall['thickness']): MapData {
  return {
    ...map,
    walls: map.walls.map((w) => (w.id === wallId ? { ...w, thickness } : w)),
  }
}

/** Espelho exato de `setWallKindForWall`, para `Wall.lineStyle` (Fase 6,
 *  pedido "ponta reta ou redonda"). */
export function setWallLineStyleForWall(map: MapData, wallId: string, lineStyle: Wall['lineStyle']): MapData {
  return {
    ...map,
    walls: map.walls.map((w) => (w.id === wallId ? { ...w, lineStyle } : w)),
  }
}

/**
 * Liga/desliga 'Janela' (`Wall.janela`): a visão atravessa, a ficha não. Só em
 * parede sem porta — porta tem as regras dela, e a janela nela seria ignorada.
 * Desligar TIRA o campo: a parede volta idêntica à comum, sem `janela: false`
 * sobrando no arquivo.
 */
export function setWallJanela(map: MapData, wallId: string, janela: boolean): MapData {
  const target = map.walls.find((w) => w.id === wallId)
  if (target === undefined || target.door !== null || (target.janela === true) === janela) return map
  return {
    ...map,
    walls: map.walls.map((w) => {
      if (w.id !== wallId) return w
      if (janela) return { ...w, janela: true }
      const { janela: _janela, ...comum } = w
      return comum
    }),
  }
}

/**
 * GRADE DE PRISÃO (`Wall.grade`, Meio-Termo, MT10): a janela desenhada como
 * barras. Só numa parede `janela` sem porta (a regra da MT9: fora disso o
 * campo nem atravessa o arquivo nem o recorte). Ligar grava `true`; desligar
 * TIRA o campo. Parede comum, porta, id inexistente ou o mesmo valor devolvem
 * o MESMO `map` (sem entrada inútil no histórico).
 */
export function definirGrade(map: MapData, wallId: string, ligada: boolean): MapData {
  const alvo = map.walls.find((w) => w.id === wallId)
  if (alvo === undefined || alvo.door !== null || alvo.janela !== true || (alvo.grade === true) === ligada) return map
  return {
    ...map,
    walls: map.walls.map((w) => {
      if (w.id !== wallId) return w
      if (ligada) return { ...w, grade: true }
      const { grade: _grade, ...semGrade } = w
      return semGrade
    }),
  }
}

/** As pontas de `a` e de `b` se tocam (qualquer ponta com qualquer ponta). */
function pontasSeTocam(a: Wall, b: Wall): boolean {
  const perto = (x1: number, y1: number, x2: number, y2: number) => Math.abs(x1 - x2) < EDGE_PIECE_EPSILON && Math.abs(y1 - y2) < EDGE_PIECE_EPSILON
  return perto(a.x1, a.y1, b.x1, b.y1) || perto(a.x1, a.y1, b.x2, b.y2) || perto(a.x2, a.y2, b.x1, b.y1) || perto(a.x2, a.y2, b.x2, b.y2)
}

/** As duas pontas de `b` estão na reta de `a`. */
function naMesmaReta(a: Wall, b: Wall): boolean {
  const dx = a.x2 - a.x1
  const dy = a.y2 - a.y1
  const comprimento = Math.hypot(dx, dy)
  if (comprimento === 0) return false
  const distancia = (x: number, y: number) => Math.abs((x - a.x1) * dy - (y - a.y1) * dx) / comprimento
  return distancia(b.x1, b.y1) < EDGE_PIECE_EPSILON && distancia(b.x2, b.y2) < EDGE_PIECE_EPSILON
}

/**
 * Os pedaços da MESMA parede partida por porta (`addDoorOnWall` parte em antes,
 * porta e depois): a parede e, de pedaço em pedaço, quem encosta nela na mesma
 * reta com uma porta no par. Duas paredes comuns que só se encostam não entram:
 * a escolha é por parede. Parede presa a um desenho fica de fora (é do desenho).
 */
function pedacosDaMesmaParede(walls: readonly Wall[], alvo: Wall): Set<string> {
  const ids = new Set([alvo.id])
  const fila = [alvo]
  for (let i = 0; i < fila.length; i += 1) {
    const w = fila[i]
    for (const outra of walls) {
      if (ids.has(outra.id) || outra.desenhoId !== undefined) continue
      if (w.door === null && outra.door === null) continue
      if (!pontasSeTocam(w, outra) || !naMesmaReta(w, outra)) continue
      ids.add(outra.id)
      fila.push(outra)
    }
  }
  return ids
}

/**
 * FEITIO DA PAREDE (`Wall.feitio`, Desenhado, pedido de 29/10/2026): Pedra
 * (o campo sai) ou Linha (grava `'linha'`). Vale para a parede e para os
 * pedaços dela partidos por porta, para a porta numa parede de linha ser a
 * porta de hoje sem o mestre trocar pedaço por pedaço. Id inexistente ou nada
 * a mudar devolvem o MESMO `map` (sem entrada inútil no histórico).
 */
export function definirFeitioDaParede(map: MapData, wallId: string, feitio: FeitioDaParede): MapData {
  const alvo = map.walls.find((w) => w.id === wallId)
  if (alvo === undefined) return map
  const emLinha = feitio === 'linha'
  const ids = pedacosDaMesmaParede(map.walls, alvo)
  const muda = (w: Wall) => ids.has(w.id) && (w.feitio === 'linha') !== emLinha
  if (!map.walls.some(muda)) return map
  return {
    ...map,
    walls: map.walls.map((w) => {
      if (!muda(w)) return w
      if (emLinha) return { ...w, feitio: 'linha' }
      const { feitio: _feitio, ...dePedra } = w
      return dePedra
    }),
  }
}

/**
 * PAREDE COM TEXTURA (`Wall.material`, pedido de 07/11/2026): o material grava o
 * campo; `null` (Só linhas) o tira. Vale para a parede e para os pedaços dela
 * partidos por porta, como o feitio: a porta numa parede de castelo não deixa um
 * pedaço de linha. Id inexistente ou nada a mudar devolvem o MESMO `map` (sem
 * entrada inútil no histórico).
 */
export function definirMaterialDaParede(map: MapData, wallId: string, material: MaterialDaParede | null): MapData {
  const alvo = map.walls.find((w) => w.id === wallId)
  if (alvo === undefined) return map
  const ids = pedacosDaMesmaParede(map.walls, alvo)
  const muda = (w: Wall) => ids.has(w.id) && (w.material ?? null) !== material
  if (!map.walls.some(muda)) return map
  return {
    ...map,
    walls: map.walls.map((w) => {
      if (!muda(w)) return w
      if (material !== null) return { ...w, material }
      const { material: _material, ...soLinhas } = w
      return soLinhas
    }),
  }
}

/**
 * "Deixa passar" / "Deixa ver" de uma parede (pedido de 07/10/2026): a parede
 * continua desenhada, mas o passo (`blocksMove`) ou a visão (`blocksLight`)
 * atravessa. Mesmo valor = o mesmo mapa, sem entrada inútil no histórico.
 */
export function setWallPassagem(map: MapData, wallId: string, patch: { blocksMove?: boolean; blocksLight?: boolean }): MapData {
  const target = map.walls.find((w) => w.id === wallId)
  if (target === undefined) return map
  const blocksMove = patch.blocksMove ?? target.blocksMove
  const blocksLight = patch.blocksLight ?? target.blocksLight
  if (blocksMove === target.blocksMove && blocksLight === target.blocksLight) return map
  return { ...map, walls: map.walls.map((w) => (w.id === wallId ? { ...w, blocksMove, blocksLight } : w)) }
}

/** Cor da parede (`#rrggbb`); `null` volta à cor padrão e tira o campo. */
export function setWallColor(map: MapData, wallId: string, color: string | null): MapData {
  const target = map.walls.find((w) => w.id === wallId)
  if (target === undefined || (target.color ?? null) === color) return map
  return {
    ...map,
    walls: map.walls.map((w) => {
      if (w.id !== wallId) return w
      if (color !== null) return { ...w, color }
      const { color: _color, ...padrao } = w
      return padrao
    }),
  }
}

export function setScenarioLink(map: MapData, scenarioLink: string | null): MapData {
  return { ...map, scenarioLink }
}

export function addDrawing(map: MapData, drawing: Drawing): MapData {
  return { ...map, drawings: [...map.drawings, drawing] }
}

export function removeDrawing(map: MapData, drawingId: string): MapData {
  return { ...map, drawings: map.drawings.filter((d) => d.id !== drawingId) }
}

/**
 * Substitui 1 Drawing por N (0, 1 ou vários) — resultado de `eraseFromDrawing`
 * (lib/eraseGeometry.ts, agente D, F4 N1 "borracha: apagar parte"). Sem
 * precedente 1-pra-N em mapFactory.ts até este contrato (tudo aqui era
 * 1-pra-1 ou N-fixo); nasce ao lado de addDrawing/removeDrawing porque é a
 * mesma mutação de fundo (`map.drawings`), só com aridade diferente.
 */
export function replaceDrawingWithMany(map: MapData, drawingId: string, replacements: Drawing[]): MapData {
  return { ...map, drawings: [...map.drawings.filter((d) => d.id !== drawingId), ...replacements] }
}

export function updateLinePoint(map: MapData, drawingId: string, endpoint: 0 | 1, x: number, y: number): MapData {
  const drawing = map.drawings.find((d) => d.id === drawingId)
  if (!drawing || drawing.kind !== 'line') return map

  return {
    ...map,
    drawings: map.drawings.map((d) =>
      d.id === drawingId && d.kind === 'line' ? (endpoint === 0 ? { ...d, x1: x, y1: y } : { ...d, x2: x, y2: y }) : d,
    ),
  }
}

/**
 * Insere um ponto novo em `(x, y)` logo depois do índice `afterIndex` do
 * array `points` de uma Curva — mesma ideia de `insertRegionPoint`, mas sem
 * parede vinculada pra remapear (Curva é só um array de pontos solto).
 */
export function insertCurvePoint(map: MapData, drawingId: string, afterIndex: number, x: number, y: number): MapData {
  const drawing = map.drawings.find((d) => d.id === drawingId)
  if (!drawing || drawing.kind !== 'curve') return map

  return {
    ...map,
    drawings: map.drawings.map((d) => {
      if (d.id !== drawingId || d.kind !== 'curve') return d
      const points = [...d.points.slice(0, afterIndex + 1), { x, y }, ...d.points.slice(afterIndex + 1)]
      return { ...d, points }
    }),
  }
}

/**
 * Remove o ponto `index` de uma Curva. GUARDA: uma curva precisa de pelo
 * menos 2 pontos pra existir, então recusa (devolve `map` pela mesma
 * referência) quando `points.length <= 2`.
 */
export function removeCurvePoint(map: MapData, drawingId: string, index: number): MapData {
  const drawing = map.drawings.find((d) => d.id === drawingId)
  if (!drawing || drawing.kind !== 'curve') return map
  if (drawing.points.length <= 2) return map

  return {
    ...map,
    drawings: map.drawings.map((d) =>
      d.id === drawingId && d.kind === 'curve' ? { ...d, points: d.points.filter((_, i) => i !== index) } : d,
    ),
  }
}

/**
 * Move o corpo inteiro de uma Curva por delta (dx, dy), sem mudar formato —
 * desloca todos os pontos igualmente. Equivalente a `moveDrawing` restrito
 * ao kind 'curve', mas como função própria porque o corpo/handle de Curva no
 * PixiCanvas tem seu próprio mecanismo de arrasto, separado do genérico.
 */
export function moveCurve(map: MapData, drawingId: string, dx: number, dy: number): MapData {
  const drawing = map.drawings.find((d) => d.id === drawingId)
  if (!drawing || drawing.kind !== 'curve') return map

  return {
    ...map,
    drawings: map.drawings.map((d) =>
      d.id === drawingId && d.kind === 'curve' ? { ...d, points: d.points.map((p) => ({ x: p.x + dx, y: p.y + dy })) } : d,
    ),
  }
}

/**
 * Move o corpo inteiro de um Drawing por delta (dx, dy) — genérica sobre
 * `kind` porque toda variante de Drawing é só uma coleção de pontos ou de um
 * ponto+propriedades, então "mover" é sempre "somar o delta em cada
 * coordenada". Cobre os 5 kinds hoje existentes; `default` fica como rede de
 * segurança caso um kind novo apareça sem entrar aqui.
 */
export function moveDrawing(map: MapData, drawingId: string, dx: number, dy: number): MapData {
  const drawing = map.drawings.find((d) => d.id === drawingId)
  if (!drawing) return map

  return {
    ...map,
    drawings: map.drawings.map((d) => {
      if (d.id !== drawingId) return d
      switch (d.kind) {
        case 'freehand':
        case 'curve':
          return { ...d, points: d.points.map((p) => ({ x: p.x + dx, y: p.y + dy })) }
        case 'line':
          return { ...d, x1: d.x1 + dx, y1: d.y1 + dy, x2: d.x2 + dx, y2: d.y2 + dy }
        case 'circle':
          return { ...d, cx: d.cx + dx, cy: d.cy + dy }
        case 'text':
          return { ...d, x: d.x + dx, y: d.y + dy }
        // rect/ellipse/polygon (Fase 1) caíam no `default` abaixo e não se
        // moviam — bug real B3 (dossiê F4, contrato do agente B3): hit-test
        // desses 3 kinds só passou a existir nesta fase, então até aqui
        // ninguém tinha reparado que moveDrawing também os ignorava.
        case 'rect':
          return { ...d, x: d.x + dx, y: d.y + dy }
        case 'ellipse':
          return { ...d, cx: d.cx + dx, cy: d.cy + dy }
        case 'polygon':
        // `path` entra junto pelo mesmo motivo do comentário acima: ele JÁ
        // nasce clicável (`selectionHitTest.findDrawingAt`), então cair no
        // `default` faria a pessoa arrastar o caminho selecionado e nada se
        // mexer, em silêncio.
        case 'path':
          return { ...d, points: d.points.map((p) => ({ x: p.x + dx, y: p.y + dy })) }
        default:
          return d
      }
    }),
  }
}

/**
 * Variante "live" de resize por canto de Drawing rect/ellipse/polygon — SEM
 * histórico, pensada pro pointermove do arrasto (par de `commitDragHistory`
 * no pointerup, mesmo padrão de `resizeRoomCornerLive`). Delega a geometria
 * pura para `objectTransform.ts` (agente B3) — esta função só localiza o
 * Drawing no map e substitui pelo resultado. Drawing inexistente, ou de um
 * kind sem resize por canto (freehand/line/circle/curve/text): devolve `map`
 * pela mesma referência.
 *
 * `modifiers` (Onda 3, item 17, Frente B): Shift preserva a proporção
 * original, Alt redimensiona a partir do centro — repassado direto pra
 * `resizeXxxDrawing`, que já tem o default `{shift:false,alt:false}` pra
 * quem não passa nada.
 */
export function resizeDrawingCornerLive(map: MapData, drawingId: string, corner: Corner, x: number, y: number, modifiers: ResizeModifiers): MapData {
  const drawing = map.drawings.find((d) => d.id === drawingId)
  if (!drawing) return map

  let updated: Drawing
  if (drawing.kind === 'rect') updated = resizeRectDrawing(drawing, corner, x, y, modifiers)
  else if (drawing.kind === 'ellipse') updated = resizeEllipseDrawing(drawing, corner, x, y, modifiers)
  else if (drawing.kind === 'polygon') updated = resizePolygonDrawing(drawing, corner, x, y, modifiers)
  else return map

  return { ...map, drawings: map.drawings.map((d) => (d.id === drawingId ? updated : d)) }
}

/** Mesmo padrão de `resizeDrawingCornerLive`, para Prop — `resizePropBox`
 *  (objectTransform.ts) devolve o novo x/y/width/height já no formato que
 *  `Prop` usa (centro + dimensões). Prop inexistente: `map` sem mudança.
 *  `modifiers` (Onda 3, item 17): mesma regra de `resizeDrawingCornerLive`. */
export function resizePropCornerLive(map: MapData, propId: string, corner: Corner, x: number, y: number, modifiers: ResizeModifiers): MapData {
  const prop = map.props.find((p) => p.id === propId)
  if (!prop) return map
  const box = resizePropBox(prop, corner, x, y, modifiers)
  return { ...map, props: map.props.map((p) => (p.id === propId ? { ...p, ...box } : p)) }
}

/**
 * Onda 3, item 18 (Frente B) — variante "live" do raio de um Drawing
 * 'circle', par de `resizeDrawingCornerLive` acima: mesmo padrão SEM
 * histórico (pointerup fecha com `commitDragHistory`). Drawing inexistente
 * ou de outro kind: `map` sem mudança.
 */
export function resizeCircleDrawingRadiusLive(map: MapData, drawingId: string, x: number, y: number): MapData {
  const drawing = map.drawings.find((d) => d.id === drawingId)
  if (!drawing || drawing.kind !== 'circle') return map
  return { ...map, drawings: map.drawings.map((d) => (d.id === drawingId ? { ...drawing, radius: resizeCircleDrawingRadius(drawing, x, y) } : d)) }
}

// ─────────────────────────────────────────────────────────────
// STAIR (F2) — espelhos puros de addWall/removeWall/moveWall/updateWallPoint,
// com `segmentIndex` a mais porque `Stair.segments` é array (shape
// 'straight' desta fase usa sempre segmentIndex 0; 'l'/'double' futuros usam
// índices >0 sem precisar mudar a assinatura). Contrato do agente B2.
// ─────────────────────────────────────────────────────────────
export function addStair(map: MapData, stair: Stair): MapData {
  return { ...map, stairs: [...map.stairs, stair] }
}

/** Apagar a escada apaga o pino dela (`lib/stairTravel.ts`); o guardião da mão dupla desliga o par do outro andar. */
export function removeStair(map: MapData, stairId: string): MapData {
  return withoutStairPins({ ...map, stairs: map.stairs.filter((s) => s.id !== stairId) }, stairId)
}

/** Arrastar a escada leva a ligação: o pino dela anda junto (`seatStairPins`). */
export function moveStair(map: MapData, stairId: string, dx: number, dy: number): MapData {
  const moved: MapData = {
    ...map,
    stairs: map.stairs.map((s) =>
      s.id === stairId
        ? { ...s, segments: s.segments.map((seg) => ({ x1: seg.x1 + dx, y1: seg.y1 + dy, x2: seg.x2 + dx, y2: seg.y2 + dy })) }
        : s,
    ),
  }
  return seatStairPins(moved, [stairId])
}

export function updateStairPoint(map: MapData, stairId: string, segmentIndex: number, endpoint: 0 | 1, x: number, y: number): MapData {
  const edited: MapData = {
    ...map,
    stairs: map.stairs.map((s) => {
      if (s.id !== stairId) return s
      return {
        ...s,
        segments: s.segments.map((seg, i) =>
          i === segmentIndex ? (endpoint === 0 ? { ...seg, x1: x, y1: y } : { ...seg, x2: x, y2: y }) : seg,
        ),
      }
    }),
  }
  // A boca da escada pode ter mudado de lugar: o pino dela vai junto.
  return seatStairPins(edited, [stairId])
}

export function setStairDirection(map: MapData, stairId: string, direction: StairDirection): MapData {
  return { ...map, stairs: map.stairs.map((s) => (s.id === stairId ? { ...s, direction } : s)) }
}

/** Troca a forma ("Reta", "Em L", "Em U", "Espiral") de uma escada JÁ CRIADA —
 *  mesmo espelho de `setStairDirection`. Entre a reta e a espiral os lances
 *  ficam onde estão (a espiral usa o primeiro como diâmetro); a L e a U dobram
 *  o caminho com o mesmo comprimento (`segmentosDaForma`, `lib/stairs.ts`).
 *  Nos dois casos a boca (e o pino da escada) não sai do lugar. */
export function setStairShape(map: MapData, stairId: string, shape: StairShape): MapData {
  return {
    ...map,
    stairs: map.stairs.map((s) => (s.id === stairId ? { ...s, shape, segments: segmentosDaForma(s, shape) } : s)),
  }
}

/** Troca `stepWidth` (largura do lance) de uma escada JÁ CRIADA — mesmo
 *  espelho de `setStairDirection` (F4, N1 "escada pequena/média/grande").
 *  Na U, a travessa acompanha a largura para os dois lances seguirem
 *  encostados (`trechosDaUAjustados`). Escada inexistente: `map` sem mudança
 *  (o `.map` abaixo é no-op). */
export function setStairStepWidth(map: MapData, stairId: string, stepWidth: number): MapData {
  return {
    ...map,
    stairs: map.stairs.map((s) => (s.id === stairId ? { ...s, stepWidth, segments: trechosDaUAjustados({ ...s, stepWidth }) } : s)),
  }
}

/** O desenho da escada que as alças e a ficha mudam: lances, largura e curva (ausente = reta). */
export type StairGeometry = Pick<Stair, 'segments' | 'stepWidth' | 'curva'>

/**
 * Troca o desenho de uma escada JÁ CRIADA (alças do mapa e campos da ficha,
 * pedido de 10/10/2026). `curva` ausente ou 0 tira o campo: a escada volta a
 * ser a reta de sempre, sem número sobrando no arquivo. A boca pode ter
 * andado (a ponta de baixo da reta, o diâmetro da espiral): o pino da escada
 * que leva a outro andar vai junto (`seatStairPins`). Nada mudou, ou escada
 * inexistente: o MESMO mapa.
 */
export function setStairGeometry(map: MapData, stairId: string, geometry: StairGeometry): MapData {
  const stair = map.stairs.find((s) => s.id === stairId)
  if (stair === undefined) return map
  const curva = geometry.curva === undefined || geometry.curva === 0 ? undefined : geometry.curva
  // Na U, a travessa volta a ter uma largura depois de a alça mudar a largura ou escalar a escada.
  const segments = trechosDaUAjustados({ shape: stair.shape, segments: geometry.segments, stepWidth: geometry.stepWidth })
  if (stair.segments === segments && stair.stepWidth === geometry.stepWidth && stair.curva === curva) return map
  const { curva: _curvaAntiga, ...semCurva } = stair
  const next: Stair = { ...semCurva, segments, stepWidth: geometry.stepWidth, ...(curva === undefined ? {} : { curva }) }
  return seatStairPins({ ...map, stairs: map.stairs.map((s) => (s.id === stairId ? next : s)) }, [stairId])
}

/**
 * Comprimento de ponta a ponta pela ficha, com o começo (x1, y1) parado — a
 * boca, onde mora o pino da escada que leva a outro andar. Limitado a
 * `clampStairLength` casas; a curva escala junto (`withStairLength`).
 */
export function setStairLength(map: MapData, stairId: string, length: number): MapData {
  const stair = map.stairs.find((s) => s.id === stairId)
  if (stair === undefined) return map
  const clamped = clampStairLength(length, map.grid)
  // Na U só os braços crescem: a travessa fica com uma largura (escalar a escada inteira a esticaria).
  const emU = trechosDaUAjustados(stair, clamped)
  if (emU !== stair.segments) return setStairGeometry(map, stairId, { segments: emU, stepWidth: stair.stepWidth, curva: stair.curva })
  const next = withStairLength(stair, clamped, 'start')
  return next === stair ? map : setStairGeometry(map, stairId, next)
}

/** Curva pela ficha (flecha em px de mundo); 0 = reta. O limite é do desenho (`stairCurveOf`). */
export function setStairCurve(map: MapData, stairId: string, curva: number): MapData {
  const stair = map.stairs.find((s) => s.id === stairId)
  if (stair === undefined || !Number.isFinite(curva)) return map
  return setStairGeometry(map, stairId, { segments: stair.segments, stepWidth: stair.stepWidth, curva })
}

/**
 * Gira a escada `degrees` (horário) em volta do centro dela, pela ficha
 * (`lib/stairRotation.ts`): os lances giram, a curva fica, e o pino da escada
 * que leva a outro andar vai junto com a boca. Nada a girar: o MESMO mapa.
 */
export function rotateStair(map: MapData, stairId: string, degrees: number): MapData {
  const stair = map.stairs.find((s) => s.id === stairId)
  if (stair === undefined) return map
  const next = rotateStairBy(stair, degrees)
  return next === stair ? map : setStairGeometry(map, stairId, next)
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

/** VISTA DOS MÓVEIS da cena (`MapData.vistaDosMoveis`, Meio-Termo). `undefined`
 * volta ao padrão "de cima" e TIRA o campo. Ligar ou desligar o mapa inteiro
 * APAGA as escolhas feitas objeto por objeto (`Prop.mobiliaTresQuartos`), no
 * mesmo mapa devolvido (um passo só do desfazer). A mesma vista, sem escolha
 * por objeto para apagar, devolve o mesmo `map`. */
export function definirVistaDosMoveis(map: MapData, vista: MapData['vistaDosMoveis']): MapData {
  const comEscolha = map.props.some((p) => 'mobiliaTresQuartos' in p)
  if (map.vistaDosMoveis === vista && !comEscolha) return map
  const { vistaDosMoveis: _antes, ...semVista } = map
  const semEscolhas: Omit<MapData, 'vistaDosMoveis'> = comEscolha ? { ...semVista, props: map.props.map((p) => comTresQuartosGravado(p, undefined)) } : semVista
  return vista === undefined ? semEscolhas : { ...semEscolhas, vistaDosMoveis: vista }
}

/**
 * VISTA 3/4 POR OBJETO (pedido de 15/11/2026: "quando escolhe um objeto de
 * 3/4 ele não pode mudar os outros"): põe os móveis de `ids` em 3/4 (`true`)
 * ou de cima (`false`). `Prop.mobiliaTresQuartos` só é gravado quando difere
 * da vista do mapa; igual a ela, o campo SAI (o móvel volta a seguir o mapa).
 * Fica de fora o que a vista não muda (`aceitaTresQuartos`: objeto de imagem,
 * tapete, desenho em linhas). Nada a mudar devolve o MESMO mapa.
 */
export function definirTresQuartosDosMoveis(map: MapData, ids: readonly string[], ligada: boolean): MapData {
  const gravado = ligada === (map.vistaDosMoveis === 'tres-quartos') ? undefined : ligada
  const alvos = new Set(ids)
  let mudou = false
  const props = map.props.map((p) => {
    if (!alvos.has(p.id) || !aceitaTresQuartos(p)) return p
    const novo = comTresQuartosGravado(p, gravado)
    if (novo !== p) mudou = true
    return novo
  })
  return mudou ? { ...map, props } : map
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

/**
 * Pino novo no ponto clicado, sem descrição e sem imagem — o painel completa
 * depois. `icon` é opcional e o padrão é a AUSÊNCIA: quem não escolhe símbolo
 * crava o pino de hoje, com o glifo de `kind`. O MINIGAME nasce com o desafio
 * do protótipo (cópia de `MINIGAME_PADRAO`): sem ele, o pino não teria o que
 * propor ao jogador.
 */
export function buildPin(id: string, point: Point, kind: PinKind, icon?: PinIcon): Pin {
  const base: Pin = { id, x: point.x, y: point.y, kind, description: '', image: null }
  const pin = kind === 'minigame' ? { ...base, minigame: minigamePadrao() } : base
  return icon === undefined ? pin : { ...pin, icon }
}

export function addPin(map: MapData, pin: Pin): MapData {
  return { ...map, pins: [...map.pins, pin] }
}

/**
 * Tipo, símbolo, forma (com ou sem haste), descrição, nota do mestre, imagem,
 * trava e destino (pino de viagem) do pino.
 * Id inexistente ou nada mudando devolve o mesmo `map`.
 */
export function updatePin(
  map: MapData,
  id: string,
  patch: Partial<Pick<Pin, 'kind' | 'icon' | 'semHaste' | 'cor' | 'escala' | 'description' | 'nome' | 'image' | 'locked' | 'destino' | 'passagem' | 'passe' | 'mudo' | 'motivo' | 'rotulo' | 'saidas' | 'item' | 'abreCom' | 'presoA' | 'portaLigada' | 'aguaLigada' | 'minigame' | 'marco' | 'lerDePerto' | 'segredo' | 'colecao' | 'loja' | 'daVista' | 'transicao' | 'cenario'>>,
): MapData {
  const pin = map.pins.find((p) => p.id === id)
  if (!pin) return map
  const next = { ...pin, ...patch }
  // ITEM PEGÁVEL: ligar, renomear ou trocar "pega sem pedir" é mudança;
  // desligar um item que nunca existiu não é.
  const sameItem = next.item?.nome === pin.item?.nome && next.item?.livre === pin.item?.livre
  // `locked` por veracidade, não por igualdade estrita: `undefined` === false é
  // o contrato de compatibilidade do schema (types/map.ts), e `false !== undefined`
  // faria destravar um pino nunca travado empurrar uma entrada de undo vazia.
  if (
    next.kind === pin.kind &&
    // `icon` também é opcional: `undefined` é "sem símbolo", e tirar o símbolo
    // de um pino que nunca teve não pode empurrar entrada vazia no histórico.
    next.icon === pin.icon &&
    // Sem haste: opcional, só `true` liga. Desligar o que nunca foi ligado
    // (`undefined` sobre ausente) não é mudança.
    next.semHaste === pin.semHaste &&
    // Cor e tamanho (fatia 14): opcionais; voltar ao padrão o que já era padrão não é mudança.
    next.cor === pin.cor &&
    next.escala === pin.escala &&
    next.description === pin.description &&
    // Nome só do mestre: opcional, `undefined` = sem nome.
    next.nome === pin.nome &&
    // Nota do mestre é opcional: `undefined` === '' (sem nota). Apagar a nota
    // de um pino que nunca teve não empurra entrada vazia no histórico.
    next.image === pin.image &&
    !!next.locked === !!pin.locked &&
    // Marco e "ler só de perto": opcionais também — desligar o que nunca foi
    // ligado (`undefined` sobre ausente) não é mudança.
    next.marco === pin.marco &&
    next.lerDePerto === pin.lerDePerto &&
    // Mesma regra: desligar um pino que nunca foi ligado não é mudança.
    sameDestination(next.destino, pin.destino) &&
    // Encruzilhada: acrescentar, desligar ou renomear uma saída é mudança;
    // escrever de novo o mesmo nome não é.
    sameExits(next, pin) &&
    // E aqui também: `undefined` === 'pede'. Escolher "Pede ao mestre" num
    // pino que nunca teve modo não empurra entrada vazia no histórico.
    passageOf(next) === passageOf(pin) &&
    // Preso à ficha: soltar um pino que nunca foi preso não é mudança.
    next.presoA === pin.presoA &&
    // Alavanca: desligar uma alavanca que nunca foi ligada não é mudança.
    next.portaLigada === pin.portaLigada &&
    // Alavanca ligada a uma água (08/12/2026): a mesma regra.
    next.aguaLigada === pin.aguaLigada &&
    // Minigame: por valor — o painel grava um objeto novo a cada mudança, e
    // gravar o mesmo desafio de novo não é mudança.
    sameMinigame(next.minigame, pin.minigame) &&
    sameItem &&
    // CHAVE ABRE PORTA: `undefined` === sem chave; apagar um campo vazio não é mudança.
    next.abreCom === pin.abreCom &&
    // "Aceita tentativas" do trancado: só `true` é mudo, ausente é aceita.
    (next.mudo === true) === (pin.mudo === true) &&
    // Fechadura com segredo: gravar a mesma combinação de novo não é mudança.
    sameLock(next.segredo, pin.segredo) &&
    // Motivo do bloqueio: `undefined` é "Está trancada". Tirar o motivo de
    // quem nunca teve não é mudança; trocar "Desabou" por "Alagada" é.
    next.motivo === pin.motivo &&
    // PASSE: trocar o item ou marcar/desmarcar uma ficha é mudança; gravar o
    // mesmo passe (ou apagar um que nunca existiu) não é.
    samePinPass(next.passe, pin.passe) &&
    // Coleção de pistas: gravar a mesma peça de novo não é mudança.
    sameColecao(next.colecao, pin.colecao) &&
    // LOJA COM PREÇOS: gravar a mesma lista de novo, ou tirar a loja de um
    // pino que nunca teve, não é mudança.
    sameLoja(next.loja, pin.loja) &&
    // "Dá vista": ausente é "não dá vista", e desligar o que nunca foi ligado não é mudança.
    next.daVista === pin.daVista &&
    // Transição especial: tirar de quem nunca teve, ou gravar a mesma de novo, não é mudança.
    sameTransicao(next.transicao, pin.transicao) &&
    // Animação do cenário: gravar a mesma de novo, ou tirar de quem nunca teve, não é mudança.
    sameCenario(next.cenario, pin.cenario)
  ) {
    return map
  }
  return { ...map, pins: map.pins.map((p) => (p.id === id ? next : p)) }
}

/**
 * TRANSIÇÃO ESPECIAL da escada. `undefined` tira. Escada inexistente ou a
 * mesma escolha devolve o mesmo `map` (nada vai para o histórico).
 */
export function updateStairTransicao(map: MapData, stairId: string, transicao: TransicaoEscolhida | undefined): MapData {
  const stair = map.stairs.find((s) => s.id === stairId)
  if (!stair || sameTransicao(stair.transicao, transicao)) return map
  return { ...map, stairs: map.stairs.map((s) => (s.id === stairId ? { ...s, transicao } : s)) }
}

/**
 * Posição do pino durante o arrasto do mestre. Sem snap de propósito: o pino é
 * anotação e fica ONDE o mestre soltou, a mesma regra de `buildPin`.
 *
 * Não checa `locked` aqui — quem decide se o gesto começa é o `pointerdown` de
 * `pixi/PixiCanvas.tsx`, do mesmo jeito que o arrasto de Token faz com
 * `canInteract`. Id inexistente ou posição igual devolve o mesmo `map`, para o
 * `set` da store nem acontecer (dezenas de pointermove por gesto).
 */
export function setPinPosition(map: MapData, id: string, x: number, y: number): MapData {
  const pin = map.pins.find((p) => p.id === id)
  if (!pin || (pin.x === x && pin.y === y)) return map
  return { ...map, pins: map.pins.map((p) => (p.id === id ? { ...p, x, y } : p)) }
}

export function removePin(map: MapData, id: string): MapData {
  if (!map.pins.some((p) => p.id === id)) return map
  return { ...map, pins: map.pins.filter((p) => p.id !== id) }
}

/** Nome padrão da zona nova. */
export const DEFAULT_CONCEAL_ZONE_NAME = 'Zona oculta'

/** Zona retangular a partir de dois cantos quaisquer do arrasto (ordem horária a partir do canto de cima à esquerda). */
export function buildConcealZoneFromDraft(id: string, start: Point, end: Point, name: string = DEFAULT_CONCEAL_ZONE_NAME): ConcealZone {
  const minX = Math.min(start.x, end.x)
  const maxX = Math.max(start.x, end.x)
  const minY = Math.min(start.y, end.y)
  const maxY = Math.max(start.y, end.y)
  return {
    id,
    name,
    revealed: false,
    points: [
      { x: minX, y: minY },
      { x: maxX, y: minY },
      { x: maxX, y: maxY },
      { x: minX, y: maxY },
    ],
  }
}

export function addConcealZone(map: MapData, zone: ConcealZone): MapData {
  return { ...map, concealZones: [...map.concealZones, zone] }
}

/** Nome e "Revelar para jogadores". Id inexistente ou nada mudando devolve o mesmo `map`. */
export function updateConcealZone(map: MapData, id: string, patch: Partial<Pick<ConcealZone, 'name' | 'revealed'>>): MapData {
  const zone = map.concealZones.find((z) => z.id === id)
  if (!zone) return map
  const next = { ...zone, ...patch }
  if (next.name === zone.name && next.revealed === zone.revealed) return map
  return { ...map, concealZones: map.concealZones.map((z) => (z.id === id ? next : z)) }
}

export function removeConcealZone(map: MapData, id: string): MapData {
  if (!map.concealZones.some((z) => z.id === id)) return map
  return { ...map, concealZones: map.concealZones.filter((z) => z.id !== id) }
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
