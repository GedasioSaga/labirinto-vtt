/**
 * QUEM VIAJA NO TÚNEL FICA COM O QUE ESTÁ NO TÚNEL (28/12/2026): o x/y dela cai em cima do morro, e nada do morro vale para ela. Do que
 * vai no trem, tudo continua. Na saída ela volta a pisar no chão de todos, uma vez só, e o que passou por cima não conta.
 */
import { describe, expect, it } from 'vitest'
import { ficha, G, mapaComOTremEm } from '../lib/__fixtures__/tremNoTunel'
import { pointInRing } from '../lib/floorContour'
import { buildPin } from '../lib/mapFactory'
import { lugarNoTunel, quemEstaEmCima } from '../regras/ferrovia/naCena'
import { lugarNoMapa } from '../regras/ferrovia/quemVai'
import type { MapData, Region, Token } from '../types/map'
import { createHostSession, type HostResult, type HostWorld, tableSceneKey } from './hostSession'
import type { HostMessage } from './protocol'

const CODIGO = 'TR12AB'
const CHAVE = 'chave-da-tv'
const sala = (id: string, name: string, de: number, ate: number): Region => ({
  id,
  points: [{ x: de * G, y: 3 * G }, { x: ate * G, y: 3 * G }, { x: ate * G, y: 9 * G }, { x: de * G, y: 9 * G }],
  tag: '',
  fillColor: '#3a3a3a',
  fillPattern: 'solid',
  data: {},
  room: { shape: 'rect', name },
})

function comOTremEm(casa: number, extra: Partial<MapData> = {}): HostWorld {
  const { map, trem, carros } = mapaComOTremEm(casa, extra)
  const parado = { trem, piso: 0, andando: false, quando: casa * 1000, carros }
  return { open: { sceneId: 'c1', name: 'Mapa', map, trens: [{ ...parado, bordo: quemEstaEmCima(map.tokens, parado, G), portas: 0 }] }, background: [] }
}

/** A Ana no fundo do segundo carro e, na locomotiva, bem fora da volta dela, quem mais vier. */
function emVagoesVizinhos(casa: number, naFrente: Token[]): HostWorld {
  const { carros } = mapaComOTremEm(casa)
  const aBordo = (t: Token, vagao: number, frente: number): Token => ({ ...t, ...lugarNoMapa(carros[vagao], { frente, lado: 0 }, G), ...(lugarNoTunel(carros[vagao], frente, G) ? { noTunel: 'trem' } : {}) })
  return comOTremEm(casa, { tokens: [aBordo(ficha('ana', 0, 0, { playerCharacter: true }), 1, -1.2), ...naFrente.map((t) => aBordo(t, 0, 1.5))] })
}

/** A Ana, a Bia e a TV à mesa. */
function mesa(primeiro: HostWorld) {
  let n = 0
  let agora = 0
  const s = createHostSession({ code: CODIGO, visionRadius: 4 * G, now: () => (agora += 1000), randomId: () => `id-${(n += 1)}`, sorteDaGente: () => 0.5, tableKey: CHAVE })
  for (const [clientId, name, tokenId] of [['c1', 'Ana', 'ana'], ['c2', 'Bia', 'bia']] as const) {
    const welcome = s.handleMessage(clientId, { type: 'join', code: CODIGO, name }, primeiro).outbound[0]?.msg
    if (welcome?.type !== 'welcome') throw new Error('esperava welcome')
    s.assignToken(welcome.playerId, tokenId)
  }
  s.setTableScene(tableSceneKey(primeiro.open))
  s.handleMessage('tv', { type: 'join', code: CODIGO, name: 'Mesa', role: 'table', tableKey: CHAVE }, primeiro)
  return s
}

const para = (r: HostResult, clientId: string): HostMessage[] => r.outbound.filter((o) => o.clientId === clientId).map((o) => o.msg)
/** A última tela inteira do fio. */
const tela = (fio: readonly HostMessage[]) => fio.flatMap((m) => (m.type === 'snapshot' ? [m] : [])).at(-1)
const achados = (fio: readonly HostMessage[], textos: readonly string[]): string[] => textos.filter((s) => JSON.stringify(fio).includes(s))

