import type { MapData, Wall } from '../../../types/map'
import type { BlocoDoQuintal } from '../../../types/mapa/cidade'
import { lerBlocoDoQuintal, type NomeDaPecaDoQuintal } from '../../cidade/blocoDoQuintal'
import type { Ponto } from '../../cidade/contas'
import { cantosDoLugar, voltaDoCirculo } from '../../cidade/modelos'

/*
 * O QUE A GENTE CONTORNA NA CIDADE DE TELHADOS (30/12/2026): o chafariz, as barracas, a carroça, o poço e a estátua que a cidade pinta no
 * chão não são objetos do mapa (`map.cidade.quintal`), e a multidão os atravessava. Aqui viram contornos, só para os passos dela: a ficha do
 * jogador segue passando por eles. Só no térreo, onde a cidade mora. Pura.
 */

export interface PecaQueSegura {
  readonly contorno: readonly Ponto[]
  readonly paredes: readonly Wall[]
}

/** A pegada em casas da grade da cidade, a do desenho (`texturas/cidade/pecasDoQuintal.ts`); `redonda` = pelo diâmetro. */
const PEGADAS: Partial<Record<NomeDaPecaDoQuintal, { readonly medida: readonly [number, number]; readonly redonda?: true }>> = {
  chafariz: { medida: [4, 4], redonda: true },
  poco: { medida: [2, 2], redonda: true },
  estatua: { medida: [2, 2] },
  barraca0: { medida: [2, 2] },
  barraca1: { medida: [2, 2] },
  banca: { medida: [2, 1] },
  carroca: { medida: [2, 3] },
}
/** O desenho não enche a caixa dele: a folga da gente até a parede já conta o resto. */
const PARTE_CHEIA = 0.9
const LADOS_DO_REDONDO = 8

const PREFIXO = 'quintal:'
/** O traço é da volta de uma peça destas, e não de uma parede ou casa. */
export const ehParedeDePecaDaCidade = (id: string): boolean => id.startsWith(PREFIXO)

const NENHUMA: readonly PecaQueSegura[] = []
const guardadas = new WeakMap<readonly BlocoDoQuintal[], { readonly grade: number; readonly pecas: readonly PecaQueSegura[] }>()

function pecasDoQuintal(quintal: readonly BlocoDoQuintal[], grade: number): readonly PecaQueSegura[] {
  const pecas: PecaQueSegura[] = []
  for (const peca of quintal.flatMap(lerBlocoDoQuintal)) {
    const pegada = peca.tipo === 'objeto' ? PEGADAS[peca.peca] : undefined
    if (peca.tipo !== 'objeto' || pegada === undefined) continue
    const [largura, altura] = [pegada.medida[0] * peca.tam * PARTE_CHEIA, pegada.medida[1] * peca.tam * PARTE_CHEIA]
    const forma = pegada.redonda === true ? voltaDoCirculo(peca.x, peca.y, largura / 2, LADOS_DO_REDONDO) : cantosDoLugar({ x: peca.x, y: peca.y, giro: peca.giro, modelo: 0, medida: [largura, altura] })
    const contorno = forma.map(([x, y]): Ponto => [x * grade, y * grade])
    const numero = pecas.length
    pecas.push({
      contorno,
      paredes: contorno.map(([x1, y1], lado): Wall => {
        const [x2, y2] = contorno[(lado + 1) % contorno.length] ?? [x1, y1]
        return { id: `${PREFIXO}${numero}:${lado}`, x1, y1, x2, y2, blocksLight: false, blocksMove: true, door: null }
      }),
    })
  }
  return pecas.length === 0 ? NENHUMA : pecas
}

/** Meia largura da copa de tamanho 1, em casas. */
const MEIA_COPA_CASAS = 1.2

/** As copas que a cidade pinta: a gente passa por baixo, mas a fogueira, o palco e a banca ficariam em cima das folhas. */
export function copasDaCidade({ cidade }: Pick<MapData, 'cidade'>, piso: number): readonly { readonly x1: number; readonly y1: number; readonly x2: number; readonly y2: number }[] {
  if (piso !== 0 || cidade === undefined) return []
  return cidade.quintal.flatMap(lerBlocoDoQuintal).flatMap((peca) => {
    if (peca.tipo !== 'objeto' || !peca.peca.startsWith('copa')) return []
    const meia = MEIA_COPA_CASAS * peca.tam
    return [{ x1: (peca.x - meia) * cidade.grade, y1: (peca.y - meia) * cidade.grade, x2: (peca.x + meia) * cidade.grade, y2: (peca.y + meia) * cidade.grade }]
  })
}

/** As peças da cidade que a gente contorna neste piso. O mesmo quintal devolve a MESMA lista. */
export function pecasDaCidade(map: Pick<MapData, 'cidade'>, piso: number): readonly PecaQueSegura[] {
  const { cidade } = map
  if (piso !== 0 || cidade === undefined || cidade.quintal.length === 0) return NENHUMA
  const antes = guardadas.get(cidade.quintal)
  if (antes?.grade === cidade.grade) return antes.pecas
  const pecas = pecasDoQuintal(cidade.quintal, cidade.grade)
  guardadas.set(cidade.quintal, { grade: cidade.grade, pecas })
  return pecas
}
