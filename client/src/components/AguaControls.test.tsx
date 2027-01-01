import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { createEmptyMap } from '../lib/mapFactory'
import { useMapStore } from '../stores/mapStore'
import { useFerramentaDaAgua } from '../stores/ferramentaDaAgua'
import type { Agua } from '../types/map'
import { AguaControls } from './AguaControls'

/**
 * Painel da ferramenta Água (MAR MAIS FÁCIL, 13/11/2026): a forma do lago e do
 * mar (o rio é só à mão) e, na água escolhida, como mexer nela (o pincel de
 * areia é só do mar).
 */
let raiz: Root
let palco: HTMLDivElement

/** Só o obrigatório: sem cor pronta, ajustes, areia nem reto. */
const MAR: Agua = { id: 'mar', tipo: 'mar', pontos: [{ x: 0, y: 0 }, { x: 400, y: 0 }, { x: 400, y: 300 }], cor: '#2d5f8c' }
const LAGO: Agua = { ...MAR, id: 'lago', tipo: 'lago' }

beforeEach(() => {
  Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', true)
  palco = document.createElement('div')
  document.body.appendChild(palco)
  raiz = createRoot(palco)
  useMapStore.getState().loadMap({ ...createEmptyMap('m', 'M', 20, 20, 40), aguas: [MAR, LAGO] })
  useFerramentaDaAgua.setState({ tipo: 'rio', forma: 'mao', escolhida: null, pincel: null })
})

afterEach(() => {
  act(() => raiz.unmount())
  palco.remove()
})

/** O botão que só tem desenho diz o nome pelo rótulo. */
const nomeDo = (b: HTMLButtonElement): string => b.getAttribute('aria-label') ?? b.textContent ?? ''
const rotulos = (): string[] => Array.from(palco.querySelectorAll<HTMLButtonElement>('button[role="radio"]')).map(nomeDo)
const botao = (texto: string): HTMLButtonElement => {
  const achado = Array.from(palco.querySelectorAll<HTMLButtonElement>('button')).find((b) => nomeDo(b) === texto)
  if (achado === undefined) throw new Error(`sem o botão ${texto}`)
  return achado
}

describe('AguaControls', () => {
  it('as formas de toda ferramenta aparecem no lago e no mar; o rio tem à mão, ponto a ponto e círculo', () => {
    act(() => raiz.render(<AguaControls />))
    expect(rotulos()).toEqual(expect.arrayContaining(['À mão', 'Ponto a ponto']))
    expect(rotulos()).not.toContain('Retângulo')
    act(() => botao('Mar').click())
    expect(rotulos()).toEqual(expect.arrayContaining(['À mão', 'Retângulo', 'Círculo', 'Polígono', 'Pincel']))
    act(() => botao('Polígono').click())
    expect(useFerramentaDaAgua.getState().forma).toBe('pontos')
    expect(palco.textContent).toContain('dois cliques ou o primeiro canto fecham')
  })

  it('com um lago escolhido, as formas do próximo ficam à vista, uma vez só, e clicar numa larga o pincel dele sem soltá-lo', () => {
    const lago = (): boolean => useFerramentaDaAgua.getState().escolhida === 'lago'
    useFerramentaDaAgua.setState({ tipo: 'lago', escolhida: 'lago' })
    act(() => raiz.render(<AguaControls />))
    expect(palco.textContent).toContain('Fazer o próximo lago com')
    expect(rotulos().filter((r) => r === 'Retângulo')).toHaveLength(1)
    act(() => botao('Pincel de água').click())
    expect(botao('À mão').getAttribute('aria-checked'), 'o pincel da escolhida está na mão').toBe('false')
    act(() => botao('Retângulo').click())
    expect([useFerramentaDaAgua.getState().forma, useFerramentaDaAgua.getState().pincel, lago()]).toEqual(['retangulo', null, true])
    expect(botao('Bolinhas').getAttribute('aria-checked')).toBe('true')
  })

  it('no mar escolhido há pincel de água e de areia; no lago, só o de água', () => {
    act(() => useFerramentaDaAgua.getState().escolher('mar'))
    act(() => raiz.render(<AguaControls />))
    expect(rotulos()).toEqual(expect.arrayContaining(['Bolinhas', 'Pincel de água', 'Pincel de areia']))
    act(() => botao('Pincel de areia').click())
    expect(useFerramentaDaAgua.getState().pincel).toBe('areia')
    expect(rotulos()).toEqual(expect.arrayContaining(['Tirar areia', 'Pôr areia']))
    expect(palco.querySelector('#lb-agua-pincel-tamanho')).not.toBeNull()
    // Outra água escolhida volta às bolinhas; o lago não tem areia.
    act(() => useFerramentaDaAgua.getState().escolher('lago'))
    expect(useFerramentaDaAgua.getState().pincel).toBeNull()
    expect(rotulos()).not.toContain('Pincel de areia')
  })
})

