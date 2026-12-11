// @vitest-environment node
/**
 * CARACTERIZAÇÃO DO CORTE de `combate.ts` (Fase 3 do plano de arrumação). Prende, antes de mover
 * código para esta pasta, o que a fachada exporta em tempo de execução (nome, tipo e valor de cada
 * constante) e o que as quatro funções devolvem. Os tipos ficam presos pelo `tsc` do projeto inteiro.
 * Mudou a digital = mudou constante, função ou export: o corte não pode mudar nada.
 */
import { describe, expect, it } from 'vitest'
import * as C from '../combate'

/** FNV-1a de 32 bits: digital curta e estável do texto. */
function digital(texto: string): string {
  let h = 0x811c9dc5
  for (let i = 0; i < texto.length; i++) {
    h ^= texto.charCodeAt(i)
    h = Math.imul(h, 0x01000193) >>> 0
  }
  return h.toString(16).padStart(8, '0')
}

describe('corte de combate.ts: nada muda', () => {
  it('a fachada exporta os mesmos nomes, do mesmo tipo e com o mesmo valor', () => {
    const superficie = Object.entries(C)
      .map(([k, v]) => `${k}:${typeof v}:${typeof v === 'function' ? v.length : JSON.stringify(v)}`)
      .sort()
    expect({ quantos: superficie.length, digital: digital(superficie.join(',')) }).toMatchInlineSnapshot(`
      {
        "digital": "8cb31917",
        "quantos": 61,
      }
    `)
  })

  it('as funções devolvem o mesmo', () => {
    const bonus: C.BonusDaBatalha = {
      forca: [{ nome: 'Fúria', delta: 20 }, { nome: 'Fraco', delta: -5 }],
      dano: [{ nome: 'Cego', delta: 0, zera: true }],
      reacao: [{ nome: 'Preso', delta: 4, fica: 3 }, { nome: 'Lento', delta: 1, fica: 7, teto: 2 }],
    }
    const saidas = [
      C.combateVazio(),
      C.chaveDaVez(3, 'carta_x'),
      C.partesDoBonus(bonus, 'forca'),
      C.partesDoBonus(bonus, 'constructor'),
      C.partesDoBonus(undefined, 'forca'),
      C.valorComAsPartes(10, C.partesDoBonus(bonus, 'forca')),
      C.valorComAsPartes(10, C.partesDoBonus(bonus, 'dano')),
      C.valorComAsPartes(10, C.partesDoBonus(bonus, 'reacao')),
      C.valorComAsPartes(10, []),
    ]
    expect(saidas).toMatchInlineSnapshot(`
      [
        {
          "armas": null,
          "carga": 0,
          "overload": false,
          "recargas": {},
          "usos": {},
        },
        "3:carta_x",
        [
          {
            "delta": 20,
            "nome": "Fúria",
          },
          {
            "delta": -5,
            "nome": "Fraco",
          },
        ],
        [],
        [],
        25,
        0,
        2,
        10,
      ]
    `)
  })
})
