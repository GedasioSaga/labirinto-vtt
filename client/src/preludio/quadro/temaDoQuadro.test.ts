import { expect, it } from 'vitest'
import { preferenciasAoAbrir } from './temaDoQuadro'

it('o quadro abre escuro até o mestre escolher um tema; o que ele escolheu fica', () => {
  expect(preferenciasAoAbrir({}).colorScheme).toBe('dark')
  expect(preferenciasAoAbrir({ colorScheme: undefined }).colorScheme).toBe('dark')
  for (const escolhido of ['light', 'system', 'dark'] as const) expect(preferenciasAoAbrir({ colorScheme: escolhido })).toEqual({ colorScheme: escolhido, locale: 'pt-br' })
})
