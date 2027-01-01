/**
 * A ILHA NO MAPA (P58): o que há nela e não é da cidade, e a troca da água, das pedras e das ruas no mesmo passo do gesto. A tela
 * também pergunta aqui que ilha está debaixo do ponteiro. Pura.
 */
import { EMPTY_AREA_SELECTION, areaSelectionBounds, moveAreaSelection, type AreaSelection } from '../../../../lib/areaSelection'
import { pieceBounds } from '../../../../lib/floorSdf'
import { pisoDe } from '../../../../lib/pisos'
import type { Agua, FloorPiece, MapData, RegionPoint } from '../../../../types/map'
import type { BairroDoMapa } from '../../../../types/mapa/cidade'
import type { ConteudoDaIlha, TerraDoMar } from '../../../../types/mapa/cidadeDoMar'
import { gasOndePassa } from '../../../gas'
import { caixaDosPontos, dentroDoContorno, distanciaDaLinha, type Ponto } from '../../contas'
import { marcasComAIlha } from '../../doLugar/marcasDaIlha'
import { ehPortaDeObra } from '../../imperio/portasDasObras'
import { enfeitesDoMar } from '../escolhas'
import { X, Y, naPonte } from '../../modelos'
import { marComTerra, marDaCosta } from '../../obstaculos'
import { comOsMarcos, idDaLuz, marcosDoMapa } from '../../pronta/marDaObra'
import { MATERIAL_DA_RUA, assinaturaDaRua, pecaDaRua, ruasDaTela, serveDeRua } from '../../ruas'
import type { RuaDaCena } from '../../terreno'
import { longeDaMargem, oQueHa } from './gestosDasIlhas'
import { levarPonto, trazerPonto, type IlhaMexida, type PassoDaIlha } from './mexida'
import { levarAsZonas, levarOResto, maioriaDela, temElevador, zonasDela, type LugarDaIlha, type PassoNaTela } from './oResto'
import { ilhaNoPonto, medidaDaIlha, pontoNaTerra, terrasDoMar, type MarMedido, type Terra, type TerrasDoMar } from './terras'
import { montarAneis } from './trocarTerra'

type MapaDoMar = Pick<MapData, 'aguas' | 'width' | 'height' | 'grid' | 'cidade'>

const gradeDaqui = ({ cidade, grid }: Pick<MapData, 'cidade' | 'grid'>): number => cidade?.grade ?? grid

const medidos = new WeakMap<Agua, { readonly grade: number; readonly mar: MarMedido }>()

/** O mar do mapa em casas da grade da cidade. Guardado pela água: enquanto ela é a mesma, as terras também são. */
export function medidaDoMar(agua: Agua, { width, height, grid }: Pick<MapData, 'width' | 'height' | 'grid'>, grade: number): MarMedido {
  const [largura, altura] = [(width * grid) / grade, (height * grid) / grade]
  const pronto = medidos.get(agua)
  if (pronto !== undefined && pronto.grade === grade && pronto.mar.largura === largura && pronto.mar.altura === altura) return pronto.mar
  const emCasas = (xy: readonly number[]): number[] => xy.map((v) => v / grade)
  const mar: MarMedido = { contorno: emCasas(agua.pontos.flatMap((p) => [p.x, p.y])), ilhas: (agua.ilhas ?? []).map(emCasas), bancos: (agua.bancos ?? []).map(emCasas), largura, altura }
  medidos.set(agua, { grade, mar })
  return mar
}

/** As terras do mar do térreo; `null` = o mapa não tem mar com terra, ou a água dele é o canal da capital. */
export function terrasDaTela(map: MapaDoMar): TerrasDoMar | null {
  const agua = marDaCosta(map)
  return agua === undefined ? null : terrasDoMar(medidaDoMar(agua, map, gradeDaqui(map)))
}

const pontos = new WeakMap<Terra, Ponto>()

