/**
 * D9 (docs/design/transformacoes/PLANO.md, T1): o cartão único da técnica e da transformação. A forma montada diz o
 * que faz no quadro MECÂNICA, como a técnica, e não repete em texto o que as peças já dizem (a Ação, por exemplo);
 * sem imagem, o cartão não desenha o quadrado com a inicial: o texto usa a largura toda.
 */
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { kaelFera, SISTEMA_DO_LABORATORIO } from '../lib/laboratorio/personas.testkit'
import { FichaDePersonagem } from './FichaDePersonagem'

beforeAll(() => {
  Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', true)
})

let container: HTMLDivElement
let root: Root

beforeEach(() => {
  container = document.createElement('div')
  document.body.appendChild(container)
  root = createRoot(container)
})

afterEach(() => {
  act(() => root.unmount())
  container.remove()
})

/** A ficha do Kael Fera (o Urso montado, sem imagem) fora da edição, na aba Transformações. */
function cartaoDoUrso(): HTMLLIElement {
  act(() => {
    root.render(<FichaDePersonagem personagem={kaelFera.ficha} sistema={SISTEMA_DO_LABORATORIO} editando={false} onChange={() => {}} escolherImagem={async () => null} />)
  })
  const aba = Array.from(container.querySelectorAll<HTMLButtonElement>('[role="tab"]')).find((b) => b.textContent?.startsWith('Transformações'))
  if (aba === undefined) throw new Error('a aba Transformações não está na ficha')
  act(() => aba.click())
  const cartao = Array.from(container.querySelectorAll<HTMLLIElement>('li.lb-cartao')).find((li) => li.querySelector('.lb-cartao__nome')?.textContent === 'Urso')
  if (cartao === undefined) throw new Error('o cartão do Urso não está na aba')
  return cartao
}

describe('cartão único (D9)', () => {
  it('a forma montada mostra o quadro MECÂNICA e não repete a Ação em texto', () => {
    const cartao = cartaoDoUrso()
    expect(cartao.querySelector('.lb-mec--lida')).not.toBeNull()
    const rotulos = Array.from(cartao.querySelectorAll('.lb-cartao__linha dt')).map((dt) => dt.textContent)
    expect(rotulos).not.toContain('Ação:')
  })

  it('a forma sem imagem não desenha o quadrado com a inicial', () => {
    const cartao = cartaoDoUrso()
    expect(cartao.querySelector('.lb-cartao__imagem')).toBeNull()
  })
})
