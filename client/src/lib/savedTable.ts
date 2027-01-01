/**
 * RETOMAR A MESA: o arquivo da mesa do mestre. Guarda, por NOME de jogador,
 * as fichas, o raio de visão ajustado e a cena em que ele estava, para a sala
 * reaberta devolver tudo a quem voltar com o mesmo nome — sem o mestre refazer
 * sete atribuições depois de fechar o app.
 *
 * É dado do MESTRE: mora no storage do app dele e nunca vai pela rede. A
 * sessão (`net/hostSession.ts`) só usa os assentos para decidir o dono de uma
 * ficha; o jogador recebe, como sempre, o recorte da própria cena.
 */

import type { BlocoNoFio, ExploredWire } from './exploration'
import type { AberturaParaBaixo, DoorKind, DoorState, RegionPoint } from '../types/map'
import { NPC_MAX_LENGTH, PREMIO_TEXTO_MAX_LENGTH } from '../minigames/danca/tipos'
import { idDeAnimacaoDePortaValido } from '../portas/animacoesDePorta'
import { normalizarCorDaPorta } from './corDaPorta'
import { lerAberturas } from './doMapFile/vistaDoArquivo'
import { readPersonalNoteList, type PersonalNote } from './minhasNotas'

export const SAVED_TABLE_VERSION = 1

/** DANÇA: o item que ela ganhou e que a ficha ainda não guardou. `itemId`: o id com que ele entra na mochila, uma vez só. */
export interface PremioGuardado {
  npc: string
  texto: string
  itemId: string
}

/** Um jogador da mesa guardada. `visionRadius`/`sceneKey` nulos = sem ajuste / sem cena. */
export interface SavedSeat {
  name: string
  tokenIds: string[]
  visionRadius: number | null
  /** Chave da cena na sessão (`MapData.id`): desempata quem tem ficha em duas cenas. */
  sceneKey: string | null
  /** Ausente = nada espera por ela. */
  premioDaDanca?: PremioGuardado
}

export interface SavedTable {
  version: typeof SAVED_TABLE_VERSION
  /** Código da sala em que a mesa foi gravada. */
  code: string
  seats: SavedSeat[]
}

/** O pedaço de `Storage` que a mesa usa: o `localStorage` real ou um dublê nos testes. */
export interface TableStorage {
  getItem(key: string): string | null
  setItem(key: string, value: string): void
}

/** Teto de assentos lidos: arquivo adulterado não vira uma lista sem fim no painel. */
const MAX_SEATS = 64

