import type { AreaTrigger, Desafio, DoorKind, Drawing, Hazard, MapData, Pin, Prop, Region, RegionPoint, Stair, StairDirection, Token, Wall } from '../types/map'
import type { Bounds, Point } from '../pixi/world'
import { AREA_TRIGGER_LABELS, regionAreaName, triggersWithRegions } from './areaTriggers'
import { contextoDeCamadas } from './camadas/consulta'
import type { ItemPorTipo, TipoDeObjeto } from './camadas/padrao'
import { conteudoDe, mobiliaDoConteudo, NOME_DO_OBJETO, resumoDoConteudo } from './conteudoDoObjeto'
import { HAZARD_LABELS, hazardRooms } from './hazards'
import { canInteract } from './itemTransform'
import { isEditableTarget, type ShortcutEvent } from './keymap'
import { pointsBoundingBox, propBoundingBox, tokenBoundingBox } from './objectTransform'
import { PIN_HEAD_OFFSET, PIN_HEAD_RADIUS, PIN_HEIGHT, escalaDoPino, pinSummary } from './pins'
import { pinFocusPoint } from './pinTravel'
import { stairCenterlineSamples } from './stairCurve'
import { isStairPin } from './stairTravel'
import { isPointInPolygon } from './selectionHitTest'
import { selectionSingle, type SelectionItem, type SelectionSet } from './selectionModel'
import { parseHexColor, tokenFillColor } from './tokenColor'

/**
 * LISTA DE OBJETOS DO MAPA — o que a seção "Objetos do mapa" mostra, puro:
 * sem DOM, sem store, sem Pixi. Com 30 salas, achar a "Cripta" era rolar o
 * mapa no olho; aqui cada objeto da CENA ABERTA vira uma linha com o nome, o
 * ponto que a câmera centraliza e a caixa que precisa caber na tela.
 *
 * Só o que tem nome para o mestre procurar: Sala (a Região com `room`),
 * Porta (a parede com `door`), Pino, Token e Texto — e o que o mestre PREPARA
 * para a sessão e precisa achar na hora: o objeto que guarda coisas (baú,
 * caixa, barril), a Escada, o Desafio, o Gatilho de área e a Zona de perigo.
 * Parede sem porta, região comum, mobília que não guarda nada e desenho que
 * não é texto ficariam na lista como dezenas de linhas iguais e sem nome.
 *
 * É lista do MESTRE: nada daqui vai ao jogador (a tela dele nem monta a
 * seção), por isso o nome da sala secreta e o pino oculto aparecem.
 */

export type MapObjectKind = 'room' | 'door' | 'pin' | 'token' | 'text' | 'prop' | 'stair' | 'challenge' | 'trigger' | 'hazard'

export interface MapObjectEntry {
  /** `tipo:id` — único na lista; marca a linha do objeto selecionado. */
  key: string
  kind: MapObjectKind
  id: string
  /** O que a linha mostra e o que a busca procura primeiro. */
  name: string
  /** O que distingue linhas de mesmo nome: as salas de uma porta. Vazio = nada. */
  detail: string
  /**
   * Por que o clique leva até lá mas NÃO seleciona — a mesma regra do clique
   * no mapa (camada travada ou oculta, parede travada, pino oculto no
   * editor). `null` = seleciona.
   */
  blockedReason: string | null
  /** `#rrggbb` da marca da linha: o chão da sala ou o disco do token. */
  color: string | null
  /** Pino de viagem: a marca é a cabeça escura dele, como no mapa. */
  travel: boolean
  /** Ponto do mundo que vai ao meio da área livre do canvas. */
  focus: Point
  /** Caixa do objeto no mundo: a câmera afasta se ela não couber. */
  bounds: Bounds
  /**
   * O item DO MAPA por trás da linha, quando não é ela mesma: o gatilho e a
   * zona de perigo moram numa sala; o desafio pode estar preso a um objeto. É
   * o que o clique seleciona e o que o arrasto leva a uma camada. `null` = não
   * há item (desafio solto no mapa): a câmera só vai até lá. Ausente = a
   * própria linha, pelo tipo dela.
   */
  target?: SelectionItem | null
}

