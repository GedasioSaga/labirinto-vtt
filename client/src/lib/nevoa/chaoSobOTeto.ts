/**
 * O CHÃO E O TETO FECHADO (30/12/2026): some a peça que está toda debaixo do teto; a que passa para fora continua, e o que
 * fica debaixo do teto não vai no pacote.
 *
 * A REGRA, peça a peça (`FloorPiece`), para quem está do lado de fora:
 *   1. a maioria das amostras debaixo de teto fechado e nenhum pedaço a mais de `FOLGA_DE_FORA` do lado de fora: some, como
 *      sempre (a folga é o piso do cômodo que sobra um pouco além da parede);
 *   2. a que passa para fora e CONTÉM a casa inteira vai como é: a borda dela não entra na casa, então não há o que contar;
 *   3. a que tem a borda dentro da casa vai cortada na linha da parede. Do lado de dentro não vai nada: nem canto, nem medida,
 *      nem furo. Para o mesmo lado de fora, o pacote é o mesmo, seja qual for o chão do cômodo.
 *
 * A parede da casa ela já recebe, então o corte na linha dela não conta nada. É por isso que aqui se tira a casa inteira, e
 * na zona oculta (`recorteNaZona.ts`), que ela não sabe que existe, o corte é por corda.
 *
 * A SALA SECRETA segue a regra de sempre, e o que só sobra dentro dela não conta como lado de fora.
 */
import type { FloorPiece, RegionPoint } from '../../types/map'
import { extractFloorRings } from '../floorContour'
import { pieceBounds, pieceDistance, shapeCenter } from '../floorSdf'
import { pointInPolygonInclusive } from '../roomNesting'
import { simplifyPolygon } from '../regionSmoothing'
import { rotatePointAround, rotationTrig } from '../roomRotation'
import { floorPieceSamples, mostly } from './amostras'
import type { Box, ClosedRoof } from './caixas'
import { chaveDosObjetos, cortesPorLista } from './cortesDaZona'
import { floorWithout } from './pincelNoChao'
import { clippedIslandId, contornoNaZona, floorOutlinesAroundZone, polygonsOfRings, ringWithHoles, type ZoneProbe } from './recorteNaZona'

/** O pedaço só conta como lado de fora a mais disto do teto, em casas: o piso do cômodo sobra um pouco além da parede. */
const FOLGA_DE_FORA = 0.5
/** De quanto em quanto, em casas, a peça é conferida à procura do pedaço de fora, e o máximo de passos por lado. */
const PASSO_DA_PROCURA = 0.5
const PASSOS_POR_LADO = 48
/** Passo, em px de mundo, do contorno da peça cortada (o de `extractFloorRings`). */
const PASSO_DO_CORTE = 2
/** Desvio aceito, em px de mundo, ao tirar os pontos que sobram do contorno cortado. */
const TOLERANCIA_DO_CORTE = 0.35
/** Partes de px guardadas na posição do corte: abaixo disso é resto de conta. */
const CENTESIMOS = 100
/** O teto mais longe da borda da peça do que isto (em raios dele, mais uns px) não precisa do contorno para se saber que ela não entra. */
const LONGE_DA_BORDA = { raios: 1.5, px: 8 }
/** Respostas guardadas por peça: uma por conjunto de tetos fechados, e duas pessoas em casas diferentes têm dois conjuntos. */
const RESPOSTAS_POR_PECA = 16

export interface ChaoSobOTeto {
  /** A peça que não sai. */
  escondida(peca: FloorPiece): boolean
  /** O que sai da peça que não está escondida: ela mesma quando a borda não entra em casa nenhuma. */
  deFora(peca: FloorPiece): readonly FloorPiece[]
  /** A lista sem os ids e com cada peça cortada, sempre a MESMA para as mesmas entradas (o contorno do Chão é guardado por ela). */
  lista(chao: FloorPiece[], sem: ReadonlySet<string>): FloorPiece[]
}

