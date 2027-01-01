/**
 * AS MENSAGENS NOVAS DE 22/12/2026 (goal "passar o Foundry"): o que chega do jogador é hostil e cai inteiro com um campo
 * torto; o que chega do mestre sai só com os campos conhecidos. Um caso de cada, mais o que não pode vazar nem travar.
 */
import { describe, expect, it, vi } from 'vitest'
import { MAP_SIDE_MAX } from '../lib/ladoDoMapa'
import { parseCampanhaHostMessage, parseCampanhaPlayerMessage } from './campanha/protocoloDaCampanha'
import { parseTelaPuxar } from './protocoloDaPuxada'
import { parseFundoPedacos } from './protocoloDoFundo'
import { parseSussurroHostMessage } from './protocoloDoSussurro'
import { parseBatalhaAgir, parseBatalhaEfeitos, parseBatalhaMiraNaMesa } from './protocoloDaBatalha'
import { parseChatMessage, parseDiceRolled, parsePlayerMessage } from './protocol'

const IMAGEM = `midia:${'a'.repeat(64)}.webp`

describe('do jogador ao mestre', () => {
  it('pedido bom passa só com os campos dele; campo torto recusa a mensagem inteira', () => {
    expect(parsePlayerMessage({ type: 'token.jeito', tokenId: 't1', jeito: 'voar', altura: 2.5, dono: 'x' })).toEqual({ type: 'token.jeito', tokenId: 't1', jeito: 'voar', altura: 2.5 })
    expect(parsePlayerMessage({ type: 'token.jeito', tokenId: 't1', jeito: 'andar' })).toEqual({ type: 'token.jeito', tokenId: 't1', jeito: 'andar' })
    expect(parsePlayerMessage({ type: 'dice.rolar', count: 2, sides: 6, modifier: 0, mais: [{ count: 1, sides: 4, menos: true }], soMestre: true, total: 99 })).toEqual({
      type: 'dice.rolar', count: 2, sides: 6, modifier: 0, mais: [{ count: 1, sides: 4, menos: true }], soMestre: true,
    })
    expect(parsePlayerMessage({ type: 'sussurro.enviar', reqId: 'r1', para: null, text: '  oi  ' })).toEqual({ type: 'sussurro.enviar', reqId: 'r1', para: null, text: 'oi' })
    for (const torta of [
      { type: 'token.jeito', tokenId: 't1', jeito: 'teleporte' },
      { type: 'token.jeito', tokenId: 't1', jeito: 'voar', altura: 900 },
      { type: 'dice.rolar', count: 2, sides: 6, modifier: 0, soMestre: 'sim' },
      { type: 'sussurro.enviar', reqId: 'r1', text: 'sem destino' },
      { type: 'sussurro.enviar', reqId: 'r1', para: 'Ana', text: '   ' },
    ]) expect(parsePlayerMessage(torta)).toBeNull()
  })

  it('o ping é prova de vida: número ou tempo torto sai sozinho e o ping vale', () => {
    expect(parsePlayerMessage({ type: 'ping', away: true, n: 7, ms: 42 })).toEqual({ type: 'ping', away: true, n: 7, ms: 42 })
    expect(parsePlayerMessage({ type: 'ping', n: -1, ms: 'rápido' })).toEqual({ type: 'ping' })
  })

  it('o pedido de carta não passa pelo leitor comum e recusa endereço ou quantidade torta', () => {
    const pedir = (acao: unknown) => ({ type: 'campanha.cartas.pedir', pedido: 3, mesaId: 'm1', acao })
    expect(parsePlayerMessage(pedir({ tipo: 'comprar', quantas: 1 }))).toBeNull()
    expect(parseCampanhaPlayerMessage(pedir({ tipo: 'passar', n: 'c1', para: 'p2', aberta: true }))).toEqual(pedir({ tipo: 'passar', n: 'c1', para: 'p2' }))
    for (const acao of [{ tipo: 'comprar', quantas: 11 }, { tipo: 'jogar', n: 'c1' }, { tipo: 'virar', n: '../c1' }, { tipo: 'ver-monte', n: 'c1' }]) expect(parseCampanhaPlayerMessage(pedir(acao))).toBeNull()
  })

  it('as casas poupadas vão no pedido; uma torta recusa o pedido', () => {
    const agir = (poupadas: unknown) => ({ type: 'batalha.agir', reqId: 'r1', vez: { cartaId: 'c1', rodada: 1 }, pedido: { tipo: 'item', vagaId: 'v1', alvos: [], poupadas } })
    expect(parseBatalhaAgir(agir([{ col: 2, row: 3 }]))?.pedido).toMatchObject({ poupadas: [{ col: 2, row: 3 }] })
    for (const torta of [[], [{ col: 2.5, row: 3 }], Array.from({ length: 21 }, (_, col) => ({ col, row: 0 }))]) expect(parseBatalhaAgir(agir(torta))).toBeNull()
  })
})