export function savedTableKey(tableId: string): string {
  return `lb-mesa:${tableId}`
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

function lerPremio(value: unknown): PremioGuardado | null {
  if (!isRecord(value)) return null
  const { npc, texto, itemId } = value
  if (typeof npc !== 'string' || typeof texto !== 'string' || texto.trim() === '' || typeof itemId !== 'string' || itemId === '') return null
  return { npc: npc.slice(0, NPC_MAX_LENGTH), texto: texto.slice(0, PREMIO_TEXTO_MAX_LENGTH), itemId }
}

function parseSeat(value: unknown): SavedSeat | null {
  if (!isRecord(value)) return null
  const { name, tokenIds, visionRadius, sceneKey } = value
  const premioDaDanca = lerPremio(value.premioDaDanca)
  if (typeof name !== 'string' || name.trim() === '') return null
  if (!Array.isArray(tokenIds)) return null
  const ids = tokenIds.filter((id): id is string => typeof id === 'string' && id !== '')
  // Sem ficha não há o que devolver: o assento não serve para nada.
  if (ids.length === 0) return null
  return {
    name,
    tokenIds: ids,
    visionRadius: typeof visionRadius === 'number' && Number.isFinite(visionRadius) ? visionRadius : null,
    sceneKey: typeof sceneKey === 'string' && sceneKey !== '' ? sceneKey : null,
    ...(premioDaDanca === null ? {} : { premioDaDanca }),
  }
}

/** Mesa válida com ao menos um assento, ou `null` (nada a retomar). */
export function parseSavedTable(raw: unknown): SavedTable | null {
  if (!isRecord(raw) || raw.version !== SAVED_TABLE_VERSION || typeof raw.code !== 'string' || !Array.isArray(raw.seats)) return null
  const seats = raw.seats
    .slice(0, MAX_SEATS)
    .map(parseSeat)
    .filter((seat): seat is SavedSeat => seat !== null)
  return seats.length === 0 ? null : { version: SAVED_TABLE_VERSION, code: raw.code, seats }
}

/** Storage bloqueado, cheio ou arquivo corrompido: não há mesa, e nada lança. */
export function loadSavedTable(storage: TableStorage | null, tableId: string): SavedTable | null {
  if (storage === null) return null
  try {
    const text = storage.getItem(savedTableKey(tableId))
    return text === null ? null : parseSavedTable(JSON.parse(text))
  } catch {
    return null
  }
}

export function storeSavedTable(storage: TableStorage | null, tableId: string, table: SavedTable): void {
  if (storage === null) return
  try {
    storage.setItem(savedTableKey(tableId), JSON.stringify(table))
  } catch {
    // Storage cheio ou bloqueado: a mesa desta vez não fica guardada, e a sala segue.
  }
}

/*
 * O MAPA EXPLORADO DA MESA: por nome de jogador, o que ele explorou em cada
 * cena (o mesmo bitset + contornos que vão no `snapshot.explored`) e o último
 * estado de cada porta que ele viu. Também é dado do MESTRE: a sessão devolve
 * a memória a quem reencontrar o assento, e ela chega ao jogador só pelo
 * recorte de sempre (`filterMapForPlayer`), uma cena por vez.
 *
 * Mora numa chave SEPARADA da mesa: é o pedaço grande (dezenas de KB por cena),
 * e `loadSavedTable` roda a cada desenho do painel para perguntar "Retomar a
 * mesa?" — não pode pagar por ele. Storage cheio não custa a mesa.
 */

export const SAVED_EXPLORATION_VERSION = 1

/**
 * Último estado visto de uma porta (id da parede + `DoorState`). `animacao` e
 * `cor` são a aparência que o jogador viu: sem elas, a mesa retomada devolvia
 * a porta lembrada no laranja e sem animação. Ausentes = a porta de sempre.
 */
export interface SavedDoor {
  wallId: string
  open: boolean
  locked: boolean
  kind: DoorKind
  animacao?: string
  cor?: string
}

/**
 * A memória de um jogador numa cena. `width`/`height`/`grid` são os do mapa
 * quando foi gravada: mapa redimensionado é outro mapa, e a memória não vale.
 */
export interface SavedSceneMemory {
  mapId: string
  width: number
  height: number
  grid: number
  explored: ExploredWire
  doors: SavedDoor[]
  /**
   * SALA SECRETA NA MEMÓRIA (caça de 12/11/2026, N3): as salas secretas
   * FECHADAS para ele no último recorte (`PlayerMemory.secretasFechadas`), que
   * o explorado lembra como chão vazio. Na retomada o host sabe quais eram e
   * apaga o lugar da que abriu nesse meio-tempo (o mestre a desmarcou ou
   * apagou): o interior nasce preto, não "lembrado". Ausente = mesa gravada
   * antes disto, ou memória sem recorte: toda sala aberta conta como
   * recém-aberta. Só no arquivo do mestre; nunca vai ao jogador.
   */
  secretasFechadas?: SavedSecretRoom[]
  /**
   * FORA DO CHÃO (N6): o Chão limitava a visão na última conferência desta memória (`SceneMemory.chaoLimitava`). `false` =
   * gravada em "Livre": em "Bloqueado", o que está fora do Chão ainda tem de sair. Ausente = mesa de antes de 27/12/2026.
   */
  chaoLimitava?: boolean
  /**
   * OS MÓVEIS E AS CONSTRUÇÕES que ele lembra (30/12/2026): o id e a cara de cada um (`lib/nevoa/moveisLembrados.ts`), para a retomada
   * devolver os que seguem iguais no mapa. Ausente = nenhum, ou mesa de antes. Só no arquivo do mestre.
   */
  moveis?: [string, string][]
  /** O PISO DE BAIXO VISTO DESTE (31/12/2026): só na memória de um piso de cima. Ausente = nunca olhou, ou mesa de antes. */
  deCima?: SavedViewBelow
  /** A SACADA E O BURACO PARA OUTRA CENA (31/12/2026): a última vista de cada um. Ausente = nenhuma, ou mesa de antes. */
  aberturas?: SavedOpeningView[]
}

/**
 * O que ele viu do piso de baixo, olhando de cima (`net/sessao/lembrancaDeCima.ts`). A planta não vai, como a do piso em que ele
 * anda: volta pelo explorado, do jeito que estiver ao reabrir. Os móveis e as paredes vão pelo mesmo motivo de lá.
 */
export interface SavedViewBelow {
  explored: ExploredWire
  /** As casas que ele viu como telhado fechado. */
  telhados: ExploredWire
  doors: SavedDoor[]
  secretasFechadas?: SavedSecretRoom[]
  /** Os cômodos que ele já olhou por dentro. */
  comodos: string[]
  /** As paredes que ele viu: a que fecha o que ele olhou fica na beira do explorado. Voltam as que seguem iguais no mapa. */
  paredes: SavedWall[]
  /** Os móveis e as construções que ele viu dali, como em `SavedSceneMemory.moveis`. Ausente = nenhum. */
  moveis?: [string, string][]
}

/** Uma parede lembrada: onde estava, e a sala dela. */
export interface SavedWall {
  id: string
  x1: number
  y1: number
  x2: number
  y2: number
  regionId?: string
}

/** A última vista de uma abertura para outra cena (`net/vistaDoPredioNoHost.ts`), como ele viu: só o que a tela dele desenha. */
export interface SavedOpeningView {
  abertura: AberturaParaBaixo
  /** De onde ele olhou; `null` = sem alcançar. */
  olho: RegionPoint | null
  salas: { id: string; points: RegionPoint[]; fillColor: string }[]
  paredes: SavedWall[]
}

/** A memória de um piso que não é o térreo. */
export interface SavedFloorMemory extends SavedSceneMemory {
  piso: number
}

/** Uma sala secreta fechada da memória gravada: o id e o polígono do último recorte em que estava fechada. */
export interface SavedSecretRoom {
  id: string
  points: RegionPoint[]
}

/** As cenas de um jogador, da usada há mais tempo à mais recente. */
export interface SavedSeatExploration {
  name: string
  scenes: SavedSceneMemory[]
  /**
   * OS PISOS DE CIMA E OS PORÕES da mesma cena (31/12/2026), à parte de `scenes`: o app de antes leria o andar de cima como o térreo.
   * Ausente = nunca saiu do térreo, ou mesa de antes.
   */
  pisosDeCima?: SavedFloorMemory[]
}

/**
 * NÉVOA DO GRUPO (22/12/2026, item 25): o que o grupo junto abriu num piso de uma cena, para quem faltou receber na volta.
 * Nunca sai do `explored` dos assentos: ele contém o "Revelar planta" e entregaria o que ninguém viu.
 */
export interface SavedGroupScene {
  mapId: string
  piso: number
  width: number
  height: number
  grid: number
  explored: ExploredWire
  /** Quando o grupo abriu algo novo aqui pela última vez (ms do relógio do mestre). */
  mexidaEm: number
  secretas?: SavedSecretRoom[]
}

export interface SavedGroupFog {
  cenas: SavedGroupScene[]
  /**
   * Quando cada um saiu da mesa pela última vez (ms). `pendentes`: as cenas separadas numa ausência de antes que ele ainda
   * não viu (as chaves de `sessao/nevoaDoGrupoNaSessao.ts`); ausente = nenhuma.
   */
  saidas: { name: string; em: number; pendentes?: string[] }[]
}

export interface SavedExploration {
  version: typeof SAVED_EXPLORATION_VERSION
  seats: SavedSeatExploration[]
  /** Ausente = mesa de antes, ou grupo que ainda não abriu nada. O app de antes ignora a chave: a versão não muda. */
  grupo?: SavedGroupFog
  /**
   * PINOS DE ANTES (24/12/2026): os pinos ligados ao Prelúdio, postos antes da regra do revelado, que ninguém tinha
   * alcançado quando alguém explorou já com a regra. Mora junto do explorado porque só diz algo com ele: um sem o outro
   * (mapa solto fechado sem salvar) contaria como lido o que ninguém leu. Ausente = nenhum.
   */
  nuncaLidos?: string[]
}

/** Teto de pinos lidos do arquivo, pelo mesmo motivo dos outros. */
const MAX_NUNCA_LIDOS = 4096

/** Teto de cenas do grupo: acima dele ficam as que o grupo mexeu por último. */
export const MAX_CENAS_DO_GRUPO = 32

/** Teto de cenas lidas por jogador: arquivo adulterado não vira memória sem fim. */
const MAX_SAVED_SCENES = 16
/** Teto de portas lidas por cena, pelo mesmo motivo. */
const MAX_SAVED_DOORS = 4096
/** Teto de salas secretas fechadas lidas por cena, e de pontos por sala, pelo mesmo motivo. */
const MAX_SAVED_SECRET_ROOMS = 1024
const MAX_SAVED_ROOM_POINTS = 4096
/** Teto de móveis lembrados lidos por cena, pelo mesmo motivo. */
const MAX_SAVED_PROPS = 4096
/** Teto de aberturas lembradas lidas por cena, das salas de cada uma e das paredes lembradas, pelo mesmo motivo. */
const MAX_SAVED_OPENINGS = 256
const MAX_SAVED_OPENING_ROOMS = 4096
const MAX_SAVED_WALLS = 16_384
const DOOR_KINDS: readonly DoorKind[] = ['normal', 'double', 'gate']

export function savedExplorationKey(tableId: string): string {
  return `lb-mesa-explorado:${tableId}`
}

function isPositiveNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value > 0
}

