/**
 * O DIRIGÍVEL E O QUE ELE SOBREVOA (29/12/2026). Duas mesas iguais, uma com o que o mestre esconde no caminho (a zona oculta, a sala secreta, o chão
 * alto dentro delas, quem está debaixo do telhado), a outra sem nada ali: a Ana voa por cima de tudo, a Bia olha do chão, a TV mostra as duas, de dia e no escuro com a
 * lanterna presa nele, e depois pousa e pula bem em cima da zona. Toda mensagem que sai tem de ser a mesma. E o que o ar muda para ela: vê por
 * cima do muro, e não alcança nada do chão.
 */
import { beforeEach, describe, expect, it } from 'vitest'
import { createEmptyMap } from '../lib/mapFactory'
import { APARENCIA_PADRAO } from '../regras/caverna/aparencia'
import { cavar, encherOResto } from '../regras/caverna/gestos'
import { CELULAS, CHAO, DESCONHECIDA, ROCHA, celulaEm, lerBlocos } from '../regras/caverna/malha'
import { cenaDaCaverna, comOGesto } from '../regras/caverna/noMapa'
import { celula as celulaDe, gravarMancha } from '../regras/relevo/celulas'
import { CARA_PADRAO } from '../regras/relevo/medidas'
import { objetoViraVeiculo } from '../regras/veiculo/conversao'
import { useMapStore } from '../stores/mapStore'
import type { MapData, Pin, Prop, Region, RegionPoint, Token, Wall } from '../types/map'
import { createHostSession, type HostResult } from './hostSession'
import { hostPlayerChanges } from './playerChanges'
import type { HostMessage } from './protocol'
import type { MochilaResultadoMessage } from './protocoloDaMochila'

const G = 50
const CODIGO = 'VOAR29'
const CHAVE_DA_TV = 'chave-da-tv-0123456789abcdef'

const caixa = (x0: number, y0: number, x1: number, y1: number): RegionPoint[] => [{ x: x0 * G, y: y0 * G }, { x: x1 * G, y: y0 * G }, { x: x1 * G, y: y1 * G }, { x: x0 * G, y: y1 * G }]
const ficha = (id: string, x: number, y: number, extra: Partial<Token> = {}): Token => ({ id, characterId: null, name: id, x: x * G, y: y * G, size: 1, image: null, ...extra })
const parede = (id: string, x1: number, y1: number, x2: number, y2: number, extra: Partial<Wall> = {}): Wall => ({ id, x1: x1 * G, y1: y1 * G, x2: x2 * G, y2: y2 * G, blocksMove: true, blocksLight: true, door: null, ...extra })
const sala = (id: string, points: RegionPoint[], extra: Partial<Region>): Region => ({ id, points, tag: '', fillColor: '#777777', fillPattern: 'solid', data: {}, ...extra })
const emVolta = (id: string, x0: number, y0: number, x1: number, y1: number): Wall[] => {
  const cantos = caixa(x0, y0, x1, y1).map((p) => ({ x: p.x / G, y: p.y / G }))
  return cantos.map((a, i) => {
    const b = cantos[(i + 1) % 4] ?? a
    return parede(`${id}-${i}`, a.x, a.y, b.x, b.y, { regionId: id })
  })
}

/** O casco dele em (31, 10) fica bem em cima disto: sem a zona, a parede e o telhado não o deixariam pousar, e pela torre se desceria sem pular. */
const TORRE_ESCONDIDA: Prop = { id: 'segredo-torre', src: '', x: 32.5 * G, y: 12.6 * G, width: 2 * G, height: 2 * G, linkedMapPath: null, mobilia: 'torreDeAtracar' }
const DIRIGIVEL: Prop = { id: 'balao', src: '', x: 6 * G, y: 10 * G, width: 7 * G, height: 3.5 * G, linkedMapPath: null, mobilia: 'dirigivelPequeno' }
const CARTA: Pin = { id: 'carta', x: 6 * G, y: 9 * G, kind: 'exclamacao', description: 'Uma carta no chão', image: null, lerDePerto: 2 }

/** Um morro à vista, fora do caminho. */
const MORRO = [36, 21, 41, 26, 3] as const

