/** O CONTORNO DE UMA MANCHA (01/01/2027), em px do mapa: a linha em volta do que o pincel cobriu, e o corpo dela para a prévia na mão. Puro. */
import { aplicarTraco, type Grade } from '../../lib/agua/pincel'
import { marchingSquares } from '../../lib/floorContour'
import { mapaDoPiso } from '../../lib/pisos'
import type { Caixa } from '../../lib/texturas'
import type { MapData, RegionPoint } from '../../types/map'
import type { Casa } from '../gas'
import { casasLigadas, contornoDoBalde, pinceladasDaMancha, type Mancha } from './achar'
import { penhascoDaMancha, quadradosDaMancha } from './terreno'

/** O que enche a mancha: o caminho com a largura do pincel, a área do balde ou as casas do gás. */
export type CorpoDaMancha =
  | { readonly tipo: 'caminho'; readonly pontos: readonly RegionPoint[]; readonly raio: number }
  | { readonly tipo: 'area'; readonly pontos: readonly RegionPoint[] }
  | { readonly tipo: 'faixa'; readonly x: number; readonly y: number; readonly w: number; readonly h: number }

export interface DesenhoDaMancha {
  readonly linhas: readonly (readonly RegionPoint[])[]
  readonly corpo: readonly CorpoDaMancha[]
  readonly caixa: Caixa
}

/** Quantas contas o contorno faz: o clique responde na hora também na mancha do mapa inteiro, com a linha mais grossa. */
const CONTAS_DO_CONTORNO = 60_000
/** A conta mais fina, como parte do raio do pincel. */
const PARTE_DO_RAIO = 0.25
const MENOR_PASSO = 2

function caixaDe(pontos: readonly RegionPoint[], folga: number): Caixa {
  const caixa = { minX: Infinity, minY: Infinity, maxX: -Infinity, maxY: -Infinity }
  for (const { x, y } of pontos) {
    caixa.minX = Math.min(caixa.minX, x - folga)
    caixa.minY = Math.min(caixa.minY, y - folga)
    caixa.maxX = Math.max(caixa.maxX, x + folga)
    caixa.maxY = Math.max(caixa.maxY, y + folga)
  }
  return caixa
}

const juntas = (caixas: readonly Caixa[]): Caixa => ({
  minX: Math.min(...caixas.map((c) => c.minX)), minY: Math.min(...caixas.map((c) => c.minY)), maxX: Math.max(...caixas.map((c) => c.maxX)), maxY: Math.max(...caixas.map((c) => c.maxY)),
})

const fechada = (anel: readonly RegionPoint[]): RegionPoint[] => [...anel, ...anel.slice(0, 1)]

function voltasDosCaminhos(caminhos: readonly Extract<CorpoDaMancha, { tipo: 'caminho' }>[], caixa: Caixa): RegionPoint[][] {
  const [largura, altura] = [caixa.maxX - caixa.minX, caixa.maxY - caixa.minY]
  const fino = Math.max(MENOR_PASSO, Math.min(...caminhos.map((c) => c.raio)) * PARTE_DO_RAIO)
  const passo = Math.max(fino, Math.sqrt((largura * altura) / CONTAS_DO_CONTORNO))
  // Uma moldura de duas contas em volta: todo anel fecha.
  const g: Grade = { x0: caixa.minX - 2 * passo, y0: caixa.minY - 2 * passo, passo, cols: Math.ceil(largura / passo) + 5, rows: Math.ceil(altura / passo) + 5 }
  const valores = new Float32Array(g.cols * g.rows).fill(2 * passo)
  for (const { pontos, raio } of caminhos) aplicarTraco(valores, g, pontos, raio, true)
  return marchingSquares(valores, g.cols, g.rows, g.x0, g.y0, passo).map(fechada)
}

