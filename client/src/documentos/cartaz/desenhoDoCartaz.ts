import { sorteio } from '../resolver'
import type { ManchasDoPapel } from '../tipos'

/**
 * AS MANCHAS DO CARTAZ (voltas 2 e 3 do conselho, 14/12/2026). O anel de café
 * do `Papel` é nítido e cai em qualquer lugar: no cartaz ele cortava a moldura e
 * lia como o círculo de seleção do mapa. Aqui a mancha é um borrão fraco e
 * irregular (pedaços de elipse sobrepostos, sem contorno), sempre no miolo do
 * cartaz, longe da moldura e da borda. Ela nasce logo abaixo do retrato, em
 * volta do "VIVO OU MORTO": no papel claro ela aparece, e por cima da letra o
 * multiply fraco não tira a leitura. Mesma semente, mesmas manchas.
 */

/** Um pedaço de borrão, em % do cartaz (x e rx da largura, y e ry da altura). */
export interface BorraoDoCartaz {
  x: number
  y: number
  rx: number
  ry: number
  alfa: number
}

const BORROES_POR_NIVEL: Readonly<Record<ManchasDoPapel, number>> = { 0: 0, 1: 1, 2: 2, 3: 3 }
/** Pedaços por borrão: a sobreposição deles faz a borda irregular. */
const PEDACOS_DO_BORRAO = 5
/** O centro do borrão fica no miolo (34% a 66% na largura, 67% a 71% na altura: logo abaixo do retrato), e o pedaço sai dele no máximo 3%. */
const CENTRO_X = { de: 34, faixa: 32 }
const CENTRO_Y = { de: 67, faixa: 4 }
const DESVIO_DO_PEDACO = 6
/** Os raios: o maior pedaço ainda fica a 18% da borda (a moldura está a ~8%). */
const RAIO_X = { de: 9, faixa: 4 }
const RAIO_Y = { de: 5, faixa: 3 }
/** Fraca e à vista: de 6% a 9% de tinta por pedaço; onde os pedaços se cruzam, o miolo escurece um pouco mais. */
const ALFA = { de: 0.06, faixa: 0.03 }

/** Os pedaços de borrão do nível de manchas: 1 borrão no nível 1, 2 no 2, 3 no 3. */
export function manchasDoCartaz(semente: number, nivel: ManchasDoPapel): BorraoDoCartaz[] {
  const proximo = sorteio(semente ^ 0x6b2d)
  const pedacos: BorraoDoCartaz[] = []
  for (let i = 0; i < BORROES_POR_NIVEL[nivel]; i++) {
    const cx = CENTRO_X.de + proximo() * CENTRO_X.faixa
    const cy = CENTRO_Y.de + proximo() * CENTRO_Y.faixa
    for (let j = 0; j < PEDACOS_DO_BORRAO; j++) {
      pedacos.push({
        x: cx + (proximo() - 0.5) * DESVIO_DO_PEDACO,
        y: cy + (proximo() - 0.5) * DESVIO_DO_PEDACO,
        rx: RAIO_X.de + proximo() * RAIO_X.faixa,
        ry: RAIO_Y.de + proximo() * RAIO_Y.faixa,
        alfa: ALFA.de + proximo() * ALFA.faixa,
      })
    }
  }
  return pedacos
}

/** O fundo CSS das manchas do cartaz: cada pedaço é uma elipse que some aos poucos, sem anel. */
export function fundoDasManchasDoCartaz(semente: number, nivel: ManchasDoPapel): string {
  const n1 = (v: number): string => v.toFixed(1)
  return manchasDoCartaz(semente, nivel)
    .map(
      ({ x, y, rx, ry, alfa }) =>
        `radial-gradient(ellipse ${n1(rx)}% ${n1(ry)}% at ${n1(x)}% ${n1(y)}%, rgba(118, 82, 38, ${alfa.toFixed(3)}) 0%, rgba(118, 82, 38, ${(alfa * 0.8).toFixed(3)}) 50%, transparent 100%)`,
    )
    .join(', ')
}
