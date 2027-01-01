/**
 * GIRAR E CRESCER VÁRIAS PEÇAS JUNTAS (01/01/2027): o conjunto escolhido gira em volta de um ponto, ou cresce a partir dele, e cada peça continua no mesmo
 * lugar em relação às outras. O que não gira (ficha, pino, texto, retângulo desenhado) anda até o lugar certo e fica de pé; a ficha e o pino também não
 * mudam de tamanho. Trancada, a peça fica onde está. Puro.
 */
import { detachSelectedRiders, restoreBoarding } from '../../lib/alignDistribute'
import { moveAreaSelection } from '../../lib/areaSelection'
import { comOChaoLevado, normalizeRectRoomOrder, pecasDaPlantaDaCasa, rotatePropAround, rotateRoomMeta } from '../../lib/fabricaDoMapa/salas'
import { setStairGeometry } from '../../lib/fabricaDoMapa/escadas'
import { caixaDaPeca } from '../../lib/foraDoMapa/caixas'
import type { PecaDeFora } from '../../lib/foraDoMapa/fora'
import { canInteract } from '../../lib/itemTransform'
import { subtreeDoPiso } from '../../lib/roomNesting'
import { normalizeRotation, rotatePointAround, rotationTrig, type RotationTrig } from '../../lib/roomRotation'
import { selectionToAreaSelection, type SelectionItem } from '../../lib/selectionModel'
import { aguaPresaNoLugar } from '../../lib/terrenoNaSelecao'
import { comCadaTipo, TIPOS_DO_EDITOR, TODOS_OS_TIPOS, type EntidadePorTipo, type TipoDoEditor } from '../../lib/tiposDoEditor'
import { comRamaisDosMovidos } from '../../lib/trilhosNaSelecao'
import { genteNaConta, pocaNaConta } from '../../lib/noChaoDaSelecao'
import type { Drawing, FloorPiece, MapData, RegionPoint } from '../../types/map'
import type { SelectionKind } from '../../types/tools'

export interface GestoDoConjunto {
  /** O ponto que não anda: o meio, ao girar; o canto de lá, ao crescer. */
  readonly parado: RegionPoint
  /** No sentido do relógio. */
  readonly graus: number
  readonly escala: number
}
/** Menor ou maior que isto numa puxada só, o conjunto some da tela ou passa do mapa. */
export const ESCALAS: readonly [menor: number, maior: number] = [0.2, 5]
/** O rio mais fino e o mais largo, em casas. */
const RIO_CASAS: readonly [fino: number, largo: number] = [0.5, 6]
/** Até este tanto de um quarto de volta, o que fica de pé troca a largura pela altura. */
const QUASE_RETO = 1

interface Conta {
  readonly leva: (p: RegionPoint) => RegionPoint
  readonly trig: RotationTrig
  readonly graus: number
  readonly k: number
  /** Um quarto de volta: o retângulo desenhado, que não gira, deita. */
  readonly deita: boolean
}

const comLeva = (leva: Conta['leva'], graus: number, k: number): Conta => ({
  leva, k, trig: rotationTrig(graus), graus: normalizeRotation(graus), deita: Math.abs((Math.abs(normalizeRotation(graus)) % 180) - 90) < QUASE_RETO,
})

function contaDo({ parado, graus, escala }: GestoDoConjunto): Conta {
  const trig = rotationTrig(graus)
  const k = Math.max(ESCALAS[0], Math.min(ESCALAS[1], escala))
  return comLeva(({ x, y }) => {
    const girado = rotatePointAround({ x, y }, parado, trig)
    return k === 1 ? girado : { x: parado.x + (girado.x - parado.x) * k, y: parado.y + (girado.y - parado.y) * k }
  }, graus, k)
}

/** O anel da água: x, y, x, y… */
const levaPares = (pares: readonly number[], leva: Conta['leva']): number[] => pares.flatMap((v, i) => {
  if (i % 2 === 1) return []
  const { x, y } = leva({ x: v, y: pares[i + 1] })
  return [x, y]
})

const comGiro = (antes: number | undefined, graus: number): number => {
  const giro = normalizeRotation((antes ?? 0) + graus)
  return giro < 0 ? giro + 360 : giro
}

/** O centro anda, e a peça que não gira fica de pé. */
function dePe(x: number, y: number, w: number, h: number, { leva, k, deita }: Conta): { readonly x: number; readonly y: number; readonly w: number; readonly h: number } {
  const meio = leva({ x: x + w / 2, y: y + h / 2 })
  const [largura, altura] = deita ? [h * k, w * k] : [w * k, h * k]
  return { x: meio.x - largura / 2, y: meio.y - altura / 2, w: largura, h: altura }
}