/** O ponto pelo qual a tela conhece esta ilha: sempre o mesmo enquanto o mar não muda. */
export function pontoDaIlha(map: MapaDoMar, onde: Ponto): Ponto | null {
  const terras = terrasDaTela(map)
  const terra = terras === null ? null : ilhaNoPonto(terras, onde)
  if (terras === null || terra === null) return null
  let ponto = pontos.get(terra)
  if (ponto === undefined) {
    ponto = pontoNaTerra(terras, terra)
    pontos.set(terra, ponto)
  }
  return ponto
}

export interface IlhaDaTela {
  readonly em: Ponto
  readonly terra: Terra
  readonly medida: TerraDoMar
  readonly casas: number
  /** Os bairros que estão nela. */
  readonly bairros: readonly number[]
  readonly tem: ConteudoDaIlha
}

/** Tudo o que o cartão da ilha mostra. */
export function ilhaDaTela(map: MapData, onde: Ponto): IlhaDaTela | null {
  const [terras, em] = [terrasDaTela(map), pontoDaIlha(map, onde)]
  const terra = terras === null || em === null ? null : ilhaNoPonto(terras, em)
  if (terras === null || em === null || terra === null) return null
  const { cidade } = map
  const daqui = ([x, y]: Ponto, alcance: number): boolean => terras.donoDe(x, y, alcance) === terra
  const maioria = (p: readonly Ponto[], alcance: number): boolean => p.filter((v) => daqui(v, alcance)).length > p.length / 2
  const casas = [...(cidade?.casas ?? []), ...(cidade?.abertas ?? []).map((a) => a.c)].filter((c) => !naPonte(c) && daqui([c[X], c[Y]], 1)).length
  const medida = medidaDaIlha(terras, terra, cidade?.mar?.terras)
  const bairros = (cidade?.bairros ?? []).filter((b) => maioria(b.contorno, 5)).map((b) => b.id)
  const tem = medida.tem ?? oQueHa(casas, (cidade?.muralhas ?? []).filter((m) => maioria(m.p, 3)).length, marcosDoMapa(map, gradeDaqui(map)).map(({ marco }) => marco).filter((m) => daqui([m.x, m.y], 3)))
  return { em, terra, medida, casas, tem, bairros }
}

/** Onde cada rua que sai da ilha a deixa: o ponto que fica e o que vai com ela. Só para a tela mostrar a ligação se esticando. */
export function ligacoesDaIlha(map: MapData, terra: Terra): (readonly [fica: Ponto, vai: Ponto])[] {
  const terras = terrasDaTela(map)
  if (terras === null) return []
  return ruasDaTela(map).flatMap(({ rua: { linha } }) => {
    const donos = linha.map(([x, y]) => terras.donoDe(x, y))
    if (!donos.includes(terra)) return []
    return donos.flatMap((dono, k): (readonly [Ponto, Ponto])[] => {
      if (dono !== terra) return []
      return [-1, 1].flatMap((lado): (readonly [Ponto, Ponto])[] => {
        if (donos[k + lado] !== null) return []
        let ate = k + lado
        while (donos[ate] === null) ate += lado
        return donos[ate] === undefined ? [] : [[linha[ate], linha[k]]]
      })
    })
  })
}

/** Quantas fichas do térreo estavam em terra e agora estão no mar. */
export function fichasNaAgua(antes: MapData, agora: MapData): number {
  const [eram, sao, grade] = [terrasDaTela(antes), terrasDaTela(agora), gradeDaqui(agora)]
  if (eram === null || sao === null) return 0
  const estavam = new Map(antes.tokens.map((t) => [t.id, t]))
  return agora.tokens.filter((t) => {
    const era = estavam.get(t.id)
    return era !== undefined && pisoDe(t) === 0 && eram.donoDe(era.x / grade, era.y / grade) !== null && sao.donoDe(t.x / grade, t.y / grade) === null
  }).length
}

