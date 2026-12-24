import { act, useState } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createEmptyMap } from '../lib/mapFactory'
import { useMapStore } from '../stores/mapStore'
import { useToastStore } from '../stores/toastStore'
import { ComSaida } from './grimorio/ComSaida'
import { SAIDA_DO_POP_MS } from './grimorio/comum'
import { TokenContextMenu, type JogadorDoToken, type TokenContextMenuProps } from './TokenContextMenu'

/**
 * Clique direito no token que um jogador controla: Congelar/Descongelar e
 * "Enviar mensagem…" (o recado só para ele) sem ir ao painel do token nem à
 * linha dele no Grupo.
 */
const AIRA: JogadorDoToken = { playerId: 'p-aira', name: 'Aira' }

describe('TokenContextMenu', () => {
  let container: HTMLDivElement
  let root: Root
  let aberturas = 0

  beforeEach(() => {
    Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', true)
    container = document.createElement('div')
    document.body.appendChild(container)
    root = createRoot(container)
    for (const toast of useToastStore.getState().toasts) useToastStore.getState().dismiss(toast.id)
  })

  afterEach(() => {
    act(() => root.unmount())
    container.remove()
  })

  function abrir(props: Partial<TokenContextMenuProps> = {}) {
    const completas: TokenContextMenuProps = {
      tokenId: 'aira-1',
      tokenName: 'Aira',
      x: 40,
      y: 60,
      congelado: false,
      onCongelar: vi.fn(),
      jogadores: [AIRA],
      onMensagem: vi.fn(() => 'sent' as const),
      onClose: vi.fn(),
      ...props,
    }
    // `key` nova a cada abertura, como o App faz: o menu reabre do começo.
    aberturas += 1
    act(() => root.render(<TokenContextMenu key={aberturas} {...completas} />))
    return completas
  }

  const itens = (): string[] => Array.from(container.querySelectorAll<HTMLButtonElement>('[role="menuitem"]')).map((b) => b.textContent ?? '')
  const item = (rotulo: string): HTMLButtonElement => {
    const achado = Array.from(container.querySelectorAll<HTMLButtonElement>('[role="menuitem"]')).find((b) => b.textContent === rotulo)
    if (achado === undefined) throw new Error(`item "${rotulo}" não está no menu`)
    return achado
  }

  // Mudou de propósito: o token com ficha ganhou "Vida›" e "Abrir ficha" no 9949ec1ed (25/11), "Condições›" no
  // 30578cf39 (E4b) e "Enviar para perto de›" no a2dcb5ff7 (26/11), entre a mensagem e o "Enviar para cena›".
  const DA_FICHA = ['Vida›', 'Condições›', 'Abrir ficha', 'Enviar para perto de›', 'Rastro›']
  // Desde 24/12/2026 o "Ligar ficha›" também está aqui: era só no menu dos outros tokens.
  const DEPOIS = ['Enviar para cena›', 'Ligar ficha›']

  it('diz em qual token o mestre clicou e oferece Congelar e Enviar mensagem, com o foco no primeiro', () => {
    abrir()
    expect(container.querySelector('[role="menu"]')?.getAttribute('aria-label')).toBe('Token: Aira')
    expect(container.querySelector('.lb-tokenmenu__titulo')?.textContent).toBe('Aira')
    expect(itens()).toEqual(['Congelar', 'Enviar mensagem…', ...DA_FICHA, ...DEPOIS])
    expect(document.activeElement).toBe(item('Congelar'))
  })

  it('"Congelar" congela e fecha; já congelado, o item é "Descongelar"', () => {
    const props = abrir()
    act(() => item('Congelar').click())
    expect(props.onCongelar).toHaveBeenCalledWith(true)
    expect(props.onClose).toHaveBeenCalled()
    const congelado = abrir({ congelado: true })
    act(() => item('Descongelar').click())
    expect(congelado.onCongelar).toHaveBeenCalledWith(false)
  })

  it('"Enviar mensagem…" abre o campo só para ela; Enviar manda a ela, avisa e fecha', () => {
    const props = abrir()
    act(() => item('Enviar mensagem…').click())
    expect(container.querySelector('[role="menu"]')).toBeNull()
    expect(container.textContent).toContain('Mensagem só para Aira')
    const campo = container.querySelector('textarea')
    if (campo === null) throw new Error('sem o campo da mensagem')
    act(() => {
      Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')?.set?.call(campo, 'Pare de mexer no baú.')
      campo.dispatchEvent(new Event('input', { bubbles: true }))
    })
    const enviar = Array.from(container.querySelectorAll('button')).find((b) => b.textContent === 'Enviar')
    act(() => enviar?.click())
    expect(props.onMensagem).toHaveBeenCalledWith('p-aira', 'Pare de mexer no baú.')
    expect(useToastStore.getState().toasts.at(-1)).toMatchObject({ kind: 'info', text: 'Mensagem enviada a Aira' })
    expect(props.onClose).toHaveBeenCalled()
  })

  it('jogador fora da sala recebe ao voltar; sala fechada não tem o item de mensagem', () => {
    abrir({ onMensagem: () => 'queued' })
    act(() => item('Enviar mensagem…').click())
    const campo = container.querySelector('textarea')
    act(() => {
      if (campo === null) return
      Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')?.set?.call(campo, 'Oi')
      campo.dispatchEvent(new Event('input', { bubbles: true }))
    })
    act(() => Array.from(container.querySelectorAll('button')).find((b) => b.textContent === 'Enviar')?.click())
    expect(useToastStore.getState().toasts.at(-1)?.text).toBe('Aira recebe a mensagem ao voltar')
    abrir({ onMensagem: undefined })
    expect(itens()).toEqual(['Congelar', ...DA_FICHA, ...DEPOIS])
  })

  it('dois jogadores no mesmo token: uma mensagem para cada, pelo nome', () => {
    abrir({ jogadores: [AIRA, { playerId: 'p-bia', name: 'Bia' }] })
    expect(itens()).toEqual(['Congelar', 'Mensagem para Aira…', 'Mensagem para Bia…', ...DA_FICHA, ...DEPOIS])
  })

  it('sem ficha ligada, o motivo fica escrito uma vez embaixo dos apagados, e "Ligar ficha" abre ali, pelo ponteiro e pelas setas', () => {
    const token = { id: 'aira-1', characterId: null, name: 'Aira', x: 32, y: 32, size: 1, image: null }
    act(() => useMapStore.getState().loadMap({ ...createEmptyMap('map_vale', 'Vale', 10, 10, 64), tokens: [token, { ...token, id: 'lobo', name: 'Lobo', x: 96 }] }))
    abrir()
    const motivos = () => Array.from(container.querySelectorAll('.lb-menusel__motivo')).map((p) => p.textContent)
    expect(motivos().filter((texto) => texto === 'Ligue uma ficha primeiro, em Ligar ficha.')).toHaveLength(1)
    for (const rotulo of ['Vida›', 'Condições›', 'Abrir ficha']) {
      expect(item(rotulo).getAttribute('aria-disabled')).toBe('true')
      expect(document.getElementById(item(rotulo).getAttribute('aria-describedby') ?? '')?.textContent).toBe('Ligue uma ficha primeiro, em Ligar ficha.')
    }

    const submenu = () => container.querySelector('[role="menu"][aria-label="Ligar ficha ao token"]')
    act(() => item('Ligar ficha›').click())
    expect(submenu()).not.toBeNull()
    abrir()
    act(() => item('Ligar ficha›').focus())
    act(() => void document.activeElement?.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true })))
    expect(submenu()).not.toBeNull()
  })

  it('Esc fecha sem mudar nada', () => {
    const props = abrir()
    act(() => item('Congelar').dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })))
    expect(props.onClose).toHaveBeenCalled()
    expect(props.onCongelar).not.toHaveBeenCalled()
  })

  describe('saindo, com o ComSaida em volta (como no App)', () => {
    beforeEach(() => {
      vi.useFakeTimers()
    })
    afterEach(() => {
      vi.useRealTimers()
    })

    /** O menu de verdade dentro do ComSaida: fechar o tira da árvore, e ele ainda sai em 120 ms. */
    function MenuComSaida({ onClose, onCongelar }: { onClose: () => void; onCongelar: (congelar: boolean) => void }) {
      const [aberto, setAberto] = useState(true)
      return (
        <ComSaida>
          {aberto && (
            <TokenContextMenu
              tokenId="aira-1"
              tokenName="Aira"
              x={40}
              y={60}
              congelado={false}
              onCongelar={onCongelar}
              jogadores={[AIRA]}
              onClose={() => {
                onClose()
                setAberto(false)
              }}
            />
          )}
        </ComSaida>
      )
    }
    const menu = () => container.querySelector<HTMLElement>('[role="menu"]')

    it('"Congelar" congela e fecha; o menu sai inerte, o clique fora não o fecha de novo, e ele some no fim da saída', () => {
      const onClose = vi.fn<() => void>()
      const onCongelar = vi.fn<(congelar: boolean) => void>()
      act(() => root.render(<MenuComSaida onClose={onClose} onCongelar={onCongelar} />))
      act(() => item('Congelar').click())
      expect(onCongelar).toHaveBeenCalledWith(true)
      expect(onClose).toHaveBeenCalledTimes(1)
      expect(menu()?.classList.contains('gr-sai')).toBe(true)
      expect(menu()?.hasAttribute('inert')).toBe(true)
      act(() => {
        document.body.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }))
      })
      expect(onClose).toHaveBeenCalledTimes(1)
      act(() => vi.advanceTimersByTime(SAIDA_DO_POP_MS))
      expect(menu()).toBeNull()
    })
  })
})
