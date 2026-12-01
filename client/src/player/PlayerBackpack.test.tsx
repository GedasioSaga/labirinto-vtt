import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { CarriedItem } from '../types/map'
import { PlayerBackpack } from './PlayerBackpack'

/**
 * "Comigo" em GRADE DE ÍCONES (pedido do dono, 01/12/2026): um quadradinho por
 * item com o desenho e a quantidade no canto; itens iguais viram um só, com a
 * soma; tocar mostra o nome e as ações embaixo da grade. Some o "Dar item"
 * repetido em cada linha.
 */

const COLEGAS = [
  { tokenId: 'carla', name: 'Carla' },
  { tokenId: 'bruno', name: 'Bruno' },
]

describe('Comigo em grade', () => {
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

  const quadrados = (): HTMLButtonElement[] => [...container.querySelectorAll<HTMLButtonElement>('[role="gridcell"] button')]
  const quadrado = (inicio: string): HTMLButtonElement => {
    const achado = quadrados().find((b) => b.textContent?.startsWith(inicio) === true)
    if (achado === undefined) throw new Error(`sem quadrado "${inicio}" em: ${quadrados().map((b) => b.textContent).join(' / ')}`)
    return achado
  }
  const botao = (texto: string): HTMLButtonElement => {
    const achado = [...container.querySelectorAll('button')].find((b) => b.textContent === texto || b.getAttribute('aria-label') === texto)
    if (achado === undefined) throw new Error(`sem botão "${texto}" em: ${container.textContent ?? ''}`)
    return achado
  }
  const tecla = (alvo: Element, key: string): void => {
    act(() => {
      alvo.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }))
    })
  }

  it('itens iguais viram um quadrado com a soma, sem "Dar item" repetido; o "Dar a…" do grupo passa UM e a pilha vai inteira', () => {
    const onGive = vi.fn()
    const itens: CarriedItem[] = [
      { id: 'ouro1', nome: 'Barra de Ouro', itemId: 'ouro' },
      { id: 'bala', nome: 'Bala de Prata', itemId: 'prata', quantidade: 19, empilhavel: true },
      { id: 'ouro2', nome: 'Barra de Ouro', itemId: 'ouro' },
      { id: 'chave', nome: 'Chave do Calabouço' },
    ]
    act(() => root.render(<PlayerBackpack items={itens} colleagues={COLEGAS} onGive={onGive} />))

    // Três quadrados: as duas barras são um só, com o 2 no canto; a pilha mostra o 19.
    expect(quadrados()).toHaveLength(3)
    expect(quadrado('Barra de Ouro').textContent).toBe('Barra de Ouro, 2 unidades2')
    expect(quadrado('Bala de Prata').textContent).toBe('Bala de Prata, 19 unidades19')
    // Nenhuma ação antes de escolher: os 8 "Dar item" de antes sumiram.
    expect([...container.querySelectorAll('button')].some((b) => /^Dar /.test(b.textContent ?? ''))).toBe(false)

    act(() => quadrado('Barra de Ouro').click())
    expect(quadrado('Barra de Ouro').closest('[role="gridcell"]')?.getAttribute('aria-selected')).toBe('true')
    const detalhe = container.querySelector('[role="group"]')
    expect(detalhe?.getAttribute('aria-label')).toBe('Barra de Ouro')
    expect(detalhe?.textContent).toContain('×2')
    act(() => botao('Dar a…').click())
    act(() => botao('Carla').click())
    expect(onGive.mock.calls).toEqual([['ouro1', 'carla']])

    act(() => quadrado('Bala de Prata').click())
    act(() => botao('Dar a…').click())
    act(() => botao('Bruno').click())
    expect(onGive.mock.calls).toEqual([
      ['ouro1', 'carla'],
      ['bala', 'bruno'],
    ])
  })

  it('teclado: as setas andam na grade com uma parada só do Tab, Enter escolhe e leva às ações, Esc volta ao quadrado', () => {
    const itens: CarriedItem[] = ['Boomerang', 'Tocha', 'Rosa Fúnebre', 'Faca', 'Corda', 'Mapa'].map((nome, i) => ({ id: `i${i}`, nome }))
    act(() => root.render(<PlayerBackpack items={itens} colleagues={[]} onGive={vi.fn()} />))
    const paradas = () => quadrados().filter((b) => b.tabIndex === 0)
    expect(paradas().map((b) => b.textContent)).toEqual(['Boomerang'])

    const primeiro = quadrado('Boomerang')
    act(() => primeiro.focus())
    tecla(primeiro, 'ArrowRight')
    expect(document.activeElement).toBe(quadrado('Tocha'))
    tecla(quadrado('Tocha'), 'ArrowLeft')
    tecla(quadrado('Boomerang'), 'ArrowDown')
    // Quatro por fileira: embaixo do Boomerang está a Corda.
    expect(document.activeElement).toBe(quadrado('Corda'))
    expect(paradas().map((b) => b.textContent)).toEqual(['Corda'])
    // Andar não escolhe: o detalhe só abre no Enter.
    expect(container.querySelector('[role="group"]')).toBeNull()

    tecla(quadrado('Corda'), 'Enter')
    expect(quadrado('Corda').closest('[role="gridcell"]')?.getAttribute('aria-selected')).toBe('true')
    expect(container.querySelector('[role="group"]')?.getAttribute('aria-label')).toBe('Corda')
    expect(document.activeElement).toBe(botao('Dar a…'))

    act(() => botao('Dar a…').click())
    expect(container.textContent).toContain('Ninguém encostado em você.')
    tecla(botao('Dar a…'), 'Escape')
    expect(container.textContent).not.toContain('Ninguém encostado em você.')
    tecla(botao('Dar a…'), 'Escape')
    expect(container.querySelector('[role="group"]')).toBeNull()
    expect(document.activeElement).toBe(quadrado('Corda'))
  })
})
