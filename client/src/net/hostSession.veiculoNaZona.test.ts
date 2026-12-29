/**
 * O VEÍCULO NA ZONA OCULTA (27/12/2026): para quem joga, a zona é chão e água como os de fora. Duas mesas iguais, uma com a zona e
 * o recheio do mestre em cima da margem, a outra sem nada ali, passam pelo mesmo passeio de bote, de carro e a pé: toda mensagem
 * que sai, a cada jogadora e à TV, tem de ser a mesma. O veículo em que elas vão, e o que largaram ali, seguem à vista.
 */
import { beforeEach, describe, expect, it } from 'vitest'
import { applyItemChange } from '../lib/items'
import { createEmptyMap } from '../lib/mapFactory'
import { objetoViraVeiculo } from '../regras/veiculo/conversao'
import { useMapStore } from '../stores/mapStore'
import type { Agua, MapData, Pin, Prop, RegionPoint, Token } from '../types/map'
import { createHostSession, type HostResult } from './hostSession'
import { hostPlayerChanges } from './playerChanges'
import type { HostMessage } from './protocol'
import type { MochilaResultadoMessage } from './protocoloDaMochila'

const G = 50
const CODIGO = 'ZONA27'
const CHAVE_DA_TV = 'chave-da-tv-0123456789abcdef'

const caixa = (x0: number, y0: number, x1: number, y1: number): RegionPoint[] => [{ x: x0 * G, y: y0 * G }, { x: x1 * G, y: y0 * G }, { x: x1 * G, y: y1 * G }, { x: x0 * G, y: y1 * G }]
const ficha = (id: string, x: number, y: number, extra: Partial<Token> = {}): Token => ({ id, characterId: null, name: id, x: x * G, y: y * G, size: 1, image: null, ...extra })
const objeto = (id: string, mobilia: Prop['mobilia'], x: number, y: number): Prop => ({ id, src: '', x: x * G, y: y * G, width: 3 * G, height: 1.5 * G, linkedMapPath: null, mobilia })

/** O rio vai da casa 10 à 20 na vertical, de lado a lado do mapa; ao sul dele, a rua. */
const RIO: Agua = { id: 'rio', tipo: 'lago', reto: true, barra: true, cor: '#2f7f8f', pontos: caixa(0, 10, 40, 20) }
/** Em cima da margem: metade na água, metade na rua. */
const ZONA = caixa(12, 16, 19, 27)
const ALCAPAO: Pin = { id: 'p-alcapao', x: 18 * G, y: 26 * G, kind: 'exclamacao', description: 'segredo-alcapao', image: null }

interface Recado {
  para: string
  msg: HostMessage | MochilaResultadoMessage
}