/** O contorno, sem conta de grade, das formas que são um polígono; `null` = só a grade sabe (borda irregular, caminho, elipse, blocos). */
function contornoExato(peca: FloorPiece): RegionPoint[] | null {
  const { shape, modifiers } = peca
  if (Object.keys(modifiers).length > 0) return null
  let pontos: RegionPoint[]
  if (shape.kind === 'poly') pontos = shape.points
  else if (shape.kind === 'rect') {
    const [x0, y0, x1, y1] = [shape.cx - shape.w / 2, shape.cy - shape.h / 2, shape.cx + shape.w / 2, shape.cy + shape.h / 2]
    pontos = [{ x: x0, y: y0 }, { x: x1, y: y0 }, { x: x1, y: y1 }, { x: x0, y: y1 }]
  } else return null
  if ((peca.rotation ?? 0) === 0) return pontos
  const centro = shapeCenter(shape)
  const giro = rotationTrig(peca.rotation ?? 0)
  return pontos.map((p) => rotatePointAround(p, centro, giro))
}

const seEncostam = (a: Box, b: Box): boolean => a.maxX >= b.minX && a.minX <= b.maxX && a.maxY >= b.minY && a.minY <= b.maxY

/** A borda da peça passa longe da casa inteira: ou a peça a contém, ou nem chega nela. A distância da elipse é aproximada, e não serve. */
function bordaLonge(peca: FloorPiece, teto: Box): boolean {
  if (peca.shape.kind === 'ellipse') return false
  const raio = Math.hypot(teto.maxX - teto.minX, teto.maxY - teto.minY) / 2
  const daqui = pieceDistance(peca, (teto.minX + teto.maxX) / 2, (teto.minY + teto.maxY) / 2)
  return Math.abs(daqui) > raio * LONGE_DA_BORDA.raios + LONGE_DA_BORDA.px
}

type Encontro = 'nada' | 'dentro' | 'cruza'

/** A borda da peça cruza a parede da casa, ou tem um furo inteiro lá dentro? */
function encontroCom(peca: FloorPiece, contorno: RegionPoint[] | null, teto: ZoneProbe): Encontro {
  if (bordaLonge(peca, teto)) return 'nada'
  const aneis = contorno === null ? floorOutlinesAroundZone(peca, teto).rings : [contorno]
  const encontros = aneis.map((anel) => contornoNaZona(anel, teto.ring))
  if (encontros.includes('cruza')) return 'cruza'
  return encontros.includes('dentro') ? 'dentro' : 'nada'
}

/** O anel sempre a partir do mesmo canto, e só então simplificado: nem o começo nem os pontos que ficam dependem do que havia dentro da casa. */
function anelDeFora(cru: RegionPoint[]): RegionPoint[] {
  const redondo = (n: number): number => Math.round(n * CENTESIMOS) / CENTESIMOS
  const anel = cru.map((p) => ({ x: redondo(p.x), y: redondo(p.y) }))
  let canto = 0
  anel.forEach((p, i) => {
    if (p.y < anel[canto].y || (p.y === anel[canto].y && p.x < anel[canto].x)) canto = i
  })
  const [xs, ys] = [anel.map((p) => p.x), anel.map((p) => p.y)]
  const lado = (ns: number[]): number => ns.reduce((a, b) => Math.max(a, b)) - ns.reduce((a, b) => Math.min(a, b))
  const diagonal = Math.hypot(lado(xs), lado(ys))
  const doCanto = [...anel.slice(canto), ...anel.slice(0, canto)]
  return diagonal > 0 ? simplifyPolygon(doCanto, TOLERANCIA_DO_CORTE / diagonal) : doCanto
}