function desenho(d: Drawing, conta: Conta): Drawing {
  const { leva, k, deita } = conta
  switch (d.kind) {
    case 'line': {
      const [a, b] = [leva({ x: d.x1, y: d.y1 }), leva({ x: d.x2, y: d.y2 })]
      return { ...d, x1: a.x, y1: a.y, x2: b.x, y2: b.y }
    }
    case 'circle': {
      const c = leva({ x: d.cx, y: d.cy })
      return { ...d, cx: c.x, cy: c.y, radius: d.radius * k }
    }
    case 'ellipse': {
      const c = leva({ x: d.cx, y: d.cy })
      return { ...d, cx: c.x, cy: c.y, rx: (deita ? d.ry : d.rx) * k, ry: (deita ? d.rx : d.ry) * k }
    }
    case 'rect':
      return { ...d, ...dePe(d.x, d.y, d.w, d.h, conta) }
    case 'text':
      return { ...d, ...leva({ x: d.x, y: d.y }), fontSize: d.fontSize * k }
    default:
      return { ...d, points: d.points.map((p) => ({ ...p, ...leva(p) })) }
  }
}

function chao(p: FloorPiece, { leva, graus, k }: Conta): FloorPiece {
  const { shape } = p
  const comRumo = (s: FloorPiece['shape']): FloorPiece => {
    const giro = comGiro(p.rotation, graus)
    const { rotation: _antes, ...reto } = p
    return giro === 0 ? { ...reto, shape: s } : { ...reto, shape: s, rotation: giro }
  }
  switch (shape.kind) {
    case 'rect': {
      const c = leva({ x: shape.cx, y: shape.cy })
      return comRumo({ ...shape, cx: c.x, cy: c.y, w: shape.w * k, h: shape.h * k })
    }
    case 'ellipse': {
      const c = leva({ x: shape.cx, y: shape.cy })
      return comRumo({ ...shape, cx: c.x, cy: c.y, rx: shape.rx * k, ry: shape.ry * k })
    }
    case 'polygon': {
      const c = leva({ x: shape.cx, y: shape.cy })
      return comRumo({ ...shape, cx: c.x, cy: c.y, radius: shape.radius * k })
    }
    case 'corridor':
      return { ...p, shape: { ...shape, points: shape.points.map((q) => ({ ...leva(q), width: q.width * k })) } }
    case 'poly':
      return { ...p, shape: { ...shape, points: shape.points.map(leva) } }
    case 'blocos':
      // Os quadrados do pincel são da grade: girados, sairiam dela. A peça anda depois, de quadrado em quadrado.
      return p
  }
}

/** O que a peça vira. A ficha e o pino andam depois, com tudo o que vai preso a eles; a escada, com o pino dela. */
const FAZ: { readonly [K in SelectionKind]: (peca: EntidadePorTipo[K], conta: Conta) => EntidadePorTipo[K] } = {
  wall: (w, { leva }) => {
    const [a, b] = [leva({ x: w.x1, y: w.y1 }), leva({ x: w.x2, y: w.y2 })]
    return { ...w, x1: a.x, y1: a.y, x2: b.x, y2: b.y }
  },
  region: (r, { leva, graus, trig, k }) => {
    const points = r.points.map(leva)
    if (r.room === undefined || r.room === null) return { ...r, points }
    const room = rotateRoomMeta(r.room, graus, trig)
    return { ...r, points, room: room.labelOffset === undefined || k === 1 ? room : { ...room, labelOffset: { x: room.labelOffset.x * k, y: room.labelOffset.y * k } } }
  },
  light: (l, { leva, k }) => ({ ...l, ...leva(l), radius: l.radius * k }),
  token: (t) => t,
  prop: (p, { leva, trig, graus, k }) => {
    const girado = rotatePropAround(p, p, trig, graus)
    return { ...girado, ...leva(p), width: p.width * k, height: p.height * k }
  },
  stair: (s) => s,
  drawing: desenho,
  carimbo: (c, { leva, graus, k }) => ({ ...c, ...leva(c), giro: comGiro(c.giro, graus), tamanho: c.tamanho * k }),
  pin: (p) => p,
  // O que a jogadora já abriu da zona é por quadrado do mapa: girada, ela volta a esconder tudo.
  zone: ({ unveiledCells: _abertos, ...z }, { leva }) => ({ ...z, points: z.points.map(leva) }),
  agua: (a, { leva, k }) => ({
    ...a, pontos: a.pontos.map(leva), ...(a.largura === undefined ? {} : { largura: Math.max(RIO_CASAS[0], Math.min(RIO_CASAS[1], a.largura * k)) }),
    ...(a.areia === undefined ? {} : { areia: a.areia.map((t) => ({ ...t, raio: t.raio * k, pontos: t.pontos.map(leva) })) }),
    ...(a.bancos === undefined ? {} : { bancos: a.bancos.map((b) => levaPares(b, leva)) }), ...(a.ilhas === undefined ? {} : { ilhas: a.ilhas.map((b) => levaPares(b, leva)) }),
  }),
  barranco: (r, { leva }) => ({ ...r, pontos: r.pontos.map(leva) }),
  abismo: (a, { leva }) => ({ ...a, pontos: a.pontos.map(leva), ...(a.ilhas === undefined ? {} : { ilhas: a.ilhas.map((i) => i.map(leva)) }) }),
  trilho: (t, { leva }) => ({ ...t, pontos: t.pontos.map(leva) }),
  poca: (p, { leva, k }) => pocaNaConta(p, leva, k),
  plataforma: (p, conta) => {
    const { x, y, w, h } = dePe(p.x, p.y, p.largura, p.altura, conta)
    return { ...p, x, y, largura: w, altura: h }
  },
  gente: (a, { leva, k }) => genteNaConta(a, leva, k),
  floor: chao,
}

