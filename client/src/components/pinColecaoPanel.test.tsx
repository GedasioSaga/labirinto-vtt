/// <reference types="vite/client" />
/**
 * COLEÇÃO DE PISTAS do lado do mestre, pela costura inteira que o `App.tsx`
 * monta: pino aberto → `pinColecaoPanel` → `FichaDoPino` → `PinColecaoControls`
 * → pino no mapa. Os testes de `PinColecaoControls` provam o componente
 * sozinho; este quebra se a peça sair da `FichaDoPino` ou se o `App.tsx`
 * deixar de entregá-la.
 */
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import livroSource from '../doApp/livroDoMestreNoEditor.tsx?raw'
import painelDoPinoSource from '../doApp/painelDoPino.ts?raw'
import { createEmptyMap } from '../lib/mapFactory'
import { useMapStore } from '../stores/mapStore'
import type { Pin, PinColecao } from '../types/map'
import { FichaDoPino } from './livro/FichaDoPino'
import { pinColecaoPanel } from './pinColecaoPanel'

const FOTO = 'data:image/png;base64,QklMSEVURQ=='
const LETREIRO: PinColecao = { nome: 'Letreiro', parte: 2, total: 3 }

function pino(id: string, description: string, image: string | null = null, colecao?: PinColecao): Pin {
  const pin: Pin = { id, x: 100, y: 100, kind: 'exclamacao', description, image }
  if (colecao !== undefined) pin.colecao = colecao
  return pin
}

function pinoNoMapa(id: string): Pin {
  const achado = useMapStore.getState().map.pins.find((p) => p.id === id)
  if (achado === undefined) throw new Error(`pino ${id} sumiu do mapa`)
  return achado
}

let container: HTMLDivElement
let root: Root

beforeEach(() => {
  Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', true)
  container = document.createElement('div')
  document.body.appendChild(container)
  root = createRoot(container)
})

afterEach(() => {
  act(() => root.unmount())
  container.remove()
})

/** O painel do pino como o `App.tsx` o monta, lendo o pino atual do mapa. */
function renderPainel(pinId: string): void {
  const pin = pinoNoMapa(pinId)
  const pins = useMapStore.getState().map.pins
  act(() =>
    root.render(
      <FichaDoPino
        pinId={pin.id}
        kind={pin.kind}
        onKindChange={vi.fn()}
        description={pin.description}
        onDescriptionChange={vi.fn()}
        locked={false}
        onLockedChange={vi.fn()}
        marco={false}
        onMarcoChange={vi.fn()}
        lerDePerto={null}
        onLerDePertoChange={vi.fn()}
        iconChoice={null}
        image={pin.image}
        onChooseImage={vi.fn()}
        onImageBlob={vi.fn()}
        onClearImage={vi.fn()}
        quemVe={null}
        colecao={pinColecaoPanel(pin, pins)}
      />,
    ),
  )
}

function botao(texto: string): HTMLButtonElement {
  const achado = [...container.querySelectorAll<HTMLButtonElement>('button')].find((b) => b.textContent?.trim() === texto)
  if (achado === undefined) throw new Error(`sem o botão "${texto}" na ficha do pino`)
  return achado
}

/** "+ Adicionar ao pino" > "Peça de coleção": o menu dos recursos da ficha do pino. */
function porAPeca(): void {
  act(() => botao('Adicionar ao pino').click())
  const item = [...document.querySelectorAll<HTMLButtonElement>('[role="menuitem"]')].find((i) => i.textContent?.includes('Peça de coleção'))
  if (item === undefined) throw new Error('sem "Peça de coleção" no menu')
  act(() => item.click())
}

function dica(): string | null | undefined {
  return container.querySelector('.lb-travel__hint')?.textContent
}

describe('painel do pino: a peça de coleção chega ao mapa', () => {
  it('"+ Adicionar ao pino" > "Peça de coleção" grava a peça no pino do mapa; as outras coleções da cena viram sugestão; "Tirar do pino" apaga', () => {
    useMapStore.getState().loadMap({ ...createEmptyMap('m1', '', 10, 10, 50), pins: [pino('a', 'Letra A'), pino('b', 'Letra B', null, { nome: 'Mapa de Drenagem', parte: 1, total: 4 })] })
    renderPainel('a')
    porAPeca()
    expect(pinoNoMapa('a').colecao).toEqual({ nome: '', parte: 1, total: 2 })
    renderPainel('a')
    expect([...container.querySelectorAll('datalist option')].map((o) => o.getAttribute('value'))).toEqual(['Mapa de Drenagem'])
    act(() => botao('Tirar do pino').click())
    expect(pinoNoMapa('a').colecao).toBeUndefined()
  })

  it('pino com texto, ou só com foto: a peça conta e o painel promete a casa', () => {
    useMapStore.getState().loadMap({ ...createEmptyMap('m1', '', 10, 10, 50), pins: [pino('texto', 'Letra A', null, LETREIRO), pino('foto', '', FOTO, LETREIRO)] })
    renderPainel('texto')
    expect(dica()).toBe('Quem lê esta peça ganha a casa 2 de “Letreiro” no Caderno.')
    renderPainel('foto')
    expect(dica()).toBe('Quem lê esta peça ganha a casa 2 de “Letreiro” no Caderno.')
  })

  it('pino sem texto e sem foto que o jogador receba (vazio, ou foto em caminho de disco): o painel avisa que a peça não conta', () => {
    useMapStore.getState().loadMap({ ...createEmptyMap('m1', '', 10, 10, 50), pins: [pino('vazio', '   ', null, LETREIRO), pino('disco', '', 'C:/fotos/letra.png', LETREIRO)] })
    renderPainel('vazio')
    expect(dica()).toBe('Sem texto nem imagem, ninguém lê este pino: a peça não conta.')
    renderPainel('disco')
    expect(dica()).toBe('Sem texto nem imagem, ninguém lê este pino: a peça não conta.')
  })
})

describe('o editor entrega a peça ao painel do pino', () => {
  it('o livro do mestre monta pin={propsDoPino(…)}, e propsDoPino passa colecao: pinColecaoPanel(selectedPin, map.pins)', () => {
    expect(livroSource).toContain('pin={propsDoPino({')
    const inicio = painelDoPinoSource.indexOf('export function propsDoPino(')
    expect(inicio).toBeGreaterThan(-1)
    const fim = painelDoPinoSource.indexOf('\nexport ', inicio)
    const blocoDoPino = painelDoPinoSource.slice(inicio, fim === -1 ? undefined : fim)
    expect(blocoDoPino).toMatch(/\bcolecao:\s*selectedPin\s*\?\s*pinColecaoPanel\(selectedPin,\s*map\.pins\)\s*:\s*null/)
  })
})
