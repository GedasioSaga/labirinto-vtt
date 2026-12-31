/**
 * A FORMA E A SALA SECRETA FECHADA (30/12/2026): para ela a sala é chão aberto, como já é para o rio e para o Chão
 * (`chaoSobOTeto.ts`). O desenho, a linha, o pintado, o penhasco e o abismo contornado que atravessam a sala vão inteiros; o que
 * acaba lá dentro para na entrada, com o corte reto da zona oculta (`recorteNaZona.ts`); e o que mora lá não vai: a maior parte dentro e
 * nada a mais de meia casa do lado de fora, a régua do Chão. O piso que enche a sala passa um pouco das paredes dela.
 *
 * O corte é só do que sai: a lembrança guarda a peça inteira, que volta quando ela acha a sala. Sem sala secreta fechada, tudo aqui
 * devolve o que recebeu.
 */
import type { Abismo, Drawing, MapData, MapLine, PinceladaDeTextura, Region, RegionPoint, Wall } from '../../types/map'
import { abismoMoraEm } from '../abismo'
import { abismosDoMapa } from '../abismoPintado'
import { flattenCurve } from '../dashPattern'
import type { CaminhoDePincel } from '../penhasco'
import { pointInPolygonInclusive } from '../roomNesting'
import { drawingSamplePoints, interiorSamples, mostly } from './amostras'
import { FOLGA_DE_FORA } from './chaoSobOTeto'
import { chaveDosObjetos } from './cortesDaZona'
import { DESVIO_DA_CURVA, emRedor } from './pecasNaBorda'
import { drawingAreaRing, regionOutsideZones, zoneProbes, zonesRevealedByOutline } from './recorteNaZona'

type MapaDosAbismos = Pick<MapData, 'abismos' | 'abismoPintado' | 'walls' | 'grid'>

export interface FormaNaSecreta {
  /** O desenho como sai; `null` = está todo na sala. */
  readonly desenho: (d: Drawing) => Drawing | null
  readonly linha: (l: MapLine) => MapLine | null
  /** Os abismos do mapa, rentes só às paredes de fora da sala: a dela contaria onde ela está. */
  readonly abismos: (map: MapaDosAbismos) => readonly Abismo[] | undefined
  /** O mapa com os desenhos e o terreno como saem. O MESMO, quando nada entra na sala. */
  readonly mapa: (map: MapData) => MapData
  /** Este contorno foi cortado aqui: a beira dele que corre na parede da sala é o corte, e não o desenho da sala. */
  readonly aparado: (pontos: readonly RegionPoint[]) => boolean
}

const TUDO_IGUAL: FormaNaSecreta = { desenho: (d) => d, linha: (l) => l, abismos: abismosDoMapa, mapa: (map) => map, aparado: () => false }

/** Partes de px guardadas no ponto do corte, e quantas vezes o lado é partido ao meio até chegar nele. */
const CENTESIMOS = 100
const VEZES = 24
/** Conjuntos de salas fechadas lembrados: um por jogadora costuma bastar. */
const CONJUNTOS = 8

/** Onde o lado de `fora` a `dentro` entra na sala. */
function entrada(fora: RegionPoint, dentro: RegionPoint, naSala: (p: RegionPoint) => boolean): RegionPoint {
  let [a, b] = [0, 1]
  const em = (t: number): RegionPoint => ({ x: fora.x + (dentro.x - fora.x) * t, y: fora.y + (dentro.y - fora.y) * t })
  for (let i = 0; i < VEZES; i += 1) {
    const meio = (a + b) / 2
    if (naSala(em(meio))) b = meio
    else a = meio
  }
  const { x, y } = em(a)
  return { x: Math.round(x * CENTESIMOS) / CENTESIMOS, y: Math.round(y * CENTESIMOS) / CENTESIMOS }
}

/** O caminho sem as pontas que acabam na sala; o que ele tem no meio dela fica. `null` = nenhum ponto do lado de fora. */
function semAsPontas(pontos: RegionPoint[], naSala: (p: RegionPoint) => boolean): RegionPoint[] | null {
  const primeiro = pontos.findIndex((p) => !naSala(p))
  if (primeiro < 0) return null
  let ultimo = pontos.length - 1
  while (naSala(pontos[ultimo])) ultimo -= 1
  if (primeiro === 0 && ultimo === pontos.length - 1) return pontos
  return [
    ...(primeiro === 0 ? [] : [entrada(pontos[primeiro], pontos[primeiro - 1], naSala)]),
    ...pontos.slice(primeiro, ultimo + 1),
    ...(ultimo === pontos.length - 1 ? [] : [entrada(pontos[ultimo], pontos[ultimo + 1], naSala)]),
  ]
}

