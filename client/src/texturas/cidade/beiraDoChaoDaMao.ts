/**
 * O CHÃO QUE O MESTRE PÔS À MÃO, no pintor da cidade (P78): a terra pisada em volta das casas se pinta por cima do chão do mapa, e cobriria a
 * terra, a areia ou a grama que ele pôs ali. Por isso ela para na beira dessas peças, como para na beira do Caminho.
 */
import { pieceBounds, pieceDistance } from '../../lib/floorSdf'
import type { FloorPiece } from '../../types/map'
import { caixasSeTocam, suave, type Caixa } from '../../regras/cidade/contas'
import { ruido } from '../../regras/cidade/mar/curvas'
import type { Azulejo } from './pintor'

/** As peças de Chão da mão, em px do mapa, com `grade` px por casa. */
export interface ChaoDaMaoNoPintor {
  readonly grade: number
  readonly pecas: readonly FloorPiece[]
}
/** De quantos em quantos pixels se pergunta se a beira passa por ali: a conta pixel a pixel é só nela. */
const QUADRA = 16
/** A terra de fora some entre estas duas distâncias da beira, em casas, sempre do lado de dentro: entre as duas não sobra um fio de grama. */
const [SOME, COMECA] = [-0.85, -0.35]
/** Quanto a beira ondula: régua no chão é cara de computador. */
const ONDULA = 0.3
const LONGE = 9

export interface BeiraDoChaoDaMao {
  trocar: (cena: ChaoDaMaoNoPintor | undefined) => void
  /** De 0 a 1, em cada pixel, quanto da terra de fora ainda se vê. `null` = nenhuma peça passa neste azulejo. */
  medir: (T: Azulejo) => Float32Array | null
}

export function criarBeiraDoChaoDaMao(lado: number): BeiraDoChaoDaMao {
  const fica = new Float32Array(lado * lado)
  let grade = 1
  let pecas: readonly { readonly peca: FloorPiece; readonly caixa: Caixa }[] = []
  return {
    trocar(cena) {
      grade = cena?.grade ?? 1
      pecas = (cena?.pecas ?? []).map((peca) => {
        const { minX, minY, maxX, maxY } = pieceBounds(peca)
        const caixa: Caixa = [minX / grade, minY / grade, maxX / grade, maxY / grade]
        return { peca, caixa }
      })
    },
    medir(T) {
      const daqui = pecas.filter(({ caixa }) => caixasSeTocam(caixa, T.caixa))
      if (daqui.length === 0) return null
      const distancia = (x: number, y: number): number => daqui.reduce((d, { peca }) => Math.min(d, pieceDistance(peca, x * grade, y * grade) / grade), LONGE)
      const canto = QUADRA * T.passo * Math.SQRT1_2 + ONDULA
      for (let j = 0; j < lado; j += QUADRA) for (let i = 0; i < lado; i += QUADRA) {
        const noMeio = distancia(T.x0 + (i + QUADRA / 2) * T.passo, T.y0 + (j + QUADRA / 2) * T.passo)
        const toda = noMeio > COMECA + canto ? 1 : noMeio < SOME - canto ? 0 : null
        for (let py = j; py < j + QUADRA; py += 1) for (let px = i; px < i + QUADRA; px += 1) {
          const [x, y] = [T.x0 + (px + 0.5) * T.passo, T.y0 + (py + 0.5) * T.passo]
          fica[py * lado + px] = toda ?? suave(SOME, COMECA, distancia(x, y) + ruido(x * 0.9, y * 0.9) * ONDULA)
        }
      }
      return fica
    },
  }
}
