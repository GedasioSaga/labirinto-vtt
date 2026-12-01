// @vitest-environment node
/**
 * L7d DO LABORATÓRIO (docs/design/laboratorio-de-mecanicas/PLANO.md §6, L7, "Ficou da L7c" (p)): o ataque de oportunidade
 * chega ao jogador pela LAN com quem fugiu de perto (`oportunidade`), e o leitor do fio (`lerEstadoParaJogador`) o deixa
 * passar: o menu dele marca quem fugiu na mira e não pede o "Fora do alcance". A ficha fora da vista dele não vai.
 */
import { describe, expect, it } from 'vitest'
import type { ContraAtaque } from './combate'
import { turnosVazios } from './turnos'
import { rosa, SISTEMA_DO_LABORATORIO, yume } from '../laboratorio/personas.testkit'
import { vistaParaJogador, type ContextoDoJogador } from './vistaDoJogador'
import { lerEstadoParaJogador } from '../../net/protocoloDaBatalha'

const YUME = 'p_yume'
const ROSA = 'p_rosa'
const personagens = [
  { ...yume.ficha, id: YUME, tipo: 'npc' as const }, // as const: o literal do tipo da ficha, não conversão
  { ...rosa.ficha, id: ROSA, tipo: 'jogador' as const }, // as const: idem
]
const cartas = [YUME, ROSA].map((id) => ({ id: `carta_${id}`, tokenId: `tok_${id}`, personagemId: id }))

/** A Yume fugiu de perto da Rosa: a Rosa ganhou o Atacar fora da vez nela (a Sentinela). */
const OPORTUNIDADE: ContraAtaque = { golpeId: 'perto_1', tokenId: `tok_${ROSA}`, personagemId: ROSA, atacanteTokenId: `tok_${YUME}`, rodada: 1, so: 'atacar', deGraca: true, origem: 'Sentinela', oportunidade: `tok_${YUME}` }

/** A jogadora da Rosa (a Bia); `veAYume` = a ficha da Yume está na tela dela. */
const daBia = (veAYume: boolean): ContextoDoJogador => ({
  playerId: 'jog_bia',
  meusTokens: new Set([`tok_${ROSA}`]),
  tokensNoRecorte: new Map(veAYume ? [[`tok_${YUME}`, 'Yume'], [`tok_${ROSA}`, 'Rosa']] : [[`tok_${ROSA}`, 'Rosa']]),
  meusPersonagens: new Set([ROSA]),
  aliados: new Set(),
  equipes: undefined,
  personagens,
  sistema: SISTEMA_DO_LABORATORIO,
})

const naVezDaYume = (veAYume: boolean) => vistaParaJogador({ turnos: { ...turnosVazios(), cartas, vez: `carta_${YUME}`, contras: [OPORTUNIDADE] }, registro: [], regras: null }, daBia(veAYume))

describe('L7d (p): o ataque de oportunidade chega ao jogador com quem fugiu', () => {
  it('a Bia recebe a Sentinela da Rosa com a Yume que fugiu, e o fio a lê; com a Yume fora da vista, não vai', () => {
    const lido = lerEstadoParaJogador(JSON.parse(JSON.stringify(naVezDaYume(true))))
    expect(lido?.contras?.map((contra) => [contra.golpeId, contra.oportunidade])).toEqual([['perto_1', `tok_${YUME}`]])
    expect(naVezDaYume(false).contras?.map((contra) => contra.oportunidade)).toEqual([undefined])
  })
})
