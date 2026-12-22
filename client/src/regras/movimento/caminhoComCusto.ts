/**
 * O MENOR CAMINHO EM BLOCOS COM CUSTO (22/12/2026, item 22), para a batalha: a volta mais barata, e as casas que o
 * Movimento paga. Pura. Só é chamada quando o terreno pesa; sem custo vale o caminho de sempre (`lib/batalha/blocos.ts`),
 * que com todas as casas custando 1 dá o mesmo resultado que este.
 */
import { blocosEntre, chegaAoCentro, conferirPasso, type Casa, type MapaDosBlocos, type MovimentoEmBlocos } from '../../lib/batalha/blocos'

/** Quanto custa entrar em `para` vindo de `de`: 1 ou mais, de meia em meia casa. */
export type CustoDaCasa = (de: Casa, para: Casa) => number

/** Os 8 vizinhos, retos primeiro: empatou, o caminho anda reto, como em `blocos.ts`. */
const VIZINHOS: ReadonlyArray<readonly [number, number]> = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]
/** O custo anda de meia em meia casa: em meias ele é inteiro, e a fila é uma lista por custo. */
const MEIAS = 2

interface CasaAlcancada {
  readonly casa: Casa
  readonly blocos: number
  /** Em meias casas. */
  readonly custo: number
  readonly veio: CasaAlcancada | null
}

/**
 * As casas em ordem de custo, da saída para fora, dentro da janela de `limite` casas em volta dela. Com o mesmo custo vem
 * antes a de menos blocos. Quem chama para quando achou.
 */
function* emOrdemDeCusto(mapa: MapaDosBlocos, de: Casa, limite: number, custo: CustoDaCasa): Generator<CasaAlcancada> {
  const col0 = Math.max(0, de.col - limite)
  const col1 = Math.min(mapa.colunas - 1, de.col + limite)
  const row0 = Math.max(0, de.row - limite)
  const row1 = Math.min(mapa.linhas - 1, de.row + limite)
  const largura = col1 - col0 + 1
  const melhores = new Map<number, CasaAlcancada>()
  const prontas = new Set<number>()
  const chave = (casa: Casa): number => casa.col - col0 + (casa.row - row0) * largura
  const filas: CasaAlcancada[][] = [[{ casa: de, blocos: 0, custo: 0, veio: null }]]
  for (let total = 0; total < filas.length; total += 1) {
    const fila = (filas[total] ?? []).sort((a, b) => a.blocos - b.blocos)
    for (const atual of fila) {
      const daqui = chave(atual.casa)
      if (prontas.has(daqui)) continue
      prontas.add(daqui)
      yield atual
      for (const [dc, dr] of VIZINHOS) {
        const casa = { col: atual.casa.col + dc, row: atual.casa.row + dr }
        if (casa.col < col0 || casa.col > col1 || casa.row < row0 || casa.row > row1) continue
        const ali = chave(casa)
        if (prontas.has(ali) || conferirPasso(mapa, atual.casa, casa) !== 'livre') continue
        const novo: CasaAlcancada = { casa, blocos: atual.blocos + 1, custo: total + Math.max(1, Math.round(custo(atual.casa, casa) * MEIAS)), veio: atual }
        const antes = melhores.get(ali)
        if (antes !== undefined && (antes.custo < novo.custo || (antes.custo === novo.custo && antes.blocos <= novo.blocos))) continue
        melhores.set(ali, novo)
        for (let i = filas.length; i <= novo.custo; i += 1) filas.push([])
        filas[novo.custo]?.push(novo)
      }
    }
  }
}

function casaValida(mapa: MapaDosBlocos, casa: Casa): boolean {
  return Number.isInteger(casa.col) && Number.isInteger(casa.row) && casa.col >= 0 && casa.row >= 0 && casa.col < mapa.colunas && casa.row < mapa.linhas
}

/** `limite`: até quantas casas da saída a busca olha (o mesmo teto de `menorCaminhoEmBlocos`), nunca um teto de custo. */
export function menorCaminhoComCusto(mapa: MapaDosBlocos, de: Casa, para: Casa, limite: number, custo: CustoDaCasa): (MovimentoEmBlocos & { custo: number }) | null {
  if (Number.isNaN(limite) || !casaValida(mapa, de) || !casaValida(mapa, para)) return null
  const teto = Math.max(0, Math.floor(limite))
  if (blocosEntre(de, para) > teto) return null
  if (blocosEntre(de, para) === 0) return chegaAoCentro(mapa, de) ? { blocos: 0, custo: 0, caminho: [de] } : null
  for (const achada of emOrdemDeCusto(mapa, de, teto, custo)) {
    if (achada.casa.col !== para.col || achada.casa.row !== para.row) continue
    const caminho: Casa[] = []
    for (let passo: CasaAlcancada | null = achada; passo !== null; passo = passo.veio) caminho.push(passo.casa)
    return { blocos: achada.blocos, custo: achada.custo / MEIAS, caminho: caminho.reverse() }
  }
  return null
}

/** As casas que `limite` de Movimento paga, com a de saída. */
export function casasAoAlcanceComCusto(mapa: MapaDosBlocos, de: Casa, limite: number, custo: CustoDaCasa): { casa: Casa; blocos: number; custo: number }[] {
  if (Number.isNaN(limite) || !casaValida(mapa, de)) return []
  const teto = Math.max(0, Math.floor(limite))
  const casas: { casa: Casa; blocos: number; custo: number }[] = []
  for (const achada of emOrdemDeCusto(mapa, de, teto, custo)) {
    if (achada.custo > teto * MEIAS) break
    casas.push({ casa: achada.casa, blocos: achada.blocos, custo: achada.custo / MEIAS })
  }
  return casas
}