function isDoorKind(value: unknown): value is DoorKind {
  return DOOR_KINDS.some((kind) => kind === value)
}

function parseDoor(value: unknown): SavedDoor | null {
  if (!isRecord(value)) return null
  const { wallId, open, locked, kind, animacao, cor } = value
  if (typeof wallId !== 'string' || wallId === '' || typeof open !== 'boolean' || typeof locked !== 'boolean' || !isDoorKind(kind)) return null
  const door: SavedDoor = { wallId, open, locked, kind }
  // Aparência torta (arquivo adulterado) sai sozinha: a porta continua lembrada, do jeito de sempre.
  if (idDeAnimacaoDePortaValido(animacao)) door.animacao = animacao
  const corValida = normalizarCorDaPorta(cor)
  if (corValida !== undefined) door.cor = corValida
  return door
}

/** A porta lembrada como a mesa a grava: estado e aparência, nada das regras do mestre. Quem confere é `parseDoor`, na volta. */
export function savedDoorOf(wallId: string, door: DoorState): SavedDoor {
  const saved: SavedDoor = { wallId, open: door.open, locked: door.locked, kind: door.kind }
  if (door.animacao !== undefined) saved.animacao = door.animacao
  if (door.cor !== undefined) saved.cor = door.cor
  return saved
}

