import { expect, it } from 'vitest'
import { createEmptyMap } from '../../mapFactory'
import { criarMovel } from '../../doMobilia/catalogo'
import { debaixoDaPlaca } from './debaixoDaPlaca'

it('quem passa debaixo da tábua do portal some, reto ou virado, e quem passa ao lado da torre aparece', () => {
  const G = 50
  const vazio = createEmptyMap('p', 'Parque', 30, 30, G)
  const some = (giro: number, p: readonly [number, number]): boolean | undefined => {
    const portal = { ...criarMovel('portalDoPasseio', { x: 15 * G, y: 15 * G }, G, 'portal'), rotation: giro }
    return debaixoDaPlaca({ ...vazio, props: [portal] }, 0)?.({ x: p[0] * G, y: p[1] * G })
  }
  expect([some(0, [15, 15]), some(0, [13.2, 15.3]), some(0, [15, 16.4]), some(0, [18.6, 15])]).toEqual([true, true, false, false])
  expect([some(90, [15, 13.2]), some(90, [16.4, 15])]).toEqual([true, false])
  expect(debaixoDaPlaca(vazio, 0)).toBeNull()
})
