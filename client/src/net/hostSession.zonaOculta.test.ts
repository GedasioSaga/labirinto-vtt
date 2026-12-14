import { MINIGAME_BOLHA_PADRAO } from '../minigames/bolha/tipos'
import { describe, expect, it } from 'vitest'
import { decodeExploration, isPointExplored, type Exploration } from '../lib/exploration'
import { pointInRing } from '../lib/floorContour'
import { pieceDistance } from '../lib/floorSdf'
import { createEmptyMap } from '../lib/mapFactory'
import type { ConcealZone, MapData, Pin, Region, RegionPoint, Token, Wall } from '../types/map'
import { createHostSession, type HostResult, type HostWorld } from './hostSession'
import type { HostMessage } from './protocol'

/**
 * ZONA OCULTA SEM BURACO (backlog da simulação de 7 jogadores, cenário vila).
 *
 * O mestre esconde o alçapão do quarto com a zona "Tapete". Antes, o pacote do
 * jogador levava o polígono exato da zona (`concealed`) e a tela dele pintava
 * um quadrado preto ali: o segredo virava um alvo. Agora o que chega ao jogador
 * não tem nada que marque o lugar — nem o pino, nem o nome da zona, nem
 * polígono em cima dela — e o chão do quarto chega inteiro.
 */

const CODE = 'TAPE01'
const RADIUS = 700
const GRID = 50

const QUARTO = { minX: 1000, minY: 50, maxX: 1900, maxY: 550 }
const TAPETE = { minX: 1425, minY: 75, maxX: 1525, maxY: 175 }
const ALCAPAO = 'Alcapao sob o tapete'

function retangulo(b: { minX: number; minY: number; maxX: number; maxY: number }): RegionPoint[] {
  return [
    { x: b.minX, y: b.minY },
    { x: b.maxX, y: b.minY },
    { x: b.maxX, y: b.maxY },
    { x: b.minX, y: b.maxY },
  ]
}

function casaDoPrefeito(revelado: boolean): MapData {
  const base = createEmptyMap('map_casa', 'Casa do Prefeito', 40, 12, GRID)
  const quarto: Region = {
    id: 'r-quarto-prefeito',
    points: retangulo(QUARTO),
    tag: '',
    fillColor: '#1e8c8c',
    fillPattern: 'solid',
    data: {},
    room: { shape: 'rect', name: 'Quarto do Prefeito' },
  }
  const ficha: Token = { id: 'tk-bruno', characterId: null, name: 'Machado', x: 1200, y: 300, size: 1, image: null }
  const alcapao: Pin = { id: 'p-alcapao', x: 1475, y: 150, kind: 'exclamacao', description: ALCAPAO, image: null }
  const tapete: ConcealZone = { id: 'z-tapete', name: 'Tapete (alcapao)', revealed: revelado, points: retangulo(TAPETE) }
  return {
    ...base,
    floor: [{ id: 'chao', shape: { kind: 'rect', cx: 1000, cy: 300, w: 1980, h: 580 }, op: 'add', modifiers: {} }],
    regions: [quarto],
    tokens: [ficha],
    pins: [alcapao],
    concealZones: [tapete],
  }
}

function snapshotDoBruno(revelado: boolean): Extract<HostMessage, { type: 'snapshot' }> {
  let n = 0
  const s = createHostSession({
    code: CODE,
    visionRadius: RADIUS,
    randomId: () => {
      n += 1
      return `id-${n}`
    },
  })
  const mapa = casaDoPrefeito(revelado)
  const welcome = s.handleMessage('c1', { type: 'join', code: CODE, name: 'Bruno' }, mapa).outbound[0]?.msg
  if (welcome?.type !== 'welcome') throw new Error('esperava welcome')
  s.assignToken(welcome.playerId, 'tk-bruno')
  const msg = s.broadcast(mapa).outbound[0]?.msg
  if (msg?.type !== 'snapshot') throw new Error('esperava snapshot')
  return msg
}

/** Algum número do pacote cai dentro do Tapete como par (x, y)? Varre o JSON inteiro. */
function poligonosSobreOTapete(valor: unknown): string[] {
  const achados: string[] = []
  const visitar = (v: unknown, caminho: string): void => {
    if (Array.isArray(v)) {
      const sobre = v.some(
        (p: unknown) =>
          typeof p === 'object' &&
          p !== null &&
          'x' in p &&
          'y' in p &&
          typeof p.x === 'number' &&
          typeof p.y === 'number' &&
          p.x >= TAPETE.minX &&
          p.x <= TAPETE.maxX &&
          p.y >= TAPETE.minY &&
          p.y <= TAPETE.maxY,
      )
      if (sobre && v.length >= 3) achados.push(caminho)
      v.forEach((item, i) => visitar(item, `${caminho}[${i}]`))
      return
    }
    if (typeof v === 'object' && v !== null) {
      for (const [k, filho] of Object.entries(v)) visitar(filho, `${caminho}.${k}`)
    }
  }
  visitar(valor, 'msg')
  return achados
}

