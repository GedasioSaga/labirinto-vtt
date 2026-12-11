// @vitest-environment node
/**
 * CARACTERIZAÇÃO DO CORTE de `vistaDoJogador.ts` (Fase 3 do plano de arrumação). Prende, antes de
 * mover código para esta pasta, o que a fachada exporta (nome, tipo e valor de cada constante) e o que
 * as funções soltas devolvem. O recorte de verdade (`vistaParaJogador`, `efeitosParaJogador`) fica
 * preso pelos `vistaDoJogador.*.test.ts` desta pasta, que montam cenas inteiras.
 * Mudou a digital = mudou regra, texto ou export: o corte não pode mudar nada.
 */
import { describe, expect, it } from 'vitest'
import * as V from '../vistaDoJogador'

/** FNV-1a de 32 bits: digital curta e estável do texto. */
function digital(texto: string): string {
  let h = 0x811c9dc5
  for (let i = 0; i < texto.length; i++) {
    h ^= texto.charCodeAt(i)
    h = Math.imul(h, 0x01000193) >>> 0
  }
  return h.toString(16).padStart(8, '0')
}

describe('corte de vistaDoJogador.ts: nada muda', () => {
  it('a fachada exporta os mesmos nomes, do mesmo tipo e com o mesmo valor', () => {
    const superficie = Object.entries(V)
      .map(([k, v]) => `${k}:${typeof v}:${typeof v === 'function' ? v.length : JSON.stringify(v)}`)
      .sort()
    expect({ quantos: superficie.length, digital: digital(superficie.join(',')) }).toMatchInlineSnapshot(`
      {
        "digital": "c3bba36a",
        "quantos": 20,
      }
    `)
  })

  it('o bônus dos selos e a vista sem ninguém devolvem o mesmo', () => {
    const saidas = [
      V.selosParaOBonus([]),
      V.cartasComAsCriadas([], []),
      V.efeitosParaJogador([], 0, new Set(), new Set()),
    ]
    expect(saidas).toMatchInlineSnapshot(`
      [
        [],
        [],
        [],
      ]
    `)
  })
})