/** Grupos da lista, na ordem da tela, com o nome que o resto do app já usa. */
export const MAP_OBJECT_GROUPS: readonly { kind: MapObjectKind; label: string }[] = [
  { kind: 'room', label: 'Salas' },
  { kind: 'door', label: 'Portas' },
  { kind: 'pin', label: 'Pinos' },
  { kind: 'token', label: 'Tokens' },
  { kind: 'text', label: 'Textos' },
  { kind: 'prop', label: 'Baús, cofres, caixas e barris' },
  { kind: 'stair', label: 'Escadas' },
  { kind: 'challenge', label: 'Desafios' },
  { kind: 'trigger', label: 'Gatilhos' },
  { kind: 'hazard', label: 'Zonas de perigo' },
]

const GROUP_ORDER: Record<MapObjectKind, number> = { room: 0, door: 1, pin: 2, token: 3, text: 4, prop: 5, stair: 6, challenge: 7, trigger: 8, hazard: 9 }

/** Mesmo nome do tipo que o painel "Tipo de porta" mostra. */
const DOOR_NAMES: Record<DoorKind, string> = { normal: 'Porta', double: 'Porta dupla', gate: 'Portão' }

/** Escada não tem nome: o que separa uma da outra na lista é para onde ela leva. */
const STAIR_DIRECTION_NAMES: Record<StairDirection, string> = { up: 'sobe', down: 'desce' }

/** Linha da lista é uma linha só: texto longo do pino ou do rótulo vira isto, com reticências. */
const MAX_NAME_CHARS = 60
/** Largura média de um caractere e altura de linha do rótulo, em fração do tamanho da fonte (só para a caixa do texto). */
const TEXT_CHAR_WIDTH_EM = 0.6
const TEXT_LINE_HEIGHT_EM = 1.25
/** Porta a até esta fração de célula do contorno de uma sala é porta DELA. */
const DOOR_ROOM_TOLERANCE_CELLS = 0.25

const COLLATOR = new Intl.Collator('pt-BR', { numeric: true, sensitivity: 'base' })

export function mapObjectKey(kind: MapObjectKind, id: string): string {
  return `${kind}:${id}`
}

/** Primeira linha com texto, cortada em `MAX_NAME_CHARS` com reticências. */
function oneLine(text: string): string {
  const first = text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .find((line) => line !== '') ?? ''
  return first.length > MAX_NAME_CHARS ? `${first.slice(0, MAX_NAME_CHARS - 1).trimEnd()}…` : first
}

function hexOf(value: number): string {
  return `#${value.toString(16).padStart(6, '0')}`
}

function centerOf(bounds: Bounds): Point {
  return { x: (bounds.minX + bounds.maxX) / 2, y: (bounds.minY + bounds.maxY) / 2 }
}

/** Mesma regra de camada do clique no mapa, pelo ponto único: a camada do item é a escolhida, ou a do tipo. */
function layerBlock<K extends TipoDeObjeto>(map: MapData, tipo: K, item: ItemPorTipo[K]): string | null {
  const camadas = contextoDeCamadas(map)
  const camada = camadas.camadaDe(tipo, item)
  if (!camadas.mestreVe(camada)) return 'camada oculta'
  if (camadas.travada(camada)) return 'camada travada'
  return null
}

function distanceToSegment(p: Point, a: Point, b: Point): number {
  const dx = b.x - a.x
  const dy = b.y - a.y
  const lengthSquared = dx * dx + dy * dy
  const t = lengthSquared === 0 ? 0 : Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / lengthSquared))
  return Math.hypot(p.x - (a.x + t * dx), p.y - (a.y + t * dy))
}

/** Sala com nome, pronta para achar as portas dela: nome aparado e caixa calculados uma vez. */
interface NamedRoom {
  id: string
  name: string
  points: RegionPoint[]
  /** `null` = sala sem ponto: só a porta que já é dela (`regionId`) a encontra. */
  box: Bounds | null
}

/**
 * As Salas com nome, na ordem do mapa. Sai uma vez por lista, não uma vez por
 * porta: aparar o nome e medir a caixa de cada sala para cada porta era
 * O(portas x salas) e dominava a lista num mapa grande.
 */
