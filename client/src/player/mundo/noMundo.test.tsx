/** Na tela da jogadora, a folha do mundo cabe ao lado do painel dela, e o painel não oferece o que não age ali. */
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, expect, it, vi } from 'vitest'
import type { OpcoesDaVista } from '../../mundo/vista'
import { DEFAULT_PLAYER_SETTINGS, PANEL_SPACE_VAR, PlayerPanel } from '../PlayerPanel'
import { criarPalcoDaJogadora } from './palcoDaJogadora'

const { NADA, daVista, medir } = vi.hoisted(() => { const daVista: { atual: OpcoesDaVista | null } = { atual: null }; return { NADA: (): void => undefined, daVista, medir: vi.fn() } })
vi.mock('../../mundo/vista', () => ({ criarVista: (opcoes: OpcoesDaVista) => { daVista.atual = opcoes; return { camadas: [], medir, pedirQuadro: NADA, fechar: NADA } } }))
vi.mock('../../mundo/mao', () => ({ criarMao: () => ({ fechar: NADA }) }))
vi.mock('../../mundo/operarios', () => ({ abrirPintores: () => ({ fechar: NADA }), operarioDaConta: NADA }))

afterEach(() => document.documentElement.removeAttribute('style'))

it('a folha inteira cabe ao lado do painel aberto, e volta ao meio quando ele fecha', async () => {
  const raiz = document.documentElement.style
  raiz.setProperty(PANEL_SPACE_VAR, '498px')
  const palco = criarPalcoDaJogadora(document.createElement('canvas'), NADA, NADA)
  expect(daVista.atual?.beirada().esq).toBe(498)
  raiz.setProperty(PANEL_SPACE_VAR, '0px')
  await vi.waitFor(() => expect(medir).toHaveBeenCalledTimes(1))
  expect(daVista.atual?.beirada().esq).toBe(0)
  palco.fechar()
})

it('no mapa do mundo o painel não oferece Sinalizar, Marcações, Medir nem Laser', () => {
  Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', true)
  const caixa = document.createElement('div'), raiz = createRoot(caixa)
  const painel = (noMundo: boolean): string => { act(() => raiz.render(
    <PlayerPanel
      characters={[{ id: 't1', name: 'Lara' }]} characterColor="#fff" settings={DEFAULT_PLAYER_SETTINGS} onSettingsChange={NADA} onFocusToken={NADA}
      signalArmed={false} onToggleSignal={NADA} measureArmed={false} onToggleMeasure={NADA} laserArmed={false} onToggleLaser={NADA} onToggleNote={NADA} onRenameToken={NADA} onChangeTokenPhoto={async () => {}} noMundo={noMundo}
    />,
  )); return caixa.textContent ?? '' }
  for (const peca of ['Sinalizar', 'Marcações', 'Medir', 'Laser']) {
    expect(painel(false)).toContain(peca)
    expect(painel(true)).not.toContain(peca)
  }
  act(() => raiz.unmount())
})
