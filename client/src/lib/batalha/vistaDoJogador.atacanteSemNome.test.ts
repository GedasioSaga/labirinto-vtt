// @vitest-environment node
/**
 * Bug da sessão de 09/12/2026 (v0.6.33, "não ta aparecendo para o jogador fazer reação"): o NPC com "Nome para os
 * jogadores: nenhum" chega à tela do jogador com o nome vazio. O golpe dele ia no recorte com `atacante: ''`, o leitor
 * do fio (`lerReacao`) exige nome com 1 letra ou mais e recusava o estado INTEIRO: a caixa REAÇÃO nunca abria e a
 * tela do jogador ficava parada no estado de antes do golpe, enquanto o mestre via "Esperando ... reagir".
 */
import { describe, expect, it } from 'vitest'
import type { GolpeDaBatalha } from './combate'
import { turnosVazios } from './turnos'
import { rosa, SISTEMA_DO_LABORATORIO, yume } from '../laboratorio/personas.testkit'
import { vistaParaJogador, type ContextoDoJogador } from './vistaDoJogador'
import { lerEstadoParaJogador } from '../../net/protocoloDaBatalha'

const NPC = 'p_npc'
const ROSA = 'p_rosa'
const personagens = [
  { ...yume.ficha, id: NPC, tipo: 'npc' as const }, // as const: o literal do tipo da ficha, não conversão
  { ...rosa.ficha, id: ROSA, tipo: 'jogador' as const }, // as const: idem
]
const cartas = [NPC, ROSA].map((id) => ({ id: `carta_${id}`, tokenId: `tok_${id}`, personagemId: id }))

const GOLPE: GolpeDaBatalha = {
  id: 'golpe_1',
  linhaId: 'linha_1',
  cartaId: `carta_${NPC}`,
  rodada: 1,
  atacanteTokenId: `tok_${NPC}`,
  atacantePersonagemId: NPC,
  autor: { tipo: 'mestre' },
  nome: 'Mão nua',
  surpresa: false,
  overload: false,
  perfurante: false,
  alvos: [{ tokenId: `tok_${ROSA}`, personagemId: ROSA, dano: 50, podeReagir: true }],
}

/** A jogadora da Rosa; `nomeDoNpc` = o nome que a tela dela tem para a ficha do NPC ('' = nome escondido). */
const daBia = (nomeDoNpc: string): ContextoDoJogador => ({
  playerId: 'jog_bia',
  meusTokens: new Set([`tok_${ROSA}`]),
  tokensNoRecorte: new Map([
    [`tok_${NPC}`, nomeDoNpc],
    [`tok_${ROSA}`, 'Rosa'],
  ]),
  meusPersonagens: new Set([ROSA]),
  aliados: new Set(),
  equipes: undefined,
  personagens,
  sistema: SISTEMA_DO_LABORATORIO,
})

const noFio = (nomeDoNpc: string) =>
  lerEstadoParaJogador(JSON.parse(JSON.stringify(vistaParaJogador({ turnos: { ...turnosVazios(), cartas, vez: `carta_${NPC}`, golpes: [GOLPE] }, registro: [], regras: null }, daBia(nomeDoNpc)))))

describe('o golpe do NPC de nome escondido chega ao jogador como reação', () => {
  it('com o nome escondido, o fio lê o estado e a reação vem com um atacante sem nome', () => {
    const lido = noFio('')
    expect(lido).not.toBeNull()
    expect(lido?.reacoes?.map((reacao) => [reacao.golpeId, reacao.tokenId, reacao.dano])).toEqual([['golpe_1', `tok_${ROSA}`, 50]])
    expect(lido?.reacoes?.[0]?.atacante.trim()).not.toBe('')
  })

  it('com o nome à vista, a reação segue com o nome de quem ataca', () => {
    expect(noFio('Cavaleiro')?.reacoes?.map((reacao) => reacao.atacante)).toEqual(['Cavaleiro'])
  })
})