describe('hostSession: zona oculta não vira alvo no pacote do jogador', () => {
  it('Tapete oculto no campo de visão: sem pino, sem nome e sem polígono da zona no pacote', () => {
    const msg = snapshotDoBruno(false)
    const json = JSON.stringify(msg)
    expect(json).not.toContain(ALCAPAO)
    expect(json).not.toContain('Tapete')
    expect(json).not.toContain('z-tapete')
    // A zona não sai como geometria em campo nenhum: `concealed` vai vazio, e nada mais a traz.
    expect(msg.concealed).toEqual([])
    // A visão de Bruno cobre o Tapete (a zona não é parede), então o anel de
    // visão PODE ter vértice ali; o que não pode é outro polígono em cima dele.
    const semVisao = { ...msg, vision: [] }
    expect(poligonosSobreOTapete(semVisao)).toEqual([])
  })

  it('o chão do quarto chega inteiro: a Sala e a peça de chão que passam por baixo do Tapete saem', () => {
    const msg = snapshotDoBruno(false)
    expect(msg.map.regions.map((r) => r.id)).toEqual(['r-quarto-prefeito'])
    expect(msg.map.floor.map((f) => f.id)).toEqual(['chao'])
  })

  it('SEGURANÇA: o explorado do pacote não tem buraco no Tapete — ele vira memória como o chão em volta', () => {
    const msg = snapshotDoBruno(false)
    const exp = decodeExploration(msg.explored)
    if (exp === null) throw new Error('explored inválido')
    const naVisao = (p: RegionPoint): boolean => msg.vision.some((ring) => ring.length >= 3 && pointInRing(p, ring))
    // Controle: Bruno vê o Tapete e o chão em volta dele.
    expect(naVisao({ x: 1475, y: 125 })).toBe(true)
    // Toda a vizinhança do Tapete, dentro e fora dele, com a mesma resposta:
    // uma célula de fora sem explorar no meio das exploradas é o endereço do segredo.
    const semExplorar: string[] = []
    for (let x = TAPETE.minX - GRID; x <= TAPETE.maxX + GRID; x += exp.cell / 2) {
      for (let y = TAPETE.minY - GRID / 2; y <= TAPETE.maxY + GRID; y += exp.cell / 2) {
        if (naVisao({ x, y }) && !isPointExplored(exp, { x, y })) semExplorar.push(`${x},${y}`)
      }
    }
    expect(semExplorar).toEqual([])
    expect(isPointExplored(exp, { x: 1475, y: 125 })).toBe(true)
    expect(isPointExplored(exp, { x: 1200, y: 400 })).toBe(true)
  })

  it('Bruno sai de perto: a memória do quarto continua sem buraco no Tapete (nada de quadrado preto em degrau)', () => {
    let n = 0
    const s = createHostSession({
      code: CODE,
      visionRadius: RADIUS,
      randomId: () => {
        n += 1
        return `id-${n}`
      },
    })
    const mapa = casaDoPrefeito(false)
    const welcome = s.handleMessage('c1', { type: 'join', code: CODE, name: 'Bruno' }, mapa).outbound[0]?.msg
    if (welcome?.type !== 'welcome') throw new Error('esperava welcome')
    s.assignToken(welcome.playerId, 'tk-bruno')
    s.broadcast(mapa)
    // O mestre leva a ficha para o outro lado da casa: o Tapete sai da visão.
    const longe: MapData = { ...mapa, tokens: mapa.tokens.map((t) => ({ ...t, x: 150, y: 300 })) }
    const msg = s.broadcast(longe).outbound.find((o) => o.clientId === 'c1')?.msg
    if (msg?.type !== 'snapshot') throw new Error('esperava snapshot')
    expect(msg.vision.some((ring) => ring.length >= 3 && pointInRing({ x: 1475, y: 125 }, ring))).toBe(false)
    const exp = decodeExploration(msg.explored)
    if (exp === null) throw new Error('explored inválido')
    expect(isPointExplored(exp, { x: 1475, y: 125 })).toBe(true)
    expect(isPointExplored(exp, { x: 1435, y: 85 })).toBe(true)
    expect(isPointExplored(exp, { x: 1400, y: 125 })).toBe(true)
    // E o que o Tapete esconde segue fora do pacote.
    expect(JSON.stringify(msg)).not.toContain(ALCAPAO)
  })

  it('"Revelar para jogadores": o pino do alçapão chega no ponto', () => {
    const msg = snapshotDoBruno(true)
    const pino = msg.map.pins.find((p) => p.id === 'p-alcapao')
    expect(pino).toMatchObject({ x: 1475, y: 150, description: ALCAPAO })
    expect(msg.concealed).toEqual([])
  })

  it('TELA DA MESA: a TV com o quarto na visão do grupo também não recebe pino, nome nem polígono do Tapete', () => {
    const CHAVE_DA_TV = 'chave-da-tv-0123456789abcdef'
    let n = 0
    const s = createHostSession({
      code: CODE,
      visionRadius: RADIUS,
      tableKey: CHAVE_DA_TV,
      randomId: () => {
        n += 1
        return `id-${n}`
      },
    })
    const mapa = casaDoPrefeito(false)
    const welcome = s.handleMessage('c1', { type: 'join', code: CODE, name: 'Bruno' }, mapa).outbound[0]?.msg
    if (welcome?.type !== 'welcome') throw new Error('esperava welcome')
    s.assignToken(welcome.playerId, 'tk-bruno')
    s.handleMessage('c-tv', { type: 'join', code: CODE, name: 'Mesa', role: 'table', tableKey: CHAVE_DA_TV }, mapa)
    s.setTableScene('map_casa')
    const tela = s.broadcast(mapa).outbound.find((o) => o.clientId === 'c-tv')?.msg
    if (tela?.type !== 'snapshot') throw new Error(`esperava snapshot para a TV, veio ${JSON.stringify(tela)}`)
    // Controle: a TV vê o quarto (a visão do grupo alcança o Tapete).
    expect(tela.map.regions.map((r) => r.id)).toEqual(['r-quarto-prefeito'])
    expect(tela.vision.some((ring) => ring.length >= 3 && pointInRing({ x: 1475, y: 125 }, ring))).toBe(true)
    const json = JSON.stringify(tela)
    expect(json).not.toContain(ALCAPAO)
    expect(json).not.toContain('Tapete')
    expect(tela.concealed).toEqual([])
    expect(poligonosSobreOTapete({ ...tela, vision: [] })).toEqual([])
    // A memória da TV também não tem buraco no Tapete.
    const exp = decodeExploration(tela.explored)
    if (exp === null) throw new Error('explored inválido')
    expect(isPointExplored(exp, { x: 1475, y: 125 })).toBe(true)
    expect(isPointExplored(exp, { x: 1400, y: 125 })).toBe(true)
  })

  it('biombo que atravessa o Tapete de lado a lado chega INTEIRO e continua tapando a luz, sem vão em cima do Tapete', () => {
    // Pontas (y=50, 550) e meio (y=300) do biombo ficam fora do Tapete (y 75..175).
    const mapa = casaDoPrefeito(false)
    const biombo: Wall = { id: 'w-biombo', x1: 1475, y1: 50, x2: 1475, y2: 550, blocksLight: true, blocksMove: true, door: null }
    let n = 0
    const s = createHostSession({
      code: CODE,
      visionRadius: RADIUS,
      randomId: () => {
        n += 1
        return `id-${n}`
      },
    })
    const comBiombo = { ...mapa, walls: [biombo] }
    const welcome = s.handleMessage('c1', { type: 'join', code: CODE, name: 'Bruno' }, comBiombo).outbound[0]?.msg
    if (welcome?.type !== 'welcome') throw new Error('esperava welcome')
    s.assignToken(welcome.playerId, 'tk-bruno')
    const msg = s.broadcast(comBiombo).outbound[0]?.msg
    if (msg?.type !== 'snapshot') throw new Error('esperava snapshot')
    const lit = (p: RegionPoint): boolean => msg.vision.some((ring) => ring.length >= 3 && pointInRing(p, ring))
    // Desenhado inteiro: o trecho em cima do Tapete é só a continuação do biombo
    // que Bruno vê dos dois lados; recortado, abria um vão marcando o Tapete.
    expect(msg.map.walls).toEqual([biombo])
    // O raio de Bruno até (1500,125) cruza x=1475 em y≈140, em cima do Tapete: o biombo tapa.
    expect(lit({ x: 1500, y: 125 })).toBe(false)
    expect(lit({ x: 1600, y: 300 })).toBe(false)
    // Na frente do biombo, em cima do Tapete, o chão aparece.
    expect(lit({ x: 1450, y: 125 })).toBe(true)
    expect(lit({ x: 1400, y: 300 })).toBe(true)
  })
})

