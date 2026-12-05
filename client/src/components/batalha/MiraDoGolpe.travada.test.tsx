import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { MAPA_SEM_PAREDES } from '../../lib/batalha/alcance/quemEntra'
import type { PegadaNaGrade } from '../../lib/batalha/area'
import { comAs, comDano, presa, SISTEMA_DO_LABORATORIO, tecnica } from '../../lib/laboratorio/personas.testkit'
import { useMiraNoMapa } from '../../stores/batalha/miraNoMapa'
import { golpesDeHabilidade, type AlvoNaMira, type GolpeNaTela } from './dadosDoMenu'
import { MiraDoGolpe } from './MiraDoGolpe'

/**
 * MIRA TRAVADA (pedido de 04/12/2026: "se eu dou lock in em um alvo porque que quando eu movo meu mouse ele tira
 * seleção"): a área que olha para um lado segue o mouse só até a primeira escolha de quem usa (a seta, o clique no
 * mapa, marcar um alvo). Depois, o lado do ponteiro não vira a área nem mexe nas marcas; o clique no mapa vira para
 * o lado do clique e trava de novo. Dados inventados (a Presa do laboratório com uma linha de 1 casa); 2 testes.
 */

const GRADE = 50
const QUEM_USA: PegadaNaGrade = { col: 5, row: 5, tamanho: 1 }
const DO_LESTE: PegadaNaGrade = { col: 6, row: 5, tamanho: 1 }

function abracoDeTeste(): GolpeNaTela {
  const nome = 'Abraço de Teste'
  const ficha = comAs(presa.ficha, [tecnica(nome, presa.ficha, (golpe) => ({ ...golpe, custos: [], alvo: { quem: 'inimigos', forma: { tipo: 'linha', casas: 1, diagonal: true } }, dano: comDano(golpe, 10) }))])
  const achado = golpesDeHabilidade(ficha, SISTEMA_DO_LABORATORIO, undefined, null, null).find((golpe) => golpe.nome === nome)
  if (achado === undefined) throw new Error(`o menu não trouxe ${nome}`)
  return achado
}

const naGrade = (ficha: PegadaNaGrade) => ({ ficha, deQuemAge: QUEM_USA, frente: null, mapa: { ...MAPA_SEM_PAREDES, grade: GRADE } })
const ALVOS: readonly AlvoNaMira[] = [
  { tokenId: 'tok_presa', nome: 'Presa', lado: 'eu', caiu: false, naGrade: naGrade(QUEM_USA) },
  { tokenId: 'tok_judge', nome: 'Judge', lado: 'outro', caiu: false, naGrade: naGrade(DO_LESTE) },
]

let raiz: HTMLDivElement
let root: Root

const caixaDoJudge = (): HTMLInputElement | null => raiz.querySelector('input[type="checkbox"][data-alvo="tok_judge"]')
const seta = (rotulo: string): HTMLInputElement | null => [...raiz.querySelectorAll('label.bt-mira__lado')].find((label) => label.querySelector('span.bt-sr')?.textContent === rotulo)?.querySelector('input') ?? null
const frase = (): string => raiz.querySelector('.bt-mira__alcance-lado')?.textContent ?? ''

function abrirAMira(): void {
  act(() => {
    root.render(<MiraDoGolpe golpe={abracoDeTeste()} carga={0} alvos={ALVOS} onLancar={() => true} onVoltar={() => undefined} />)
  })
}

/** O ponteiro sobre o mapa: a casa e o lado, como o `apontar` da store deixa (o mapa da tela é que chama). */
function ponteiroEm(col: number, row: number): void {
  act(() => {
    useMiraNoMapa.getState().apontar((col + 0.5) * GRADE, (row + 0.5) * GRADE)
  })
}

/** O clique no mapa: aperta e solta no mesmo lugar, com o ponteiro já sobre a casa. */
function clicarNoMapa(): void {
  act(() => {
    window.dispatchEvent(new PointerEvent('pointerdown', { pointerId: 1, button: 0, clientX: 300, clientY: 300 }))
    window.dispatchEvent(new PointerEvent('pointerup', { pointerId: 1, button: 0, clientX: 300, clientY: 300 }))
  })
}

beforeEach(() => {
  Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', true)
  useMiraNoMapa.setState({ local: null, remotas: [], foco: null, lado: null })
  raiz = document.createElement('div')
  document.body.appendChild(raiz)
  root = createRoot(raiz)
})

afterEach(() => {
  act(() => root.unmount())
  raiz.remove()
})

describe('a mira travada (04/12/2026)', () => {
  it('escolhida a seta e marcado o alvo, o ponteiro do outro lado não vira a área nem desmarca', () => {
    abrirAMira()
    ponteiroEm(2, 5)
    expect(seta('Esquerda')?.checked, 'antes da escolha a área segue o mouse').toBe(true)
    act(() => seta('Direita')?.click())
    expect(caixaDoJudge()?.checked, 'a seta → marca o Judge').toBe(true)
    ponteiroEm(2, 5)
    ponteiroEm(5, 9)
    expect({ judge: caixaDoJudge()?.checked, direita: seta('Direita')?.checked, frase: frase() }).toEqual({
      judge: true,
      direita: true,
      frase: ' · travado para a direita · clique numa seta ou no mapa para virar',
    })
  })

  it('o clique no mapa vira para o lado do clique e trava de novo; o clique numa ficha não vira', () => {
    abrirAMira()
    act(() => seta('Direita')?.click())
    ponteiroEm(5, 2)
    clicarNoMapa()
    expect({ cima: seta('Cima')?.checked, judge: caixaDoJudge()?.checked }, 'o clique acima vira para cima (o Judge sai da área)').toEqual({ cima: true, judge: false })
    ponteiroEm(9, 5)
    expect(seta('Cima')?.checked, 'travada de novo: o mouse à direita não vira').toBe(true)
    // O clique na ficha do Judge (a casa dele) é o do alvo, não o do lado: a área fica para cima.
    ponteiroEm(6, 5)
    clicarNoMapa()
    expect(seta('Cima')?.checked).toBe(true)
  })
})
