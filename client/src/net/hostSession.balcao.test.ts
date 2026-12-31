/**
 * O LOJISTA ATENDE (População, fatia 2). A loja da aba População com mercadorias vende sozinha a quem encosta no balcão, na hora dela, e compra
 * da mochila. Moeda e item nunca se perdem nem se duplicam: tudo numa gravação só, e o mesmo pedido chegando de novo não vale duas vezes.
 */
import { describe, expect, it } from 'vitest'
import { applyItemChange } from '../lib/items'
import { createEmptyMap } from '../lib/mapFactory'
import { alcancePeloObjeto } from '../lib/obstaculosDeObjeto'
import { sala } from '../lib/perigoPlanta.fixture'
import { alcancaOBalcao } from '../regras/populacao/loja/encostar'
import type { MapData, Periodo, Pin, Prop, TipoMobilia, Token } from '../types/map'
import type { LojaAberta } from '../types/mapa/moradia'
import { createHostSession, type HostResult, type HostWorld } from './hostSession'
import type { HostMessage } from './protocol'

const CODE = 'BALC01'
const G = 40
const movel = (id: string, mobilia: TipoMobilia, x: number, y: number, width = G, height = 2 * G): Prop => ({ id, x, y, width, height, src: '', linkedMapPath: null, mobilia })
const ficha = (id: string, x: number, y: number, extra: Partial<Token> = {}): Token => ({ id, characterId: null, name: `nome-${id}`, x, y, size: 1, image: null, ...extra })
const POCAO = { itemId: 'pocao', preco: 40, empilhavel: true as const }

const banca = (extra: Partial<Pin> = {}): Pin => ({
  id: 'banca',
  x: 200,
  y: 200,
  kind: 'exclamacao',
  description: 'Armazém',
  image: null,
  loja: [
    { id: 'corda', nome: 'Corda', preco: '30', estoque: 2 },
    { id: 'pocao', nome: 'Poção', preco: '', estoque: 5, acervo: POCAO },
    { id: 'adaga', nome: 'Adaga proibida', preco: '10', escondida: true },
  ],
  ...extra,
})

/** O armazém com o lojista (que mora no fundo) e a Ana encostada no balcão, com 100 moedas e 2 poções. */
function armazem(loja: Partial<LojaAberta> = {}, ana: Partial<Token> = {}): MapData {
  return {
    ...createEmptyMap('mapa', 'Armazém', 1000, 1000, G),
    externa: true,
    regions: [sala('l', 'Armazém', 40, 40, 600, 600)],
    props: [movel('balcao', 'balcao', 200, 170, 80, 40), movel('cama', 'catre', 500, 120)],
    pins: [banca()],
    tokens: [ficha('ana', 200, 230, { moedas: 100, mochila: [{ id: 'v-pocao', nome: 'Poção', ...POCAO, quantidade: 2 }, { id: 'v-pedra', nome: 'Pedra lisa' }], ...ana })],
    moradia: { casas: [{ id: 'casa-1', lugar: { sala: 'l' }, moradores: 1 }], lojas: [{ id: 'loja-1', lugar: { sala: 'l' }, banca: 'banca', boato: { texto: 'O moinho acende sozinho.' }, ...loja }] },
  }
}

