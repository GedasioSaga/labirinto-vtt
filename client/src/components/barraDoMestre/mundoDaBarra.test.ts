import { beforeEach, expect, it } from 'vitest'
import { alvoDaCasa } from '../../lib/barraDoMestre/alvo'
import type { Adventure } from '../../lib/adventure'
import { useAdventureStore } from '../../stores/adventureStore'
import { mundoDeAgora } from './mundoDaBarra'

const CENA_NA_BARRA = { nome: 'Farol', acao: { tipo: 'cena', cenaId: 'farol' } } as const

function aventuraCom(nome: string | null): Adventure {
  const doca = { id: 'doca', name: 'Doca', file: 'scenes/doca/map.json' }
  const farol = nome === null ? [] : [{ id: 'farol', name: nome, file: 'scenes/farol/map.json' }]
  return { version: 1, id: 'a1', name: 'Porto', startSceneId: 'doca', scenes: [doca, ...farol] }
}

beforeEach(() => useAdventureStore.getState().reset())

it('a casa segue o nome de hoje da cena renomeada; a cena apagada fica com o nome gravado e o motivo', () => {
  useAdventureStore.setState({ adventure: aventuraCom('Farol apagado') })
  expect(alvoDaCasa(CENA_NA_BARRA, mundoDeAgora())).toEqual({ nome: 'Farol apagado', motivo: null })

  useAdventureStore.setState({ adventure: aventuraCom(null) })
  expect(alvoDaCasa(CENA_NA_BARRA, mundoDeAgora())).toEqual({ nome: 'Farol', motivo: 'Esta cena saiu da aventura.' })
})
