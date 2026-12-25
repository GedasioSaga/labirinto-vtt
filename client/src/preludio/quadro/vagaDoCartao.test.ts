/** Onde entra o cartão posto sem arrastar: longe o bastante para a seta e o rótulo inteiros (25/12/2026). */
import { expect, it } from 'vitest'
import { CARTAO, espacoDaSeta, vagaDoCartao, type Caixa } from './vagaDoCartao'

const cartaoEm = (x: number, y: number): Caixa => ({ minX: x - CARTAO.w / 2, maxX: x + CARTAO.w / 2, minY: y - CARTAO.h / 2, maxY: y + CARTAO.h / 2 })
const vao = (a: Caixa, b: Caixa) => ({ x: Math.max(a.minX - b.maxX, b.minX - a.maxX), y: Math.max(a.minY - b.maxY, b.minY - a.maxY) })

it('quem tem ligação entra com o vão da seta; quem não tem, encostado como antes; e ninguém cobre ninguém', () => {
  const marina = cartaoEm(20, -10)
  const centro = { x: 0, y: 0 }
  for (const rotulo of ['', 'teme', 'aliado de', 'aliado de · deve favor a']) {
    const vaga = vagaDoCartao(centro, [marina], [{ caixa: marina, rotulo }])
    const { x, y } = vao(cartaoEm(vaga.x, vaga.y), marina)
    expect(x >= espacoDaSeta(rotulo).x || y >= espacoDaSeta(rotulo).y, `${rotulo}: vão ${x} x ${y}`).toBe(true)
  }
  // O rótulo comprido pede mais vão de lado; de cima para baixo ele cabe deitado, e o vão é um só.
  expect(espacoDaSeta('aliado de · deve favor a').x).toBeGreaterThan(espacoDaSeta('teme').x)
  const semLigacao = vagaDoCartao(centro, [marina], [])
  expect(vao(cartaoEm(semLigacao.x, semLigacao.y), marina).x).toBeLessThan(80)
  // Cercada dos quatro lados, a vaga é a livre mais perto, e nunca em cima.
  const cercada = [marina, cartaoEm(460, -10), cartaoEm(-420, -10), cartaoEm(20, 430), cartaoEm(20, -450)]
  const vaga = vagaDoCartao(centro, cercada, [{ caixa: marina, rotulo: 'teme' }])
  for (const outra of cercada) {
    const { x, y } = vao(cartaoEm(vaga.x, vaga.y), outra)
    expect(Math.max(x, y)).toBeGreaterThanOrEqual(0)
  }
})