interface Recado {
  para: string
  msg: HostMessage | MochilaResultadoMessage
}

/** Pedaços de chão erguidos, do canto ao canto oposto e a quantos quadrados. */
const comAltura = (grade: number, ...morros: readonly (readonly [x0: number, y0: number, x1: number, y1: number, sobe: number])[]): MapData['alturas'] => [
  {
    grade,
    proximo: morros.length + 1,
    cara: { ...CARA_PADRAO, veLonge: true },
    formas: morros.flatMap(([x0, y0, x1, y1, sobe], n) => {
      const celulas = gravarMancha(Array.from({ length: (y1 - y0) * 2 }, (_, j) => Array.from({ length: (x1 - x0) * 2 }, (_v, i) => celulaDe(x0 * 2 + i, y0 * 2 + j))).flat())
      return celulas === null ? [] : [{ id: `r${n + 1}`, tipo: 'pincel' as const, sobe, celulas }]
    }),
  },
]

/** Rocha de fora a fora, com um salão cavado bem embaixo do dirigível. */
function comCaverna(map: MapData): MapData {
  const jeito = { casca: 3, irregular: 0 }
  const cara = { grao: 3, aparencia: APARENCIA_PADRAO }
  const cheia = comOGesto(map, 0, encherOResto(cenaDaCaverna(map, 0, jeito)), cara)
  return comOGesto(cheia, 0, cavar(cenaDaCaverna(cheia, 0, jeito), [[4, 10], [8, 10]], 6), cara)
}

