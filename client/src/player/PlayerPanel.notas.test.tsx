import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { DEFAULT_PLAYER_SETTINGS, PlayerPanel } from './PlayerPanel'
describe('PlayerPanel: Anotar', () => {
  let container: HTMLDivElement
  let root: Root

  beforeEach(() => {
    Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', true)
    container = document.createElement('div')
    document.body.appendChild(container)
    root = createRoot(container)
  })

  afterEach(() => {
    act(() => root.unmount())
    container.remove()
    vi.unstubAllGlobals()
  })

  /** jsdom não tem matchMedia: o stub faz o papel da janela. Mesmo corte de player.css. */
  function janela(largura: 'notebook' | 'celular'): void {
    vi.stubGlobal('matchMedia', (query: string) => ({
      matches: largura === 'celular' && query === '(max-width: 699px)',
      media: query,
      addEventListener: () => {},
      removeEventListener: () => {},
    }))
  }

  interface Ganchos {
    noteArmed?: boolean
    onToggleNote?: () => void
  }

  function render({ noteArmed = false, onToggleNote = () => {} }: Ganchos = {}): void {
    act(() =>
      root.render(
        <PlayerPanel
          characters={[{ id: 't1', name: 'Fabi' }]}
          characterColor="#fff"
          settings={DEFAULT_PLAYER_SETTINGS}
          onSettingsChange={() => {}}
          onFocusToken={() => {}}
          signalArmed={false}
          onToggleSignal={() => {}}
          measureArmed={false}
          onToggleMeasure={() => {}}
          laserArmed={false}
          onToggleLaser={() => {}}
          onRenameToken={() => {}}
          onChangeTokenPhoto={async () => {}}
          noteArmed={noteArmed}
          onToggleNote={onToggleNote}
        />,
      ),
    )
  }

  function botao(nome: string): HTMLButtonElement {
    const achado = Array.from(container.querySelectorAll<HTMLButtonElement>('button')).find((b) => b.textContent === nome)
    if (!achado) throw new Error(`sem o botão ${nome}`)
    return achado
  }

  it('"Anotar" (no menu Marcações) é um modo de um toque, como o Sinalizar: escolhe e pede o toque no mapa', () => {
    const onToggleNote = vi.fn()
    render({ onToggleNote })
    act(() => botao('Marcações').click())
    act(() => botao('Anotar').click())
    expect(onToggleNote).toHaveBeenCalledTimes(1)

    render({ noteArmed: true, onToggleNote })
    expect(container.textContent).toContain('Toque onde anotar. Só você vê. Esc sai.')
    // Ligado, o item do menu desliga.
    act(() => botao('Marcações').click())
    expect(botao('Cancelar nota')).toBeDefined()
  })

  it('no celular, ligar "Anotar" fecha a gaveta para o dedo cair no mapa', () => {
    janela('celular')
    render()
    act(() => botao('Painel').click())
    const painel = container.querySelector('aside.pp-panel')
    expect(painel?.hasAttribute('hidden')).toBe(false)
    act(() => botao('Marcações').click())
    act(() => botao('Anotar').click())
    expect(painel?.hasAttribute('hidden')).toBe(true)
  })
})
