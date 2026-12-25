import { describe, expect, it } from 'vitest'
import { ondeEntraNaMao, postosDaMao } from './arrumarAMaoDoBuraco'

const CARTA = 78
/** A mão na mesa do mestre com os dois livros abertos em 1280 de largura, e na da jogadora. */
const [MESTRE, JOGADORA] = [706, 1080]

describe('a mão cheia do Buraco', () => {
  it('nenhuma carta mostra menos de 22 px: a que apertaria mais vira duas fileiras, e soltar nela acha a fileira', () => {
    for (const largura of [MESTRE, JOGADORA]) {
      for (let cartas = 2; cartas <= 42; cartas += 1) {
        const postos = postosDaMao(cartas, largura, CARTA)
        expect(postos).toHaveLength(cartas)
        const passos = postos.slice(1).flatMap((p, i) => (p.fileira === postos[i]?.fileira ? [p.x - (postos[i]?.x ?? 0)] : []))
        expect(Math.min(...passos), `${cartas} cartas em ${largura} px`).toBeGreaterThanOrEqual(22)
        // Largar no canto de uma carta põe antes dela, na fileira dela.
        postos.forEach((p, i) => expect(ondeEntraNaMao(postos, p.x + 4, p.fileira === 1 ? 60 : 12, CARTA), `${cartas} cartas, na ${i}`).toBe(i))
      }
    }
    expect(postosDaMao(26, MESTRE, CARTA).every((p) => p.fileira === 0)).toBe(true)
    expect(postosDaMao(33, MESTRE, CARTA).filter((p) => p.fileira === 1)).toHaveLength(16)
  })
})
