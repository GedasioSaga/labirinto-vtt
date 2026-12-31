/**
 * O ABISMO NA ZONA OCULTA (27/12/2026): o passo dela segue o que está na tela dela. O que acaba na zona aparece e segura até a beira
 * dela, e lá dentro é chão; o que só passa está inteiro na tela, e segura lá dentro como em volta. O barranco, o vão da plataforma, a parede, a porta, a janela e a grade
 * seguem a mesma régua.
 */
import { beforeEach, describe, expect, it } from 'vitest'
import { followStep } from '../lib/carry'
import { buildRoomFromDraft, buildWallFromDraft } from '../lib/drawingFactory'
import { addDoorOnWall, addRoom, createEmptyMap } from '../lib/mapFactory'
import { validateTokenMove } from '../lib/moveValidation'
import { REVEAL_BRUSH_CELL } from '../lib/revealBrushCell'
import { objetoViraVeiculo } from '../regras/veiculo/conversao'
import { useMapStore } from '../stores/mapStore'
import type { Abismo, Agua, BarrancoDoMapa, DoorState, MapData, Region, RegionPoint, Wall } from '../types/map'
import type { Plataforma } from '../types/mapa/plataformas'
import { createHostSession, type HostResult } from './hostSession'
import { hostPlayerChanges } from './playerChanges'
import type { HostMessage } from './protocol'

const G = 50
const CODIGO = 'ZONA27'

const caixa = (x0: number, y0: number, x1: number, y1: number): RegionPoint[] => [{ x: x0 * G, y: y0 * G }, { x: x1 * G, y: y0 * G }, { x: x1 * G, y: y1 * G }, { x: x0 * G, y: y1 * G }]
const ZONA = caixa(10, 5, 20, 15)
/** Oito casas de comprido: sete dentro da zona, uma de fora, na frente da ficha. */
const COM_A_PONTA_DE_FORA: Abismo = { id: 'fenda', pontos: caixa(9, 8, 17, 11) }
/** O mesmo do lado de fora, e mais curto lá dentro. */
const COM_A_MESMA_PONTA: Abismo = { id: 'fenda', pontos: caixa(9, 8, 13, 11) }
/** De um lado ao outro dela. */
const QUE_SO_PASSA: Abismo = { id: 'fenda', pontos: caixa(5, 8, 25, 11) }
const barranco = (extra: Partial<BarrancoDoMapa>): BarrancoDoMapa => ({ quadrado: G, origem: { x: 0, y: 0 }, riscos: [], quadrados: [], rampas: [], ...extra })
const risco = (casas: readonly (readonly [number, number])[]): BarrancoDoMapa => barranco({ riscos: [{ id: 'risco', pontos: casas.map(([x, y]) => ({ x: x * G, y: y * G })), lado: 1 }] })
const plato = (x0: number, x1: number): BarrancoDoMapa =>
  barranco({ quadrados: Array.from({ length: (x1 - x0) * 3 }, (_, i) => ({ x: x0 + Math.floor(i / 3), y: 8 + (i % 3), alturas: ['medio'] })) })
/** Parada no andar de cima: aqui embaixo é o vão dela. O meio está dentro da zona, com uma ponta de fora. */
const VAO: Plataforma = { id: 'segredo-plataforma', x: 8 * G, y: 8 * G, largura: 8 * G, altura: 3 * G, paradas: [0, 1], atual: 1, segundos: 3, aparencia: 'madeira' }
/** O que tem uma ponta de fora da zona, na frente da ficha: o risco do barranco e a parte alta. Ao lado, o mesmo mais curto lá dentro. */
const BARRANCO_COM_A_PONTA_DE_FORA: readonly (readonly [Partial<MapData>, Partial<MapData>])[] = [
  [{ barranco: risco([[8, 7.5], [8, 11.5], [19, 11.5]]) }, { barranco: risco([[8, 7.5], [8, 11.5], [14, 11.5]]) }],
  [{ barranco: plato(8, 17) }, { barranco: plato(8, 14) }],
]
const RELEVO_COM_A_PONTA_DE_FORA: readonly Partial<MapData>[] = [...BARRANCO_COM_A_PONTA_DE_FORA.map(([maior]) => maior), { plataformas: [VAO] }]
const zona = (): MapData['concealZones'] => [{ id: 'z', name: 'segredo-zona', revealed: false, points: ZONA }]
const SALA_SECRETA: Region = { id: 'segredo-sala', points: ZONA, tag: '', fillColor: '#000000', fillPattern: 'solid', data: {}, secret: true }

