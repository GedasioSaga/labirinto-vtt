/**
 * Ajudantes de geometria do montador do esgoto grande. Tudo em CASAS (1 casa = 64 px);
 * as funções convertem para px do mundo antes de chamar a fábrica do app.
 */
import { buildRegularPolygonRoomFromDraft, buildRoomFromDraft } from '../../src/lib/drawingFactory'
import { addDoorOnWall, addOpeningOnWall } from '../../src/lib/fabricaDoMapa/portas'
import { addRoom } from '../../src/lib/fabricaDoMapa/salas'
import { addPin, buildPin } from '../../src/lib/fabricaDoMapa/pinos'
import { addProp } from '../../src/lib/fabricaDoMapa/objetos'
import type { MapData, Pin, PinItem, Prop, Token, Wall } from '../../src/types/map'

export const CASA = 64
/** A fatia entra deslocada (+30, +21) casas (seção 3 do plano). */
export const DESLOCA_X = 30
export const DESLOCA_Y = 21

export const px = (casas: number): number => Math.round(casas * CASA * 1000) / 1000

/** O chão da sala: o retângulo da sala com 2 px de folga, como na fatia (`chao-<id>`). */
function chaoRetangular(id: string, x0: number, y0: number, x1: number, y1: number): MapData['floor'][number] {
  return { id: `chao-${id}`, shape: { kind: 'rect', cx: px((x0 + x1) / 2), cy: px((y0 + y1) / 2), w: px(x1 - x0) + 4, h: px(y1 - y0) + 4 }, op: 'add', modifiers: {} }
}

/** Sala retangular com 4 paredes `${id}-n/l/s/o`, chão e nome. */
export function sala(mapa: MapData, id: string, nome: string, x0: number, y0: number, x1: number, y1: number, cor: string, escura = false): MapData {
  const { region, walls } = buildRoomFromDraft(id, [`${id}-n`, `${id}-l`, `${id}-s`, `${id}-o`], { x: px(x0), y: px(y0) }, { x: px(x1), y: px(y1) }, cor, 'solid', nome)
  const regiao = escura ? { ...region, dark: true } : region
  const comSala = addRoom(mapa, regiao, walls)
  return { ...comSala, floor: [...comSala.floor, chaoRetangular(id, x0, y0, x1, y1)] }
}

/** Sala redonda (octógono com os lados chatos nos 4 pontos cardeais, como o hub), de largura `largura` casas. */
export function salaRedonda(mapa: MapData, id: string, nome: string, cx: number, cy: number, largura: number, cor: string): MapData {
  const raio = largura / 2 / Math.cos(Math.PI / 8)
  const angulo0 = Math.PI / 8
  const ponto = { x: px(cx) + Math.cos(angulo0) * px(raio), y: px(cy) + Math.sin(angulo0) * px(raio) }
  const ids = Array.from({ length: 8 }, (_, i) => `${id}-p${i}`)
  const { region, walls } = buildRegularPolygonRoomFromDraft(id, ids, { x: px(cx), y: px(cy) }, ponto, 8, cor, 'solid', nome)
  const comSala = addRoom(mapa, region, walls)
  const folga = (px(raio) + 2) / px(raio)
  const pontos = region.points.map((p) => ({ x: px(cx) + (p.x - px(cx)) * folga, y: px(cy) + (p.y - px(cy)) * folga }))
  return { ...comSala, floor: [...comSala.floor, { id: `chao-${id}`, shape: { kind: 'poly', points: pontos }, op: 'add', modifiers: {} }] }
}

/** As paredes (sem porta) que passam pelo ponto, na ordem do arquivo. */
export function paredesNoPonto(mapa: MapData, x: number, y: number): Wall[] {
  const p = { x: px(x), y: px(y) }
  return mapa.walls.filter((w) => {
    if (w.door) return false
    const dx = w.x2 - w.x1
    const dy = w.y2 - w.y1
    const comprimento = Math.hypot(dx, dy)
    if (comprimento < 1) return false
    const t = ((p.x - w.x1) * dx + (p.y - w.y1) * dy) / (comprimento * comprimento)
    if (t < 0.001 || t > 0.999) return false
    const distancia = Math.abs((p.x - w.x1) * dy - (p.y - w.y1) * dx) / comprimento
    return distancia < 1
  })
}