describe('do mestre à página', () => {
  it('a folha do fundo é tudo ou nada; vazia só com a lista vazia', () => {
    const folha = { type: 'fundo.pedacos', lugar: 'lugar-1', lado: 64, colunas: 2, casas: [[0, 1, 65535], [1, 1, 1]], folha: 'data:image/webp;base64,AAAA' }
    expect(parseFundoPedacos({ ...folha, src: 'C:/mapas/segredo.png' })).toEqual(folha)
    expect(parseFundoPedacos({ ...folha, casas: [], folha: '' })).toEqual({ ...folha, casas: [], folha: '' })
    // A última casa do maior mapa chega; a de fora dele, não.
    expect([MAP_SIDE_MAX - 1, MAP_SIDE_MAX].map((c) => parseFundoPedacos({ ...folha, casas: [[c, c, 1]] }) !== null)).toEqual([true, false])
    for (const torta of [{ casas: [[0, 1, 0]] }, { casas: [] }, { folha: 'https://fora/x.webp' }, { lado: 500 }, { casas: Array.from({ length: 65 }, () => [0, 0, 1]) }]) expect(parseFundoPedacos({ ...folha, ...torta })).toBeNull()
  })

  it('a puxada perde só o zoom torto; o sussurro torto sai da história', () => {
    const calado = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
    expect(parseTelaPuxar({ type: 'tela.puxar', id: 'a', x: 1, y: 2, casas: 900, cena: 'cripta' })).toEqual({ type: 'tela.puxar', id: 'a', x: 1, y: 2 })
    expect(parseTelaPuxar({ type: 'tela.puxar', id: 'a', x: Number.POSITIVE_INFINITY, y: 2 })).toBeNull()
    const msg = { id: 's1', at: 5, de: 'Mestre', para: 'Ana', text: 'oi', deMestre: true }
    expect(parseSussurroHostMessage({ type: 'sussurro.historia', messages: [{ ...msg, playerId: 'p1' }, { ...msg, de: '' }] })).toEqual({ type: 'sussurro.historia', messages: [msg] })
    calado.mockRestore()
  })

  it('carta fechada fica fechada, e a mesa sai só com o que se conhece', () => {
    const carta = { n: 'c1', nome: 'Ás', figura: { tipo: 'naipe', naipe: 'copas', valor: 'A' } }
    const mesa = {
      id: 'm1', nome: 'Mesa', verso: '#112233', noMonte: 40, minhaMao: [carta], outros: [{ ref: 'r1', nome: 'Bia', quantas: 2 }],
      mesa: [{ n: 'c9', de: 'Bia', minha: false, carta: null }], descarte: { quantas: 0, topo: null },
      pode: { jogadorCompra: true, jogadorJoga: true, jogadorDescarta: false, jogadorPassa: false },
    }
    expect(parseCampanhaHostMessage({ type: 'campanha.cartas', mesas: [{ ...mesa, monte: [carta], maoDoMestre: [carta] }] })).toEqual({ type: 'campanha.cartas', mesas: [mesa] })
    expect(parseCampanhaHostMessage({ type: 'campanha.pagina', id: 'p1', titulo: 'Carta', imagem: IMAGEM, arquivo: 'livro.pdf' })).toEqual({ type: 'campanha.pagina', id: 'p1', titulo: 'Carta', imagem: IMAGEM })
    expect(parseCampanhaHostMessage({ type: 'campanha.pagina', id: 'p1', titulo: 'Carta', imagem: 'https://fora/x.png' })).toBeNull()
    expect(parseCampanhaHostMessage({ type: 'campanha.data', data: null })).toEqual({ type: 'campanha.data', data: null })
  })

  it('a rolagem com vários dados confere cada face com o lado do grupo dela e o sinal', () => {
    const roll = { id: 'r1', from: 'Ana', count: 1, sides: 20, modifier: 2, mais: [{ count: 1, sides: 4, menos: true }], results: [15, 3], total: 14, at: 1, soMestre: true }
    expect(parseDiceRolled({ type: 'dice.rolled', roll })).toEqual({ type: 'dice.rolled', roll })
    for (const torta of [{ results: [3, 15], total: -10 }, { total: 20 }, { results: [15], total: 17 }]) expect(parseDiceRolled({ type: 'dice.rolled', roll: { ...roll, ...torta } })).toBeNull()
  })

  it('só a linha do mestre fala como NPC', () => {
    const linha = { id: 'l1', at: 1, from: 'Mestre', text: 'Bem-vindos', mentions: [], npc: 'Mercador' }
    const ler = (extra: object) => parseChatMessage({ type: 'chat.msg', channel: 'global', msg: { ...linha, ...extra } })
    expect(ler({ fromMaster: true })).toMatchObject({ msg: { npc: 'Mercador' } })
    expect(ler({})).not.toHaveProperty('msg.npc')
    expect(ler({ fromMaster: true, npc: '' })).not.toHaveProperty('msg.npc')
  })

  it('o visual do golpe e a área a dedo chegam; tortos saem sozinhos e o golpe vale', () => {
    const calado = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
    const golpe = { seq: 1, tipo: 'golpe', golpeId: 'g1', atacanteTokenId: 't1', nome: 'Fogo', alvos: ['t2'], surpresa: false, overload: false }
    const visual = { tipo: 'bolaDeFogo', cor: '#ff8800', tamanho: 3, velocidade: 'lenta' }
    expect(parseBatalhaEfeitos({ type: 'batalha.efeitos', efeitos: [{ ...golpe, visual }] })?.efeitos).toEqual([{ ...golpe, visual }])
    expect(parseBatalhaEfeitos({ type: 'batalha.efeitos', efeitos: [{ ...golpe, visual: { ...visual, tipo: 'script' } }] })?.efeitos).toEqual([golpe])
    const mira = { type: 'batalha.miraNaMesa', tokenId: 't1', forma: { tipo: 'volta', ate: 2, aDedo: { furos: [{ frente: 1, lado: 0 }] } }, cor: 'azul', acendeQuemUsa: true, poupadas: [{ col: 1, row: 1 }] }
    expect(parseBatalhaMiraNaMesa(mira)).toEqual(mira)
    expect(parseBatalhaMiraNaMesa({ ...mira, poupadas: 'todas', forma: { tipo: 'volta', ate: 2, aDedo: 7 } })).toEqual({ type: 'batalha.miraNaMesa', tokenId: 't1', forma: { tipo: 'volta', ate: 2 }, cor: 'azul', acendeQuemUsa: true })
    calado.mockRestore()
  })
})
