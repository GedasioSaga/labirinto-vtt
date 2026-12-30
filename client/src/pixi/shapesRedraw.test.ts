import { describe, expect, it } from 'vitest'
import type { Drawing, Light, MapData, Token } from '../types/map'
import { createEmptyMap, moveRegion } from '../lib/mapFactory'
import { setRoomHazard } from '../lib/hazards'
import { buildRoomFromDraft } from '../lib/drawingFactory'
import { EMPTY_SELECTION, selectionOfItem } from '../lib/selectionModel'
import { CHAO, LADO_DO_BLOCO, ROCHA, gravarBloco } from '../regras/caverna/malha'
import { aparenciaNova } from '../regras/caverna/noMapa'
import {
  SHAPES_LAYERS,
  contornoDoGrupoAparece,
  createChangeGate,
  createShapesRedrawer,
  paintedTextLayer,
  type ShapesLayer,
  type ShapesSnapshot,
} from './shapesRedraw'

function buildMap(): MapData {
  const room1 = buildRoomFromDraft('r1', ['r1-top', 'r1-right', 'r1-bottom', 'r1-left'], { x: 0, y: 0 }, { x: 100, y: 100 }, undefined, undefined, 'Cozinha')
  const room2 = buildRoomFromDraft('r2', ['r2-top', 'r2-right', 'r2-bottom', 'r2-left'], { x: 200, y: 0 }, { x: 300, y: 100 }, undefined, undefined, 'Sala')
  const light: Light = { id: 'l1', x: 50, y: 50, radius: 80, color: '#ffcc66', intensity: 1 }
  const line: Drawing = { id: 'd1', kind: 'line', x1: 0, y1: 200, x2: 100, y2: 200, color: '#ffffff', width: 2 }
  return {
    ...createEmptyMap('m1', 'Mapa', 20, 20, 50),
    regions: [room1.region, room2.region],
    walls: [...room1.walls, ...room2.walls],
    lights: [light],
    drawings: [line],
  }
}

function snapshot(map: MapData, overrides: Partial<ShapesSnapshot> = {}): ShapesSnapshot {
  return {
    map,
    selection: EMPTY_SELECTION,
    activeTool: 'select',
    selectedConcealZoneId: null,
    selectedPinId: null,
    travel: [null, null, null],
    cameraScale: 1,
    rendererResolution: 1,
    rotatingRoom: false,
    ...overrides,
  }
}

/** Um espião por camada, na ordem em que o redesenho as chama. */
function setup() {
  const calls: ShapesLayer[] = []
  const spy = (layer: ShapesLayer) => () => {
    calls.push(layer)
  }
  const paint: Record<ShapesLayer, () => void> = {
    floor: spy('floor'),
    gridMask: spy('gridMask'),
    floorSelection: spy('floorSelection'),
    mapLines: spy('mapLines'),
    mapFrame: spy('mapFrame'),
    regions: spy('regions'),
    perigos: spy('perigos'),
    drawings: spy('drawings'),
    texturas: spy('texturas'),
    carimbos: spy('carimbos'),
    relevo: spy('relevo'),
    hazards: spy('hazards'),
    areaTriggers: spy('areaTriggers'),
    faccoes: spy('faccoes'),
    conveyors: spy('conveyors'),
    terrenoDificil: spy('terrenoDificil'),
    roomNames: spy('roomNames'),
    nomesDosLugares: spy('nomesDosLugares'),
    walls: spy('walls'),
    stairs: spy('stairs'),
    nuvens: spy('nuvens'),
    lights: spy('lights'),
    watchCones: spy('watchCones'),
    patrolRoutes: spy('patrolRoutes'),
    concealZones: spy('concealZones'),
    pins: spy('pins'),
    textLabels: spy('textLabels'),
    handles: spy('handles'),
    areaOutline: spy('areaOutline'),
  }
  const redraw = createShapesRedrawer(paint)
  const take = () => calls.splice(0, calls.length)
  return { redraw, take }
}

const selectRegion = (id: string) => selectionOfItem({ kind: 'region', id })

