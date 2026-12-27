/**
 * O ABISMO NA ZONA OCULTA (27/12/2026): o que mora nela não vai para a tela da jogadora, e por isso não segura o passo dela. Antes a
 * ponta que saía da zona bastava para o mestre responder "Parede no caminho" onde ela só vê chão. O que só passa pela zona está
 * inteiro na tela dela, e segura lá dentro como em volta. O barranco e o vão da plataforma seguem a mesma régua.
 */
import { beforeEach, describe, expect, it } from 'vitest'
import { followStep } from '../lib/carry'
import { createEmptyMap } from '../lib/mapFactory'
import { REVEAL_BRUSH_CELL } from '../lib/revealBrushCell'
import { objetoViraVeiculo } from '../regras/veiculo/conversao'
import { useMapStore } from '../stores/mapStore'
import type { Abismo, BarrancoDoMapa, MapData, Region, RegionPoint } from '../types/map'
import type { Plataforma } from '../types/mapa/plataformas'
import { createHostSession, type HostResult } from './hostSession'
import { hostPlayerChanges } from './playerChanges'
import type { HostMessage } from './protocol'

const G = 50
const CODIGO = 'ZONA27'

const caixa = (x0: number, y0: number, x1: number, y1: number): RegionPoint[] => [{ x: x0 * G, y: y0 * G }, { x: x1 * G, y: y0 * G }, { x: x1 * G, y: y1 * G }, { x: x0 * G, y: y1 * G }]
const ZONA = caixa(10, 5, 20, 15)
/** Oito casas de comprido: sete dentro da zona, uma de fora, na frente da ficha. */
const COM_A_PONTA_DE_FORA: Abismo = { id: 'segredo-abismo', pontos: caixa(9, 8, 17, 11) }
/** O mesmo, com cinco casas de fora e três dentro. */
const QUE_SO_PASSA: Abismo = { id: 'fenda', pontos: caixa(5, 8, 13, 11) }
const barranco = (extra: Partial<BarrancoDoMapa>): BarrancoDoMapa => ({ quadrado: G, origem: { x: 0, y: 0 }, riscos: [], quadrados: [], rampas: [], ...extra })
const risco = (casas: readonly (readonly [number, number])[]): BarrancoDoMapa => barranco({ riscos: [{ id: 'risco', pontos: casas.map(([x, y]) => ({ x: x * G, y: y * G })), lado: 1 }] })
const plato = (x0: number, x1: number): BarrancoDoMapa =>
  barranco({ quadrados: Array.from({ length: (x1 - x0) * 3 }, (_, i) => ({ x: x0 + Math.floor(i / 3), y: 8 + (i % 3), alturas: ['medio'] })) })
/** Parada no andar de cima: aqui embaixo é o vão dela. O meio está dentro da zona, com uma ponta de fora. */
const VAO: Plataforma = { id: 'segredo-plataforma', x: 8 * G, y: 8 * G, largura: 8 * G, altura: 3 * G, paradas: [0, 1], atual: 1, segundos: 3, aparencia: 'madeira' }
/** O que mora na zona com uma ponta de fora, na frente da ficha: o risco do barranco, a parte alta e o vão. */
const RELEVO_COM_A_PONTA_DE_FORA: readonly Partial<MapData>[] = [
  { barranco: risco([[8, 7.5], [8, 11.5], [19, 11.5]]) },
  { barranco: plato(8, 17) },
  { plataformas: [VAO] },
]
const zona = (): MapData['concealZones'] => [{ id: 'z', name: 'segredo-zona', revealed: false, points: ZONA }]
const SALA_SECRETA: Region = { id: 'segredo-sala', points: ZONA, tag: '', fillColor: '#000000', fillPattern: 'solid', data: {}, secret: true }