function namedRoomsOf(regions: readonly Region[]): NamedRoom[] {
  const rooms: NamedRoom[] = []
  for (const region of regions) {
    const name = region.room?.name.trim() ?? ''
    if (name === '') continue
    rooms.push({ id: region.id, name, points: region.points, box: pointsBoundingBox(region.points) })
  }
  return rooms
}

/** A porta está no contorno (ou dentro) desta sala? */
function roomHasDoorAt(room: NamedRoom, point: Point, tolerance: number): boolean {
  const { box, points } = room
  if (box === null) return false
  if (point.x < box.minX - tolerance || point.x > box.maxX + tolerance || point.y < box.minY - tolerance || point.y > box.maxY + tolerance) return false
  if (isPointInPolygon(point, points)) return true
  return points.some((a, i) => distanceToSegment(point, a, points[(i + 1) % points.length]) <= tolerance)
}

/** As salas da porta, por nome, em ordem alfabética: "Adega e Corredor". */
function doorRoomNames(rooms: readonly NamedRoom[], grid: number, wall: Wall): string[] {
  const middle = { x: (wall.x1 + wall.x2) / 2, y: (wall.y1 + wall.y2) / 2 }
  const tolerance = grid * DOOR_ROOM_TOLERANCE_CELLS
  const names = new Set<string>()
  for (const room of rooms) {
    if (room.id === wall.regionId || roomHasDoorAt(room, middle, tolerance)) names.add(room.name)
  }
  return [...names].sort(COLLATOR.compare)
}

function doorRooms(rooms: readonly NamedRoom[], grid: number, wall: Wall): string {
  return doorRoomNames(rooms, grid, wall).join(' e ')
}

/**
 * As salas de uma porta, as mesmas da lista "Objetos do mapa", em ordem
 * alfabética; vazio para parede lisa, porta solta ou id que não existe. A
 * cabeça da ficha liga as duas com '↔' (`CabecaDaSelecao.ondeDaPorta`).
 */
export function salasDaPorta(map: MapData, wallId: string): string[] {
  const wall = map.walls.find((w) => w.id === wallId)
  return wall !== undefined && wall.door !== null ? doorRoomNames(namedRoomsOf(map.regions), map.grid, wall) : []
}

/** A linha de uma Sala (`null` para região comum ou sem ponto). Exportada para a busca em todas as cenas (`lib/buscaNaAventura.ts`). */
export function roomEntry(map: MapData, region: Region): MapObjectEntry | null {
  if (region.room === undefined) return null
  const box = pointsBoundingBox(region.points)
  if (box === null) return null
  const parsed = parseHexColor(region.fillColor)
  return {
    key: mapObjectKey('room', region.id),
    kind: 'room',
    id: region.id,
    name: region.room.name.trim() || 'Sala sem nome',
    detail: '',
    // Sala TRAVADA continua clicável no mapa: é pelo painel dela que se destrava.
    blockedReason: layerBlock(map, 'regiao', region),
    color: parsed === null ? null : hexOf(parsed),
    travel: false,
    focus: centerOf(box),
    bounds: box,
  }
}

/** `rooms` = `namedRoomsOf(map.regions)`, preparado por quem chama. */
function doorEntry(map: MapData, wall: Wall, rooms: readonly NamedRoom[]): MapObjectEntry | null {
  if (wall.door === null) return null
  const bounds = { minX: Math.min(wall.x1, wall.x2), minY: Math.min(wall.y1, wall.y2), maxX: Math.max(wall.x1, wall.x2), maxY: Math.max(wall.y1, wall.y2) }
  return {
    key: mapObjectKey('door', wall.id),
    kind: 'door',
    id: wall.id,
    name: DOOR_NAMES[wall.door.kind] ?? 'Porta',
    detail: doorRooms(rooms, map.grid, wall),
    // Parede travada sai do clique do mapa (`hitTestMap`): aqui também.
    blockedReason: layerBlock(map, 'parede', wall) ?? (canInteract(wall) ? null : 'parede travada'),
    color: null,
    travel: false,
    focus: centerOf(bounds),
    bounds,
  }
}

