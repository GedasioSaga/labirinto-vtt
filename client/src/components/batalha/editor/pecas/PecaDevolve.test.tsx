/**
 * L3 do laboratório (o Devolve o golpe combinável): o editor da peça. A peça de antes diz o que faz (duas saídas: defender,
 * ou tomar o golpe inteiro e devolver); "O que volta: uma parte (%)" grava 100% do golpe inteiro, e o "Quando volta" grava
 * só o que muda. No máximo 2 testes por caso.
 */
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeAll, describe, expect, it } from 'vitest'
import { mecanicaDoModelo } from '../../../../lib/batalha/mecanica/modelos'
import type { PecaDevolve as Peca } from '../../../../lib/batalha/mecanica/pecas'
import { SISTEMA_ONE_PIECE } from '../../../../lib/sistemaOnePiece'
import { PecaDevolve } from './PecaDevolve'

const DE_ANTES: Peca = { tipo: 'devolve', escolha: true, divide: 7, soma: 'forca' }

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
  const mecanica = { ...mecanicaDoModelo('bloqueio', SISTEMA_ONE_PIECE), pecas: [peca] }
  const lugar = document.createElement('div')
  document.body.appendChild(lugar)
  raiz = createRoot(lugar)
  act(() => raiz?.render(<PecaDevolve peca={peca} mecanica={mecanica} aoMudar={(nova) => gravadas.push(nova)} aoMudarAMecanica={() => undefined} />))
  return gravadas
}

function escolher(rotulo: string, valor: string): void {
  const lista = document.querySelector<HTMLSelectElement>(`select[aria-label="${rotulo}"]`)
  if (lista === null) throw new Error(`sem a lista ${rotulo}`)
  act(() => {
    lista.value = valor
    lista.dispatchEvent(new Event('change', { bubbles: true }))
  })
}

describe('o editor da peça Devolve o golpe (L3)', () => {
  it('a peça de antes diz o que faz; "uma parte (%)" grava 100% do golpe inteiro, e "só se desviar" grava o quando', () => {
    const gravadas = mostrar(DE_ANTES)
    expect(document.body.textContent).toContain('Duas saídas na hora: defender, ou tomar o golpe inteiro e devolver')
    escolher('O que volta', 'porcento')
    expect(gravadas.at(-1)).toEqual({ ...DE_ANTES, porcento: 100, de: 'golpe' })
    escolher('Quando volta', 'desviou')
    expect(gravadas.at(-1)).toEqual({ ...DE_ANTES, quando: 'desviou' })
  })

  it('L5f DEV (a): na parte em %, "Quem bateu reage" grava o comReacao; trocar para o ÷ o tira', () => {
    const emPorcento: Peca = { ...DE_ANTES, porcento: 100, de: 'golpe' }
    const gravadas = mostrar(emPorcento)
    const caixa = [...document.querySelectorAll<HTMLLabelElement>('label')].find((rotulo) => rotulo.textContent?.includes('Quem bateu reage'))?.querySelector('input')
    if (caixa === null || caixa === undefined) throw new Error('sem a caixa "Quem bateu reage"')
    act(() => caixa.click())
    expect(gravadas.at(-1)).toEqual({ ...emPorcento, comReacao: true })
    act(() => raiz?.unmount())
    document.body.innerHTML = ''
    const daReacao = mostrar({ ...emPorcento, comReacao: true })
    escolher('O que volta', 'divide')
    expect(daReacao.at(-1)).toEqual(DE_ANTES)
  })
})