function abrirMesa({ segredo = false, escuro = false, caverna = false }: { segredo?: boolean; escuro?: boolean; caverna?: boolean } = {}) {
  let n = 0
  let agora = 1_000_000
  const recados: Recado[] = []
  // No caminho do voo, de oeste para leste: o muro do campo (12), a casa de telhado (13 a 18), o campo do segredo (20 a 34).
  const base: MapData = {
    ...createEmptyMap('m', 'Campo', 44, 30, G),
    offFloor: 'free',
    dark: escuro,
    props: [DIRIGIVEL],
    walls: [parede('muro', 12, 0, 12, 30), parede('porta', 3, 13, 5, 13, { door: { open: false, locked: false, kind: 'normal' } }), ...emVolta('casa', 13, 7, 18, 13)],
    regions: [sala('casa', caixa(13, 7, 18, 13), { room: { shape: 'rect', name: 'Casa', roof: true } })],
    pins: [CARTA],
    alturas: comAltura(G, MORRO),
    tokens: [ficha('ana', 6, 12.4, { playerCharacter: true }), ficha('bia', 27, 17, { playerCharacter: true }), ficha('sentinela', 12.8, 16)],
  }
  const recheio: Partial<MapData> = {
    walls: [...base.walls, ...emVolta('segredo-sala', 21, 7, 26, 13), parede('segredo-parede', 31, 8, 31, 12)],
    regions: [
      ...base.regions,
      sala('segredo-sala', caixa(21, 7, 26, 13), { secret: true, room: { shape: 'rect', name: 'segredo-sala' } }),
      sala('segredo-telhado', caixa(29, 8, 33, 11), { room: { shape: 'rect', name: 'segredo-telhado', roof: true } }),
    ],
    props: [...base.props, TORRE_ESCONDIDA],
    alturas: comAltura(G, MORRO, [22, 8, 25, 12, 5], [29, 8, 33, 12, 4]),
    concealZones: [{ id: 'z', name: 'segredo-zona', revealed: false, points: caixa(28, 6, 34, 14) }],
    tokens: [...base.tokens, ficha('segredo-na-casa', 15, 10), ficha('segredo-na-sala', 23, 10), ficha('segredo-na-zona', 31, 10)],
  }
  const semCasa: MapData = { ...base, walls: [], regions: [], pins: [] }
  const comVeiculo = objetoViraVeiculo(segredo ? { ...base, ...recheio } : caverna ? comCaverna(semCasa) : base, 'balao', 'v')
  const lanterna: MapData['lights'][number] = { id: 'lanterna', x: 6 * G, y: 10 * G, radius: 6 * G, color: '#ffcc88', intensity: 1, attachedTokenId: 'v' }
  useMapStore.getState().loadMap({ ...comVeiculo, lights: [lanterna] })
  const mapa = (): MapData => useMapStore.getState().map
  const naMesa = (id: string): Token | undefined => mapa().tokens.find((t) => t.id === id)
  const s = createHostSession({ code: CODIGO, visionRadius: 12 * G, tableKey: CHAVE_DA_TV, now: () => agora, randomId: () => `id-${(n += 1)}` })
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
    const r = s.handleMessage(quem, JSON.stringify(msg), mapa())
    guarda(r)
    if (r.applyVehicle !== undefined) hostPlayerChanges.applyVehicle(r.applyVehicle)
    for (const passo of r.volante ?? []) if (passo.tipo === 'altura') hostPlayerChanges.applyVehicle(passo.change)
    if (r.applyMove !== undefined) hostPlayerChanges.applyMove(r.applyMove.tokenId, r.applyMove.x, r.applyMove.y, r.applyMove.sceneId, r.applyMove.rumo)
    guarda(s.broadcast(mapa()))
    return r.outbound.find((o) => o.clientId === quem)?.msg
  }
  const nivel = (qual: 'pousado' | 'baixo' | 'alto') => manda('ana', { type: 'volante.altura', nivel: qual })
  /** O arrasto da Ana em linha reta até a casa `x`, de frente para lá ou com o rumo dito. */
  const voa = (x: number, comRumo?: number): HostMessage | undefined => {
    const v = naMesa('v')
    const [x0, y0] = [v?.x ?? 0, v?.y ?? 0]
    const rumo = comRumo ?? (x * G >= x0 ? 90 : 270)
    const partes = Math.max(1, Math.ceil(Math.abs(x * G - x0) / 12))
    const trilha = [[x0, y0, v?.rotation ?? 0], ...Array.from({ length: partes }, (_, i) => [x0 + ((x * G - x0) * (i + 1)) / partes, y0, rumo])]
    const [fx, fy] = trilha[trilha.length - 1] ?? []
    return manda('ana', { type: 'token.move', reqId: 'm', tokenId: 'ana', x: fx, y: fy, trilha })
  }
  const sobe = (quem: string) => manda(quem, { type: 'vehicle.board', reqId: 's', tokenId: quem, vehicleId: 'v' })
  const ultimaTela = (quem: string): MapData | undefined => recados.filter((r) => r.para === quem).map((r) => r.msg).filter((m) => m.type === 'snapshot').at(-1)?.map
  const naTelaDe = (quem: string): string[] => (ultimaTela(quem)?.tokens ?? []).map((t) => t.id).sort()
  return { recados, mapa, naMesa, manda, nivel, voa, sobe, ultimaTela, naTelaDe }
}

