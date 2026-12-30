/** O LUGAR DO MATO E DAS PEDRAS que o relevo pinta: no máximo um por quadrado, sempre no mesmo ponto dele. Quem escolhe o que nasce ali é `texturas/relevo/enfeites.ts`. Puro. */
import { sorte, type Ponto } from '../cidade/contas'

export const sorteDoEnfeite = (i: number, j: number, k: number): number => sorte(611, i, j, k)

export const lugarDoEnfeite = (i: number, j: number): Ponto => [i + 0.15 + sorteDoEnfeite(i, j, 1) * 0.7, j + 0.15 + sorteDoEnfeite(i, j, 2) * 0.7]

/** No chão aberto, longe das beiras, o sorteio do quadrado passa disto e nele não nasce nada; `mato` = o controle da cara do relevo, com o meio em 0,5. */
const RALO = 0.085
/** Junto de uma beira ou no pé de uma face cai mais pedra. */
const NA_BEIRA = 0.24
/** O raio da maior pedra. */
const MAIOR_PEDRA = 1.15

/** Uma pedra ou um tufo pode aparecer debaixo de algo de meio lado `meio` neste ponto? Em quadrados. `naBeira`: há um desnível perto deste ponto? */
export function podeTerEnfeite(x: number, y: number, meio: number, mato: number, naBeira: (x: number, y: number) => boolean): boolean {
  const alcance = meio + MAIOR_PEDRA
  for (let j = Math.floor(y - alcance); j <= y + alcance; j += 1) {
    for (let i = Math.floor(x - alcance); i <= x + alcance; i += 1) {
      const [px, py] = lugarDoEnfeite(i, j)
      const t = sorteDoEnfeite(i, j, 3) / (mato / 0.5)
      if (t < NA_BEIRA && Math.abs(px - x) < alcance && Math.abs(py - y) < alcance && (t < RALO || naBeira(px, py))) return true
    }
  }
  return false
}
