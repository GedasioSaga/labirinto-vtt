import { expect, it } from 'vitest'
import { folgaDoPlano, gradeDoCampo } from './plano'
import { criarRio } from './rio'

/** Com o zoom mais longe a tela alcança 400 casas: antes disso o rio não pode aparecer espelhado, e mapa gigante não pode estourar a memória. */
it('o rio passa da borda até onde a tela alcança, e a conta dele tem teto num mapa gigante', async () => {
  for (const lado of [32, 200]) expect((await criarRio(lado, '#5b95ae')).folga * 2 + lado).toBeGreaterThanOrEqual(400)
  expect(folgaDoPlano(200)).toBe(100)
  expect(gradeDoCampo(200 + folgaDoPlano(200) * 2)).toEqual({ passo: 1, n: 403 })
  const gigante = 1500 + folgaDoPlano(1500) * 2
  const { passo, n } = gradeDoCampo(gigante)
  expect(n).toBeLessThanOrEqual(803)
  // A grade ainda cobre o desenho inteiro, com um ponto de sobra de cada lado.
  expect((n - 2) * passo).toBeGreaterThanOrEqual(gigante)
})