/** A peça sem o que está dentro das casas: a maior guarda o id, as ilhas ganham id opaco. */
function cortar(peca: FloorPiece, cruzadas: readonly ZoneProbe[], comFuro: readonly ZoneProbe[]): FloorPiece[] {
  const semCasas = extractFloorRings(
    [{ ...peca, op: 'add' }, ...cruzadas.map((teto, i): FloorPiece => ({ id: `casa${i}`, op: 'subtract', modifiers: {}, shape: { kind: 'poly', points: teto.ring } }))],
    { step: PASSO_DO_CORTE, tolerance: 0 },
  )
  const naCasa = (anel: RegionPoint[]): boolean => comFuro.some((teto) => contornoNaZona(anel, teto.ring) === 'dentro')
  // O giro e a borda irregular já estão no contorno: com eles na peça, valeriam duas vezes.
  const { rotation: _giro, ...resto } = peca
  return polygonsOfRings(semCasas)
    .filter(({ outer }) => !naCasa(outer))
    .map(({ outer, holes }, k): FloorPiece => ({
      ...resto,
      id: k === 0 ? peca.id : clippedIslandId(peca.id, k),
      shape: { kind: 'poly', points: ringWithHoles({ outer: anelDeFora(outer), holes: holes.filter((furo) => !naCasa(furo)).map(anelDeFora) }) },
      modifiers: {},
    }))
}

/** Uma resposta por peça e por conjunto de tetos; a store é imutável, então a peça mexida é objeto novo. */
function guardarPorPeca<R>(): (peca: FloorPiece, chave: string, contar: () => R) => R {
  const guardadas = new WeakMap<FloorPiece, Map<string, { resposta: R }>>()
  return (peca, chave, contar) => {
    const daPeca = guardadas.get(peca) ?? new Map<string, { resposta: R }>()
    guardadas.set(peca, daPeca)
    const pronta = daPeca.get(chave)
    if (pronta !== undefined) return pronta.resposta
    const resposta = contar()
    const maisAntiga = daPeca.keys().next()
    if (daPeca.size >= RESPOSTAS_POR_PECA && maisAntiga.done !== true) daPeca.delete(maisAntiga.value)
    daPeca.set(chave, { resposta })
    return resposta
  }
}

const pedacosGuardados = guardarPorPeca<readonly FloorPiece[]>()
/** Só pelas casas perto da peça: abrir o teto de outra casa não refaz o corte, e a peça cortada volta a MESMA. */
const cortesGuardados = guardarPorPeca<readonly FloorPiece[]>()
const passaGuardado = guardarPorPeca<boolean>()
const listasGuardadas = cortesPorLista<FloorPiece>()
/** As listas prontas de cada lista: a que sairia igual a uma delas volta a mesma. */
const listasProntas = new WeakMap<FloorPiece[], FloorPiece[][]>()

function mesmaLista(de: FloorPiece[], nova: FloorPiece[]): FloorPiece[] {
  const prontas = listasProntas.get(de) ?? [de]
  const igual = prontas.find((pronta) => pronta.length === nova.length && pronta.every((peca, i) => peca === nova[i]))
  if (igual !== undefined) return igual
  // A primeira é a própria lista; das cortadas, só as últimas.
  listasProntas.set(de, [de, ...prontas.slice(1).slice(1 - RESPOSTAS_POR_PECA), nova])
  return nova
}

/** A casa de geometria quebrada vem como a caixa dela, montada a cada recorte: quem a identifica são os números. */
const chaveDe = (tetos: readonly ClosedRoof[]): string =>
  tetos.map((teto) => (teto.broken ? [teto.minX, teto.minY, teto.maxX, teto.maxY].join(' ') : chaveDosObjetos([teto.points]))).join(',')