/** A porta lembrada de volta como `DoorState`, com a aparência que tinha. */
export function doorStateOf(saved: SavedDoor): DoorState {
  const door: DoorState = { open: saved.open, locked: saved.locked, kind: saved.kind }
  if (saved.animacao !== undefined) door.animacao = saved.animacao
  if (saved.cor !== undefined) door.cor = saved.cor
  return door
}

function ehBlocoNoFio(value: unknown): value is BlocoNoFio {
  return Array.isArray(value) && value.length === 3 && typeof value[0] === 'number' && typeof value[1] === 'number' && typeof value[2] === 'string'
}

/**
 * Só a FORMA do fio; o conteúdo (o texto de cada bloco, o tamanho do bitset) quem confere é `decodeExploration`, na sessão. A mesa
 * gravada antes dos blocos (01/01/2027) traz o bitset do mapa inteiro em `bits`: vale como veio, e a próxima gravação já é em blocos.
 */
function parseExploredWire(value: unknown): ExploredWire | null {
  if (!isRecord(value)) return null
  const { cell, cols, rows, bits, blocos, rings, ringsFar } = value
  if (!isPositiveNumber(cell) || !isPositiveNumber(cols) || !isPositiveNumber(rows) || typeof rings !== 'string') return null
  // Contornos além de 16.383 px (mapa muito grande): ausente é o fio de sempre.
  if (ringsFar !== undefined && typeof ringsFar !== 'string') return null
  const contornos = { rings, ...(ringsFar === undefined ? {} : { ringsFar }) }
  if (blocos === undefined) return typeof bits === 'string' ? { cell, cols, rows, bits, ...contornos } : null
  return Array.isArray(blocos) && blocos.every(ehBlocoNoFio) ? { cell, cols, rows, blocos, ...contornos } : null
}

