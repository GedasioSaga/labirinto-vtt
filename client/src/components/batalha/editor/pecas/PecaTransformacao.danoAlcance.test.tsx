/**
 * Transformações, item 35 (E6): a linha "Muda" da forma volta a oferecer Dano e Alcance, agora que o motor os aplica no
 * golpe (E2, E3). O "multiplica" fica no atributo e no Dano; o Alcance só soma (D35-4). A CA saiu por ordem do dono
 * (07/12). O editor é renderizado de verdade (React no jsdom). Fichas e números inventados.
 */
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeAll, describe, expect, it } from 'vitest'
import { mecanicaDoModelo } from '../../../../lib/batalha/mecanica/modelos'
import { PECA_DE_PARTIDA, type PecaTransformacao as Peca } from '../../../../lib/batalha/mecanica/pecas'
import { fraseDaPeca } from '../../../../lib/batalha/mecanica/resumo'
import { SISTEMA_ONE_PIECE } from '../../../../lib/sistemaOnePiece'
import { PecaTransformacao } from './PecaTransformacao'

let raiz: Root | null = null

beforeAll(() => {
  Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', true)
})

afterEach(() => {
  act(() => raiz?.unmount())
  raiz = null
  document.body.innerHTML = ''
})

const mecanica = (peca: Peca) => ({ ...mecanicaDoModelo('golpe', SISTEMA_ONE_PIECE), pecas: [peca] })

function editor(peca: Peca): void {
  const lugar = document.createElement('div')
  document.body.append(lugar)
  raiz = createRoot(lugar)
  act(() => raiz?.render(<PecaTransformacao peca={peca} mecanica={mecanica(peca)} aoMudar={() => undefined} aoMudarAMecanica={() => undefined} />))
}

const selects = (rotulo: string) => Array.from(document.querySelectorAll<HTMLSelectElement>(`select[aria-label="${rotulo}"]`))

describe('Item 35: Dano e Alcance na linha "Muda" da forma', () => {
  it('a lista do atributo oferece Dano e Alcance (e não a CA)', () => {
    editor({ ...PECA_DE_PARTIDA.transformacao, mods: [{ atributo: 'forca', valor: 10 }] })
    const valores = Array.from(selects('Muda: atributo')[0]?.options ?? []).map((opcao) => opcao.value)
    expect([valores.includes('dano'), valores.includes('alcance'), valores.includes('ca')]).toEqual([true, true, false])
  })

  it('o "como muda" (soma ou multiplica) aparece no atributo e no Dano, e não no Alcance', () => {
    editor({ ...PECA_DE_PARTIDA.transformacao, mods: [{ atributo: 'forca', valor: 10 }, { atributo: 'alcance', valor: 2 }, { atributo: 'dano', valor: 20 }] })
    expect(selects('Muda: como muda').length).toBe(2)
  })

  it('a frase diz onde o Dano e o Alcance valem', () => {
    const peca: Peca = { ...PECA_DE_PARTIDA.transformacao, mods: [{ atributo: 'dano', valor: 20 }, { atributo: 'alcance', valor: 2 }] }
    expect(fraseDaPeca(peca, mecanica(peca))).toContain('+20 de Dano nos golpes, +2 de Alcance nas armas e técnicas')
  })
})
