/**
 * JOGOS DE MESA, lado do host (fatia F3 de docs/design/jogos-de-mesa/PLANO.md):
 * convite, aceite, estado por lugar, recusa, lance por índice, desistência e
 * expulsão, com o motor de mentira (2 lugares, lance = número).
 */
import { describe, expect, it } from 'vitest'
import { motorDeMentira } from './jogoDeMesa.fixture'
import { domino } from '../lib/jogosDeMesa/domino'
import { textoDasRespostas } from '../minigames/mesa/comum'
import { propsDoTabuleiro } from '../minigames/mesa/visaoNoFio'
import { criarJogoDeMesaNoHost, type PessoaNaMesa, type SaidaDoJogoDeMesa } from './jogoDeMesaNoHost'
import { parseJogoDeMesaHostMessage } from './protocoloDoJogoDeMesa'

const BIA: PessoaNaMesa = { tipo: 'jogador', playerId: 'bia', nome: 'Bia' }
const CAIO: PessoaNaMesa = { tipo: 'jogador', playerId: 'caio', nome: 'Caio' }
const DAVI: PessoaNaMesa = { tipo: 'jogador', playerId: 'davi', nome: 'Davi' }
const MESTRE: PessoaNaMesa = { tipo: 'mestre' }

function montar() {
  let n = 0
  const conexoes = new Map([['bia', 'c-bia'], ['caio', 'c-caio'], ['davi', 'c-davi']])
  const host = criarJogoDeMesaNoHost({ conexaoDe: (id) => conexoes.get(id) ?? null, randomId: () => `id${++n}`, catalogo: { damas: motorDeMentira, uno: { ...motorDeMentira, id: 'uno', lugares: { min: 2, max: 8 } } } })
  return { host, conexoes }
}

const para = (saidas: readonly SaidaDoJogoDeMesa[], clientId: string) => saidas.filter((s) => s.clientId === clientId).map((s) => s.msg)

/** Bia desafia `adversario` na mesa m1 e ele aceita: devolve o id da partida (o mesmo do convite). */
function comecarPartida(host: ReturnType<typeof montar>['host'], adversario: PessoaNaMesa = CAIO): string {
  const { resultado } = host.desafiar({ propId: 'm1', jogo: 'damas', quem: BIA, convidados: [adversario] })
  if (!resultado.ok) throw new Error(resultado.motivo)
  host.responder(adversario, resultado.convite, true)
  return resultado.convite
}