function parseRoomPoint(value: unknown): RegionPoint | null {
  if (!isRecord(value)) return null
  const { x, y } = value
  return typeof x === 'number' && typeof y === 'number' && Number.isFinite(x) && Number.isFinite(y) ? { x, y } : null
}

function parseSecretRoom(value: unknown): SavedSecretRoom | null {
  if (!isRecord(value)) return null
  const { id, points } = value
  if (typeof id !== 'string' || id === '' || !Array.isArray(points) || points.length > MAX_SAVED_ROOM_POINTS) return null
  const parsed: RegionPoint[] = []
  for (const raw of points) {
    const point = parseRoomPoint(raw)
    if (point === null) return null
    parsed.push(point)
  }
  return { id, points: parsed }
}

/**
 * A lista inteira ou nada: com UMA sala torta o host não saberia se ela estava
 * fechada, e esquecer de menos deixaria o interior "lembrado". Torta ou grande
 * demais = `undefined`, e o host cai no caso sem recorte (toda sala aberta é
 * recém-aberta), o lado seguro.
 */
function parseSecretRooms(value: unknown): SavedSecretRoom[] | undefined {
  if (!Array.isArray(value) || value.length > MAX_SAVED_SECRET_ROOMS) return undefined
  const rooms: SavedSecretRoom[] = []
  for (const raw of value) {
    const room = parseSecretRoom(raw)
    if (room === null) return undefined
    rooms.push(room)
  }
  return rooms
}

/** Os móveis lembrados que dão para ler. O torto sai sozinho: ela só deixa de lembrar dele. */
function parseSavedProps(value: unknown): [string, string][] {
  if (!Array.isArray(value)) return []
  return value.slice(0, MAX_SAVED_PROPS).flatMap((par: unknown): [string, string][] => {
    if (!Array.isArray(par)) return []
    const [id, cara]: unknown[] = par
    return typeof id === 'string' && id !== '' && typeof cara === 'string' ? [[id, cara]] : []
  })
}

function parseDoors(value: readonly unknown[]): SavedDoor[] {
  return value
    .slice(0, MAX_SAVED_DOORS)
    .map(parseDoor)
    .filter((door): door is SavedDoor => door !== null)
}

/** A vista de cima que dá para ler; torta, sai sozinha: ele só deixa de lembrar dela. */
function parseViewBelow(value: unknown): SavedViewBelow | undefined {
  if (!isRecord(value) || !Array.isArray(value.doors)) return undefined
  const [explored, telhados] = [parseExploredWire(value.explored), parseExploredWire(value.telhados)]
  if (explored === null || telhados === null) return undefined
  const fechadas = value.secretasFechadas === undefined ? undefined : parseSecretRooms(value.secretasFechadas)
  const comodos = (Array.isArray(value.comodos) ? value.comodos : []).filter((id): id is string => typeof id === 'string' && id !== '').slice(0, MAX_SAVED_PROPS)
  const moveis = parseSavedProps(value.moveis)
  return { explored, telhados, doors: parseDoors(value.doors), ...(fechadas === undefined ? {} : { secretasFechadas: fechadas }), comodos, paredes: parseWalls(value.paredes), ...(moveis.length === 0 ? {} : { moveis }) }
}

function parseOpeningRoom(value: unknown): SavedOpeningView['salas'][number] | null {
  const sala = parseSecretRoom(value)
  return sala === null || !isRecord(value) || typeof value.fillColor !== 'string' ? null : { ...sala, fillColor: value.fillColor }
}

function parseWall(value: unknown): SavedWall | null {
  if (!isRecord(value)) return null
  const { id, regionId } = value
  const [a, b] = [parseRoomPoint({ x: value.x1, y: value.y1 }), parseRoomPoint({ x: value.x2, y: value.y2 })]
  if (typeof id !== 'string' || id === '' || a === null || b === null) return null
  return { id, x1: a.x, y1: a.y, x2: b.x, y2: b.y, ...(typeof regionId === 'string' ? { regionId } : {}) }
}