/**
 * O cenário de client/e2e/task-conceal-zone.spec.ts, sem navegador: zona ativa
 * sobre a metade de cima do Salão, com a borda dela nas paredes do Salão. O
 * que aquela spec afirma sobre o pacote vive aqui, onde roda a cada mudança.
 */
describe('hostSession: zona sobre a metade de cima do Salão (cenário da spec task-conceal-zone)', () => {
  const ZONE_BOTTOM = 300

  function salaoComGaleria(revealed: boolean): MapData {
    const salao: Region = {
      id: 'r-salao',
      points: retangulo({ minX: 50, minY: 50, maxX: 950, maxY: 550 }),
      tag: '',
      fillColor: '#7a4b2a',
      fillPattern: 'solid',
      data: {},
      room: { shape: 'rect', name: 'Salão' },
    }
    const galeria: ConcealZone = {
      id: 'zona-e2e',
      name: 'Galeria escondida',
      revealed,
      points: retangulo({ minX: 50, minY: 50, maxX: 950, maxY: ZONE_BOTTOM }),
    }
    const ficha = (id: string, name: string, x: number, y: number): Token => ({ id, characterId: null, name, x, y, size: 1, image: null })
    return {
      ...createEmptyMap('m-zona', 'Zona oculta', 20, 12, GRID),
      regions: [salao],
      tokens: [ficha('tok-a', 'Heroi', 500, 450), ficha('tok-c', 'Espiao', 600, 150), ficha('tok-n', 'Sentinela', 300, 150)],
      concealZones: [galeria],
    }
  }

  function snapshotDaAna(revealed: boolean): Extract<HostMessage, { type: 'snapshot' }> {
    let n = 0
    const s = createHostSession({
      code: 'ZON123',
      visionRadius: 2000,
      randomId: () => {
        n += 1
        return `id-${n}`
      },
    })
    const mapa = salaoComGaleria(revealed)
    const ana = s.handleMessage('c1', { type: 'join', code: 'ZON123', name: 'Ana' }, mapa).outbound[0]?.msg
    const bia = s.handleMessage('c2', { type: 'join', code: 'ZON123', name: 'Bia' }, mapa).outbound[0]?.msg
    if (ana?.type !== 'welcome' || bia?.type !== 'welcome') throw new Error('esperava welcome da Ana e da Bia')
    s.assignToken(bia.playerId, 'tok-c')
    s.assignToken(ana.playerId, 'tok-a')
    const msg = s.broadcast(mapa).outbound.find((o) => o.clientId === 'c1')?.msg
    if (msg?.type !== 'snapshot') throw new Error('esperava snapshot da Ana')
    return msg
  }

  // A zona é chão contínuo: o Espião da Bia (ficha de jogador) sai como no chão ao
  // lado — sumir só ali marcaria a zona. A Sentinela que o MESTRE pôs lá não sai.
  it('zona ativa: a Sentinela do mestre não sai, o Espião da Bia sai, o Salão sai inteiro e o pacote tem `concealed` vazio e não tem o nome da zona', () => {
    const msg = snapshotDaAna(false)
    const json = JSON.stringify(msg)
    expect(msg.map.tokens.map((t) => t.id).sort()).toEqual(['tok-a', 'tok-c'])
    expect(json).not.toContain('tok-n')
    expect(json).not.toContain('Sentinela')
    expect(json).not.toContain('Galeria escondida')
    expect(msg.map.regions.map((r) => r.id)).toEqual(['r-salao'])
    expect(msg.concealed).toEqual([])
    // A spec compara a cor da zona com a do chão aberto: o Salão tem de chegar
    // sem recorte (a cor dele cobre a zona) e a visão tem de alcançar a amostra.
    expect(msg.map.regions[0]?.points).toEqual(retangulo({ minX: 50, minY: 50, maxX: 950, maxY: 550 }))
    expect(msg.vision.some((ring) => ring.length >= 3 && pointInRing({ x: 800, y: 175 }, ring))).toBe(true)
  })

  it('"Revelar": a Sentinela aparece e o `concealed` continua vazio', () => {
    const msg = snapshotDaAna(true)
    expect(msg.map.tokens.map((t) => t.id).sort()).toEqual(['tok-a', 'tok-c', 'tok-n'])
    expect(msg.map.regions.map((r) => r.id)).toEqual(['r-salao'])
    expect(msg.concealed).toEqual([])
  })
})

/**
 * O CORREDOR QUE ENTRA NA ZONA. A passagem secreta continua o corredor por
 * onde Bruno anda: o mestre cobre só a continuação com a zona. O pacote tem de
 * levar o corredor até a borda da zona (senão o chão debaixo de Bruno some) e
 * nada do trecho de dentro — nem chão, nem Sala, nem o vértice da ponta.
 */
describe('hostSession: corredor que entra na zona chega recortado na borda dela', () => {
  const PASSAGEM = { minX: 600, minY: 280, maxX: 900, maxY: 320 }
  const ZONA_DA_PASSAGEM = { minX: 800, minY: 200, maxX: 1000, maxY: 400 }
  const BRUNO = { x: 650, y: 300 }

  function corredorComPassagem(): MapData {
    const sala: Region = {
      id: 'r-corredor',
      points: retangulo(PASSAGEM),
      tag: '',
      fillColor: '#445566',
      fillPattern: 'solid',
      data: {},
      room: { shape: 'rect', name: 'Corredor' },
    }
    const zona: ConcealZone = { id: 'z-passagem', name: 'Passagem secreta', revealed: false, points: retangulo(ZONA_DA_PASSAGEM) }
    const ficha: Token = { id: 'tk-bruno', characterId: null, name: 'Machado', x: BRUNO.x, y: BRUNO.y, size: 1, image: null }
    return {
      ...createEmptyMap('map_corredor', 'Corredor', 30, 12, GRID),
      floor: [{ id: 'chao-corredor', shape: { kind: 'rect', cx: 750, cy: 300, w: 300, h: 40 }, op: 'add', modifiers: {} }],
      regions: [sala],
      tokens: [ficha],
      concealZones: [zona],
    }
  }

  function snapshot(): Extract<HostMessage, { type: 'snapshot' }> {
    let n = 0
    const s = createHostSession({
      code: CODE,
      visionRadius: RADIUS,
      randomId: () => {
        n += 1
        return `id-${n}`
      },
    })
    const mapa = corredorComPassagem()
    const welcome = s.handleMessage('c1', { type: 'join', code: CODE, name: 'Bruno' }, mapa).outbound[0]?.msg
    if (welcome?.type !== 'welcome') throw new Error('esperava welcome')
    s.assignToken(welcome.playerId, 'tk-bruno')
    const msg = s.broadcast(mapa).outbound[0]?.msg
    if (msg?.type !== 'snapshot') throw new Error('esperava snapshot')
    return msg
  }

  /** Vértice estritamente dentro da zona (2 px de folga da borda). */
  const naZona = (p: RegionPoint): boolean =>
    p.x > ZONA_DA_PASSAGEM.minX + 2 && p.x < ZONA_DA_PASSAGEM.maxX - 2 && p.y > ZONA_DA_PASSAGEM.minY + 2 && p.y < ZONA_DA_PASSAGEM.maxY - 2

  it('o chão e a Sala debaixo de Bruno chegam; o trecho dentro da zona e o nome dela não', () => {
    const msg = snapshot()
    const json = JSON.stringify(msg)
    // O corredor de Bruno: chão e Sala cobrem onde ele está e até a borda da zona.
    for (const p of [BRUNO, { x: 790, y: 300 }]) {
      expect(msg.map.floor.some((f) => pieceDistance(f, p.x, p.y) <= 0), `chão em (${p.x},${p.y})`).toBe(true)
      expect(msg.map.regions.some((r) => pointInRing(p, r.points)), `Sala em (${p.x},${p.y})`).toBe(true)
    }
    // SEGURANÇA: nada do trecho de dentro da zona.
    expect(msg.map.floor.some((f) => pieceDistance(f, 850, 300) <= 0)).toBe(false)
    expect(msg.map.regions.some((r) => pointInRing({ x: 850, y: 300 }, r.points))).toBe(false)
    expect(msg.map.regions.flatMap((r) => r.points).filter(naZona)).toEqual([])
    expect(json).not.toContain('"x":900')
    expect(json).not.toContain('Passagem secreta')
    expect(json).not.toContain('z-passagem')
    expect(msg.concealed).toEqual([])
  })
})

