/**
 * O QUE VAI COM A ILHA E O LAÇO NÃO PEGA (P58): poça, elevador, pintura do chão, linha, penhasco, neblina, papel e desafio; e as zonas
 * ocultas. A zona que esconde qualquer pedaço da ilha vai junto: deixada para trás, ela mostraria à mesa o que tapava. Se ela também
 * esconde outra coisa, fica onde está, e a ilha leva o pedaço que era dela. Pura.
 */
import { moverCelulas } from '../../../../lib/terrenoNaSelecao'
import type { ConcealZone, MapData, PinceladaDeTextura, Plataforma, RegionPoint } from '../../../../types/map'
import { caixaDosPontos, caixasSeTocam, comprimento, dentroDoContorno, type Caixa, type Ponto } from '../../contas'

interface CaixaNaTela {
  readonly minX: number
  readonly minY: number
  readonly maxX: number
  readonly maxY: number
}

/** O lugar da ilha, em px do mundo. */
export interface LugarDaIlha {
  /** Este ponto é dela, ou do píer dela? */
  readonly dentro: (p: RegionPoint) => boolean
  /** A caixa cabe na dela? O que é maior que a ilha não é dela. */
  readonly cabeNela: (caixa: CaixaNaTela) => boolean
  readonly caixa: Caixa
  /** Pontos espalhados por ela e pelos píeres dela. */
  readonly provas: readonly Ponto[]
  /** O lado de um quadrado. */
  readonly grade: number
  /** As margens das outras terras do mar. */
  readonly outras: readonly (readonly Ponto[])[]
}

export interface PassoNaTela {
  readonly leva: (p: Ponto) => Ponto
  readonly dx: number
  readonly dy: number
  readonly giroEmGraus: number
}

const emPonto = ({ x, y }: RegionPoint): Ponto => [x, y]

export const maioriaDela = ({ dentro }: Pick<LugarDaIlha, 'dentro'>, p: readonly RegionPoint[]): boolean => p.length > 0 && p.filter(dentro).length > p.length / 2

/** Um traço de mão: a maior parte está nela, e ele não cobre meio mapa. */
function tracoDela(ilha: LugarDaIlha, pontos: readonly RegionPoint[]): boolean {
  if (!maioriaDela(ilha, pontos)) return false
  const [minX, minY, maxX, maxY] = caixaDosPontos(pontos.map(emPonto))
  return ilha.cabeNela({ minX, minY, maxX, maxY })
}

/** A mesma lista quando nada dela vai: o que não muda não se redesenha. */
const trocar = <T>(itens: T[], vai: (item: T) => boolean, ir: (item: T) => T): T[] => (itens.some(vai) ? itens.map((i) => (vai(i) ? ir(i) : i)) : itens)

function pontosDaPintura(t: PinceladaDeTextura): readonly RegionPoint[] {
  if (t.tipo === 'pincel' || t.tipo === 'borracha') return t.pontos
  return (t.tipo === 'balde' || t.tipo === 'esvaziar') && t.alvo.tipo === 'area' ? t.alvo.pontos : []
}

function levarPintura(t: PinceladaDeTextura, ir: (p: RegionPoint) => RegionPoint): PinceladaDeTextura {
  if (t.tipo === 'pincel' || t.tipo === 'borracha') return { ...t, pontos: t.pontos.map(ir) }
  return (t.tipo === 'balde' || t.tipo === 'esvaziar') && t.alvo.tipo === 'area' ? { ...t, alvo: { ...t.alvo, pontos: t.alvo.pontos.map(ir) } } : t
}

const meioDoElevador = ({ x, y, largura, altura }: Plataforma): RegionPoint => ({ x: x + largura / 2, y: y + altura / 2 })

/** O elevador só anda reto: com um deles, ela não gira. */
export const temElevador = ({ plataformas = [] }: Pick<MapData, 'plataformas'>, { dentro }: LugarDaIlha): boolean => plataformas.some((p) => dentro(meioDoElevador(p)))