/** O gás e o abismo de pincel são do quadrado do mapa, e não da ilha: levada, ela os deixa onde estavam. Vazio = não havia nenhum. */
export function pintadoQueFica(antes: MapData, onde: Ponto): string {
  const [terras, grade] = [terrasDaTela(antes), gradeDaqui(antes)]
  const terra = terras?.donoDe(onde[0], onde[1]) ?? null
  if (terras === null || terra === null) return ''
  const nela = (x: number, y: number): boolean => terras.donoDe(x / grade, y / grade) === terra
  const { gas, abismoPintado: abismo } = antes
  const ficam = [
    ...(gas !== undefined && gasOndePassa(gas, ({ x, y }) => nela(x, y)) !== undefined ? ['o gás'] : []),
    ...(abismo?.quadrados.some((q) => nela(abismo.origem.x + (q.x + 0.5) * abismo.quadrado, abismo.origem.y + (q.y + 0.5) * abismo.quadrado)) === true ? ['o abismo'] : []),
  ]
  return ficam.length === 0 ? '' : ` Menos ${ficam.join(' e ')} de pincel, que ${ficam.length === 1 ? 'ficou' : 'ficaram'} onde ${ficam.length === 1 ? 'estava' : 'estavam'}.`
}

const meioDaCaixa = (p: readonly RegionPoint[]): RegionPoint => {
  const [x0, y0, x1, y1] = caixaDosPontos(p.map(({ x, y }): Ponto => [x, y]))
  return { x: (x0 + x1) / 2, y: (y0 + y1) / 2 }
}

function meioDaPeca({ shape }: FloorPiece): RegionPoint {
  switch (shape.kind) {
    case 'corridor':
    case 'poly': return meioDaCaixa(shape.points)
    case 'blocos': return meioDaCaixa(shape.cells.map(({ col, row }) => ({ x: (col + 0.5) * shape.cell, y: (row + 0.5) * shape.cell })))
    default: return { x: shape.cx, y: shape.cy }
  }
}

/** Quanto uma peça pode passar da caixa da ilha e ainda ser dela, em casas. */
const PASSA_DA_ILHA = 2
/** De quantos em quantos pontos, por lado, se prova se uma zona esconde a ilha. */
const PROVAS_DA_ZONA = 24

/** O lugar da ilha na tela. Quem está no píer dela vai com o píer. */
function lugarDaIlha(map: MapData, anel: readonly Ponto[], obras: readonly Pick<RuaDaCena, 'linha' | 'largura'>[]): LugarDaIlha {
  const grade = gradeDaqui(map)
  const caixa = caixaDosPontos(anel)
  const dentro = ({ x, y }: RegionPoint): boolean => {
    const [u, v] = [x / grade, y / grade]
    const noAnel = u >= caixa[0] && v >= caixa[1] && u <= caixa[2] && v <= caixa[3] && dentroDoContorno(anel, u, v)
    return noAnel || obras.some((o) => distanciaDaLinha(o.linha, u, v) <= o.largura / 2)
  }
  const lado = (a: number, b: number): number[] => Array.from({ length: PROVAS_DA_ZONA }, (_, k) => a + ((b - a) * (k + 0.5)) / PROVAS_DA_ZONA)
  const nela = lado(caixa[1], caixa[3]).flatMap((v) => lado(caixa[0], caixa[2]).filter((u) => dentroDoContorno(anel, u, v)).map((u): Ponto => [u, v]))
  const pontas = obras.flatMap((o) => o.linha)
  const daTerra = terrasDaTela(map)
  const naTela = (p: readonly Ponto[]): Ponto[] => p.map(([x, y]) => [x * grade, y * grade])
  return {
    dentro, grade, provas: naTela([...nela, ...anel, ...pontas]), caixa: caixaDosPontos(naTela([...anel, ...pontas])),
    // A grama do mapa inteiro tem o meio na ilha do meio, e não é dela.
    cabeNela: ({ minX, minY, maxX, maxY }) => minX / grade >= caixa[0] - PASSA_DA_ILHA && minY / grade >= caixa[1] - PASSA_DA_ILHA && maxX / grade <= caixa[2] + PASSA_DA_ILHA && maxY / grade <= caixa[3] + PASSA_DA_ILHA,
    outras: (daTerra?.todas ?? []).filter((t) => t.p !== anel && !mesmoAnel(t.p, anel)).map((t) => naTela(t.p)),
  }
}

/** A resposta do worker traz a margem em cópia. */
const mesmoAnel = (a: readonly Ponto[], b: readonly Ponto[]): boolean => a.length === b.length && a.every(([x, y], i) => x === b[i][0] && y === b[i][1])