/** A resposta de cada peça, enquanto ela é a mesma. */
function lembrando<A extends object, B>(conta: (a: A) => B): (a: A) => B {
  const prontas = new WeakMap<A, { readonly b: B }>()
  return (a) => {
    const pronta = prontas.get(a) ?? { b: conta(a) }
    prontas.set(a, pronta)
    return pronta.b
  }
}

/** A lista com cada item cortado; a MESMA quando nenhum muda. */
const listaDe = <T extends object>(corta: (item: T) => T | null): (<L extends readonly T[]>(lista: L) => L | T[]) => {
  const cortada = lembrando((lista: readonly T[]): { readonly saida: T[] } | null => {
    const saida = lista.flatMap((item) => corta(item) ?? [])
    return saida.length === lista.length && saida.every((item, i) => item === lista[i]) ? null : { saida }
  })
  return (lista) => cortada(lista)?.saida ?? lista
}

function criar(salas: readonly Region[], naSala: (p: RegionPoint) => boolean, folga: number): FormaNaSecreta {
  const sondas = zoneProbes(salas.map((r) => r.points))
  const aparados = new WeakSet<readonly RegionPoint[]>()
  const mora = (amostras: readonly RegionPoint[], pontos: readonly RegionPoint[]): boolean =>
    mostly(amostras, naSala) && pontos.every((p) => salas.some((r) => pointInPolygonInclusive(p, r.points, folga)))
  const contorno = (pontos: RegionPoint[]): RegionPoint[] | null => {
    const entra = zonesRevealedByOutline(pontos, sondas, folga)
    if (entra.length === 0) return pontos
    const deFora = regionOutsideZones(pontos, entra, folga)
    if (deFora !== null) aparados.add(deFora)
    return deFora
  }
  const traco = <T extends { points: RegionPoint[] }>(d: T): T | null => {
    const points = semAsPontas(d.points, naSala)
    return points === null ? null : points === d.points ? d : { ...d, points }
  }
  /** A que só passa pela sala vai como foi desenhada, com os pontos dela. */
  const curva = (d: Extract<Drawing, { kind: 'curve' }>): Drawing | null => {
    const aberta = { ...d, points: flattenCurve(d.points, DESVIO_DA_CURVA) }
    const deFora = traco(aberta)
    return deFora === aberta ? d : deFora
  }
  const desenho = lembrando((d: Drawing): Drawing | null => {
    const amostras = drawingSamplePoints(d)
    if (mora(amostras, drawingAreaRing(d) ?? amostras)) return null
    switch (d.kind) {
      case 'text':
        return naSala(d) ? null : d
      case 'line': {
        const pontas = [{ x: d.x1, y: d.y1 }, { x: d.x2, y: d.y2 }]
        const ficam = semAsPontas(pontas, naSala)
        if (ficam === null || ficam === pontas) return ficam === null ? null : d
        const [a, b] = [ficam[0], ficam[ficam.length - 1]]
        return { ...d, x1: a.x, y1: a.y, x2: b.x, y2: b.y }
      }
      // Cortar os pontos de controle mudaria a curva inteira: corta-se o traçado já aberto.
      case 'curve':
        return d.points.some(naSala) ? curva(d) : d
      case 'freehand':
      case 'path':
        return traco(d)
      case 'polygon':
      case 'rect':
      case 'circle':
      case 'ellipse': {
        const cru = d.kind === 'polygon' ? d.points : drawingAreaRing(d)
        if (cru === null || contorno(cru) === cru) return d
        const redondo = d.kind === 'circle' ? emRedor(d.cx, d.cy, d.radius, d.radius) : d.kind === 'ellipse' ? emRedor(d.cx, d.cy, d.rx, d.ry) : cru
        const points = contorno(redondo)
        return points === null ? null : d.kind === 'polygon' ? { ...d, points } : { ...comuns(d), kind: 'polygon', points }
      }
    }
  })
  const linha = lembrando((l: MapLine): MapLine | null => {
    if (mora(l.points, l.points)) return null
    if (!l.closed) return traco(l)
    const points = contorno(l.points)
    return points === null ? null : points === l.points ? l : { ...l, points }
  })
  const abismo = lembrando((a: Abismo): Abismo | null => {
    const pontos = contorno(a.pontos)
    if (pontos === null || pontos === a.pontos) return pontos === null ? null : a
    return { ...a, pontos, ...(a.ilhas === undefined ? {} : { ilhas: a.ilhas.filter((ilha) => !ilha.every(naSala)) }) }
  })
  const caminho = <T extends CaminhoDePincel>(t: T): T | null => {
    if (mora(t.pontos, t.pontos)) return null
    const pontos = semAsPontas(t.pontos, naSala)
    return pontos === null ? null : pontos === t.pontos ? t : { ...t, pontos }
  }
  const textura = (t: PinceladaDeTextura): PinceladaDeTextura | null => {
    if (t.tipo === 'pincel' || t.tipo === 'borracha') return caminho(t)
    if (t.tipo === 'sala' || t.alvo.tipo !== 'area') return t
    if (mora(interiorSamples(t.alvo.pontos, t.alvo.pontos), t.alvo.pontos)) return null
    const pontos = contorno(t.alvo.pontos)
    if (pontos === null || pontos === t.alvo.pontos) return pontos === null ? null : t
    return { ...t, alvo: { tipo: 'area', pontos } }
  }
  const [desenhos, texturas, neblinas, ambientes, penhascos, abismos] = [
    listaDe(desenho),
    listaDe(textura),
    listaDe<NonNullable<MapData['neblinaPintada']>[number]>(caminho),
    listaDe<NonNullable<MapData['ambientePintado']>[number]>(caminho),
    listaDe<NonNullable<MapData['penhascos']>[number]>(caminho),
    listaDe(abismo),
  ]
  const mapa = lembrando((map: MapData): MapData => {
    const saem = {
      drawings: desenhos(map.drawings),
      ...(map.texturas === undefined ? {} : { texturas: texturas(map.texturas) }),
      ...(map.neblinaPintada === undefined ? {} : { neblinaPintada: neblinas(map.neblinaPintada) }),
      ...(map.ambientePintado === undefined ? {} : { ambientePintado: ambientes(map.ambientePintado) }),
      ...(map.penhascos === undefined ? {} : { penhascos: penhascos(map.penhascos) }),
    }
    const igual = saem.drawings === map.drawings && saem.texturas === map.texturas && saem.neblinaPintada === map.neblinaPintada && saem.ambientePintado === map.ambientePintado && saem.penhascos === map.penhascos
    return igual ? map : { ...map, ...saem }
  })
  const ids = new Set(salas.map((r) => r.id))
  const paredesDeFora = listaDe((w: Wall) => (w.regionId !== undefined && ids.has(w.regionId) ? null : w))
  // O que mora na sala não vai, pela régua que o juiz do passo usa (`abismoMoraEm`).
  const abismosDela = ({ abismos: contornados, abismoPintado, walls, grid }: MapaDosAbismos): readonly Abismo[] | undefined => {
    const deFora = abismosDoMapa({ abismos: contornados, abismoPintado, walls: paredesDeFora(walls) })?.filter((a) => !abismoMoraEm(a, grid, naSala))
    return deFora === undefined ? undefined : abismos(deFora)
  }
  return { desenho, linha, abismos: abismosDela, mapa, aparado: (pontos) => aparados.has(pontos) }
}

