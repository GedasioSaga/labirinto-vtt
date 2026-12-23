import { describe, expect, it } from 'vitest'
import { pintarCena } from '../../texturas/meioTermo/moveis/motor'
import { barro, carimbo, LADO_DA_PAREDE } from './sujeiraDeCanto'

/**
 * A SUJEIRA NA QUINA (item 16): nos giros do meio o carimbo cai no canto da sala, e reprovou porque era a faixa da parede
 * reta virada em 45 graus, com um triângulo de piso limpo no encontro das paredes. A régua é a cobertura, medida na imagem.
 */

/** Px do motor: do meio do carimbo até o pé da parede. */
const LADO = LADO_DA_PAREDE * 56
const ESCALA = 1.5
const QUINAS = [45, 135, 225, 315]

type Trecho = readonly [de: number, ate: number]

/** A cobertura média (0 a 1) do chão que fica a `a` px de uma parede da quina e a `b` px da outra; atrás delas, negativo. */
function naQuina(peca: typeof carimbo, giro: number): (a: Trecho, b: Trecho) => number {
  const { limites, pixels } = pintarCena(peca.cena((giro * Math.PI) / 180, giro / 45), ESCALA)
  const [umRumo, outroRumo] = [giro - 45, giro + 45].map((g) => (g * Math.PI) / 180)
  return ([a0, a1], [b0, b1]) => {
    let [soma, quantos] = [0, 0]
    for (let a = a0 + 0.5; a < a1; a += 1) {
      for (let b = b0 + 0.5; b < b1; b += 1) {
        const x = -Math.sin(umRumo) * (a - LADO) - Math.sin(outroRumo) * (b - LADO)
        const y = Math.cos(umRumo) * (a - LADO) + Math.cos(outroRumo) * (b - LADO)
        const [i, j] = [Math.floor((x - limites.x0) * ESCALA), Math.floor((y - limites.y0) * ESCALA)]
        quantos += 1
        if (i >= 0 && j >= 0 && i < limites.W && j < limites.H) soma += pixels[(j * limites.W + i) * 4 + 3] / 255
      }
    }
    return soma / quantos
  }
}

describe('a sujeira de canto na quina da sala', () => {
  it('cobre o encontro das duas paredes e o pé de cada uma, rareia nas pontas e nunca passa para trás delas', () => {
    const erradas: string[] = []
    for (const peca of [carimbo, barro]) {
      for (const giro of QUINAS) {
        const cobre = naQuina(peca, giro)
        const encontro = cobre([1, 9], [1, 9])
        const pes = Math.min(cobre([1, 5], [9, 25]), cobre([9, 25], [1, 5]))
        const pontas = Math.max(cobre([1, 5], [45, 57]), cobre([45, 57], [1, 5]))
        const atras = Math.max(cobre([-14, -1], [-14, 57]), cobre([-14, 57], [-14, -1]))
        if (encontro < 0.6 || pes < 0.5 || pontas > 0.55 || atras > 0.001) erradas.push(`${peca.id} ${giro}: encontro ${encontro.toFixed(2)}, pés ${pes.toFixed(2)}, pontas ${pontas.toFixed(2)}, atrás ${atras.toFixed(3)}`)
      }
    }
    expect(erradas).toEqual([])
  })
})
