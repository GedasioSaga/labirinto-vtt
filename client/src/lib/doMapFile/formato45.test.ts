import { describe, expect, it } from 'vitest'
import { usaCampoDoFormato45 } from './formato45'
import type { Wall } from '../../types/map'

const parede = (material: Wall['material']): Wall => ({ id: 'p', x1: 0, y1: 0, x2: 10, y2: 0, material }) as Wall

describe('formato 45 do mapa', () => {
  it('a parede fina com a pedra da caverna pede o 45, e a de antes não', () => {
    const vazio = { cavernas: undefined, aguas: undefined, props: [] }
    expect(usaCampoDoFormato45({ ...vazio, walls: [parede('pedra-da-caverna-gelo')] })).toBe(true)
    expect(usaCampoDoFormato45({ ...vazio, walls: [parede(undefined)] })).toBe(false)
    expect(usaCampoDoFormato45(vazio)).toBe(false)
  })
})
