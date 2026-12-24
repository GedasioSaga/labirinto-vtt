import { act, useState } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { DoorState, Wall } from '../types/map'
import { useMapStore } from '../stores/mapStore'
import { DoorContextMenu } from './DoorContextMenu'
import { ComSaida } from './grimorio/ComSaida'
import { SAIDA_DO_POP_MS } from './grimorio/comum'

/**
 * Clique direito na porta: Abrir/Fechar e Trancar/Destrancar sem trocar de
 * ferramenta nem ir ao painel. Destrancar custava 4-5 gestos (Selecionar,
 * clicar na porta, achar o interruptor, voltar à ferramenta).
 */
const TRANCADA: DoorState = { open: false, locked: true, kind: 'normal' }
const porta = (door: DoorState): Wall => ({ id: 'porta', x1: 100, y1: 0, x2: 150, y2: 0, blocksLight: true, blocksMove: true, door })

const portaNoMapa = (): DoorState | null | undefined => useMapStore.getState().map.walls.find((w) => w.id === 'porta')?.door

describe('DoorContextMenu', () => {
  let container: HTMLDivElement
  let root: Root

  beforeEach(() => {
    Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', true)
    container = document.createElement('div')
    document.body.appendChild(container)
    root = createRoot(container)
    useMapStore.setState({
      map: { ...useMapStore.getState().map, walls: [porta(TRANCADA)] },
      past: [],
      future: [],
    })
  })

  afterEach(() => {
    act(() => root.unmount())
    container.remove()
  })

  const abrir = (onClose: () => void) => act(() => root.render(<DoorContextMenu wallId="porta" x={40} y={60} onClose={onClose} />))
  const itens = (): HTMLButtonElement[] => Array.from(container.querySelectorAll<HTMLButtonElement>('[role="menuitem"]'))
  const item = (nome: string): HTMLButtonElement | undefined => itens().find((el) => el.textContent === nome)

  it('porta trancada: oferece Abrir, Destrancar e Não deixar espiar, com o foco já no primeiro item', () => {
    abrir(() => {})
    expect(container.querySelector('[role="menu"]')?.getAttribute('aria-label')).toBe('Porta')
    expect(itens().map((el) => el.textContent)).toEqual(['Abrir', 'Destrancar', 'Não deixar espiar'])
    expect(document.activeElement).toBe(itens()[0])
  })

  it('Destrancar muda a porta (um passo do desfazer) e fecha o menu', () => {
    const onClose = vi.fn<() => void>()
    abrir(onClose)
    act(() => item('Destrancar')?.click())
    expect(portaNoMapa()).toEqual({ ...TRANCADA, locked: false })
    expect(useMapStore.getState().past).toHaveLength(1)
    expect(onClose).toHaveBeenCalledTimes(1)
  })

  it('Esc fecha sem mudar nada', () => {
    const onClose = vi.fn<() => void>()
    const antes = useMapStore.getState().map
    abrir(onClose)
    act(() => {
      itens()[0].dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
    })
    expect(onClose).toHaveBeenCalledTimes(1)
    expect(useMapStore.getState().map).toBe(antes)
    expect(useMapStore.getState().past).toHaveLength(0)
  })

  it('porta aberta: Fechar fecha; o espiar fica parado e diz por quê; Trancar numa aberta tranca e fecha junto', () => {
    useMapStore.setState({ map: { ...useMapStore.getState().map, walls: [porta({ ...TRANCADA, open: true, locked: false })] } })
    abrir(() => {})
    expect(itens().map((el) => el.textContent)).toEqual(['Fechar', 'Trancar', 'Não deixar espiar'])
    const espiar = item('Não deixar espiar')
    expect(espiar?.getAttribute('aria-disabled')).toBe('true')
    expect(document.getElementById(espiar?.getAttribute('aria-describedby') ?? '')?.textContent).toBe('Só com a porta fechada: aberta, o jogador já vê o outro lado.')
    act(() => espiar?.click())
    expect(portaNoMapa()).toEqual({ ...TRANCADA, open: true, locked: false })
    act(() => item('Trancar')?.click())
    expect(portaNoMapa()).toEqual({ ...TRANCADA, open: false, locked: true })
  })

  it('Não deixar espiar marca a porta (um passo do desfazer) e fecha; marcada, o item vira Deixar espiar', () => {
    const onClose = vi.fn<() => void>()
    abrir(onClose)
    act(() => item('Não deixar espiar')?.click())
    expect(portaNoMapa()).toEqual({ ...TRANCADA, semEspiar: true })
    expect(useMapStore.getState().past).toHaveLength(1)
    expect(onClose).toHaveBeenCalledTimes(1)
    // O `onClose` de mentira não desmonta: o menu relê a porta do store.
    expect(itens().map((el) => el.textContent)).toEqual(['Abrir', 'Destrancar', 'Deixar espiar'])
    act(() => item('Deixar espiar')?.click())
    expect(portaNoMapa()).toEqual(TRANCADA)
  })

  it('porta secreta: sem o item de espiar (para o jogador é parede)', () => {
    useMapStore.setState({ map: { ...useMapStore.getState().map, walls: [porta({ ...TRANCADA, secret: true })] } })
    abrir(() => {})
    expect(itens().map((el) => el.textContent)).toEqual(['Abrir', 'Destrancar'])
  })

  it('setas andam entre os itens, com volta', () => {
    abrir(() => {})
    const [primeiro, segundo, terceiro] = itens()
    act(() => {
      primeiro.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }))
    })
    expect(document.activeElement).toBe(segundo)
    act(() => {
      segundo.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }))
    })
    expect(document.activeElement).toBe(terceiro)
    act(() => {
      terceiro.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }))
    })
    expect(document.activeElement).toBe(primeiro)
  })

  it('porta que sumiu do mapa (Ctrl+Z por baixo do menu) fecha o menu', () => {
    const onClose = vi.fn<() => void>()
    abrir(onClose)
    act(() => useMapStore.setState({ map: { ...useMapStore.getState().map, walls: [] } }))
    expect(onClose).toHaveBeenCalled()
    expect(itens()).toHaveLength(0)
  })

  describe('saindo, com o ComSaida em volta (como no PixiCanvas)', () => {
    beforeEach(() => {
      vi.useFakeTimers()
    })
    afterEach(() => {
      vi.useRealTimers()
    })

    /** O menu de verdade dentro do ComSaida: fechar o tira da árvore, e ele ainda sai em 120 ms. */
    function MenuComSaida({ onClose }: { onClose: () => void }) {
      const [aberto, setAberto] = useState(true)
      return (
        <ComSaida>
          {aberto && (
            <DoorContextMenu
              wallId="porta"
              x={40}
              y={60}
              onClose={() => {
                onClose()
                setAberto(false)
              }}
            />
          )}
        </ComSaida>
      )
    }
    const montar = (onClose: () => void) => act(() => root.render(<MenuComSaida onClose={onClose} />))
    const menu = () => container.querySelector<HTMLElement>('[role="menu"]')
    const clicarFora = () =>
      act(() => {
        document.body.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }))
      })

    it('"Abrir" abre a porta, e o menu que sai ainda diz "Abrir" (não vira "Fechar" no meio), inerte, até o fim da saída', () => {
      useMapStore.setState({ map: { ...useMapStore.getState().map, walls: [porta({ ...TRANCADA, locked: false })] } })
      const onClose = vi.fn<() => void>()
      montar(onClose)
      act(() => item('Abrir')?.click())
      expect(portaNoMapa()?.open).toBe(true)
      expect(onClose).toHaveBeenCalledTimes(1)
      expect(menu()?.classList.contains('gr-sai')).toBe(true)
      expect(menu()?.hasAttribute('inert')).toBe(true)
      expect(itens().map((el) => el.textContent)).toEqual(['Abrir', 'Trancar', 'Não deixar espiar'])
      act(() => vi.advanceTimersByTime(SAIDA_DO_POP_MS - 1))
      expect(menu()).not.toBeNull()
      act(() => vi.advanceTimersByTime(1))
      expect(menu()).toBeNull()
    })

    it('o clique fora durante a saída não fecha o menu de novo', () => {
      const onClose = vi.fn<() => void>()
      montar(onClose)
      act(() => item('Destrancar')?.click())
      expect(onClose).toHaveBeenCalledTimes(1)
      clicarFora()
      expect(onClose).toHaveBeenCalledTimes(1)
    })

    it('a porta que some por baixo (Ctrl+Z) fecha o menu uma vez só, mesmo com a saída em volta', () => {
      const onClose = vi.fn<() => void>()
      montar(onClose)
      act(() => useMapStore.setState({ map: { ...useMapStore.getState().map, walls: [] } }))
      act(() => vi.advanceTimersByTime(SAIDA_DO_POP_MS))
      expect(onClose).toHaveBeenCalledTimes(1)
      expect(menu()).toBeNull()
    })
  })
})