/**
 * Caixa do pino com a geometria do toque (`findPinAt`, lib/pins.ts): cabeça e
 * haste até a ponta cravada; no pino "só o círculo" (`semHaste`), só a cabeça —
 * o vão até a ponta é chão, e a caixa não pode pegar o que ninguém vê.
 */
function pinBounds(pin: Pin): Bounds {
  // Tamanho do pino (fatia 14): a caixa cresce com o desenho e o toque.
  const e = escalaDoPino(pin)
  const raio = PIN_HEAD_RADIUS * e
  const bottom = pin.semHaste === true ? pin.y - (PIN_HEAD_OFFSET - PIN_HEAD_RADIUS) * e : pin.y
  return { minX: pin.x - raio, minY: pin.y - PIN_HEIGHT * e, maxX: pin.x + raio, maxY: bottom }
}

function pinEntry(map: MapData, pin: Pin): MapObjectEntry {
  return {
    key: mapObjectKey('pin', pin.id),
    kind: 'pin',
    id: pin.id,
    // Pino não tem outro nome: a descrição, ou o resumo que o painel já usa.
    name: oneLine(pinSummary(pin)),
    detail: '',
    blockedReason: layerBlock(map, 'pino', pin) ?? (pin.hidden ? 'oculto no editor' : null),
    color: null,
    travel: pin.kind === 'viagem',
    focus: pinFocusPoint(pin),
    bounds: pinBounds(pin),
  }
}

function tokenEntry(map: MapData, token: Token): MapObjectEntry {
  return {
    key: mapObjectKey('token', token.id),
    kind: 'token',
    id: token.id,
    name: token.name.trim() || 'Token sem nome',
    detail: '',
    // Token travado ou oculto no editor continua clicável no mapa; só a camada tira.
    blockedReason: layerBlock(map, 'ficha', token),
    color: hexOf(tokenFillColor(token)),
    travel: false,
    focus: { x: token.x, y: token.y },
    bounds: tokenBoundingBox(token, map.grid),
  }
}

function textEntry(map: MapData, drawing: Drawing): MapObjectEntry | null {
  if (drawing.kind !== 'text') return null
  const lines = drawing.text.split(/\r?\n/)
  const longest = lines.reduce((max, line) => Math.max(max, line.length), 1)
  const bounds = {
    minX: drawing.x,
    minY: drawing.y,
    maxX: drawing.x + longest * drawing.fontSize * TEXT_CHAR_WIDTH_EM,
    maxY: drawing.y + lines.length * drawing.fontSize * TEXT_LINE_HEIGHT_EM,
  }
  return {
    key: mapObjectKey('text', drawing.id),
    kind: 'text',
    id: drawing.id,
    name: oneLine(drawing.text) || 'Texto vazio',
    detail: '',
    blockedReason: layerBlock(map, 'desenho', drawing),
    color: null,
    travel: false,
    focus: centerOf(bounds),
    bounds,
  }
}

/** A linha do objeto que guarda coisas (baú, caixa, barril e os destroços deles); `null` para a mobília comum. */
function propEntry(map: MapData, prop: Prop): MapObjectEntry | null {
  const mobilia = mobiliaDoConteudo(prop)
  if (mobilia === null) return null
  const conteudo = conteudoDe(prop)
  return {
    key: mapObjectKey('prop', prop.id),
    kind: 'prop',
    id: prop.id,
    name: NOME_DO_OBJETO[mobilia],
    // "3 itens, 35 moedas, Cobra": o que separa um baú do outro.
    detail: conteudo === null ? '' : resumoDoConteudo(conteudo),
    blockedReason: layerBlock(map, 'objeto', prop),
    color: null,
    travel: false,
    focus: { x: prop.x, y: prop.y },
    bounds: propBoundingBox(prop),
  }
}

/**
 * A linha de QUALQUER objeto, mesmo a mobília comum que a lista Objetos do mapa não mostra (a alavanca, a roda, a
 * válvula): o "ir até lá" da automação dos acionáveis (fatia d2, a lista Alavancas do mapa e o "Movida por") usa esta.
 * O nome é o do rótulo do jogador ou vazio: quem chama já tem o nome certo. `null` se o objeto saiu do mapa.
 */
