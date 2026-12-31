/**
 * O CUSTO DO TERRENO (22/12/2026, item 22): quantas casas custa cada casa andada (água, barranco, móvel baixo, área
 * difícil). Pura, com "Terreno custa mais" ligado na cena (`movement.terreno`). Quem conta é a casa em que a ficha ENTRA.
 * Dois pesos no mesmo lugar não somam: vale o maior. Para a jogadora a conta é sobre a TELA dela, e ponto desconhecido
 * custa 1: a prévia e o mestre dão o mesmo número, e a água na névoa não se denuncia.
 */
import { corteDoRio } from '../../lib/agua/comporta'
import { NIVEL_QUE_COBRE, nivelDaEnchente, nivelNoInstante, subidaDoRecorte } from '../../lib/agua/enchente'
import { aguaPorCasa, type AguaPorCasa } from '../../lib/agua/porCasa'
import { ehCaminhoSobreAAgua, naPonteDoPiso } from '../../lib/agua/regra'
import { ehSeca } from '../cidade/mar/obraDaRua'
import { obraNoPonto, type ObraNoPonto } from '../cidade/mar/pisoDasObras'
import { geosDoBarranco, segmentosQueSeguram, type SegmentoDeBarranco } from '../../lib/barranco'
import { segmentsIntersect } from '../../lib/collision'
import type { Point } from '../../lib/curveMath'
import { pointInRing } from '../../lib/floorContour'
import { isPointKnown, type KnownArea } from '../../lib/knownPath'
import { obstaculosDeObjeto, pontoNoObstaculo, type ObstaculoDeObjeto } from '../../lib/obstaculosDeObjeto'
import { pisoDe } from '../../lib/pisos'
import type { Agua, MapData, Prop, Region, RegionPoint, Token, Wall } from '../../types/map'
import type { CustoDoTerreno, JeitoDeAndar } from '../../types/mapa/movimento'
import { comPassoDaAtmosfera } from '../atmosfera/passo'
import { noAltoDaMuralha } from '../muralha/noAlto'
import { sobrePonteDoRelevo } from '../relevo/altura'
import { relevoDoAndar } from '../relevo/dePe'
import { jeitoDe, type FichaQueAnda } from './jeito'
import { areaComCustoDoArquivo, CUSTO_PADRAO, lerCustoDoTerreno } from './leitura'
import { caixaDosPontos, repartirPelasCasas, type CaixaNoMapa, type PorCasa } from './porCasa'

export interface TerrenoDaCena {
  /** Casas de custo para o passo de 1 casa de `de` a `ate`. Ponto não conhecido = 1. */
  fator(de: Point, ate: Point): number
  /** Nada pesa nesta cena para esta ficha: quem chama segue o caminho de sempre. */
  readonly neutro: boolean
}

export const TERRENO_NEUTRO: TerrenoDaCena = { fator: () => 1, neutro: true }

/** Uma água que molha quem entra: a forma dela por casa, até onde o rio está seco, e se cobre a ponte. */
interface AguaQuePesa {
  readonly agua: Agua
  readonly porCasa: AguaPorCasa
  readonly secoDesde: number
}

interface AreaDificil {
  readonly custo: number
  readonly pontos: RegionPoint[]
}

/** Uma linha que se paga ao cruzar: a do barranco ou o pé da pedra do relevo. */
type BeiraQuePesa = Pick<SegmentoDeBarranco, 'ax' | 'ay' | 'bx' | 'by'>

/** O que pesa num piso do mapa, sem olhar a ficha. */
interface PesosDoPiso {
  readonly aguas: readonly AguaQuePesa[]
  readonly pontes: readonly Prop[]
  /** A ponte, o píer e o cais da cidade do mar: são rua, não objeto. */
  readonly obraEm: ObraNoPonto | null
  readonly areas: PorCasa<AreaDificil>
  readonly barrancos: PorCasa<BeiraQuePesa>
  readonly moveis: PorCasa<ObstaculoDeObjeto>
}

/**
 * Cada parte é guardada pela lista de onde saiu, não pelo mapa: arrastar a ficha troca o mapa a cada passo do ponteiro,
 * e as áreas, os móveis e a água continuam os mesmos.
 */
function porLista<L extends object, V>(): (lista: L, caso: string, fazer: () => V) => V {
  const guardados = new WeakMap<L, Map<string, V>>()
  return (lista, caso, fazer) => {
    let porCaso = guardados.get(lista)
    if (porCaso === undefined) {
      porCaso = new Map()
      guardados.set(lista, porCaso)
    }
    let valor = porCaso.get(caso)
    if (valor === undefined) {
      valor = fazer()
      porCaso.set(caso, valor)
    }
    return valor
  }
}

