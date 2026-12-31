/**
 * ONDE A AREIA NÃO PASSA (31/12/2026): o mar do térreo, ou o canal da capital, em faixas deitadas, para quem pinta o deserto e a areia de ferro. Sem isto a areia que o
 * vento põe na cidade cobria a água em volta do cais e do quebra-mar. No mapa do mestre sai dos anéis do mar; na tela da jogadora, das
 * células que ela já recebeu: nada do mar que ela não viu. Pura.
 */
import { areaComSinal } from '../../../lib/agua/aneis'
import type { Agua, MapData } from '../../../types/map'
import { entre, novaMalha, varrerContorno, type Caixa } from '../contas'
import { pares } from '../mar/aneisDoMar'
import { medidaDoMar } from '../mar/ilhas/noMapa'
import { marComTerra } from '../obstaculos'

export interface Molhado {
  /** O lado de cada quadradinho, em casas da cidade. */
  readonly passo: number
  /** Três números por faixa: a linha, a primeira coluna e a última (`lib/agua/celulasDoRecorte.ts`). */
  readonly faixas: readonly number[]
}

/** A malha das contas da cidade tem dois pontos por casa. */
const PASSO_DO_MESTRE = 0.5

const prontos = new WeakMap<Agua, { readonly grade: number; readonly molhado: Molhado }>()

function doMestre(agua: Agua, map: Pick<MapData, 'width' | 'height' | 'grid'>, grade: number): Molhado {
  const { contorno, ilhas, largura, altura } = medidaDoMar(agua, map, grade)
  const malha = novaMalha([0, 0, largura, altura])
  malha.m.fill(0)
  varrerContorno(malha, pares(contorno), (q) => { malha.m[q] = 1 })
  // O anel de fora primeiro, e a lagoa dentro dele depois, como na conta do mar: o último vence.
  const daTerra = ilhas.map((xy) => ({ xy, area: areaComSinal(xy) })).sort((a, b) => Math.abs(b.area) - Math.abs(a.area))
  for (const { xy, area } of daTerra) varrerContorno(malha, pares(xy), (q) => { malha.m[q] = area >= 0 ? 0 : 1 })
  const faixas: number[] = []
  for (let j = 0; j < malha.A; j += 1) {
    let comeca = -1
    for (let i = 0; i <= malha.L; i += 1) {
      const agora = i < malha.L && malha.m[j * malha.L + i] === 1
      if (agora && comeca < 0) comeca = i
      if (agora || comeca < 0) continue
      faixas.push(j, comeca, i - 1)
      comeca = -1
    }
  }
  return { passo: PASSO_DO_MESTRE, faixas }
}

/** O MESMO objeto enquanto a água é a mesma. `undefined` = não há mar com terra neste mapa. */
export function molhadoDoMapa(map: Pick<MapData, 'width' | 'height' | 'grid' | 'aguas' | 'cidade'>, grade: number): Molhado | undefined {
  const dela = map.cidade === undefined ? (map.aguas ?? []).find((a) => a.recorte?.semPraia === true && a.recorte.faixas !== undefined) : undefined
  const agua = dela ?? marComTerra(map)
  if (agua === undefined) return undefined
  const antes = prontos.get(agua)
  if (antes !== undefined && antes.grade === grade) return antes.molhado
  const { celula, faixas } = agua.recorte ?? {}
  const molhado: Molhado = celula === undefined || faixas === undefined ? doMestre(agua, map, grade) : { passo: celula / grade, faixas }
  prontos.set(agua, { grade, molhado })
  return molhado
}

/** Onde o mar de um não é o do outro, em casas: na linha, entre dois pontos que só um dos dois tem, a água mudou. */
export function mudouOMolhado(antes: Molhado | undefined, depois: Molhado | undefined): Caixa[] {
  if (antes === depois) return []
  const passo = (depois ?? antes)?.passo ?? 1
  const beiras = new Map<number, number[]>()
  for (const m of [antes, depois]) for (let i = 0; m !== undefined && i + 2 < m.faixas.length; i += 3) {
    const k = m.passo / passo
    const linha = m.faixas[i] * k
    const daLinha = beiras.get(linha) ?? []
    daLinha.push(m.faixas[i + 1] * k, (m.faixas[i + 2] + 1) * k)
    beiras.set(linha, daLinha)
  }
  return [...beiras].flatMap(([linha, soltas]) => {
    const emOrdem = [...soltas].sort((a, b) => a - b)
    const caixas: Caixa[] = []
    // Duas beiras iguais se anulam: ali os dois têm água.
    for (let i = 0; i + 1 < emOrdem.length; i += 2) if (emOrdem[i] < emOrdem[i + 1]) caixas.push([emOrdem[i] * passo, linha * passo, emOrdem[i + 1] * passo, (linha + 1) * passo])
    return caixas
  })
}

/** Quanto há de mar em cada ponto, de 0 a 1, macio na beira. */
export function lerMolhado({ passo, faixas }: Molhado, [largura, altura]: readonly [number, number]): (x: number, y: number) => number {
  const [L, A] = [Math.ceil(largura / passo) + 1, Math.ceil(altura / passo) + 1]
  const m = new Uint8Array(L * A)
  for (let i = 0; i + 2 < faixas.length; i += 3) {
    const [linha, de, ate] = [faixas[i], Math.max(0, faixas[i + 1]), Math.min(L - 1, faixas[i + 2])]
    if (linha >= 0 && linha < A && de <= ate) m.fill(1, linha * L + de, linha * L + ate + 1)
  }
  return (x, y) => {
    const [u, v] = [entre(x / passo - 0.5, 0, L - 1.001), entre(y / passo - 0.5, 0, A - 1.001)]
    const [i, j] = [Math.floor(u), Math.floor(v)]
    const [q, f, g] = [j * L + i, u - i, v - j]
    return (m[q] * (1 - f) + m[q + 1] * f) * (1 - g) + (m[q + L] * (1 - f) + m[q + L + 1] * f) * g
  }
}
