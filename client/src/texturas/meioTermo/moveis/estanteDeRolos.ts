/**
 * ESTANTE DE ROLOS vista de cima (29/12/2026): a estante baixa de escaninhos, com os mapas enrolados deitados no alto, os livros em pé num
 * canto e, na frente (que a vista 3/4 mostra), as bocas dos rolos nos quadrados.
 *
 * ESTICA pelo comprimento: entram mais escaninhos e mais rolos. Material: `madeira`. A pela metade e a revirada moram em
 * `versoes/estanteDeRolosVersoes.ts`.
 */
import type { Rgb } from '../../ruido'
import { lombada, naPegada } from './apoioDaCasaEDoHospital'
import { PAPEL_BRANCO } from './apoioDaDelegacia'
import { naRepeticao, tinta, type Obra } from './apoioDaLoja'
import { acaso } from './apoioDoLaboratorioEDaObra'
import { COURO_AZUL, dentro, DO_PONTEIRO, LATAO, PAPEL_VELHO, porRoloDePapel } from './apoioDaTransmissao'
import { caixa } from './formas'
import type { MaterialDaPeca } from './motor'

const ALTO = 54
const NICHO = 11
const FITAS: readonly Rgb[] = [COURO_AZUL, DO_PONTEIRO, LATAO]

/** A estante, com `cheia` (de 0 a 1) dos escaninhos ocupados e os rolos de cima. */
export function porEstanteDeRolos(o: Obra, a: number, b: number, madeira: MaterialDaPeca, cheia: number): void {
  const corpo = caixa(-a + 1, -b + 1, a - 1, b - 1.4, 1.4)
  o.sombra(corpo, ALTO)
  o.bloco(corpo, 0, ALTO, madeira, 1, {
    bisel: 1.4, contorno: 0.44, frente: 0.94,
    pincel: (x, y, s, z, topo) => {
      if (topo || y < 0) return
      const [i, j] = [Math.floor((x + a) / NICHO), Math.floor(z / NICHO)]
      const [u, v] = [naRepeticao(x + a, NICHO) - NICHO / 2, naRepeticao(z, NICHO) - NICHO / 2]
      if (Math.max(Math.abs(u), Math.abs(v)) > NICHO / 2 - 1.1) return
      tinta(s, [0x5e, 0x46, 0x36])
      const n = i * 7 + j * 31
      if (acaso(n) > cheia) return
      const d = Math.hypot(u, v + 1)
      if (d < 3.7) { tinta(s, acaso(n + 9) > 0.4 ? PAPEL_BRANCO : PAPEL_VELHO); s[3] -= dentro(d - 1) * 0.5 + dentro(Math.abs(d - 2.4) - 0.3) * 0.2 }
    },
  })
  o.chapa(caixa(-a + 3, -b + 3, a - 3, b - 3.4, 0.8), ALTO + 0.1, madeira, 2, { camada: 2, contorno: 0.16, pincel: (_x, _y, s) => { s[3] -= 0.1 } })
  // Em cima: os livros em pé à esquerda e os rolos deitados no resto.
  const ate = -a + 6 + 24 * cheia
  o.bloco(caixa(-a + 6, -b + 4, ate, b - 5, 0.6), ALTO, ALTO + 8, COURO_AZUL, 4, { camada: 3, contorno: 0.4, pincel: (x, _y, s) => { const cor = lombada(x, 5); if (cor !== null) tinta(s, cor); if (naRepeticao(x, 3.1) < 0.4) s[3] -= 0.3 } })
  const quantos = Math.round(((2 * a - 42) / 15) * cheia)
  for (let i = 0; i < quantos; i += 1) porRoloDePapel(o, ate + 9 + i * 15, 0.6 - (i % 2), Math.PI / 2 + (acaso(i + 3) - 0.5) * 0.5, 9, 3.4, ALTO, i % 3 === 1 ? PAPEL_VELHO : PAPEL_BRANCO, 10 + i, FITAS[i % FITAS.length], 4)
}

export const montarEstanteDeRolos = naPegada(1.6, 0.5, (o, a, b, c) => porEstanteDeRolos(o, a, b, c.m.madeira, 1))
export const montarEstantePelaMetade = naPegada(1.6, 0.5, (o, a, b, c) => porEstanteDeRolos(o, a, b, c.m.madeira, 0.45))
