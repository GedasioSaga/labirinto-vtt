import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { andarDoNome } from '../lib/stairTravel'
import { PisoHud } from './PisoHud'
import { TemaDoAmbienteControls } from './TemaDoAmbienteControls'

/**
 * O ANDAR DA CENA NO NOME DO PISO (08/12/2026). A cena que a escada cria
 * (`createFloorFromStair`) é um andar inteiro: "Casa – subsolo 1". O piso 0
 * dela não é o térreo, e o "Tema do Térreo" de Configurar > Ambiente e a barra
 * dos andares diziam que era. O nome soma o andar da cena ao piso; o dado não muda.
 */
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

function rotulos(): string[] {
  return [...container.querySelectorAll('button, select')].map((el) => el.getAttribute('aria-label') ?? '')
}

describe('o andar da cena criada pela escada', () => {
  it('o piso 0 da cena "– subsolo 1" se chama 1º subsolo no tema e na barra dos andares', () => {
    const andarDaCena = andarDoNome('Casa – subsolo 1').andar
    expect(andarDaCena).toBe(-1)
    const andar = { piso: 0, andarDaCena, emTodos: true, onUsarEmTodos: () => undefined }
    act(() => root.render(<TemaDoAmbienteControls tema={undefined} onTemaChange={() => undefined} andar={andar} />))
    expect(container.textContent).toContain('Tema do 1º subsolo')
    expect(container.textContent).not.toContain('Térreo')

    act(() => root.render(<PisoHud piso={0} andarDaCena={andarDaCena} onPisoChange={() => undefined} />))
    expect(container.querySelector('.lb-pisohud__value')?.textContent).toBe('1º subsolo')
    expect(rotulos()).toEqual(expect.arrayContaining(['Tema do 1º subsolo', 'Editar o 2º subsolo', 'Editar o térreo']))
    // Na cena comum (sem o andar no nome), o de sempre.
    act(() => root.render(<PisoHud piso={0} onPisoChange={() => undefined} />))
    expect(container.querySelector('.lb-pisohud__value')?.textContent).toBe('Térreo')
  })
})
