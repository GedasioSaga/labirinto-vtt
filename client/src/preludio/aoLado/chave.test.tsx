/**
 * A CHAVE DO PRELÚDIO AO LADO DO MAPA. Desligada, nada dele aparece nem responde, e o Prelúdio abre na janela própria,
 * como antes dele; ligada, o painel volta inteiro.
 *
 * @vitest-environment jsdom
 */
import { act, createElement } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'

const abrirAJanela = vi.fn(async () => undefined)
vi.mock('../janela/mesaDoPreludio', () => ({ mesaDoPreludio: () => ({ abrir: abrirAJanela }) }))
vi.mock('./ConteudoDoPainel', () => ({ ConteudoDoPainel: () => null }))

// Cada caso carrega o editor de novo, com a chave dele: numa máquina ocupada isso passa dos 5 s de costume.
vi.setConfig({ testTimeout: 60_000 })
Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true })

let raiz: Root | null = null
const FOCO = { verbeteId: 'vb-inventado', aba: null }
const abrirNaMesa = async () => ({ t: 'abriu' as const })

async function comAChave(ligada: boolean) {
  vi.resetModules()
  vi.doMock('../../lib/preparo/preludioAoLado', () => ({ PRELUDIO_AO_LADO: ligada }))
  const { FEATURES } = await import('../../lib/features')
  Object.assign(FEATURES, { preparo: true })
  const { shortcutColumns } = await import('../../components/shortcutSheet')
  const { abrirAoLado, receberDaJanela, usePainelAoLado } = await import('./estado')
  const { abrirOPreludio } = await import('../janela/portaDaJanela')
  const painel = await import('./PreludioAoLado')
  return { abrirAoLado, receberDaJanela, abrirOPreludio, usePainelAoLado, painel, linhas: shortcutColumns().flat().flatMap(({ rows }) => rows.map(({ what }) => what)) }
}

beforeEach(() => {
  abrirAJanela.mockClear()
  // O mestre usou o painel por último: com a chave desligada, isso não pode levar o Prelúdio para lá.
  window.localStorage.setItem('lb-preparo:onde-abre', 'lado')
})
afterEach(() => {
  act(() => raiz?.unmount())
  raiz = null
  window.localStorage.clear()
  vi.doUnmock('../../lib/preparo/preludioAoLado')
})

it('desligada: os links abrem a janela própria, o painel não abre e a folha de atalhos não o promete', async () => {
  const { abrirAoLado, receberDaJanela, abrirOPreludio, usePainelAoLado, linhas } = await comAChave(false)
  abrirOPreludio(FOCO, { abrirNaMesa, avisar: vi.fn() })
  await vi.waitFor(() => expect(abrirAJanela).toHaveBeenCalledWith(FOCO))
  abrirAoLado()
  receberDaJanela({ lugar: { secao: 'teia' }, campanhaId: null })
  expect(usePainelAoLado.getState()).toMatchObject({ aberto: false, montado: false, pedido: null })
  expect(window.localStorage.getItem('lb-preparo:onde-abre')).toBe('lado')
  expect(linhas.filter((linha) => linha.includes('Prelúdio'))).toEqual([])
})

it('ligada: os links e o Shift+R abrem o painel, e a folha de atalhos diz a tecla', async () => {
  const { abrirOPreludio, usePainelAoLado, painel, linhas } = await comAChave(true)
  abrirOPreludio(FOCO, { abrirNaMesa, avisar: vi.fn() })
  expect(usePainelAoLado.getState()).toMatchObject({ aberto: true, pedido: { foco: FOCO } })
  expect(abrirAJanela).not.toHaveBeenCalled()
  usePainelAoLado.setState({ aberto: false, montado: false })
  raiz = createRoot(document.createElement('div'))
  await act(async () => raiz?.render(createElement(painel.PreludioAoLado, { aoAbrirNaMesa: abrirNaMesa, livroDaMesaAberto: false, abrirLivroDaMesa: vi.fn(), emBatalha: false })))
  await act(async () => document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'R', shiftKey: true, bubbles: true })))
  expect(usePainelAoLado.getState().aberto).toBe(true)
  expect(linhas).toContain('Abrir ou fechar o Prelúdio ao lado do mapa')
})
