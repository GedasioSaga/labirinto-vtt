// @vitest-environment node
/**
 * Migração das habilidades (docs/design/migracao-habilidades/PLANO.md, P10 e P12), o balanceador com fichas inventadas:
 * - P10: o robô rebate por perto (B7b) com a técnica MONTADA que rebate: o Overload no colega sai pela dona, saída Contra.
 * - P12: o menu que o robô lê (`golpesDeHabilidade`): depois da evoluída (Overload) usada, a base montada que "volta depois
 *   do Overload" sai livre de novo; sem a peça, segue apagada ("Evoluiu: use ...").
 */
import { describe, expect, it } from 'vitest'
import { golpesDeHabilidade } from '../../components/batalha/dadosDoMenu'
import type { AlvoDoGolpe, GolpeDaBatalha } from '../batalha/combate'
import { ficha } from '../batalha/fichasDaFatiaB.testkit'
import type { MecanicaV1 } from '../batalha/mecanica/modelo'
import { comDano, tecnica } from '../laboratorio/personas.testkit'
import type { CartaoDaFicha, Personagem } from '../personagem'
import { SISTEMA_DO_TESTE } from './fichasDeTreino.testkit'
import { escolhasDoRobo, type QuemReage } from './roboDaReacao'

const comAs = (base: Personagem, habilidades: CartaoDaFicha[]): Personagem => ({ ...base, abas: { ...base.abas, habilidades } })

describe('migração das habilidades, P10 e P12, no robô', () => {
  it('P10: o Overload no colega que não se defende sai pela técnica montada que rebate de perto (só com o mapa)', () => {
    const base = ficha('Dona Inventada', { forca: 50 }, { hp: 700, sp: 200, escudo: 0 }, {})
    const trovao = tecnica('Trovão Inventado', base, (g): MecanicaV1 => ({ ...g, uso: 'ativaOuReacao', limite: { overload: true }, custos: [], dano: comDano(g, 40), pecas: [{ tipo: 'devolve', escolha: false, divide: 1, soma: 'forca', doQueChega: { perto: { tipo: 'frente', lado: 6 } } }] }))
    const dona = comAs(base, [trovao])
    const colega = ficha('Colega Inventado', { forca: 20, agilidade: 20 }, { hp: 600, sp: 100, escudo: 0 }, {})
    const golpe: GolpeDaBatalha = { id: 'g1', linhaId: 'l1', cartaId: 'c1', rodada: 1, atacanteTokenId: 'tok_bruto', atacantePersonagemId: null, autor: { tipo: 'mestre' }, nome: 'Overload', surpresa: false, overload: true, perfurante: false, alvos: [] }
    const alvo: AlvoDoGolpe = { tokenId: 'tok_colega', personagemId: 'colega', dano: 300, podeReagir: true, porPerto: ['tok_dona'] }
    const lido = (personagem: Personagem): QuemReage => ({ personagem, sistema: SISTEMA_DO_TESTE, combate: undefined, vida: null })
    const escolhas = (mapa: boolean) => escolhasDoRobo({ reacoes: true, contraAtaque: false, mapa }, () => lido(colega), () => 0, (tokenId) => (tokenId === 'tok_dona' ? lido(dona) : null))
    expect([escolhas(true)?.tecnica(golpe, alvo) ?? null, escolhas(false)?.tecnica(golpe, alvo) ?? null]).toEqual([{ tipo: 'tecnica', golpeId: 'g1', tokenId: 'tok_colega', cartaoId: trovao.id, saida: 'contra', custo: null, por: 'tok_dona' }, null])
  })

  it('P12: depois da evoluída (Overload) usada, a base montada com "volta depois do Overload" fica livre no menu; sem a peça, apagada', () => {
    const base = ficha('Dona Inventada', { forca: 50 }, { hp: 700, sp: 200, escudo: 0 }, {})
    const maior = tecnica('Caçada Maior Inventada', base, (g): MecanicaV1 => ({ ...g, limite: { overload: true }, custos: [], dano: comDano(g, 90) }))
    const cacada = (volta: boolean): CartaoDaFicha => {
      const montada = tecnica('Caçada Inventada', base, (g): MecanicaV1 => ({ ...g, custos: [], dano: comDano(g, 30), ...(volta ? { evolucao: { voltaDepoisDoOverload: true } } : {}) }))
      return { ...montada, extras: [...montada.extras, { nome: 'Evolution', valor: 'Vira a Caçada Maior Inventada, como Overload' }, { nome: 'Evolui para', valor: 'Caçada Maior Inventada' }] }
    }
    const motivo = (volta: boolean): string | null => {
      const daBase = cacada(volta)
      const combate = { recargas: {}, usos: {}, overload: true, carga: 0 as const, armas: [], evoluidas: [daBase.id] }
      const golpe = golpesDeHabilidade(comAs(base, [daBase, maior]), SISTEMA_DO_TESTE, combate, null, null).find((candidato) => candidato.cartaoId === daBase.id)
      return golpe === undefined ? 'sem o golpe' : golpe.motivo
    }
    expect([motivo(true), motivo(false)?.startsWith('Evoluiu')]).toEqual([null, true])
  })
})
