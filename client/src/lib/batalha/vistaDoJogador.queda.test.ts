// @vitest-environment node
/**
 * L5f DO LABORATÓRIO (linha 50 do rework das habilidades, caso 4; docs/design/laboratorio-de-mecanicas/PLANO.md §6, L5,
 * "Ficou da L5e" (b)): a queda do selo (D10, "Diminui atributo") é só do host. A carta que o JOGADOR recebe pela LAN
 * (`vistaParaJogador`) leva o selo da Rosa com o nome e os turnos, sem a `queda` nem as `quedasAMais`.
 */
import { describe, expect, it } from 'vitest'
import type { SeloDaBatalha } from './combate'
import type { Equipe } from './equipes'
import { turnosVazios } from './turnos'
import { rosa, SISTEMA_DO_LABORATORIO, yume } from '../laboratorio/personas.testkit'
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

const ENFRAQUECIDA: SeloDaBatalha = {
  id: 'selo_enfraquecida',
  tokenId: `tok_${ROSA}`,
  nome: 'Enfraquecida',
  turnos: 3,
  total: 3,
  queda: { passo: [{ alvo: 'forca', delta: -5 }], desde: 0, teto: 20 },
  quedasAMais: [{ passo: [{ alvo: 'agilidade', delta: -2 }], desde: 1 }],
}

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

describe('L5f (caso 4 da linha 50): o selo com queda chega ao jogador sem a queda', () => {
  it('a Rosa com o Enfraquecida: o jogador vê o selo, e nada da queda vai no fio', () => {
    const vista = vistaParaJogador({ turnos: { ...turnosVazios(), cartas, selos: [ENFRAQUECIDA] }, registro: [], regras: null }, daYume)
    const daRosa = vista.cartas.find((carta) => carta.tokenId === `tok_${ROSA}`)
    expect(daRosa?.selos?.map((selo) => selo.nome)).toEqual(['Enfraquecida'])
    const noFio = JSON.stringify(vista)
    expect(noFio).not.toContain('"queda"')
    expect(noFio).not.toContain('"quedasAMais"')
  })
})