/** Uma mesa com a Ana, a Bia e a TV; `manda` faz o pedido, aplica no mapa e difunde. */
function abrirMesa(comZona: boolean) {
  let n = 0
  let agora = 1_000_000
  const recados: Recado[] = []
  const base: MapData = {
    ...createEmptyMap('m', 'Cais', 40, 30, G),
    offFloor: 'free',
    aguas: [RIO],
    props: [objeto('bote', 'bote', 10.5, 18.5), objeto('carro', 'carroModerno', 8, 23)],
    tokens: [ficha('ana', 10.5, 20.5, { playerCharacter: true, mochila: [{ id: 'faca', nome: 'Faca' }, { id: 'corda', nome: 'Corda' }, { id: 'odre', nome: 'Odre' }] }), ficha('bia', 9.5, 20.5, { playerCharacter: true }), ficha('ferido', 11.5, 21.5, { levadoPor: 'ana' })],
  }
  const recheio: Partial<MapData> = {
    concealZones: [{ id: 'z', name: 'segredo-zona', revealed: false, points: ZONA }],
    tokens: [...base.tokens, ficha('segredo-npc', 18, 25)],
    pins: [ALCAPAO],
    aguas: [RIO, { ...RIO, id: 'segredo-lagoa', pontos: caixa(16, 24, 18.5, 26.5) }],
  }
  useMapStore.getState().loadMap(objetoViraVeiculo(objetoViraVeiculo(comZona ? { ...base, ...recheio } : base, 'bote', 'v-bote'), 'carro', 'v-carro'))
  const mapa = (): MapData => useMapStore.getState().map
  const s = createHostSession({ code: CODIGO, visionRadius: 3000, tableKey: CHAVE_DA_TV, now: () => agora, randomId: () => `id-${(n += 1)}` })
  const guarda = ({ outbound }: Pick<HostResult, 'outbound'>): void => {
    for (const { clientId, msg } of outbound) recados.push({ para: clientId, msg })
  }
  for (const id of ['ana', 'bia']) {
    const r = s.handleMessage(id, { type: 'join', code: CODIGO, name: id }, mapa())
    const welcome = r.outbound.find((o) => o.msg.type === 'welcome')?.msg
    if (welcome?.type !== 'welcome') throw new Error('esperava welcome')
    guarda(r)
    s.assignToken(welcome.playerId, id)
  }
  guarda(s.handleMessage('tv', { type: 'join', code: CODIGO, name: 'Mesa', role: 'table', tableKey: CHAVE_DA_TV }, mapa()))
  s.setTableScene('m')
  guarda(s.broadcast(mapa()))

  const manda = (quem: string, msg: Record<string, unknown>): HostMessage | undefined => {
    agora += 1000
    let r = s.handleMessage(quem, JSON.stringify(msg), mapa())
    guarda(r)
    // O mestre aprova na hora o item que ela pede.
    if (r.itemRequest !== undefined) guarda((r = s.approveItemRequest(r.itemRequest.requestId, mapa())))
    if (r.respostaDaMochila !== undefined) recados.push({ para: quem, msg: r.respostaDaMochila.msg })
    const itens = r.applyItems
    if (itens !== undefined) useMapStore.getState().applyPlayerChange((m) => applyItemChange(m, itens))
    if (r.applyVehicle !== undefined) hostPlayerChanges.applyVehicle(r.applyVehicle)
    if (r.applyMove !== undefined) hostPlayerChanges.applyMove(r.applyMove.tokenId, r.applyMove.x, r.applyMove.y, r.applyMove.sceneId, r.applyMove.rumo)
    guarda(s.broadcast(mapa()))
    return r.outbound[0]?.msg
  }
  /** O arrasto de quem dirige, casa a casa, passando por `pontos`. */
  const dirige = (quem: string, veiculo: string, ...pontos: [number, number][]): HostMessage | undefined => {
    const v = mapa().tokens.find((t) => t.id === veiculo)
    const trilha = [[v?.x ?? 0, v?.y ?? 0, v?.rotation ?? 0]]
    for (const [x, y] of pontos) {
      const [x0 = 0, y0 = 0] = trilha[trilha.length - 1] ?? []
      const partes = Math.max(1, Math.ceil(Math.hypot(x * G - x0, y * G - y0) / 12))
      const rumo = ((Math.atan2(x * G - x0, y0 - y * G) * 180) / Math.PI + 360) % 360
      for (let i = 1; i <= partes; i += 1) trilha.push([x0 + ((x * G - x0) * i) / partes, y0 + ((y * G - y0) * i) / partes, rumo])
    }
    const [x, y] = trilha[trilha.length - 1] ?? []
    return manda(quem, { type: 'token.move', reqId: 'm', tokenId: quem, x, y, trilha })
  }
  const sobe = (quem: string, veiculo: string) => manda(quem, { type: 'vehicle.board', reqId: 's', tokenId: quem, vehicleId: veiculo })
  const desce = (quem: string) => manda(quem, { type: 'vehicle.leave', reqId: 'd', tokenId: quem })
  const anda = (quem: string, x: number, y: number) => manda(quem, { type: 'token.move', reqId: 'm', tokenId: quem, x: x * G, y: y * G })
  /** Larga aos pés dela ou, com `casa`, na casa escolhida. */
  const larga = (quem: string, vagaId: string, casa?: [number, number]) =>
    manda(quem, { type: casa === undefined ? 'mochila.largar' : 'mochila.soltar', reqId: 'l', tokenId: quem, vagaId, quantidade: 1, ...(casa === undefined ? {} : { col: casa[0], row: casa[1] }) })
  const pega = (quem: string, item: string) => manda(quem, { type: 'pin.take', pinId: item })
  const ultimaTela = (quem: string): MapData | undefined => recados.filter((r) => r.para === quem).map((r) => r.msg).filter((m) => m.type === 'snapshot').at(-1)?.map
  /** As fichas e os objetos da última tela de `quem`. */
  const naTelaDe = (quem: string): string[] => (ultimaTela(quem)?.tokens ?? []).map((t) => t.id).sort()
  const objetosDe = (quem: string): string[] => (ultimaTela(quem)?.props ?? []).map((p) => p.id).sort()
  return { recados, mapa, sobe, desce, anda, dirige, larga, pega, naTelaDe, objetosDe }
}

type Mesa = ReturnType<typeof abrirMesa>
const TODOS = ['ana', 'bia', 'ferido', 'v-bote', 'v-carro']

/** O mesmo passeio nas duas mesas, e as mensagens uma a uma. */
function comparar(passeio: (mesa: Mesa) => void): void {
  const sem = abrirMesa(false)
  passeio(sem)
  const com = abrirMesa(true)
  passeio(com)
  expect(JSON.stringify(com.recados)).not.toContain('segredo')
  expect(JSON.stringify(com.recados)).not.toContain('largadaNaZona')
  com.recados.forEach((r, i) => expect(r, `mensagem ${i}`).toEqual(sem.recados[i]))
  expect(com.recados.length).toBe(sem.recados.length)
}