function contarDeFora(peca: FloorPiece, casas: readonly ClosedRoof[]): readonly FloorPiece[] {
  const contorno = contornoExato(peca)
  const encontros = casas.map((teto) => {
    const casa: ZoneProbe = { ring: teto.points, minX: teto.minX, minY: teto.minY, maxX: teto.maxX, maxY: teto.maxY }
    return { casa, encontro: encontroCom(peca, contorno, casa) }
  })
  const com = (qual: Encontro): ZoneProbe[] => encontros.filter(({ encontro }) => encontro === qual).map(({ casa }) => casa)
  const [cruzadas, comFuro] = [com('cruza'), com('dentro')]
  return cruzadas.length === 0 && comFuro.length === 0 ? [peca] : cortar(peca, cruzadas, comFuro)
}

export interface OQueEsconde {
  /** Os tetos fechados para quem olha, e a pergunta deles: o ponto está debaixo de algum? */
  readonly tetos: readonly ClosedRoof[]
  readonly sobTeto: (p: RegionPoint) => boolean
  /** Os contornos das salas secretas fechadas, e a pergunta delas. */
  readonly segredos: readonly { readonly ring: RegionPoint[] }[]
  readonly emSegredo: (p: RegionPoint) => boolean
  readonly grid: number
}

export function chaoSobOTeto({ tetos, sobTeto, segredos, emSegredo, grid }: OQueEsconde): ChaoSobOTeto {
  const chaveDosTetos = chaveDe(tetos)
  const chaveDeTudo = `${chaveDosTetos}#${chaveDosObjetos(segredos.map(({ ring }) => ring))}`
  const folga = grid * FOLGA_DE_FORA
  // O teto crescido da folga: é fora dele que a peça passa para fora.
  const comFolga = tetos.map((teto) => ({ minX: teto.minX - folga, minY: teto.minY - folga, maxX: teto.maxX + folga, maxY: teto.maxY + folga, pontos: teto.points }))

  /** Um pedaço dela está do lado de fora de todas as casas, e não numa sala secreta. */
  const passaParaFora = (peca: FloorPiece): boolean =>
    passaGuardado(peca, `${grid}#${chaveDeTudo}`, () => {
      const caixa = pieceBounds(peca)
      const casas = comFolga.filter((teto) => seEncostam(caixa, teto))
      const passos = (lado: number): number => Math.min(PASSOS_POR_LADO, Math.max(1, Math.ceil(lado / (grid * PASSO_DA_PROCURA))))
      const colunas = passos(caixa.maxX - caixa.minX)
      const linhas = passos(caixa.maxY - caixa.minY)
      for (let l = 0; l <= linhas; l += 1) {
        for (let c = 0; c <= colunas; c += 1) {
          const p = { x: caixa.minX + ((caixa.maxX - caixa.minX) * c) / colunas, y: caixa.minY + ((caixa.maxY - caixa.minY) * l) / linhas }
          if (casas.some((teto) => p.x >= teto.minX && p.x <= teto.maxX && p.y >= teto.minY && p.y <= teto.maxY && pointInPolygonInclusive(p, teto.pontos, folga))) continue
          if (pieceDistance(peca, p.x, p.y) <= 0 && !emSegredo(p)) return true
        }
      }
      return false
    })

  const deFora = (peca: FloorPiece): readonly FloorPiece[] =>
    tetos.length === 0
      ? [peca]
      : pedacosGuardados(peca, chaveDosTetos, () => {
          const caixa = pieceBounds(peca)
          const casas = tetos.filter((teto) => seEncostam(caixa, teto))
          return casas.length === 0 ? [peca] : cortesGuardados(peca, chaveDe(casas), () => contarDeFora(peca, casas))
        })

  return {
    escondida(peca) {
      const amostras = floorPieceSamples(peca)
      if (!mostly(amostras, (p) => emSegredo(p) || sobTeto(p))) return false
      return mostly(amostras, emSegredo) || !passaParaFora(peca)
    },
    deFora,
    lista(chao, sem) {
      const visiveis = floorWithout(chao, sem)
      if (tetos.length === 0) return visiveis
      return listasGuardadas(visiveis, chaveDosTetos, (pecas) => mesmaLista(pecas, pecas.flatMap((peca) => deFora(peca))))
    },
  }
}