/** Tudo o que está na ilha, não é da cidade e a seleção por área sabe levar, de qualquer andar. O resto é de `oResto.ts`. */
function oQueVaiJunto(map: MapData, ilha: LugarDaIlha): AreaSelection {
  const { dentro, cabeNela } = ilha
  const maioria = (p: readonly RegionPoint[]): boolean => maioriaDela(ilha, p)
  const ids = <T extends { readonly id: string }>(itens: readonly T[] | undefined, serve: (item: T) => boolean): string[] => (itens ?? []).filter(serve).map((i) => i.id)
  const peloMeio = (so: Partial<AreaSelection>): boolean => {
    const caixaDele = areaSelectionBounds(map, { ...EMPTY_AREA_SELECTION, ...so })
    return caixaDele !== null && cabeNela(caixaDele) && dentro({ x: (caixaDele.minX + caixaDele.maxX) / 2, y: (caixaDele.minY + caixaDele.maxY) / 2 })
  }
  const portoes = new Set((map.cidade?.muralhas ?? []).flatMap((m) => m.portoes.map(([id]) => id)))
  const regions = ids(map.regions, (r) => maioria(r.points))
  const mar = marComTerra(map)
  return {
    regions,
    walls: ids(map.walls, (w) => w.desenhoId === undefined && !portoes.has(w.id) && !ehPortaDeObra(w.id) && (w.regionId === undefined || regions.includes(w.regionId)) && dentro({ x: w.x1, y: w.y1 }) && dentro({ x: w.x2, y: w.y2 })),
    lights: ids(map.lights, dentro), tokens: ids(map.tokens, dentro), props: ids(map.props, dentro),
    stairs: ids(map.stairs, (s) => peloMeio({ stairs: [s.id] })), drawings: ids(map.drawings, (d) => peloMeio({ drawings: [d.id] })),
    carimbos: ids(map.carimbos, dentro), pins: ids(map.pins, dentro),
    aguas: ids(map.aguas, (a) => a !== mar && maioria(a.pontos)),
    riscosDoBarranco: ids(map.barranco?.riscos, (r) => maioria(r.pontos)), abismos: ids(map.abismos, (a) => maioria(a.pontos)), trilhos: ids(map.trilhos, (t) => maioria(t.pontos)),
    pecasDeChao: ids(map.floor, (p) => !serveDeRua(p) && p.obra === undefined && cabeNela(pieceBounds(p)) && dentro(meioDaPeca(p))),
  }
}

/** Há na ilha algo do mestre que só anda reto: parede, sala, desenho, escada, elevador, lago, trilho, chão desenhado ou zona já aberta em parte? */
export function prendeOGiro(map: MapData, em: Ponto): boolean {
  const terras = terrasDaTela(map)
  const terra = terras === null ? null : ilhaNoPonto(terras, em)
  return terra !== null && prendeOGiroAqui(map, lugarDaIlha(map, terra.p, []))
}

/** O mesmo, no lugar que quem chama já mediu: a ilha ou o monumento. */
export function prendeOGiroAqui(map: MapData, lugar: LugarDaIlha): boolean {
  const { walls, regions, drawings, stairs, aguas, riscosDoBarranco, abismos, trilhos, pecasDeChao } = oQueVaiJunto(map, lugar)
  return [walls, regions, drawings, stairs, aguas, riscosDoBarranco, abismos, trilhos, pecasDeChao].some((lista) => lista !== undefined && lista.length > 0)
    || temElevador(map, lugar) || zonasDela(map, lugar).some((z) => (z.unveiledCells?.length ?? 0) > 0)
}

interface ComCadeado {
  readonly id: string
  readonly locked?: boolean
}
const destrancar = <T extends ComCadeado>(itens: T[]): T[] => (itens.some((i) => i.locked === true) ? itens.map((i) => (i.locked === true ? { ...i, locked: false } : i)) : itens)
function trancarComoAntes<T extends ComCadeado>(antes: readonly T[], agora: T[]): T[] {
  const presos = new Set(antes.filter((i) => i.locked === true).map((i) => i.id))
  return presos.size === 0 ? agora : agora.map((i) => (presos.has(i.id) ? { ...i, locked: true } : i))
}