const areasGuardadas = porLista<readonly Region[], PorCasa<AreaDificil>>()
const barrancosGuardados = porLista<readonly BeiraQuePesa[], PorCasa<BeiraQuePesa>>()
const beirasGuardadas = porLista<readonly Wall[], readonly BeiraQuePesa[]>()
const moveisGuardados = porLista<readonly ObstaculoDeObjeto[], PorCasa<ObstaculoDeObjeto>>()
const pontesGuardadas = porLista<readonly Prop[], readonly Prop[]>()
/** A água também depende da comporta, que é um objeto do mapa. */
let aguasGuardadas: { aguas: readonly Agua[]; props: readonly Prop[]; caso: string; pesam: readonly AguaQuePesa[] }[] = []
/** O mestre e os jogadores de uma mesa cheia: cada um pergunta com a lista dele. */
const AGUAS_GUARDADAS_MAX = 8

/** Mapa montado fora da leitura do arquivo pode vir sem a lista; uma só, para o guardado valer. */
const SEM_ITENS: readonly never[] = []

/** A sala que inunda só molha quem passa depois que a água cobre o chão dela (muda com o relógio: não entra no guardado). */
function jaCobre(agua: Agua, agora: number): boolean {
  if (agua.enchente !== undefined) return nivelDaEnchente(agua.enchente, agora) >= NIVEL_QUE_COBRE
  const noRecorte = agua.recorte?.enchente
  return noRecorte === undefined || nivelNoInstante(subidaDoRecorte(noRecorte, noRecorte.em ?? agora), agora) >= NIVEL_QUE_COBRE
}

/** Onde o rio está seco pela comporta: a distância ao longo dele (`Infinity` = cheio; `-Infinity` = seco inteiro, o anel). */
function secoDesdeDe(agua: Agua, map: Pick<MapData, 'props' | 'grid'>): number {
  const corte = agua.recorte === undefined ? corteDoRio(agua, map.props, map.grid)?.s : agua.recorte.seco?.desde
  if (corte === undefined) return Infinity
  return agua.anel === true ? -Infinity : corte
}

function areasDificeis(regioes: readonly Region[], piso: number): { item: AreaDificil; caixa: CaixaNoMapa }[] {
  return regioes.flatMap((r) => {
    const { custoDeAndar } = areaComCustoDoArquivo(r)
    return custoDeAndar === undefined || pisoDe(r) !== piso || r.points.length < 3 ? [] : [{ item: { custo: custoDeAndar, pontos: r.points }, caixa: caixaDosPontos(r.points) }]
  })
}

function aguasQuePesam(aguas: readonly Agua[], props: readonly Prop[], map: MapData, piso: number): readonly AguaQuePesa[] {
  const caso = `${piso}:${map.grid}`
  const guardada = aguasGuardadas.find((g) => g.aguas === aguas && g.props === props && g.caso === caso)
  if (guardada !== undefined) return guardada.pesam
  const pesam = aguas.filter((a) => pisoDe(a) === piso).map((agua) => ({ agua, porCasa: aguaPorCasa(agua, map.grid), secoDesde: secoDesdeDe(agua, map) }))
  aguasGuardadas = [{ aguas, props, caso, pesam }, ...aguasGuardadas].slice(0, AGUAS_GUARDADAS_MAX)
  return pesam
}

function pesosDoPiso(map: MapData, piso: number): PesosDoPiso {
  const { grid } = map
  const caso = `${piso}:${grid}:${map.width}x${map.height}`
  const doMapa: CaixaNoMapa = { minX: 0, minY: 0, maxX: map.width * grid, maxY: map.height * grid }
  const props = map.props ?? SEM_ITENS
  const regioes = map.regions ?? SEM_ITENS
  const doBarranco: readonly BeiraQuePesa[] = map.barranco === undefined ? SEM_ITENS : segmentosQueSeguram(geosDoBarranco(map.barranco, piso, grid))
  // O pé da pedra do relevo pesa como a beira do barranco: uma vez, ao subir ou descer.
  const pedra = relevoDoAndar(map, piso)?.linhas.pes ?? SEM_ITENS
  const segmentos = pedra.length === 0 ? doBarranco : beirasGuardadas(pedra, String(doBarranco.length), () => [...doBarranco, ...pedra.map((w) => ({ ax: w.x1, ay: w.y1, bx: w.x2, by: w.y2 }))])
  const obstaculos = obstaculosDeObjeto(props, grid, piso)
  return {
    aguas: aguasQuePesam(map.aguas ?? SEM_ITENS, props, map, piso),
    pontes: pontesGuardadas(props, caso, () => props.filter((p) => ehCaminhoSobreAAgua(p) && pisoDe(p) === piso)),
    obraEm: obraNoPonto(map.floor, piso, grid),
    areas: areasGuardadas(regioes, caso, () => repartirPelasCasas(areasDificeis(regioes, piso), grid, doMapa)),
    barrancos: barrancosGuardados(segmentos, caso, () => repartirPelasCasas(segmentos.map((s) => ({ item: s, caixa: caixaDosPontos([{ x: s.ax, y: s.ay }, { x: s.bx, y: s.by }]) })), grid, doMapa)),
    moveis: moveisGuardados(obstaculos, caso, () => repartirPelasCasas(obstaculos.map((o) => ({ item: o, caixa: caixaDosPontos(o.contorno) })), grid, doMapa)),
  }
}