describe('Águas desta cena (09/12/2026)', () => {
  const nivelDe = (id: string): Agua['nivel'] => useMapStore.getState().map.aguas?.find((a) => a.id === id)?.nivel
  /** O "Baixa | Alta" da água pelo nome, dentro da lista. */
  const opcao = (nome: string, texto: 'Baixa' | 'Alta'): HTMLButtonElement => {
    const lista = palco.querySelector('[aria-label="Águas desta cena"]')
    if (lista === null) throw new Error('sem a lista "Águas desta cena"')
    const rotulo = Array.from(lista.querySelectorAll('.lb-label')).find((r) => r.textContent === nome)
    if (rotulo === undefined) throw new Error(`a água ${nome} não está na lista`)
    const grupo = lista.querySelector(`[role="radiogroup"][aria-labelledby="${rotulo.id}"]`)
    const achado = Array.from(grupo?.querySelectorAll<HTMLButtonElement>('button') ?? []).find((b) => b.textContent === texto)
    if (achado === undefined) throw new Error(`sem o ${texto} de ${nome}`)
    return achado
  }

  it('lista só as águas do piso da tela; um clique troca o nível sem escolher a água, e cada troca é um passo do Ctrl+Z', () => {
    const NO_ANDAR: Agua = { ...LAGO, id: 'lago-de-cima', piso: 1 }
    useMapStore.getState().loadMap({ ...createEmptyMap('m', 'M', 20, 20, 40), aguas: [MAR, LAGO, NO_ANDAR] })
    act(() => raiz.render(<AguaControls />))
    act(() => opcao('Lago 1', 'Alta').click())
    expect(nivelDe('lago')).toBe('alta')
    expect(useFerramentaDaAgua.getState().escolhida, 'a troca não escolhe a água').toBeNull()
    expect(opcao('Lago 1', 'Alta').getAttribute('aria-checked')).toBe('true')
    act(() => opcao('Mar 1', 'Alta').click())
    expect(nivelDe('mar')).toBe('alta')
    // O lago do andar de cima tem o mesmo nome no piso dele, mas não está na lista do térreo.
    expect(palco.querySelectorAll('[aria-label="Águas desta cena"] [role="radiogroup"]').length).toBe(2)
    act(() => useMapStore.getState().undo())
    expect(nivelDe('mar')).toBeUndefined()
    expect(nivelDe('lago')).toBe('alta')
    act(() => useMapStore.getState().undo())
    expect(nivelDe('lago')).toBeUndefined()
  })

  it('com uma água escolhida, o painel mostra só ela, sem a lista das outras (dono, 09/12/2026)', () => {
    act(() => useFerramentaDaAgua.getState().escolher('lago'))
    act(() => raiz.render(<AguaControls />))
    expect(palco.querySelector('[aria-label="Águas desta cena"]')).toBeNull()
    expect(palco.querySelector('[aria-label^="Água escolhida"]')).not.toBeNull()
    act(() => useFerramentaDaAgua.getState().escolher(null))
    expect(palco.querySelector('[aria-label="Águas desta cena"]')).not.toBeNull()
  })
})