function mesa(map: MapData = armazem(), visionRadius = 700) {
  let clock = 0
  let n = 0
  let periodo: Periodo = 'dia'
  const s = createHostSession({ code: CODE, visionRadius, now: () => clock, randomId: () => `id-${(n += 1)}`, getPeriodo: () => periodo })
  let world: HostWorld = { open: { sceneId: 'cena', name: 'Armazém', map }, background: [] }
  const entrou = s.handleMessage('c1', { type: 'join', code: CODE, name: 'Ana' }, world).outbound[0]?.msg
  if (entrou?.type !== 'welcome') throw new Error('esperava welcome')
  s.assignToken(entrou.playerId, 'ana')
  const mandar = (msg: unknown): HostResult => {
    clock += 300
    return s.handleMessage('c1', msg, world)
  }
  return {
    comprar: (itemId: string, pedido = `p-${itemId}`) => mandar({ type: 'pin.buy', pinId: 'banca', itemId, pedido }),
    vender: (vagaId: string, pedido = `v-${vagaId}`) => mandar({ type: 'balcao.vender', pinId: 'banca', vagaId, pedido }),
    falar: () => mandar({ type: 'balcao.falar', pinId: 'banca' }),
    /** O mestre diz "Vender" ao pedido que a compra fez. */
    aprovar: (r: HostResult) => s.approvePurchase(r.purchaseRequest?.requestId ?? '', world),
    gravar: (r: HostResult) => {
      if (r.applyItems === undefined) throw new Error('esperava applyItems')
      world = { ...world, open: { ...world.open, map: applyItemChange(world.open.map, r.applyItems) } }
    },
    virar: (para: Periodo) => void (periodo = para),
    /** O mestre mexe no mapa. */
    mudar: (muda: Partial<MapData>) => void (world = { ...world, open: { ...world.open, map: { ...world.open.map, ...muda } } }),
    /** Quantos recados a tela dela recebe agora: nada mudou para ela, nenhum. */
    recados: () => s.broadcast(world).outbound.filter((o) => o.clientId === 'c1').length,
    ana: () => world.open.map.tokens[0],
    estoque: (id: string) => world.open.map.pins[0]?.loja?.find((i) => i.id === id)?.estoque,
    loja: () => world.open.map.moradia?.lojas?.[0],
    tela: () => {
      const msg = s.broadcast(world).outbound.find((o) => o.clientId === 'c1')?.msg
      if (msg?.type !== 'snapshot') throw new Error('esperava snapshot')
      return msg
    },
  }
}
const resposta = (r: HostResult): HostMessage | undefined => r.outbound[0]?.msg

describe('encostar no balcão', () => {
  it('o balcão de 4 casas vale na ponta e em toda a frente, e a tela dela diz o mesmo que o mestre; a 2 casas dele, não', () => {
    const comBalcaoLargo = (x: number, y: number, extra: Partial<MapData> = {}): MapData => {
      const map = armazem({}, { x, y })
      return { ...map, props: [movel('balcao', 'balcao', 200, 200, 4 * G, G), ...map.props.slice(1)], ...extra }
    }
    const atendida = (map: MapData): [mestre: string | undefined, tela: boolean] => {
      const t = mesa(map)
      const { tokens, pins, ...resto } = t.tela().map
      const [ela, pino] = [tokens.find((f) => f.id === 'ana'), pins[0]]
      if (ela === undefined || pino === undefined) throw new Error('esperava a Ana e o ponto na tela dela')
      return [resposta(t.comprar('corda'))?.type, alcancaOBalcao(ela, pino, resto, alcancePeloObjeto(resto))]
    }
    const [vende, recusa] = [['pin.buy.answer', true], ['pin.buy.rejected', false]]
    expect(atendida(comBalcaoLargo(300, 200)), 'na ponta').toEqual(vende)
    expect(atendida(comBalcaoLargo(270, 240)), 'na frente, longe do ponto').toEqual(vende)
    expect(atendida(comBalcaoLargo(200, 240)), 'na frente do ponto').toEqual(vende)
    expect(atendida(comBalcaoLargo(360, 200)), 'a 2 casas da ponta').toEqual(recusa)
    expect(atendida(comBalcaoLargo(300, 200, { props: [movel('mesa', 'mesa', 200, 200, 4 * G, G), movel('balcao', 'balcao', 200, 100, G, G), movel('cama', 'catre', 500, 120)] })), 'o ponto fora do balcão mede até ele mesmo').toEqual(recusa)
  })
})