export function entradaDoObjeto(map: MapData, propId: string): MapObjectEntry | null {
  const prop = map.props.find((p) => p.id === propId)
  if (prop === undefined) return null
  const daLista = propEntry(map, prop)
  if (daLista !== null) return daLista
  return {
    key: mapObjectKey('prop', prop.id),
    kind: 'prop',
    id: prop.id,
    name: prop.playerLabel ?? '',
    detail: '',
    blockedReason: layerBlock(map, 'objeto', prop),
    color: null,
    travel: false,
    focus: { x: prop.x, y: prop.y },
    bounds: propBoundingBox(prop),
  }
}

/** A linha de uma Escada (`null` sem trecho nenhum). A caixa é a da linha do meio, alargada pela largura do degrau. */
function stairEntry(map: MapData, stair: Stair): MapObjectEntry | null {
  const line = pointsBoundingBox(stairCenterlineSamples(stair))
  if (line === null) return null
  const half = stair.stepWidth / 2
  const bounds = { minX: line.minX - half, minY: line.minY - half, maxX: line.maxX + half, maxY: line.maxY + half }
  return {
    key: mapObjectKey('stair', stair.id),
    kind: 'stair',
    id: stair.id,
    name: 'Escada',
    detail: STAIR_DIRECTION_NAMES[stair.direction] ?? '',
    blockedReason: layerBlock(map, 'escada', stair),
    color: null,
    travel: false,
    focus: centerOf(bounds),
    bounds,
  }
}

/** A linha de um Desafio com lugar no mapa (`null` para o desafio sem lugar, ou preso a um objeto que sumiu). */
function challengeEntry(map: MapData, desafio: Desafio): MapObjectEntry | null {
  const { lugar } = desafio
  if (lugar.tipo === 'nenhum') return null
  const base: Pick<MapObjectEntry, 'key' | 'kind' | 'id' | 'name' | 'color' | 'travel'> = {
    key: mapObjectKey('challenge', desafio.id),
    kind: 'challenge',
    id: desafio.id,
    name: desafio.nome.trim() || 'Desafio sem nome',
    color: null,
    travel: false,
  }
  if (lugar.tipo === 'objeto') {
    const prop = map.props.find((p) => p.id === lugar.propId)
    if (prop === undefined) return null
    const mobilia = mobiliaDoConteudo(prop)
    return {
      ...base,
      detail: mobilia === null ? 'num objeto' : `em ${NOME_DO_OBJETO[mobilia]}`,
      blockedReason: layerBlock(map, 'objeto', prop),
      focus: { x: prop.x, y: prop.y },
      bounds: propBoundingBox(prop),
      target: { kind: 'prop', id: prop.id },
    }
  }
  // Solto no mapa: uma célula em volta do ponto, para a câmera ter o que enquadrar.
  const half = map.grid / 2
  return {
    ...base,
    detail: '',
    blockedReason: null,
    focus: { x: lugar.x, y: lugar.y },
    bounds: { minX: lugar.x - half, minY: lugar.y - half, maxX: lugar.x + half, maxY: lugar.y + half },
    target: null,
  }
}

/** A linha de um Gatilho de área: "Armadilha" + a área onde ele mora, que é o que o clique seleciona. */
function triggerEntry(map: MapData, trigger: AreaTrigger, region: Region): MapObjectEntry | null {
  const box = pointsBoundingBox(region.points)
  if (box === null) return null
  return {
    key: mapObjectKey('trigger', trigger.id),
    kind: 'trigger',
    id: trigger.id,
    name: AREA_TRIGGER_LABELS[trigger.kind] ?? 'Gatilho',
    detail: regionAreaName(region),
    blockedReason: layerBlock(map, 'regiao', region),
    color: null,
    travel: false,
    focus: centerOf(box),
    bounds: box,
    target: { kind: 'region', id: region.id },
  }
}

