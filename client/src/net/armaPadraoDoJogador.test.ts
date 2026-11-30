import { describe, expect, it } from 'vitest'
import { createHostSession } from './hostSession'
import { createEmptyMap } from '../lib/mapFactory'
import { lerMudanca } from '../lib/nuvem/caminho'
import { pedidoDeArmaPadrao } from '../lib/nuvem/mochilaDoJogador'
import { novoPersonagem } from '../lib/personagem'
import { SISTEMA_ONE_PIECE } from '../lib/sistemaOnePiece'
import type { CarriedItem, MapData, Token } from '../types/map'

// ARMA PADRÃO PELA TELA DO JOGADOR (bug aberto de 28/11/2026, rodada 3): o dono marca a arma equipada
// que a técnica com "Dano da Arma" usa, na LAN (`mochila.padrao`, que o host confere) e no site (o pedido
// pela nuvem). Um segundo jogador tentando prova que o host só aceita a ficha DELE.

const CODIGO = 'PADR01'
const ESPADA: CarriedItem = { id: 'vaga-espada', nome: 'Espada', tipo: 'corpo', equipado: true }
const MACHADO: CarriedItem = { id: 'vaga-machado', nome: 'Machado', tipo: 'corpo', equipado: true }

function token(id: string, extra: Partial<Token> = {}): Token {
  return { id, characterId: null, name: 'Herói', x: 100, y: 100, size: 1, image: null, ...extra }
}

function mapa(): MapData {
  return { ...createEmptyMap('m1', 'Mesa', 40, 40, 50), tokens: [token('tok-ana', { mochila: [ESPADA, MACHADO] }), token('tok-beto')] }
}

function mesaComDoisJogadores() {
  let n = 0
  const session = createHostSession({ code: CODIGO, visionRadius: 2000, now: () => 0, randomId: () => `id-${++n}` })
  const entrar = (clientId: string, nome: string): string => {
    const r = session.handleMessage(clientId, JSON.stringify({ type: 'join', code: CODIGO, name: nome }), mapa())
    const welcome = r.outbound.find((o) => o.msg.type === 'welcome')
    if (welcome === undefined || welcome.msg.type !== 'welcome') throw new Error('join não devolveu welcome')
    return welcome.msg.playerId
  }
  session.assignToken(entrar('c1', 'Ana'), 'tok-ana')
  session.assignToken(entrar('c2', 'Beto'), 'tok-beto')
  return session
}

const pedido = (tokenId: string, vagaId: string, marcar: boolean): string => JSON.stringify({ type: 'mochila.padrao', reqId: 'r1', tokenId, vagaId, marcar })

describe('o jogador marca a Arma padrão pela tela dele', () => {
  it('LAN: a dona marca o Machado e o host grava a marca só nele; o Beto, na ficha dela, é recusado sem gravar', () => {
    const session = mesaComDoisJogadores()
    const r = session.handleMessage('c1', pedido('tok-ana', 'vaga-machado', true), mapa())
    expect(r.respostaDaMochila?.msg).toEqual({ type: 'mochila.resultado', reqId: 'r1', ok: true })
    expect(r.applyItems?.mochilas).toEqual([{ tokenId: 'tok-ana', mochila: [ESPADA, { ...MACHADO, armaPadrao: true }] }])
    const deOutro = session.handleMessage('c2', pedido('tok-ana', 'vaga-machado', true), mapa())
    expect(deOutro.applyItems).toBeUndefined()
    expect(deOutro.respostaDaMochila?.msg).toMatchObject({ ok: false, motivo: 'Esta ficha não é sua' })
  })

  it('site: o pedido do dono pela nuvem passa na permissão do jogador (não volta recusado)', () => {
    const ficha = { ...novoPersonagem(SISTEMA_ONE_PIECE, 'jogador', 'Ana'), mochila: [ESPADA, MACHADO] }
    const feito = pedidoDeArmaPadrao(ficha, 'jogador', 'vaga-machado', true)
    expect('recusa' in feito ? feito.recusa : null).toBeNull()
    expect('mudancas' in feito ? feito.mudancas.length : 0).toBeGreaterThan(0)
  })

  it('site: cada mudança do pedido passa no leitor do fio (o mesmo do site e do Worker), sem "Valor fora do formato"', () => {
    // LC-3 (bancada do site): o leitor de um campo da vaga conferia a marca numa vaga de teste sem `equipado`, e o
    // leitor da mochila só guarda a Arma padrão em vaga equipada: a op do site saía recusada antes de ir à nuvem.
    const ficha = { ...novoPersonagem(SISTEMA_ONE_PIECE, 'jogador', 'Ana'), mochila: [ESPADA, MACHADO] }
    const feito = pedidoDeArmaPadrao(ficha, 'jogador', 'vaga-machado', true)
    const mudancas = 'mudancas' in feito ? feito.mudancas : []
    const leituras = mudancas.map((mudanca) => lerMudanca(mudanca))
    expect(leituras.map((lida) => (lida.ok ? 'ok' : lida.detalhe))).toEqual(mudancas.map(() => 'ok'))
  })
})