describe('comprar do lojista', () => {
  it('vende na hora, sem perguntar ao mestre: o item, a bolsa e o estoque mudam numa gravação só, e o mestre lê o aviso', () => {
    const t = mesa()
    const r = t.comprar('corda')
    expect(resposta(r)).toEqual({ type: 'pin.buy.answer', answer: 'sold', nome: 'Corda' })
    expect(r.purchaseRequest).toBeUndefined()
    expect(r.avisoDaLoja).toContain('Ana comprou Corda')
    t.gravar(r)
    expect([t.ana()?.moedas, t.estoque('corda'), t.ana()?.mochila?.map((i) => i.nome)]).toEqual([70, 1, ['Poção', 'Pedra lisa', 'Corda']])
  })

  it('quem comprou já pode vender o que comprou: o lojista diz de novo o que compra, com o boato só para quem já o ouviu', () => {
    const t = mesa(armazem({}, { mochila: [] }))
    const r = t.comprar('pocao')
    t.gravar(r)
    expect(r.outbound.map((o) => o.msg)).toEqual([
      { type: 'pin.buy.answer', answer: 'sold', nome: 'Poção' },
      { type: 'balcao.conversa', pinId: 'banca', ofertas: [{ vagaId: t.ana()?.mochila?.[0]?.id, paga: 20 }] },
    ])
    expect(t.comprar('pocao').outbound, 'o pedido repetido traz só a resposta da compra').toHaveLength(1)
    t.gravar(t.falar())
    expect(t.comprar('corda', 'outra').outbound[1]?.msg).toMatchObject({ type: 'balcao.conversa', boato: 'O moinho acende sozinho.' })
    expect(mesa(armazem({ paga: 0 })).comprar('corda').outbound, 'a loja que não compra não diz nada').toHaveLength(1)

    // De longe, com o ponto só lembrado, a loja que perde o lojista não conta nada: o cartão dela diz o horário.
    const longe = mesa(armazem(), 200)
    expect(longe.tela().map.pins[0]?.balcao).toEqual({ aberta: true })
    const naBanca = longe.ana()
    if (naBanca === undefined) throw new Error('esperava a Ana')
    longe.mudar({ tokens: [{ ...naBanca, x: 560, y: 560 }] })
    expect(longe.tela().map.pins[0]?.balcao, 'o ponto continua no mapa lembrado').toEqual({ aberta: true })
    longe.mudar({ moradia: { lojas: armazem().moradia?.lojas } })
    expect(longe.recados()).toBe(0)
    longe.mudar({ tokens: [naBanca] })
    expect(longe.tela().map.pins[0]?.balcao, 'de perto, ela vê o balcão vazio').toEqual({ aberta: false })
  })

  it('o mesmo pedido chegando de novo recebe a mesma resposta e não cobra duas vezes; o que não gravou pode tentar outra vez', () => {
    const t = mesa()
    const r = t.comprar('corda', 'toque-1')
    t.gravar(r)
    const repetido = t.comprar('corda', 'toque-1')
    expect([resposta(repetido), repetido.applyItems]).toEqual([resposta(r), undefined])
    const falhou = t.comprar('corda', 'toque-2')
    expect(falhou.seNaoGravar?.()[0]?.msg).toEqual({ type: 'pin.buy.rejected', reason: 'unavailable', fichaRecusada: true })
    expect(t.comprar('corda', 'toque-2').applyItems).toBeDefined()
  })

  it('fechada, sem dono ou escondida, não vende; com "perguntar a mim", o pedido vai ao mestre como sempre, e o comprado já pode ser vendido', () => {
    const t = mesa()
    expect(resposta(t.comprar('adaga'))).toEqual({ type: 'pin.buy.rejected', reason: 'unavailable' })
    t.virar('noite')
    expect(resposta(t.comprar('corda'))).toEqual({ type: 'pin.buy.rejected', reason: 'unavailable' })
    const comPergunta = mesa(armazem({ pergunta: true }, { mochila: [] }))
    const pergunta = comPergunta.comprar('pocao')
    expect([pergunta.purchaseRequest?.itemName, pergunta.applyItems]).toEqual(['Poção', undefined])
    const aprovada = comPergunta.aprovar(pergunta)
    comPergunta.gravar(aprovada)
    expect(aprovada.outbound.map((o) => o.msg)).toEqual([
      { type: 'pin.buy.answer', answer: 'sold', nome: 'Poção' },
      { type: 'balcao.conversa', pinId: 'banca', ofertas: [{ vagaId: comPergunta.ana()?.mochila?.[0]?.id, paga: 20 }] },
    ])
  })
})

