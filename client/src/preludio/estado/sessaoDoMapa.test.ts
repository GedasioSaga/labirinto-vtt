/**
 * A SESSÃO DO MAPA na loja do Prelúdio: gravada por mapa, ela volta ao reabrir
 * o programa, e "Jogar esta sessão" com outra não a troca. O disco é de mentira
 * e os dados, inventados (repositório público).
 */
import { expect, it, vi } from 'vitest'
import type { IndiceDoPreparo } from '../../lib/preparo/tipos'

let noDisco: IndiceDoPreparo = { formato: 1, campanhas: [], extras: { doFuturo: 7 } }
let recusa: string | null = null

vi.mock('../../lib/preparo/disco', () => ({
  lerIndiceDoPreparo: vi.fn(async () => ({ estado: 'ok', valor: structuredClone(noDisco), aviso: null })),
  gravarIndiceDoPreparo: vi.fn(async (indice: IndiceDoPreparo) => {
    if (recusa !== null) throw new Error(recusa)
    noDisco = structuredClone(indice)
  }),
  listarNoPreparo: vi.fn(async () => []),
  lerTempo: vi.fn(async () => ({ estado: 'novo' })),
}))
vi.mock('../midia', () => ({ prepararMidia: vi.fn(async () => null) }))

const { usePreludio } = await import('./preludio')
const loja = () => usePreludio.getState()
const guardadas = () => Object.fromEntries(loja().sessoesDosMapas)

it('cada mapa guarda a sua sessão, que sobrevive a fechar o programa e a Jogar outra; se o disco recusa, diz o motivo e nada muda', async () => {
  await loja().carregar()
  expect(guardadas()).toEqual({})
  // As duas no mesmo instante: uma não pode apagar a outra.
  expect(await Promise.all([loja().ligarSessaoAoMapa('map_a', 's1'), loja().ligarSessaoAoMapa('map_b', 's2')])).toEqual([null, null])
  expect(await loja().jogarSessao('s2')).toBeNull()

  await loja().fechar()
  usePreludio.setState({ sessoesDosMapas: new Map(), emJogo: null })
  await loja().carregar()
  expect(guardadas()).toEqual({ map_a: 's1', map_b: 's2' })
  expect(loja().emJogo).toBe('s2')
  expect(noDisco.extras).toEqual({ doFuturo: 7 })

  recusa = 'disco cheio'
  expect(await loja().ligarSessaoAoMapa('map_a', 's2')).toMatch(/^Não deu para gravar a sessão deste mapa/)
  expect(guardadas()).toEqual({ map_a: 's1', map_b: 's2' })
})
