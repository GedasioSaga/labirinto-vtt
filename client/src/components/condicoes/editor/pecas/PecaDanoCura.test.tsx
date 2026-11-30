/**
 * L3 do laboratório (GUA): a linha da guarda no editor da peça Dano e cura. Ligar grava o interceptar de partida (100%, 1
 * casa); o número das casas grava só a guarda nova, com os outros números da peça iguais. No máximo 2 testes por caso.
 */
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeAll, describe, expect, it } from 'vitest'
import { PRAZO_PADRAO, type CondicaoMontada, type PecaDaCondicaoDa } from '../../../../lib/condicoes/modelo'
import { PecaDanoCura } from './PecaDanoCura'

type Peca = PecaDaCondicaoDa<'danoCura'>

let raiz: Root | null = null

beforeAll(() => {
  Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', true)
})

afterEach(() => {
  act(() => raiz?.unmount())
  raiz = null
  document.body.innerHTML = ''
})

/** A peça na tela; devolve as peças que o editor gravou. */
function mostrar(peca: Peca): Peca[] {
  const gravadas: Peca[] = []
  const condicao: CondicaoMontada = { id: 'cond_guardado', nome: 'Guardado', tipo: 'positiva', pecas: [peca], prazo: PRAZO_PADRAO, saidas: [] }
  const lugar = document.createElement('div')
  document.body.appendChild(lugar)
  raiz = createRoot(lugar)
  act(() => raiz?.render(<PecaDanoCura peca={peca} condicao={condicao} contexto={{}} aoMudar={(nova) => gravadas.push(nova)} />))
  return gravadas
}

describe('a guarda no editor do Dano e cura (L3, GUA)', () => {
  it('ligar "Parte do dano vai para quem pôs" grava 100% a até 1 casa, sem mexer no dano que recebe', () => {
    const gravadas = mostrar({ tipo: 'danoCura', recV: -20 })
    const caixa = document.querySelector<HTMLInputElement>('input[type="checkbox"][aria-label="Parte do dano vai para quem pôs"]') ?? [...document.querySelectorAll('label')].find((rotulo) => rotulo.textContent?.includes('Parte do dano vai para quem pôs'))?.querySelector('input')
    expect(caixa).toBeTruthy()
    act(() => caixa?.click())
    expect(gravadas.at(-1)).toEqual({ tipo: 'danoCura', recV: -20, guarda: { porcento: 100, casas: 1 } })
  })
})

describe('cada linha em % ou em número (pedido de 30/11/2026)', () => {
  it('"número" no Dano que recebe grava a linha em número com o mesmo valor; a outra linha segue em %', () => {
    const gravadas = mostrar({ tipo: 'danoCura', recV: 10, curaV: -50 })
    const numero = [...document.querySelectorAll('label')].filter((rotulo) => rotulo.textContent?.trim() === 'número')
    // A 1ª linha ligada é o Dano que recebe; o "número" dela.
    const doRecebe = numero[0]?.querySelector('input') ?? numero[0]
    expect(doRecebe).toBeTruthy()
    act(() => doRecebe?.click())
    expect(gravadas.at(-1)).toEqual({ tipo: 'danoCura', recV: 10, curaV: -50, emNumero: { recV: true } })
  })
})