/** Leva com ela o que a seleção por área não alcança. */
export function levarOResto(map: MapData, ilha: LugarDaIlha, { leva, giroEmGraus }: PassoNaTela): MapData {
  const { dentro } = ilha
  const ir = (p: RegionPoint): RegionPoint => {
    const [x, y] = leva(emPonto(p))
    return { x, y }
  }
  const andar = <T extends RegionPoint>(i: T): T => ({ ...i, ...ir(i) })
  const comPontos = <T extends { readonly pontos: RegionPoint[] }>(i: T): T => ({ ...i, pontos: i.pontos.map(ir) })
  const tracos = <T extends { readonly pontos: RegionPoint[] }>(itens: T[]): T[] => trocar(itens, (i) => tracoDela(ilha, i.pontos), comPontos)
  const { pocas, plataformas, marcas, penhascos, texturas, neblinaPintada, ambientePintado, aberturas, desafios, documentos } = map
  return {
    ...map,
    lines: trocar(map.lines, (l) => tracoDela(ilha, l.points), (l) => ({ ...l, points: l.points.map(ir) })),
    markers: trocar(map.markers, (m) => dentro({ x: m.cx, y: m.cy }), (m) => {
      const { x, y } = ir({ x: m.cx, y: m.cy })
      return { ...m, cx: x, cy: y, rotation: m.rotation + giroEmGraus }
    }),
    ...(pocas === undefined ? {} : { pocas: trocar(pocas, dentro, andar) }),
    ...(plataformas === undefined ? {} : { plataformas: trocar(plataformas, (p) => dentro(meioDoElevador(p)), andar) }),
    ...(marcas === undefined ? {} : { marcas: trocar(marcas, dentro, andar) }),
    ...(penhascos === undefined ? {} : { penhascos: tracos(penhascos) }),
    ...(texturas === undefined ? {} : { texturas: trocar(texturas, (t) => tracoDela(ilha, pontosDaPintura(t)), (t) => levarPintura(t, ir)) }),
    ...(neblinaPintada === undefined ? {} : { neblinaPintada: tracos(neblinaPintada) }),
    ...(ambientePintado === undefined ? {} : { ambientePintado: tracos(ambientePintado) }),
    ...(aberturas === undefined ? {} : { aberturas: trocar(aberturas, (a) => tracoDela(ilha, a.pontos), (a) => ({ ...comPontos(a), ...(a.prumo === undefined ? {} : { prumo: ir(a.prumo) }) })) }),
    ...(desafios === undefined ? {} : { desafios: desafios.map((d) => ({
      ...d, lugar: d.lugar.tipo === 'ponto' && dentro(d.lugar) ? andar(d.lugar) : d.lugar,
      ...(d.outrosLugares === undefined ? {} : { outrosLugares: d.outrosLugares.map((o) => (o.lugar.tipo === 'ponto' && dentro(o.lugar) ? { ...o, lugar: andar(o.lugar) } : o)) }),
    })) }),
    ...(documentos === undefined ? {} : { documentos: documentos.map((d) => (d.lugar.tipo === 'ponto' && dentro(d.lugar) ? { ...d, lugar: andar(d.lugar) } : d)) }),
  }
}

/** Quanto do mar em volta da ilha o pedaço da zona leva, em quadrados. */
const FOLGA_DO_PEDACO = 2

/** A zona esconde algum ponto da ilha? As provas pegam a que a cobre; a beira da zona, andada de meio em meio quadrado, a que só entra nela. */
function escondeDela({ dentro, provas, caixa, grade }: LugarDaIlha, p: readonly Ponto[]): boolean {
  if (p.length < 3 || !caixasSeTocam(caixaDosPontos(p), caixa)) return false
  if (provas.some(([x, y]) => dentroDoContorno(p, x, y))) return true
  return p.some((a, i) => {
    const b = p[(i + 1) % p.length]
    const passos = Math.max(1, Math.ceil(comprimento(b[0] - a[0], b[1] - a[1]) / (grade / 2)))
    return Array.from({ length: passos }, (_, k) => k / passos).some((t) => dentro({ x: a[0] + (b[0] - a[0]) * t, y: a[1] + (b[1] - a[1]) * t }))
  })
}