describe('o dirigível na sessão', () => {
  beforeEach(() => useMapStore.getState().loadMap(createEmptyMap('vazio', 'Vazio', 10, 10, G)))

  it.each([{ escuro: false }, { escuro: true }])('voando por cima do que o mestre esconde, nada muda para ninguém (escuro: $escuro)', ({ escuro }) => {
    const passeio = (mesa: ReturnType<typeof abrirMesa>): void => {
      mesa.sobe('ana')
      mesa.nivel('alto')
      for (const x of [10, 15, 19, 23, 27, 31, 36, 31, 23, 15, 6]) {
        expect(mesa.voa(x), `até a casa ${x}`).toMatchObject({ type: 'token.move.accepted' })
        expect(mesa.naTelaDe('ana'), `ela se vê na casa ${x}`).toEqual(expect.arrayContaining(['ana', 'v']))
      }
      mesa.voa(27)
      for (const tela of ['bia', 'tv']) expect(mesa.naTelaDe(tela), `${tela} vê o dirigível em cima dela`).toEqual(expect.arrayContaining(['ana', 'v']))
      mesa.voa(31)
      mesa.nivel('pousado')
      expect(mesa.naMesa('v')?.movimento, 'ele pousa em cima da zona').toBeUndefined()
      mesa.nivel('alto')
      expect(mesa.manda('ana', { type: 'vehicle.leave', reqId: 'd', tokenId: 'ana' }), 'a torre que ela não vê não a deixa descer').toMatchObject({ type: 'vehicle.rejected', reason: 'no_ar' })
      mesa.manda('ana', { type: 'vehicle.leave', reqId: 'd', tokenId: 'ana', cair: true })
      const { x, y, conditions } = mesa.naMesa('ana') ?? {}
      expect({ x, y, conditions }, 'ela cai bem embaixo').toEqual({ x: 30.5 * G, y: 9.5 * G, conditions: ['caido'] })
    }
    const sem = abrirMesa({ escuro })
    passeio(sem)
    const com = abrirMesa({ escuro, segredo: true })
    passeio(com)
    expect(JSON.stringify(com.recados)).not.toContain('segredo')
    com.recados.forEach((r, i) => expect(r, `mensagem ${i}`).toEqual(sem.recados[i]))
    expect(com.recados.length).toBe(sem.recados.length)
  })

  it('no ar ela vê por cima do muro, para na borda e não alcança a porta nem o pino; pousada, o muro volta a valer', () => {
    const mesa = abrirMesa()
    mesa.sobe('ana')
    expect(mesa.naTelaDe('ana'), 'pousada, o muro tapa').not.toContain('sentinela')
    const alcance = (): (boolean | undefined)[] => (mesa.ultimaTela('ana')?.pins ?? []).map((p) => p.description !== '')
    expect(alcance()).toEqual([true])
    mesa.nivel('baixo')
    expect(mesa.naTelaDe('ana')).toContain('sentinela')
    expect(alcance(), 'a carta fica embaixo, longe demais para ler').toEqual([false])
    expect(mesa.manda('ana', { type: 'door.toggle', wallId: 'porta' })).toMatchObject({ type: expect.stringContaining('rejected') })
    expect(mesa.mapa().walls.find((w) => w.id === 'porta')?.door?.open).toBe(false)
    expect(mesa.voa(60)).toMatchObject({ type: 'token.move.accepted', parou: 'outside_map' })
    // Encostada na borda ela não gira: volta de ré e só então vira.
    expect(mesa.voa(30, 90)).toMatchObject({ type: 'token.move.accepted' })
    expect(mesa.voa(15)).toMatchObject({ type: 'token.move.accepted' })
    expect(mesa.nivel('pousado'), 'em cima do telhado').toMatchObject({ type: 'volante.nao', motivo: 'semPouso' })
    // Sair no ar sem escada nem torre só com a resposta dela, e quem cai fica Caída no chão.
    mesa.nivel('alto')
    mesa.voa(36)
    expect(mesa.manda('ana', { type: 'vehicle.leave', reqId: 'd', tokenId: 'ana' })).toMatchObject({ type: 'vehicle.rejected', reason: 'no_ar' })
    mesa.manda('ana', { type: 'vehicle.leave', reqId: 'd', tokenId: 'ana', cair: true })
    expect(mesa.naMesa('ana')?.conditions).toEqual(['caido'])
    expect(mesa.naMesa('v')?.veiculo?.passageiros).toBeUndefined()
  })

  it('por cima da caverna ela vê a pedra maciça, como quem olha do andar de cima; no chão, só a que encosta no salão', () => {
    const mesa = abrirMesa({ caverna: true })
    const celula = (x: number, y: number): number => celulaEm(lerBlocos(mesa.ultimaTela('ana')?.cavernaVista ?? [], DESCONHECIDA), Math.floor(x * CELULAS), Math.floor(y * CELULAS))
    mesa.sobe('ana')
    expect([celula(6, 10), celula(6, 17)], 'pousada').toEqual([CHAO, DESCONHECIDA])
    expect(mesa.naTelaDe('ana')).not.toContain('bia')
    mesa.nivel('alto')
    expect(mesa.naTelaDe('ana'), 'na cena com relevo, do alto se vê mais longe').toContain('bia')
    expect([celula(6, 10), celula(6, 17), celula(40, 10)], 'no alto').toEqual([CHAO, ROCHA, DESCONHECIDA])
  })
})
