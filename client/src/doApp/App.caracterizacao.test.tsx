import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Drawing, MapData, Pin, Region, Token, Wall } from '../types/map'

/**
 * CARACTERIZAÇÃO do App antes de partir o arquivo (Fase 3 da arrumação,
 * docs/planos/arrumacao-2026-12/PLANO.md). Grava o que o editor monta hoje
 * (editor vazio, painel com um pino e com uma ficha, a pergunta de
 * alterações não salvas) para os pedaços saírem do `App.tsx` sem mudar nada.
 * Snapshot que muda aqui é comportamento que mudou: confira antes de aceitar.
 */

// O canvas de verdade precisa de WebGL.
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
  // Trabalho não salvo de um caso faria o "Criar mapa" do próximo perguntar antes.
  act(() => useSessionStore.getState().markSaved())
  act(() => root.unmount())
  container.remove()
  window.localStorage.clear()
})

function botao(nome: string, exato: boolean, dentro: ParentNode = container): HTMLButtonElement {
  const achado = [...dentro.querySelectorAll('button')].find((b) => {
    const texto = (b.textContent ?? '').trim()
    return exato ? texto === nome : texto.startsWith(nome)
  })
  if (!achado) throw new Error(`sem o botão "${nome}"`)
  return achado
}

/** O caminho do menu inicial, o mesmo do e2e (`e2e/helpers/enterEditor.ts`). */
async function abrirOEditor() {
  await act(async () => root.render(<App />))
  await act(async () => botao('Criar Mapas', false).click())
  await act(async () => botao('Criar mapa', true).click())
  if (container.querySelector('.duble-do-canvas') === null) throw new Error('o editor não abriu')
}

const PINO: Pin = { id: 'pino-c', x: 125, y: 175, kind: 'exclamacao', description: 'Um baú velho', image: null }
const FICHA: Token = { id: 'ficha-c', characterId: null, name: 'Guarda', x: 275, y: 225, size: 1, image: null }

function mapaDaCaracterizacao(): MapData {
  return { ...createEmptyMap('m-carac', 'Mapa da caracterização', 20, 15, 50), pins: [PINO], tokens: [FICHA] }
}

/** O mapa da caracterização, aberto e salvo (sem trabalho pendente). */
function abrirOMapa() {
  act(() => useMapStore.getState().loadMap(mapaDaCaracterizacao()))
  act(() => useSessionStore.getState().markSaved())
}

/** Id sorteado (a cena do "Criar mapa"): muda a cada execução, não é comportamento. */
const UUID = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/g
/** Id do `useId` do React: conta os ids de todos os casos anteriores, então muda quando um caso entra antes. */
const ID_DO_REACT = /_r_[0-9a-z]+_/g
/** Posição medida depois de um quadro (a placa da barra, a dica): depende do relógio do teste, não do App. */
const MEDIDOS_NO_QUADRO = '.lb-toolbar__placa, .lb-hint'

/** Uma tag por linha: o diff do snapshot aponta o trecho que mudou. */
function porLinha(elemento: Element | null | undefined): string {
  if (!elemento) return '(nada)'
  const copia = elemento.cloneNode(true)
  if (!(copia instanceof Element)) return '(nada)'
  for (const medido of copia.querySelectorAll(MEDIDOS_NO_QUADRO)) {
    medido.removeAttribute('style')
    medido.removeAttribute('data-posta')
  }
  return copia.outerHTML.replace(UUID, '<uuid>').replace(ID_DO_REACT, '<id>').split('><').join('>\n<')
}

const livroDoMestre = () => container.querySelector<HTMLElement>('aside[aria-label="Livro do mestre"]')