function parseWalls(value: unknown): SavedWall[] {
  return (Array.isArray(value) ? value : []).slice(0, MAX_SAVED_WALLS).map(parseWall).filter((parede): parede is SavedWall => parede !== null)
}

/** As aberturas lembradas que dão para ler; a torta sai sozinha. */
function parseOpenings(value: unknown): SavedOpeningView[] {
  if (!Array.isArray(value)) return []
  return value.slice(0, MAX_SAVED_OPENINGS).flatMap((raw: unknown): SavedOpeningView[] => {
    if (!isRecord(raw) || !Array.isArray(raw.salas)) return []
    const abertura = lerAberturas([raw.abertura])?.[0]
    if (abertura === undefined) return []
    const salas = raw.salas.slice(0, MAX_SAVED_OPENING_ROOMS).map(parseOpeningRoom).filter((sala): sala is SavedOpeningView['salas'][number] => sala !== null)
    return [{ abertura, olho: parseRoomPoint(raw.olho), salas, paredes: parseWalls(raw.paredes) }]
  })
}

function parseFloorMemory(value: unknown): SavedFloorMemory | null {
  const scene = parseSceneMemory(value)
  if (scene === null || !isRecord(value)) return null
  const { piso } = value
  return typeof piso === 'number' && Number.isInteger(piso) && piso !== 0 ? { ...scene, piso } : null
}

function parseSceneMemory(value: unknown): SavedSceneMemory | null {
  if (!isRecord(value)) return null
  const { mapId, width, height, grid, explored, doors, secretasFechadas, chaoLimitava, moveis } = value
  if (typeof mapId !== 'string' || mapId === '') return null
  if (!isPositiveNumber(width) || !isPositiveNumber(height) || !isPositiveNumber(grid)) return null
  const wire = parseExploredWire(explored)
  if (wire === null || !Array.isArray(doors)) return null
  const seen = parseDoors(doors)
  // Mesa gravada por versão antiga não tem o campo: abre igual, sem ele.
  const fechadas = secretasFechadas === undefined ? undefined : parseSecretRooms(secretasFechadas)
  const lembrados = parseSavedProps(moveis)
  const deCima = parseViewBelow(value.deCima)
  const aberturas = parseOpenings(value.aberturas)
  return {
    mapId, width, height, grid, explored: wire, doors: seen,
    ...(fechadas === undefined ? {} : { secretasFechadas: fechadas }),
    ...(typeof chaoLimitava === 'boolean' ? { chaoLimitava } : {}),
    ...(lembrados.length === 0 ? {} : { moveis: lembrados }),
    ...(deCima === undefined ? {} : { deCima }),
    ...(aberturas.length === 0 ? {} : { aberturas }),
  }
}

function parseSeatExploration(value: unknown): SavedSeatExploration | null {
  if (!isRecord(value)) return null
  const { name, scenes } = value
  if (typeof name !== 'string' || name.trim() === '' || !Array.isArray(scenes)) return null
  // As MAIS RECENTES ficam: a lista vai da usada há mais tempo à mais recente.
  const parsed = scenes
    .slice(-MAX_SAVED_SCENES)
    .map(parseSceneMemory)
    .filter((scene): scene is SavedSceneMemory => scene !== null)
  const pisosDeCima = (Array.isArray(value.pisosDeCima) ? value.pisosDeCima : [])
    .slice(-MAX_SAVED_SCENES)
    .map(parseFloorMemory)
    .filter((scene): scene is SavedFloorMemory => scene !== null)
  return parsed.length + pisosDeCima.length === 0 ? null : { name, scenes: parsed, ...(pisosDeCima.length === 0 ? {} : { pisosDeCima }) }
}

function isTime(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0
}

function parseGroupScene(value: unknown): SavedGroupScene | null {
  if (!isRecord(value)) return null
  const { mapId, piso, width, height, grid, explored, mexidaEm, secretas } = value
  if (typeof mapId !== 'string' || mapId === '' || typeof piso !== 'number' || !Number.isInteger(piso)) return null
  if (!isPositiveNumber(width) || !isPositiveNumber(height) || !isPositiveNumber(grid) || !isTime(mexidaEm)) return null
  const wire = parseExploredWire(explored)
  if (wire === null) return null
  const salas = secretas === undefined ? undefined : parseSecretRooms(secretas)
  return { mapId, piso, width, height, grid, explored: wire, mexidaEm, ...(salas === undefined ? {} : { secretas: salas }) }
}