describe('createChangeGate', () => {
  it('abre na primeira chamada, fecha com as mesmas referências e reabre quando uma muda', () => {
    const gate = createChangeGate()
    const a = [1]
    expect(gate([a, 'x'])).toBe(true)
    expect(gate([a, 'x'])).toBe(false)
    expect(gate([[1], 'x'])).toBe(true)
    expect(gate([[1], 'x', 3])).toBe(true)
  })
})

describe('createShapesRedrawer', () => {
  it('a primeira chamada pinta todas as camadas de auto/acervo, na ordem de pintura', () => {
    const { redraw, take } = setup()
    const painted = redraw(snapshot(buildMap()))
    expect(painted).toEqual([...SHAPES_LAYERS])
    expect(take()).toEqual([...SHAPES_LAYERS])
    // As camadas que existem hoje no PixiCanvas precisam estar na lista.
    for (const layer of ['roomNames', 'concealZones', 'pins', 'gridMask', 'mapFrame', 'textLabels'] as const) {
      expect(SHAPES_LAYERS).toContain(layer)
    }
  })

  it('chamar de novo sem mudança nenhuma não pinta nada', () => {
    const { redraw, take } = setup()
    const map = buildMap()
    redraw(snapshot(map))
    take()
    expect(redraw(snapshot(map))).toEqual([])
    expect(take()).toEqual([])
  })

  it('arrastar uma sala repinta só o que depende de salas e paredes (não chão, traços, escadas, desenhos, zonas, pinos)', () => {
    const { redraw, take } = setup()
    const map = buildMap()
    redraw(snapshot(map))
    take()
    const moved = moveRegion(map, 'r1', 10, 0)
    redraw(snapshot(moved))
    // Luz entra porque a parede da sala barra a luz: o recorte muda de verdade.
    expect(take()).toEqual(['gridMask', 'regions', 'roomNames', 'walls', 'lights'])
  })

  it('PERIGO: com fogo no mapa, avançar repinta só o perigo, e arrastar a sala leva o fogo junto', () => {
    const { redraw, take } = setup()
    const map: MapData = { ...buildMap(), perigos: [{ id: 'f', tipo: 'fogo', salas: ['r1'] }] }
    redraw(snapshot(map))
    take()
    const avancou: MapData = { ...map, perigos: [{ id: 'f', tipo: 'fogo', salas: ['r2'], cinzas: ['r1'] }] }
    redraw(snapshot(avancou))
    expect(take()).toEqual(['perigos'])
    redraw(snapshot(moveRegion(avancou, 'r1', 10, 0)))
    expect(take()).toEqual(['gridMask', 'regions', 'perigos', 'roomNames', 'walls', 'lights'])
  })

  it('arrastar a sala selecionada acrescenta só as alças', () => {
    const { redraw, take } = setup()
    const map = buildMap()
    const selection = selectRegion('r1')
    redraw(snapshot(map, { selection }))
    take()
    redraw(snapshot(moveRegion(map, 'r1', 10, 0), { selection }))
    expect(take()).toEqual(['gridMask', 'regions', 'roomNames', 'walls', 'lights', 'handles'])
  })

  it('selecionar uma sala repinta o destaque (sala, contorno nas paredes, alças) e nada mais', () => {
    const { redraw, take } = setup()
    const map = buildMap()
    redraw(snapshot(map))
    take()
    redraw(snapshot(map, { selection: selectRegion('r1') }))
    expect(take()).toEqual(['regions', 'walls', 'handles'])
    // Clicar de novo no mesmo item cria um conjunto novo: nada muda na tela.
    redraw(snapshot(map, { selection: selectRegion('r1') }))
    expect(take()).toEqual([])
  })

  it('desfazer um arrasto (volta a referência antiga do mapa) repinta só as camadas afetadas', () => {
    const { redraw, take } = setup()
    const map = buildMap()
    redraw(snapshot(map))
    redraw(snapshot(moveRegion(map, 'r1', 10, 0)))
    take()
    redraw(snapshot(map))
    expect(take()).toEqual(['gridMask', 'regions', 'roomNames', 'walls', 'lights'])
  })

  it('zoom sem seleção repinta só paredes, escadas e luzes (espessura e marcador em px de tela)', () => {
    const { redraw, take } = setup()
    const map = buildMap()
    redraw(snapshot(map))
    take()
    const painted = redraw(snapshot(map, { cameraScale: 2 }))
    expect(painted).toEqual(['walls', 'stairs', 'lights'])
    // Nenhuma camada com texto: o zoom não força sincronizar a resolução dos Text.
    expect(paintedTextLayer(painted)).toBe(false)
  })

  it('zoom com sala selecionada acrescenta o contorno da sala e as alças; nomes e chão continuam parados', () => {
    const { redraw, take } = setup()
    const map = buildMap()
    const selection = selectRegion('r1')
    redraw(snapshot(map, { selection }))
    take()
    redraw(snapshot(map, { selection, cameraScale: 0.5 }))
    // Os pinos entram desde 26/11/2026: em 50% o nome deles passa do piso de tela (`pinNameScale`).
    expect(take()).toEqual(['regions', 'walls', 'stairs', 'lights', 'pins', 'handles'])
  })

  it('zoom com desenho selecionado repinta o desenho (contorno de seleção), não os rótulos', () => {
    const { redraw, take } = setup()
    const map = buildMap()
    const selection = selectionOfItem({ kind: 'drawing', id: 'd1' })
    redraw(snapshot(map, { selection }))
    take()
    redraw(snapshot(map, { selection, cameraScale: 3 }))
    expect(take()).toEqual(['drawings', 'walls', 'stairs', 'lights', 'handles'])
  })

  it('trocar a resolução do monitor repinta o que alinha ao pixel físico', () => {
    const { redraw, take } = setup()
    const map = buildMap()
    redraw(snapshot(map))
    take()
    redraw(snapshot(map, { rendererResolution: 1.5 }))
    expect(take()).toEqual(['walls', 'stairs'])
  })

  it('zona oculta aberta no painel e pino aberto repintam só a própria camada', () => {
    const { redraw, take } = setup()
    const map = buildMap()
    redraw(snapshot(map))
    take()
    redraw(snapshot(map, { selectedConcealZoneId: 'z1' }))
    expect(take()).toEqual(['concealZones'])
    redraw(snapshot(map, { selectedConcealZoneId: 'z1', selectedPinId: 'p1' }))
    expect(take()).toEqual(['pins'])
  })

  it('a aventura mudando (par de pino de viagem em outra cena) repinta só os pinos', () => {
    const { redraw, take } = setup()
    const map = buildMap()
    redraw(snapshot(map))
    take()
    redraw(snapshot(map, { travel: [{}, null, null] }))
    expect(take()).toEqual(['pins'])
  })

  it('pedido de UMA camada divide o mesmo portão com o redesenho inteiro', () => {
    const { redraw, take } = setup()
    const map = buildMap()
    redraw(snapshot(map))
    take()
    const selection = selectRegion('r1')
    expect(redraw(snapshot(map, { selection }), ['handles'])).toEqual(['handles'])
    // As alças já estão no estado novo: o redesenho inteiro não as pinta de novo.
    redraw(snapshot(map, { selection }))
    expect(take()).toEqual(['handles', 'regions', 'walls'])
  })

  it('trocar de ferramenta apaga as alças; o giro da sala acende a alça de girar', () => {
    const { redraw, take } = setup()
    const map = buildMap()
    const selection = selectRegion('r1')
    redraw(snapshot(map, { selection }))
    take()
    redraw(snapshot(map, { selection, rotatingRoom: true }))
    expect(take()).toEqual(['handles'])
    redraw(snapshot(map, { selection, activeTool: 'wall' }))
    expect(take()).toEqual(['handles'])
  })

  it('caça 12/11 (E9): com a ferramenta Objeto, selecionar um objeto acende as alças; sala selecionada no Objeto, não', () => {
    const { redraw, take } = setup()
    const map = buildMap()
    redraw(snapshot(map, { activeTool: 'mobilia' }))
    take()
    redraw(snapshot(map, { activeTool: 'mobilia', selection: selectionOfItem({ kind: 'prop', id: 'p1' }) }))
    expect(take()).toEqual(['handles'])
    redraw(snapshot(map, { activeTool: 'mobilia', selection: selectRegion('r1') }))
    redraw(snapshot(map, { activeTool: 'mobilia', selection: selectRegion('r2') }))
    // Sala no Objeto: a primeira apaga as alças do objeto; trocar de sala não acorda a camada.
    expect(take().filter((layer) => layer === 'handles')).toEqual(['handles'])
  })

  it('MAPA DE CONTINENTE: a posse da sala mudar repinta as alças (a ficha virou pino, ou deixou de ser)', () => {
    const { redraw, take } = setup()
    const map = buildMap()
    const selection = selectionOfItem({ kind: 'token', id: 't1' })
    redraw(snapshot(map, { selection, posseDasFichas: {} }))
    take()
    redraw(snapshot(map, { selection, posseDasFichas: { p1: ['t1'] } }))
    expect(take()).toEqual(['handles'])
  })

  it('TEXTURAS: pincelada nova acorda a camada; mexer na sala só acorda quando há balde (a forma dele é a da sala)', () => {
    const { redraw, take } = setup()
    const semTextura = buildMap()
    redraw(snapshot(semTextura))
    take()
    expect(redraw(snapshot(moveRegion(semTextura, 'r1', 10, 0)))).not.toContain('texturas')
    take()
    const pincelada = { id: 'p', tipo: 'pincel' as const, textura: 'areia', forca: 1, raio: 10, pontos: [{ x: 5, y: 5 }] }
    const comPincel: MapData = { ...semTextura, texturas: [pincelada] }
    expect(redraw(snapshot(comPincel))).toContain('texturas')
    take()
    expect(redraw(snapshot(moveRegion(comPincel, 'r1', 10, 0)))).not.toContain('texturas')
    take()
    const comBalde: MapData = { ...comPincel, texturas: [pincelada, { id: 'b', tipo: 'balde', textura: 'neve', forca: 1, alvo: { tipo: 'regiao', id: 'r1' } }] }
    redraw(snapshot(comBalde))
    take()
    expect(redraw(snapshot(moveRegion(comBalde, 'r1', 10, 0)))).toContain('texturas')
  })

  it('CHÃO: a sala que abre o terreno acorda a camada ao nascer e ao mudar de forma; as outras salas, não', () => {
    const { redraw } = setup()
    const antes = buildMap()
    redraw(snapshot(antes))
    const comCasa: MapData = { ...antes, texturas: [{ id: 's', tipo: 'sala', regiao: 'r1', sobreOChao: true }] }
    expect(redraw(snapshot(comCasa))).toContain('floor')
    const outra = moveRegion(comCasa, 'r2', 10, 0)
    expect(redraw(snapshot(outra))).not.toContain('floor')
    expect(redraw(snapshot(moveRegion(outra, 'r1', 10, 0)))).toContain('floor')
  })

  it('RELEVO: em cena Continente, mexer na terra ou na chave acorda a camada; em cena Normal, mexer na sala não', () => {
    const { redraw, take } = setup()
    const continente: MapData = { ...buildMap(), continente: true }
    redraw(snapshot(continente))
    take()
    const andou = moveRegion(continente, 'r1', 10, 0)
    expect(redraw(snapshot(andou))).toContain('relevo')
    take()
    // Desligar a chave também é mudança da camada (libera a textura).
    expect(redraw(snapshot({ ...andou, relevo: false }))).toEqual(['relevo'])

    const normal = setup()
    const masmorra = buildMap()
    normal.redraw(snapshot(masmorra))
    normal.take()
    expect(normal.redraw(snapshot(moveRegion(masmorra, 'r1', 10, 0)))).not.toContain('relevo')
  })

  it('RELEVO (fatia 1b): em cena Continente, desenho novo acorda a camada (o renderer decide se pinta o chão); em cena Normal, não', () => {
    const bioma: Drawing = { id: 'bioma', kind: 'polygon', points: [{ x: 0, y: 0 }, { x: 100, y: 0 }, { x: 100, y: 100 }], color: '#0aa148', width: 0, filled: true, fillAlpha: 1 }
    const { redraw, take } = setup()
    const continente: MapData = { ...buildMap(), continente: true }
    redraw(snapshot(continente))
    take()
    expect(redraw(snapshot({ ...continente, drawings: [...continente.drawings, bioma] }))).toContain('relevo')

    const normal = setup()
    const masmorra = buildMap()
    normal.redraw(snapshot(masmorra))
    normal.take()
    expect(normal.redraw(snapshot({ ...masmorra, drawings: [...masmorra.drawings, bioma] }))).not.toContain('relevo')
  })

  it('NOMES DOS LUGARES: em cena Continente, desenho novo (cor do chão) e sala acordam as pílulas; a chave repinta também as plaquinhas', () => {
    const bioma: Drawing = { id: 'bioma', kind: 'polygon', points: [{ x: 0, y: 0 }, { x: 100, y: 0 }, { x: 100, y: 100 }], color: '#0aa148', width: 0, filled: true, fillAlpha: 1 }
    const { redraw, take } = setup()
    const continente: MapData = { ...buildMap(), continente: true }
    redraw(snapshot(continente))
    take()
    expect(redraw(snapshot({ ...continente, drawings: [...continente.drawings, bioma] }))).toContain('nomesDosLugares')
    take()
    expect(redraw(snapshot(moveRegion(continente, 'r1', 10, 0)))).toContain('nomesDosLugares')
    take()
    // Desligar a chave: as pílulas saem e o nome volta para a plaquinha.
    const desligada = redraw(snapshot({ ...moveRegion(continente, 'r1', 10, 0), nomesDosLugares: false }))
    expect(desligada).toContain('nomesDosLugares')
    expect(desligada).toContain('roomNames')

    const normal = setup()
    const masmorra = buildMap()
    normal.redraw(snapshot(masmorra))
    normal.take()
    expect(normal.redraw(snapshot({ ...masmorra, drawings: [...masmorra.drawings, bioma] }))).not.toContain('nomesDosLugares')
    expect(normal.redraw(snapshot(moveRegion(masmorra, 'r1', 10, 0)))).not.toContain('nomesDosLugares')
  })

  it('NUVENS: só a chave e o tamanho do mapa acordam a camada; sala arrastada e zoom não (quem anda é o relógio do renderer)', () => {
    const { redraw, take } = setup()
    const continente: MapData = { ...buildMap(), continente: true }
    redraw(snapshot(continente))
    take()
    const arrastada = moveRegion(continente, 'r1', 10, 0)
    expect(redraw(snapshot(arrastada))).not.toContain('nuvens')
    take()
    expect(redraw(snapshot(arrastada, { cameraScale: 2 }))).not.toContain('nuvens')
    take()
    const maior = { ...arrastada, width: continente.width + 5 }
    expect(redraw(snapshot(maior, { cameraScale: 2 }))).toContain('nuvens')
    take()
    expect(redraw(snapshot({ ...maior, nuvens: false }, { cameraScale: 2 }))).toContain('nuvens')

    // Cena Normal sem a chave: nada acorda a camada.
    const normal = setup()
    const masmorra = buildMap()
    normal.redraw(snapshot(masmorra))
    normal.take()
    expect(normal.redraw(snapshot({ ...masmorra, width: masmorra.width + 5 }))).not.toContain('nuvens')
  })

  it('NOMES DOS LUGARES: o zoom não repinta as pílulas (elas seguem a câmera por `setCameraScale`)', () => {
    const { redraw, take } = setup()
    const continente: MapData = { ...buildMap(), continente: true }
    redraw(snapshot(continente))
    take()
    expect(redraw(snapshot(continente, { cameraScale: 0.1 }))).not.toContain('nomesDosLugares')
  })

  it('OPACIDADE: Salas ou Chão chegando a 0% (e saindo dele) repinta só a máscara da grade; no meio do caminho, nada', () => {
    const { redraw, take } = setup()
    const base = buildMap()
    const com = (opacidadeDasCamadas: MapData['opacidadeDasCamadas']): MapData => ({ ...base, versaoDasCamadas: 2, opacidadeDasCamadas })
    for (const camada of ['salas', 'chao'] as const) {
      redraw(snapshot(com({ [camada]: 0.7 })))
      take()
      redraw(snapshot(com({ [camada]: 0.4 })))
      expect(take(), `${camada} de 70% a 40%`).toEqual([])
      redraw(snapshot(com({ [camada]: 0 })))
      expect(take(), `${camada} de 40% a 0%`).toEqual(['gridMask'])
      redraw(snapshot(com({ [camada]: 0.01 })))
      expect(take(), `${camada} de 0% a 1%`).toEqual(['gridMask'])
    }
    // Camada que a grade não lê: nem a 0% acorda a máscara.
    redraw(snapshot(com({ paredes: 0.5 })))
    take()
    redraw(snapshot(com({ paredes: 0 })))
    expect(take()).toEqual([])
  })

  it('mapa sem nenhum campo opcional (sem frame, sem gridOffset, sem salas) pinta e depois fica parado', () => {
    const { redraw, take } = setup()
    const map = createEmptyMap('vazio', 'Vazio', 5, 5, 50)
    expect(redraw(snapshot(map))).toEqual([...SHAPES_LAYERS])
    take()
    expect(redraw(snapshot(map, { cameraScale: 2 }))).toEqual(['walls', 'stairs', 'lights'])
  })

  it('perigo e cone do guarda (grupo mundo) entram no redesenho parcial: repintam só quando o que é deles muda', () => {
    const { redraw, take } = setup()
    const guarda: Token = { id: 'g1', characterId: null, name: 'Guarda', x: 50, y: 50, size: 1, image: null, vigia: { direcao: 0, abertura: 90, alcance: 4 } }
    const map: MapData = { ...setRoomHazard(buildMap(), 'r1', 'fogo', () => 'h1'), tokens: [guarda] }
    expect(map.hazards?.length).toBe(1)
    redraw(snapshot(map))
    take()
    // Sem mudança: nenhum dos dois repinta.
    expect(redraw(snapshot(map))).toEqual([])
    // O guarda anda: só o cone (fichas não são camada vetorial).
    const andou = { ...map, tokens: [{ ...guarda, x: 60 }] }
    expect(redraw(snapshot(andou))).toEqual(['watchCones'])
    // A sala do fogo se move: o perigo segue a sala, e a parede nova corta o cone.
    expect(redraw(snapshot(moveRegion(andou, 'r1', 10, 0)))).toEqual(['gridMask', 'regions', 'hazards', 'roomNames', 'walls', 'lights', 'watchCones'])
  })

  it('CAVERNA: cavar refaz a luz e o cone do guarda, que param na rocha', () => {
    const { redraw } = setup()
    const guarda: Token = { id: 'g1', characterId: null, name: 'Guarda', x: 50, y: 50, size: 1, image: null, vigia: { direcao: 0, abertura: 90, alcance: 4 } }
    const caverna = { grade: 50, grao: 1, aparencia: aparenciaNova(), blocos: [gravarBloco('0,0', new Uint8Array(LADO_DO_BLOCO * LADO_DO_BLOCO).fill(ROCHA))] }
    const map: MapData = { ...buildMap(), tokens: [guarda], cavernas: [caverna] }
    redraw(snapshot(map))
    const aberta = new Uint8Array(LADO_DO_BLOCO * LADO_DO_BLOCO).fill(ROCHA)
    aberta[0] = CHAO
    expect(redraw(snapshot({ ...map, cavernas: [{ ...caverna, blocos: [gravarBloco('0,0', aberta)] }] }))).toEqual(['lights', 'watchCones'])
  })

  it('gatilho de área e rota de patrulha (grupo mundo, onda 3) entram no redesenho parcial: repintam só quando o que é deles muda', () => {
    const { redraw, take } = setup()
    const npc: Token = {
      id: 'n1',
      characterId: null,
      name: 'Sentinela',
      x: 50,
      y: 50,
      size: 1,
      image: null,
      patrulha: { pontos: [{ x: 50, y: 50 }, { x: 250, y: 50 }], atual: 0 },
    }
    const map: MapData = { ...buildMap(), tokens: [npc], gatilhos: [{ id: 'g1', kind: 'armadilha', regionId: 'r1', revealed: false }] }
    // Primeira pintura: as duas camadas novas pintam junto com as outras.
    expect(redraw(snapshot(map))).toEqual([...SHAPES_LAYERS])
    take()
    expect(redraw(snapshot(map))).toEqual([])
    // Mudou a rota da ficha: só a rota (fichas não são camada vetorial).
    const rotaNova = { ...map, tokens: [{ ...npc, patrulha: { pontos: npc.patrulha?.pontos ?? [], atual: 1 } }] }
    expect(redraw(snapshot(rotaNova))).toEqual(['patrolRoutes'])
    // A sala do gatilho se move: o gatilho segue a sala.
    expect(redraw(snapshot(moveRegion(rotaNova, 'r1', 10, 0)))).toEqual(['gridMask', 'regions', 'areaTriggers', 'roomNames', 'walls', 'lights'])
  })

  it('sem gatilho nem patrulha no mapa, mexer em sala e ficha não repinta as camadas deles', () => {
    const { redraw, take } = setup()
    const map = buildMap()
    redraw(snapshot(map))
    take()
    const painted = redraw(snapshot(moveRegion(map, 'r1', 10, 0)))
    expect(painted).not.toContain('areaTriggers')
    expect(painted).not.toContain('patrolRoutes')
    expect(painted).toContain('regions')
  })

  it('pino com tamanho mínimo: zoom afastado repinta os pinos a cada degrau; perto, o zoom não os toca', () => {
    const { redraw, take } = setup()
    const map = { ...buildMap(), pins: [{ id: 'p1', x: 50, y: 50, kind: 'exclamacao' as const, description: '', image: null }] }
    redraw(snapshot(map, { cameraScale: 2 }))
    take()
    // Perto o pino tem o tamanho de mundo: 2 → 1 não repinta.
    redraw(snapshot(map, { cameraScale: 1 }))
    expect(take()).toEqual(['walls', 'stairs', 'lights'])
    // Longe, o pino cresce no mundo para manter a altura de tela: cada degrau repinta.
    redraw(snapshot(map, { cameraScale: 0.1 }))
    expect(take()).toEqual(['walls', 'stairs', 'lights', 'pins'])
    redraw(snapshot(map, { cameraScale: 0.05 }))
    expect(take()).toEqual(['walls', 'stairs', 'lights', 'pins'])
  })

  it('pino reduzido (escala 0,5): abaixo de ~94% o zoom repinta para ele não descer do piso de tela; bem perto, não', () => {
    const { redraw, take } = setup()
    const pino = { id: 'p1', x: 50, y: 50, kind: 'exclamacao' as const, description: '', image: null, escala: 0.5 }
    const map = { ...buildMap(), pins: [pino] }
    redraw(snapshot(map, { cameraScale: 4 }))
    take()
    redraw(snapshot(map, { cameraScale: 3 }))
    expect(take()).toEqual(['walls', 'stairs', 'lights'])
    // 0,8 e 0,6: o fator do zoom segue 1, mas o 0,5 ficaria abaixo do piso.
    redraw(snapshot(map, { cameraScale: 0.8 }))
    expect(take()).toEqual(['walls', 'stairs', 'lights', 'pins'])
    redraw(snapshot(map, { cameraScale: 0.6 }))
    expect(take()).toEqual(['walls', 'stairs', 'lights', 'pins'])
  })

  it('filtro "Quem manda aqui": desligado nunca repinta; ligar pinta, e com ele ligado a sala movida repinta a facção', () => {
    const { redraw, take } = setup()
    const map = buildMap()
    redraw(snapshot(map))
    take()
    // Ligar o filtro pinta só a camada de facções.
    expect(redraw(snapshot(map, { filtroFaccoes: true }))).toEqual(['faccoes'])
    expect(redraw(snapshot(map, { filtroFaccoes: true }))).toEqual([])
    // Com o filtro ligado, a sala que anda leva a cor junto.
    const movido = moveRegion(map, 'r1', 10, 0)
    expect(redraw(snapshot(movido, { filtroFaccoes: true }))).toContain('faccoes')
    // Desligar apaga (uma pintura), e depois a sala anda sem repintar a facção.
    expect(redraw(snapshot(movido))).toEqual(['faccoes'])
    expect(redraw(snapshot(moveRegion(movido, 'r1', 10, 0)))).not.toContain('faccoes')
  })

  it('esteira e cabine (camada conveyors) repintam quando a esteira, a sala, o pino da cabine ou o zoom mudam', () => {
    const { redraw, take } = setup()
    const map: MapData = { ...buildMap(), conveyors: [{ id: 'e1', roomId: 'r1', direction: 'sul', stepCells: 3 }] }
    expect(redraw(snapshot(map))).toContain('conveyors')
    take()
    expect(redraw(snapshot(map))).toEqual([])
    // A esteira troca de direção: só a camada dela repinta.
    const norte: MapData = { ...map, conveyors: [{ id: 'e1', roomId: 'r1', direction: 'norte', stepCells: 3 }] }
    expect(redraw(snapshot(norte))).toEqual(['conveyors'])
    // A sala da esteira se move: as setas seguem a sala.
    expect(redraw(snapshot(moveRegion(norte, 'r1', 10, 0)))).toContain('conveyors')
    take()
    // Cabine ligada entre dois pinos, sem esteira: a linha aparece.
    const semEsteira = createEmptyMap('cab', 'Cabine', 10, 10, 50)
    redraw(snapshot(semEsteira))
    take()
    const comCabine: MapData = {
      ...semEsteira,
      pins: [
        { id: 'a1', x: 25, y: 25, kind: 'exclamacao', description: '', image: null, cabineContinua: 'a2' },
        { id: 'a2', x: 225, y: 25, kind: 'exclamacao', description: '', image: null },
      ],
    }
    expect(redraw(snapshot(comCabine))).toEqual(['conveyors', 'pins'])
  })

  it('terreno difícil: ligar pinta a marca, a sala que anda e o zoom repintam, e desligar apaga', () => {
    const { redraw, take } = setup()
    const map = buildMap()
    redraw(snapshot(map))
    take()
    const dificil: MapData = { ...map, regions: map.regions.map((r) => (r.id === 'r1' ? { ...r, custoDeAndar: 2 } : r)) }
    expect(redraw(snapshot(dificil))).toContain('terrenoDificil')
    expect(redraw(snapshot(dificil))).toEqual([])
    expect(redraw(snapshot(dificil, { cameraScale: 2 }))).toContain('terrenoDificil')
    expect(redraw(snapshot(moveRegion(dificil, 'r1', 10, 0)))).toContain('terrenoDificil')
    expect(redraw(snapshot(map))).toContain('terrenoDificil')
    // Sem área difícil, a sala anda sem acordar a camada.
    expect(redraw(snapshot(moveRegion(map, 'r1', 10, 0)))).not.toContain('terrenoDificil')
  })

  it('camada de texto pintada pede a sincronização da resolução dos Text', () => {
    expect(paintedTextLayer(['walls', 'roomNames'])).toBe(true)
    expect(paintedTextLayer(['walls', 'regions', 'lights'])).toBe(false)
  })

  it('um abismo sozinho na seleção ganha o contorno: aparece ao escolher, segue o arrasto e some ao soltar', () => {
    // Antes o portão só abria com 2+ itens: o abismo (como o carimbo) escolhido sozinho ficava sem destaque nenhum.
    const { redraw, take } = setup()
    const boca = [
      { x: 400, y: 400 },
      { x: 560, y: 400 },
      { x: 560, y: 560 },
      { x: 400, y: 560 },
    ]
    const map: MapData = { ...buildMap(), abismos: [{ id: 'fenda', pontos: boca }] }
    redraw(snapshot(map))
    take()
    const sozinho = selectionOfItem({ kind: 'abismo', id: 'fenda' })
    expect(contornoDoGrupoAparece(sozinho)).toBe(true)
    expect(redraw(snapshot(map, { selection: sozinho }))).toContain('areaOutline')
    // O arrasto troca o mapa: o contorno vai junto.
    const movido: MapData = { ...map, abismos: [{ id: 'fenda', pontos: boca.map((p) => ({ x: p.x + 40, y: p.y })) }] }
    expect(redraw(snapshot(movido, { selection: sozinho }))).toContain('areaOutline')
    // Soltar a seleção apaga o contorno.
    expect(redraw(snapshot(movido))).toContain('areaOutline')
    // A sala sozinha tem o destaque dela: nada de contorno do grupo.
    expect(contornoDoGrupoAparece(selectRegion('r1'))).toBe(false)
  })
})
