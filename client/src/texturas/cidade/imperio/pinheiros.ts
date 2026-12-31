/** O PINHEIRO visto de cima, com a conta do protótipo: andares de galhos em ponta, cada um girado contra o de baixo, e a ponta clara no meio. */
import { comprimento } from '../../../regras/cidade/contas'
import type { Cor } from '../../../regras/cidade/estilo'
import { daCor } from '../branca/tom'
import { ruido, sorte, type Planta } from '../relevo'

const VOLTA = Math.PI * 2
const RAIO = 1.5
const ANDARES = 5
const TONS: readonly Cor[] = [[72, 98, 74], [82, 102, 70], [64, 92, 78], [90, 104, 70]]

const pinheiro = (s: number): Planta => ({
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
      cor = daCor(TONS[s % TONS.length], (v) => v * (0.8 + k * 0.105 + agulha - f * 0.13))
    }
    return { z, d, cor }
  },
})

export type NomeDoPinheiro = 'pinheiro0' | 'pinheiro1' | 'pinheiro2' | 'pinheiro3'
export const PINHEIROS: Readonly<Record<NomeDoPinheiro, () => Planta>> = { pinheiro0: () => pinheiro(0), pinheiro1: () => pinheiro(1), pinheiro2: () => pinheiro(2), pinheiro3: () => pinheiro(3) }
