import { expect, it } from 'vitest'
import { dentroDoContorno } from '../../lib/agua/forma'
import { distanciaAoTrecho2, formaDoContorno, medirPerto } from './formas'

/**
 * O lago grande do mestre tem milhares de pontos na margem, e abrir o mapa pergunta dela centenas de milhares de vezes
 * (24/12/2026: 3,4 s só nisto, no maior mapa). A pergunta não pode ler a margem inteira, e a resposta não pode mudar.
 */
it('a medida do lago de quatro mil pontos é a da conta inteira, sem ler a margem toda a cada pergunta', () => {
  const N = 4000
  const xy = Array.from({ length: N }, (_, i) => {
    const a = (i / N) * Math.PI * 2
    const r = 3000 + 260 * Math.sin(a * 7) + 40 * Math.sin(a * 61)
    return [4000 + Math.cos(a) * r, 4000 + Math.sin(a) * r]
  }).flat()
  let lidos = 0
  const contada = new Proxy(xy, {
    get(alvo, chave, quem) {
      if (typeof chave === 'string' && chave !== 'length') lidos += 1
      return Reflect.get(alvo, chave, quem)
    },
  })
  const forma = formaDoContorno(contada)
  if (forma === null) throw new Error('o lago tem forma')
  const caixa = { minX: 6400, minY: 3700, maxX: 6912, maxY: 4212 }
  const alcance = 192
  const medida = medirPerto(forma, caixa, alcance)
  // A primeira pergunta prepara a margem.
  medida(caixa.minX, caixa.minY)

  lidos = 0
  let perguntas = 0
  let perto = 0
  for (let y = caixa.minY - 70; y < caixa.maxY + 70; y += 11.3) {
    for (let x = caixa.minX - 70; x < caixa.maxX + 70; x += 9.7) {
      let d2 = Infinity
      for (let i = 0, j = N - 1; i < N; j = i, i += 1) d2 = Math.min(d2, distanciaAoTrecho2(x, y, xy[j * 2], xy[j * 2 + 1], xy[i * 2], xy[i * 2 + 1]))
      const certa = dentroDoContorno(xy, x, y) ? -Math.sqrt(d2) : Math.sqrt(d2)
      const dada = medida(x, y)
      perguntas += 1
      expect(Math.sign(dada)).toBe(Math.sign(certa))
      if (Math.abs(certa) > alcance) continue
      perto += 1
      expect(dada).toBeCloseTo(certa, 9)
    }
  }
  expect(perto).toBeGreaterThan(500)
  expect(lidos / perguntas).toBeLessThan(40)
})