/** As faixas de casas seguidas e os lados que dão para fora, cada lado comprido num traço só. */
function dasCasas(casas: readonly Casa[], lado: number, origem: RegionPoint = { x: 0, y: 0 }): DesenhoDaMancha {
  const chave = (c: number, l: number): string => `${c},${l}`
  const ha = new Set(casas.map(([c, l]) => chave(c, l)))
  const linhas: RegionPoint[][] = []
  const corpo: CorpoDaMancha[] = []
  const ateOnde = (c: number, l: number, [dc, dl]: Casa, segue: (c: number, l: number) => boolean): number => {
    let n = 1
    while (segue(c + dc * n, l + dl * n)) n += 1
    return n
  }
  for (const [c, l] of casas) {
    if (!ha.has(chave(c - 1, l))) {
      const n = ateOnde(c, l, [1, 0], (x, y) => ha.has(chave(x, y)))
      corpo.push({ tipo: 'faixa', x: c * lado, y: l * lado, w: n * lado, h: lado })
    }
    for (const fora of [-1, 1]) {
      const naBeiraDeitada = (x: number, y: number): boolean => ha.has(chave(x, y)) && !ha.has(chave(x, y + fora))
      if (naBeiraDeitada(c, l) && !naBeiraDeitada(c - 1, l)) {
        const y = (l + (fora > 0 ? 1 : 0)) * lado
        linhas.push([{ x: c * lado, y }, { x: (c + ateOnde(c, l, [1, 0], naBeiraDeitada)) * lado, y }])
      }
      const naBeiraEmPe = (x: number, y: number): boolean => ha.has(chave(x, y)) && !ha.has(chave(x + fora, y))
      if (naBeiraEmPe(c, l) && !naBeiraEmPe(c, l - 1)) {
        const x = (c + (fora > 0 ? 1 : 0)) * lado
        linhas.push([{ x, y: l * lado }, { x, y: (l + ateOnde(c, l, [0, 1], naBeiraEmPe)) * lado }])
      }
    }
  }
  const caixa = casas.reduce((k, [c, l]) => ({ minX: Math.min(k.minX, c * lado), minY: Math.min(k.minY, l * lado), maxX: Math.max(k.maxX, (c + 1) * lado), maxY: Math.max(k.maxY, (l + 1) * lado) }), { minX: Infinity, minY: Infinity, maxX: -Infinity, maxY: -Infinity })
  const noLugar = ({ x, y }: RegionPoint): RegionPoint => ({ x: x + origem.x, y: y + origem.y })
  return {
    linhas: linhas.map((pontos) => pontos.map(noLugar)),
    corpo: corpo.map((parte) => (parte.tipo === 'faixa' ? { ...parte, ...noLugar(parte) } : parte)),
    caixa: { minX: caixa.minX + origem.x, minY: caixa.minY + origem.y, maxX: caixa.maxX + origem.x, maxY: caixa.maxY + origem.y },
  }
}

/** `null` = a mancha não está mais no mapa. */
export function desenhoDaMancha(map: MapData, piso: number, m: Mancha): DesenhoDaMancha | null {
  if (m.onde === 'gas') {
    const casas = map.gas === undefined ? null : casasLigadas(map.gas, m.gas, piso, m.semente)
    if (map.gas === undefined || casas === null) return null
    return dasCasas(casas, map.gas.casa)
  }
  if (m.onde === 'abismoPintado' || m.onde === 'areaAlta') {
    const dela = quadradosDaMancha(map, piso, m)
    return dela === null ? null : dasCasas(dela.casas, dela.lado, dela.origem)
  }
  if (m.onde === 'penhascos') {
    const risco = penhascoDaMancha(map, piso, m)
    if (risco === null) return null
    const caminho = { tipo: 'caminho' as const, pontos: risco.pontos, raio: risco.raio }
    const caixa = caixaDe(risco.pontos, risco.raio)
    return { corpo: [caminho], caixa, linhas: voltasDosCaminhos([caminho], caixa) }
  }
  const doPiso = mapaDoPiso(map, piso)
  const corpo = pinceladasDaMancha(map, piso, m).flatMap((t): Exclude<CorpoDaMancha, { tipo: 'faixa' }>[] => {
    if ('pontos' in t) return [{ tipo: 'caminho', pontos: t.pontos, raio: t.raio }]
    const pontos = contornoDoBalde(doPiso, t)
    return pontos === null ? [] : [{ tipo: 'area', pontos }]
  })
  if (corpo.length === 0) return null
  const caminhos = corpo.filter((c) => c.tipo === 'caminho')
  const areas = corpo.filter((c) => c.tipo === 'area')
  const caixas = [...caminhos.map((c) => caixaDe(c.pontos, c.raio)), ...areas.map((a) => caixaDe(a.pontos, 0))]
  const voltas = caminhos.length === 0 ? [] : voltasDosCaminhos(caminhos, juntas(caixas.slice(0, caminhos.length)))
  return { corpo, caixa: juntas(caixas), linhas: [...voltas, ...areas.map((a) => fechada(a.pontos))] }
}