describe('jogoDeMesaNoHost', () => {
  it('convite a quem desafia e ao convidado; todos aceitam → cada lugar recebe o estado com a visão SÓ dele e os lances só na vez', () => {
    const { host } = montar()
    const { outbound, resultado } = host.desafiar({ propId: 'm1', jogo: 'damas', quem: BIA, convidados: [CAIO] })
    expect(resultado).toEqual({ ok: true, convite: 'id1' })
    expect(para(outbound, 'c-bia')).toEqual([{ type: 'jogoDeMesa.convite', convite: 'id1', jogo: 'damas', de: 'Bia', nomes: ['Bia', 'Caio'], lugar: 0 }])
    expect(para(outbound, 'c-caio')).toEqual([{ type: 'jogoDeMesa.convite', convite: 'id1', jogo: 'damas', de: 'Bia', nomes: ['Bia', 'Caio'], lugar: 1 }])

    const comeco = host.responder(CAIO, 'id1', true)
    const base = { type: 'jogoDeMesa.estado', partida: 'id1', jogo: 'damas', versao: 0, nomes: ['Bia', 'Caio'], conectados: [true, true], vez: 0 }
    expect(para(comeco, 'c-bia')).toEqual([{ ...base, lugar: 0, visao: { total: 0, segredo: 'segredo do 0' }, lances: [1, 2] }])
    expect(para(comeco, 'c-caio')).toEqual([{ ...base, lugar: 1, visao: { total: 0, segredo: 'segredo do 1' } }])
    expect(host.mesa('m1', CAIO, [], true).emAndamento).toEqual({ partida: 'id1', jogo: 'damas', nomes: ['Bia', 'Caio'] })
  })

  it('Bia desafia o mestre: o convite e depois a visão do lugar dele aparecem em doMestre, e o lance do mestre vale', () => {
    const { host } = montar()
    host.desafiar({ propId: 'm1', jogo: 'damas', quem: BIA, convidados: [MESTRE] })
    expect(host.doMestre().convites).toMatchObject([{ convite: 'id1', lugarDoMestre: 1, nomes: ['Bia', 'Mestre'] }])
    host.responder(MESTRE, 'id1', true)
    const lanceDaBia = host.lance(BIA, 'id1', 0, 1)
    expect(para(lanceDaBia, 'c-bia')).toMatchObject([{ versao: 1, vez: 1, visao: { total: 2 } }])
    expect(host.doMestre().partidas).toMatchObject([{ partida: 'id1', lugarDoMestre: 1, versao: 1, vez: 1, visao: { total: 2, segredo: 'segredo do 1' }, lances: [1, 2] }])
    expect(para(host.lance(MESTRE, 'id1', 1, 0), 'c-bia')).toMatchObject([{ versao: 2, vez: 0, visao: { total: 3 } }])
  })

  it('a recusa fecha o convite para todos, e a mesa fica livre de novo', () => {
    const { host } = montar()
    host.desafiar({ propId: 'm1', jogo: 'damas', quem: BIA, convidados: [CAIO] })
    expect(host.desafiar({ propId: 'm1', jogo: 'damas', quem: CAIO, convidados: [MESTRE] }).resultado).toEqual({ ok: false, motivo: 'ocupado' })
    const recusa = host.responder(CAIO, 'id1', false)
    const fechado = { type: 'jogoDeMesa.conviteFechado', convite: 'id1', motivo: 'Caio recusou.' }
    expect(para(recusa, 'c-bia')).toEqual([fechado])
    expect(para(recusa, 'c-caio')).toEqual([fechado])
    expect(host.doMestre().convites).toEqual([])
    expect(host.desafiar({ propId: 'm1', jogo: 'damas', quem: CAIO, convidados: [MESTRE] }).resultado.ok).toBe(true)
  })

  it('convite a três: quem caiu aparece como quem caiu, e não como quem recusou; a página de antes ainda lê o cartão', () => {
    const { host, conexoes } = montar()
    host.desafiar({ propId: 'm1', jogo: 'uno', quem: BIA, convidados: [CAIO, DAVI, MESTRE] })
    conexoes.delete('caio')
    const [cartao] = para(host.caiu('caio'), 'c-bia')
    if (cartao?.type !== 'jogoDeMesa.convite') throw new Error('a Bia devia receber o convite de novo')
    expect(cartao).toMatchObject({ respostas: ['aceitou', 'recusou', 'espera', 'espera'], cairam: [1] })
    host.responder(DAVI, 'id1', false)
    expect(host.doMestre().convites).toMatchObject([{ respostas: ['aceitou', 'recusou', 'recusou', 'espera'], cairam: [1] }])
    const lido = parseJogoDeMesaHostMessage(JSON.parse(JSON.stringify(cartao)))
    expect(lido).toEqual(cartao)
    expect(textoDasRespostas(cartao.nomes, cartao.respostas ?? [], cartao.cairam)).toBe('Caio caiu. Faltam Davi e Mestre responder.')
    // Voltou e foi chamado de novo: o lugar dele volta a esperar.
    conexoes.set('caio', 'c-caio-2')
    const colegas = [{ playerId: 'caio', nome: 'Caio' }]
    const [deNovo] = para(host.chamar(BIA, 'id1', CAIO, colegas, false), 'c-bia')
    expect(deNovo).toMatchObject({ respostas: ['aceitou', 'espera', 'recusou', 'espera'] })
    expect(deNovo).not.toHaveProperty('cairam')
  })

  it('lance fora da vez, de versão velha ou de índice que não existe morre calado', () => {
    const { host } = montar()
    const partida = comecarPartida(host)
    expect(host.lance(CAIO, partida, 0, 0)).toEqual([])
    expect(host.lance(BIA, partida, 9, 0)).toEqual([])
    expect(host.lance(BIA, partida, 0, 2)).toEqual([])
    expect(host.lance(BIA, 'outra', 0, 0)).toEqual([])
    expect(host.lance(BIA, partida, 0, 0)).toHaveLength(2)
    // O mesmo clique chegando duas vezes: a versão 0 já passou.
    expect(host.lance(CAIO, partida, 0, 0)).toEqual([])
  })

  it('queda: o outro lugar recebe o estado com quem caiu desligado (a partida espera); a volta religa e reenvia o estado', () => {
    const { host, conexoes } = montar()
    const partida = comecarPartida(host)
    conexoes.delete('caio')
    expect(para(host.caiu('caio'), 'c-bia')).toMatchObject([{ type: 'jogoDeMesa.estado', partida, versao: 0, conectados: [true, false] }])
    conexoes.set('caio', 'c-caio-2')
    const volta = host.entrou('caio')
    expect(para(volta, 'c-caio-2')).toMatchObject([{ type: 'jogoDeMesa.estado', partida, lugar: 1, conectados: [true, true] }])
    expect(para(volta, 'c-bia')).toMatchObject([{ type: 'jogoDeMesa.estado', partida, conectados: [true, true] }])
  })

  it('o mestre fica sabendo por quê: recusa, desistência e fim viram aviso dele; o que ele mesmo faz não', () => {
    const { host } = montar()
    host.desafiar({ propId: 'm1', jogo: 'damas', quem: BIA, convidados: [CAIO] })
    host.responder(CAIO, 'id1', false)
    const mestreRecusa = host.desafiar({ propId: 'm1', jogo: 'damas', quem: BIA, convidados: [MESTRE] }).resultado
    if (!mestreRecusa.ok) throw new Error(mestreRecusa.motivo)
    host.responder(MESTRE, mestreRecusa.convite, false)
    const partida = comecarPartida(host)
    host.desistir(CAIO, partida)
    const ateOAlvo = comecarPartida(host)
    host.lance(BIA, ateOAlvo, 0, 1)
    host.lance(CAIO, ateOAlvo, 1, 1)
    host.lance(BIA, ateOAlvo, 2, 0)
    const contraOMestre = comecarPartida(host, MESTRE)
    host.desistir(MESTRE, contraOMestre)

    const avisos = host.doMestre().avisos
    expect(avisos).toMatchObject([
      { tipo: 'convite', jogo: 'damas', nomes: ['Bia', 'Caio'], lugarDoMestre: null, motivo: 'Caio recusou.' },
      { tipo: 'partida', jogo: 'damas', nomes: ['Bia', 'Caio'], motivo: 'Caio desistiu.' },
      { tipo: 'partida', jogo: 'damas', nomes: ['Bia', 'Caio'], resultado: { vencedores: [0], motivo: 'chegou ao alvo' } },
    ])
    expect(new Set(avisos.map((a) => a.id)).size).toBe(3)
  })

  it('juntar ("É ela"): o lugar da Bia (2) passa à Bia de antes, que segue jogando com o mesmo nome', () => {
    const { host } = montar()
    const bia2: PessoaNaMesa = { tipo: 'jogador', playerId: 'bia2', nome: 'Bia (2)' }
    host.desafiar({ propId: 'm1', jogo: 'damas', quem: bia2, convidados: [CAIO] })
    host.responder(CAIO, 'id1', true)
    host.juntar('bia2', { playerId: 'bia', nome: 'Bia' })
    expect(host.lance(bia2, 'id1', 0, 0)).toEqual([])
    expect(para(host.lance(BIA, 'id1', 0, 0), 'c-caio')).toMatchObject([{ versao: 1, nomes: ['Bia', 'Caio'] }])
  })

  it('desistir e expulsão dão fim a lugares e a quem assiste, e liberam a mesa', () => {
    const { host } = montar()
    const primeira = comecarPartida(host)
    expect(para(host.assistir('davi', 'm1'), 'c-davi')).toMatchObject([{ type: 'jogoDeMesa.estado', lugar: null, visao: { total: 0, segredo: null } }])
    const desistencia = host.desistir(CAIO, primeira)
    const fim = { type: 'jogoDeMesa.fim', partida: primeira, resultado: { vencedores: [0], empate: false, motivo: 'desistência' } }
    for (const clientId of ['c-bia', 'c-caio', 'c-davi']) expect(para(desistencia, clientId)).toContainEqual(fim)
    expect(host.mesa('m1', BIA, [], true).emAndamento).toBeUndefined()

    const segunda = comecarPartida(host)
    const expulsao = host.esquecer('bia')
    expect(para(expulsao, 'c-caio')).toContainEqual({ type: 'jogoDeMesa.fim', partida: segunda, resultado: { vencedores: [1], empate: false, motivo: 'desistência' } })
    expect(host.mesa('m1', CAIO, [], true).emAndamento).toBeUndefined()
  })

  it('dominó a quatro sem o mestre: o cancelado libera a mesa, a partida vai até o fim com cada um vendo só a própria mão, e quem sai no meio encerra para os quatro', () => {
    let n = 0
    const host = criarJogoDeMesaNoHost({ conexaoDe: (id) => `c-${id}`, randomId: () => `id${++n}`, catalogo: { domino } })
    const EVA: PessoaNaMesa = { tipo: 'jogador', playerId: 'eva', nome: 'Eva' }
    const amigos = [BIA, CAIO, DAVI, EVA]
    const canais = ['c-bia', 'c-caio', 'c-davi', 'c-eva']
    const convidar = (): string => {
      const { resultado } = host.desafiar({ propId: 'm1', jogo: 'domino', quem: BIA, convidados: [CAIO, DAVI, EVA] })
      if (!resultado.ok) throw new Error(resultado.motivo)
      return resultado.convite
    }
    /** As mãos que cada canal recebeu, depois de conferir que nenhuma veio na mensagem de outro. */
    const lerMesa = (saidas: readonly SaidaDoJogoDeMesa[]) => {
      const vistas = canais.map((canal, lugar) => {
        const [estado] = para(saidas, canal).flatMap((msg) => (msg.type === 'jogoDeMesa.estado' ? [msg] : []))
        const lido = estado === undefined ? null : propsDoTabuleiro('domino', estado.visao, estado.lances)
        if (estado === undefined || lido?.jogo !== 'domino') throw new Error(`${canal} ficou sem o estado`)
        expect(estado.lugar).toBe(lugar)
        return { versao: estado.versao, vez: estado.vez, lances: estado.lances ?? [], mao: lido.visao.minhaMao ?? [], tudo: JSON.stringify(estado.visao) }
      })
      vistas.forEach((vista, lugar) => vistas.forEach((outra, l) => {
        if (l !== lugar) for (const peca of outra.mao) expect(vista.tudo, `${canais[lugar]} viu a mão de ${canais[l]}`).not.toContain(JSON.stringify(peca))
      }))
      return vistas
    }

    const primeiro = convidar()
    host.responder(CAIO, primeiro, true)
    const cancelado = host.cancelar(BIA, primeiro)
    for (const canal of canais) expect(para(cancelado, canal)).toEqual([{ type: 'jogoDeMesa.conviteFechado', convite: primeiro, motivo: 'Bia cancelou o desafio.' }])

    const comecar = () => {
      const partida = convidar()
      host.responder(CAIO, partida, true)
      host.responder(DAVI, partida, true)
      return { partida, saidas: host.responder(EVA, partida, true) }
    }
    const { partida, saidas } = comecar()
    let ultimas = saidas
    let lances = 0
    while (!ultimas.some((s) => s.msg.type === 'jogoDeMesa.fim')) {
      const vistas = lerMesa(ultimas)
      const vez = vistas[0]?.vez ?? -1
      const [quem, vista] = [amigos[vez], vistas[vez]]
      if (quem === undefined || vista === undefined) throw new Error('ninguém na vez')
      expect(vistas.map((v) => v.lances.length > 0)).toEqual(amigos.map((_, l) => l === vez))
      ultimas = host.lance(quem, partida, vista.versao, 0)
      lances += 1
      expect(lances).toBeLessThan(200)
    }
    expect(lances).toBeGreaterThan(8)
    for (const canal of canais) expect(para(ultimas, canal)).toContainEqual(expect.objectContaining({ type: 'jogoDeMesa.fim', partida }))

    const segunda = comecar().partida
    const saida = host.desistir(DAVI, segunda)
    const resultado: unknown = expect.objectContaining({ vencedores: [1, 3], empate: false, motivo: 'desistência: a outra dupla venceu' })
    for (const canal of canais) expect(para(saida, canal)).toContainEqual({ type: 'jogoDeMesa.fim', partida: segunda, resultado })
    expect(host.mesa('m1', BIA, [], true).emAndamento).toBeUndefined()
  })
})
