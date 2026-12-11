/**
 * O AVISO DE "ABERTO SÓ PARA LEITURA" na pilha de avisos do App (Fase 2,
 * item 3): a aventura aberta de formato mais novo marca a store
 * (`ligarSoLeituraDaMesa`, como o App liga na montagem), e a pilha mostra a
 * frase pronta como instrução. Dispensar esconde enquanto a marca durar.
 */
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import type { Adventure } from '../lib/adventure'
import { useAdventureStore } from '../stores/adventureStore'
import { ligarSoLeituraDaMesa } from '../stores/soLeituraDaMesa'
import { useSoLeituraStore } from '../stores/soLeituraStore'
import { useToastStore } from '../stores/toastStore'
import { useAvisosDeSoLeitura } from './avisosDeSoLeitura'
import { Toast } from './Toast'

/** A pilha como o App a monta (`toastStack`). */
function PilhaDoApp() {
  const toasts = useToastStore((state) => state.toasts)
  const dismiss = useToastStore((state) => state.dismiss)
  const pilha = useAvisosDeSoLeitura(toasts, dismiss)
  return <Toast toasts={pilha.toasts} onDismiss={pilha.onDismiss} />
}

/** Gravada por um app mais novo (formato 99; esta versão conhece o 1). */
const AVENTURA_NOVA: Adventure = { version: 99, id: 'adv_nova', name: 'Ilha', startSceneId: 's_ilha', scenes: [{ id: 's_ilha', name: 'Ilha', file: 'map.json' }] }

let container: HTMLDivElement
let root: Root
let desligar: () => void

const visiveis = (): HTMLElement[] => Array.from(container.querySelectorAll<HTMLElement>('.gr-torrada:not(.gr-sai)'))

beforeEach(() => {
  Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', true)
  useSoLeituraStore.setState({ arquivos: {} })
  useToastStore.setState({ toasts: [] })
  useAdventureStore.getState().reset()
  desligar = ligarSoLeituraDaMesa()
  container = document.createElement('div')
  document.body.appendChild(container)
  root = createRoot(container)
  act(() => root.render(<PilhaDoApp />))
})

afterEach(() => {
  act(() => root.unmount())
  container.remove()
  desligar()
})

describe('aviso de só leitura na pilha de avisos', () => {
  it('aventura de formato mais novo: o aviso aparece como instrução; dispensado, some enquanto a marca durar e volta quando ela volta', () => {
    expect(visiveis()).toEqual([])
    act(() => useAdventureStore.setState({ adventure: AVENTURA_NOVA }))
    const [aviso] = visiveis()
    expect(aviso?.getAttribute('role')).toBe('alert')
    expect(aviso?.textContent).toContain('versão mais nova do app (formato 99')

    act(() => aviso?.querySelector<HTMLButtonElement>('button[aria-label="Dispensar aviso"]')?.click())
    expect(visiveis()).toEqual([])
    expect(useSoLeituraStore.getState().arquivos.aventura?.motivo).toEqual({ tipo: 'formato-mais-novo', formato: 99 })

    // A aventura fecha (a marca sai) e abre de novo: o aviso volta.
    act(() => useAdventureStore.getState().reset())
    act(() => useAdventureStore.setState({ adventure: AVENTURA_NOVA }))
    expect(visiveis().map((torrada) => torrada.textContent ?? '')).toEqual([expect.stringContaining('versão mais nova')])
  })
})
