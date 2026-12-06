// @vitest-environment node
/**
 * Migração das habilidades (docs/design/migracao-habilidades/PLANO.md, peças P7 a P9), com fichas inventadas: cada peça
 * nova leva a regra para o MESMO campo da linha que a tabela à mão usa (o motor já sabe jogar), e os leitores do motor
 * acham a regra pelo CARTÃO montado (R2), não só pelo id da tabela.
 */
import { describe, expect, it } from 'vitest'
import { ficha } from '../fichasDaFatiaB.testkit'
import { comDano, tecnica } from '../../laboratorio/personas.testkit'
import { combateVazio } from '../combate'
import { manterNaVez } from '../custoPorTurno'
import { chavesDoDono, gastaACarga, mecanicaDoCartao, perguntasDoGolpe, somaCorpoACorpo } from '../mecanicasAMao'
import { lerMecanica, precisaDaVersao15, type MecanicaV1 } from './modelo'

const BASE = ficha('Inventada', { forca: 10 }, { hp: 500, sp: 100, escudo: 0 }, {})
/** A raça da tabela que soma +20 no corpo a corpo e pergunta a vantagem só no golpe corpo a corpo. */
const OGRA = { ...BASE, escolhas: { ...BASE.escolhas, raca: 'Ogro' } }

const motivo = (mecanica: Record<string, unknown>): string => {
  const lida = lerMecanica({ versao: 15, acao: 'simples', custos: [], alvo: { quem: 'escolha', forma: { tipo: 'um' } }, teste: { tipo: 'reacao' }, efeitos: [], limite: {}, ...mecanica })
  return lida.tipo === 'invalida' ? lida.motivo : lida.tipo
}

describe('P7: corpo a corpo sem a raça', () => {
  it('a linha é a da tabela à mão (corpoACorpo sem somar a raça): a técnica não soma o +20, mas conta como corpo a corpo (a pergunta da raça vem)', () => {
    const golpe = (nome: string, semRaca: boolean) => tecnica(nome, OGRA, (g): MecanicaV1 => ({ ...g, custos: [], dano: comDano(g, 30), alvo: { ...g.alvo, corpoACorpo: true, ...(semRaca ? { corpoACorpoSemRaca: true } : {}) } }))
    const [chute, soco] = [golpe('Chute Inventado', true), golpe('Soco Inventado', false)]
    const longe = tecnica('Tiro Inventado', OGRA, (g): MecanicaV1 => ({ ...g, custos: [], dano: comDano(g, 30) }))
    const chaves = chavesDoDono({ ...OGRA, abas: { ...OGRA.abas, habilidades: [chute, soco, longe] } })
    const perguntas = (cartao: typeof chute) => perguntasDoGolpe(cartao, chaves).map((pergunta) => pergunta.chave)
    expect([
      mecanicaDoCartao(chute)?.corpoACorpo,
      mecanicaDoCartao(soco)?.corpoACorpo,
      [somaCorpoACorpo(chaves, chute, false), somaCorpoACorpo(chaves, soco, false)],
      [perguntas(chute), perguntas(longe)],
      motivo({ alvo: { quem: 'escolha', forma: { tipo: 'um' }, corpoACorpoSemRaca: true } }).includes('corpo a corpo'),
      precisaDaVersao15({ alvo: { quem: 'escolha', forma: { tipo: 'um' }, corpoACorpo: true, corpoACorpoSemRaca: true } }),
    ]).toEqual([{ somaDaRaca: false }, { somaDaRaca: true }, [0, 20], [['vantagemDeOgro'], []], true, true])
  })
})

describe('P8 e P9: a mantida que dá carga e o dreno no fim da vez', () => {
  it('P8: a linha é a da tabela à mão (mantida.cargaPorVez); pelo cartão montado, 2 vezes mantidas = Concentração 2 e usar não gasta a guardada', () => {
    const campo = tecnica('Campo Inventado', BASE, (g): MecanicaV1 => ({ ...g, dano: comDano(g, 5), custos: [{ recurso: 'sp', quanto: { fixo: 4 }, quando: 'porTurno', cargaPorVez: true }] }))
    const duas = manterNaVez(manterNaVez(combateVazio(), campo), campo)
    expect([
      mecanicaDoCartao(campo)?.mantida?.cargaPorVez,
      duas.carga,
      gastaACarga(campo),
      motivo({ custos: [{ recurso: 'sp', quanto: { fixo: 4 }, quando: 'aoUsar', cargaPorVez: true }] }).includes('mantida'),
      precisaDaVersao15({ custos: [{ recurso: 'sp', quanto: { fixo: 4 }, quando: 'porTurno', cargaPorVez: true }] }),
    ]).toEqual([true, 2, false, true, true])
  })

  it('P9: a linha é a da tabela à mão (drenoNoFimDaVez, o selo sem o dreno dele) e a leitura recusa o dreno com outro selo', () => {
    const dreno = { alvoSp: 12, donoSp: 8, donoHpPorcento: 2 }
    const brasa = tecnica('Brasa Inventada', BASE, (g): MecanicaV1 => ({ ...g, custos: [], dano: comDano(g, 10), efeitos: [{ tipo: 'selo', nome: 'Brasa Inventada', duracao: 'ateTirar', natureza: 'debuff', drenoNoFimDaVez: dreno }] }))
    const linha = mecanicaDoCartao(brasa)
    const comOutro = motivo({ efeitos: [{ tipo: 'selo', nome: 'Brasa', duracao: 2, drenoNoFimDaVez: dreno }, { tipo: 'selo', nome: 'Atordoado', duracao: 1 }] })
    expect([linha?.drenoNoFimDaVez, linha?.selo, comOutro.includes('um selo só'), precisaDaVersao15({ efeitos: [{ tipo: 'selo', nome: 'Brasa', duracao: 2, drenoNoFimDaVez: dreno }] })]).toEqual([
      dreno,
      { nome: 'Brasa Inventada', turnos: null, natureza: 'debuff' },
      true,
      true,
    ])
  })
})