/** Leva reto o que está na ilha, também o que tem cadeado: o cadeado segura o item na ilha, e não a ilha no mapa. */
function levarReto(map: MapData, junto: AreaSelection, dx: number, dy: number): MapData {
  const { modeloCamadas, carimbos, ...resto } = map
  const solto: MapData = {
    ...resto, lockedLayers: [], walls: destrancar(map.walls), regions: destrancar(map.regions), lights: destrancar(map.lights), tokens: destrancar(map.tokens), props: destrancar(map.props),
    stairs: destrancar(map.stairs), drawings: destrancar(map.drawings), floor: destrancar(map.floor), pins: destrancar(map.pins), ...(carimbos === undefined ? {} : { carimbos: destrancar(carimbos) }),
  }
  const foi = moveAreaSelection(solto, junto, dx, dy)
  return {
    ...foi, lockedLayers: map.lockedLayers, ...(modeloCamadas === undefined ? {} : { modeloCamadas }), walls: trancarComoAntes(map.walls, foi.walls), regions: trancarComoAntes(map.regions, foi.regions), lights: trancarComoAntes(map.lights, foi.lights),
    tokens: trancarComoAntes(map.tokens, foi.tokens), props: trancarComoAntes(map.props, foi.props), stairs: trancarComoAntes(map.stairs, foi.stairs), drawings: trancarComoAntes(map.drawings, foi.drawings),
    floor: trancarComoAntes(map.floor, foi.floor), pins: trancarComoAntes(map.pins, foi.pins), ...(carimbos === undefined || foi.carimbos === undefined ? {} : { carimbos: trancarComoAntes(carimbos, foi.carimbos) }),
  }
}

/** Gira com a ilha o que pode girar: fichas, com o olhar do guarda, objetos, luzes, com o facho, pinos e carimbos. */
function levarGirando(map: MapData, junto: AreaSelection, { leva, giroEmGraus: graus }: PassoNaTela): MapData {
  const ir = <T extends { readonly id: string; readonly x: number; readonly y: number }>(itens: T[], quais: readonly string[] = []): T[] => {
    const ids = new Set(quais)
    return itens.map((i) => {
      if (!ids.has(i.id)) return i
      const [x, y] = leva([i.x, i.y])
      return { ...i, x, y }
    })
  }
  const maisOGiro = (deAntes = 0): number => (((deAntes + graus) % 360) + 360) % 360
  const virar = <T extends { readonly id: string; readonly rotation?: number }>(itens: T[], quais: readonly string[]): T[] => {
    const ids = new Set(quais)
    return itens.map((i) => (ids.has(i.id) ? { ...i, rotation: maisOGiro(i.rotation) } : i))
  }
  const doGuarda = new Set(junto.tokens)
  const doFacho = new Set(junto.lights)
  const { carimbos } = map
  const carimbados = new Set(junto.carimbos)
  return {
    ...map, tokens: virar(ir(map.tokens, junto.tokens), junto.tokens).map((t) => (doGuarda.has(t.id) && t.vigia ? { ...t, vigia: { ...t.vigia, direcao: maisOGiro(t.vigia.direcao) } } : t)), props: virar(ir(map.props, junto.props), junto.props), 
    lights: ir(map.lights, junto.lights).map((l) => (doFacho.has(l.id) && l.forma?.cone !== undefined ? { ...l, forma: { ...l.forma, giro: Math.round(maisOGiro(l.forma.giro)) % 360 } } : l)), pins: ir(map.pins, junto.pins),
    ...(carimbos === undefined ? {} : { carimbos: ir(carimbos, junto.carimbos).map((c) => (carimbados.has(c.id) ? { ...c, giro: c.giro + graus } : c)) }),
  }
}

function levarCorredor(peca: FloorPiece, leva: (p: Ponto) => Ponto): FloorPiece {
  const { shape } = peca
  if (shape.kind !== 'corridor') return peca
  return { ...peca, shape: { ...shape, points: shape.points.map((p) => {
    const [x, y] = leva([p.x, p.y])
    return { ...p, x: Math.round(x * 10) / 10, y: Math.round(y * 10) / 10 }
  }) } }
}

