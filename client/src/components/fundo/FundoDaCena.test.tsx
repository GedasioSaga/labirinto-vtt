import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { createEmptyMap } from '../../lib/mapFactory'
import { useMapStore } from '../../stores/mapStore'
import type { FloorPiece } from '../../types/map'
import { FundoDaCena } from './FundoDaCena'

/*
 * O fundo da cena num mapa com Chão e "Fora do Chão" bloqueado (o convés de um barco): em volta do Chão os jogadores veem
 * preto. O aviso traz o botão que resolve, e ele some quando está resolvido.
 */

const CONVES: FloorPiece = { id: 'conves', op: 'add', material: 'madeira', borda: 0, modifiers: {}, shape: { kind: 'poly', points: [{ x: 0, y: 0 }, { x: 200, y: 0 }, { x: 200, y: 200 }] } }

let raiz: Root
let caixa: HTMLDivElement

/** O jsdom não tem: as miniaturas esperam aparecer na tela para se desenhar, e aqui nunca aparecem. */
class NuncaAVista {
  observe(): void {}
  unobserve(): void {}
  disconnect(): void {}
}

beforeEach(() => {
  vi.stubGlobal('IntersectionObserver', NuncaAVista)
  caixa = document.body.appendChild(document.createElement('div'))
  raiz = createRoot(caixa)
  useMapStore.setState({ map: { ...createEmptyMap('m_conves', 'Convés', 800, 600, 50), floor: [CONVES], offFloor: 'blocked', ladoDeFora: { paisagem: 'mar', altura: 'media' } } })
  act(() => raiz.render(<FundoDaCena />))
  const cabecalho = caixa.querySelector<HTMLButtonElement>('button[aria-expanded="false"]')
  if (cabecalho !== null) act(() => cabecalho.click())
})

afterEach(() => {
  act(() => raiz.unmount())
  caixa.remove()
  vi.unstubAllGlobals()
})

const botao = () => [...caixa.querySelectorAll('button')].find((b) => b.textContent === 'Mostrar em volta do Chão')

it('o botão do aviso deixa os jogadores verem o fundo em volta do Chão', () => {
  const b = botao()
  expect(b).toBeDefined()
  act(() => b?.click())
  expect(useMapStore.getState().map.offFloor).toBe('free')
  expect(botao()).toBeUndefined()
})
