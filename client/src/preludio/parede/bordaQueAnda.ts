import type { Ponto } from '../../lib/preparo/posicoesDaTeia'

/** A BORDA QUE ANDA: segurar o que se arrasta perto da borda leva a parede junto, para chegar aonde a tela não mostra. */

const FAIXA = 44
/** Passar rápido pela borda, ou largar ali, não anda. */
const ESPERA_MS = 180
/** Na beirada, em px por ms (uns 15 por quadro). */
const RAPIDO = 0.9
/** Um quadro demorado não vira um salto. */
const QUADRO_MS = 32

interface Moldura {
  readonly left: number
  readonly right: number
  readonly top: number
  readonly bottom: number
}

export class BordaQueAnda {
  private desde: number | null = null
  private ultimo = 0

  /** Quanto a vista anda neste quadro; `null` = o ponteiro não está na faixa. */
  passo({ x, y }: Ponto, moldura: Moldura, agora: number): Ponto | null {
    const fundo = (distancia: number) => Math.min(1, Math.max(0, (FAIXA - distancia) / FAIXA))
    const lado = (antes: number, depois: number) => fundo(antes) ** 2 - fundo(depois) ** 2
    const rumo = { x: lado(x - moldura.left, moldura.right - x), y: lado(y - moldura.top, moldura.bottom - y) }
    if (rumo.x === 0 && rumo.y === 0) {
      this.desde = null
      return null
    }
    const tempo = Math.min(QUADRO_MS, agora - this.ultimo)
    this.ultimo = agora
    this.desde ??= agora
    return agora - this.desde < ESPERA_MS ? { x: 0, y: 0 } : { x: rumo.x * RAPIDO * tempo, y: rumo.y * RAPIDO * tempo }
  }
}
