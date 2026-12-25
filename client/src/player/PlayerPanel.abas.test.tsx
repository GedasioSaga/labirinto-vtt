/**
 * ABAS do painel do jogador. O Caderno saiu em 02/12/2026 (pedido do dono:
 * "pode tirar esse caderno, serve para nada"); "Minhas pistas" já morava na
 * aba Lugares (por lugar) desde 08/10/2026, e as notas seguem no mapa.
 */
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createEmptyMap } from '../lib/mapFactory'
import { createExploration } from '../lib/exploration'
import type { ClueEntry } from '../net/protocol'
import { DEFAULT_PLAYER_SETTINGS, PlayerPanel } from './PlayerPanel'
import { rememberPlace, type VisitedPlace } from './playerPlaces'
import { useVerbetesNaTela } from './verbetesNaTela'

const AS_20_30 = new Date(2026, 8, 22, 20, 30).getTime()

/** Dois lugares visitados: a taverna (l1, onde ele está) e o porão (l2). */
function lugares(): VisitedPlace[] {
  const exp = createExploration({ width: 500, height: 500, grid: 50 })
  return ['l1', 'l2'].reduce<VisitedPlace[]>((lista, id) => rememberPlace(lista, id, createEmptyMap(`m-${id}`, '', 10, 10, 50), exp, [], undefined), [])
}

function pista(id: string, title: string, place?: string): ClueEntry {
  return place === undefined ? { id, title, text: '', image: null, at: AS_20_30 } : { id, title, text: '', image: null, at: AS_20_30, place }
}

describe('PlayerPanel: abas Jogo e Lugares', () => {
  let container: HTMLDivElement
  let root: Root
  let onOpenClue: ReturnType<typeof vi.fn<(clueId: string) => void>>

  beforeEach(() => {
    Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', true)
    container = document.createElement('div')
    document.body.appendChild(container)
    root = createRoot(container)
    onOpenClue = vi.fn<(clueId: string) => void>()
  })

  afterEach(() => {
    act(() => root.unmount())
    container.remove()
    vi.unstubAllGlobals()
  })

  function render(clues: readonly ClueEntry[] = []): void {
    act(() =>
      root.render(
        <PlayerPanel
          characters={[{ id: 't1', name: 'Fábio' }]}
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
          places={lugares()}
          currentPlace="l1"
          placeNames={{ l2: 'Porão' }}
          clues={clues}
          onOpenClue={onOpenClue}
        />,
      ),
    )
  }

  function aba(nome: RegExp): HTMLButtonElement {
    const achada = Array.from(container.querySelectorAll<HTMLButtonElement>('[role="tab"]')).find((b) => nome.test(b.textContent ?? ''))
    if (!achada) throw new Error(`aba ${nome} não existe`)
    return achada
  }

  function painelAberto(): HTMLElement {
    const achado = container.querySelector<HTMLElement>('[role="tabpanel"]:not([hidden])')
    if (!achado) throw new Error('nenhuma aba à vista')
    return achado
  }

  function tecla(alvo: HTMLElement, key: string): void {
    act(() => {
      alvo.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true }))
    })
  }

  it('Minhas pistas foram para a aba Lugares, por lugar: onde ele está primeiro, depois os outros, depois "Outros lugares"', () => {
    render([pista('c1', 'Mapa do porão', 'l2'), pista('c2', 'Carta rasgada', 'l1'), pista('c3', 'Bilhete antigo')])
    act(() => aba(/Lugares/).click())
    const blocos = Array.from(painelAberto().querySelectorAll('.pp-place-clues'))
    expect(blocos.map((b) => b.querySelector('h3')?.textContent)).toEqual(['Lugar 1 · você está aqui', 'Porão', 'Outros lugares'])
    expect(blocos[0]?.textContent).toContain('Carta rasgada')
    expect(blocos[1]?.textContent).toContain('Mapa do porão')
    expect(blocos[2]?.textContent).toContain('Bilhete antigo')
    act(() => blocos[1]?.querySelector<HTMLButtonElement>('button')?.click())
    expect(onOpenClue).toHaveBeenCalledWith('c1')
  })

  it('sem pista nenhuma, a aba Lugares diz o que vai aparecer ali; com o que o mestre revelou, não diz que não há', () => {
    render()
    act(() => aba(/Lugares/).click())
    expect(painelAberto().textContent).toMatch(/Nenhuma pista ainda/)
    act(() => useVerbetesNaTela.setState({ verbetes: [{ id: 'vb-farol', nome: 'Farol inventado', texto: '' }] }))
    expect(painelAberto().textContent).toContain('Farol inventado')
    expect(painelAberto().textContent).not.toMatch(/Nenhuma pista ainda/)
    act(() => useVerbetesNaTela.setState({ verbetes: [] }))
  })

  it('o botão Painel não acende mais por recado: sem menção no chat, nenhum ponto', () => {
    render()
    expect(container.querySelector('.pp-unread')).toBeNull()
  })

  it('a aba de jogo é a padrão: o painel abre como sempre abriu', () => {
    render()
    expect(aba(/Jogo/).getAttribute('aria-selected')).toBe('true')
    expect(container.textContent).toContain('Meus personagens')
  })

  it('setas trocam de aba e só a aba ativa entra no Tab', () => {
    render()
    const jogo = aba(/Jogo/)
    act(() => jogo.focus())
    tecla(jogo, 'ArrowRight')
    expect(aba(/Lugares/).getAttribute('aria-selected')).toBe('true')
    expect(document.activeElement).toBe(aba(/Lugares/))
    expect(aba(/Jogo/).tabIndex).toBe(-1)
    expect(aba(/Lugares/).tabIndex).toBe(0)
    tecla(aba(/Lugares/), 'Home')
    expect(aba(/Jogo/).getAttribute('aria-selected')).toBe('true')
    expect(document.activeElement).toBe(aba(/Jogo/))
  })
})