/** O que o desenho com área leva quando vira polígono, além da forma. */
function comuns(d: Extract<Drawing, { kind: 'rect' | 'circle' | 'ellipse' }>): Omit<Extract<Drawing, { kind: 'rect' }>, 'kind' | 'x' | 'y' | 'w' | 'h'> {
  if (d.kind === 'rect') {
    const { kind: _forma, x: _x, y: _y, w: _w, h: _h, ...resto } = d
    return resto
  }
  if (d.kind === 'circle') {
    const { kind: _forma, cx: _cx, cy: _cy, radius: _raio, ...resto } = d
    return resto
  }
  const { kind: _forma, cx: _cx, cy: _cy, rx: _rx, ry: _ry, ...resto } = d
  return resto
}

const prontas = new Map<string, FormaNaSecreta>()
/** `salas`: as secretas fechadas para ela; `naSala`: o ponto está numa delas. */
export function formaNaSecreta(salas: readonly Region[], naSala: (p: RegionPoint) => boolean, grid: number): FormaNaSecreta {
  if (salas.length === 0) return TUDO_IGUAL
  const chave = `${grid}|${chaveDosObjetos(salas)}`
  let pronta = prontas.get(chave)
  if (pronta === undefined) {
    if (prontas.size >= CONJUNTOS) prontas.clear()
    pronta = criar(salas, naSala, grid * FOLGA_DE_FORA)
    prontas.set(chave, pronta)
  }
  return pronta
}
