import { act, useState } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, it } from 'vitest'
import type { TecnicaDBT } from '../../../lib/dbt/modelo'
import { ValoresAMaoDaTecnica } from './ValoresAMaoDaTecnica'

/**
 * B25 (28/12/2026): em "Valores à mão", apagar o último número fechava a parte aberta embaixo do cursor. Quem abre e
 * fecha é a pessoa; o número só diz como o bloco nasce.
 */

const EM_BRANCO: TecnicaDBT = {
  id: 'tec-1',
  nome: 'Onda',
  rank: 'E',
  tipo: 'ki',
  atributo: 'int',
  rotulos: [],
  alcance: '',
  descricao: '',
  ativa: false,
  especial: null,
  efeitoDaFaixa: 'dano',
  kiManual: null,
  danoManual: null,
}

function Editor() {
  const [tecnica, setTecnica] = useState(EM_BRANCO)
  return <ValoresAMaoDaTecnica tecnica={tecnica} onTrocar={(mudanca) => setTecnica((antes) => ({ ...antes, ...mudanca }))} />
}

let raiz: HTMLDivElement
let root: Root

beforeEach(() => {
  Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', true)
  raiz = document.createElement('div')
  document.body.appendChild(raiz)
  root = createRoot(raiz)
})

afterEach(() => {
  act(() => root.unmount())
  raiz.remove()
})

function digitar(campo: HTMLInputElement, texto: string) {
  const porValor = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set
  act(() => {
    porValor?.call(campo, texto)
    campo.dispatchEvent(new Event('input', { bubbles: true }))
  })
}

it('apagar o último número deixa a parte aberta, no Ki e na faixa de dano', () => {
  act(() => root.render(<Editor />))
  const bloco = raiz.querySelector('details')
  if (bloco === null) throw new Error('sem o bloco dos valores à mão')
  expect(bloco.open).toBe(false)
  act(() => {
    bloco.open = true
    bloco.dispatchEvent(new Event('toggle'))
  })

  for (const rotulo of ['Ki', 'Médio']) {
    const campo = [...raiz.querySelectorAll('label')].find((label) => label.textContent === rotulo)?.querySelector('input')
    if (campo === null || campo === undefined) throw new Error(`sem o campo ${rotulo}`)
    digitar(campo, '7')
    expect(campo.value, `${rotulo} digitado`).toBe('7')
    digitar(campo, '')
    expect(campo.value, `${rotulo} apagado`).toBe('')
    expect(bloco.open, `a parte segue aberta depois de apagar ${rotulo}`).toBe(true)
  }
})