/**
 * MEMÓRIA QUE NÃO VEM DA VISÃO DE AGORA. O snapshot ao vivo já guarda o Tapete
 * como chão; os outros caminhos que gravam memória (mesa retomada, "Revelar
 * planta", "Dar o que o grupo viu", passar o mapa, mapa de papel, herança da
 * ficha) não podem recriar, no explorado que viaja, o buraco com o formato da
 * zona: fora da visão ele vira o quadrado preto em degrau em cima do segredo.
 */
describe('hostSession: a zona oculta ativa vira memória como chão em todo caminho', () => {
  /** Bruno longe (a oeste): a visão dele não chega ao Tapete, que fica em x 1425..1525. */
  const BRUNO_LONGE = { x: 150, y: 300 }
  /** Ana perto do Tapete: a visão dela o cobre. */
  const ANA_PERTO = { x: 1200, y: 300 }

  function mapaComAna(bruno: RegionPoint, ana: RegionPoint | null): MapData {
    const base = casaDoPrefeito(false)
    const tokens = base.tokens.map((t) => ({ ...t, x: bruno.x, y: bruno.y }))
    const daAna: Token[] = ana === null ? [] : [{ id: 'tk-ana', characterId: null, name: 'Arco', x: ana.x, y: ana.y, size: 1, image: null }]
    return { ...base, tokens: [...tokens, ...daAna] }
  }

  function sessao(extra: Partial<Parameters<typeof createHostSession>[0]> = {}) {
    let n = 0
    const s = createHostSession({
      code: CODE,
      visionRadius: RADIUS,
      randomId: () => {
        n += 1
        return `id-${n}`
      },
      ...extra,
    })
    const telas = new Map<string, Extract<HostMessage, { type: 'snapshot' }>>()
    const guarda = ({ outbound }: HostResult): void => {
      for (const { clientId, msg } of outbound) if (msg.type === 'snapshot') telas.set(clientId, msg)
    }
    const entra = (clientId: string, name: string, mapa: MapData): string => {
      const r = s.handleMessage(clientId, { type: 'join', code: CODE, name }, mapa)
      guarda(r)
      const welcome = r.outbound[0]?.msg
      if (welcome?.type !== 'welcome') throw new Error('esperava welcome')
      return welcome.playerId
    }
    /** A tela dele depois do broadcast: a que já tinha, se nada mudou (quem volta à mesa recebe a tela na entrada). */
    const snapshot = (clientId: string, mapa: MapData) => {
      guarda(s.broadcast(mapa))
      const msg = telas.get(clientId)
      if (msg === undefined) throw new Error(`esperava snapshot para ${clientId}`)
      return msg
    }
    return { s, entra, snapshot }
  }

  /**
   * Pontos do Tapete e da borda dele (meia célula para fora) que NÃO estão
   * explorados: uma célula sem explorar ali, cercada de exploradas, é o
   * endereço do segredo. A visão de agora não cobre o Tapete (controle).
   */
  function buracoNoTapete(msg: Extract<HostMessage, { type: 'snapshot' }>): string[] {
    const exp = decodeExploration(msg.explored)
    if (exp === null) throw new Error('explored inválido')
    expect(msg.vision.some((ring) => ring.length >= 3 && pointInRing({ x: 1475, y: 125 }, ring))).toBe(false)
    const faltando: string[] = []
    for (let x = TAPETE.minX - GRID / 2; x <= TAPETE.maxX + GRID / 2; x += exp.cell / 2) {
      for (let y = TAPETE.minY - GRID / 2; y <= TAPETE.maxY + GRID / 2; y += exp.cell / 2) {
        if (!isPointExplored(exp, { x, y })) faltando.push(`${x},${y}`)
      }
    }
    return faltando
  }

  /** O que a zona esconde continua fora do pacote, com ou sem explorado em cima dela. */
  function semSegredo(msg: Extract<HostMessage, { type: 'snapshot' }>): void {
    const json = JSON.stringify(msg)
    expect(json).not.toContain(ALCAPAO)
    expect(json).not.toContain('p-alcapao')
    expect(json).not.toContain('Tapete')
    expect(msg.concealed).toEqual([])
  }

  it('mesa retomada: o Tapete que Bruno viu ontem volta explorado, sem buraco, e o alçapão continua fora', () => {
    const ontem = sessao()
    const bruno = ontem.entra('c1', 'Bruno', mapaComAna(ANA_PERTO, null))
    ontem.s.assignToken(bruno, 'tk-bruno')
    ontem.snapshot('c1', mapaComAna(ANA_PERTO, null))
    const hoje = sessao({ restoreSeats: ontem.s.savedSeats(), restoreExploration: ontem.s.savedExploration() })
    hoje.entra('c1', 'Bruno', mapaComAna(BRUNO_LONGE, null))
    const msg = hoje.snapshot('c1', mapaComAna(BRUNO_LONGE, null))
    expect(buracoNoTapete(msg)).toEqual([])
    semSegredo(msg)
  })

  it('"Revelar planta": o Tapete entra na planta como o chão em volta, e o alçapão continua fora', () => {
    const t = sessao()
    const bruno = t.entra('c1', 'Bruno', mapaComAna(BRUNO_LONGE, null))
    t.s.assignToken(bruno, 'tk-bruno')
    t.s.revealPlan(bruno, mapaComAna(BRUNO_LONGE, null))
    const msg = t.snapshot('c1', mapaComAna(BRUNO_LONGE, null))
    expect(buracoNoTapete(msg)).toEqual([])
    semSegredo(msg)
  })

  /** Ana vê o Tapete; Bruno, longe, nunca o viu. */
  function anaViuOTapete() {
    const t = sessao()
    const mapa = mapaComAna(BRUNO_LONGE, ANA_PERTO)
    const bruno = t.entra('c1', 'Bruno', mapa)
    const ana = t.entra('c2', 'Ana', mapa)
    t.s.assignToken(bruno, 'tk-bruno')
    t.s.assignToken(ana, 'tk-ana')
    const antes = t.snapshot('c1', mapa)
    // Controle: antes do presente, Bruno não conhece o Tapete.
    const exp = decodeExploration(antes.explored)
    if (exp === null) throw new Error('explored inválido')
    expect(isPointExplored(exp, { x: 1475, y: 125 })).toBe(false)
    return { t, bruno, ana, mapa }
  }

  it('"Dar o que o grupo viu": o Tapete que Ana viu chega a Bruno sem buraco', () => {
    const { t, bruno, mapa } = anaViuOTapete()
    expect(t.s.giveGroupView(bruno, mapa)).toBe(1)
    const msg = t.snapshot('c1', mapa)
    expect(buracoNoTapete(msg)).toEqual([])
    semSegredo(msg)
  })

  it('passar o mapa (Ana para Bruno): o Tapete chega sem buraco', () => {
    const { t, bruno, ana, mapa } = anaViuOTapete()
    expect(t.s.shareMap(ana, bruno, mapa).mapShared).toEqual({ fromPlayerId: ana, toPlayerId: bruno })
    const msg = t.snapshot('c1', mapa)
    expect(buracoNoTapete(msg)).toEqual([])
    semSegredo(msg)
  })

  it('mapa de papel do Quarto: o Tapete entra junto com o resto do cômodo, sem buraco', () => {
    const t = sessao()
    const mapa = mapaComAna(BRUNO_LONGE, null)
    const bruno = t.entra('c1', 'Bruno', mapa)
    t.s.assignToken(bruno, 'tk-bruno')
    t.snapshot('c1', mapa)
    expect(t.s.giveRoomsMap(bruno, null, ['r-quarto-prefeito'], mapa).mapGiven).toEqual({ playerId: bruno, roomIds: ['r-quarto-prefeito'] })
    const msg = t.snapshot('c1', mapa)
    expect(buracoNoTapete(msg)).toEqual([])
    semSegredo(msg)
  })

  it('herança da ficha: quem recebe a ficha que viu o Tapete herda o Tapete sem buraco', () => {
    const t = sessao()
    const perto = mapaComAna(ANA_PERTO, null)
    const bruno = t.entra('c1', 'Bruno', perto)
    t.s.assignToken(bruno, 'tk-bruno')
    t.snapshot('c1', perto)
    // A ficha que viu o Tapete passa para Ana, e o mestre a leva para longe.
    t.s.unassignToken(bruno, 'tk-bruno')
    const longe = mapaComAna(BRUNO_LONGE, null)
    const ana = t.entra('c2', 'Ana', longe)
    t.s.assignToken(ana, 'tk-bruno')
    const msg = t.snapshot('c2', longe)
    expect(buracoNoTapete(msg)).toEqual([])
    semSegredo(msg)
  })
})