/** A saída mais nova de cada nome: a repetida não faz ninguém parecer ausente há mais tempo. */
function parseGroupExits(value: unknown): SavedGroupFog['saidas'] {
  const porNome = new Map<string, SavedGroupFog['saidas'][number]>()
  for (const raw of Array.isArray(value) ? value : []) {
    if (!isRecord(raw)) continue
    const { name, em } = raw
    if (typeof name !== 'string' || name.trim() === '' || !isTime(em) || em < (porNome.get(name)?.em ?? 0)) continue
    const pendentes = (Array.isArray(raw.pendentes) ? raw.pendentes : []).filter((cena): cena is string => typeof cena === 'string' && cena !== '').slice(0, MAX_CENAS_DO_GRUPO)
    porNome.set(name, { name, em, ...(pendentes.length === 0 ? {} : { pendentes }) })
  }
  return [...porNome.values()].slice(0, MAX_SEATS)
}

/** A névoa do grupo gravada; cena torta sai sozinha, e sem nenhuma cena nem saída boa = `undefined`. */
export function parseGroupFog(raw: unknown): SavedGroupFog | undefined {
  if (!isRecord(raw)) return undefined
  const lidas = (Array.isArray(raw.cenas) ? raw.cenas : []).map(parseGroupScene).filter((cena): cena is SavedGroupScene => cena !== null)
  const maisNovas = new Set([...lidas].sort((a, b) => b.mexidaEm - a.mexidaEm).slice(0, MAX_CENAS_DO_GRUPO))
  // Na ordem do arquivo: quem lê e grava de novo tem o mesmo texto.
  const cenas = lidas.filter((cena) => maisNovas.has(cena))
  const saidas = parseGroupExits(raw.saidas)
  return cenas.length === 0 && saidas.length === 0 ? undefined : { cenas, saidas }
}

/** Explorado válido com ao menos um jogador ou com a névoa do grupo, ou `null`. */
export function parseSavedExploration(raw: unknown): SavedExploration | null {
  if (!isRecord(raw) || raw.version !== SAVED_EXPLORATION_VERSION || !Array.isArray(raw.seats)) return null
  const seats = raw.seats
    .slice(0, MAX_SEATS)
    .map(parseSeatExploration)
    .filter((seat): seat is SavedSeatExploration => seat !== null)
  const grupo = parseGroupFog(raw.grupo)
  if (seats.length === 0 && grupo === undefined) return null
  const nuncaLidos = (Array.isArray(raw.nuncaLidos) ? raw.nuncaLidos : []).filter((id): id is string => typeof id === 'string' && id !== '').slice(0, MAX_NUNCA_LIDOS)
  return { version: SAVED_EXPLORATION_VERSION, seats, ...(grupo === undefined ? {} : { grupo }), ...(nuncaLidos.length === 0 ? {} : { nuncaLidos }) }
}

export function loadSavedExploration(storage: TableStorage | null, tableId: string): SavedExploration | null {
  if (storage === null) return null
  try {
    const text = storage.getItem(savedExplorationKey(tableId))
    return text === null ? null : parseSavedExploration(JSON.parse(text))
  } catch {
    return null
  }
}

/** Só a cena mais recente de cada jogador, sem a névoa do grupo: o que cabe quando o storage não aguenta tudo. */
function latestScenesOnly({ version, seats, nuncaLidos }: SavedExploration): SavedExploration {
  return { version, seats: seats.map(({ name, scenes }) => ({ name, scenes: scenes.slice(-1) })), ...(nuncaLidos === undefined ? {} : { nuncaLidos }) }
}

/**
 * Grava o explorado. Storage cheio: tenta de novo só com a cena mais recente
 * de cada um (a que ele reabre); não coube nem assim, fica o que já estava.
 */
export function storeSavedExploration(storage: TableStorage | null, tableId: string, exploration: SavedExploration): void {
  if (storage === null) return
  for (const attempt of [exploration, latestScenesOnly(exploration)]) {
    try {
      storage.setItem(savedExplorationKey(tableId), JSON.stringify(attempt))
      return
    } catch {
      // Cheio ou bloqueado: a próxima tentativa é menor.
    }
  }
}

