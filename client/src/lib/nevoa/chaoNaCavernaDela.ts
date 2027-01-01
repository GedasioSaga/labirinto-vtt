/**
 * O CHÃO DO MESTRE NO PISO DA CAVERNA, PARA A JOGADORA (P78). Posto em cima de uma caverna, ele tem um pedaço a mais, com a forma dela
 * (`regras/construtor/chaoNaMao.ts`), e essa forma contaria a caverna inteira. No recorte o pedaço se refaz só com o piso que ela conhece, e sem
 * caverna conhecida ele não vai. O chão de baixo, que tem a forma do traço, vai sempre do mesmo jeito. Puro.
 */
import { caixaDosPontos, varrerContorno, type Ponto } from '../../regras/cidade/contas'
import { alargar, malhaEmBranco } from '../../regras/construtor/indice'
import { centro, CHEIA, comUmPalmo, contornosDe, formaDe } from '../../regras/construtor/pedacosDaMalha'
import type { FloorPiece, MapData } from '../../types/map'
import { cavadoDela, CHAO_DA_MAO } from '../pinturaDeCima'

interface Refeito {
  readonly visto: MapData['cavernaVista']
  readonly grade: number
  readonly pedacos: readonly FloorPiece[]
}
const refeitos = new WeakMap<FloorPiece, Refeito>()
const ehNaCaverna = (peca: FloorPiece): boolean => peca.naCaverna === true && peca.id.startsWith(CHAO_DA_MAO)

export function comOChaoNaCavernaDela(recorte: MapData): MapData {
  const { floor, cavernaVista: visto, caraDaCaverna } = recorte
  if (!floor.some(ehNaCaverna)) return recorte
  const cavado = cavadoDela(recorte)
  const grade = caraDaCaverna?.grade ?? recorte.grid
  const refazer = (peca: FloorPiece): readonly FloorPiece[] => {
    if (cavado === null || peca.shape.kind !== 'poly') return []
    const antes = refeitos.get(peca)
    if (antes !== undefined && antes.visto === visto && antes.grade === grade) return antes.pedacos
    const contorno = peca.shape.points.map(({ x, y }): Ponto => [x / grade, y / grade])
    const inteira = malhaEmBranco(alargar(caixaDosPontos(contorno), 1))
    varrerContorno(inteira, contorno, (q) => { inteira.m[q] = CHEIA })
    const conhecido = inteira.m.map((v, q) => {
      const [x, y] = centro(inteira, q)
      return v === CHEIA && cavado.tem({ x: x * grade, y: y * grade }) ? CHEIA : 0
    })
    const pedacos = contornosDe(comUmPalmo(inteira, conhecido)).map((volta, k): FloorPiece => ({ ...peca, id: k === 0 ? peca.id : `${peca.id}-${k}`, shape: formaDe(volta, grade) }))
    refeitos.set(peca, { visto, grade, pedacos })
    return pedacos
  }
  return { ...recorte, floor: floor.flatMap((peca) => (ehNaCaverna(peca) ? refazer(peca) : [peca])) }
}