function abrirMesa(extra: Partial<MapData>) {
  let n = 0
  let agora = 1_000_000
  const recados: HostMessage[] = []
  const base: MapData = {
    ...createEmptyMap('m', 'Campo', 30, 20, G),
    offFloor: 'free',
    props: [{ id: 'carro', src: '', x: 3 * G, y: 16 * G, width: 3 * G, height: 1.5 * G, linkedMapPath: null, mobilia: 'carroModerno' }],
    tokens: [{ id: 'ana', characterId: null, name: 'ana', x: 3.5 * G, y: 14.5 * G, size: 1, image: null, playerCharacter: true }],
  }
  useMapStore.getState().loadMap(objetoViraVeiculo({ ...base, ...extra }, 'carro', 'v-carro'))
  const mapa = (): MapData => useMapStore.getState().map
  const s = createHostSession({ code: CODIGO, visionRadius: 3000, now: () => agora, randomId: () => `id-${(n += 1)}` })
  const guarda = ({ outbound }: Pick<HostResult, 'outbound'>): void => {
    for (const { msg } of outbound) recados.push(msg)
  }
  const entrou = s.handleMessage('ana', { type: 'join', code: CODIGO, name: 'ana' }, mapa())
  const welcome = entrou.outbound.find((o) => o.msg.type === 'welcome')?.msg
  if (welcome?.type !== 'welcome') throw new Error('esperava welcome')
  guarda(entrou)
  s.assignToken(welcome.playerId, 'ana')
  guarda(s.broadcast(mapa()))
  const manda = (msg: Record<string, unknown>): HostMessage | undefined => {
    agora += 1000
    const r = s.handleMessage('ana', JSON.stringify(msg), mapa())
    guarda(r)
    if (r.applyVehicle !== undefined) hostPlayerChanges.applyVehicle(r.applyVehicle)
    if (r.applyMove !== undefined) hostPlayerChanges.applyMove(r.applyMove.tokenId, r.applyMove.x, r.applyMove.y, r.applyMove.sceneId, r.applyMove.rumo)
    guarda(s.broadcast(mapa()))
    return r.outbound[0]?.msg
  }
  const anda = (x: number, y: number): HostMessage | undefined => manda({ type: 'token.move', reqId: 'm', tokenId: 'ana', x: x * G, y: y * G })
  const sobe = (): HostMessage | undefined => manda({ type: 'vehicle.board', reqId: 's', tokenId: 'ana', vehicleId: 'v-carro' })
  /** O carro em linha reta até `x`, `y`, com a trilha do arrasto. */
  const dirige = (x: number, y: number): HostMessage | undefined => {
    const v = mapa().tokens.find((t) => t.id === 'v-carro')
    if (v === undefined) throw new Error('sem carro')
    const partes = Math.max(1, Math.ceil(Math.hypot(x * G - v.x, y * G - v.y) / 12))
    const rumo = ((Math.atan2(x * G - v.x, v.y - y * G) * 180) / Math.PI + 360) % 360
    const trilha = [[v.x, v.y, v.rotation ?? 0]]
    for (let i = 1; i <= partes; i += 1) trilha.push([v.x + ((x * G - v.x) * i) / partes, v.y + ((y * G - v.y) * i) / partes, rumo])
    return manda({ type: 'token.move', reqId: 'm', tokenId: 'ana', x: x * G, y: y * G, trilha })
  }
  return { recados, anda, sobe, dirige }
}
type Mesa = ReturnType<typeof abrirMesa>

/** O mesmo passeio com o segredo e sem ele: nenhuma mensagem pode mudar. */
function comparar(segredo: Partial<MapData>, semNada: Partial<MapData>, passeio: (mesa: Mesa) => void): void {
  // Uma de cada vez: as duas mesas usam a mesma store do mapa.
  const sem = abrirMesa(semNada)
  passeio(sem)
  const com = abrirMesa(segredo)
  passeio(com)
  expect(JSON.stringify(com.recados)).not.toContain('segredo')
  expect(com.recados).toEqual(sem.recados)
}

/** A pé, por cima da ponta de fora e pelo meio da zona; depois de carro, pelo mesmo lugar. */
const passeio = (mesa: Mesa): void => {
  mesa.anda(3.5, 9.5)
  expect(mesa.anda(9.5, 9.5), 'a ponta de fora').toMatchObject({ type: 'token.move.accepted' })
  expect(mesa.anda(18.5, 9.5), 'o meio da zona').toMatchObject({ type: 'token.move.accepted' })
  mesa.anda(3.5, 14.5)
  mesa.sobe()
  mesa.dirige(4, 9.5)
  const fim = mesa.dirige(18.5, 9.5)
  expect(fim, 'de carro').toMatchObject({ type: 'token.move.accepted' })
  expect(fim).not.toHaveProperty('parou')
}

describe('o abismo na zona oculta', () => {
  beforeEach(() => useMapStore.getState().loadMap(createEmptyMap('vazio', 'Vazio', 10, 10, G)))

  it('quase todo dentro dela, com uma ponta de fora: o passo segue, a pé e de carro, como se ali não houvesse nada', () => {
    comparar({ concealZones: zona(), abismos: [COM_A_PONTA_DE_FORA] }, {}, passeio)
  })

  it('a sala secreta fechada segue a mesma régua: a ponta de fora não segura', () => {
    comparar({ regions: [SALA_SECRETA], abismos: [COM_A_PONTA_DE_FORA] }, {}, (mesa) => {
      mesa.anda(3.5, 9.5)
      expect(mesa.anda(9.5, 9.5)).toMatchObject({ type: 'token.move.accepted' })
    })
  })

  it('o que só passa por ela está na tela, e segura lá dentro com o motivo de fora', () => {
    comparar({ concealZones: zona(), abismos: [QUE_SO_PASSA] }, { abismos: [QUE_SO_PASSA] }, (mesa) => {
      expect(mesa.anda(3.5, 9.5)).toMatchObject({ type: 'token.move.accepted' })
      expect(mesa.anda(6, 9.5)).toMatchObject({ type: 'token.move.rejected', reason: 'abismo' })
      mesa.anda(12, 14)
      expect(mesa.anda(12, 9.5), 'pelo pedaço de dentro da zona').toMatchObject({ type: 'token.move.rejected', reason: 'abismo' })
    })
  })

  it('o pedaço que o pincel de revelar abriu mostra o abismo, e ele volta a segurar', () => {
    // A zona inteira pintada, nas células de `REVEAL_BRUSH_CELL`.
    const lado = (10 * G) / REVEAL_BRUSH_CELL
    const [x0, y0] = [(10 * G) / REVEAL_BRUSH_CELL, (5 * G) / REVEAL_BRUSH_CELL]
    const unveiledCells = Array.from({ length: lado * lado }, (_, i) => `${x0 + (i % lado)},${y0 + Math.floor(i / lado)}`)
    const mesa = abrirMesa({ concealZones: zona().map((z) => ({ ...z, unveiledCells })), abismos: [COM_A_PONTA_DE_FORA] })
    mesa.anda(3.5, 9.5)
    expect(mesa.anda(12, 9.5)).toMatchObject({ type: 'token.move.rejected', reason: 'abismo' })
  })
})