/** O passo que já começa em cima da beira não a cruza de novo: o anterior, que parou nela, já pagou. */
function cruzaABeira(de: Point, ate: Point, s: BeiraQuePesa): boolean {
  const a = { x: s.ax, y: s.ay }
  const b = { x: s.bx, y: s.by }
  return segmentsIntersect(de, ate, a, b) && !segmentsIntersect(de, de, a, b)
}

/** Alguma coisa pesa neste piso para quem anda deste jeito? Quem nada paga em terra firme, então sempre pesa. */
function algoPesa(pesos: PesosDoPiso, jeito: JeitoDeAndar): boolean {
  if (jeito === 'nadar' || pesos.aguas.length > 0 || !pesos.areas.vazio) return true
  return jeito === 'escalar' && !(pesos.barrancos.vazio && pesos.moveis.vazio)
}

export function terrenoDaCena(map: MapData, ficha: FichaQueAnda & Pick<Token, 'aBordo'>, conhecido?: KnownArea): TerrenoDaCena {
  const ligado = lerCustoDoTerreno(map.movement?.terreno)
  const jeito = jeitoDe(ficha)
  // Quem voa não pisa em nada, e quem vai a bordo não anda: quem anda é o veículo.
  if (jeito === 'voar' || ficha.aBordo !== undefined || !(map.grid > 0)) return TERRENO_NEUTRO
  return comPassoDaAtmosfera(terrenoDoPiso(map, ficha, jeito, ligado, conhecido), map, pisoDe(ficha), jeito)
}

function terrenoDoPiso(map: MapData, ficha: FichaQueAnda, jeito: JeitoDeAndar, ligado: CustoDoTerreno | undefined, conhecido: KnownArea | undefined): TerrenoDaCena {
  if (ligado === undefined) return TERRENO_NEUTRO
  const custo: Required<CustoDoTerreno> = { ...CUSTO_PADRAO, ...ligado }
  const piso = pisoDe(ficha)
  const pesos = pesosDoPiso(map, piso)
  if (!algoPesa(pesos, jeito)) return TERRENO_NEUTRO
  const agora = Date.now()
  const aguas = pesos.aguas.filter(({ agua }) => jaCobre(agua, agora))
  const naPonteDoRelevo = aguas.length === 0 ? null : sobrePonteDoRelevo(map, ficha)
  const noAlto = aguas.length === 0 ? null : noAltoDaMuralha(map, piso)

  /** A água que molha o ponto; quem está na ponte está seco, menos na cheia, que cobre a ponte. No alto da muralha, sempre. */
  const aguaEm = (p: Point): Agua | null => {
    if (naPonteDoRelevo?.(p) === true) return null
    const col = Math.floor(p.x / map.grid)
    const lin = Math.floor(p.y / map.grid)
    for (const { agua, porCasa, secoDesde } of aguas) {
      if (!porCasa.naCasa(col, lin)) continue
      const s = porCasa.medida(p.x, p.y)
      if (s === null || s >= secoDesde) continue
      const obra = pesos.obraEm?.(p) ?? null
      if (obra !== null && (agua.nivel !== 'alta' || ehSeca(obra))) continue
      if (noAlto?.(p) === true) return null
      if (agua.nivel === 'alta' || !naPonteDoPiso(pesos.pontes, piso, p)) return agua
    }
    return null
  }
  /** O passo cruza a beira do barranco, ou termina em cima de um móvel. */
  const sobe = (de: Point, ate: Point): boolean =>
    pesos.barrancos.em(caixaDosPontos([de, ate])).some((s) => cruzaABeira(de, ate, s)) ||
    pesos.moveis.em(caixaDosPontos([ate])).some((o) => pontoNoObstaculo(o, ate))
  const pesoDoJeito = (de: Point, ate: Point): number => {
    const agua = aguaEm(ate)
    // A lava pesa até para quem nada: ninguém nada nela.
    if (jeito === 'nadar') return agua === null ? custo.foraDaAgua : agua.liquido === 'lava' ? custo.agua : 1
    if (agua !== null) return custo.agua
    return jeito === 'escalar' && sobe(de, ate) ? custo.escalar : 1
  }
  return {
    neutro: false,
    fator: (de, ate) => {
      if (conhecido !== undefined && !isPointKnown(conhecido, ate)) return 1
      let peso = pesoDoJeito(de, ate)
      for (const area of pesos.areas.em(caixaDosPontos([ate]))) if (area.custo > peso && pointInRing(ate, area.pontos)) peso = area.custo
      return peso
    },
  }
}
