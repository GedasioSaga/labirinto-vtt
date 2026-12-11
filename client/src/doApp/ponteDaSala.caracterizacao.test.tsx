import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { HostBridge, HostBridgeDeps } from '../net/hostBridge'
import type { MapData, Token } from '../types/map'

/**
 * CARACTERIZAÇÃO da ponte da sala que o App monta (Fase 3 da arrumação,
 * docs/planos/arrumacao-2026-12/PLANO.md): o que o "Abrir mesa online" entrega
 * ao `createHostBridge`. Prende a lista de ligações (na ordem, porque os
 * espalhamentos podem sobrepor nomes) e o efeito de algumas delas, para o
 * bloco sair do `App.tsx` sem mudar nada.
 */

vi.mock('../pixi/PixiCanvas', () => ({
  PixiCanvas: () => <div className="duble-do-canvas" />,
}))

/* A sala só existe no app (Tauri): liga o `isTauri` depois de o editor montar, como no `App.colunaDireita.test.tsx`. */
const tauri = vi.hoisted(() => ({ ligado: false }))
vi.mock('@tauri-apps/api/core', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@tauri-apps/api/core')>()),
  isTauri: () => tauri.ligado,
}))
const SALA = { code: 'MESA42', urls: ['http://192.168.0.7:1420/player.html'], qrSvg: '<svg xmlns="http://www.w3.org/2000/svg"></svg>' }
const recebido = vi.hoisted((): { deps: HostBridgeDeps | null } => ({ deps: null }))
function ponteDeMentira(): HostBridge {
  const conhecidas: Record<string, unknown> = { start: async () => SALA, stop: async () => undefined, tableKey: () => 'chave-da-mesa' }
  const ponte: object = new Proxy({}, { get: (_alvo, chave) => (typeof chave === 'string' && chave in conhecidas ? conhecidas[chave] : () => undefined) })
  return ponte as HostBridge // dublê de teste: o Proxy responde qualquer método da ponte
}
vi.mock('../net/hostBridge', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../net/hostBridge')>()),
  createHostBridge: (deps: HostBridgeDeps) => {
    recebido.deps = deps
    return ponteDeMentira()
  },
}))

const { default: App } = await import('../App')
const { createEmptyMap } = await import('../lib/mapFactory')
const { useMapStore } = await import('../stores/mapStore')
const { useSessionStore } = await import('../stores/sessionStore')
const { useToastStore } = await import('../stores/toastStore')
const { useLivroDaMesaStore } = await import('../stores/livroDaMesaStore')
const { useNoiseStore } = await import('../stores/noiseStore')
const { useLaserStore } = await import('../stores/laserStore')

let container: HTMLDivElement
let root: Root

beforeEach(() => {
  Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', true)
  tauri.ligado = false
  recebido.deps = null
  vi.spyOn(window, 'innerWidth', 'get').mockImplementation(() => 1440)
  window.localStorage.clear()
  container = document.createElement('div')
  document.body.appendChild(container)
  root = createRoot(container)
})

afterEach(() => {
  act(() => useSessionStore.getState().markSaved())
  act(() => root.unmount())
  container.remove()
  window.localStorage.clear()
  vi.restoreAllMocks()
})

function botao(nome: string, exato: boolean, dentro: ParentNode = container): HTMLButtonElement | undefined {
  return [...dentro.querySelectorAll('button')].find((b) => {
    const texto = (b.textContent ?? '').trim()
    return exato ? texto === nome : texto.startsWith(nome)
  })
}

const FICHA: Token = { id: 'ficha-p', characterId: null, name: 'Guarda', x: 275, y: 225, size: 1, image: null }

async function abrirASala(): Promise<HostBridgeDeps> {
  await act(async () => root.render(<App />))
  await act(async () => botao('Criar Mapas', false)?.click())
  await act(async () => botao('Criar mapa', true)?.click())
  const mapa: MapData = { ...createEmptyMap('m-ponte', 'Mapa da ponte', 20, 15, 50), tokens: [FICHA] }
  act(() => useMapStore.getState().loadMap(mapa))
  act(() => useSessionStore.getState().markSaved())
  tauri.ligado = true
  await act(async () => root.render(<App />))
  const livroDaMesa = container.querySelector<HTMLElement>('aside[aria-label="Livro da mesa"]')
  const topo = livroDaMesa?.querySelector<HTMLElement>('.gr-pagina__topo') ?? container
  await act(async () => botao('Abrir mesa online', true, topo)?.click())
  if (recebido.deps === null) throw new Error('a ponte da sala não foi criada')
  return recebido.deps
}

describe('App: a ponte da sala', () => {
  it('entrega ao createHostBridge as mesmas ligações, na mesma ordem', async () => {
    const deps = await abrirASala()
    expect(Object.keys(deps)).toMatchSnapshot()
  })

  it('as ligações leem e escrevem nas stores de sempre', async () => {
    const deps = await abrirASala()
    expect(deps.getMap()).toBe(useMapStore.getState().map)
    expect(deps.getBatalha?.('cena-x')).toBe(false)
    expect(deps.getPeriodo?.()).toMatchInlineSnapshot(`"dia"`)
    act(() => deps.onEsbarrouNaParede?.('Ana', true))
    act(() => deps.onEsbarrouNaParede?.('Bia', false))
    const textos = useToastStore.getState().toasts.map((toast) => toast.text)
    expect(textos).toContain('Ana esbarrou na parede invisível')
    expect(textos).toContain('Bia esbarrou numa parede que ainda estava na névoa')
    act(() => deps.removeToken?.(FICHA.id))
    expect(useMapStore.getState().map.tokens.some((t) => t.id === FICHA.id)).toBe(false)
  })

  it('o chat sem sala convida a abrir; abrir pelo convite vai ao Grupo; fechar a sala limpa o que a sessão deixou', async () => {
    await act(async () => root.render(<App />))
    await act(async () => botao('Criar Mapas', false)?.click())
    await act(async () => botao('Criar mapa', true)?.click())
    tauri.ligado = true
    await act(async () => root.render(<App />))
    act(() => useLivroDaMesaStore.getState().abrirPagina('chat'))
    const convite = container.querySelector<HTMLElement>('section[aria-label="Chat dos jogadores"]')
    expect(convite?.textContent).toMatchSnapshot()
    const abrir = convite === null ? undefined : botao('Abrir mesa online', false, convite)
    if (abrir === undefined) throw new Error('sem o convite para abrir a mesa')
    await act(async () => abrir.click())
    expect(useLivroDaMesaStore.getState().pagina).toBe('grupo')
    const livroDaMesa = () => container.querySelector<HTMLElement>('aside[aria-label="Livro da mesa"]')
    expect(livroDaMesa()?.textContent).toContain(SALA.code)
    act(() => {
      useNoiseStore.getState().setArmed(true)
      useLaserStore.getState().setToggled(true)
    })
    act(() => livroDaMesa()?.querySelector<HTMLButtonElement>('button[aria-label="Mais da mesa online"]')?.click())
    await act(async () => botao('Fechar mesa online…', true, document.body)?.click())
    const confirmar = botao('Fechar mesa online', true, document.querySelector('[role="alertdialog"]') ?? container)
    await act(async () => confirmar?.click())
    expect({ ruido: useNoiseStore.getState().armed, laser: useLaserStore.getState().toggled, codigo: livroDaMesa()?.textContent?.includes(SALA.code) }).toEqual({
      ruido: false,
      laser: false,
      codigo: false,
    })
  })
})
