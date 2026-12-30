/** O LUGAR DO MATO E DAS PEDRAS que o relevo pinta: no máximo um por quadrado, sempre no mesmo ponto dele. Quem escolhe o que nasce ali é `texturas/relevo/enfeites.ts`. Puro. */
import { sorte, type Ponto } from '../cidade/contas'

export const sorteDoEnfeite = (i: number, j: number, k: number): number => sorte(611, i, j, k)

export const lugarDoEnfeite = (i: number, j: number): Ponto => [i + 0.15 + sorteDoEnfeite(i, j, 1) * 0.7, j + 0.15 + sorteDoEnfeite(i, j, 2) * 0.7]

/** Onde o sorteio do quadrado passa disto, nele não nasce pedra nenhuma: no chão aberto (o mais que ele chega, onde um material encontra o outro), na beira de cima e no pé de uma face, onde cai mais. */
export const PEDRA_NO = { aberto: 0.1, alto: 0.17, pe: 0.24 } as const // as const: três números fixos
/** O raio do desenho de uma pedra de tamanho 1, e o da maior. */
const RAIO_DA_PEDRA = 0.8
const MAIOR_PEDRA = RAIO_DA_PEDRA * 1.4
const raioDaPedra = (i: number, j: number): number => RAIO_DA_PEDRA * (0.8 + sorteDoEnfeite(i, j, 6) * 0.6)

/** Uma pedra ou um tufo pode aparecer debaixo de algo de meio lado `meio` neste ponto? Em quadrados. `mato` = o controle da cara do relevo, com o meio em 0,5; `limite` = qual `PEDRA_NO` vale em cada ponto. */
export function podeTerEnfeite(x: number, y: number, meio: number, mato: number, limite: (x: number, y: number) => number): boolean {
  const alcance = meio + MAIOR_PEDRA
  for (let j = Math.floor(y - alcance); j <= y + alcance; j += 1) {
    for (let i = Math.floor(x - alcance); i <= x + alcance; i += 1) {
      const [px, py] = lugarDoEnfeite(i, j)
      const t = sorteDoEnfeite(i, j, 3) / (mato / 0.5)
      const perto = meio + raioDaPedra(i, j)
      if (t < PEDRA_NO.pe && Math.abs(px - x) < perto && Math.abs(py - y) < perto && t < limite(px, py)) return true
    }
  }
  return false
}
