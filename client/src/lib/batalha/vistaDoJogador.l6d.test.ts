// @vitest-environment node
/**
 * L6d DO LABORATÓRIO (docs/design/laboratorio-de-mecanicas/PLANO.md §6, L6, "Ficou da L6c" (i)): a carta que o JOGADOR
 * recebe pela LAN (`vistaParaJogador`) mostra a equipe em que o encantado luta agora, como a carta do mestre (L6c (d),
 * `faixaDoMestre`): a Rosa encantada pela Yume leva o "Lado A" e a cor dele; sem o selo, o "Lado B" da montagem.
 */
import { describe, expect, it } from 'vitest'
import type { SeloDaBatalha } from './combate'
import type { Equipe } from './equipes'
import { turnosVazios } from './turnos'
import { traduzirCondicao } from '../condicoes/traducao'
import { ENCANTADO, rosa, SISTEMA_DO_LABORATORIO, yume } from '../laboratorio/personas.testkit'
import { vistaParaJogador, type ContextoDoJogador } from './vistaDoJogador'

const YUME = 'p_yume'
const ROSA = 'p_rosa'
const personagens = [
  { ...yume.ficha, id: YUME, tipo: 'jogador' as const }, // as const: o literal do tipo da ficha, não conversão
  { ...rosa.ficha, id: ROSA, tipo: 'npc' as const },
]
const equipes: Equipe[] = [
  { id: 'eq_a', nome: 'Lado A', cor: '#3f7fbf', membros: [YUME] },
  { id: 'eq_b', nome: 'Lado B', cor: '#c0533a', membros: [ROSA] },
]
const cartas = [YUME, ROSA].map((id) => ({ id: `carta_${id}`, tokenId: `tok_${id}`, personagemId: id }))

function encantadaPelaYume(): SeloDaBatalha {
  const montada = { id: 'cond_encantado', nome: ENCANTADO.nome, tipo: ENCANTADO.tipo, pecas: ENCANTADO.pecas, prazo: ENCANTADO.prazo, saidas: ENCANTADO.saidas }
  const traduzido = traduzirCondicao(montada, { quemPos: { personagemId: YUME } })
  const turnos = traduzido.turnos ?? null
  return { id: 'selo_encantado', tokenId: `tok_${ROSA}`, nome: traduzido.nome, turnos, total: turnos, ...(traduzido.regras === undefined ? {} : { regras: traduzido.regras }), ...(traduzido.posPor === undefined ? {} : { posPor: traduzido.posPor }) }
}

/** O jogador da Yume, que vê as duas fichas. */
const daYume: ContextoDoJogador = {
  playerId: 'jog_yume',
  meusTokens: new Set([`tok_${YUME}`]),
  tokensNoRecorte: new Map([[`tok_${YUME}`, 'Yume'], [`tok_${ROSA}`, 'Rosa']]),
  meusPersonagens: new Set([YUME]),
  aliados: new Set(),
  equipes,
  personagens,
  sistema: SISTEMA_DO_LABORATORIO,
}

describe('L6d (i): o lado na carta que o jogador recebe', () => {
  it('a Rosa encantada pela Yume chega ao jogador com o Lado A; sem o selo, com o Lado B', () => {
    const daRosa = (selos: SeloDaBatalha[]) => vistaParaJogador({ turnos: { ...turnosVazios(), cartas, selos }, registro: [], regras: null }, daYume).cartas.find((carta) => carta.tokenId === `tok_${ROSA}`)
    expect(daRosa([encantadaPelaYume()])?.equipe).toEqual({ nome: 'Lado A', cor: '#3f7fbf' })
    expect(daRosa([])?.equipe).toEqual({ nome: 'Lado B', cor: '#c0533a' })
  })
})
