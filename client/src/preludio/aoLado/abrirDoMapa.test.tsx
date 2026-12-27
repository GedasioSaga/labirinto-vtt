/**
 * O PRELÚDIO ABERTO DO MAPA. Quem o usou por último ao lado do mapa abre o painel, e não a janela própria, pelos links e
 * pelo Shift+R; e a folha de atalhos diz a tecla. O fio da janela e as páginas são de mentira.
 *
 * @vitest-environment jsdom
 */
import { act, createElement } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'

const abrirAJanela = vi.fn(async () => undefined)
vi.mock('../janela/mesaDoPreludio', () => ({ mesaDoPreludio: () => ({ abrir: abrirAJanela }) }))
vi.mock('./ConteudoDoPainel', () => ({ ConteudoDoPainel: () => null }))

// O caso carrega o editor: numa máquina ocupada isso passa dos 5 s de costume.
vi.setConfig({ testTimeout: 60_000 })
Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true })

let raiz: Root | null = null
const FOCO = { verbeteId: 'vb-inventado', aba: null }
const abrirNaMesa = async () => ({ t: 'abriu' as const })

beforeEach(() => {
  window.localStorage.setItem('lb-preparo:onde-abre', 'lado')
})
afterEach(() => {
  act(() => raiz?.unmount())
  raiz = null
  window.localStorage.clear()
})

it('os links e o Shift+R abrem o painel, e a folha de atalhos diz a tecla', async () => {
  // A folha monta as linhas ao carregar: o Prelúdio tem de estar ligado antes.
  const { FEATURES } = await import('../../lib/features')
  Object.assign(FEATURES, { preparo: true })
  const { shortcutColumns } = await import('../../components/shortcutSheet')
  const { usePainelAoLado } = await import('./estado')
  const { abrirOPreludio } = await import('../janela/portaDaJanela')
  const { PreludioAoLado } = await import('./PreludioAoLado')

  abrirOPreludio(FOCO, { abrirNaMesa, avisar: vi.fn() })
  expect(usePainelAoLado.getState()).toMatchObject({ aberto: true, pedido: { foco: FOCO } })
  expect(abrirAJanela).not.toHaveBeenCalled()
  usePainelAoLado.setState({ aberto: false, montado: false })
  raiz = createRoot(document.createElement('div'))
  await act(async () => raiz?.render(createElement(PreludioAoLado, { aoAbrirNaMesa: abrirNaMesa, livroDaMesaAberto: false, abrirLivroDaMesa: vi.fn(), emBatalha: false })))
  await act(async () => document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'R', shiftKey: true, bubbles: true })))
  expect(usePainelAoLado.getState().aberto).toBe(true)
  const linhas = shortcutColumns().flat().flatMap(({ rows }) => rows.map(({ what }) => what))
  expect(linhas).toContain('Abrir ou fechar o Prelúdio ao lado do mapa')
})
