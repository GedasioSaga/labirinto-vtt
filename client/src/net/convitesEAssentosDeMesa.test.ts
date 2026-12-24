/**
 * O CONVITE COM TRÊS OU MAIS, QUEM ASSISTE E SENTA, E O LANCE QUE SAI JUNTO COM O GRITO (24/12/2026): o que a
 * conferência da base de cartas achou no host dos jogos de mesa.
 */
import { describe, expect, it } from 'vitest'
import { catalogoDosJogosDeMesa } from '../lib/catalogoDosJogosDeMesa'
import type { IdDoJogo } from '../lib/jogosDeMesa/contrato'
import type { LanceUno } from '../lib/jogosDeMesa/uno'
import { criarJogoDeMesaNoHost, type PessoaNaMesa, type SaidaDoJogoDeMesa } from './jogoDeMesaNoHost'

const pessoa = (nome: string): PessoaNaMesa => ({ tipo: 'jogador', playerId: nome, nome })
const MESTRE: PessoaNaMesa = { tipo: 'mestre' }

function montar(paginaAntiga: readonly string[] = []) {
  let n = 0
  const host = criarJogoDeMesaNoHost({
    conexaoDe: (id) => `c-${id}`,
    randomId: () => `id${(n += 1)}`,
    catalogo: catalogoDosJogosDeMesa,
    conhece: (playerId, jogo) => jogo !== 'uno' || !paginaAntiga.includes(playerId),
  })
  const desafiar = (propId: string, jogo: IdDoJogo, quem: PessoaNaMesa, convidados: PessoaNaMesa[]): { convite: string; outbound: SaidaDoJogoDeMesa[] } => {
    const { resultado, outbound } = host.desafiar({ propId, jogo, quem, convidados })
    if (!resultado.ok) throw new Error(resultado.motivo)
    return { convite: resultado.convite, outbound }
  }
  return { host, desafiar }
}
const para = (saidas: readonly SaidaDoJogoDeMesa[], nome: string) => saidas.filter((s) => s.clientId === `c-${nome}`).map((s) => s.msg)

