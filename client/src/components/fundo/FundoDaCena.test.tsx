import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { createEmptyMap } from '../../lib/mapFactory'
import { useFundoSendoPintado } from '../../stores/fundoNoEditorStore'
import { useMapStore } from '../../stores/mapStore'
import type { FloorPiece } from '../../types/map'
import { FundoDaCena } from './FundoDaCena'

/*
 * O fundo da cena num mapa com Chão e "Fora do Chão" bloqueado (o convés de um barco): em volta do Chão os jogadores veem
 * preto. O aviso traz o botão que resolve, e ele some quando está resolvido. Com o Chão do tamanho do mapa, o aviso leva à peça.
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

it('com um Chão do tamanho do mapa, o aviso escolhe a peça e não muda o mapa', () => {
  const inteiro: FloorPiece = { ...CONVES, id: 'tudo', shape: { kind: 'poly', points: [{ x: 0, y: 0 }, { x: 40_000, y: 0 }, { x: 40_000, y: 30_000 }, { x: 0, y: 30_000 }] } }
  act(() => useMapStore.setState((s) => ({ map: { ...s.map, floor: [CONVES, inteiro], ladoDeFora: { paisagem: 'marAberto', altura: 'rente' } } })))
  const antes = useMapStore.getState().map
  const b = [...caixa.querySelectorAll('button')].find((x) => x.textContent === 'Escolher esse Chão no mapa')
  act(() => b?.click())
  expect(useMapStore.getState().selection).toEqual([{ kind: 'floor', id: 'tudo' }])
  expect(useMapStore.getState().map).toBe(antes)
})

it('"Fundo no lugar do escuro" nasce ligado nos fundos novos, e a cena escura o desliga com o motivo na tela', () => {
  act(() => useMapStore.setState((s) => ({ map: { ...s.map, ladoDeFora: { paisagem: 'marAberto', altura: 'rente' } } })))
  const chave = () => [...caixa.querySelectorAll('label')].find((l) => l.textContent === 'Fundo no lugar do escuro')?.querySelector('input')
  expect(chave()?.checked).toBe(true)
  act(() => useFundoSendoPintado.setState({ pintando: true }))
  expect(caixa.querySelector('[role="status"]')?.textContent).toBe('Pintando o fundo...')
  expect(caixa.querySelector('[data-fundo="marAberto"]')?.textContent).toContain('Pintando')
  act(() => useFundoSendoPintado.setState({ pintando: false }))
  expect(caixa.querySelector('[role="status"]')?.textContent).toBe('')
  act(() => chave()?.click())
  expect(useMapStore.getState().map.ladoDeFora?.noEscuro).toBe(false)
  act(() => chave()?.click())
  expect(useMapStore.getState().map.ladoDeFora?.noEscuro).toBeUndefined()
  act(() => useMapStore.setState((s) => ({ map: { ...s.map, dark: true } })))
  expect(chave()?.disabled).toBe(true)
  expect(caixa.textContent).toContain('Esta cena está escura')
})