function abrirMesa(extra: Partial<MapData>, emBatalha = false) {
  let n = 0
  let agora = 1_000_000
  const recados: HostMessage[] = []
  /** O que o mestre leu do esbarrão, e a tela que a recusa manda sair de novo. */
  const avisos: string[] = []
  const base: MapData = {
    ...createEmptyMap('m', 'Campo', 30, 20, G),
    offFloor: 'free',
    props: [{ id: 'carro', src: '', x: 3 * G, y: 16 * G, width: 3 * G, height: 1.5 * G, linkedMapPath: null, mobilia: 'carroModerno' }],
    tokens: [{ id: 'ana', characterId: null, name: 'ana', x: 3.5 * G, y: 14.5 * G, size: 1, image: null, playerCharacter: true, mochila: [{ id: 'corda', nome: 'Corda' }] }],
  }
  useMapStore.getState().loadMap(objetoViraVeiculo({ ...base, ...extra }, 'carro', 'v-carro'))
  const mapa = (): MapData => useMapStore.getState().map
  const s = createHostSession({ code: CODIGO, visionRadius: 3000, now: () => agora, randomId: () => `id-${(n += 1)}`, getBatalha: () => emBatalha, onEsbarrouNaParede: (nome, invisivel) => avisos.push(`${nome}: ${invisivel ? 'escondida' : 'na névoa'}`) })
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
    if (r.telaMudou === true) avisos.push('tela')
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
  /** Arrasta a corda da mochila para a casa: a resposta do mestre. */
  const larga = (col: number, row: number): unknown => {
    agora += 1000
    return s.handleMessage('ana', JSON.stringify({ type: 'mochila.soltar', reqId: 'l', tokenId: 'ana', vagaId: 'corda', quantidade: 1, col, row }), mapa()).respostaDaMochila?.msg
  }
  const desce = (): HostMessage | undefined => manda({ type: 'vehicle.leave', reqId: 'd', tokenId: 'ana' })
  /** O mestre mexe no mapa, e as telas saem de novo. */
  const muda = (mexe: (m: MapData) => MapData): void => {
    useMapStore.setState((estado) => ({ map: mexe(estado.map) }))
    guarda(s.broadcast(mapa()))
  }
  /** O mestre arrasta a Ana. */
  const poe = (x: number, y: number): void => muda((m) => ({ ...m, tokens: m.tokens.map((t) => (t.id === 'ana' ? { ...t, x: x * G, y: y * G } : t)) }))
  /** "Revelar para…": a zona aberta só à Ana, ou a ninguém. */
  const revelaSoAEla = (sim: boolean): void => {
    s.setSecretReveal('z', sim ? [welcome.playerId] : null)
    guarda(s.broadcast(mapa()))
  }
  /** O mapa da última tela que chegou a ela. */
  const tela = (): MapData => {
    const ultima = recados.filter((msg) => msg.type === 'snapshot').at(-1)
    if (ultima === undefined) throw new Error('nenhuma tela')
    return ultima.map
  }
  const ana = (): RegionPoint => {
    const ficha = mapa().tokens.find((t) => t.id === 'ana')
    if (ficha === undefined) throw new Error('sem a Ana')
    return { x: ficha.x / G, y: ficha.y / G }
  }
  return { recados, avisos, anda, larga, sobe, dirige, desce, muda, poe, revelaSoAEla, tela, ana }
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

/** Pela ponta de fora, que segura; e por dentro da zona, que é chão: a pé e de carro. */
const passeioPelaPonta = (mesa: Mesa): void => {
  mesa.anda(3.5, 9.5)
  expect(mesa.anda(9.5, 9.5), 'a ponta de fora').toMatchObject({ type: 'token.move.rejected' })
  mesa.anda(3.5, 14.5)
  mesa.anda(12, 14)
  expect(mesa.anda(12, 9.5), 'o meio da zona').toMatchObject({ type: 'token.move.accepted' })
  mesa.anda(12, 14)
  mesa.anda(3.5, 14.5)
  mesa.sobe()
  mesa.dirige(13, 17)
  const fim = mesa.dirige(13, 9.5)
  expect(fim, 'de carro').toMatchObject({ type: 'token.move.accepted' })
  expect(fim).not.toHaveProperty('parou')
}

describe('o abismo na zona oculta', () => {
  beforeEach(() => useMapStore.getState().loadMap(createEmptyMap('vazio', 'Vazio', 10, 10, G)))

  it('o que tem uma ponta de fora aparece e segura só até a beira dela, a pé e de carro', () => {
    comparar({ concealZones: zona(), abismos: [COM_A_PONTA_DE_FORA] }, { concealZones: zona(), abismos: [COM_A_MESMA_PONTA] }, passeioPelaPonta)
  })

  it('a sala secreta fechada segue a mesma régua: a ponta de fora aparece e segura', () => {
    comparar({ regions: [SALA_SECRETA], abismos: [COM_A_PONTA_DE_FORA] }, { regions: [SALA_SECRETA], abismos: [COM_A_MESMA_PONTA] }, (mesa) => {
      mesa.anda(3.5, 9.5)
      expect(mesa.anda(9.5, 9.5)).toMatchObject({ type: 'token.move.rejected', reason: 'abismo' })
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

  it('o que tem uma ponta de fora segura até a beira dela, a pé, de carro e quem vai junto; o que só passa por ela segura, e a sala que ela já abriu também', () => {
    comparar({ concealZones: zona(), plataformas: [VAO] }, {}, passeio)
    for (const [maior, menor] of BARRANCO_COM_A_PONTA_DE_FORA) comparar({ concealZones: zona(), ...maior }, { concealZones: zona(), ...menor }, passeioPelaPonta)
    const alto = { barranco: plato(8, 17) }
    comparar({ regions: [SALA_SECRETA], ...alto }, { regions: [SALA_SECRETA], barranco: plato(8, 14) }, (mesa) => {
      mesa.anda(3.5, 9.5)
      expect(mesa.anda(9.5, 9.5), 'a sala secreta fechada').toMatchObject({ type: 'token.move.rejected' })
    })

    const levada = { id: 'ferido', characterId: null, name: 'ferido', x: 3.5 * G, y: 9.5 * G, size: 1, image: null }
    const campo: MapData = { ...createEmptyMap('m', 'Campo', 30, 20, G), tokens: [levada], ...alto }
    expect(followStep(campo, levada, 6 * G, 0).x, 'quem vai junto, com o barranco à vista').toBe(3.5 * G)
    expect(followStep({ ...campo, concealZones: zona() }, levada, 6 * G, 0).x, 'quem vai junto, com ele na zona').toBe(3.5 * G)

    const passa = { barranco: plato(5, 25) }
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
    expect(followStep(comSala, levada, 6 * G, 0).x, 'quem vai junto, com a sala fechada').toBe(3.5 * G)
    expect(followStep(comSala, naSala, 0, -7 * G).y, 'quem vai junto, dentro da sala').toBe(13 * G)
  })
})

type Salas = Pick<MapData, 'regions' | 'walls'>
const NADA: Salas = { regions: [], walls: [] }
/** Uma Sala com as quatro paredes dela, como a ferramenta Sala faz. */
const comSala = (salas: Salas, id: string, [x0, y0, x1, y1]: readonly [number, number, number, number], extra: Partial<Region> = {}): Salas => {
  const { region, walls } = buildRoomFromDraft(id, [`${id}-n`, `${id}-l`, `${id}-s`, `${id}-o`], { x: x0 * G, y: y0 * G }, { x: x1 * G, y: y1 * G }, undefined, undefined, id)
  const m = addRoom({ ...createEmptyMap('m', 'Campo', 30, 20, G), ...salas }, { ...region, ...extra }, walls)
  return { regions: m.regions, walls: m.walls }
}
const solta = (id: string, x0: number, y0: number, x1: number, y1: number, extra: Partial<Wall> = {}): Wall => ({ ...buildWallFromDraft(id, { x: x0 * G, y: y0 * G }, { x: x1 * G, y: y1 * G }), ...extra })
/** O cômodo do jeito que o dono faz: quatro paredes soltas, sem Sala. */
const deParedes = (id: string, [x0, y0, x1, y1]: readonly [number, number, number, number]): Wall[] => [
  solta(`${id}-n`, x0, y0, x1, y0),
  solta(`${id}-l`, x1, y0, x1, y1),
  solta(`${id}-s`, x0, y1, x1, y1),
  solta(`${id}-o`, x0, y0, x0, y1),
]
const porta = (extra: Partial<DoorState>): DoorState => ({ open: false, locked: false, kind: 'normal', ...extra })
/** A porta no meio de cada parede da Sala, ou do cômodo de `deParedes`. */
const comPortas = (salas: Salas, id: string, estado: Partial<DoorState>): Salas => {
  const doLado = salas.walls.filter((w) => (w.regionId ?? w.id.split('-')[0]) === id)
  const m = doLado.reduce((mapa, w) => addDoorOnWall(mapa, w.id, { x: (w.x1 + w.x2) / 2, y: (w.y1 + w.y2) / 2 }, G, 'normal'), { ...createEmptyMap('m', 'Campo', 30, 20, G), ...salas })
  return { regions: m.regions, walls: m.walls.map((w) => (w.door === null ? w : { ...w, id: `segredo-${w.id}`, door: { ...w.door, ...estado } })) }
}
const NO_IMA = [10, 5, 20, 15] as const
const FOLGADA = [11, 6, 19, 14] as const
/** De ponta a ponta de cada parede da tela dela, em casas. */
const linhas = (walls: readonly Wall[]): string[] => walls.map((w) => [w.x1, w.y1, w.x2, w.y2].map((n) => n / G).join()).sort()
/** O mesmo de uma parede só, da esquerda para a direita e de cima para baixo, corra ela para que lado correr. */
const naReta = (w: Wall): string => [Math.min(w.x1, w.x2), Math.min(w.y1, w.y2), Math.max(w.x1, w.x2), Math.max(w.y1, w.y2)].map((n) => n / G).join()

describe('a parede na zona oculta', () => {
  beforeEach(() => useMapStore.getState().loadMap(createEmptyMap('vazio', 'Vazio', 10, 10, G)))

  it('a sala que mora na zona não segura ninguém nem muda uma mensagem: a pé pelos quatro lados, de carro, descendo lá dentro, em batalha e quem vai junto', () => {
    const divisorias = [solta('segredo-d1', 10, 10, 20, 10), solta('segredo-d2', 15, 5, 15, 15)]
    const comum = comSala(NADA, 'segredo-sala', FOLGADA)
    const janelas = comum.walls.map((w): Wall => ({ ...w, blocksLight: false, janela: true, grade: true }))
    const casos: Record<string, Partial<MapData>> = {
      'a zona folgada em volta da Sala': comum,
      'a zona em cima das paredes da Sala': comSala(NADA, 'segredo-sala', NO_IMA),
      'a Sala secreta': comSala(NADA, 'segredo-sala', FOLGADA, { secret: true }),
      'a Sala secreta com a zona em cima das paredes': comSala(NADA, 'segredo-sala', NO_IMA, { secret: true }),
      'a divisória solta de beira a beira': { walls: divisorias },
      'o cômodo só de paredes soltas, com a zona em cima delas': { walls: deParedes('segredo-comodo', NO_IMA) },
      'o mesmo cômodo, com divisórias e a porta trancada na beira': {
        walls: [
          ...deParedes('segredo-comodo', NO_IMA).slice(0, 3),
          solta('segredo-o1', 10, 5, 10, 9),
          solta('segredo-porta', 10, 9, 10, 10, { door: porta({ locked: true }) }),
          solta('segredo-o2', 10, 10, 10, 15),
          ...divisorias,
        ],
      },
      'a porta trancada': comPortas(comum, 'segredo-sala', { locked: true }),
      'a porta aberta em cima da beira': comPortas(comSala(NADA, 'segredo-sala', NO_IMA), 'segredo-sala', { open: true }),
      'a janela com grade': { ...comum, walls: janelas },
    }
    const levada = { id: 'ferido', characterId: null, name: 'ferido', x: 3.5 * G, y: 9.5 * G, size: 1, image: null }
    const campo: MapData = { ...createEmptyMap('m', 'Campo', 30, 20, G), offFloor: 'free', tokens: [levada] }
    const emBatalha = (m: MapData) =>
      validateTokenMove(m, { playerId: 'p', tokenId: 'ferido', x: 14.5 * G, y: 9.5 * G }, { p: ['ferido'] }, { batalha: { paredesDoJogador: [], comCaminho: true } })
    for (const [caso, extra] of Object.entries(casos)) {
      comparar({ concealZones: zona(), ...extra }, {}, (mesa) => {
        const passos = [[3.5, 9.5], [14.4, 9.5], [14.4, 12.5], [24.5, 12.5], [24.5, 17.5], [14.5, 17.5], [14.5, 9.4], [14.5, 2.5], [3.5, 14.5]] as const
        for (const [x, y] of passos) expect(mesa.anda(x, y), `${caso}: a pé até ${x}, ${y}`).toMatchObject({ type: 'token.move.accepted' })
        mesa.sobe()
        mesa.dirige(4, 9.5)
        const dentro = mesa.dirige(14, 9.5)
        expect(dentro, `${caso}: de carro`).toMatchObject({ type: 'token.move.accepted' })
        expect(dentro, `${caso}: de carro`).not.toHaveProperty('parou')
        mesa.desce()
        expect(mesa.anda(14.5, 2.5), `${caso}: a pé, saindo do carro`).toMatchObject({ type: 'token.move.accepted' })
        // O item solto na casa do outro lado da parede que ela não vê.
        mesa.anda(14.5, 5.5)
        for (const row of [4, 6]) expect(mesa.larga(14, row), `${caso}: soltar o item na linha ${row}`).toMatchObject({ ok: true })
      })
      const comSegredo: MapData = { ...campo, ...extra, concealZones: zona() }
      expect(followStep(comSegredo, levada, 11 * G, 0).x, `${caso}: quem vai junto`).toBe(14.5 * G)
      expect(emBatalha(comSegredo), `${caso}: em batalha`).toEqual(emBatalha(campo))
    }
  })

  it('a parede que está na tela dela segura do jeito que está lá: a que só passa, o pedaço de fora, a da sala vizinha e a da sala secreta sem zona', () => {
    const barra = { type: 'token.move.rejected', reason: 'wall' }
    const passa = { type: 'token.move.accepted' }
    // Só passa pela zona: na tela é uma parede lisa, e a porta que ela não vê não abre passagem.
    for (const estado of [porta({ open: true }), porta({ locked: true })]) {
      const mesa = abrirMesa({ concealZones: zona(), walls: [solta('p1', 5, 10, 14, 10), solta('segredo-porta', 14, 10, 15, 10, { door: estado }), solta('p2', 15, 10, 25, 10)] })
      expect(linhas(mesa.tela().walls)).toEqual(['5,10,25,10'])
      expect(JSON.stringify(mesa.recados)).not.toContain('segredo')
      mesa.anda(14.5, 14)
      expect(mesa.anda(14.5, 7), 'pelo vão da porta escondida').toMatchObject(barra)
    }
    // Termina na zona: o pedaço de fora segura, o de dentro não.
    const metade = abrirMesa({ concealZones: zona(), walls: [solta('meia', 5, 10, 15, 10)] })
    const [pedaco] = metade.tela().walls
    expect(pedaco.x1).toBe(5 * G)
    expect(pedaco.x2).toBeGreaterThan(9.9 * G)
    expect(pedaco.x2).toBeLessThanOrEqual(10 * G)
    metade.anda(7.5, 14)
    expect(metade.anda(7.5, 7), 'o pedaço de fora').toMatchObject(barra)
    metade.anda(13.5, 14)
    expect(metade.anda(13.5, 7), 'o pedaço de dentro').toMatchObject(passa)

    // A zona gruda no ímã da parede: a vizinha de cada lado continua inteira, e a escondida some.
    for (const [lugar, dentro] of [[[4, 5, 10, 15], [8.5, 9.5]], [[20, 5, 26, 15], [21.5, 9.5]], [[10, 1, 20, 5], [14.5, 3.5]], [[10, 15, 20, 19], [14.5, 16.5]]] as const) {
      const biblioteca = comSala(NADA, 'biblioteca', lugar)
      const mesa = abrirMesa({ concealZones: zona(), ...comSala(biblioteca, 'segredo-sala', NO_IMA) })
      mesa.poe(dentro[0], dentro[1])
      expect(linhas(mesa.tela().walls), `a sala vizinha em ${lugar.join()}`).toEqual(linhas(biblioteca.walls))
      expect(JSON.stringify(mesa.recados)).not.toContain('segredo')
      expect(mesa.anda(14.5, 9.5), `de dentro da sala vizinha em ${lugar.join()}`).toMatchObject(barra)
    }
    // A parede que ela divide com o escondido é a única do lugar que ela vê: fica, sem o nome da Sala que saiu, e o resto some.
    const escondidos: Record<string, Salas> = { 'a Sala': comSala(NADA, 'segredo-sala', NO_IMA), 'o cômodo de paredes soltas': { regions: [], walls: deParedes('segredo-comodo', NO_IMA) } }
    const corredor = [solta('c1', 20, 1, 20, 5), solta('c2', 20, 15, 20, 19), solta('c3', 22, 1, 22, 19)]
    const aoLado = deParedes('quarto', [4, 5, 10, 15]).filter((w) => w.id !== 'quarto-l')
    for (const [caso, escondido] of Object.entries(escondidos)) {
      for (const [lugar, dele, parede, onde] of [['o corredor', corredor, '20,5,20,15', [21, 9.5]], ['o quarto ao lado', aoLado, '10,5,10,15', [8.5, 9.5]]] as const) {
        const mesa = abrirMesa({ concealZones: zona(), regions: escondido.regions, walls: [...escondido.walls, ...dele] })
        mesa.poe(onde[0], onde[1])
        const { walls } = mesa.tela()
        expect(walls.map(naReta).sort(), `${lugar}, com ${caso}`).toEqual([...linhas(dele), parede].sort())
        expect(walls.every((w) => w.regionId === undefined), `${lugar}, com ${caso}`).toBe(true)
        expect(mesa.anda(14.5, 9.5), `${lugar}, com ${caso}: para dentro da zona`).toMatchObject(barra)
      }
    }
    // O fundo do quarto comprido, atrás de uma divisória: ela vê o quarto fechado na divisória, sem o resto das paredes compridas.
    const comprido = [solta('n', 4, 5, 20, 5), solta('s', 4, 15, 20, 15), solta('o', 4, 5, 4, 15), solta('l', 20, 5, 20, 15), solta('d', 10, 5, 10, 15)]
    const mesaDoComprido = abrirMesa({ concealZones: zona(), walls: comprido })
    mesaDoComprido.poe(8.5, 9.5)
    expect(linhas(mesaDoComprido.tela().walls)).toEqual(['10,5,10,15', '4,15,10,15', '4,5,10,5', '4,5,4,15'])
    // O armário no canto do quarto: as paredes dele somem, e as do quarto ficam inteiras.
    const quarto = deParedes('quarto', [4, 2, 20, 15])
    const mesaDoArmario = abrirMesa({ concealZones: zona(), walls: [...quarto, solta('segredo-a1', 10, 5, 10, 15), solta('segredo-a2', 10, 5, 20, 5)] })
    mesaDoArmario.poe(8.5, 9.5)
    expect(linhas(mesaDoArmario.tela().walls)).toEqual(linhas(quarto))
    expect(mesaDoArmario.anda(14.5, 9.5), 'pelo armário').toMatchObject(passa)
    // O Salão com a zona na metade de cima está na tela inteiro, com a parede do norte.
    const salao = comSala(NADA, 'salao', [10, 2, 20, 14])
    const mesaDoSalao = abrirMesa({ concealZones: zona().map((z) => ({ ...z, points: caixa(10, 2, 20, 8) })), ...salao })
    mesaDoSalao.poe(14.5, 12.5)
    expect(linhas(mesaDoSalao.tela().walls)).toEqual(linhas(salao.walls))
    mesaDoSalao.poe(14.5, 1)
    expect(mesaDoSalao.anda(14.5, 4), 'a parede do norte do Salão').toMatchObject(barra)

    const secreta = abrirMesa(comSala(NADA, 'segredo-sala', NO_IMA, { secret: true }))
    secreta.anda(3.5, 9.5)
    expect(secreta.anda(14.5, 9.5), 'a sala secreta fechada, sem zona').toMatchObject(barra)
  })

  it('esbarrar na sala secreta fechada põe na tela dela só aquele lado, inteiro e liso; até lá, a tela é a do campo vazio', () => {
    const barra = { type: 'token.move.rejected', reason: 'wall' }
    const sala = comSala(NADA, 'cripta', NO_IMA, { secret: true, tag: 'segredo-sala' })
    const comPorta = comPortas(sala, 'cripta', {})
    // O cômodo só de paredes, com a Área secreta folgada em volta: nenhuma tem o vínculo dela.
    const soltas: Salas = { regions: [{ ...SALA_SECRETA, points: caixa(9.8, 4.8, 20.2, 15.2) }], walls: deParedes('cripta', NO_IMA) }
    const lados = { oeste: [3.5, 10, '10,5,10,15'], norte: [15, 2.5, '10,5,20,5'], leste: [24.5, 10, '20,5,20,15'], sul: [15, 17.5, '10,15,20,15'] } as const
    for (const [caso, salas] of Object.entries({ 'sem porta': sala, 'com a porta no meio do lado': comPorta, 'só de paredes': soltas, 'só de paredes, com a porta': comPortas(soltas, 'cripta', {}) })) {
      for (const [lado, [x, y, inteira]] of Object.entries(lados)) {
        const qual = `${lado}, ${caso}`
        const vazia = abrirMesa({})
        vazia.poe(x, y)
        const mesa = abrirMesa(salas)
        mesa.poe(x, y)
        expect(mesa.recados, `antes: ${qual}`).toEqual(vazia.recados)

        expect(mesa.anda(15, 10), qual).toMatchObject(barra)
        const { walls, ...resto } = mesa.tela()
        const mapaDaMesa = useMapStore.getState().map
        expect(walls.map(naReta), qual).toEqual([inteira])
        expect([walls[0].door, walls[0].regionId], qual).toEqual([null, undefined])
        // O resto da tela é o de uma parede qualquer naquele lugar: ela tapa a vista, e nada diz que é de uma sala.
        const [x0, y0, x1, y1] = inteira.split(',').map(Number)
        const comum = abrirMesa({ walls: [solta('comum', x0, y0, x1, y1)] })
        comum.poe(x, y)
        const { walls: _dela, ...deParedeComum } = comum.tela()
        expect(resto, `o resto da tela: ${qual}`).toEqual(deParedeComum)
        useMapStore.getState().loadMap(mapaDaMesa)
        expect(mesa.anda(15, 10), `de novo: ${qual}`).toMatchObject(barra)
        expect(mesa.avisos, `um aviso só: ${qual}`).toEqual(['ana: escondida', 'tela'])
        for (const pista of ['segredo', '"cripta"']) expect(JSON.stringify(mesa.recados), qual).not.toContain(pista)
      }
    }
    for (const [caso, salas] of Object.entries({ sala, soltas })) {
      const deCarro = abrirMesa(salas)
      deCarro.sobe()
      deCarro.dirige(4, 10)
      // O para-choque encosta antes de o meio do carro chegar nela.
      deCarro.dirige(9.5, 10)
      expect(deCarro.tela().walls.map(naReta), `de carro: ${caso}`).toEqual([lados.oeste[2]])
      expect(deCarro.avisos, `de carro: ${caso}`).toContain('ana: escondida')

      const lutando = abrirMesa(salas, true)
      lutando.poe(3.5, 10.5)
      expect(lutando.anda(15.5, 10.5), `em batalha: ${caso}`).toMatchObject({ type: 'token.move.accepted', x: 9.5 * G, blocos: 6 })
      expect(lutando.tela().walls.map(naReta), `em batalha: ${caso}`).toEqual([lados.oeste[2]])
      expect(lutando.avisos, `em batalha: ${caso}`).toEqual(['ana: escondida'])
    }

    // Ela só esbarra na que a segurou: com o rio antes da sala, a resposta é a do rio, e ninguém fica sabendo dela.
    const rio: Agua = { id: 'rio', tipo: 'lago', reto: true, barra: true, cor: '#2f7f8f', pontos: caixa(6, 0, 8, 20) }
    for (const salas of [sala, soltas]) {
      comparar({ ...salas, aguas: [rio] }, { aguas: [rio] }, (doRio) => {
        doRio.poe(3.5, 10)
        expect(doRio.anda(15, 10)).toMatchObject({ type: 'token.move.rejected', reason: 'agua' })
        doRio.anda(3.5, 14.5)
        doRio.sobe()
        doRio.dirige(4, 10)
        expect(doRio.dirige(15, 10), 'de carro').toHaveProperty('parou', 'agua')
        expect(doRio.avisos).toEqual([])
      })
    }

    // O mestre arrasta a sala: ela esbarrou no lugar de antes, e o de agora ela não conhece.
    for (const salas of [sala, soltas]) {
      const arrastada = abrirMesa(salas)
      arrastada.poe(3.5, 10)
      arrastada.anda(15, 10)
      expect(arrastada.tela().walls.map(naReta)).toEqual([lados.oeste[2]])
      arrastada.muda((m) => ({
        ...m,
        regions: m.regions.map((r) => ({ ...r, points: r.points.map((p) => ({ ...p, x: p.x + 3 * G })) })),
        walls: m.walls.map((w) => ({ ...w, x1: w.x1 + 3 * G, x2: w.x2 + 3 * G })),
      }))
      expect(arrastada.tela().walls).toEqual([])
      arrastada.anda(18, 10)
      expect(arrastada.tela().walls.map(naReta), 'no lugar novo').toEqual(['13,5,13,15'])
    }

    // Revelada, aquele lado volta a ser o de verdade, com a porta.
    const mesa = abrirMesa(comPorta)
    mesa.poe(3.5, 10)
    mesa.anda(15, 10)
    mesa.muda((m) => ({ ...m, regions: m.regions.map((r) => ({ ...r, secret: false })) }))
    expect(linhas(mesa.tela().walls)).toEqual(linhas(comPorta.walls.filter((w) => w.x1 === 10 * G && w.x2 === 10 * G)))
    expect(mesa.tela().walls.some((w) => w.door !== null)).toBe(true)
  })

  it('revelar com ela dentro: ela não anda, as paredes voltam à tela e seguram; em cima da linha ela sai para os dois lados; a zona de volta, ou aberta só a ela, segue a tela', () => {
    const passa = { type: 'token.move.accepted' }
    const barra = { type: 'token.move.rejected', reason: 'wall' }
    const sala = comSala(NADA, 'sala', FOLGADA)
    const mesa = abrirMesa({ concealZones: zona(), ...sala })
    const revelar = (revealed: boolean): void => mesa.muda((m) => ({ ...m, concealZones: m.concealZones.map((z) => ({ ...z, revealed })) }))
    mesa.anda(3.5, 9.5)
    expect(mesa.anda(14.5, 9.5)).toMatchObject(passa)
    expect(mesa.tela().walls).toEqual([])

    revelar(true)
    expect(mesa.ana()).toEqual({ x: 14.5, y: 9.5 })
    expect(linhas(mesa.tela().walls)).toEqual(linhas(sala.walls))
    expect(mesa.anda(3.5, 9.5), 'presa na sala revelada').toMatchObject(barra)
    for (const x of [8.5, 13.5]) {
      mesa.poe(FOLGADA[0], 9.5)
      expect(mesa.anda(x, 9.5), `de cima da linha até ${x}`).toMatchObject(passa)
    }
    mesa.poe(FOLGADA[0] + 0.004, 9.5)
    expect(mesa.anda(8.5, 9.5), 'encostada na parede, do lado de dentro').toMatchObject(barra)

    revelar(false)
    expect(mesa.tela().walls).toEqual([])
    expect(mesa.anda(3.5, 9.5), 'a zona de volta').toMatchObject(passa)
    mesa.revelaSoAEla(true)
    expect(linhas(mesa.tela().walls), 'aberta só a ela').toEqual(linhas(sala.walls))
    expect(mesa.anda(14.5, 9.5), 'aberta só a ela').toMatchObject(barra)
    mesa.revelaSoAEla(false)
    expect(mesa.anda(14.5, 9.5), 'fechada de novo').toMatchObject(passa)

    // O cômodo só de paredes, com a zona em cima delas: ligada depois de ela ver, a lembrança delas também sai da tela.
    const comodo = deParedes('comodo', NO_IMA)
    const doComodo = abrirMesa({ concealZones: zona().map((z) => ({ ...z, revealed: true })), walls: comodo })
    doComodo.poe(14.5, 9.5)
    expect(linhas(doComodo.tela().walls)).toEqual(linhas(comodo))
    doComodo.muda((m) => ({ ...m, concealZones: zona() }))
    expect(doComodo.tela().walls, 'a zona ligada depois').toEqual([])
    doComodo.muda((m) => ({ ...m, concealZones: [] }))
    expect(linhas(doComodo.tela().walls), 'sem a zona de novo').toEqual(linhas(comodo))
  })
})

describe('o que segura o passo é o que está na tela dela (28/12/2026)', () => {
  beforeEach(() => useMapStore.getState().loadMap(createEmptyMap('vazio', 'Vazio', 10, 10, G)))

  it('a sala secreta que ela abriu segura com o que há nela; a parede da camada escondida, não; e a saída do cômodo sem porta não muda por uma sala que ela não vê', () => {
    const passa = { type: 'token.move.accepted' }
    const LUGAR = caixa(12, 8, 17, 11)
    const naSala: Record<string, readonly [reason: string, Partial<MapData>]> = {
      'o abismo': ['abismo', { abismos: [{ id: 'segredo-abismo', pontos: LUGAR }] }],
      'a água que barra': ['agua', { aguas: [{ id: 'segredo-agua', tipo: 'lago', reto: true, barra: true, cor: '#2f7f8f', pontos: LUGAR }] }],
      'o objeto': ['objeto', { props: [{ id: 'segredo-caixa', src: '', x: 12 * G, y: 8 * G, width: 5 * G, height: 3 * G, linkedMapPath: null, mobilia: 'caixa', barraPassagem: true }] }],
      'o carimbo': ['objeto', { carimbos: [{ id: 'segredo-pinheiro', tipo: 'pinheiro', x: 14.5 * G, y: 9.5 * G, tamanho: 6 * G, giro: 0, barra: true }] }],
    }
    const carro = { id: 'carro', src: '', x: 3 * G, y: 16 * G, width: 3 * G, height: 1.5 * G, linkedMapPath: null, mobilia: 'carroModerno' } as const
    for (const [caso, [reason, extra]] of Object.entries(naSala)) {
      const comTudo: Partial<MapData> = { regions: [SALA_SECRETA], ...extra, props: [carro, ...(extra.props ?? [])] }
      comparar(comTudo, {}, (mesa) => {
        mesa.anda(3.5, 9.5)
        expect.soft(mesa.anda(24.5, 9.5), `${caso}, com a sala fechada: a pé`).toMatchObject(passa)
        mesa.anda(3.5, 9.5)
        mesa.anda(3.5, 14.5)
        mesa.sobe()
        mesa.dirige(4, 9.5)
        expect.soft(mesa.dirige(24.5, 9.5), `${caso}, com a sala fechada: de carro`).not.toHaveProperty('parou')
      })

      const mesa = abrirMesa(comTudo)
      mesa.anda(3.5, 6)
      expect.soft(mesa.anda(14.5, 6), `${caso}: entrar na sala`).toMatchObject(passa)
      expect.soft(mesa.anda(14.5, 13.5), `${caso}: dentro dela`).toMatchObject({ type: 'token.move.rejected', reason })
      mesa.poe(3.5, 9.5)
      expect.soft(mesa.anda(24.5, 9.5), `${caso}: por fora, depois de sair`).toMatchObject({ type: 'token.move.rejected', reason })
      mesa.poe(3.5, 14.5)
      mesa.sobe()
      mesa.dirige(4, 9.5)
      expect.soft(mesa.dirige(18.5, 9.5), `${caso}: de carro, depois de sair`).toHaveProperty('parou', reason)
    }

    // O carro parado rente à sala secreta fechada, com a casa mais perto lá dentro: ela desce no chão livre do outro lado, e não em cima dele.
    const rente = abrirMesa({ regions: [SALA_SECRETA] })
    rente.sobe()
    rente.dirige(9.1, 15.5)
    rente.dirige(9.1, 10)
    rente.desce()
    const desceu = rente.ana()
    expect.soft(Math.abs(desceu.x - 9.1) >= 0.75 || Math.abs(desceu.y - 10) >= 1.5, `fora do carro: ${JSON.stringify(desceu)}`).toBe(true)
    expect.soft(desceu.x, 'fora da sala').toBeLessThan(10)

    // A camada Paredes fechada aos jogadores: o cômodo não está na tela dela, e nem a porta trancada dele com a camada Portas fechada.
    const camadas = { versaoDasCamadas: 2, ocultasDoJogador: ['paredes', 'portas'] } satisfies Partial<MapData>
    const trancado = comPortas({ regions: [], walls: deParedes('segredo', NO_IMA) }, 'segredo', { locked: true })
    comparar({ ...camadas, ...trancado }, camadas, (mesa) => {
      passeio(mesa)
      expect.soft(mesa.desce(), 'descer do carro lá dentro, sem recusa').toBeUndefined()
      mesa.anda(14.5, 5.5)
      expect.soft(mesa.larga(14, 4), 'soltar o item do outro lado da parede').toMatchObject({ ok: true })
      expect.soft(mesa.avisos).toEqual([])
    })
    // No mapa de antes das camadas novas a vista dela para ali, e o passo também.
    const deAntes = abrirMesa({ ...trancado, versaoDasCamadas: undefined, ocultasDoJogador: ['paredes', 'portas'] })
    deAntes.anda(3.5, 9.5)
    expect.soft(deAntes.anda(14.5, 9.5), 'no mapa de antes').toMatchObject({ type: 'token.move.rejected', reason: 'wall' })

    // O quarto de quinas abertas, sem porta, no meio de um pátio fechado: ela sai pela quina para o pátio.
    const patio = [
      ...deParedes('patio', [1, 1, 11, 11]),
      solta('q-n', 3.15, 3, 6.85, 3),
      solta('q-l', 7, 3.15, 7, 6.85),
      solta('q-s', 3.15, 7, 6.85, 7),
      solta('q-o', 3, 3.15, 3, 6.85),
    ]
    const comASecreta = (lugar: readonly [number, number, number, number]): Salas => {
      const secreta = comPortas(comSala(NADA, 'segredo-sala', lugar, { secret: true }), 'segredo-sala', { locked: true })
      return { regions: secreta.regions, walls: [...patio, ...secreta.walls] }
    }
    // A sala secreta maior que o pátio, atrás de uma porta trancada nele: contada, ela faria do pátio um lugar trancado.
    comparar(comASecreta([11, 1, 29, 19]), { walls: patio }, (mesa) => {
      mesa.poe(6.5, 6.5)
      expect.soft(mesa.anda(7.5, 7.5), 'pela quina, para o pátio').toMatchObject(passa)
      expect.soft(mesa.avisos).toEqual([])
    })
    // A sala secreta que divide a quina aberta com o quarto: a fresta não leva para dentro dela, e o lado em que ela parou fica na tela como
    // o de uma parede qualquer, assim que ela o tem à vista: dali só se vê uma nesga, e do pátio, inteiro.
    const vizinha = comASecreta([7, 7, 11, 11])
    const daQuina = (v: number): number => (v === 7 * G ? 7.15 * G : v)
    const quinaAberta = vizinha.walls.map((w) => (w.regionId !== 'segredo-sala' || w.x1 + w.y1 > 18 * G || w.x2 + w.y2 > 18 * G ? w : { ...w, ...(w.y1 === w.y2 ? { x1: daQuina(w.x1), x2: daQuina(w.x2) } : { y1: daQuina(w.y1), y2: daQuina(w.y2) }) }))
    const naQuina = abrirMesa({ ...vizinha, walls: quinaAberta })
    naQuina.poe(6.5, 6.5)
    const olhaDoPatio = (): number => {
      const daSala = [[9, 5], [5, 9]].flatMap(([x, y]) => {
        naQuina.poe(x, y)
        return naQuina.tela().walls.filter((w) => {
          const daPonta = Math.min(Math.hypot(w.x1 - 7 * G, w.y1 - 7 * G), Math.hypot(w.x2 - 7 * G, w.y2 - 7 * G))
          return daPonta < 0.2 * G && Math.hypot(w.x2 - w.x1, w.y2 - w.y1) > 3.8 * G
        })
      })
      naQuina.poe(6.5, 6.5)
      return new Set(daSala.map((w) => w.id)).size
    }
    expect.soft(olhaDoPatio(), 'antes de esbarrar, nada da sala').toBe(0)
    expect.soft(naQuina.anda(7.5, 7.5), 'pela quina, para a sala secreta').toMatchObject({ type: 'token.move.rejected', reason: 'wall' })
    expect.soft(olhaDoPatio(), 'a parede em que ela parou está na tela').toBe(1)
    expect.soft(naQuina.avisos).toContain('ana: escondida')
    expect.soft(JSON.stringify(naQuina.recados)).not.toContain('segredo')
  })
})