describe('jogos de mesa: convite, quem assiste e o lance junto com o grito', () => {
  it('quem assiste a uma mesa e senta em outra para de receber a primeira; sentada, não assiste a outra', () => {
    const { host, desafiar } = montar()
    const damas = desafiar('m1', 'damas', pessoa('ana'), [pessoa('bia')]).convite
    host.responder(pessoa('bia'), damas, true)
    expect(para(host.assistir('eva', 'm1'), 'eva')).toMatchObject([{ partida: damas, lugar: null }])
    const dela = desafiar('m2', 'xadrez', pessoa('davi'), [pessoa('eva')]).convite
    host.responder(pessoa('eva'), dela, true)
    const lance = host.lance(pessoa('ana'), damas, 0, 0)
    expect(para(lance, 'bia')).toHaveLength(1)
    expect(para(lance, 'eva')).toEqual([])
    expect(para(host.assistir('eva', 'm1'), 'eva')).toEqual([{ type: 'jogoDeMesa.recusado', propId: 'm1', motivo: 'jogando' }])
  })

  it('o grito e a carta que saem antes da resposta valem os dois; a mesma carta duas vezes, não', () => {
    const { host, desafiar } = montar()
    const { convite } = desafiar('m1', 'uno', pessoa('ana'), [pessoa('bia')])
    let saidas = host.responder(pessoa('bia'), convite, true)
    for (let i = 0; i < 3000; i += 1) {
      const daVez = ['ana', 'bia'].flatMap((nome) => para(saidas, nome).flatMap((m) => (m.type === 'jogoDeMesa.estado' && m.vez === m.lugar ? [{ nome, m }] : [])))[0]
      if (daVez === undefined) throw new Error('ninguém na vez')
      const lances = (daVez.m.lances ?? []) as LanceUno[] // os do motor de Uno
      const [grito, carta] = [lances.findIndex((l) => l.tipo === 'gritar'), lances.findIndex((l) => l.tipo === 'jogar')]
      if (grito >= 0 && carta >= 0) {
        expect(host.lance(pessoa(daVez.nome), convite, daVez.m.versao, grito)).not.toEqual([])
        expect(host.lance(pessoa(daVez.nome), convite, daVez.m.versao, carta)).not.toEqual([])
        expect(host.lance(pessoa(daVez.nome), convite, daVez.m.versao, carta)).toEqual([])
        return
      }
      saidas = host.lance(pessoa(daVez.nome), convite, daVez.m.versao, Math.max(0, carta))
    }
    throw new Error('ninguém chegou a gritar antes de jogar')
  })

  it('com quatro chamados, a recusa de um só tira ele: quem convidou começa com quem aceitou, e quem não respondeu fica sabendo', () => {
    const { host, desafiar } = montar()
    const { convite } = desafiar('m1', 'uno', pessoa('ana'), [pessoa('bia'), MESTRE, pessoa('davi')])
    const recusa = host.responder(pessoa('bia'), convite, false)
    expect(para(recusa, 'bia')).toEqual([{ type: 'jogoDeMesa.conviteFechado', convite, motivo: 'Você recusou.' }])
    expect(para(recusa, 'ana')).toMatchObject([{ type: 'jogoDeMesa.convite', respostas: ['aceitou', 'recusou', 'espera', 'espera'] }])
    expect(host.doMestre()).toMatchObject({ convites: [{ lugarDoMestre: 2, respostas: ['aceitou', 'recusou', 'espera', 'espera'] }], avisos: [{ motivo: 'bia recusou.' }] })
    // Só ela na mesa: ainda não dá. A bia está livre para outra mesa.
    expect(host.responder(pessoa('ana'), convite, true)).toEqual([])
    expect(host.mesa('m2', MESTRE, [{ playerId: 'bia', nome: 'bia' }], false).convidaveis).toHaveLength(1)
    expect(para(host.responder(MESTRE, convite, true), 'ana')).toMatchObject([{ podeComecar: true }])
    const comeco = host.responder(pessoa('ana'), convite, true)
    expect(para(comeco, 'ana')).toMatchObject([{ type: 'jogoDeMesa.estado', nomes: ['ana', 'Mestre'], lugar: 0 }])
    expect(para(comeco, 'davi')).toEqual([{ type: 'jogoDeMesa.conviteFechado', convite, motivo: 'A partida começou sem você.' }])
    expect(para(comeco, 'bia')).toEqual([])
    expect(host.doMestre().partidas).toMatchObject([{ partida: convite, lugarDoMestre: 1 }])
  })

  it('truco a quatro parado em três: o convite segue aberto, e quem convidou joga com um deles ou chama outra pessoa', () => {
    const { host, desafiar } = montar()
    const colegas = ['bia', 'davi', 'eva'].map((nome) => ({ playerId: nome, nome }))
    const { convite } = desafiar('m1', 'truco', pessoa('ana'), [pessoa('bia'), MESTRE, pessoa('davi')])
    host.responder(pessoa('davi'), convite, false)
    host.responder(MESTRE, convite, true)
    const terceira = host.responder(pessoa('bia'), convite, true)
    expect(para(terceira, 'ana')).toMatchObject([{ type: 'jogoDeMesa.convite', soCom: [1, 2], podeChamar: true }])
    expect(para(host.chamar(pessoa('ana'), convite, null, colegas, true), 'ana')).toMatchObject([{ livres: [{ nome: 'davi' }, { nome: 'eva' }] }])
    // Só quem convidou chama. A Eva senta no lugar vazio, e com quatro a partida fecha as duplas.
    expect(host.chamar(pessoa('bia'), convite, pessoa('eva'), colegas, true)).toEqual([])
    expect(para(host.chamar(pessoa('ana'), convite, pessoa('eva'), colegas, true), 'eva')).toMatchObject([{ type: 'jogoDeMesa.convite', lugar: 3 }])
    host.responder(pessoa('eva'), convite, false)
    const comeco = host.responder(pessoa('ana'), convite, true, [1])
    expect(para(comeco, 'ana')).toMatchObject([{ type: 'jogoDeMesa.estado', nomes: ['ana', 'bia'], lugar: 0 }])
    expect(host.doMestre().convites).toEqual([])
    expect(host.doMestre().avisos.at(-1)).toMatchObject({ motivo: 'A partida começou sem você.' })
  })

  it('sem ninguém para jogar com ela o convite fecha; quem cai no meio conta como quem recusou', () => {
    const { host, desafiar } = montar()
    const { convite } = desafiar('m1', 'uno', pessoa('ana'), [pessoa('bia'), pessoa('davi')])
    expect(para(host.caiu('bia'), 'ana')).toMatchObject([{ type: 'jogoDeMesa.convite', respostas: ['aceitou', 'recusou', 'espera'] }])
    expect(para(host.responder(pessoa('davi'), convite, false), 'ana')).toEqual([{ type: 'jogoDeMesa.conviteFechado', convite, motivo: 'davi recusou.' }])
    expect(host.doMestre().convites).toEqual([])
  })

  it('a página antiga não é chamada para o jogo que não conhece, e o mestre lê quem precisa recarregar', () => {
    const { host, desafiar } = montar(['bia'])
    expect(host.desafiar({ propId: 'm1', jogo: 'uno', quem: pessoa('ana'), convidados: [pessoa('bia')] })).toEqual({ outbound: [], resultado: { ok: false, motivo: 'recarregar' } })
    expect(host.doMestre().avisos).toMatchObject([{ tipo: 'convite', jogo: 'uno', motivo: 'bia precisa recarregar a página.' }])
    const { convite, outbound } = desafiar('m1', 'uno', pessoa('ana'), [pessoa('bia'), pessoa('davi')])
    expect(para(outbound, 'bia')).toEqual([])
    expect(para(outbound, 'ana')).toMatchObject([{ respostas: ['aceitou', 'recarregar', 'espera'] }])
    // Ela não fica presa a um convite que nunca viu.
    expect(desafiar('m2', 'damas', MESTRE, [pessoa('bia')]).outbound).toHaveLength(1)
    host.responder(pessoa('davi'), convite, true)
    expect(para(host.responder(pessoa('ana'), convite, true), 'davi')).toMatchObject([{ type: 'jogoDeMesa.estado', nomes: ['ana', 'davi'] }])
  })
})