describe('quem viaja no túnel', () => {
  it('fica com o que está no túnel, a colega do vagão inteira; na saída volta a pisar no chão de todos, uma entrada só', () => {
    const lugares: Partial<MapData> = {
      regions: [sala('ruina', 'Ruina Queimada', 28, 38), sala('cais', 'Cais Velho', 46, 60)],
      hazards: [{ id: 'z1', kind: 'fogo', roomIds: ['ruina', 'cais'] }],
      gatilhos: [{ id: 'g1', kind: 'armadilha', regionId: 'ruina', revealed: false }, { id: 'g2', kind: 'armadilha', regionId: 'cais', revealed: false }],
    }
    const s = mesa(comOTremEm(16, lugares))
    s.broadcast(comOTremEm(16, lugares))
    const naTv: HostMessage[] = []
    let vezesDentro = 0
    for (let casa = 18; casa <= 54; casa += 1) {
      const mundo = comOTremEm(casa, lugares)
      const r = s.broadcast(mundo)
      const daAna = para(r, 'c1')
      naTv.push(...para(r, 'tv'))
      expect(achados(daAna, ['Ruina Queimada', 'hazard.entered', 'noTunel']), `casa ${casa}`).toEqual([])
      expect([r.hazardEntries ?? [], r.triggerEntries ?? []], `o mestre, casa ${casa}`).toEqual([[], []])
      const [ana, bia] = mundo.open.map.tokens
      const agora = tela(daAna)
      if (agora === undefined) throw new Error('esperava a tela dela')
      if (ana.noTunel === undefined && bia.noTunel === undefined) continue
      // Na boca e lá dentro: a volta dela na tela e a colega do vagão, com o nome e a cor.
      expect(agora.vision.some((anel) => pointInRing(ana, anel)), `casa ${casa}`).toBe(true)
      expect(agora.map.tokens.map((t) => [t.id, t.name, t.color]), `casa ${casa}`).toEqual([['ana', 'nome-ana', '#336699'], ['bia', 'nome-bia', '#336699']])
      if (ana.noTunel === undefined || bia.noTunel === undefined) continue
      vezesDentro += 1
      // Na TV, quem vai no túnel some com o vagão.
      expect(tela(naTv)?.map.tokens, `a TV, casa ${casa}`).toEqual([])
    }
    expect(vezesDentro).toBeGreaterThan(10)

    // Fora do túnel, já dentro do Cais em chamas: uma entrada de cada, e o morro continua por descobrir.
    const saida = [60, 61, 62].map((casa) => s.broadcast(comOTremEm(casa, lugares)))
    expect(saida.flatMap((r) => r.hazardEntries ?? []).map((e) => [e.tokenName, e.kind])).toEqual([['nome-ana', 'fogo'], ['nome-bia', 'fogo']])
    expect(saida.flatMap((r) => r.triggerEntries ?? []).map((e) => e.areaName)).toEqual(['Cais Velho', 'Cais Velho'])
    expect(saida.flatMap((r) => para(r, 'c1')).filter((m) => m.type === 'hazard.entered')).toHaveLength(1)
    expect(achados(saida.flatMap((r) => [...para(r, 'c1'), ...para(r, 'tv')]), ['Cais Velho', 'Ruina Queimada'])).toEqual(['Cais Velho'])
  })

  it('em vagões vizinhos as duas se veem, com o vagão; quem o mestre escondeu ali não muda o fio', () => {
    const bia = ficha('bia', 0, 0, { playerCharacter: true })
    const fioDe = (mundo: HostWorld): HostMessage[] => {
      const s = mesa(mundo)
      return [s.broadcast(mundo), s.tremAndou(mundo)].flatMap((r) => para(r, 'c1'))
    }
    const vagoes = (fio: readonly HostMessage[]): number => fio.flatMap((m) => (m.type === 'trem.vista' ? [m.v.length] : [])).at(-1) ?? 0
    const juntas = fioDe(emVagoesVizinhos(38, [bia]))
    expect(tela(juntas)?.map.tokens.map((t) => [t.id, t.name])).toEqual([['ana', 'nome-ana'], ['bia', 'nome-bia']])
    expect(vagoes(juntas)).toBe(2)

    // A Ana ainda não entrou: há pedra entre ela e a colega que já foi.
    expect(tela(fioDe(emVagoesVizinhos(23.5, [bia])))?.map.tokens.map((t) => t.id)).toEqual(['ana'])

    const sozinha = fioDe(emVagoesVizinhos(38, []))
    expect(vagoes(sozinha)).toBe(1)
    for (const extra of [{ hidden: true }, { secret: true }]) expect(fioDe(emVagoesVizinhos(38, [ficha('espiao', 0, 0, extra)])), JSON.stringify(extra)).toEqual(sozinha)
  })

  it('de dentro do túnel a mão dela só alcança o que está no túnel', () => {
    const noTunel = comOTremEm(38)
    const [ana] = noTunel.open.map.tokens
    const pins = [{ ...buildPin('pino-chave', { x: ana.x, y: ana.y }, 'exclamacao'), item: { nome: 'Chave da mina' } }]
    const com = (tokens: Token[]): HostWorld => ({ ...noTunel, open: { ...noTunel.open, map: { ...noTunel.open.map, pins, tokens } } })
    const aPe = com([ficha('ana', ana.x + 20, ana.y + 20)])
    const s = mesa(aPe)
    s.broadcast(aPe)
    const embaixo = com([ana])
    const pegar = (mundo: HostWorld): HostResult => s.handleMessage('c1', { type: 'pin.take', pinId: 'pino-chave' }, mundo)
    expect(tela(para(s.broadcast(embaixo), 'c1'))?.map.pins.map((p) => p.id)).toEqual(['pino-chave'])
    expect(para(pegar(embaixo), 'c1')).toEqual([{ type: 'pin.take.rejected', reason: 'far' }])
    // A pé, no mesmo lugar, o pedido chega ao mestre.
    expect(pegar(aPe).itemRequest).toBeDefined()
  })
})