/** Leva com o lugar tudo o que há nele e não é da cidade. `passo` em px do mundo. */
export function levarOQueHa(map: MapData, lugar: LugarDaIlha, passo: PassoDaIlha): MapData {
  const naTela: PassoNaTela = { leva: levarPonto(passo), dx: passo.dx, dy: passo.dy, giroEmGraus: (passo.giro * 180) / Math.PI }
  const junto = oQueVaiJunto(map, lugar)
  const comOLaco = passo.giro === 0 ? levarReto(map, junto, passo.dx, passo.dy) : levarGirando(map, junto, naTela)
  return { ...levarOResto(comOLaco, lugar, naTela), concealZones: levarAsZonas(map, lugar, naTela) }
}

/** A pedra do penhasco está a menos disto da margem dela, em casas. */
const NA_MARGEM = 1

/** O mapa com a água, as pedras, as ruas e tudo o que há na ilha como o gesto os deixou. */
export function comAIlha(map: MapData, ilha: IlhaMexida): MapData {
  const mar = marComTerra(map)
  if (mar === undefined) return map
  const grade = gradeDaqui(map)
  const { anda, eram } = ilha
  const [andam, ligam] = [new Set(ilha.ruas), new Map(ilha.ligam)]
  const naTela: PassoDaIlha | undefined = anda === undefined ? undefined : { x: anda.x * grade, y: anda.y * grade, dx: anda.dx * grade, dy: anda.dy * grade, giro: anda.giro }
  const leva = naTela === undefined ? null : levarPonto(naTela)

  let levado = map
  if (naTela !== undefined && leva !== null && eram.length > 0) {
    const lugar = lugarDaIlha(map, eram[0], ruasDaTela(map).map(({ rua }) => rua).filter((r) => r.obra !== undefined && andam.has(r.id)))
    levado = levarOQueHa(map, lugar, naTela)
  }

  const margens = eram.map((p) => ({ p, caixa: caixaDosPontos(p, NA_MARGEM) }))
  const naMargem = ({ obra, shape }: FloorPiece): boolean => {
    if (obra?.feitio !== 'costao' || shape.kind !== 'corridor') return false
    const meio = shape.points[Math.floor(shape.points.length / 2)]
    const [x, y] = [meio.x / grade, meio.y / grade]
    return margens.some(({ p, caixa: [x0, y0, x1, y1] }) => x >= x0 && y >= y0 && x <= x1 && y <= y1 && longeDaMargem(p, x, y) < NA_MARGEM)
  }
  const floor = levado.floor.flatMap((peca): FloorPiece[] => {
    const traco = ligam.get(peca.id)
    if (traco !== undefined && peca.shape.kind === 'corridor') {
      const nova = pecaDaRua(peca.id, traco, Math.max(...peca.shape.points.map((p) => p.width)) / grade, peca.material ?? MATERIAL_DA_RUA, grade, peca.obra?.feitio === 'cais')
      return [nova === null ? peca : { ...peca, shape: nova.shape }]
    }
    if (andam.has(peca.id) && leva !== null) return [levarCorredor(peca, leva)]
    if (!naMargem(peca)) return [peca]
    return leva === null ? [] : [levarCorredor(peca, leva)]
  })
  const primeira = floor.findIndex((p) => p.shape.kind === 'corridor' && p.material !== undefined)
  const onde = primeira < 0 ? floor.length : primeira

  const emPx = (xy: readonly number[]): number[] => xy.map((v) => Math.round(v * grade * 10) / 10)
  const saem = new Set(marcosDoMapa(levado, grade).filter(({ marco }) => ilha.saem.some((s) => s.tipo === marco.tipo && s.x === marco.x && s.y === marco.y)).flatMap(({ id }) => [id, idDaLuz(id)]))
  const comMarcos = saem.size === 0 && ilha.marcos.length === 0 ? {} : comOsMarcos({ props: levado.props.filter((p) => !saem.has(p.id)), lights: levado.lights.filter((l) => !saem.has(l.id)) }, ilha.marcos, grade)
  const { cidade } = levado
  return {
    ...levado, ...comMarcos,
    floor: [...floor.slice(0, onde), ...ilha.pedras, ...floor.slice(onde)],
    aguas: (levado.aguas ?? []).map((a) => (a.id === mar.id ? { ...a, ilhas: montarAneis(ilha.ilhas, mar.ilhas ?? [], emPx), bancos: montarAneis(ilha.bancos, mar.bancos ?? [], emPx) } : a)),
    ...(cidade === undefined ? {} : { cidade: comAsNotas(cidade, mar.id, ilha) }),
  }
}