/** Uma peça sozinha, por uma conta de fora: ela gira `graus`, e cada ponto dela vai para onde `leva` diz. A ficha, o pino e a escada não mudam aqui. */
export function pecaPelaConta<K extends SelectionKind>(tipo: K, peca: EntidadePorTipo[K], graus: number, leva: (p: RegionPoint) => RegionPoint): EntidadePorTipo[K] {
  const faz: (p: EntidadePorTipo[K], conta: Conta) => EntidadePorTipo[K] = FAZ[tipo]
  return faz(peca, comLeva(leva, graus, 1))
}

/** O que vai de verdade: a sala leva as de dentro, as paredes e a planta da casa; a parede de uma sala que não foi escolhida fica com ela. */
function quemVai(map: MapData, itens: readonly SelectionItem[]): ReadonlyMap<SelectionKind, ReadonlySet<string>> {
  const vao = new Map<SelectionKind, Set<string>>(TODOS_OS_TIPOS.map((tipo) => [tipo, new Set<string>()]))
  const mais = (tipo: SelectionKind, id: string): void => void vao.get(tipo)?.add(id)
  const livres = new Set(map.regions.filter((r) => canInteract(r)).map((r) => r.id))
  for (const { kind, id } of itens) if (kind !== 'region') mais(kind, id)
  else if (livres.has(id)) {
    for (const dentro of subtreeDoPiso(map.regions, id)) mais('region', dentro)
    const planta = pecasDaPlantaDaCasa(map, id)
    for (const parede of planta.paredes) mais('wall', parede)
    for (const movel of planta.moveis) mais('prop', movel)
  }
  const salas = vao.get('region') ?? new Set<string>()
  const curvas = new Set(map.walls.flatMap((w) => (w.curva !== undefined && vao.get('wall')?.has(w.id) === true ? [w.curva.id] : [])))
  const paredes = new Set(map.walls.filter((w) => (w.regionId !== undefined ? salas.has(w.regionId) : canInteract(w) && (vao.get('wall')?.has(w.id) === true || (w.curva !== undefined && curvas.has(w.curva.id))))).map((w) => w.id))
  return new Map([...vao, ['wall', paredes]])
}

const presa = (p: object): boolean => 'locked' in p && p.locked === true

