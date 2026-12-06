// @vitest-environment node
/**
 * Migração das habilidades (docs/design/migracao-habilidades/PLANO.md, peças P10 a P12), com fichas inventadas: cada peça
 * nova leva a regra para o MESMO campo da linha que a tabela à mão usa (o motor já sabe jogar), e os leitores do motor
 * acham a regra pelo CARTÃO montado (R2), não só pelo id da tabela.
 */
import { describe, expect, it } from 'vitest'
import { ficha } from '../fichasDaFatiaB.testkit'
import { comDano, tecnica } from '../../laboratorio/personas.testkit'
import { chavesDoDono, mecanicaDoCartao, motivoDoEvoluirPelaMecanica, rebatePertoDe, somaContraOSelo } from '../mecanicasAMao'
import { MOTIVO_DO_EVOLUIR_PEDE } from './leitura'
import { lerMecanica, precisaDaVersao15, type MecanicaV1 } from './modelo'

const BASE = ficha('Inventada', { forca: 10 }, { hp: 500, sp: 100, escudo: 0 }, {})
const DEVOLVE = { tipo: 'devolve', escolha: false, divide: 1, soma: 'forca' }

const motivo = (mecanica: Record<string, unknown>): string => {
  const lida = lerMecanica({ versao: 15, acao: 'simples', custos: [], alvo: { quem: 'escolha', forma: { tipo: 'um' } }, teste: { tipo: 'reacao' }, efeitos: [], limite: {}, ...mecanica })
  return lida.tipo === 'invalida' ? lida.motivo : lida.tipo
}

/** A passiva inventada que põe o selo no oponente; com `reforco`, o dono soma esse dano nos golpes contra quem tem o selo. */
const olhar = (reforco: number | null) =>
  tecnica('Olhar Inventado', BASE, (g): MecanicaV1 => ({ ...g, uso: 'passiva', custos: [], efeitos: [{ tipo: 'selo', nome: 'Analisado Inventado', duracao: 'ateTirar', natureza: 'debuff', ...(reforco === null ? {} : { danoDoDonoContra: reforco }) }] }), 'debuff')

describe('P10: o rebate do Devolve o golpe', () => {
  it('a linha é a da tabela à mão (rebate com a soma e o perto, sem o devolve); a leitura recusa o rebate com outra volta e com a defesa da Reação', () => {
    const trovao = tecnica('Trovão Inventado', BASE, (g): MecanicaV1 => ({ ...g, uso: 'ativaOuReacao', limite: { overload: true }, custos: [], dano: comDano(g, 40), pecas: [{ tipo: 'devolve', escolha: false, divide: 1, soma: 'forca', doQueChega: { perto: { tipo: 'frente', lado: 6 } } }] }))
    const linha = mecanicaDoCartao(trovao)
    expect([
      linha?.rebate,
      linha?.devolve,
      rebatePertoDe(trovao),
      motivo({ uso: 'ativaOuReacao', pecas: [{ ...DEVOLVE, porcento: 50, doQueChega: {} }] }).includes('rebate'),
      motivo({ uso: 'ativaOuReacao', reacao: { defesa: { tipo: 'anula' } }, pecas: [{ ...DEVOLVE, doQueChega: {} }] }).includes('rebate'),
      precisaDaVersao15({ pecas: [{ tipo: 'devolve', escolha: false, divide: 1, soma: '', doQueChega: {} }] }),
    ]).toEqual([{ soma: 'Força', perto: { tipo: 'frente', lado: 6 } }, undefined, { tipo: 'frente', lado: 6 }, true, true, true])
  })
})

describe('P11 e P12: o selo da passiva que reforça o dono e a Evolução que pede e volta', () => {
  it('P11: a linha é a da tabela à mão (contraOSeloDaPassiva); pelo cartão da ficha do dono, o selo dele soma o dano; fora da passiva, a leitura recusa', () => {
    const passiva = olhar(15)
    const dono = { ...BASE, abas: { ...BASE.abas, habilidades: [passiva] } }
    const selo = { tokenId: 'tok-alvo', cartaoId: passiva.id, donoId: dono.id }
    expect([
      mecanicaDoCartao(passiva)?.contraOSeloDaPassiva,
      somaContraOSelo([selo], 'tok-alvo', dono.id, chavesDoDono(dono)),
      somaContraOSelo([selo], 'tok-outro', dono.id, chavesDoDono(dono)),
      motivo({ efeitos: [{ tipo: 'selo', nome: 'Analisado', duracao: 2, danoDoDonoContra: 15 }] }).includes('passiva'),
      precisaDaVersao15({ efeitos: [{ tipo: 'selo', nome: 'Analisado', duracao: 2, danoDoDonoContra: 15 }] }),
    ]).toEqual([{ dano: 15 }, 15, 0, true, true])
  })

  it('P12: a linha é a da tabela à mão (evoluirPede, voltaDepoisDoOverload); pelo cartão, evoluir pede o selo da passiva do dono', () => {
    const passiva = olhar(null)
    const cacada = tecnica('Caçada Inventada', BASE, (g): MecanicaV1 => ({ ...g, custos: [], dano: comDano(g, 30), evolucao: { pedeOSeloDe: passiva.id, voltaDepoisDoOverload: true } }))
    const linha = mecanicaDoCartao(cacada)
    const selo = { cartaoId: passiva.id, donoId: BASE.id }
    expect([
      linha?.evoluirPede,
      linha?.voltaDepoisDoOverload,
      motivoDoEvoluirPelaMecanica(cacada, [], BASE.id),
      motivoDoEvoluirPelaMecanica(cacada, [selo], BASE.id),
      motivoDoEvoluirPelaMecanica(cacada, [{ ...selo, opcao: 'Outra opção' }], BASE.id),
      motivo({ evolucao: {} }).includes('evolução'),
      precisaDaVersao15({ evolucao: { voltaDepoisDoOverload: true } }),
    ]).toEqual([{ cartaoId: passiva.id, motivo: MOTIVO_DO_EVOLUIR_PEDE }, true, MOTIVO_DO_EVOLUIR_PEDE, null, MOTIVO_DO_EVOLUIR_PEDE, true, true])
  })
})
