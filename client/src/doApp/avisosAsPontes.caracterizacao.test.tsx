import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { HostBridge } from '../net/hostBridge'
import type { MapData } from '../types/map'

/**
 * CARACTERIZAÇÃO dos avisos que o App manda à ponte da sala (Fase 3 da
 * arrumação): cada store que muda (mapa, aventura, RPG, condições, laser,
 * ruído) chama os mesmos métodos da ponte, na mesma ordem, e fechar o editor
 * para a sala. Prende isso antes de os efeitos saírem do `App.tsx`.
 */

vi.mock('../pixi/PixiCanvas', () => ({
  PixiCanvas: () => <div className="duble-do-canvas" />,
}))

/* A sala só existe no app (Tauri): liga o `isTauri` depois de o editor montar, como no `ponteDaSala.caracterizacao.test.tsx`. */
const tauri = vi.hoisted(() => ({ ligado: false }))
vi.mock('@tauri-apps/api/core', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@tauri-apps/api/core')>()),
  isTauri: () => tauri.ligado,
}))
const SALA = { code: 'MESA42', urls: ['http://192.168.0.7:1420/player.html'], qrSvg: '<svg xmlns="http://www.w3.org/2000/svg"></svg>' }
const chamadas = vi.hoisted((): { lista: string[]; criada: boolean } => ({ lista: [], criada: false }))
/** Os métodos que o render lê a toda hora: não são aviso, ficam fora da lista. */
const LEITURAS = new Set(['tokenVisionRadii', 'vistoPelosJogadores', 'players', 'activeAlarm', 'tableKey', 'then'])
function ponteQueAnota(): HostBridge {
  const conhecidas: Record<string, unknown> = { start: async () => SALA, tableKey: () => 'chave-da-mesa' }
  const ponte: object = new Proxy(
    {},
    {
      get: (_alvo, chave) => {
        if (typeof chave !== 'string') return undefined
        if (chave in conhecidas) return conhecidas[chave]
        return (...args: unknown[]) => {
          if (!LEITURAS.has(chave)) chamadas.lista.push(`${chave}(${args.map((arg) => (typeof arg === 'function' ? 'função' : JSON.stringify(arg) ?? 'undefined')).join(', ')})`)
          return chave === 'stop' ? Promise.resolve() : undefined
        }
      },
    },
  )
  return ponte as HostBridge // dublê de teste: o Proxy responde qualquer método da ponte e anota a chamada
}
vi.mock('../net/hostBridge', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../net/hostBridge')>()),
  createHostBridge: () => {
    chamadas.criada = true
    return ponteQueAnota()
  },
}))

const { default: App } = await import('../App')
const { createEmptyMap } = await import('../lib/mapFactory')
const { useMapStore } = await import('../stores/mapStore')
const { useSessionStore } = await import('../stores/sessionStore')
const { useNoiseStore } = await import('../stores/noiseStore')
const { useLaserStore } = await import('../stores/laserStore')
const { useRpgStore } = await import('../stores/rpgStore')
const { useCondicoesPropriasStore } = await import('../stores/condicoesPropriasStore')
const { useAdventureStore } = await import('../stores/adventureStore')

let container: HTMLDivElement
let root: Root

beforeEach(() => {
  Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', true)
  tauri.ligado = false
  chamadas.lista = []
  chamadas.criada = false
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

async function abrirASala() {
  await act(async () => root.render(<App />))
  await act(async () => botao('Criar Mapas', false)?.click())
  await act(async () => botao('Criar mapa', true)?.click())
  const mapa: MapData = createEmptyMap('m-avisos', 'Mapa dos avisos', 20, 15, 50)
  act(() => useMapStore.getState().loadMap(mapa))
  act(() => useSessionStore.getState().markSaved())
  tauri.ligado = true
  await act(async () => root.render(<App />))
  const livroDaMesa = container.querySelector<HTMLElement>('aside[aria-label="Livro da mesa"]')
  const topo = livroDaMesa?.querySelector<HTMLElement>('.gr-pagina__topo') ?? container
  await act(async () => botao('Abrir mesa online', true, topo)?.click())
  if (!chamadas.criada) throw new Error('a ponte da sala não foi criada')
}

/** O que a ponte ouviu durante `fazer`. */
function ouvido(fazer: () => void): string[] {
  chamadas.lista = []
  act(fazer)
  return [...chamadas.lista]
}

describe('App: os avisos às pontes', () => {
  it('cada store que muda avisa a ponte da sala como antes; Escape desarma o ruído; fechar o editor para a sala', async () => {
    await abrirASala()
    const registro: Record<string, string[]> = {
      'pino novo': ouvido(() => useMapStore.getState().addPin({ id: 'pino-a', x: 125, y: 175, kind: 'exclamacao', description: 'Baú', image: null })),
      desfazer: ouvido(() => useMapStore.getState().undo()),
      refazer: ouvido(() => useMapStore.getState().redo()),
      'biblioteca de RPG': ouvido(() => useRpgStore.setState({ biblioteca: { ...useRpgStore.getState().biblioteca } })),
      'condições criadas': ouvido(() => useCondicoesPropriasStore.setState({ catalogo: [...useCondicoesPropriasStore.getState().catalogo] })),
      'período noite': ouvido(() => useAdventureStore.getState().setPeriodo('noite')),
      'laser desenhando e solto': ouvido(() => {
        useLaserStore.setState({ drawing: true })
        useLaserStore.setState({ drawing: false })
      }),
    }
    expect(registro).toMatchSnapshot()

    // Escape desarma o ruído fora de campo de texto; dentro dele, não.
    act(() => useNoiseStore.getState().setArmed(true))
    const campo = document.createElement('input')
    container.appendChild(campo)
    act(() => {
      campo.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
    })
    expect(useNoiseStore.getState().armed).toBe(true)
    act(() => {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
    })
    expect(useNoiseStore.getState().armed).toBe(false)

    // Fechar o editor para a sala.
    chamadas.lista = []
    act(() => root.unmount())
    root = createRoot(container)
    expect(chamadas.lista.filter((chamada) => chamada.startsWith('stop('))).toEqual(['stop()'])
  })
})