describe('o veículo na zona oculta', () => {
  beforeEach(() => useMapStore.getState().loadMap(createEmptyMap('vazio', 'Vazio', 10, 10, G)))

  it('de bote, com a Bia de carona: para na mesma margem, com o mesmo motivo, e ninguém some, nem quando elas descem ali', () => {
    comparar((mesa) => {
      mesa.sobe('ana', 'v-bote')
      mesa.sobe('bia', 'v-bote')
      const parou = mesa.dirige('ana', 'v-bote', [14, 19], [14, 23])
      expect(parou).toMatchObject({ type: 'token.move.accepted', parou: 'fora_da_agua' })
      expect((mesa.mapa().tokens.find((t) => t.id === 'v-bote')?.y ?? 0) / G, 'encostado na margem').toBeGreaterThan(19.5)
      for (const tela of ['ana', 'bia', 'tv']) expect(mesa.naTelaDe(tela), tela).toEqual(TODOS)
      mesa.desce('bia')
      mesa.desce('ana')
      expect(mesa.mapa().tokens.find((t) => t.id === 'v-bote')?.veiculo?.passageiros).toBeUndefined()
      for (const tela of ['ana', 'bia', 'tv']) expect(mesa.naTelaDe(tela), tela).toEqual(TODOS)
      mesa.anda('ana', 14, 23)
      mesa.anda('ana', 14, 20.7)
      mesa.sobe('ana', 'v-bote')
      expect(mesa.dirige('ana', 'v-bote', [14, 17], [6, 15])).toMatchObject({ type: 'token.move.accepted' })
    })
  })

  it('de carro e a pé: a água que ela vê segura igual, e quem ela leva não some', () => {
    comparar((mesa) => {
      mesa.anda('ana', 13.5, 22)
      expect(mesa.naTelaDe('ana')).toEqual(TODOS)
      expect(mesa.anda('ana', 13.5, 18), 'a pé, para dentro do rio').toMatchObject({ type: 'token.move.rejected', reason: 'agua' })
      mesa.anda('ana', 9, 21.5)
      mesa.sobe('ana', 'v-carro')
      expect(mesa.dirige('ana', 'v-carro', [14, 23], [14, 17])).toMatchObject({ type: 'token.move.accepted', parou: 'agua' })
      for (const tela of ['ana', 'bia', 'tv']) expect(mesa.naTelaDe(tela), tela).toEqual(TODOS)
      mesa.desce('ana')
      expect(mesa.naTelaDe('ana')).toEqual(TODOS)
    })
  })

  it('o item que ela larga ali fica à vista de todas, aos pés dela, na casa ao lado e só com a beira na zona; alguém o pega e o larga fora', () => {
    comparar((mesa) => {
      mesa.anda('ana', 11.8, 23.5)
      mesa.larga('ana', 'odre')
      mesa.anda('ana', 13.5, 23.5)
      mesa.larga('ana', 'faca')
      mesa.larga('ana', 'corda', [14, 23])
      for (const tela of ['ana', 'bia', 'tv']) expect(mesa.objetosDe(tela), tela).toEqual(['corda', 'faca', 'odre'])
      mesa.anda('bia', 13.5, 24.5)
      mesa.pega('bia', 'faca')
      expect(mesa.objetosDe('ana')).toEqual(['corda', 'odre'])
      mesa.anda('bia', 9.5, 22.5)
      mesa.larga('bia', 'faca')
      expect(mesa.objetosDe('ana')).toEqual(['corda', 'faca', 'odre'])
    })
    // O mestre manda: o item que ele muda de lugar lá dentro volta a ser dele, e o que ele mesmo põe nunca apareceu.
    const mesa = abrirMesa(true)
    mesa.anda('ana', 13.5, 23.5)
    mesa.larga('ana', 'faca')
    expect(mesa.objetosDe('ana')).toEqual(['faca'])
    useMapStore.getState().moveProp('faca', 16 * G, 23 * G)
    useMapStore.getState().addProp(objeto('segredo-bote', 'bote', 15, 25))
    mesa.anda('ana', 14.5, 23.5)
    expect(mesa.objetosDe('ana')).toEqual([])
  })

  it('o que o mestre esconde segue escondido: o veículo que ninguém trouxe, e o que elas largaram depois que ele o muda de lugar', () => {
    const mesa = abrirMesa(true)
    mesa.sobe('ana', 'v-bote')
    mesa.dirige('ana', 'v-bote', [14, 18])
    mesa.desce('ana')
    expect(mesa.naTelaDe('ana')).toContain('v-bote')
    useMapStore.getState().setTokenPosition('v-carro', 15 * G, 23 * G)
    useMapStore.getState().setTokenPosition('v-bote', 16 * G, 17 * G)
    mesa.anda('bia', 9.5, 21.5)
    expect(mesa.naTelaDe('ana')).toEqual(['ana', 'bia', 'ferido'])
  })
})
