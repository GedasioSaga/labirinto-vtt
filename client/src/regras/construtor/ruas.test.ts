/** A RUA PUXADA PELO MEIO: o losango entre dois pontos vira um ponto novo no lugar em que a mão soltou, e as casas da beira acompanham. */
import { expect, it } from 'vitest'
import { createEmptyMap } from '../../lib/mapFactory'
import { crescer } from './casas'
import { abrirDoMapa } from './combinar'
import { fazerGesto } from './gestos'
import { ateOFim } from './prontas'
import { conferir } from './robo.testkit'
import { porRua } from './ruas'

it('a rua dobra até onde ele soltou o losango, com as casas encostadas nela', () => {
  const { cidade } = ateOFim(abrirDoMapa(createEmptyMap('m', 'Mapa', 100, 80, 50)))
  const rua = porRua(cidade, [[20, 40], [80, 40]], { nascem: { tipo: 'simples', estilo: 'medieval' } })
  if (!rua.ok) throw new Error(rua.frase)
  while (crescer(cidade, 200).length > 0);
  const naRua = (): number => cidade.casasDaRua.get(rua.valor)?.size ?? 0
  expect(naRua()).toBeGreaterThan(8)

  const feito = fazerGesto(cidade, { tipo: 'porPonto', tabela: 'ruas', id: rua.valor, k: 1, em: [50, 54] })
  expect(feito.ok).toBe(true)
  while (crescer(cidade, 200).length > 0);
  expect(cidade.exige('ruas', rua.valor).p).toEqual([[20, 40], [50, 54], [80, 40]])
  expect(conferir(cidade)).toEqual([])
  expect(naRua()).toBeGreaterThan(8)
})
