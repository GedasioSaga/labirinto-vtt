// @vitest-environment node
/**
 * L6c DO LABORATÓRIO (docs/design/laboratorio-de-mecanicas/PLANO.md §6, L6, "Ficou" (d)): a carta da ordem do mestre (a da
 * Arena) mostra o lado em que o encantado luta agora: a Rosa encantada pela Yume leva o "Lado A" e a cor dele; sem o selo, o
 * "Lado B" da montagem.
 */
import { describe, expect, it } from 'vitest'
import type { SeloDaBatalha } from '../../lib/batalha/combate'
import type { Equipe } from '../../lib/batalha/equipes'
import { turnosVazios } from '../../lib/batalha/turnos'
import { traduzirCondicao } from '../../lib/condicoes/traducao'
import { ENCANTADO, rosa, SISTEMA_DO_LABORATORIO, yume } from '../../lib/laboratorio/personas.testkit'
import { faixaDoMestre } from './dadosDaFaixa'

const YUME = 'p_yume'
const ROSA = 'p_rosa'
const personagens = [
  { ...yume.ficha, id: YUME, tipo: 'npc' as const }, // as const: o literal do tipo da ficha, não conversão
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

describe('L6c (d): o lado na carta da ordem do mestre', () => {
  it('a Rosa encantada pela Yume mostra o Lado A; sem o selo, o Lado B', () => {
    const daRosa = (selos: SeloDaBatalha[]) => faixaDoMestre({ turnos: { ...turnosVazios(), cartas, selos }, fichas: [], personagens, equipes, sistema: SISTEMA_DO_LABORATORIO }).cartas.find((carta) => carta.tokenId === `tok_${ROSA}`)
    expect(daRosa([encantadaPelaYume()])).toMatchObject({ equipe: 'Lado A', cor: '#3f7fbf' })
    expect(daRosa([])).toMatchObject({ equipe: 'Lado B', cor: '#c0533a' })
  })
})
