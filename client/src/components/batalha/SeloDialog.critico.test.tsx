/**
 * L10f do laboratório (CRI no navegador, docs/design/laboratorio-de-mecanicas/PLANO.md §6, L10, "Ficou da L10e" (a)): o
 * selo que já está no alvo mostra as regras do PRÓPRIO selo, e não só a frase do catálogo pelo nome. O crítico posto
 * pelo "Ajustar só nesta habilidade" da técnica (a Marca e o Ataca com) aparece como "Neste selo: …", pelo mesmo
 * `textoDoCritico` da frase da peça; o selo sem crítico, o selo novo e o selo com outro nome digitado (a regra congelada
 * sai ao salvar, `seloEditado`) não mostram a linha.
 */
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeAll, describe, expect, it } from 'vitest'
import type { RegrasDoSelo } from '../../lib/batalha/combate'
import { SeloDialog } from './SeloDialog'

beforeAll(() => {
  Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', true)
})

let raiz: Root | null = null
let palco: HTMLDivElement | null = null

afterEach(() => {
  act(() => raiz?.unmount())
  palco?.remove()
  raiz = null
  palco = null
})

const SELO = { nome: 'Marcado (Provocar)', turnos: 2 }

function abrir(selo: typeof SELO | null, regras: Pick<RegrasDoSelo, 'marcaCritico' | 'atacaCom' | 'base'> | null): void {
  palco = document.createElement('div')
  document.body.appendChild(palco)
  raiz = createRoot(palco)
  act(() => raiz?.render(<SeloDialog quem="Rosa" selo={selo} regras={regras} alvosDeMod={[]} onConfirmar={() => true} onFechar={() => undefined} />))
}

/** A linha "Neste selo: …" da janela; `null` = ela não está. */
function linhaDoSelo(): string | null {
  return Array.from(document.body.querySelectorAll('p')).find((paragrafo) => paragrafo.textContent?.startsWith('Neste selo:') === true)?.textContent ?? null
}

/** Digita no campo controlado como o navegador: o setter nativo e o evento `input` (o que o React ouve no onChange). */
function digitar(campo: HTMLInputElement, valor: string): void {
  const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set
  act(() => {
    setter?.call(campo, valor)
    campo.dispatchEvent(new Event('input', { bubbles: true }))
  })
}

describe('L10f: o SeloDialog mostra o crítico do próprio selo', () => {
  it('a Marca ajustada na técnica (crita com 1 a 4) aparece no selo do alvo; sem crítico, e no selo novo, nada', () => {
    abrir(SELO, { base: 'Marcado', marcaCritico: { critaAte: 4 } })
    expect(linhaDoSelo(), 'o selo aberto mostra a faixa da Marca ajustada').toBe('Neste selo: o alvo crita com o d20 de 1 a 4.')
    // A variação vale como a base (a regra congelada), e não "Nome fora do catálogo: o selo só marca a carta".
    expect(document.body.textContent).toContain('Vale como Marcado: ')
    expect(document.body.textContent).not.toContain('o selo só marca a carta')
    expect(document.body.textContent, 'a frase da condição termina num ponto só').not.toContain('..')
    act(() => raiz?.unmount())
    abrir(SELO, {})
    expect(linhaDoSelo(), 'o selo sem crítico não tem a linha').toBeNull()
    act(() => raiz?.unmount())
    abrir(null, null)
    expect(linhaDoSelo(), 'o "Pôr selo" (selo novo) não tem a linha').toBeNull()
  })

  it('o Ataca com (faixa e x2) aparece igual à frase da peça, e some quando o mestre digita outro nome', () => {
    abrir(SELO, { atacaCom: [{ faz: 'normal', critaAte: 3, critico: 2 }] })
    expect(linhaDoSelo()).toBe('Neste selo: o alvo crita com o d20 de 1 a 3, e o crítico vale x2.')
    const nome = document.body.querySelector<HTMLInputElement>('input[maxlength]')
    if (nome === null) throw new Error('o campo Nome não está na janela')
    digitar(nome, 'Fúria')
    expect(linhaDoSelo(), 'outro nome = outra condição: a regra congelada sai ao salvar').toBeNull()
  })
})
