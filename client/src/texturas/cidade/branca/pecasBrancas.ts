/**
 * AS PLANTAS DO SUL (P46), com a conta do protótipo: a trepadeira em flor, a oliveira prateada e o pinheiro de copa larga. A altura de
 * cada ponto dá a luz, de cima à esquerda, e a borda leva o tom escuro da própria cor.
 */
import { comprimento } from '../../../regras/cidade/contas'
import type { Cor } from '../../../regras/cidade/estilo'
import { ruido, sorte, type Planta } from '../relevo'
import { daCor } from './tom'

interface Tufos {
  readonly s: number
  readonly R: number
  readonly quantos: number
  readonly raio: number
  readonly tons: readonly Cor[]
  readonly abre?: number
  /** A flor por cima da folha, ou `null`. */
  readonly pinta?: (x: number, y: number) => Cor | null
}

/** Um monte de tufos redondos: o mais alto em cada ponto aparece. */
function tufos({ s, R, quantos, raio, tons, abre = 1, pinta }: Tufos): Planta {
  const bolas = Array.from({ length: quantos }, (_, k) => {
    const a = k * 2.4 + sorte(s, k) * 0.7
    const f = Math.sqrt((k + 0.4) / quantos) * (R - raio * 0.7)
    return { x: Math.cos(a) * f * abre, y: Math.sin(a) * f, r: raio * (0.72 + sorte(s, k, 1) * 0.5), alto: 1 - (f / R) * 0.62 + sorte(s, k, 2) * 0.24, tom: tons[Math.floor(sorte(s, k, 3) * tons.length)] }
  })
  return {
    lado: R * 2 + 0.3,
    em(x, y) {
      let [z, d] = [-1, 9]
      let cor: Cor | null = null
      for (const b of bolas) {
        const f = comprimento(x - b.x, y - b.y) / b.r
        const beira = 1 + ruido(x * 7, y * 7, s) * 0.5
        if (f > beira) {
          d = Math.min(d, (f - beira) * b.r)
          continue
        }
        const h = b.alto + Math.sqrt(Math.max(0, 1 - f * f)) * b.r * 0.8
        if (h < z) continue
        z = h
        d = Math.min(0, (f - beira) * b.r)
        cor = b.tom
      }
      if (cor === null) return { z, d, cor }
      const folha = 1 + ruido(x * 15, y * 15, s + 3) * 0.42 + ruido(x * 4, y * 4, s + 5) * 0.2
      return { z: z + ruido(x * 12, y * 12, s + 4) * 0.16, d, cor: pinta?.(x, y) ?? daCor(cor, (v) => v * folha) }
    },
  }
}

const trepadeira = (s: number, flores: readonly Cor[]): Planta => tufos({
  s, R: 0.95, quantos: 9, raio: 0.4, abre: 1.15, tons: [[96, 122, 74], [82, 110, 68], [110, 130, 82]],
  // Cacho por cacho, cada um redondo e fora de esquadro: a flor cobre quase tudo, e a folha aparece nos vãos.
  pinta(x, y) {
    const cada = 6.4
    const [i, j] = [Math.floor(x * cada), Math.floor(y * cada)]
    let [perto, qual] = [9, 0]
    for (let b = -1; b <= 1; b += 1) {
      for (let a = -1; a <= 1; a += 1) {
        const h = sorte(s, i + a, j + b, 6)
        const d = comprimento(x * cada - i - a - 0.15 - h * 0.7, y * cada - j - b - 0.15 - sorte(s, i + a, j + b, 7) * 0.7)
        if (d < perto) [perto, qual] = [d, h]
      }
    }
    if (perto > 0.56 || qual < 0.16 - ruido(x * 2, y * 2, s) * 0.5) return null
    return daCor(flores[Math.floor(qual * 31) % flores.length], (v) => v * (1.12 - perto * 0.42))
  },
})

export type NomeDaPlantaDoSul = 'moitaFlor0' | 'moitaFlor1' | 'moitaFlor2' | 'copaOliva0' | 'copaOliva1' | 'copaManso0' | 'copaManso1'
export const PLANTAS_DO_SUL: Readonly<Record<NomeDaPlantaDoSul, () => Planta>> = {
  moitaFlor0: () => trepadeira(3, [[212, 84, 132], [226, 116, 156], [190, 62, 112]]),
  moitaFlor1: () => trepadeira(8, [[202, 62, 66], [216, 92, 78], [178, 48, 58]]),
  moitaFlor2: () => trepadeira(13, [[222, 108, 150], [236, 226, 222], [204, 70, 116]]),
  copaOliva0: () => tufos({ s: 21, R: 1.45, quantos: 15, raio: 0.5, tons: [[128, 142, 110], [142, 152, 122], [112, 128, 98]] }),
  copaOliva1: () => tufos({ s: 27, R: 1.35, quantos: 13, raio: 0.52, tons: [[136, 146, 112], [122, 138, 108], [150, 158, 130]] }),
  copaManso0: () => tufos({ s: 33, R: 2.3, quantos: 26, raio: 0.66, tons: [[86, 118, 72], [98, 128, 78], [76, 108, 70]] }),
  copaManso1: () => tufos({ s: 39, R: 2.2, quantos: 23, raio: 0.7, tons: [[92, 122, 70], [80, 112, 72], [106, 132, 80]] }),
}
