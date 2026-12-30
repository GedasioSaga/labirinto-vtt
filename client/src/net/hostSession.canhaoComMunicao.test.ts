/**
 * A RECARGA E A MUNIÇÃO DO CANHÃO (25/12/2026), as duas desligadas de fábrica. A recarga é da PEÇA: largar e pegar de novo,
 * ou passar a outra pessoa, não encurta a espera. A munição sai da mochila de quem atira, uma por tiro que SAIU: o pedido
 * repetido e a queda no meio não gastam outra. O fio leva só a munição dela, nunca a de outra pessoa.
 */
import { describe, expect, it } from 'vitest'
import { devolverBala } from '../lib/canhao/municaoNaMochila'
import { carriedItemsOf } from '../lib/items'
import { createEmptyMap } from '../lib/mapFactory'
import type { CanhaoDoObjeto } from '../types/mapa/objetos'
import type { CarriedItem, MapData, Prop, Token } from '../types/map'
import { createHostSession, type HostResult, type HostWorld } from './hostSession'
import type { TiroDaJogadora } from './canhaoNoHost'

const CODE = 'CN12AB'
const G = 50
const CANHAO = 'p-canhao'
const BALA = 'Bala de canhão'
const RECARGA_S = 20
const ATIRA = { type: 'canhao.atirar', propId: CANHAO, x: 17 * G, y: 5 * G, firmeza: 1 }

const bala = (id: string, quantidade: number): CarriedItem => ({ id, nome: BALA, quantidade })
const ficha = (id: string, col: number, lin: number, mochila: CarriedItem[] = []): Token => ({ id, characterId: null, name: id, x: col * G, y: lin * G, size: 1, image: null, mochila })

function patio(canhao: Partial<CanhaoDoObjeto>, tokens: Token[]): MapData {
  const peca: Prop = { id: CANHAO, src: '', x: 5 * G, y: 5 * G, width: 3 * G, height: 1.5 * G, rotation: 0, linkedMapPath: null, mobilia: 'canhaoDeMuralha', canhao: { modelo: 'muralha', lado: 'grupo', quem: 'todos', ...canhao } }
  return { ...createEmptyMap('m-patio', 'Patio', 30, 10, G), floor: [{ id: 'chao', shape: { kind: 'rect', cx: 15 * G, cy: 5 * G, w: 30 * G - 20, h: 10 * G - 20 }, op: 'add', modifiers: {} }], props: [peca], tokens }
}

function mesa(inicio: MapData) {
  let n = 0
  const mundo = { map: inicio }
  const relogio = { agora: 0 }
  const tiros: TiroDaJogadora[] = []
  const canhao = { mestreEstaCom: () => false, mudouQuemUsa: () => undefined, tiroDaJogadora: (tiro: TiroDaJogadora) => { tiros.push(tiro) }, sorte: () => 0.5 }
  const s = createHostSession({ code: CODE, visionRadius: 1400, now: () => relogio.agora, randomId: () => `id-${(n += 1)}`, canhao })
  const agora = (): HostWorld => ({ open: { sceneId: 's-patio', name: 'Patio', map: mundo.map }, background: [] })
  /** Como o app: grava a mochila que a sessão mandou e difunde. Devolve o que a conexão leu do canhão. */
  const lido = (r: HostResult, conexao: string) => {
    const saiu = [...r.outbound]
    for (const { tokenId, mochila } of r.applyItems?.mochilas ?? []) mundo.map = { ...mundo.map, tokens: mundo.map.tokens.map((t) => (t.id === tokenId ? { ...t, mochila } : t)) }
    // O tiro só sai com a mochila já gravada, e a tela dela vai por último, como na ponte.
    if (r.applyItems !== undefined) saiu.push(...(r.depoisDeGravar?.() ?? []), ...s.broadcast(agora()).outbound)
    return saiu.filter((o) => o.clientId === conexao && o.msg.type.startsWith('canhao.')).map((o) => o.msg)
  }
  const senhas = new Map<string, string>()
  const entra = (conexao: string, nome: string, token: string | null) => {
    const resume = senhas.get(nome)
    const welcome = s.handleMessage(conexao, { type: 'join', code: CODE, name: nome, ...(resume === undefined ? {} : { resume }) }, agora()).outbound[0]?.msg
    if (welcome?.type !== 'welcome') throw new Error('esperava welcome')
    senhas.set(nome, welcome.resumeToken)
    if (token !== null) s.assignToken(welcome.playerId, token)
    s.broadcast(agora())
  }
  const pede = (conexao: string, msg: Record<string, unknown>) => lido(s.handleMessage(conexao, msg, agora()), conexao)
  const pega = (conexao: string) => pede(conexao, { type: 'canhao.pegar', propId: CANHAO })
  const balasDe = (token: string) => mundo.map.tokens.filter((t) => t.id === token).flatMap(carriedItemsOf).reduce((soma, v) => soma + (v.quantidade ?? 1), 0)
  return { s, mundo, relogio, tiros, lido, agora, entra, pede, pega, balasDe }
}

