import { expect, it } from 'vitest'
import { folgaDoPlano, gradeDoCampo } from './plano'
import { criarRio } from './rio'

/** Com o zoom mais longe a tela alcança 400 casas do MAPA: antes disso o rio não pode aparecer espelhado, e mapa gigante não pode estourar a memória. */
it('o rio passa da borda até onde a tela alcança, em qualquer Altura, e a conta dele tem teto num mapa gigante', async () => {
  const noMapa = (lado: number, folga: number, tamanho: number): number => ((lado + folga * 2) * tamanho) / 100
  // O lado do desenho e o "Tamanho": 200 e 40 casas na Rente; e o mapa de 40 na Média, na Alta e no menor "Tamanho" do painel.
  for (const [lado, tamanho] of [[200, 100], [40, 100], [72, 62], [88, 46], [104, 40]]) {
    expect(noMapa(lado, folgaDoPlano(lado, tamanho), tamanho), `lado ${lado}, Tamanho ${tamanho}%`).toBeGreaterThanOrEqual(400)
  }
  // O rio usa essa conta: o mapa de 40 na Baixa.
  expect(noMapa(56, (await criarRio(56, '#5b95ae', 80)).folga, 80)).toBeGreaterThanOrEqual(400)
  expect(folgaDoPlano(200, 100)).toBe(100)
  expect(gradeDoCampo(200 + folgaDoPlano(200, 100) * 2)).toEqual({ passo: 1, n: 403 })
  const gigante = 1500 + folgaDoPlano(1500, 40) * 2
  const { passo, n } = gradeDoCampo(gigante)
  expect(n).toBeLessThanOrEqual(803)
  // A grade ainda cobre o desenho inteiro, com um ponto de sobra de cada lado.
  expect((n - 2) * passo).toBeGreaterThanOrEqual(gigante)
})