/** O conjunto girado e crescido. Nada a fazer: o MESMO mapa. */
export function comOConjunto(map: MapData, itens: readonly SelectionItem[], gesto: GestoDoConjunto): MapData {
  const conta = contaDo(gesto)
  if (itens.length === 0 || (conta.graus === 0 && conta.k === 1)) return map
  const vao = quemVai(map, itens)
  const salas = vao.get('region') ?? new Set<string>()
  const comSala = new Set(map.walls.flatMap((w) => (w.regionId === undefined ? [] : [w.id])))
  const comChao = salas.size === 0 ? map : comOChaoLevado(map, salas, (p) => conta.leva(p))
  let depois = comCadaTipo(comChao, <K extends SelectionKind>(lista: EntidadePorTipo[K][], tipo: K): EntidadePorTipo[K][] => {
    const ids = vao.get(tipo)
    if (ids === undefined || ids.size === 0) return lista
    const faz: (peca: EntidadePorTipo[K], conta: Conta) => EntidadePorTipo[K] = FAZ[tipo]
    return lista.map((p) => (!ids.has(p.id) || (!comSala.has(p.id) && !salas.has(p.id) && presa(p)) || (tipo === 'agua' && aguaPresaNoLugar(map, p.id)) ? p : faz(p, conta)))
  })
  for (const s of map.stairs) {
    if (vao.get('stair')?.has(s.id) !== true || !canInteract(s)) continue
    const segments = s.segments.map(({ x1, y1, x2, y2 }) => {
      const [a, b] = [conta.leva({ x: x1, y: y1 }), conta.leva({ x: x2, y: y2 })]
      return { x1: a.x, y1: a.y, x2: b.x, y2: b.y }
    })
    depois = setStairGeometry(depois, s.id, { segments, stepWidth: s.stepWidth * conta.k, ...(s.curva === undefined ? {} : { curva: s.curva * conta.k }) })
  }
  // A ficha leva a tocha, os pinos presos e quem está a bordo: é o passo do arrasto dela.
  const fichas = vao.get('token') ?? new Set<string>()
  const soltas: { readonly kind: 'token' | 'pin' | 'floor'; readonly id: string; readonly x: number; readonly y: number }[] = [
    ...map.tokens.filter((t) => fichas.has(t.id) && canInteract(t)).map(({ id, x, y }) => ({ kind: 'token' as const, id, x, y })), // as const: tipo do editor
    ...map.pins.filter((p) => vao.get('pin')?.has(p.id) === true && canInteract(p) && (p.presoA === undefined || !fichas.has(p.presoA))).map(({ id, x, y }) => ({ kind: 'pin' as const, id, x, y })), // as const: tipo do editor
  ]
  for (const p of map.floor) {
    if (p.shape.kind !== 'blocos' || vao.get('floor')?.has(p.id) !== true || !canInteract(p)) continue
    const c = caixaDaPeca('floor', p, map.grid)
    if (c !== null) soltas.push({ kind: 'floor', id: p.id, x: (c.minX + c.maxX) / 2, y: (c.minY + c.maxY) / 2 })
  }
  // O passageiro escolhido junto com o barco anda a conta dele, e não duas vezes.
  const semCarona = detachSelectedRiders(depois, itens)
  const juntos = soltas.reduce((m, { kind, id, x, y }) => {
    const ate = conta.leva({ x, y })
    const passo = (v: number): number => (kind === 'floor' ? Math.round(v / map.grid) * map.grid : v)
    return moveAreaSelection(m, selectionToAreaSelection([{ kind, id }]), passo(ate.x - x), passo(ate.y - y))
  }, semCarona)
  return normalizeRectRoomOrder(comRamaisDosMovidos(map, restoreBoarding(depois, semCarona, juntos), [...(vao.get('trilho') ?? [])]), salas)
}

const juntas = (a: PecaDeFora['caixa'] | null, b: PecaDeFora['caixa'] | null): PecaDeFora['caixa'] | null =>
  a === null || b === null ? (a ?? b) : { minX: Math.min(a.minX, b.minX), minY: Math.min(a.minY, b.minY), maxX: Math.max(a.maxX, b.maxX), maxY: Math.max(a.maxY, b.maxY) }

/**
 * O ponto em volta do qual o conjunto gira. Num quarto de volta, três casas por dois viram dois por três: pelo meio exato, as paredes cairiam entre as
 * linhas da grade. O desvio do giro seguinte desfaz o deste, e quatro giros voltam ao mesmo lugar.
 */
export function meioDoGiro({ minX, minY, maxX, maxY }: PecaDeFora['caixa'], graus: number, grade: number): RegionPoint {
  const meio = { x: (minX + maxX) / 2, y: (minY + maxY) / 2 }
  const reto = normalizeRotation(graus)
  if (Math.abs(reto) !== 90) return meio
  const sobra = (maxX - minX - (maxY - minY)) / 2
  const perto = (v: number): number => (sobra > 0 ? Math.round(v / grade) : -Math.round(-v / grade)) * grade
  const [tx, ty] = [perto(sobra) - sobra, perto(-sobra) + sobra]
  return reto === 90 ? { x: meio.x + (tx - ty) / 2, y: meio.y + (tx + ty) / 2 } : { x: meio.x + (tx + ty) / 2, y: meio.y + (ty - tx) / 2 }
}

/** A caixa do conjunto, em px de mundo. */
export function caixaDoConjunto(map: MapData, itens: readonly SelectionItem[]): PecaDeFora['caixa'] | null {
  const doTipo = <K extends SelectionKind>(tipo: K): PecaDeFora['caixa'] | null => {
    const ids = new Set(itens.filter((i) => i.kind === tipo).map((i) => i.id))
    if (ids.size === 0) return null
    const linha: TipoDoEditor<K> = TIPOS_DO_EDITOR[tipo]
    return linha.lista(map).reduce<PecaDeFora['caixa'] | null>((caixa, p) => (ids.has(p.id) ? juntas(caixa, caixaDaPeca(tipo, p, map.grid)) : caixa), null)
  }
  return TODOS_OS_TIPOS.reduce<PecaDeFora['caixa'] | null>((caixa, tipo) => juntas(caixa, doTipo(tipo)), null)
}
