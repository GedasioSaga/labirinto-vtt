import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { expect, it, vi } from 'vitest'
import { createEmptyMap } from '../../../lib/mapFactory'
import { criarMovel } from '../../../lib/mobilia'
import { ITENS_DE_FABRICA } from '../../../regras/alquimia/itens'
import { useAcervoDeItensStore } from '../../../stores/acervoDeItensStore'
import { useMapStore } from '../../../stores/mapStore'
import { ConteudoDoObjetoFicha } from '../ConteudoDoObjetoFicha'

const desenho = vi.hoisted(() => ({ terminar: (): void => undefined }))
vi.mock('../../../puzzles/arte/rasterizar', () => ({ pngDoSvg: () => new Promise<Blob>((pronto) => (desenho.terminar = () => pronto(new Blob(['png'])))) }))
vi.mock('../../../lib/midiaNoDisco', () => ({ guardarMidia: () => Promise.resolve('midia:raiz') }))

function FichaDoBau() {
  const bau = useMapStore((state) => state.map.props[0])
  return bau === undefined ? null : <ConteudoDoObjetoFicha prop={bau} />
}

/*
 * O INGREDIENTE POSTO NO BAÚ ANTES DE O DESENHO FICAR PRONTO (24/12/2026). O baú guarda uma cópia do item: na primeira
 * abertura do Acervo o ícone ainda está saindo, e a cópia ficava com as iniciais para sempre.
 */
it('o ingrediente posto enquanto o desenho sai entra no baú com o desenho, uma vez, e num Ctrl+Z só', async () => {
  Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', true)
  const raiz = ITENS_DE_FABRICA[0]
  if (raiz === undefined) throw new Error('sem item de fábrica')
  const container = document.body.appendChild(document.createElement('div'))
  const root = createRoot(container)
  act(() => useMapStore.setState({ map: { ...createEmptyMap('m1', 'Sala', 10, 10, 50), props: [criarMovel('bau', { x: 100, y: 100 }, 50, 'bau-1')] } }))
  act(() => root.render(<FichaDoBau />))
  await act(async () => Array.from(container.querySelectorAll('button')).find((b) => b.textContent?.includes('Item do acervo'))?.click())
  act(() => useAcervoDeItensStore.setState({ itens: [raiz] }))
  const itens = () => useMapStore.getState().map.props[0]?.conteudo?.itens ?? []

  await act(async () => container.querySelector<HTMLElement>('[role="option"]')?.click())
  await vi.waitFor(() => expect(itens().length > 0 || desenho.terminar.toString().includes('pronto')).toBe(true))
  await act(async () => desenho.terminar())
  await vi.waitFor(() => expect(itens()).toHaveLength(1))
  expect(itens()[0]).toMatchObject({ quantidade: 1, item: { itemId: raiz.id, imagem: 'midia:raiz' } })
  act(() => useMapStore.getState().undo())
  expect(itens()).toEqual([])
  act(() => root.unmount())
  container.remove()
})
