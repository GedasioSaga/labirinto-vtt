import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Pin } from '../types/map'

/**
 * CARACTERIZAÇÃO do abrir, salvar e exportar do editor (Fase 3 da arrumação,
 * docs/planos/arrumacao-2026-12/PLANO.md). Fora do app desktop todo disco
 * falha, e o que o mestre vê nessa falha (os avisos, a pergunta de trabalho
 * não salvo que fica aberta, o erro dentro da janela de exportar) prende os
 * caminhos do menu Arquivo, do Ctrl+S e do "Voltar ao início" antes de o bloco
 * sair do `App.tsx`.
 */

vi.mock('../pixi/PixiCanvas', () => ({
  PixiCanvas: () => <div className="duble-do-canvas" />,
}))

const { default: App } = await import('../App')
const { useMapStore } = await import('../stores/mapStore')
const { useSessionStore } = await import('../stores/sessionStore')
const { useToastStore } = await import('../stores/toastStore')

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
  act(() => useToastStore.setState({ toasts: [] }))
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

async function esperarODisco() {
  for (let vez = 0; vez < 5; vez++) await act(async () => new Promise((pronto) => setTimeout(pronto, 0)))
}

async function abrirOEditor() {
  await act(async () => root.render(<App />))
  await act(async () => botao('Criar Mapas', false).click())
  await act(async () => botao('Criar mapa', true).click())
  if (container.querySelector('.duble-do-canvas') === null) throw new Error('o editor não abriu')
  act(() => useToastStore.setState({ toasts: [] }))
}

/** Os avisos na tela, com o tipo, e esvazia a pilha para o próximo passo. */
function avisos(): string[] {
  const lidos = useToastStore.getState().toasts.map((toast) => `${toast.kind}: ${toast.text}`)
  act(() => useToastStore.setState({ toasts: [] }))
  return lidos
}

async function itemDoArquivo(nome: string) {
  const gatilho = container.querySelector<HTMLButtonElement>('button[aria-label="Arquivo"]')
  if (gatilho === null) throw new Error('sem o menu Arquivo')
  act(() => gatilho.click())
  const item = [...document.querySelectorAll<HTMLButtonElement>('[role="menuitem"]')].find((b) => b.textContent === nome)
  if (!item) throw new Error(`sem o item "${nome}"`)
  await act(async () => item.click())
  await esperarODisco()
}

const PINO: Pin = { id: 'pino-a', x: 125, y: 175, kind: 'exclamacao', description: 'Um baú velho', image: null }
const pergunta = () => document.body.querySelector<HTMLElement>('[role="alertdialog"]')

describe('App: abrir, salvar e exportar fora do app', () => {
  it('cada item do menu Arquivo avisa o que aconteceu', async () => {
    await abrirOEditor()
    const vistos: Record<string, string[]> = {}
    for (const nome of ['Abrir…', 'Importar mapa (pasta)…', 'Exportar mapa (pasta)…', 'Importar imagem de fundo…']) {
      await itemDoArquivo(nome)
      vistos[nome] = avisos()
    }
    expect(vistos).toMatchSnapshot()
    expect(pergunta()).toBeNull()
  })

  it('Exportar imagem sem o canvas pronto: o erro fica dentro da janela', async () => {
    await abrirOEditor()
    await itemDoArquivo('Exportar imagem (PNG)…')
    const janela = document.body.querySelector<HTMLElement>('[role="dialog"]')
    expect(janela?.textContent).toContain('Exportar imagem')
    await act(async () => botao('Exportar PNG', true, document.body).click())
    await esperarODisco()
    expect(document.body.querySelector<HTMLElement>('[role="dialog"]')?.textContent).toMatchSnapshot()
    expect(avisos()).toEqual([])
  })

  it('Ctrl+S salva (e avisa a falha); Ctrl+O com trabalho pendente pergunta, e Salvar que falha deixa a pergunta aberta', async () => {
    await abrirOEditor()
    await act(async () => {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 's', ctrlKey: true, bubbles: true }))
    })
    await esperarODisco()
    const doCtrlS = avisos()
    act(() => useMapStore.getState().addPin(PINO))
    await act(async () => {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'o', ctrlKey: true, bubbles: true }))
    })
    const caixa = pergunta()
    if (caixa === null) throw new Error('sem a pergunta')
    await act(async () => caixa.querySelector<HTMLButtonElement>('.lb-btn--primary')?.click())
    await esperarODisco()
    const doSalvarEContinuar = avisos()
    const seguiuAberta = pergunta() !== null
    await act(async () => pergunta()?.querySelector<HTMLButtonElement>('.lb-btn--danger')?.click())
    await esperarODisco()
    expect({ doCtrlS, doSalvarEContinuar, seguiuAberta, doDescartar: avisos(), perguntaDepois: pergunta() !== null }).toMatchSnapshot()
  })

  it('Voltar ao início: sem trabalho vai direto; com trabalho pergunta, e Descartar vai ao menu', async () => {
    await abrirOEditor()
    await itemDoArquivo('Voltar ao início')
    const foiDireto = container.querySelector('.duble-do-canvas') === null
    await act(async () => botao('Criar Mapas', false).click())
    await act(async () => botao('Criar mapa', true).click())
    act(() => useMapStore.getState().addPin(PINO))
    await itemDoArquivo('Voltar ao início')
    const perguntou = pergunta()?.textContent ?? null
    await act(async () => pergunta()?.querySelector<HTMLButtonElement>('.lb-btn--danger')?.click())
    await esperarODisco()
    expect({ foiDireto, perguntou, noMenu: container.querySelector('.duble-do-canvas') === null, avisos: avisos() }).toMatchSnapshot()
  })
})