describe('a recarga e a munição do canhão', () => {
  it('a recarga é da peça: largar e pegar de novo não a encurta, nem para outra pessoa, e o mestre a desliga na hora', () => {
    const t = mesa(patio({ recarga: RECARGA_S }, [ficha('tok-bia', 3.5, 5), ficha('tok-ana', 5, 3.5)]))
    t.entra('c-bia', 'Bia', 'tok-bia')
    t.entra('c-ana', 'Ana', 'tok-ana')
    expect(t.pega('c-bia')).toEqual([expect.objectContaining({ type: 'canhao.naMao', esperaS: 0 })])
    t.relogio.agora = 3000
    expect(t.pede('c-bia', ATIRA)).toEqual([expect.objectContaining({ type: 'canhao.foi', esperaS: RECARGA_S }), expect.objectContaining({ type: 'canhao.tiro' })])
    t.pede('c-bia', { type: 'canhao.largar' })

    // 8 s depois: faltam 12, para ela e para a Ana, e as duas já leem isso ao pegar.
    t.relogio.agora = 11_000
    expect(t.pega('c-bia')).toEqual([expect.objectContaining({ type: 'canhao.naMao', esperaS: 12 })])
    expect(t.pede('c-bia', ATIRA)).toEqual([{ type: 'canhao.nao', peca: CANHAO, porque: 'recarga', faltaS: 12 }])
    t.pede('c-bia', { type: 'canhao.largar' })
    expect(t.pega('c-ana')).toEqual([expect.objectContaining({ esperaS: 12 })])
    t.relogio.agora = 13_000
    expect(t.pede('c-ana', ATIRA)).toEqual([{ type: 'canhao.nao', peca: CANHAO, porque: 'recarga', faltaS: 10 }])

    // O mestre desliga a recarga: a tela dela fica sabendo, e o tiro sai.
    t.mundo.map = patio({}, t.mundo.map.tokens)
    expect(t.lido(t.s.broadcast(t.agora()), 'c-ana')).toEqual([expect.objectContaining({ type: 'canhao.naMao', esperaS: 0 })])
    expect(t.pede('c-ana', ATIRA).map((m) => m.type)).toEqual(['canhao.foi', 'canhao.tiro'])
    expect(t.tiros).toHaveLength(2)
  })

  it('a munição sai uma por tiro: nem o pedido repetido nem a queda gastam outra; sem ela, nada sai; o mestre devolve', () => {
    const t = mesa(patio({ municao: 'bala de CANHÃO' }, [ficha('tok-bia', 3.5, 5, [bala('v-bia', 2)]), ficha('tok-ana', 5, 3.5, [bala('v-ana', 77)])]))
    t.entra('c-bia', 'Bia', 'tok-bia')
    t.entra('c-ana', 'Ana', 'tok-ana')
    expect(t.pega('c-bia')).toEqual([expect.objectContaining({ municao: { nome: 'bala de CANHÃO', tem: 2 } })])
    // Mira recusada não gasta.
    t.relogio.agora = 3000
    expect(t.pede('c-bia', { ...ATIRA, x: 29 * G })).toEqual([expect.objectContaining({ porque: 'longeDemais' })])
    expect(t.balasDe('tok-bia')).toBe(2)

    const doTiro = t.pede('c-bia', ATIRA)
    expect(doTiro.map((m) => m.type)).toEqual(['canhao.foi', 'canhao.tiro', 'canhao.naMao'])
    expect(doTiro[2]).toMatchObject({ municao: { tem: 1 } })
    expect(t.pede('c-bia', ATIRA), 'o pedido repetido').toEqual([expect.objectContaining({ porque: 'recarga' })])
    t.s.disconnect('c-bia')
    t.entra('c-bia2', 'Bia', null)
    expect(t.balasDe('tok-bia'), 'a queda no meio não gasta outra').toBe(1)
    t.relogio.agora = 20_000
    expect(t.pega('c-bia2')).toEqual([expect.objectContaining({ municao: { nome: 'bala de CANHÃO', tem: 1 } })])
    t.relogio.agora = 30_000
    t.pede('c-bia2', ATIRA)
    t.relogio.agora = 40_000
    expect(t.pede('c-bia2', ATIRA)).toEqual([{ type: 'canhao.nao', peca: CANHAO, porque: 'municao' }])
    expect([t.tiros.length, t.balasDe('tok-bia'), t.balasDe('tok-ana')]).toEqual([2, 0, 77])

    // "Desfazer o tiro": a bala volta à mochila de agora, mesmo com a vaga já vazia.
    const gasta = t.tiros[0]?.bala
    if (gasta === undefined) throw new Error('o tiro não trouxe a bala que gastou')
    expect(gasta.tokenId).toBe('tok-bia')
    expect(devolverBala([], gasta.vaga)).toEqual([bala('v-bia', 1)])
    expect(devolverBala([bala('v-bia', 4)], gasta.vaga)).toEqual([bala('v-bia', 5)])
  })
})