/**
 * Porta no ponto: vai na primeira parede que passa por ele, e as outras paredes do mesmo traço
 * (a parede dupla da divisa) ganham um vão no mesmo ponto. A porta nova é renomeada `idDaPorta`.
 */
export function porta(mapa: MapData, idDaPorta: string, x: number, y: number, casas = 2, tipo: 'normal' | 'gate' = 'normal'): MapData {
  const paredes = paredesNoPonto(mapa, x, y)
  if (paredes.length === 0) throw new Error(`nenhuma parede em (${x}, ${y}) para ${idDaPorta}`)
  const [primeira, ...outras] = paredes
  const antes = new Set(mapa.walls.map((w) => w.id))
  let novo = addDoorOnWall(mapa, primeira.id, { x: px(x), y: px(y) }, px(casas), tipo)
  const aPorta = novo.walls.find((w) => w.door && !antes.has(w.id))
  if (!aPorta) throw new Error(`a porta ${idDaPorta} não nasceu`)
  novo = { ...novo, walls: novo.walls.map((w) => (w.id === aPorta.id ? { ...w, id: idDaPorta } : w)) }
  for (const outra of outras) novo = addOpeningOnWall(novo, outra.id, { x: px(x), y: px(y) }, px(casas))
  return novo
}

/** Vão (passagem sem porta) no ponto, em todas as paredes do mesmo traço. */
export function vao(mapa: MapData, x: number, y: number, casas = 2): MapData {
  const paredes = paredesNoPonto(mapa, x, y)
  if (paredes.length === 0) throw new Error(`nenhuma parede em (${x}, ${y}) para o vão`)
  let novo = mapa
  for (const parede of paredes) novo = addOpeningOnWall(novo, parede.id, { x: px(x), y: px(y) }, px(casas))
  return novo
}

/** Muda a porta já posta (trancar, abrir de um lado, fechadura, estado). */
export function mudarPorta(mapa: MapData, idDaPorta: string, campos: Partial<NonNullable<Wall['door']>>): MapData {
  const achou = mapa.walls.some((w) => w.id === idDaPorta && w.door)
  if (!achou) throw new Error(`porta ${idDaPorta} não existe`)
  return { ...mapa, walls: mapa.walls.map((w) => (w.id === idDaPorta && w.door ? { ...w, door: { ...w.door, ...campos } } : w)) }
}

type CamposDoPino = Partial<Omit<Pin, 'id' | 'x' | 'y' | 'kind'>>

/** O item pegável de um pino. Sem `livre`, o jogador pede ao mestre (o app só aceita `livre: true` ou ausente). */
export const item = (nome: string, descricao: string, categoria: string, livre: boolean): { item: PinItem } => ({
  item: { nome, descricao, categoria, ...(livre ? { livre: true as const } : {}) },
})

/** Pino no centro da casa (x, y). */
export function pino(mapa: MapData, id: string, x: number, y: number, kind: Pin['kind'], nome: string, descricao: string, extra: CamposDoPino = {}): MapData {
  return addPin(mapa, { ...buildPin(id, { x: px(x), y: px(y) }, kind), nome, description: descricao, ...extra })
}

/** Objeto do catálogo (`mobilia` que já existe), centrado em (x, y), de `w` x `h` casas. */
export function objeto(mapa: MapData, id: string, mobilia: NonNullable<Prop['mobilia']>, x: number, y: number, w = 1, h = 1, extra: Partial<Prop> = {}): MapData {
  const prop: Prop = { id, src: '', x: px(x), y: px(y), width: px(w), height: px(h), rotation: 0, linkedMapPath: null, mobilia, ...extra }
  return addProp(mapa, prop)
}

/** Ficha de mestre (NPC ou encontro). */
export function ficha(mapa: MapData, id: string, nome: string, x: number, y: number, cor: string, extra: Partial<Token> = {}): MapData {
  const token: Token = { id, characterId: null, name: nome, x: px(x), y: px(y), size: 1, image: null, color: cor, npc: true, ...extra }
  return { ...mapa, tokens: [...mapa.tokens, token] }
}

/** Luz de cor própria do setor. */
export function luz(mapa: MapData, id: string, x: number, y: number, raio: number, cor: string, extra: Partial<MapData['lights'][number]> = {}): MapData {
  return { ...mapa, lights: [...mapa.lights, { id, x: px(x), y: px(y), radius: px(raio), color: cor, intensity: 0.85, ...extra }] }
}
