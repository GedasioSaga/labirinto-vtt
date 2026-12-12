import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

/**
 * CARACTERIZAÇÃO das ações de cena do editor (Fase 3 da arrumação,
 * docs/planos/arrumacao-2026-12/PLANO.md): "+ Nova cena", "Duplicar" e
 * "Apagar cena…" (com o Desfazer do aviso) pela lista Cenas do livro da mesa.
 */

vi.mock('../pixi/PixiCanvas', () => ({
  PixiCanvas: () => <div className="duble-do-canvas" />,
}))

const { default: App } = await import('../App')
const { useAdventureStore } = await import('../stores/adventureStore')
const { useSessionStore } = await import('../stores/sessionStore')
const { useToastStore } = await import('../stores/toastStore')

let container: HTMLDivElement
let root: Root

beforeEach(() => {
  Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', true)
  vi.spyOn(window, 'innerWidth', 'get').mockImplementation(() => 1440)
  window.localStorage.clear()
  container = document.createElement('div')
  document.body.appendChild(container)
  root = createRoot(container)
})

afterEach(() => {
  act(() => useSessionStore.getState().markSaved())
  act(() => useToastStore.setState({ toasts: [] }))
  act(() => root.unmount())
  container.remove()
  window.localStorage.clear()
  vi.restoreAllMocks()
})

function botao(nome: string, exato: boolean, dentro: ParentNode = container): HTMLButtonElement {
  const achado = [...dentro.querySelectorAll('button')].find((b) => {
    const texto = (b.textContent ?? '').trim()
    return exato ? texto === nome : texto.startsWith(nome)
  })
  if (!achado) throw new Error(`sem o botão "${nome}"`)
  return achado
}

/** As cenas da aventura, com um * na aberta. */
function cenas(): string[] {
  const { adventure, activeSceneId } = useAdventureStore.getState()
  return (adventure?.scenes ?? []).map((cena) => (cena.id === activeSceneId ? `*${cena.name}` : cena.name))
}

function avisos(): string[] {
  return useToastStore.getState().toasts.map((toast) => `${toast.kind}: ${toast.text}`)
}

async function acaoDaCena(nome: string, acao: string) {
  const livroDaMesa = container.querySelector<HTMLElement>('aside[aria-label="Livro da mesa"]') ?? container
  const mais = livroDaMesa.querySelector<HTMLButtonElement>(`button[aria-label="Mais ações de ${nome}"]`)
  if (mais === null) throw new Error(`sem o menu de ${nome}`)
  await act(async () => mais.click())
  await act(async () => botao(acao, true, document.body).click())
}

describe('App: as ações de cena pela lista Cenas', () => {
  it('nova cena, duplicar, apagar e desfazer o apagar', async () => {
    await act(async () => root.render(<App />))
    await act(async () => botao('Criar Mapas', false).click())
    await act(async () => botao('Criar mapa', true).click())
    act(() => useToastStore.setState({ toasts: [] }))
    const noInicio = cenas()
    await act(async () => botao('+ Nova cena', true).click())
    await act(async () => botao('Criar', true).click())
    const criada = cenas()
    await act(async () => acaoDaCena('Cena 2', 'Duplicar'))
    const duplicada = cenas()
    const copia = duplicada.find((nome) => nome !== 'Cena 2' && nome !== '*Cena 2' && !noInicio.includes(nome)) ?? ''
    await act(async () => acaoDaCena(copia.replace(/^\*/, ''), 'Apagar cena…'))
    await act(async () => botao('Apagar', true).click())
    const apagada = cenas()
    const avisoDoApagar = avisos()
    const desfazer = useToastStore.getState().toasts.at(-1)?.actions?.find((acao) => acao.label === 'Desfazer')
    act(() => desfazer?.run())
    expect({ noInicio, criada, duplicada, apagada, avisoDoApagar, depoisDoDesfazer: cenas(), avisosNoFim: avisos() }).toMatchSnapshot()
  })
})