/**
 * SALA QUE ENTRA NA ZONA. A zona virou chão para a memória, então quem grava o
 * polígono de uma Sala no explorado (mapa de papel, cômodo lembrado) tem de
 * gravá-lo recortado na borda da zona, como a Sala sai no recorte. O contorno
 * cru ia inteiro para `explored.rings`, e com ele o nicho que o mestre escondeu.
 */
describe('hostSession: a Sala que entra na zona oculta vira memória recortada na borda dela', () => {
  /** A despensa escondida: pega a ponta leste da Cozinha e o nicho inteiro. */
  const DESPENSA = { minX: 1700, minY: 50, maxX: 1950, maxY: 450 }
  /** Cozinha com um nicho a leste (x 1800..1880, y 200..300) que termina dentro da despensa. */
  const COZINHA: RegionPoint[] = [
    { x: 1000, y: 100 },
    { x: 1800, y: 100 },
    { x: 1800, y: 200 },
    { x: 1880, y: 200 },
    { x: 1880, y: 300 },
    { x: 1800, y: 300 },
    { x: 1800, y: 400 },
    { x: 1000, y: 400 },
  ]
  /** Fora da despensa e longe da visão de Bruno nos dois casos: só a memória da Sala o explora. */
  const MEIO_DA_COZINHA = { x: 1600, y: 150 }
  const NICHO = { x: 1840, y: 250 }
  const BRUNO_LONGE = { x: 150, y: 250 }
  const BRUNO_NA_COZINHA = { x: 1100, y: 250 }
  /** Com a ficha na Cozinha, a visão para antes do meio dela (x 1400). */
  const VISAO_CURTA = 300

  function cozinha(opcoes: { comodo: boolean; despensa: boolean; bruno: RegionPoint }): MapData {
    const regiao: Region = {
      id: 'r-cozinha',
      points: COZINHA,
      tag: '',
      fillColor: '#1e8c8c',
      fillPattern: 'solid',
      data: {},
      room: opcoes.comodo ? { shape: 'polygon', name: 'Cozinha', comodo: true } : { shape: 'polygon', name: 'Cozinha' },
    }
    const despensa: ConcealZone = { id: 'z-despensa', name: 'Despensa', revealed: false, points: retangulo(DESPENSA) }
    const ficha: Token = { id: 'tk-bruno', characterId: null, name: 'Machado', x: opcoes.bruno.x, y: opcoes.bruno.y, size: 1, image: null }
    return {
      ...createEmptyMap('map_cozinha', 'Casa da Cozinha', 40, 12, GRID),
      floor: [{ id: 'chao', shape: { kind: 'rect', cx: 1000, cy: 300, w: 1980, h: 580 }, op: 'add', modifiers: {} }],
      regions: [regiao],
      tokens: [ficha],
      concealZones: opcoes.despensa ? [despensa] : [],
    }
  }

  function sessao(extra: Partial<Parameters<typeof createHostSession>[0]> = {}) {
    let n = 0
    const s = createHostSession({
      code: CODE,
      visionRadius: RADIUS,
      randomId: () => {
        n += 1
        return `id-${n}`
      },
      ...extra,
    })
    const snapshot = (mapa: MapData) => {
      const msg = s.broadcast(mapa).outbound.find((o) => o.clientId === 'c1')?.msg
      if (msg?.type !== 'snapshot') throw new Error('esperava snapshot para c1')
      return msg
    }
    /** Bruno entra com a ficha e recebe o primeiro snapshot. */
    const brunoEntra = (mapa: MapData) => {
      const welcome = s.handleMessage('c1', { type: 'join', code: CODE, name: 'Bruno' }, mapa).outbound[0]?.msg
      if (welcome?.type !== 'welcome') throw new Error('esperava welcome')
      s.assignToken(welcome.playerId, 'tk-bruno')
      return { bruno: welcome.playerId, primeiro: snapshot(mapa) }
    }
    return { s, brunoEntra, snapshot }
  }

  function memoriaDe(msg: Extract<HostMessage, { type: 'snapshot' }>): Exploration {
    const exp = decodeExploration(msg.explored)
    if (exp === null) throw new Error('explored inválido')
    return exp
  }

  /** Estritamente dentro da despensa: o corte da Sala fica NA borda dela (2 px de folga, a da quantização). */
  const naDespensa = (p: RegionPoint): boolean =>
    p.x > DESPENSA.minX + 2 && p.x < DESPENSA.maxX - 2 && p.y > DESPENSA.minY + 2 && p.y < DESPENSA.maxY - 2

  /** Vértices dos contornos lembrados que caem dentro da despensa: o formato do que ela esconde. */
  function verticesNaDespensa(exp: Exploration): RegionPoint[] {
    return exp.rings.flatMap((ring) => ring.points).filter(naDespensa)
  }

  /** Pontos da despensa (grade de meia célula) que a memória dá como explorados, por bit ou por contorno. */
  function exploradoNaDespensa(exp: Exploration): string[] {
    const achados: string[] = []
    for (let x = DESPENSA.minX + exp.cell / 2; x < DESPENSA.maxX; x += exp.cell / 2) {
      for (let y = DESPENSA.minY + exp.cell / 2; y < DESPENSA.maxY; y += exp.cell / 2) {
        if (naDespensa({ x, y }) && isPointExplored(exp, { x, y })) achados.push(`${x},${y}`)
      }
    }
    return achados
  }

  it('mapa de papel: a Cozinha chega recortada na borda da despensa, sem o nicho, e o resto dela chega', () => {
    const t = sessao()
    const mapa = cozinha({ comodo: false, despensa: true, bruno: BRUNO_LONGE })
    const { bruno, primeiro } = t.brunoEntra(mapa)
    // Controle: antes do presente, Bruno não conhece a Cozinha.
    expect(isPointExplored(memoriaDe(primeiro), MEIO_DA_COZINHA)).toBe(false)
    expect(t.s.giveRoomsMap(bruno, null, ['r-cozinha'], mapa).mapGiven).toEqual({ playerId: bruno, roomIds: ['r-cozinha'] })
    const exp = memoriaDe(t.snapshot(mapa))
    expect(verticesNaDespensa(exp)).toEqual([])
    expect(exploradoNaDespensa(exp)).toEqual([])
    // O mapa de papel não some: o pedaço de fora da zona chega, com o contorno.
    expect(isPointExplored(exp, MEIO_DA_COZINHA)).toBe(true)
    expect(exp.rings.some((ring) => pointInRing(MEIO_DA_COZINHA, ring.points))).toBe(true)
  })

  it('controle: sem a despensa, o mapa de papel entrega a Cozinha inteira, nicho junto', () => {
    const t = sessao()
    const mapa = cozinha({ comodo: false, despensa: false, bruno: BRUNO_LONGE })
    const { bruno } = t.brunoEntra(mapa)
    expect(t.s.giveRoomsMap(bruno, null, ['r-cozinha'], mapa).mapGiven).toEqual({ playerId: bruno, roomIds: ['r-cozinha'] })
    const exp = memoriaDe(t.snapshot(mapa))
    expect(isPointExplored(exp, MEIO_DA_COZINHA)).toBe(true)
    expect(exp.rings.some((ring) => pointInRing(NICHO, ring.points))).toBe(true)
  })

  it('cômodo lembrado: com a ficha dentro, a Cozinha vira memória recortada na borda da despensa', () => {
    const t = sessao({ visionRadius: VISAO_CURTA })
    const mapa = cozinha({ comodo: true, despensa: true, bruno: BRUNO_NA_COZINHA })
    const { primeiro } = t.brunoEntra(mapa)
    // Controle: a visão de agora não chega ao meio da Cozinha nem à despensa.
    expect(primeiro.vision.some((ring) => ring.length >= 3 && pointInRing(MEIO_DA_COZINHA, ring))).toBe(false)
    expect(primeiro.vision.some((ring) => ring.some(naDespensa))).toBe(false)
    const exp = memoriaDe(primeiro)
    expect(verticesNaDespensa(exp)).toEqual([])
    expect(exploradoNaDespensa(exp)).toEqual([])
    // A lembrança do cômodo continua levantando a névoa fora da zona.
    expect(isPointExplored(exp, MEIO_DA_COZINHA)).toBe(true)
  })
})

