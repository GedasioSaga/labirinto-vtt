// @vitest-environment node
/**
 * CARACTERIZAÇÃO DO CORTE de `registro.ts` (Fase 3 do plano de arrumação). Prende, antes de mover
 * código para esta pasta, o que a fachada exporta (nome, tipo e valor de cada constante) e o que as
 * funções puras de linha devolvem. O desfazer de verdade (`reverterTurnos`, `mudancasDaVez`, o ajuste
 * da ficha) fica preso pelos testes da fábrica: `stores/batalhaFabrica.desfazerDoMestre.test.ts`,
 * `stores/batalhaFabrica.desfazerAVez.test.ts` e `lib/batalha/mecanicasAMao.fatiaE.test.ts`.
 * Mudou a digital = mudou regra, texto ou export: o corte não pode mudar nada.
 */
import { describe, expect, it } from 'vitest'
import * as R from '../registro'

/** FNV-1a de 32 bits: digital curta e estável do texto. */
function digital(texto: string): string {
  let h = 0x811c9dc5
  for (let i = 0; i < texto.length; i++) {
    h ^= texto.charCodeAt(i)
    h = Math.imul(h, 0x01000193) >>> 0
  }
  return h.toString(16).padStart(8, '0')
}

function linha(seq: number, extra: Partial<R.LinhaDoRegistro> = {}): R.LinhaDoRegistro {
  return {
    id: `lin_${seq}`,
    seq,
    quando: 1000 + seq,
    rodada: 1,
    tipo: 'golpe',
    texto: `Linha ${seq}`,
    autor: { tipo: 'jogador', playerId: 'jog_a', nome: 'Ana' },
    envolve: { tokenIds: ['tok_a'], personagemIds: ['pers_a'] },
    reversao: { tipo: 'ficha', personagemId: 'pers_a', partes: [{ parte: 'recurso', chave: 'hp', de: 40, para: 30 }] },
    ...extra,
  }
}

describe('corte de registro.ts: nada muda', () => {
  it('a fachada exporta os mesmos nomes, do mesmo tipo e com o mesmo valor', () => {
    const superficie = Object.entries(R)
      .map(([k, v]) => `${k}:${typeof v}:${typeof v === 'function' ? v.length : JSON.stringify(v instanceof Set ? [...v] : v)}`)
      .sort()
    expect({ quantos: superficie.length, digital: digital(superficie.join(',')) }).toMatchInlineSnapshot(`
      {
        "digital": "b2b06e52",
        "quantos": 29,
      }
    `)
  })

  it('as funções de linha devolvem o mesmo', () => {
    const registro = [linha(1), linha(2, { tipo: 'vez' }), linha(3, { autor: { tipo: 'mestre' } })]
    const saidas = [
      R.podeDesfazer(linha(1), { tipo: 'jogador', playerId: 'jog_a' }, true),
      R.podeDesfazer(linha(1), { tipo: 'jogador', playerId: 'jog_b' }, true),
      R.podeDesfazer(linha(1), { tipo: 'jogador', playerId: 'jog_a' }, false),
      R.podeDesfazer(linha(2, { tipo: 'vez' }), { tipo: 'mestre' }, false),
      R.nomeDoAutor({ tipo: 'mestre' }),
      R.nomeDoAutor({ tipo: 'jogador', playerId: 'jog_a', nome: '' }),
      R.proximoSeq(registro),
      R.proximoSeq([]),
      R.textoDaLinha('x'.repeat(250)).length,
      R.comLinha(registro, linha(4)).map((l) => l.id),
      R.marcarDesfeita(registro, 'lin_1', 'Mestre', 99).map((l) => l.desfeita ?? null),
      R.linhaDesfeita(R.marcarDesfeita(registro, 'lin_1', 'Mestre', 99), 'lin_1'),
      R.linhaDesfeita(registro, 'lin_2'),
      R.escudoMaisAlto(registro, 'pers_a', 'hp'),
      R.ehPersonagemDeInvocado(registro, 'pers_a'),
      R.invocadoSaiuPorLinha(registro, 'tok_a'),
      R.registroParaJogador(R.marcarDesfeita(registro, 'lin_3', '  ', 5), {
        playerId: 'jog_a',
        minhaVez: true,
        tokensNoRecorte: new Set(['tok_a']),
        personagensVisiveis: new Set(['pers_a']),
        npcs: new Set(),
      }),
      R.registroParaJogador(registro, { playerId: 'jog_a', minhaVez: false, tokensNoRecorte: new Set(), personagensVisiveis: new Set(), npcs: new Set() }),
      R.semOContraGasto(registro, 'golpe_x', null) === registro,
      R.semOLigarDeGraca(registro, { tipo: 'mestre' }, 'selo_x'),
    ]
    expect(saidas).toMatchInlineSnapshot(`
      [
        true,
        false,
        false,
        true,
        "Mestre",
        "",
        4,
        1,
        200,
        [
          "lin_1",
          "lin_2",
          "lin_3",
          "lin_4",
        ],
        [
          {
            "por": "Mestre",
            "quando": 99,
          },
          null,
          null,
        ],
        true,
        false,
        40,
        false,
        false,
        [
          {
            "autor": "Ana",
            "id": "lin_1",
            "podeDesfazer": true,
            "rodada": 1,
            "texto": "Linha 1",
          },
          {
            "autor": "Ana",
            "id": "lin_2",
            "podeDesfazer": false,
            "rodada": 1,
            "texto": "Linha 2",
          },
          {
            "autor": "Mestre",
            "desfeita": {
              "por": "Jogador",
            },
            "id": "lin_3",
            "podeDesfazer": false,
            "rodada": 1,
            "texto": "Linha 3",
          },
        ],
        [],
        true,
        null,
      ]
    `)
  })
})
