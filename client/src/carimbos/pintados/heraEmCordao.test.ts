import { describe, expect, it } from 'vitest'
import { pintarCena } from '../../texturas/meioTermo/moveis/motor'
import { carimbo } from './heraEmCordao'

/**
 * OS QUATRO DESENHOS DO CORDÃO (item 16): riscado, o cordão reprovou como festão porque o giro escolhia o desenho. A régua é
 * o perfil da folhagem ao longo do fio, medido na imagem: onde ela engrossa e onde o fio aparece.
 */

const FATIAS = 12
/** Px do motor: o lado do quadro (1,2 casa de 56 px) e a distância do meio à ponta do fio. */
const LADO = 1.2 * 56
const PONTA = 26.2

interface Medida {
  /** A parte da folhagem que cai em cada fatia do fio, de uma ponta à outra. */
  readonly perfil: readonly number[]
  /** A altura média da folhagem nas duas pontas, longe do eixo do fio (px). */
  readonly pontas: readonly [number, number]
}

function medir(desenho: number, rumo: number): Medida {
  const giro = (rumo * Math.PI) / 4
  const escala = 1.5
  const { limites, pixels } = pintarCena(carimbo.cena(giro, desenho * 8 + rumo), escala)
  const fatias = new Array<number>(FATIAS).fill(0)
  const nasPontas = [{ soma: 0, peso: 0 }, { soma: 0, peso: 0 }]
  for (let j = 0; j < limites.H; j += 1) {
    for (let i = 0; i < limites.W; i += 1) {
      const cobre = pixels[(j * limites.W + i) * 4 + 3]
      if (cobre === 0) continue
      const x = limites.x0 + (i + 0.5) / escala
      const y = limites.y0 + (j + 0.5) / escala
      const aoLongo = x * Math.cos(giro) + y * Math.sin(giro)
      const doLado = y * Math.cos(giro) - x * Math.sin(giro)
      fatias[Math.min(FATIAS - 1, Math.max(0, Math.floor((aoLongo / LADO + 0.5) * FATIAS)))] += cobre
      if (Math.abs(aoLongo) > PONTA - 3) {
        const ponta = nasPontas[aoLongo < 0 ? 0 : 1]
        ponta.soma += doLado * cobre
        ponta.peso += cobre
      }
    }
  }
  const total = fatias.reduce((a, b) => a + b, 0)
  return { perfil: fatias.map((f) => f / total), pontas: [nasPontas[0].soma / nasPontas[0].peso, nasPontas[1].soma / nasPontas[1].peso] }
}

/** Quanto da folhagem está noutro lugar do fio, de 0 (o mesmo desenho) a 1. */
const diferenca = (a: Medida, b: Medida): number => a.perfil.reduce((soma, v, i) => soma + Math.abs(v - b.perfil[i]), 0) / 2

describe('os desenhos do cordão de hera', () => {
  it('o rumo só vira o desenho, os quatro engrossam em lugares diferentes, e todos emendam no meio', () => {
    const deitados = [0, 1, 2, 3].map((d) => medir(d, 0))
    const virados = [0, 1, 2, 3].map((d) => medir(d, 3))
    expect(Math.max(...virados.map((v, d) => diferenca(v, deitados[d])))).toBeLessThan(0.05)
    const pares = deitados.flatMap((a, d) => deitados.slice(d + 1).map((b) => diferenca(a, b)))
    expect(Math.min(...pares)).toBeGreaterThan(0.08)
    expect(Math.max(...deitados.flatMap(({ pontas }) => pontas.map(Math.abs)))).toBeLessThan(3)
  })
})
