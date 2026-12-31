/** O PINHEIRO visto de cima, com a conta do protótipo: andares de galhos em ponta, cada um girado contra o de baixo, e a ponta clara no meio. */
import { comprimento, entre, mistura, suave } from '../../../regras/cidade/contas'
import type { Cor } from '../../../regras/cidade/estilo'
import { daCor } from '../branca/tom'
import { ruido, sorte, type Planta } from '../relevo'

const VOLTA = Math.PI * 2
const RAIO = 1.5
const ANDARES = 5
const TONS: readonly Cor[] = [[72, 98, 74], [82, 102, 70], [64, 92, 78], [90, 104, 70]]

const NEVE: Cor = [232, 237, 243]
const NEVE_NA_SOMBRA: Cor = [170, 188, 214]

const pinheiro = (s: number, nevado = false): Planta => ({
  lado: 3.4,
  duro: { traco: 0.05, relevo: 1.5 },
  em(x, y) {
    let [z, d] = [-1, 9]
    let cor: Cor | null = null
    for (let k = 0; k < ANDARES; k += 1) {
      const raio = RAIO * (1 - k / (ANDARES + 0.4)) * (1 + (sorte(s, k) - 0.5) * 0.12)
      const [dx, dy] = [x - (sorte(s, k, 1) - 0.5) * 0.1, y - (sorte(s, k, 2) - 0.5) * 0.1]
      const r = comprimento(dx, dy)
      const a = (Math.atan2(dy, dx) / VOLTA) * (17 - k * 2) + sorte(s, k, 3)
      const galho = Math.floor(a)
      const f = Math.abs(a - galho - 0.5) * 2
      // As agulhas serrilham o galho dos dois lados: é o que separa um pinheiro de uma flor.
      const serra = Math.abs(((r * 8.5 + sorte(s, k, galho, 5)) % 1) - 0.5) * 0.16 * f
      const alcance = raio * (0.74 + 0.26 * sorte(s, k, galho, 4)) * (1 - 0.46 * f ** 1.15 - serra)
      if (r > alcance) continue
      const alto = 0.55 + k * 0.42 - (r / raio) * 0.5 - f * 0.12
      if (alto < z) continue
      z = alto
      d = r - alcance
      const agulha = ruido(x * 16, y * 16, s) * 0.18 + ruido(a * 3, r * 9, s + 5) * 0.16
      const claro = 0.8 + k * 0.105 + agulha - f * 0.13
      // A neve pesa no meio do galho; a ponta e a beira dele ficam verdes.
      const neve = nevado ? suave(0.02, 0.4, 0.78 - f * 0.62 - (r / raio) * 0.24 + agulha * 1.4) * 0.95 : 0
      const naLuz = entre(0.4 + k * 0.13 + agulha * 1.4 - (x + y) * 0.16, 0, 1)
      const verde = daCor(TONS[s % TONS.length], (v) => v * claro)
      cor = neve === 0 ? verde : [mistura(verde[0], mistura(NEVE_NA_SOMBRA[0], NEVE[0], naLuz), neve), mistura(verde[1], mistura(NEVE_NA_SOMBRA[1], NEVE[1], naLuz), neve), mistura(verde[2], mistura(NEVE_NA_SOMBRA[2], NEVE[2], naLuz), neve)]
    }
    return { z, d, cor }
  },
})

type Pinheiro = 'pinheiro0' | 'pinheiro1' | 'pinheiro2' | 'pinheiro3'
export type NomeDoPinheiro = Pinheiro | `${Pinheiro}Nevado`
export const PINHEIROS: Readonly<Record<NomeDoPinheiro, () => Planta>> = { pinheiro0: () => pinheiro(0), pinheiro1: () => pinheiro(1), pinheiro2: () => pinheiro(2), pinheiro3: () => pinheiro(3),
  pinheiro0Nevado: () => pinheiro(0, true), pinheiro1Nevado: () => pinheiro(1, true), pinheiro2Nevado: () => pinheiro(2, true), pinheiro3Nevado: () => pinheiro(3, true),
}