/*
 * MINHAS NOTAS DA MESA: por nome de jogador, as anotações pessoais dele
 * (`lib/minhasNotas.ts`), de todos os mapas. Dado do MESTRE no disco, como o
 * explorado — mas só volta pela rede ao próprio jogador (`mynotes.book`), e o
 * mestre nunca as vê na tela. Chave separada: anotar uma nota não regrava a
 * mesa nem o explorado, e o explorado cheio não leva as notas junto.
 */

export const SAVED_MY_NOTES_VERSION = 1

export interface SavedSeatNotes {
  name: string
  notes: PersonalNote[]
}

export interface SavedMyNotes {
  version: typeof SAVED_MY_NOTES_VERSION
  seats: SavedSeatNotes[]
}

export function savedMyNotesKey(tableId: string): string {
  return `lb-mesa-notas:${tableId}`
}

function parseSeatNotes(value: unknown): SavedSeatNotes | null {
  if (!isRecord(value)) return null
  const { name, notes } = value
  if (typeof name !== 'string' || name.trim() === '') return null
  const read = readPersonalNoteList(notes)
  return read.length === 0 ? null : { name, notes: read }
}

/** Notas válidas de ao menos um jogador, ou `null`. Nota torta cai sozinha; nada lança. */
export function parseSavedMyNotes(raw: unknown): SavedMyNotes | null {
  if (!isRecord(raw) || raw.version !== SAVED_MY_NOTES_VERSION || !Array.isArray(raw.seats)) return null
  const seats = raw.seats
    .slice(0, MAX_SEATS)
    .map(parseSeatNotes)
    .filter((seat): seat is SavedSeatNotes => seat !== null)
  return seats.length === 0 ? null : { version: SAVED_MY_NOTES_VERSION, seats }
}

export function loadSavedMyNotes(storage: TableStorage | null, tableId: string): SavedMyNotes | null {
  if (storage === null) return null
  try {
    const text = storage.getItem(savedMyNotesKey(tableId))
    return text === null ? null : parseSavedMyNotes(JSON.parse(text))
  } catch {
    return null
  }
}

/** Storage cheio ou bloqueado: desta vez as notas não ficam no disco, e a sala segue (a sessão ainda as tem). */
export function storeSavedMyNotes(storage: TableStorage | null, tableId: string, notes: SavedMyNotes): void {
  if (storage === null) return
  try {
    storage.setItem(savedMyNotesKey(tableId), JSON.stringify(notes))
  } catch {
    // Cheio ou bloqueado: fica o que já estava gravado.
  }
}

/** "A", "A e B", "A, B e C". */
function listText(items: readonly string[]): string {
  if (items.length <= 1) return items.join('')
  return `${items.slice(0, -1).join(', ')} e ${items[items.length - 1]}`
}

/** Quem tem ficha guardada, para a pergunta "Retomar a mesa?". */
export function savedTableSummary(table: SavedTable): string {
  return listText(table.seats.map((seat) => seat.name))
}

/**
 * Formato do código de sala que o Rust sorteia (`CODE_ALPHABET`/`CODE_LEN` em
 * `desktop/src-tauri/src/net/commands.rs`): 6 caracteres, sem I, L, O, 0 e 1.
 * Código guardado fora dele (arquivo adulterado) não é pedido de volta.
 */
const ROOM_CODE_PATTERN = /^[A-HJKMNP-Z2-9]{6}$/

/** O código guardado que dá para pedir de volta ao reabrir a sala, ou `null`. */
export function preferredRoomCode(table: SavedTable | null): string | null {
  return table !== null && ROOM_CODE_PATTERN.test(table.code) ? table.code : null
}

/** A sala retomada abriu com outro código: quem tinha o link antigo bate em `bad_code`. */
export function roomCodeChangedText(oldCode: string, newCode: string): string {
  return `O código da sala mudou: era ${oldCode}, agora é ${newCode}. Passe o novo código a quem já tinha o antigo.`
}

/** O aviso do mestre quando alguém reencontra a ficha: "Ana voltou: Lírio devolvida". */
export function reclaimText(playerName: string, tokenNames: readonly string[]): string {
  return `${playerName} voltou: ${listText(tokenNames)} ${tokenNames.length > 1 ? 'devolvidas' : 'devolvida'}`
}