/** A marca do lugar está na beira quando a célula dela passa um pouco da margem. */
const NA_BEIRA = 0.5
/** O que ele tirou na ilha anda com ela, e sai com ela. A que só se refez, ou mudou de margem, continua no lugar. */
function marcasDepoisDaIlha(cidade: NonNullable<MapData['cidade']>, { anda, eram, sumiu }: IlhaMexida): NonNullable<MapData['cidade']>['tirado'] {
  const [margem] = eram
  if (margem === undefined || cidade.tirado === undefined || (anda === undefined && sumiu !== true)) return cidade.tirado
  const [x0, y0, x1, y1] = caixaDosPontos(margem, NA_BEIRA)
  const dela = (x: number, y: number): boolean => x >= x0 && y >= y0 && x <= x1 && y <= y1 && (dentroDoContorno(margem, x, y) || longeDaMargem(margem, x, y) <= NA_BEIRA)
  return marcasComAIlha(cidade.tirado, dela, anda === undefined ? null : { leva: levarPonto(anda), traz: trazerPonto(anda) })
}

/** A cidade com o que o cartão guarda das ilhas, e com as casas abertas e as marcas do lugar onde a ilha as deixou. */
function comAsNotas(antes: NonNullable<MapData['cidade']>, agua: string, ilha: IlhaMexida): NonNullable<MapData['cidade']> {
  const { terras, anda, eram } = ilha
  const tirado = marcasDepoisDaIlha(antes, ilha)
  const { tirado: _tirado, ...semMarcas } = antes
  const cidade = tirado === antes.tirado ? antes : { ...semMarcas, ...(tirado === undefined ? {} : { tirado }) }
  const { mar, abertas } = cidade
  // A cidade sem enfeite nenhum no mar não guarda `mar`: a anotação da ilha o faz nascer.
  const { terras: _antes, ...semNotas } = mar ?? { agua, ...enfeitesDoMar({}) }
  const leva = anda === undefined ? null : levarPonto(anda)
  return {
    ...cidade,
    ...(mar === undefined && terras.length === 0 ? {} : { mar: { ...semNotas, ...(terras.length === 0 ? {} : { terras }) } }),
    ...(abertas === undefined || leva === null ? {} : { abertas: abertas.map((a) => {
      if (!dentroDoContorno(eram[0], a.c[X], a.c[Y])) return a
      const [x, y] = leva([a.c[X], a.c[Y]])
      return { ...a, c: [a.c[0], x, y, a.c[3], a.c[4], a.c[5], a.c[6], a.c[7], a.c[8]] as const } // as const: a casa como tupla
    }) }),
  }
}

/** A rua do bairro que só andou com a ilha continua sendo dele: a assinatura dela é a da forma nova. */
export function comAsAssinaturas(bairros: readonly BairroDoMapa[], antes: readonly FloorPiece[], agora: readonly FloorPiece[]): BairroDoMapa[] {
  const [eram, sao] = [new Map(antes.map((p) => [p.id, p])), new Map(agora.map((p) => [p.id, p]))]
  return bairros.map((b) => ({ ...b, ruasDele: b.ruasDele.map((rua) => {
    const [id, chave, assinatura] = rua
    const [era, e] = [eram.get(id), sao.get(id)]
    return era === undefined || e === undefined || era === e || assinaturaDaRua(era) !== assinatura ? rua : [id, chave, assinaturaDaRua(e)] as const // as const: a rua como tupla
  }) }))
}
