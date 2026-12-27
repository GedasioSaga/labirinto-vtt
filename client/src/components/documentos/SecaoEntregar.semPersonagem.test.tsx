import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { expect, it, vi } from 'vitest'
import { documentoNovo } from '../../documentos/biblioteca'
import { useAdventureStore } from '../../stores/adventureStore'
import { useLivroDaMesaStore } from '../../stores/livroDaMesaStore'
import { SecaoEntregar } from './SecaoEntregar'

it('sem personagem na aventura, a frase tem o botão que abre a página Grupo, mesmo com o livro da mesa recolhido', () => {
  Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', true)
  useLivroDaMesaStore.setState({ pagina: 'cenas', pedidosDeAbrir: 0 })
  useAdventureStore.setState({ adventure: { version: 1, id: 'adv', name: 'Aventura', startSceneId: 's1', scenes: [] } })
  const container = document.body.appendChild(document.createElement('div'))
  const root = createRoot(container)
  act(() => root.render(<SecaoEntregar documento={documentoNovo(0)} antesDeEntregar={vi.fn()} />))
  act(() => [...container.querySelectorAll('button')].find((b) => b.textContent === 'Ir para Grupo')?.click())
  expect(useLivroDaMesaStore.getState()).toMatchObject({ pagina: 'grupo', pedidosDeAbrir: 1 })
  act(() => root.unmount())
  container.remove()
})