describe('o barranco e o vão da plataforma na zona oculta', () => {
  beforeEach(() => useMapStore.getState().loadMap(createEmptyMap('vazio', 'Vazio', 10, 10, G)))

  it('o que mora nela, ou na sala secreta fechada, não segura ninguém: a pé, de carro nem quem vai junto; o que só passa por ela segura, e a sala que ela já abriu também', () => {
    for (const relevo of RELEVO_COM_A_PONTA_DE_FORA) comparar({ concealZones: zona(), ...relevo }, {}, passeio)
    const alto = { barranco: plato(8, 17) }
    comparar({ regions: [SALA_SECRETA], ...alto }, {}, (mesa) => {
      mesa.anda(3.5, 9.5)
      expect(mesa.anda(9.5, 9.5), 'a sala secreta fechada').toMatchObject({ type: 'token.move.accepted' })
    })

    const levada = { id: 'ferido', characterId: null, name: 'ferido', x: 3.5 * G, y: 9.5 * G, size: 1, image: null }
    const campo: MapData = { ...createEmptyMap('m', 'Campo', 30, 20, G), tokens: [levada], ...alto }
    expect(followStep(campo, levada, 6 * G, 0).x, 'quem vai junto, com o barranco à vista').toBe(3.5 * G)
    expect(followStep({ ...campo, concealZones: zona() }, levada, 6 * G, 0).x, 'quem vai junto, com ele na zona').toBe(9.5 * G)

    const passa = { barranco: plato(5, 13) }
    comparar({ concealZones: zona(), ...passa }, passa, (mesa) => {
      mesa.anda(3.5, 9.5)
      expect(mesa.anda(7, 9.5), 'o que só passa por ela').toMatchObject({ type: 'token.move.rejected', reason: 'wall' })
      mesa.anda(12, 14)
      expect(mesa.anda(12, 9.5), 'pelo pedaço de dentro da zona').toMatchObject({ type: 'token.move.rejected', reason: 'wall' })
    })

    // A sala secreta abriu quando ela entrou, e o relevo de dentro está na tela dela: segura ali e, depois de sair, por fora também.
    for (const relevo of RELEVO_COM_A_PONTA_DE_FORA) {
      const reason = relevo.plataformas === undefined ? 'wall' : 'abismo'
      const mesa = abrirMesa({ regions: [SALA_SECRETA], ...relevo })
      expect(mesa.anda(19.5, 14), 'entrar nela').toMatchObject({ type: 'token.move.accepted' })
      expect(mesa.anda(19.5, 6), 'pelo lado sem relevo').toMatchObject({ type: 'token.move.accepted' })
      mesa.anda(14, 6)
      expect(mesa.anda(14, 13), 'dentro dela').toMatchObject({ type: 'token.move.rejected', reason })
      mesa.anda(3.5, 6)
      mesa.anda(3.5, 9.5)
      expect(mesa.anda(9.5, 9.5), 'por fora, depois de sair').toMatchObject({ type: 'token.move.rejected', reason })
      mesa.anda(3.5, 14.5)
      mesa.sobe()
      mesa.dirige(4, 9.5)
      expect(mesa.dirige(18.5, 9.5), 'de carro, depois de sair').toHaveProperty('parou', reason)
    }
    const naSala = { ...levada, x: 14 * G, y: 13 * G }
    const comSala: MapData = { ...campo, regions: [SALA_SECRETA] }
    expect(followStep(comSala, levada, 6 * G, 0).x, 'quem vai junto, com a sala fechada').toBe(9.5 * G)
    expect(followStep(comSala, naSala, 0, -7 * G).y, 'quem vai junto, dentro da sala').toBe(13 * G)
  })
})