describe('vender ao lojista', () => {
  it('ele diz o que compra e por quanto; vender tira 1, põe o dinheiro, devolve à prateleira, e o repetido não vende de novo', () => {
    const t = mesa()
    expect(resposta(t.falar())).toMatchObject({ type: 'balcao.conversa', ofertas: [{ vagaId: 'v-pocao', paga: 20 }] })
    const r = t.vender('v-pocao', 'toque')
    expect(resposta(r)).toMatchObject({ vendeu: { vagaId: 'v-pocao', recebeu: 20 } })
    t.gravar(r)
    expect([t.ana()?.moedas, t.ana()?.mochila?.[0]?.quantidade, t.estoque('pocao')]).toEqual([120, undefined, 6])
    const repetido = t.vender('v-pocao', 'toque')
    expect([resposta(repetido), repetido.applyItems]).toEqual([resposta(r), undefined])
  })

  it('não compra o que não tem preço, nada com a compra desligada, e a bolsa cheia recusa em vez de perder moeda', () => {
    const t = mesa()
    expect(resposta(t.vender('v-pedra'))).toMatchObject({ recusa: 'mudou' })
    // O preço da adaga debaixo do balcão contaria que ela existe.
    expect(resposta(mesa(armazem({}, { mochila: [{ id: 'v-adaga', nome: 'Adaga proibida' }] })).falar())).toMatchObject({ ofertas: [] })
    const naoCompra = mesa(armazem({ paga: 0 }))
    expect(resposta(naoCompra.falar())).toMatchObject({ ofertas: [] })
    expect(resposta(naoCompra.vender('v-pocao'))).toMatchObject({ recusa: 'mudou' })
    expect(resposta(mesa(armazem({}, { moedas: 999_999 })).vender('v-pocao'))).toMatchObject({ recusa: 'bolsa' })
  })
})

describe('o boato', () => {
  it('só quem fala lê, e o mestre vê quem ouviu; de longe ou com a loja fechada, nada', () => {
    const t = mesa()
    expect(JSON.stringify(t.tela())).not.toContain('moinho')
    const r = t.falar()
    expect(resposta(r)).toMatchObject({ boato: 'O moinho acende sozinho.' })
    t.gravar(r)
    expect(t.loja()?.boato?.ouviram).toEqual(['nome-ana'])
    expect(t.falar().applyItems).toBeUndefined()
    t.virar('noite')
    expect(resposta(t.falar())).toEqual({ type: 'balcao.conversa', pinId: 'banca', recusa: 'closed' })
    expect(resposta(mesa(armazem({}, { x: 560, y: 560 })).falar())).toEqual({ type: 'balcao.conversa', pinId: 'banca', recusa: 'far' })
  })

  it('a tela dela diz só se há quem atenda: aberta de dia, fechada à noite', () => {
    const t = mesa()
    const pino = () => t.tela().map.pins[0]
    // Uma difusão só: com nada mudado, a sessão não manda a tela de novo.
    const deDia = pino()
    expect(deDia?.balcao).toEqual({ aberta: true })
    expect(deDia?.loja?.map((i) => i.nome)).toEqual(['Corda', 'Poção'])
    t.virar('noite')
    expect(pino()?.balcao).toEqual({ aberta: false })
  })

  it('a loja da cena presa numa hora vive nela, com o Grupo em outra', () => {
    const [deDia, deNoite] = (['dia', 'noite'] as const).map((periodoFixo) => mesa({ ...armazem(), periodoFixo })) // as const: as duas horas exatas
    deDia.virar('noite')
    expect(deDia.tela().map.pins[0]?.balcao).toEqual({ aberta: true })
    expect(resposta(deDia.comprar('corda'))).toMatchObject({ answer: 'sold' })
    expect(deNoite.tela().map.pins[0]?.balcao).toEqual({ aberta: false })
    expect(resposta(deNoite.comprar('corda'))).toEqual({ type: 'pin.buy.rejected', reason: 'unavailable' })
  })

  it('a loja da cena interior segue o Período do Grupo: de dia vende; à noite a tela dela muda, e a compra não sai', () => {
    const t = mesa({ ...armazem(), externa: undefined })
    expect(t.tela().map.pins[0]?.balcao).toEqual({ aberta: true })
    expect(resposta(t.comprar('corda'))).toMatchObject({ answer: 'sold' })
    t.virar('noite')
    expect(t.tela().map.pins[0]?.balcao).toEqual({ aberta: false })
    expect(resposta(t.comprar('corda', 'de-noite'))).toEqual({ type: 'pin.buy.rejected', reason: 'unavailable' })
    expect(resposta(t.falar())).toMatchObject({ recusa: 'closed' })
  })

  it('a cena interior sem loja não ganha tela nova quando a hora da sessão muda', () => {
    const t = mesa({ ...armazem(), externa: undefined, moradia: undefined })
    t.recados()
    t.virar('noite')
    expect(t.recados()).toBe(0)
  })
})
