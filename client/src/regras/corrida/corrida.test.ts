import { describe, expect, it } from 'vitest'
import type { CorridaDeAnimais } from '../../types/mapa/corrida'
import { corridaNaTela, fimDaCorridaMs, posicaoPelosNos, vencedorDaCorrida, voltasDoAnimal } from './corrida'

/** A CORRIDA, em 300 sementes: ganha quem tem de ganhar, o sorteio é justo e ninguém anda para trás, nem na curva que a página da jogadora desenha. */
const SEMENTES = Array.from({ length: 300 }, (_, i) => i * 37 + 5)
const corrida = (semente: number, vencedor?: number): CorridaDeAnimais => ({ animais: 6, voltas: 2, segundos: 20, semente, ...(vencedor === undefined ? {} : { vencedor }) })

/** Quem cruzou a linha primeiro, olhando a pista a cada 20 ms. */
function primeiroNaLinha(c: CorridaDeAnimais): number {
  const chegada = voltasDoAnimal(c, 0, 10 * 60_000)
  for (let ms = 0; ; ms += 20) for (let i = 0; i < c.animais; i += 1) if (voltasDoAnimal(c, i, ms) >= chegada - 1e-9) return i
}

describe('a corrida de animais', () => {
  it('o escolhido ganha sempre; no sorteio, cada um dos seis ganha entre 8% e 27% das vezes', () => {
    const vitorias = new Array<number>(6).fill(0)
    for (const [k, semente] of SEMENTES.entries()) {
      expect(primeiroNaLinha(corrida(semente, k % 6)), `semente ${semente}`).toBe(k % 6)
      const sorteado = primeiroNaLinha(corrida(semente))
      expect(sorteado, `semente ${semente}: o que a ficha diz ao mestre`).toBe(vencedorDaCorrida(corrida(semente)))
      vitorias[sorteado] += 1
    }
    for (const [i, n] of vitorias.entries()) {
      expect(n / SEMENTES.length, `animal ${i + 1}`).toBeGreaterThan(0.08)
      expect(n / SEMENTES.length, `animal ${i + 1}`).toBeLessThan(0.27)
    }
  })

  it('ninguém anda para trás, e a curva dos nós passa a menos de um terço de segundo de onde o animal está', () => {
    for (const semente of SEMENTES.slice(0, 60)) {
      const c = corrida(semente)
      const fim = fimDaCorridaMs(c)
      for (let i = 0; i < c.animais; i += 1) {
        let antes = 0
        for (let passo = 0; passo * 2000 < fim; passo += 1) {
          const trecho = corridaNaTela(c, { n: 1, desde: 0, passo })
          for (let ms = 0; ms < 2000; ms += 100) {
            const aqui = posicaoPelosNos(trecho, i, ms)
            expect(aqui, `semente ${semente}, animal ${i + 1}`).toBeGreaterThanOrEqual(antes - 2e-5)
            // O pior é a freada na chegada, que cai entre dois nós: nas duas voltas em 20 s de fábrica, pouco mais de uma casa.
            expect(Math.abs(aqui - voltasDoAnimal(c, i, passo * 2000 + ms))).toBeLessThan((0.33 * c.voltas) / c.segundos)
            antes = aqui
          }
        }
      }
    }
  })
})
