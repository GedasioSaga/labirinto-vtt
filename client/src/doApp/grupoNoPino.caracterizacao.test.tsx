import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { HostBridge } from '../net/hostBridge'
import type { MapData, Pin, Token } from '../types/map'
import type { ContextoDoPainelDoPino } from './painelDoPino'

/**
 * CARACTERIZAÇÃO do "Reunir o grupo aqui" e do "Mostrar agora a…" do painel
 * do pino (Fase 3 da arrumação): sem sala nada acontece; com a sala aberta, a
 * ficha do jogador anda para perto do pino e o cartão abre na tela dele, com
 * os avisos de sempre. Prende isso antes de as duas ações saírem do `App.tsx`.
 */

vi.mock('../pixi/PixiCanvas', () => ({
  PixiCanvas: () => <div className="duble-do-canvas" />,
}))

const tauri = vi.hoisted(() => ({ ligado: false }))
vi.mock('@tauri-apps/api/core', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@tauri-apps/api/core')>()),
  isTauri: () => tauri.ligado,
}))
const SALA = { code: 'MESA42', urls: ['http://192.168.0.7:1420/player.html'], qrSvg: '<svg xmlns="http://www.w3.org/2000/svg"></svg>' }
const JOGADORES = [{ clientId: 'c1', playerId: 'p1', name: 'Ana', status: 'playing', connected: true, tokenIds: ['ficha-g'], visionRadius: 6, visionFactor: 1 }]
const anotado = vi.hoisted((): { chamadas: string[]; criada: boolean } => ({ chamadas: [], criada: false }))
function ponteDeMentira(): HostBridge {
  const conhecidas: Record<string, unknown> = {
    start: async () => SALA,
    stop: async () => undefined,
    tableKey: () => 'chave-da-mesa',
    players: () => JOGADORES,
    showPin: (playerId: string, pinId: string) => {
      anotado.chamadas.push(`showPin(${playerId}, ${pinId})`)
      return true
    },
    sendPlayer: (...args: unknown[]) => {
      anotado.chamadas.push(`sendPlayer(${JSON.stringify(args)})`)
      return true
    },
  }
  const ponte: object = new Proxy({}, { get: (_alvo, chave) => (typeof chave === 'string' && chave in conhecidas ? conhecidas[chave] : () => undefined) })
  return ponte as HostBridge // dublê de teste: o Proxy responde qualquer método da ponte
}
vi.mock('../net/hostBridge', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../net/hostBridge')>()),
  createHostBridge: () => {
    anotado.criada = true
    return ponteDeMentira()
  },
}))
/** O contexto que o painel do pino recebeu no último render: é por ele que as duas ações chegam ao painel. */
const doPino = vi.hoisted((): { ctx: ContextoDoPainelDoPino | null } => ({ ctx: null }))
vi.mock('./painelDoPino', async (importOriginal) => {
  const original = await importOriginal<typeof import('./painelDoPino')>()
  return {
    ...original,
    propsDoPino: (ctx: ContextoDoPainelDoPino) => {
      doPino.ctx = ctx
      return original.propsDoPino(ctx)
    },
  }
})

const { default: App } = await import('../App')
const { createEmptyMap } = await import('../lib/mapFactory')
const { useMapStore } = await import('../stores/mapStore')
const { useSessionStore } = await import('../stores/sessionStore')
const { useToastStore } = await import('../stores/toastStore')

let container: HTMLDivElement
let root: Root

beforeEach(() => {
  Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', true)
  tauri.ligado = false
  anotado.chamadas = []
  anotado.criada = false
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

const PINO: Pin = { id: 'pino-g', x: 725, y: 525, kind: 'exclamacao', description: 'Ponto de encontro', image: null }
const FICHA: Token = { id: 'ficha-g', characterId: null, name: 'Ana', x: 125, y: 125, size: 1, image: null }

function contexto(): ContextoDoPainelDoPino {
  if (doPino.ctx === null) throw new Error('o painel do pino não recebeu o contexto')
  return doPino.ctx
}

describe('App: reunir o grupo e mostrar o pino agora', () => {
  it('sem sala nada acontece; com ela, a ficha anda até o pino e o cartão abre, com os avisos de sempre', async () => {
    await act(async () => root.render(<App />))
    await act(async () => botao('Criar Mapas', false)?.click())
    await act(async () => botao('Criar mapa', true)?.click())
    const mapa: MapData = { ...createEmptyMap('m-grupo', 'Mapa do grupo', 20, 15, 50), pins: [PINO], tokens: [FICHA] }
    act(() => useMapStore.getState().loadMap(mapa))
    act(() => useSessionStore.getState().markSaved())
    act(() => useToastStore.setState({ toasts: [] }))
    act(() => contexto().handleGather(PINO.id, ['p1']))
    act(() => contexto().handleShowPinNow(PINO.id, 'p1'))
    const semSala = { ficha: useMapStore.getState().map.tokens.find((t) => t.id === FICHA.id), avisos: useToastStore.getState().toasts.map((t) => t.text), chamadas: [...anotado.chamadas] }
    tauri.ligado = true
    await act(async () => root.render(<App />))
    const livroDaMesa = container.querySelector<HTMLElement>('aside[aria-label="Livro da mesa"]')
    const topo = livroDaMesa?.querySelector<HTMLElement>('.gr-pagina__topo') ?? container
    await act(async () => botao('Abrir mesa online', true, topo)?.click())
    if (!anotado.criada) throw new Error('a ponte da sala não foi criada')
    act(() => useToastStore.setState({ toasts: [] }))
    act(() => contexto().handleGather(PINO.id, ['p1']))
    act(() => contexto().handleGather('pino-que-nao-existe', ['p1']))
    act(() => contexto().handleShowPinNow(PINO.id, 'p1'))
    const ficha = useMapStore.getState().map.tokens.find((t) => t.id === FICHA.id)
    const comSala = { ficha: ficha === undefined ? null : { x: ficha.x, y: ficha.y }, avisos: useToastStore.getState().toasts.map((t) => t.text), chamadas: [...anotado.chamadas] }
    expect({ semSala, comSala }).toMatchSnapshot()
  })
})
