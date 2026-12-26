import { eixoDoMuro, type PontoDoMuro } from './muroDeFogo'

/**
 * O CORDÃO DE VELUDO (26/12/2026, o Cassino): um poste em cada ponto que o mestre clicou, e mais postes no vão comprido,
 * porque a corda de verdade tem um metro e meio. Entre dois postes a corda desce com o peso. Pura: sem Pixi, store nem DOM.
 */

/** O vão mais comprido entre dois postes, em casas. */
const VAO_MAXIMO = 2.2
/** Quanto a corda desce: cresce com o vão e para no teto. */
const BARRIGA_POR_CASA = 0.15
const BARRIGA_MAXIMA = 0.26
const PASSOS_DA_CORDA = 14

export interface CordaoNoMapa {
  /** O pé de cada poste, de cima para baixo na tela: o da frente é desenhado por último. */
  readonly postes: readonly PontoDoMuro[]
  /** As cordas, de gancho a gancho, ainda na altura do pé. */
  readonly cordas: readonly (readonly PontoDoMuro[])[]
}

/** Os postes e as cordas na unidade de `largura` e `altura`; `casa` = quanto vale uma casa nela. `null` = sem tamanho. */
export function cordaoNoMapa(largura: number, altura: number, tracado: readonly PontoDoMuro[] | undefined, casa: number): CordaoNoMapa | null {
  const eixo = eixoDoMuro(largura, altura, tracado)
  if (eixo === null || !(casa > 0)) return null
  const [primeiro, ...outros] = eixo.pontos
  if (primeiro === undefined) return null
  const postes: PontoDoMuro[] = [primeiro]
  for (const b of outros) {
    const a = postes[postes.length - 1]
    const longe = Math.hypot(b.x - a.x, b.y - a.y)
    if (longe === 0) continue
    const vaos = Math.max(1, Math.ceil(longe / casa / VAO_MAXIMO - 1e-6))
    for (let i = 1; i <= vaos; i += 1) postes.push({ x: a.x + ((b.x - a.x) * i) / vaos, y: a.y + ((b.y - a.y) * i) / vaos })
  }
  const cordas = postes.slice(1).map((b, i) => {
    const a = postes[i]
    const vao = Math.hypot(b.x - a.x, b.y - a.y) / casa
    const fundo = Math.min(BARRIGA_MAXIMA, vao * BARRIGA_POR_CASA) * casa
    return Array.from({ length: PASSOS_DA_CORDA + 1 }, (_nada, k) => {
      const t = k / PASSOS_DA_CORDA
      return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t + 4 * fundo * t * (1 - t) }
    })
  })
  return { postes: [...postes].sort((a, b) => a.y - b.y), cordas }
}
