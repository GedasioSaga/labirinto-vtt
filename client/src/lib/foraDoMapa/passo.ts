import type { Bounds } from '../../pixi/world'
import type { TamanhoDoMapa } from './fora'

export interface PassoParaDentro {
  readonly dx: number
  readonly dy: number
  /** Não cabe no mapa: encosta no canto e uma parte segue fora. */
  readonly maior: boolean
}

const EPS = 1e-6

/** `-0` viraria um passo que não é igual a zero para quem compara com `Object.is`. */
const semMenosZero = (n: number): number => (n === 0 ? 0 : n)

/** Quanto andar num eixo, em casas inteiras: a peça alinhada na grade continua alinhada. */
function passoNoEixo(min: number, max: number, lado: number, grid: number): number {
  const casasAte = (falta: number): number => Math.ceil(falta / grid - EPS) * grid
  if (max - min > lado + EPS) return semMenosZero(casasAte(-min))
  const andar = min < -EPS ? casasAte(-min) : max > lado + EPS ? -casasAte(max - lado) : 0
  // Peça fora da grade e quase do tamanho do mapa: a casa inteira a faria passar da outra borda. Encosta na beira.
  if (min + andar < -EPS) return -min
  if (max + andar > lado + EPS) return lado - max
  return semMenosZero(andar)
}

/** O menor passo que põe a caixa inteira dentro do mapa. */
export function passoParaDentro(caixa: Bounds, mapa: TamanhoDoMapa & { readonly grid: number }): PassoParaDentro {
  const { grid } = mapa
  const [ladoX, ladoY] = [mapa.width * grid, mapa.height * grid]
  return {
    dx: passoNoEixo(caixa.minX, caixa.maxX, ladoX, grid),
    dy: passoNoEixo(caixa.minY, caixa.maxY, ladoY, grid),
    maior: caixa.maxX - caixa.minX > ladoX + EPS || caixa.maxY - caixa.minY > ladoY + EPS,
  }
}
