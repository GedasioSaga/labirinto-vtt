/**
 * TÁBUAS TORTAS vistas de cima (29/12/2026): as pranchas soltas que alguém jogou por cima do vão para passar. Correm no comprido da pegada e,
 * esticadas, ficam mais longas, nunca mais grossas. As duas e a de tábua partida moram em `versoes/tabuasTortasVersoes.ts`. Material: `madeira`.
 */
import { naPegada } from './apoioDaCasaEDoHospital'
import type { Obra } from './apoioDaLoja'
import { porTabua } from './apoioDoSubsolo'
import type { MateriaisDoMovel } from './contexto'
import { barra, type Ponto } from './formas'

/** Onde a tábua fica: o lado e o recuo de cada ponta, a largura e a altura em que pousa. */
interface Prancha {
  readonly y: readonly [number, number]
  readonly recuo: readonly [number, number]
  readonly larga: number
  readonly z: number
  readonly partida?: true
}

/** `a` é a meia pegada na largura: a prancha vai de uma ponta à outra. */
export function porPranchas(o: Obra, a: number, m: MateriaisDoMovel, pranchas: readonly Prancha[]): void {
  pranchas.forEach(({ y: [y0, y1], recuo: [r0, r1], larga, z, partida }, i) => {
    const [de, ate]: readonly [Ponto, Ponto] = [[-a + r0, y0], [a - r1, y1]]
    if (partida) {
      const meio = (de[0] + ate[0]) / 2
      o.sombra(barra(de[0], y0, meio - 6, y0 + 3, larga), z + 3, 0.26)
      o.sombra(barra(meio + 10, y1 - 5, ate[0], y1, larga), z + 3, 0.26)
      porTabua(o, de, [meio - 3, y0 + 4], larga, z, m.madeira, 4 + i * 5, { camada: 2 + i, partida: 'fim' })
      porTabua(o, [meio + 8, y1 - 6], ate, larga, z, m.madeira, 6 + i * 5, { camada: 2 + i, partida: 'comeco' })
      return
    }
    o.sombra(barra(de[0], y0, ate[0], y1, larga), z + 3, 0.26)
    porTabua(o, de, ate, larga, z, m.madeira, 4 + i * 5, { camada: 2 + i })
  })
}

const [CIMA, MEIO, BAIXO]: readonly Prancha[] = [
  { y: [-20, -17], recuo: [3, 9], larga: 15, z: 1 },
  { y: [2, -3], recuo: [9, 2], larga: 16, z: 3 },
  { y: [16, 22], recuo: [2, 7], larga: 14, z: 1 },
]
const DUAS: readonly Prancha[] = [{ y: [-14, -9], recuo: [2, 8], larga: 17, z: 1 }, { y: [13, 8], recuo: [8, 2], larga: 16, z: 3 }]

export const montarTabuasTortas = naPegada(3, 1.2, (o, a, _b, { m }) => porPranchas(o, a, m, [CIMA, BAIXO, MEIO]))
export const montarDuasTabuas = naPegada(3, 1.2, (o, a, _b, { m }) => porPranchas(o, a, m, DUAS))
export const montarTabuaPartida = naPegada(3, 1.2, (o, a, _b, { m }) => porPranchas(o, a, m, [CIMA, BAIXO, { ...MEIO, partida: true }]))
