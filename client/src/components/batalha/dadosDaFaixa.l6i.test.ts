// @vitest-environment node
/**
 * L6i DO LABORATÓRIO (docs/design/laboratorio-de-mecanicas/PLANO.md §6, L6, "Ficou da L6h" (a)): a carta do bando na ordem
 * do mestre leva o tipo do DONO. O Morvath Erguedor (NPC do mestre) ergue o Brakka: a linha "Brakka de Morvath Erguedor" da
 * Mesa dizia "Jogador · Jogadores" (print L6H-01), porque a carta do bando saía com `npc: false`, como uma carta sem ficha;
 * e o painel da vez do livro dizia "sem ficha". Dono jogador: "jogador", nunca "sem ficha".
 */
import { describe, expect, it } from 'vitest'
import type { Equipe } from '../../lib/batalha/equipes'
import { idDoBando } from '../../lib/batalha/invocacao'
import { turnosVazios, type CartaDaOrdem } from '../../lib/batalha/turnos'
import { brakka, morvathErguedor, SISTEMA_DO_LABORATORIO } from '../../lib/laboratorio/personas.testkit'
import type { Personagem } from '../../lib/personagem'
import { faixaDoMestre, tipoDaCartaNoMestre } from './dadosDaFaixa'

const MORVATH = 'p_morvath'
const BRAKKA = 'p_brakka'
const equipes: Equipe[] = [{ id: 'eq_jogadores', nome: 'Jogadores', cor: '#3f7fbf', membros: [MORVATH] }]

/** A carta do bando do Morvath (o Brakka erguido dentro), como a da aventura, com o dono do `tipo` pedido. */
function cartaDoBando(tipo: Personagem['tipo']) {
  const personagens: Personagem[] = [
    { ...morvathErguedor.ficha, id: MORVATH, tipo },
    { ...brakka.ficha, id: BRAKKA, tipo: 'npc' },
  ]
  const cartas: CartaDaOrdem[] = [
    { id: 'carta_morvath', tokenId: 'tok-morvath', personagemId: MORVATH },
    { id: idDoBando('tok-morvath'), tokenId: idDoBando('tok-morvath'), personagemId: null, nome: 'Bando', bando: { donoTokenId: 'tok-morvath' } },
  ]
  const faixa = faixaDoMestre({ turnos: { ...turnosVazios(), cartas }, fichas: [], personagens, equipes, sistema: SISTEMA_DO_LABORATORIO })
  return faixa.cartas.find((carta) => carta.bando !== undefined)
}

describe('L6i (a): o tipo na carta do bando é o do dono', () => {
  it('dono NPC (o Morvath Erguedor): a carta do bando é NPC, na Mesa e no painel da vez', () => {
    const doBando = cartaDoBando('npc')
    expect([doBando?.npc, doBando?.equipe, doBando === undefined ? null : tipoDaCartaNoMestre(doBando)]).toEqual([true, 'Jogadores', 'NPC'])
  })

  it('dono jogador: a carta do bando é de jogador, não "sem ficha"', () => {
    const doBando = cartaDoBando('jogador')
    expect([doBando?.npc, doBando === undefined ? null : tipoDaCartaNoMestre(doBando)]).toEqual([false, 'jogador'])
  })
})
