import { describe, expect, it } from 'vitest'
import type { Personagem } from '../../../lib/personagem'
import * as Mestre from '../BatalhaDoMestre'

/**
 * CARACTERIZAÇÃO DO CORTE de `BatalhaDoMestre.tsx` (Fase 3 do plano de arrumação). Prende, antes de mover código para
 * esta pasta, o que o arquivo exporta e as leituras puras que saem dele (a mesa lida fora do React, quem o mestre move,
 * a sugestão na tela). Os golpes do NPC já têm os próprios testes: `contraComAsPassivas.test.ts` e
 * `lib/batalha/vistaDoJogador.lc3cg.test.ts`. Rode os três antes e depois de mexer.
 */

const NPC = { id: 'p-npc', tipo: 'npc' } as Personagem // `as`: só `id` e `tipo` contam para `ehDoMestre`; a ficha inteira não muda o que se prende
const HEROI = { id: 'p-heroi', tipo: 'jogador' } as Personagem // `as`: idem

describe('BatalhaDoMestre: a caracterização antes do corte', () => {
  it('exporta o mesmo de antes', () => {
    expect(Object.keys(Mestre).sort()).toMatchInlineSnapshot(`
      [
        "BatalhaDoMestre",
        "DialogoDoMestreNaCena",
        "EfeitosDoMestre",
        "ReacaoDoMestreNoCentro",
        "VezDoNpcNoCentro",
        "ehDoMestre",
        "golpesDaVezDoNpc",
        "golpesDoContraDoNpc",
        "mesaAgora",
        "sugestaoNaTela",
      ]
    `)
  })

  it('quem o mestre move: sem personagem, ou NPC', () => {
    const personagens = [NPC, HEROI]
    expect([Mestre.ehDoMestre(null, personagens), Mestre.ehDoMestre('p-npc', personagens), Mestre.ehDoMestre('p-heroi', personagens), Mestre.ehDoMestre('p-sumiu', personagens), Mestre.ehDoMestre('p-npc', [])]).toMatchInlineSnapshot(`
      [
        true,
        true,
        false,
        false,
        false,
      ]
    `)
  })

  it('a sugestão na tela: técnica, arma, nada', () => {
    expect([
      Mestre.sugestaoNaTela(null),
      Mestre.sugestaoNaTela({ cartaoId: 'c-1', armaId: 'a-1', alvoTokenId: 't-1' } as Parameters<typeof Mestre.sugestaoNaTela>[0]), // `as`: a sugestão inteira tem mais campos; a leitura só usa estes três
      Mestre.sugestaoNaTela({ cartaoId: null, armaId: 'a-1', alvoTokenId: null } as Parameters<typeof Mestre.sugestaoNaTela>[0]), // `as`: idem
      Mestre.sugestaoNaTela({ cartaoId: null, armaId: null, alvoTokenId: 't-2' } as Parameters<typeof Mestre.sugestaoNaTela>[0]), // `as`: idem
    ]).toMatchInlineSnapshot(`
      [
        {
          "alvoTokenId": null,
          "chave": null,
        },
        {
          "alvoTokenId": "t-1",
          "chave": "tecnica:c-1",
        },
        {
          "alvoTokenId": null,
          "chave": "arma:a-1",
        },
        {
          "alvoTokenId": "t-2",
          "chave": null,
        },
      ]
    `)
  })

  it('a mesa lida agora, com as stores vazias: as mesmas chaves, sem cena', () => {
    const mesa = Mestre.mesaAgora('cena-que-nao-existe')
    expect(Object.keys(mesa).sort()).toMatchInlineSnapshot(`
      [
        "cena",
        "criadas",
        "equipes",
        "fichas",
        "mapa",
        "personagens",
        "rotulos",
        "sistema",
        "tamanhoDaCasa",
      ]
    `)
    expect(mesa.cena).toBeUndefined()
    expect(Array.isArray(mesa.personagens)).toBe(true)
  })
})