describe('App: caracterização antes de partir o arquivo', () => {
  it('o editor aberto monta o mesmo DOM', async () => {
    await abrirOEditor()
    abrirOMapa()
    expect(porLinha(container.querySelector('.lb-editor'))).toMatchSnapshot()
  })

  it('o livro do mestre com o pino selecionado', async () => {
    await abrirOEditor()
    abrirOMapa()
    act(() => useMapStore.getState().setSelectedPin(PINO.id))
    expect(porLinha(livroDoMestre())).toMatchSnapshot()
  })

  it('o livro do mestre com a ficha selecionada', async () => {
    await abrirOEditor()
    abrirOMapa()
    act(() => useMapStore.getState().setSelection([{ kind: 'token', id: FICHA.id }]))
    expect(porLinha(livroDoMestre())).toMatchSnapshot()
  })

  it('Ctrl+O com trabalho não salvo pergunta antes; Esc volta ao editor', async () => {
    await abrirOEditor()
    abrirOMapa()
    act(() => useMapStore.getState().addPin({ ...PINO, id: 'pino-novo', x: 325 }))
    await act(async () => {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'o', ctrlKey: true, bubbles: true }))
    })
    const caixa = document.body.querySelector<HTMLElement>('[role="alertdialog"]')
    expect(porLinha(caixa)).toMatchSnapshot()
    expect(document.activeElement?.textContent).toBe('Continuar editando')
    await act(async () => {
      caixa?.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
    })
    expect(document.body.querySelector('[role="alertdialog"]')).toBeNull()
  })

  it.each(['interrogacao', 'viagem', 'alavanca', 'minigame'] as const)('o livro do mestre com o pino "%s" selecionado', async (kind) => {
    await abrirOEditor()
    abrirOMapa()
    act(() => useMapStore.getState().addPin({ ...PINO, id: `pino-${kind}`, kind, x: 375 }))
    act(() => useMapStore.getState().setSelectedPin(`pino-${kind}`))
    expect(porLinha(livroDoMestre())).toMatchSnapshot()
  })

  it('o menu inicial e a escolha do tipo de mapa', async () => {
    await act(async () => root.render(<App />))
    expect(porLinha(container.firstElementChild)).toMatchSnapshot()
    await act(async () => botao('Criar Mapas', false).click())
    expect(porLinha(container.firstElementChild)).toMatchSnapshot()
  })

  /** Clica cada caixa de marcar do livro, uma a uma, e grava o que a store guardou depois de cada clique. */
  function clicarCadaCaixa(ler: () => unknown): string[] {
    const livro = livroDoMestre()
    if (livro === null) throw new Error('sem o livro do mestre')
    const rotulos = [...livro.querySelectorAll<HTMLInputElement>('input[type="checkbox"]')].map((caixa) => caixa.closest('label')?.textContent?.trim() ?? caixa.getAttribute('aria-label') ?? '?')
    return rotulos.map((rotulo, i) => {
      const caixa = livroDoMestre()?.querySelectorAll<HTMLInputElement>('input[type="checkbox"]')[i]
      if (caixa === undefined) return `${rotulo}: (sumiu)`
      act(() => caixa.click())
      return `${rotulo}: ${JSON.stringify(ler())}`
    })
  }

  const PAREDE: Wall = { id: 'parede-c', x1: 100, y1: 100, x2: 300, y2: 100, blocksLight: true, blocksMove: true, door: null }
  const PORTA: Wall = { ...PAREDE, id: 'porta-c', y1: 300, y2: 300, door: { open: false, locked: false, kind: 'normal' } }
  const REGIAO: Region = { id: 'regiao-c', points: [{ x: 100, y: 400 }, { x: 300, y: 400 }, { x: 300, y: 600 }], tag: '', fillColor: '#335577', fillPattern: 'solid', data: {} }
  const LINHA: Drawing = { id: 'linha-c', kind: 'line', x1: 400, y1: 100, x2: 600, y2: 200, color: '#aa3322', width: 3 }
  const TEXTO: Drawing = { id: 'texto-c', kind: 'text', x: 400, y: 400, text: 'Olá', color: '#112233', fontSize: 18 }

  function abrirComAsPecas() {
    act(() => useMapStore.getState().loadMap({ ...mapaDaCaracterizacao(), walls: [PAREDE, PORTA], regions: [REGIAO], drawings: [LINHA, TEXTO] }))
    act(() => useSessionStore.getState().markSaved())
  }

  it.each([
    ['parede', 'wall', PAREDE.id],
    ['porta', 'wall', PORTA.id],
    ['regiao', 'region', REGIAO.id],
    ['linha', 'drawing', LINHA.id],
    ['texto', 'drawing', TEXTO.id],
  ] as const)('o livro do mestre com a peça "%s" selecionada', async (_nome, kind, id) => {
    await abrirOEditor()
    abrirComAsPecas()
    act(() => useMapStore.getState().setSelection([{ kind, id }]))
    expect(porLinha(livroDoMestre())).toMatchSnapshot()
  })

  it.each(['wall', 'door', 'brush', 'line', 'rect', 'text', 'room', 'region', 'light', 'stair', 'floor'] as const)('o livro do mestre com a ferramenta "%s" armada', async (tool) => {
    await abrirOEditor()
    abrirComAsPecas()
    act(() => useMapStore.getState().setActiveTool(tool))
    expect(porLinha(livroDoMestre())).toMatchSnapshot()
  })

  it.each([PAREDE.id, PORTA.id])('cada caixa de marcar da parede "%s" muda a store como antes', async (id) => {
    await abrirOEditor()
    abrirComAsPecas()
    act(() => useMapStore.getState().setSelection([{ kind: 'wall', id }]))
    expect(clicarCadaCaixa(() => useMapStore.getState().map.walls)).toMatchSnapshot()
  })

  it.each([REGIAO.id, LINHA.id])('cada caixa de marcar da peça "%s" muda a store como antes', async (id) => {
    await abrirOEditor()
    abrirComAsPecas()
    act(() => useMapStore.getState().setSelection([{ kind: id === REGIAO.id ? 'region' : 'drawing', id }]))
    expect(clicarCadaCaixa(() => ({ regions: useMapStore.getState().map.regions, drawings: useMapStore.getState().map.drawings }))).toMatchSnapshot()
  })

  it('a configuração da cena aberta', async () => {
    await abrirOEditor()
    abrirOMapa()
    const configurar = container.querySelector<HTMLButtonElement>('button[aria-label^="Configurar "]')
    if (configurar === null) throw new Error('sem o botão Configurar da cena')
    await act(async () => configurar.click())
    expect(porLinha(document.body.querySelector('.lb-cena-config'))).toMatchSnapshot()
  })
})