/** A linha de uma Zona de perigo: "Fogo" + as salas dela; a câmera enquadra todas, o clique seleciona a primeira. */
function hazardEntry(map: MapData, hazard: Hazard): MapObjectEntry | null {
  const rooms = hazardRooms(map, hazard).flatMap((room) => {
    const box = pointsBoundingBox(room.points)
    return box === null ? [] : [{ room, box }]
  })
  const first = rooms[0]
  if (first === undefined) return null
  const bounds = rooms.reduce<Bounds>(
    (all, { box }) => ({ minX: Math.min(all.minX, box.minX), minY: Math.min(all.minY, box.minY), maxX: Math.max(all.maxX, box.maxX), maxY: Math.max(all.maxY, box.maxY) }),
    first.box,
  )
  return {
    key: mapObjectKey('hazard', hazard.id),
    kind: 'hazard',
    id: hazard.id,
    name: HAZARD_LABELS[hazard.kind] ?? 'Zona de perigo',
    detail: rooms.map(({ room }) => regionAreaName(room)).join(', '),
    blockedReason: layerBlock(map, 'regiao', first.room),
    color: null,
    travel: false,
    focus: centerOf(bounds),
    bounds,
    target: { kind: 'region', id: first.room.id },
  }
}

/**
 * O que o mestre prepara para a sessão, sem ordem: baús, escadas, desafios,
 * gatilhos e zonas de perigo. Exportada para a busca em todas as cenas
 * (`lib/buscaNaAventura.ts`), que acha os mesmos tipos nas cenas de fundo.
 */
export function preparedObjectsOf(map: MapData): MapObjectEntry[] {
  const entries: MapObjectEntry[] = []
  const push = (entry: MapObjectEntry | null): void => {
    if (entry !== null) entries.push(entry)
  }
  for (const prop of map.props) push(propEntry(map, prop))
  for (const stair of map.stairs) push(stairEntry(map, stair))
  for (const desafio of map.desafios ?? []) push(challengeEntry(map, desafio))
  for (const { trigger, region } of triggersWithRegions(map)) push(triggerEntry(map, trigger, region))
  for (const hazard of map.hazards ?? []) push(hazardEntry(map, hazard))
  return entries
}

function byGroupThenName(a: MapObjectEntry, b: MapObjectEntry): number {
  return GROUP_ORDER[a.kind] - GROUP_ORDER[b.kind] || COLLATOR.compare(a.name, b.name) || COLLATOR.compare(a.detail, b.detail) || a.id.localeCompare(b.id)
}

/** Os objetos da cena aberta, na ordem da lista: por grupo, e em ordem alfabética dentro dele. */
export function mapObjectsOf(map: MapData): MapObjectEntry[] {
  const entries: MapObjectEntry[] = []
  for (const region of map.regions) {
    const entry = roomEntry(map, region)
    if (entry !== null) entries.push(entry)
  }
  const rooms = map.walls.some((wall) => wall.door !== null) ? namedRoomsOf(map.regions) : []
  for (const wall of map.walls) {
    const entry = doorEntry(map, wall, rooms)
    if (entry !== null) entries.push(entry)
  }
  // O pino da escada que leva a outro andar não é objeto da lista: a escada é.
  for (const pin of map.pins) if (!isStairPin(pin)) entries.push(pinEntry(map, pin))
  for (const token of map.tokens) entries.push(tokenEntry(map, token))
  for (const drawing of map.drawings) {
    const entry = textEntry(map, drawing)
    if (entry !== null) entries.push(entry)
  }
  entries.push(...preparedObjectsOf(map))
  return entries.sort(byGroupThenName)
}

/**
 * A linha de UM objeto, montada do mapa de agora — `null` se ele saiu do mapa
 * (ou nunca foi objeto da lista). É o que o clique usa: a lista pode ter sido
 * desenhada antes de o token andar.
 */
