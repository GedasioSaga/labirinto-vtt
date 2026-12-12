import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { MapData, Pin, Region } from '../types/map'

/**
 * CARACTERIZAÇÃO do desfazer pelo teclado e dos controles deslizantes do
 * painel (Fase 3 da arrumação, docs/planos/arrumacao-2026-12/PLANO.md): o
 * arrasto de um deslizante vira UM passo do Ctrl+Z, e o Ctrl+Z no meio do
 * arrasto (antes da inatividade fechar o passo) desfaz o arrasto inteiro.
 */

vi.mock('../pixi/PixiCanvas', () => ({
  PixiCanvas: () => <div className="duble-do-canvas" />,
}))

const { default: App } = await import('../App')
const { createEmptyMap } = await import('../lib/mapFactory')
const { useMapStore } = await import('../stores/mapStore')
const { useSessionStore } = await import('../stores/sessionStore')

let container: HTMLDivElement
let root: Root

beforeEach(() => {
  Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', true)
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
})

function botao(nome: string, exato: boolean): HTMLButtonElement {
  const achado = [...container.querySelectorAll('button')].find((b) => {
    const texto = (b.textContent ?? '').trim()
    return exato ? texto === nome : texto.startsWith(nome)
  })
  if (!achado) throw new Error(`sem o botão "${nome}"`)
  return achado
}

const PINO: Pin = { id: 'pino-d', x: 125, y: 175, kind: 'exclamacao', description: 'Um baú velho', image: null }
const REGIAO: Region = { id: 'regiao-d', points: [{ x: 100, y: 400 }, { x: 300, y: 400 }, { x: 300, y: 600 }], tag: '', fillColor: '#335577', fillPattern: 'solid', data: {} }

async function abrirOEditor() {
  await act(async () => root.render(<App />))
  await act(async () => botao('Criar Mapas', false).click())
  await act(async () => botao('Criar mapa', true).click())
  const mapa: MapData = { ...createEmptyMap('m-desfazer', 'Mapa do desfazer', 20, 15, 50), regions: [REGIAO] }
  act(() => useMapStore.getState().loadMap(mapa))
  act(() => useSessionStore.getState().markSaved())
}

function tecla(key: string, extra: KeyboardEventInit = {}) {
  act(() => {
    window.dispatchEvent(new KeyboardEvent('keydown', { key, ctrlKey: true, bubbles: true, ...extra }))
  })
}

function mover(deslizante: HTMLInputElement, valor: string) {
  const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set
  act(() => {
    setter?.call(deslizante, valor)
    deslizante.dispatchEvent(new Event('input', { bubbles: true }))
  })
}

const pinos = () => useMapStore.getState().map.pins.map((pin) => pin.id)
const regiao = () => useMapStore.getState().map.regions.find((r) => r.id === REGIAO.id)

describe('App: desfazer pelo teclado', () => {
  it('Ctrl+Z desfaz, Ctrl+Shift+Z e Ctrl+Y refazem', async () => {
    await abrirOEditor()
    act(() => useMapStore.getState().addPin(PINO))
    const depoisDoPino = pinos()
    tecla('z')
    const desfeito = pinos()
    tecla('z', { shiftKey: true })
    const refeito = pinos()
    tecla('z')
    tecla('y')
    expect({ depoisDoPino, desfeito, refeito, peloY: pinos() }).toEqual({
      depoisDoPino: [PINO.id],
      desfeito: [],
      refeito: [PINO.id],
      peloY: [PINO.id],
    })
  })

  it('Ctrl+K leva o cursor à busca dos objetos do mapa; fora do editor não faz nada', async () => {
    await act(async () => root.render(<App />))
    tecla('k')
    const noMenu = document.activeElement?.tagName ?? null
    await abrirOEditor()
    tecla('k')
    await act(async () => new Promise((pronto) => setTimeout(pronto, 0)))
    const foco = document.activeElement
    expect({
      noMenu,
      tag: foco?.tagName,
      tipo: foco?.getAttribute('type'),
      rotulo: foco?.getAttribute('aria-label') ?? foco?.getAttribute('placeholder'),
    }).toMatchSnapshot()
  })

  it('o arrasto de um deslizante do painel é um passo só, e o Ctrl+Z no meio dele desfaz o arrasto inteiro', async () => {
    await abrirOEditor()
    act(() => useMapStore.getState().setSelection([{ kind: 'region', id: REGIAO.id }]))
    const livro = container.querySelector<HTMLElement>('aside[aria-label="Livro do mestre"]')
    const deslizante = livro?.querySelector<HTMLInputElement>('input[type="range"]')
    if (deslizante === null || deslizante === undefined) throw new Error('sem deslizante no painel da região')
    const antes = regiao()
    const passosAntes = useMapStore.getState().past.length
    const inicial = Number(deslizante.value)
    const passo = Number(deslizante.step || '1')
    mover(deslizante, String(inicial + passo))
    mover(deslizante, String(inicial + 2 * passo))
    const noArrasto = regiao()
    const passosNoArrasto = useMapStore.getState().past.length
    tecla('z')
    expect({
      rotulo: deslizante.getAttribute('aria-label') ?? deslizante.id,
      mudouNoArrasto: JSON.stringify(noArrasto) !== JSON.stringify(antes),
      passosNoArrasto: passosNoArrasto - passosAntes,
      voltouAoDeAntes: JSON.stringify(regiao()) === JSON.stringify(antes),
      passosDepois: useMapStore.getState().past.length - passosAntes,
    }).toMatchSnapshot()
    tecla('y')
    expect(JSON.stringify(regiao())).toBe(JSON.stringify(noArrasto))
  })
})