/**
 * A PROVA CENTRAL (conserto 0.6.39): duas mesas iguais, uma com a zona oculta e
 * o recheio do mestre dentro dela, a outra sem nada ali, mandam a cada jogador
 * e à TV as MESMAS mensagens, byte a byte: no snapshot, nos patches, na tela da
 * mesa, na aba dos outros andares e na espiada pela passagem. Enquanto isto
 * valer, não há campo do pacote que diga onde o mestre esconde alguma coisa.
 */
describe('hostSession: duas mesas, uma com a zona oculta e o recheio dela e outra sem nada ali, mandam o mesmo', () => {
  const CHAVE_DA_TV = 'chave-da-tv-0123456789abcdef'
  const CASA = { minX: 50, minY: 50, maxX: 1950, maxY: 750 }
  const ZONA = { minX: 850, minY: 250, maxX: 1150, maxY: 450 }
  /** A foto do guarda pesa o bastante para o snapshot virar `patch` nos passos seguintes. */
  const FOTO_PESADA = `data:image/png;base64,${'A'.repeat(120_000)}`

  type Recheio = (mapa: MapData) => Partial<MapData>

  const ficha = (id: string, x: number, y: number, extra: Partial<Token> = {}): Token => ({ id, characterId: null, name: `nome-${id}`, x, y, size: 1, image: null, ...extra })
  const pino = (id: string, x: number, y: number, extra: Partial<Pin> = {}): Pin => ({ id, x, y, kind: 'exclamacao', description: `texto-${id}`, image: null, ...extra })

  /** O mapa das duas mesas; com recheio, a zona entra ativa por cima dele. */
  function andar(id: string, nome: string, rotulo: string, pins: Pin[], recheio: Recheio | null, comZona: boolean): MapData {
    const quarto: Region = { id: `r-${id}`, points: retangulo(CASA), tag: '', fillColor: '#1e8c8c', fillPattern: 'solid', data: {}, room: { shape: 'rect', name: 'Quarto' } }
    const borda = retangulo(CASA).map((p, i, todos): Wall => {
      const q = todos[(i + 1) % todos.length] ?? p
      return { id: `w-${id}-${i}`, x1: p.x, y1: p.y, x2: q.x, y2: q.y, blocksLight: true, blocksMove: true, door: null, regionId: quarto.id, regionEdgeIndex: i }
    })
    const mapa: MapData = {
      ...createEmptyMap(`m-${id}`, nome, 40, 16, GRID),
      andar: { predio: 'Casa', rotulo },
      floor: [{ id: `chao-${id}`, shape: { kind: 'rect', cx: 1000, cy: 400, w: 1900, h: 700 }, op: 'add', modifiers: {} }],
      regions: [quarto],
      walls: [...borda, { id: `w-biombo-${id}`, x1: 1400, y1: 50, x2: 1400, y2: 300, blocksLight: true, blocksMove: true, door: null }],
      tokens: [ficha(`guarda-${id}`, 500, 600, { image: FOTO_PESADA })],
      pins: [pino(`placa-${id}`, 600, 200), ...pins],
    }
    if (recheio === null) return mapa
    return { ...mapa, ...recheio(mapa), concealZones: comZona ? [{ id: 'z-segredo', name: 'Segredo do mestre', revealed: false, points: retangulo(ZONA) }] : [] }
  }

  interface Passo {
    ana: [string, number, number]
    bia: [string, number, number]
    espia?: true
  }

  const PASSOS: readonly Passo[] = [
    { ana: ['porao', 700, 350], bia: ['porao', 300, 300] },
    { ana: ['porao', 750, 600], bia: ['porao', 300, 300] },
    { ana: ['porao', 1250, 600], bia: ['porao', 300, 300] },
    { ana: ['porao', 200, 700], bia: ['porao', 300, 300] },
    { ana: ['terreo', 700, 350], bia: ['porao', 300, 300], espia: true },
    { ana: ['terreo', 750, 600], bia: ['terreo', 300, 300] },
    { ana: ['terreo', 1250, 350], bia: ['terreo', 1000, 600] },
    { ana: ['terreo', 1700, 200], bia: ['terreo', 1600, 600] },
    { ana: ['terreo', 200, 700], bia: ['terreo', 1600, 600] },
  ]

  /** Todas as mensagens da mesa, na ordem, com o destino de cada uma. */
  function mesaInteira(recheio: Recheio | null, passos: readonly Passo[], comZona = true): { clientId: string; msg: HostMessage }[] {
    let n = 0
    let agora = 1_000_000
    const s = createHostSession({
      code: CODE,
      visionRadius: RADIUS,
      tableKey: CHAVE_DA_TV,
      now: () => (agora += 60_000),
      randomId: () => `id-${(n += 1)}`,
    })
    const porao = andar('porao', 'Porão', 'B1', [pino('boca', 1000, 600, { kind: 'viagem', destino: { sceneId: 'terreo', pinId: 'grade' } })], recheio, comZona)
    const terreo = andar('terreo', 'Térreo', '1F', [pino('grade', 700, 400, { kind: 'viagem', destino: { sceneId: 'porao', pinId: 'boca' }, daVista: 6 })], recheio, comZona)
    const mundo = (passo: Passo): HostWorld => {
      const doPasso = (cena: string): Token[] => [
        ...(passo.ana[0] === cena ? [ficha('f-ana', passo.ana[1], passo.ana[2])] : []),
        ...(passo.bia[0] === cena ? [ficha('f-bia', passo.bia[1], passo.bia[2])] : []),
      ]
      return {
        open: { sceneId: 'terreo', name: 'Térreo', map: { ...terreo, tokens: [...terreo.tokens, ...doPasso('terreo')] } },
        background: [{ sceneId: 'porao', name: 'Porão', map: { ...porao, tokens: [...porao.tokens, ...doPasso('porao')] } }],
      }
    }
    const saida: { clientId: string; msg: HostMessage }[] = []
    const guarda = (r: HostResult): void => {
      for (const o of r.outbound) saida.push({ clientId: o.clientId, msg: o.msg })
    }
    const inicio = mundo(passos[0] ?? { ana: ['porao', 700, 350], bia: ['porao', 300, 300] })
    for (const [clientId, nome, fichaId] of [['c-ana', 'Ana', 'f-ana'], ['c-bia', 'Bia', 'f-bia']] as const) {
      const r = s.handleMessage(clientId, { type: 'join', code: CODE, name: nome }, inicio)
      const welcome = r.outbound[0]?.msg
      if (welcome?.type !== 'welcome') throw new Error('esperava welcome')
      guarda(r)
      s.assignToken(welcome.playerId, fichaId)
    }
    guarda(s.handleMessage('c-ana', { type: 'view.patches', grupo: true }, inicio))
    guarda(s.handleMessage('c-tv', { type: 'join', code: CODE, name: 'Mesa', role: 'table', tableKey: CHAVE_DA_TV }, inicio))
    for (const passo of passos) {
      const agoraNoMundo = mundo(passo)
      s.setTableScene(passo.ana[0])
      guarda(s.broadcast(agoraNoMundo))
      if (passo.espia === true) guarda(s.handleMessage('c-ana', { type: 'pin.peek', pinId: 'grade' }, agoraNoMundo))
    }
    return saida
  }


  /** O que o mestre põe dentro da zona, um caso por tipo. Tudo cabe em 870..1130 x 270..430. */
  const RECHEIOS_DE_UM_TIPO: Readonly<Record<string, Recheio>> = {
    'só a zona, sem nada dentro': () => ({}),
    'alçapão (pino)': (m) => ({ pins: [...m.pins, pino('p-alcapao', 1000, 350)] }),
    'NPC do mestre': (m) => ({ tokens: [...m.tokens, ficha('emboscada', 1000, 350)] }),
    'objeto': (m) => ({ props: [...m.props, { id: 'o-cofre', src: 'cofre', x: 1000, y: 350, width: 50, height: 50, linkedMapPath: null }] }),
    'selo de desafio': () => ({ desafios: [{ id: 'd-bolha', nome: 'Emboscada', lugar: { tipo: 'ponto', x: 1000, y: 350 }, minigame: MINIGAME_BOLHA_PADRAO }] }),
    'luz, e luz que se vê de longe': () => ({
      lights: [
        { id: 'l-vela', x: 950, y: 350, radius: 300, color: '#ffcc66', intensity: 1 },
        { id: 'l-farol', x: 1050, y: 350, radius: 300, color: '#ffcc66', intensity: 1, vistaDeLonge: true },
      ],
    }),
    'peça de chão': (m) => ({ floor: [...m.floor, { id: 'chao-covil', shape: { kind: 'rect', cx: 1000, cy: 350, w: 220, h: 120 }, op: 'add', fillColor: '#222222', modifiers: {} }] }),
    'buraco no chão': (m) => ({ floor: [...m.floor, { id: 'chao-fosso', shape: { kind: 'rect', cx: 1000, cy: 350, w: 220, h: 120 }, op: 'subtract', modifiers: {} }] }),
    'parede com porta trancada': (m) => ({
      walls: [
        ...m.walls,
        { id: 'w-1', x1: 880, y1: 350, x2: 980, y2: 350, blocksLight: true, blocksMove: true, door: null },
        { id: 'w-porta', x1: 980, y1: 350, x2: 1030, y2: 350, blocksLight: true, blocksMove: true, door: { open: false, locked: true, kind: 'normal' } },
        { id: 'w-2', x1: 1030, y1: 350, x2: 1120, y2: 350, blocksLight: true, blocksMove: true, door: null },
      ],
    }),
    'Sala com nome e paredes': (m) => {
      const covil: Region = { id: 'r-covil', points: retangulo({ minX: 880, minY: 280, maxX: 1120, maxY: 420 }), tag: '', fillColor: '#550000', fillPattern: 'solid', data: {}, room: { shape: 'rect', name: 'Covil' } }
      return {
        regions: [...m.regions, covil],
        walls: [
          ...m.walls,
          ...covil.points.map((p, i, todos): Wall => {
            const q = todos[(i + 1) % todos.length] ?? p
            return { id: `w-covil-${i}`, x1: p.x, y1: p.y, x2: q.x, y2: q.y, blocksLight: true, blocksMove: true, door: null, regionId: covil.id, regionEdgeIndex: i }
          }),
        ],
      }
    },
    'desenho cheio, traço, marcador, linha e escada': () => ({
      drawings: [
        { id: 'd-tapete', kind: 'polygon', points: retangulo({ minX: 880, minY: 280, maxX: 1120, maxY: 420 }), color: '#654321', width: 2, filled: true, fillAlpha: 1 },
        { id: 'd-traco', kind: 'polygon', points: [{ x: 900, y: 300 }, { x: 1000, y: 400 }, { x: 1100, y: 300 }], color: '#654321', width: 2, filled: false, fillAlpha: 1 },
      ],
      markers: [{ id: 'm-poco', cx: 1000, cy: 350, w: 40, h: 40, rotation: 0, color: '#000000' }],
      lines: [{ id: 'li-trilha', points: [{ x: 900, y: 400 }, { x: 1100, y: 400 }], closed: false, dotted: true, color: '#000000', width: 2 }],
      stairs: [{ id: 'e-descida', shape: 'straight', direction: 'down', segments: [{ x1: 950, y1: 350, x2: 1050, y2: 350 }], stepWidth: 40 }],
    }),
    'lago, textura, carimbo, neblina, penhasco': () => ({
      aguas: [{ id: 'a-lago', tipo: 'lago', pontos: retangulo({ minX: 900, minY: 290, maxX: 1100, maxY: 410 }), cor: '#3355aa' }],
      texturas: [{ id: 't-sangue', tipo: 'pincel', textura: 'terra', forca: 1, raio: 30, pontos: [{ x: 920, y: 350 }, { x: 1080, y: 350 }] }],
      carimbos: [{ id: 'c-arvore', tipo: 'arvore', x: 1000, y: 400, tamanho: 80, giro: 0 }],
      neblinaPintada: [{ id: 'n-bafo', tipo: 'pincel', forca: 1, raio: 30, pontos: [{ x: 920, y: 350 }, { x: 1080, y: 350 }] }],
      penhascos: [{ id: 'p-borda', modo: 'riscar', raio: 30, pontos: [{ x: 920, y: 350 }, { x: 1080, y: 350 }] }],
    }),
  }
  const RECHEIOS: Readonly<Record<string, Recheio>> = {
    ...RECHEIOS_DE_UM_TIPO,
    // Um por cima do outro: cada tipo soma ao que o anterior pôs.
    'tudo junto': (m) => Object.values(RECHEIOS_DE_UM_TIPO).reduce<MapData>((mapa, recheio) => ({ ...mapa, ...recheio(mapa) }), m),
  }

  /** A Bia pisa na zona à vista da Ana, e depois a própria Ana: ninguém some, e nada conta que o lugar é especial. */
  const PASSOS_POR_DENTRO: readonly Passo[] = [
    { ana: ['terreo', 700, 350], bia: ['terreo', 800, 350] },
    { ana: ['terreo', 700, 350], bia: ['terreo', 900, 350] },
    { ana: ['terreo', 700, 350], bia: ['terreo', 1000, 400] },
    { ana: ['terreo', 950, 300], bia: ['terreo', 1000, 400] },
    { ana: ['terreo', 1300, 350], bia: ['terreo', 1000, 400] },
  ]

  it('o roteiro passa por snapshot, patch, outro andar, espiada e TV (senão a igualdade abaixo não prova nada)', () => {
    const saida = mesaInteira(null, PASSOS)
    const tipos = new Set(saida.map((o) => o.msg.type))
    expect([...tipos]).toEqual(expect.arrayContaining(['snapshot', 'patch', 'pin.peek.view']))
    expect(saida.some((o) => o.clientId === 'c-tv' && o.msg.type === 'snapshot')).toBe(true)
    expect(saida.some((o) => o.msg.type === 'snapshot' && (o.msg.andares?.outros.length ?? 0) > 0)).toBe(true)
  })

  it.each(Object.entries(RECHEIOS))('%s: as mensagens são as mesmas da mesa vazia', (_nome, recheio) => {
    const com = mesaInteira(recheio, PASSOS)
    const sem = mesaInteira(null, PASSOS)
    expect(com.length).toBe(sem.length)
    // Uma por uma: a falha diz em que mensagem (e em que campo) a zona apareceu.
    com.forEach((o, i) => expect(o, `mensagem ${i}`).toEqual(sem[i]))
  })

  it('controle: sem a zona por cima, cada recheio muda as mensagens', () => {
    const vazia = JSON.stringify(mesaInteira(null, PASSOS))
    const semEfeito = Object.entries(RECHEIOS).filter(([, recheio]) => JSON.stringify(mesaInteira(recheio, PASSOS, false)) === vazia)
    expect(semEfeito.map(([nome]) => nome)).toEqual(['só a zona, sem nada dentro'])
  })

  it('quem pisa na zona continua à vista do colega, e as mensagens são as mesmas da mesa vazia', () => {
    const com = mesaInteira(RECHEIOS['tudo junto'] ?? null, PASSOS_POR_DENTRO)
    const sem = mesaInteira(null, PASSOS_POR_DENTRO)
    com.forEach((o, i) => expect(o, `mensagem ${i}`).toEqual(sem[i]))
    const primeira = com.find((o) => o.clientId === 'c-ana' && o.msg.type === 'snapshot')?.msg
    expect(primeira?.type === 'snapshot' && primeira.map.tokens.some((t) => t.id === 'f-bia')).toBe(true)
  })
})