export function mapObjectOf(map: MapData, key: string): MapObjectEntry | null {
  const cut = key.indexOf(':')
  if (cut < 0) return null
  const kind = key.slice(0, cut)
  const id = key.slice(cut + 1)
  switch (kind) {
    case 'room': {
      const region = map.regions.find((r) => r.id === id)
      return region ? roomEntry(map, region) : null
    }
    case 'door': {
      const wall = map.walls.find((w) => w.id === id)
      // Parede sem porta não paga a preparação das salas: devolve null como antes.
      return wall !== undefined && wall.door !== null ? doorEntry(map, wall, namedRoomsOf(map.regions)) : null
    }
    case 'pin': {
      const pin = map.pins.find((p) => p.id === id)
      return pin ? pinEntry(map, pin) : null
    }
    case 'token': {
      const token = map.tokens.find((t) => t.id === id)
      return token ? tokenEntry(map, token) : null
    }
    case 'text': {
      const drawing = map.drawings.find((d) => d.id === id)
      return drawing ? textEntry(map, drawing) : null
    }
    case 'prop': {
      const prop = map.props.find((p) => p.id === id)
      return prop ? propEntry(map, prop) : null
    }
    case 'stair': {
      const stair = map.stairs.find((s) => s.id === id)
      return stair ? stairEntry(map, stair) : null
    }
    case 'challenge': {
      const desafio = (map.desafios ?? []).find((d) => d.id === id)
      return desafio ? challengeEntry(map, desafio) : null
    }
    case 'trigger': {
      const found = triggersWithRegions(map).find(({ trigger }) => trigger.id === id)
      return found ? triggerEntry(map, found.trigger, found.region) : null
    }
    case 'hazard': {
      const hazard = (map.hazards ?? []).find((h) => h.id === id)
      return hazard ? hazardEntry(map, hazard) : null
    }
    default:
      return null
  }
}

/** Minúsculas e sem acento: "Salão" e "salao" são a mesma busca. */
export function normalizeForSearch(text: string): string {
  return text.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
}

/**
 * A busca da lista: cada palavra digitada precisa aparecer no nome ou no
 * complemento, sem diferença de maiúscula nem de acento ("crip" acha a
 * Cripta e a porta dela). Busca vazia devolve a lista inteira.
 */
export function filterMapObjects(objects: readonly MapObjectEntry[], query: string): readonly MapObjectEntry[] {
  const words = normalizeForSearch(query).split(/\s+/).filter((word) => word !== '')
  if (words.length === 0) return objects
  return objects.filter((entry) => {
    const haystack = normalizeForSearch(`${entry.name} ${entry.detail}`)
    return words.every((word) => haystack.includes(word))
  })
}

/**
 * A linha que fica marcada: a do objeto selecionado no editor (um só), ou a
 * do pino aberto no painel. `null` quando o selecionado não está na lista.
 */
export function currentObjectKey(map: MapData, selection: SelectionSet, selectedPinId: string | null): string | null {
  if (selectedPinId !== null) return map.pins.some((pin) => pin.id === selectedPinId) ? mapObjectKey('pin', selectedPinId) : null
  const single = selectionSingle(selection)
  if (single === null) return null
  switch (single.kind) {
    case 'region':
      return map.regions.find((r) => r.id === single.id)?.room !== undefined ? mapObjectKey('room', single.id) : null
    case 'wall':
      return map.walls.find((w) => w.id === single.id)?.door ? mapObjectKey('door', single.id) : null
    case 'token':
      return map.tokens.some((t) => t.id === single.id) ? mapObjectKey('token', single.id) : null
    case 'drawing':
      return map.drawings.find((d) => d.id === single.id)?.kind === 'text' ? mapObjectKey('text', single.id) : null
    case 'prop':
      // Só o objeto que guarda coisas tem linha (a mobília comum não está na lista).
      return map.props.some((p) => p.id === single.id && mobiliaDoConteudo(p) !== null) ? mapObjectKey('prop', single.id) : null
    case 'stair':
      return map.stairs.some((s) => s.id === single.id) ? mapObjectKey('stair', single.id) : null
    default:
      return null
  }
}

/**
 * Ctrl+K (Cmd+K no Mac): abre "Objetos do mapa" com o cursor na busca — o
 * atalho de busca que os apps de hoje ensinaram. Com o foco num campo de
 * texto o Ctrl+K fica com o campo, como o Ctrl+S e o Ctrl+O (App.tsx).
 */
export function isFindObjectShortcut(evt: ShortcutEvent): boolean {
  if (!(evt.ctrlKey || evt.metaKey) || evt.shiftKey || evt.altKey) return false
  if (evt.key.toLowerCase() !== 'k') return false
  return !isEditableTarget(evt.targetTagName, evt.targetInputType, evt.targetContentEditable)
}
