/**
 * O AVISO VELHO DA FECHADURA DO MESTRE (pedido de 02/12/2026): os dois cliques na porta sem ficha encostada avisam
 * "Encoste uma ficha na porta para tentar abrir."; com a ficha encostada, o minigame abre. O aviso de antes não pode
 * ficar por cima da moldura, e fechar a moldura não o traz de volta.
 */
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createEmptyMap } from '../../lib/mapFactory'
import { TEXTO_SEM_FICHA_ENCOSTADA } from '../../net/fechaduraDoMestre'
import { useFechaduraDoMestreStore } from '../../stores/fechaduraDoMestreStore'
import { useMapStore } from '../../stores/mapStore'
import { useToastStore } from '../../stores/toastStore'
import type { MapData, Token, Wall } from '../../types/map'
import { FechaduraDoMestre } from './FechaduraDoMestre'

const PORTA: Wall = {
  id: 'w-porta',
  x1: 400,
  y1: 200,
  x2: 400,
  y2: 250,
  blocksLight: true,
  blocksMove: true,
  door: { open: false, locked: true, kind: 'normal', fechadura: { tipo: 'lockpick', dificuldade: 'facil', quebra: false } },
}

function ficha(x: number): Token {
  return { id: 'tok-v', characterId: null, name: 'Vincent G.', x, y: 225, size: 1, image: null }
}

function mapa(fichaX: number): MapData {
  return { ...createEmptyMap('m-fech', 'Fechadura', 16, 10, 50), walls: [PORTA], tokens: [ficha(fichaX)] }
}

const avisosDeEncostar = (): number => useToastStore.getState().toasts.filter((t) => t.text === TEXTO_SEM_FICHA_ENCOSTADA).length
const moldura = (): HTMLElement | null => document.querySelector<HTMLElement>('[role="dialog"]')

describe('FechaduraDoMestre: o aviso de encostar a ficha sai quando o minigame abre', () => {
  let container: HTMLDivElement
  let root: Root

  beforeEach(() => {
    Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', true)
    vi.stubGlobal('matchMedia', (query: string) => ({ matches: false, media: query, addEventListener: () => {}, removeEventListener: () => {} }))
    useToastStore.setState({ toasts: [] })
    container = document.createElement('div')
    document.body.appendChild(container)
    root = createRoot(container)
    act(() => root.render(<FechaduraDoMestre />))
  })

  afterEach(() => {
    act(() => root.unmount())
    container.remove()
    vi.unstubAllGlobals()
    useToastStore.setState({ toasts: [] })
  })

  it('sem ficha encostada avisa; encostada, a moldura abre sem o aviso, e fechar não o traz de volta', () => {
    act(() => useMapStore.setState({ map: mapa(525) }))
    act(() => useFechaduraDoMestreStore.getState().pedir(PORTA.id))
    expect(avisosDeEncostar()).toBe(1)
    expect(moldura()).toBeNull()

    act(() => useMapStore.setState({ map: mapa(425) }))
    act(() => useFechaduraDoMestreStore.getState().pedir(PORTA.id))
    expect(moldura()).not.toBeNull()
    expect(avisosDeEncostar()).toBe(0)

    const fechar = Array.from(moldura()?.querySelectorAll<HTMLButtonElement>('button') ?? []).find((b) => b.textContent === 'Fechar' || b.textContent === 'Desistir')
    if (fechar === undefined) throw new Error('a moldura sem o botão de fechar')
    act(() => fechar.click())
    expect(moldura()).toBeNull()
    expect(avisosDeEncostar()).toBe(0)
  })
})