/** A zona esconde também outra terra, ou algo que não vai com a ilha? */
function escondeOutraCoisa(map: MapData, { dentro, outras }: LugarDaIlha, p: readonly Ponto[]): boolean {
  const caixa = caixaDosPontos(p)
  if (outras.some((o) => caixasSeTocam(caixaDosPontos(o), caixa) && (o.some(([x, y]) => dentroDoContorno(p, x, y)) || p.some(([x, y]) => dentroDoContorno(o, x, y))))) return true
  const soltos: readonly RegionPoint[] = [...map.tokens, ...map.props, ...map.pins, ...map.lights, ...(map.pocas ?? []), ...map.regions.flatMap((r) => r.points), ...map.walls.flatMap((w) => [{ x: w.x1, y: w.y1 }, { x: w.x2, y: w.y2 }])]
  return soltos.some((s) => dentroDoContorno(p, s.x, s.y) && !dentro(s))
}

/** O pedaço do contorno dentro da caixa, lado por lado dela: o contorno pode ter reentrâncias, a caixa não. */
function cortarNaCaixa(p: readonly Ponto[], [x0, y0, x1, y1]: Caixa): readonly Ponto[] {
  const lados: readonly (readonly [eixo: 0 | 1, limite: number, sinal: 1 | -1])[] = [[0, x0, 1], [0, x1, -1], [1, y0, 1], [1, y1, -1]]
  return lados.reduce<readonly Ponto[]>((resto, [eixo, limite, sinal]) => resto.flatMap((b, i): Ponto[] => {
    const a = resto[(i + resto.length - 1) % resto.length]
    const [da, db] = [(a[eixo] - limite) * sinal, (b[eixo] - limite) * sinal]
    const t = da / (da - db)
    const corta: Ponto[] = (da >= 0) === (db >= 0) ? [] : [[a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]]
    return db >= 0 ? [...corta, b] : corta
  }), p)
}

/** As zonas que escondem algum pedaço dela. */
export const zonasDela = ({ concealZones }: Pick<MapData, 'concealZones'>, ilha: LugarDaIlha): ConcealZone[] => concealZones.filter((z) => escondeDela(ilha, z.points.map(emPonto)))

/** As zonas do mapa depois do passo da ilha. `map` = o de antes: é nele que se vê o que cada uma escondia. */
export function levarAsZonas(map: MapData, ilha: LugarDaIlha, { leva, dx, dy, giroEmGraus }: PassoNaTela): ConcealZone[] {
  const vao = new Set(zonasDela(map, ilha))
  if (vao.size === 0) return map.concealZones
  const ocupados = new Set(map.concealZones.map((z) => z.id))
  const idDoPedaco = (id: string): string => {
    let n = 1
    while (ocupados.has(`${id}-ilha-${n}`)) n += 1
    ocupados.add(`${id}-ilha-${n}`)
    return `${id}-ilha-${n}`
  }
  const levar = (zona: ConcealZone, pontos: readonly Ponto[]): ConcealZone => ({
    ...zona, points: pontos.map(leva).map(([x, y]) => ({ x, y })),
    ...(zona.unveiledCells === undefined || giroEmGraus !== 0 ? {} : { unveiledCells: moverCelulas(zona.unveiledCells, zona.points[0], dx, dy) }),
  })
  const [x0, y0, x1, y1] = ilha.caixa
  const folga = FOLGA_DO_PEDACO * ilha.grade
  return map.concealZones.flatMap((zona) => {
    if (!vao.has(zona)) return [zona]
    const p = zona.points.map(emPonto)
    if (!escondeOutraCoisa(map, ilha, p)) return [levar(zona, p)]
    const pedaco = cortarNaCaixa(p, [x0 - folga, y0 - folga, x1 + folga, y1 + folga])
    return pedaco.length < 3 ? [zona] : [zona, { ...levar(zona, pedaco), id: idDoPedaco(zona.id) }]
  })
}
