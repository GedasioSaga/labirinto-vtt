import { describe, expect, it } from 'vitest'
import { countExploredCells, decodeExploration, isPointExplored } from '../lib/exploration'
import { createEmptyMap, setTokenPosition } from '../lib/mapFactory'
import type { MapData, Pin, Region, Token, Wall } from '../types/map'
import { SIGNAL_MIN_INTERVAL_MS, SIGNAL_NEUTRAL_COLOR, signalColor } from '../lib/signals'
import {
  createHostSession,
  DOOR_TOGGLE_MIN_INTERVAL_MS,
  TRAVEL_REQUEST_PLAYER_MIN_INTERVAL_MS,
  MAX_SCENE_MEMORIES_PER_PLAYER,
  TRAVEL_REQUEST_MIN_INTERVAL_MS,
  VISION_RADIUS_MAX,
  VISION_RADIUS_MIN,
  type HostResult,
  type HostWorld,
} from './hostSession'
import type { HostMessage } from './protocol'

const CODE = 'AB12CD'
const RADIUS = 700

function token(id: string, x: number, y: number): Token {
  return { id, characterId: null, name: `nome-${id}`, x, y, size: 1, image: null }
}

function wall(id: string, x1: number, y1: number, x2: number, y2: number, door: Wall['door'] = null): Wall {
  return { id, x1, y1, x2, y2, blocksLight: true, blocksMove: true, door }
}

function roomRegion(id: string, name: string, points: { x: number; y: number }[]): Region {
  return { id, points, tag: '', fillColor: '#654', fillPattern: 'solid', data: {}, room: { shape: 'rect', name } }
}

/** Duas salas separadas por parede vertical em x=500. */
function twoRooms(): MapData {
  return {
    ...createEmptyMap('m', 'M', 1000, 1000, 40),
    walls: [wall('divisoria', 500, 0, 500, 1000)],
    tokens: [token('heroi', 200, 200), token('ladino', 800, 200)],
  }
}

function sequentialIds(): () => string {
  let n = 0
  return () => {
    n += 1
    return `id-${n}`
  }
}

function newSession() {
  return createHostSession({ code: CODE, visionRadius: RADIUS, now: () => 0, randomId: sequentialIds() })
}

function welcomeOf(messages: { msg: HostMessage }[]): { playerId: string; resumeToken: string } {
  const first = messages[0]?.msg
  if (first?.type !== 'welcome') throw new Error('esperava welcome')
  return first
}

describe('hostSession', () => {
  it('join com código errado devolve error bad_code e não cria jogador', () => {
    const s = newSession()
    const r = s.handleMessage('c1', { type: 'join', code: 'ZZZZZZ', name: 'Ana' }, twoRooms())
    expect(r.outbound).toEqual([{ clientId: 'c1', msg: { type: 'error', reason: 'bad_code' } }])
    expect(s.listPlayers()).toEqual([])
  })

  it('mensagem inválida devolve error invalid_message; ping é ignorado', () => {
    const s = newSession()
    expect(s.handleMessage('c1', { name: 'x' }, twoRooms()).outbound).toEqual([
      { clientId: 'c1', msg: { type: 'error', reason: 'invalid_message' } },
    ])
    expect(s.handleMessage('c1', { type: 'ping' }, twoRooms()).outbound).toEqual([])
  })

  it('join ok devolve welcome + lobby.waiting e lista jogador aguardando', () => {
    const s = newSession()
    const r = s.handleMessage('c1', { type: 'join', code: CODE, name: 'Ana' }, twoRooms())
    expect(r.outbound.map((o) => o.msg.type)).toEqual(['welcome', 'lobby.waiting'])
    expect(s.listPlayers()).toMatchObject([{ clientId: 'c1', name: 'Ana', status: 'waiting', connected: true }])
  })

  it('assign + broadcast: jogador recebe só o próprio token, nunca o alheio atrás da parede', () => {
    const s = newSession()
    const map = twoRooms()
    const p1 = welcomeOf(s.handleMessage('c1', { type: 'join', code: CODE, name: 'Ana' }, map).outbound)
    const p2 = welcomeOf(s.handleMessage('c2', { type: 'join', code: CODE, name: 'Bia' }, map).outbound)
    s.assignToken(p1.playerId, 'heroi')
    s.assignToken(p2.playerId, 'ladino')

    const r = s.broadcast(map)
    expect(s.revDaConexao('c1')).toBe(1)
    const toC1 = r.outbound.find((o) => o.clientId === 'c1')?.msg
    if (toC1?.type !== 'snapshot') throw new Error('esperava snapshot para c1')
    expect(toC1.rev).toBe(1)
    expect(toC1.map.tokens.map((t) => t.id)).toEqual(['heroi'])
    expect(JSON.stringify(toC1)).not.toContain('ladino')
    expect(toC1.vision.length).toBe(1)
  })

  it('A5 SEGURANÇA: zona oculta ativa esconde o token e não diz onde está, nem pelo explorado; Revelar devolve', () => {
    const s = newSession()
    const zonePoints = [
      { x: 100, y: 100 },
      { x: 300, y: 100 },
      { x: 300, y: 300 },
      { x: 100, y: 300 },
    ]
    const withZone = (revealed: boolean): MapData => ({
      ...twoRooms(),
      tokens: [token('heroi', 50, 50), token('ladino', 800, 200), token('espiao-na-zona', 200, 200)],
      concealZones: [{ id: 'zona-x', name: 'nome-zona-secreta', revealed, points: zonePoints }],
    })
    const p1 = welcomeOf(s.handleMessage('c1', { type: 'join', code: CODE, name: 'Ana' }, withZone(false)).outbound)
    s.assignToken(p1.playerId, 'heroi')

    const hidden = s.broadcast(withZone(false)).outbound[0]?.msg
    if (hidden?.type !== 'snapshot') throw new Error('esperava snapshot')
    const json = JSON.stringify(hidden)
    expect(json).not.toContain('espiao-na-zona')
    expect(json).not.toContain('nome-zona-secreta')
    expect(json).not.toContain('zona-x')
    expect(hidden.concealed).toEqual([])
    const expHidden = decodeExploration(hidden.explored)
    if (expHidden === null) throw new Error('explored inválido')
    expect(isPointExplored(expHidden, { x: 200, y: 200 })).toBe(true)
    expect(isPointExplored(expHidden, { x: 50, y: 400 })).toBe(true)

    const shown = s.broadcast(withZone(true)).outbound[0]?.msg
    if (shown?.type !== 'snapshot') throw new Error('esperava snapshot')
    expect(JSON.stringify(shown)).toContain('espiao-na-zona')
    expect(shown.concealed).toEqual([])
    const expShown = decodeExploration(shown.explored)
    if (expShown === null) throw new Error('explored inválido')
    expect(isPointExplored(expShown, { x: 200, y: 200 })).toBe(true)
  })

  describe('B3: controles do mestre por jogador', () => {
    const farRoom = [
      { x: 600, y: 600 },
      { x: 900, y: 600 },
      { x: 900, y: 900 },
      { x: 600, y: 900 },
    ]
    /** Duas salas; Ana (heroi) à esquerda, Bia (ladino) à direita; "Cripta distante" atrás da divisória. */
    function controlsSetup(extra: Partial<MapData> = {}) {
      const s = newSession()
      const map: MapData = { ...twoRooms(), regions: [roomRegion('cripta', 'Cripta distante', farRoom)], ...extra }
      const ana = welcomeOf(s.handleMessage('c1', { type: 'join', code: CODE, name: 'Ana' }, map).outbound).playerId
      const bia = welcomeOf(s.handleMessage('c2', { type: 'join', code: CODE, name: 'Bia' }, map).outbound).playerId
      s.assignToken(ana, 'heroi')
      s.assignToken(bia, 'ladino')
      const snapshotTo = (clientId: string, m: MapData = map) => {
        const msg = s.broadcast(m).outbound.find((o) => o.clientId === clientId)?.msg
        if (msg?.type !== 'snapshot') throw new Error(`esperava snapshot para ${clientId}`)
        return msg
      }
      return { s, map, ana, bia, snapshotTo }
    }
    const maxDistance = (vision: { x: number; y: number }[][], from: { x: number; y: number }) =>
      Math.max(...vision.flat().map((p) => Math.hypot(p.x - from.x, p.y - from.y)))

    it('raio por jogador muda a visão só daquele jogador; null volta ao global', () => {
      const t = controlsSetup()
      t.s.setVisionRadius(t.ana, 100)
      const both = t.s.broadcast(t.map).outbound
      const toAna = both.find((o) => o.clientId === 'c1')?.msg
      const toBia = both.find((o) => o.clientId === 'c2')?.msg
      if (toAna?.type !== 'snapshot' || toBia?.type !== 'snapshot') throw new Error('esperava snapshots')
      expect(maxDistance(toAna.vision, { x: 200, y: 200 })).toBeLessThanOrEqual(100 + 1)
      expect(maxDistance(toBia.vision, { x: 800, y: 200 })).toBeGreaterThan(100 + 1)
      expect(t.s.listPlayers().map((p) => p.visionRadius)).toEqual([100, RADIUS])

      t.s.setVisionRadius(t.ana, null)
      expect(maxDistance(t.snapshotTo('c1').vision, { x: 200, y: 200 })).toBeGreaterThan(100 + 1)
    })

    it('raio fora da faixa é limitado; não finito ou jogador desconhecido é ignorado', () => {
      const t = controlsSetup()
      t.s.setVisionRadius(t.ana, 1)
      expect(t.s.listPlayers()[0]?.visionRadius).toBe(VISION_RADIUS_MIN)
      t.s.setVisionRadius(t.ana, 1e9)
      expect(t.s.listPlayers()[0]?.visionRadius).toBe(VISION_RADIUS_MAX)
      t.s.setVisionRadius(t.ana, Number.NaN)
      expect(t.s.listPlayers()[0]?.visionRadius).toBe(VISION_RADIUS_MAX)
      t.s.setVisionRadius('fantasma', 300)
      expect(t.s.listPlayers().map((p) => p.visionRadius)).toEqual([VISION_RADIUS_MAX, RADIUS])
    })

    it('SEGURANÇA: Revelar planta envia a sala distante, mas não o token fora da visão', () => {
      const t = controlsSetup()
      const primeiro = t.s.broadcast(t.map).outbound
      const snapAna = primeiro.find((o) => o.clientId === 'c1')?.msg
      const snapBia = primeiro.find((o) => o.clientId === 'c2')?.msg
      if (snapAna?.type !== 'snapshot' || snapBia?.type !== 'snapshot') throw new Error('esperava snapshots')
      const before = JSON.stringify(snapAna)
      expect(before).not.toContain('Cripta distante')

      t.s.revealPlan(t.ana, t.map)
      const after = t.snapshotTo('c1')
      const json = JSON.stringify(after)
      expect(json).toContain('Cripta distante')
      expect(json).not.toContain('ladino')
      expect(after.map.tokens.map((tk) => tk.id)).toEqual(['heroi'])
      const exp = decodeExploration(after.explored)
      if (exp === null) throw new Error('explored inválido')
      expect(isPointExplored(exp, { x: 800, y: 800 })).toBe(true)
      // Só a Ana: a tela da Bia não muda, e por isso nada da planta revelada vai a ela.
      const toBia = t.s.broadcast(t.map).outbound.filter((o) => o.clientId === 'c2')
      expect(toBia).toEqual([])
      expect(JSON.stringify(toBia)).not.toContain('Cripta distante')
      // Mesmo forçando o host a refazer o recorte da Bia (mapa como objeto NOVO,
      // sem mudança real), nada sai para ela: a tela que ela tem é a do
      // primeiro envio, e a exploração dela continua sem o lado da Ana.
      const refeito = t.s.broadcast({ ...t.map }).outbound.filter((o) => o.clientId === 'c2')
      expect(refeito).toEqual([])
      const bia = decodeExploration(snapBia.explored)
      if (bia === null) throw new Error('explored inválido')
      expect(isPointExplored(bia, { x: 100, y: 800 })).toBe(false)
    })

    it('Esconder de novo zera a exploração e as portas lembradas; a visão atual volta a marcar', () => {
      const door: Wall['door'] = { open: false, locked: false, kind: 'normal' }
      const t = controlsSetup({ walls: [wall('divisoria', 500, 0, 500, 1000), wall('porta-longe', 600, 950, 700, 950, door)] })
      t.s.revealPlan(t.ana, t.map)
      const revealed = t.snapshotTo('c1')
      expect(JSON.stringify(revealed)).toContain('porta-longe')

      t.s.hidePlan(t.ana)
      const hidden = t.snapshotTo('c1')
      const json = JSON.stringify(hidden)
      expect(json).not.toContain('Cripta distante')
      expect(json).not.toContain('porta-longe')
      const exp = decodeExploration(hidden.explored)
      if (exp === null) throw new Error('explored inválido')
      expect(isPointExplored(exp, { x: 800, y: 800 })).toBe(false)
      expect(isPointExplored(exp, { x: 200, y: 250 })).toBe(true)
      expect(countExploredCells(exp)).toBeLessThan(exp.cols * exp.rows / 2)
    })

    it('SEGURANÇA: com a planta revelada, o que mora na zona oculta continua escondido e o lugar dela entra como chão', () => {
      const zone = { id: 'zona-cripta', name: 'nome-zona', revealed: false, points: farRoom }
      const t = controlsSetup({ concealZones: [zone] })
      t.s.revealPlan(t.ana, t.map)
      const snap = t.snapshotTo('c1')
      const json = JSON.stringify(snap)
      expect(json).not.toContain('Cripta distante')
      expect(json).not.toContain('nome-zona')
      const exp = decodeExploration(snap.explored)
      if (exp === null) throw new Error('explored inválido')
      expect(isPointExplored(exp, { x: 750, y: 750 })).toBe(true)
      expect(isPointExplored(exp, { x: 800, y: 100 })).toBe(true)
    })

    // N3 (caça de 12/11/2026, `873686fc`): a planta revelada marca a sala secreta FECHADA como o chão vazio que a
    // visão mostraria dela (antes ficava um buraco preto com o formato exato dela). A invariante agora: o pacote é
    // o da MESMA cena sem a sala (e sem o que mora nela), e o recorte responde "não explorado" lá dentro.
    it('SEGURANÇA: Revelar planta não entrega nada da sala secreta fechada, e o pacote é o da mesma cena sem a sala', () => {
      const bau = { id: 'bau-da-cripta', src: '', x: 750, y: 750, width: 40, height: 40, linkedMapPath: null }
      const t = controlsSetup({ regions: [{ ...roomRegion('cripta-secreta', 'Cripta secreta', farRoom), secret: true }], props: [bau] })
      t.s.revealPlan(t.ana, t.map)
      const snap = t.snapshotTo('c1')
      const json = JSON.stringify(snap)
      for (const segredo of ['Cripta secreta', 'cripta-secreta', 'bau-da-cripta', 'closedSecretRooms', 'openSecretRooms']) expect(json, segredo).not.toContain(segredo)
      const semASala = controlsSetup({ regions: [] })
      semASala.s.revealPlan(semASala.ana, semASala.map)
      expect(snap).toEqual(semASala.snapshotTo('c1'))
      const exp = decodeExploration(snap.explored)
      if (exp === null) throw new Error('explored inválido')
      expect(isPointExplored(exp, { x: 800, y: 100 })).toBe(true)
    })

    it('kick apaga o raio ajustado', () => {
      const t = controlsSetup()
      t.s.setVisionRadius(t.ana, 100)
      t.s.kick('c1')
      const again = welcomeOf(t.s.handleMessage('c3', { type: 'join', code: CODE, name: 'Ana' }, t.map).outbound).playerId
      expect(t.s.listPlayers().find((p) => p.playerId === again)?.visionRadius).toBe(RADIUS)
    })
  })

  it('broadcast ignora jogador sem token', () => {
    const s = newSession()
    s.handleMessage('c1', { type: 'join', code: CODE, name: 'Ana' }, twoRooms())
    expect(s.broadcast(twoRooms()).outbound).toEqual([])
  })

  it('token.move de token alheio é rejeitado com not_owner, sem applyMove', () => {
    const s = newSession()
    const map = twoRooms()
    const p1 = welcomeOf(s.handleMessage('c1', { type: 'join', code: CODE, name: 'Ana' }, map).outbound)
    s.assignToken(p1.playerId, 'heroi')
    const r = s.handleMessage('c1', { type: 'token.move', reqId: 'r1', tokenId: 'ladino', x: 810, y: 200 }, map)
    expect(r.outbound).toEqual([{ clientId: 'c1', msg: { type: 'token.move.rejected', reqId: 'r1', reason: 'not_owner' } }])
    expect(r.applyMove).toBeUndefined()
  })

  it('token.move antes do join devolve not_joined', () => {
    const s = newSession()
    const r = s.handleMessage('c9', { type: 'token.move', reqId: 'r1', tokenId: 'heroi', x: 1, y: 1 }, twoRooms())
    expect(r.outbound).toEqual([{ clientId: 'c9', msg: { type: 'error', reason: 'not_joined' } }])
  })

  it('move válido devolve accepted e applyMove para o integrador', () => {
    const s = newSession()
    const map = twoRooms()
    const p1 = welcomeOf(s.handleMessage('c1', { type: 'join', code: CODE, name: 'Ana' }, map).outbound)
    s.assignToken(p1.playerId, 'heroi')
    const r = s.handleMessage('c1', { type: 'token.move', reqId: 'r2', tokenId: 'heroi', x: 240, y: 200 }, map)
    expect(r.outbound).toEqual([{ clientId: 'c1', msg: { type: 'token.move.accepted', reqId: 'r2', x: 240, y: 200 } }])
    expect(r.applyMove).toEqual({ tokenId: 'heroi', x: 240, y: 200 })
  })

  it('tocha presa: o jogador move a própria ficha e o próximo snapshot traz a luz junto; o vínculo alheio não vaza', () => {
    const s = newSession()
    const map: MapData = {
      ...twoRooms(),
      lights: [
        { id: 'tocha', x: 250, y: 200, radius: 80, color: '#f00', intensity: 1, attachedTokenId: 'heroi' },
        { id: 'tocha-do-ladino', x: 450, y: 200, radius: 80, color: '#f00', intensity: 1, attachedTokenId: 'ladino' },
      ],
    }
    const p1 = welcomeOf(s.handleMessage('c1', { type: 'join', code: CODE, name: 'Ana' }, map).outbound)
    const p2 = welcomeOf(s.handleMessage('c2', { type: 'join', code: CODE, name: 'Bia' }, map).outbound)
    s.assignToken(p1.playerId, 'heroi')
    s.assignToken(p2.playerId, 'ladino')
    const r = s.handleMessage('c1', { type: 'token.move', reqId: 'r9', tokenId: 'heroi', x: 240, y: 260 }, map)
    if (r.applyMove === undefined) throw new Error('esperava applyMove')
    // O integrador aplica o movimento com o mesmo setTokenPosition do editor.
    const moved = setTokenPosition(map, r.applyMove.tokenId, r.applyMove.x, r.applyMove.y)

    const toC1 = s.broadcast(moved).outbound.find((o) => o.clientId === 'c1')?.msg
    if (toC1?.type !== 'snapshot') throw new Error('esperava snapshot para c1')
    expect(toC1.map.lights.find((l) => l.id === 'tocha')).toEqual({ id: 'tocha', x: 290, y: 260, radius: 80, color: '#f00', intensity: 1, attachedTokenId: 'heroi' })
    const alheia = toC1.map.lights.find((l) => l.id !== 'tocha')
    expect(alheia?.id).not.toBe('tocha-do-ladino')
    expect(alheia).toMatchObject({ x: 450, y: 200 })
    expect(alheia !== undefined && 'attachedTokenId' in alheia).toBe(false)
    expect(JSON.stringify(toC1)).not.toContain('"ladino"')
  })

  it('SEGURANÇA: o guarda na zona oculta anda com a tocha afastada dele à vista — nenhum snapshot leva a tocha', () => {
    const s = newSession()
    // Zona 260..360 x 220..300 com o guarda dentro; a tocha presa nele ficou
    // 100 px abaixo, fora da zona e na sala do herói.
    const zona = { id: 'zona', name: 'nome-zona', revealed: false, points: [{ x: 260, y: 220 }, { x: 360, y: 220 }, { x: 360, y: 300 }, { x: 260, y: 300 }] }
    const map: MapData = {
      ...twoRooms(),
      tokens: [...twoRooms().tokens, token('guarda', 300, 250)],
      concealZones: [zona],
      lights: [{ id: 'tocha-do-guarda', x: 300, y: 350, radius: 80, color: '#f00', intensity: 1, attachedTokenId: 'guarda' }],
    }
    const p1 = welcomeOf(s.handleMessage('c1', { type: 'join', code: CODE, name: 'Ana' }, map).outbound)
    s.assignToken(p1.playerId, 'heroi')
    const andou = setTokenPosition(map, 'guarda', 330, 260)
    expect(andou.lights[0]).toMatchObject({ x: 330, y: 360 })
    const toC1 = s.broadcast(map).outbound.find((o) => o.clientId === 'c1')?.msg
    if (toC1?.type !== 'snapshot') throw new Error('esperava snapshot para c1')
    expect(toC1.map.lights).toEqual([])
    expect(JSON.stringify(toC1)).not.toContain('guarda')
    // O guarda anda dentro da zona: a tela de Ana não muda, e nada sai para ela (nem a tocha).
    const depois = s.broadcast(andou).outbound.filter((o) => o.clientId === 'c1')
    expect(depois).toEqual([])
    expect(JSON.stringify(depois)).not.toContain('guarda')
  })

  it('SEGURANÇA: NPC oculto ou secreto anda com a tocha no centro, à vista do herói — nenhum snapshot leva a tocha; a do NPC comum chega', () => {
    const s = newSession()
    // Todos na sala do herói (x < 500), em plena vista dele.
    const map: MapData = {
      ...twoRooms(),
      tokens: [
        ...twoRooms().tokens,
        { ...token('fantasma', 250, 300), hidden: true },
        { ...token('assassino', 300, 300), secret: true },
        token('guia', 350, 300),
      ],
      lights: [
        { id: 'tocha-do-fantasma', x: 250, y: 300, radius: 80, color: '#f00', intensity: 1, attachedTokenId: 'fantasma' },
        { id: 'tocha-do-assassino', x: 300, y: 300, radius: 80, color: '#f00', intensity: 1, attachedTokenId: 'assassino' },
        { id: 'tocha-do-guia', x: 350, y: 300, radius: 80, color: '#f00', intensity: 1, attachedTokenId: 'guia' },
      ],
    }
    const p1 = welcomeOf(s.handleMessage('c1', { type: 'join', code: CODE, name: 'Ana' }, map).outbound)
    s.assignToken(p1.playerId, 'heroi')
    const andou = setTokenPosition(setTokenPosition(setTokenPosition(map, 'fantasma', 250, 360), 'assassino', 300, 360), 'guia', 350, 360)
    // No mapa do mestre as três tochas andaram: é esse passo que vazaria.
    expect(andou.lights.map((l) => l.y)).toEqual([360, 360, 360])
    for (const mapa of [map, andou]) {
      const toC1 = s.broadcast(mapa).outbound.find((o) => o.clientId === 'c1')?.msg
      if (toC1?.type !== 'snapshot') throw new Error('esperava snapshot para c1')
      // Controle: a tocha do NPC que o mestre NÃO esconde chega, com o vínculo.
      expect(toC1.map.lights.map((l) => l.id)).toEqual(['tocha-do-guia'])
      expect(toC1.map.lights[0]).toMatchObject({ x: 350, attachedTokenId: 'guia' })
      const json = JSON.stringify(toC1)
      for (const vazado of ['fantasma', 'assassino', '"x":250', '"x":300']) expect(json).not.toContain(vazado)
    }
  })

  it('move atravessando parede é rejeitado com wall', () => {
    const s = newSession()
    const map = twoRooms()
    const p1 = welcomeOf(s.handleMessage('c1', { type: 'join', code: CODE, name: 'Ana' }, map).outbound)
    s.assignToken(p1.playerId, 'heroi')
    const r = s.handleMessage('c1', { type: 'token.move', reqId: 'r3', tokenId: 'heroi', x: 700, y: 200 }, map)
    expect(r.outbound[0]?.msg).toEqual({ type: 'token.move.rejected', reqId: 'r3', reason: 'wall' })
  })

  it('resume após disconnect reassume o playerId e manda snapshot se já tinha token', () => {
    const s = newSession()
    const map = twoRooms()
    const p1 = welcomeOf(s.handleMessage('c1', { type: 'join', code: CODE, name: 'Ana' }, map).outbound)
    s.assignToken(p1.playerId, 'heroi')
    s.disconnect('c1')
    expect(s.listPlayers()[0]).toMatchObject({ connected: false, clientId: null })

    const r = s.handleMessage('c7', { type: 'join', code: CODE, name: 'Ana', resume: p1.resumeToken }, map)
    expect(welcomeOf(r.outbound)).toEqual(p1)
    expect(r.outbound.map((o) => o.msg.type)).toEqual(['welcome', 'snapshot'])
    expect(s.listPlayers()).toMatchObject([{ clientId: 'c7', playerId: p1.playerId, status: 'playing' }])
    // A conexão antiga não fala mais por esse jogador.
    expect(s.handleMessage('c1', { type: 'token.move', reqId: 'x', tokenId: 'heroi', x: 1, y: 1 }, map).outbound[0]?.msg).toEqual({
      type: 'error',
      reason: 'not_joined',
    })
  })

  it('resume com token desconhecido cria jogador novo aguardando', () => {
    const s = newSession()
    const r = s.handleMessage('c1', { type: 'join', code: CODE, name: 'Ana', resume: 'inexistente' }, twoRooms())
    expect(r.outbound.map((o) => o.msg.type)).toEqual(['welcome', 'lobby.waiting'])
  })

  it('kick gera kicked, remove o jogador e invalida o resume', () => {
    const s = newSession()
    const map = twoRooms()
    const p1 = welcomeOf(s.handleMessage('c1', { type: 'join', code: CODE, name: 'Ana' }, map).outbound)
    s.assignToken(p1.playerId, 'heroi')
    expect(s.kick('c1').outbound).toEqual([{ clientId: 'c1', msg: { type: 'kicked' } }])
    expect(s.listPlayers()).toEqual([])
    const r = s.handleMessage('c2', { type: 'join', code: CODE, name: 'Ana', resume: p1.resumeToken }, map)
    expect(welcomeOf(r.outbound).playerId).not.toBe(p1.playerId)
    expect(s.kick('desconhecido').outbound).toEqual([])
  })

  it('closeRoom avisa room.closed a todo jogador CONECTADO (jogando ou aguardando), antes de o mestre derrubar a sala', () => {
    const s = newSession()
    const map = twoRooms()
    const p1 = welcomeOf(s.handleMessage('c1', { type: 'join', code: CODE, name: 'Ana' }, map).outbound)
    welcomeOf(s.handleMessage('c2', { type: 'join', code: CODE, name: 'Bia' }, map).outbound)
    welcomeOf(s.handleMessage('c3', { type: 'join', code: CODE, name: 'Caio' }, map).outbound)
    s.assignToken(p1.playerId, 'heroi')
    s.disconnect('c3') // caiu antes: não tem para onde enviar
    expect(s.closeRoom().outbound).toEqual([
      { clientId: 'c1', msg: { type: 'room.closed' } },
      { clientId: 'c2', msg: { type: 'room.closed' } },
    ])
  })

  it('assignToken tira o token do dono anterior; unassign volta a aguardando', () => {
    const s = newSession()
    const map = twoRooms()
    const p1 = welcomeOf(s.handleMessage('c1', { type: 'join', code: CODE, name: 'Ana' }, map).outbound)
    const p2 = welcomeOf(s.handleMessage('c2', { type: 'join', code: CODE, name: 'Bia' }, map).outbound)
    s.assignToken(p1.playerId, 'heroi')
    s.assignToken(p2.playerId, 'heroi')
    expect(s.listPlayers().map((p) => p.tokenIds)).toEqual([[], ['heroi']])
    s.unassignToken(p2.playerId, 'heroi')
    expect(s.listPlayers().map((p) => p.status)).toEqual(['waiting', 'waiting'])
  })

  describe('explorado', () => {
    const SMALL_RADIUS = 150

    function smallSession() {
      return createHostSession({ code: CODE, visionRadius: SMALL_RADIUS, now: () => 0, randomId: sequentialIds() })
    }

    /** Sala da esquerda com uma região pequena perto do ponto inicial do herói. */
    function mapAt(heroX: number, heroY: number, patch: Partial<MapData> = {}): MapData {
      const base = twoRooms()
      return {
        ...base,
        tokens: [token('heroi', heroX, heroY), token('ladino', 800, 200)],
        regions: [
          { id: 'sala-a', points: [{ x: 150, y: 150 }, { x: 250, y: 150 }, { x: 250, y: 250 }, { x: 150, y: 250 }], tag: '', fillColor: '#3a3', fillPattern: 'solid', data: {} },
        ],
        ...patch,
      }
    }

    function snapshotTo(result: { outbound: { clientId: string; msg: HostMessage }[] }, clientId: string) {
      const msg = result.outbound.find((o) => o.clientId === clientId && o.msg.type === 'snapshot')?.msg
      if (msg?.type !== 'snapshot') throw new Error(`esperava snapshot para ${clientId}`)
      const explored = decodeExploration(msg.explored)
      if (explored === null) throw new Error('explored inválido')
      return { msg, explored }
    }

    function joinPlaying(s: ReturnType<typeof smallSession>, clientId: string, map: MapData) {
      const p = welcomeOf(s.handleMessage(clientId, { type: 'join', code: CODE, name: 'Ana' }, map).outbound)
      s.assignToken(p.playerId, 'heroi')
      return p
    }

    it('acumula entre broadcasts quando o token anda, e a sala vista continua no payload', () => {
      const s = smallSession()
      joinPlaying(s, 'c1', mapAt(200, 200))
      const first = snapshotTo(s.broadcast(mapAt(200, 200)), 'c1')
      const firstCount = countExploredCells(first.explored)
      expect(firstCount).toBeGreaterThan(0)
      expect(isPointExplored(first.explored, { x: 200, y: 200 })).toBe(true)
      expect(first.msg.map.regions.map((r) => r.id)).toEqual(['sala-a'])

      const second = snapshotTo(s.broadcast(mapAt(200, 800)), 'c1')
      expect(countExploredCells(second.explored)).toBeGreaterThan(firstCount)
      expect(isPointExplored(second.explored, { x: 200, y: 200 })).toBe(true)
      expect(isPointExplored(second.explored, { x: 200, y: 800 })).toBe(true)
      // Fora da visão atual, mas explorada antes: a planta segue.
      expect(second.msg.map.regions.map((r) => r.id)).toEqual(['sala-a'])
    })

    it('snapshot marca a visão atual antes de enviar (primeiro envio já traz a área vista)', () => {
      const s = smallSession()
      joinPlaying(s, 'c1', mapAt(200, 200))
      const { explored } = snapshotTo(s.broadcast(mapAt(200, 200)), 'c1')
      expect(isPointExplored(explored, { x: 200, y: 800 })).toBe(false)
      expect(isPointExplored(explored, { x: 800, y: 200 })).toBe(false)
    })

    // N3 (caça de 12/11/2026, `873686fc`): a visão passa pela sala secreta FECHADA como por chão vazio, e a memória
    // passou a lembrá-la igual (antes a célula que tocava a sala ficava de fora: um buraco preto com o formato dela).
    // A invariante agora: o explorado e o pacote são os da MESMA cena sem a sala (e sem o que mora nela).
    it('SEGURANÇA: a visão sobre a sala secreta fechada deixa o explorado e o pacote iguais aos da cena sem a sala', () => {
      const secret = { id: 'sala-secreta', points: [{ x: 230, y: 180 }, { x: 330, y: 180 }, { x: 330, y: 280 }, { x: 230, y: 280 }], tag: '', fillColor: '#000', fillPattern: 'solid' as const, data: {}, room: { shape: 'rect' as const, name: 'nome-da-secreta' }, secret: true }
      const bau = { id: 'bau-da-secreta', src: '', x: 280, y: 230, width: 20, height: 20, linkedMapPath: null }
      const s = smallSession()
      const map = mapAt(200, 200, { regions: [secret], props: [bau] })
      joinPlaying(s, 'c1', map)
      const { explored, msg } = snapshotTo(s.broadcast(map), 'c1')
      const json = JSON.stringify(msg)
      for (const segredo of ['sala-secreta', 'nome-da-secreta', 'bau-da-secreta', 'closedSecretRooms', 'openSecretRooms']) expect(json, segredo).not.toContain(segredo)
      const semASala = smallSession()
      const mapaSemASala = mapAt(200, 200, { regions: [] })
      joinPlaying(semASala, 'c1', mapaSemASala)
      const sem = snapshotTo(semASala.broadcast(mapaSemASala), 'c1')
      expect(msg).toEqual(sem.msg)
      expect(isPointExplored(explored, { x: 150, y: 200 })).toBe(true)
    })

    it('kick zera: o jogador que volta (com outra ficha) começa sem memória', () => {
      const s = smallSession()
      joinPlaying(s, 'c1', mapAt(200, 200))
      s.broadcast(mapAt(200, 200))
      s.kick('c1')
      // MEMÓRIA POR FICHA: a do herói é do herói e fica (hostSession.memoriaPorFicha.test.ts);
      // o que o kick zera é a do JOGADOR, então ele volta com a ficha que nunca viu a sala.
      const again = welcomeOf(s.handleMessage('c2', { type: 'join', code: CODE, name: 'Ana' }, mapAt(200, 800)).outbound)
      s.assignToken(again.playerId, 'ladino')
      const { explored, msg } = snapshotTo(s.broadcast(mapAt(200, 800)), 'c2')
      expect(isPointExplored(explored, { x: 200, y: 200 })).toBe(false)
      expect(msg.map.regions).toEqual([])
    })

    it('resume mantém o explorado', () => {
      const s = smallSession()
      const p1 = joinPlaying(s, 'c1', mapAt(200, 200))
      s.broadcast(mapAt(200, 200))
      s.disconnect('c1')
      const r = s.handleMessage('c9', { type: 'join', code: CODE, name: 'Ana', resume: p1.resumeToken }, mapAt(200, 800))
      const { explored, msg } = snapshotTo(r, 'c9')
      expect(isPointExplored(explored, { x: 200, y: 200 })).toBe(true)
      expect(msg.map.regions.map((reg) => reg.id)).toEqual(['sala-a'])
    })

    // Redimensionar com a MESMA grade é o mesmo mapa aumentado: o explorado vai junto.
    it.each([
      ['width', { width: 1200 }],
      ['height', { height: 1200 }],
    ])('redimensionar (%s) com a mesma grade mantém o explorado no lugar', (_label, patch) => {
      const s = smallSession()
      joinPlaying(s, 'c1', mapAt(200, 200))
      s.broadcast(mapAt(200, 200))
      const { explored, msg } = snapshotTo(s.broadcast(mapAt(200, 800, patch)), 'c1')
      expect(isPointExplored(explored, { x: 200, y: 200 })).toBe(true)
      expect(msg.map.regions.map((reg) => reg.id)).toEqual(['sala-a'])
    })

    it.each([
      ['id', { id: 'outro' }],
      ['grid', { grid: 50 }],
    ])('troca de mapa (%s) reinicia o explorado', (_label, patch) => {
      const s = smallSession()
      joinPlaying(s, 'c1', mapAt(200, 200))
      s.broadcast(mapAt(200, 200))
      const { explored, msg } = snapshotTo(s.broadcast(mapAt(200, 800, patch)), 'c1')
      expect(isPointExplored(explored, { x: 200, y: 200 })).toBe(false)
      expect(msg.map.regions).toEqual([])
    })

    it('mapa com largura/altura em células: o explorado cobre o mundo inteiro em px', () => {
      // 20x12 células de 50 px = 1000x600 px. Tratar width como px encolhia o
      // explorado para 25x12,5 px e a sala saía do payload ao sair da visão.
      const cellsMap = (heroX: number, heroY: number): MapData =>
        mapAt(heroX, heroY, { width: 20, height: 12, grid: 50, walls: [], tokens: [token('heroi', heroX, heroY)] })
      const s = smallSession()
      joinPlaying(s, 'c1', cellsMap(200, 200))
      const first = snapshotTo(s.broadcast(cellsMap(200, 200)), 'c1')
      expect(first.explored.cols * first.explored.cell).toBeGreaterThanOrEqual(1000)
      expect(first.explored.rows * first.explored.cell).toBeGreaterThanOrEqual(600)
      expect(isPointExplored(first.explored, { x: 200, y: 200 })).toBe(true)

      const second = snapshotTo(s.broadcast(cellsMap(800, 450)), 'c1')
      expect(isPointExplored(second.explored, { x: 200, y: 200 })).toBe(true)
      expect(isPointExplored(second.explored, { x: 800, y: 450 })).toBe(true)
      expect(second.msg.map.regions.map((r) => r.id)).toEqual(['sala-a'])
    })

    it('ownTokens traz só os tokens do próprio jogador que saíram no mapa', () => {
      const s = smallSession()
      const map = mapAt(200, 200, {
        tokens: [token('heroi', 200, 200), token('ladino', 800, 200), { ...token('sombra', 210, 200), hidden: true }],
      })
      const p1 = joinPlaying(s, 'c1', map)
      const p2 = welcomeOf(s.handleMessage('c2', { type: 'join', code: CODE, name: 'Bia' }, map).outbound)
      s.assignToken(p1.playerId, 'sombra')
      s.assignToken(p2.playerId, 'ladino')
      const r = s.broadcast(map)
      expect(snapshotTo(r, 'c1').msg.ownTokens).toEqual(['heroi'])
      expect(snapshotTo(r, 'c2').msg.ownTokens).toEqual(['ladino'])
    })

    function sessionWithRadius(radius: number) {
      return createHostSession({ code: CODE, visionRadius: radius, now: () => 0, randomId: sequentialIds() })
    }

    it.each([
      // grid 20: célula mínima de 8 px, desalinhada da grade; a célula [256, 264] cobre a parede em x=260.
      ['grid 20, célula 8', { cells: 30, grid: 20, wallX: 260, vertexX: 257, heroX: 400, heroY: 300, radius: 300 }],
      // grid 70 em 1500x1500 células: a célula dobra até 140 px; [1400, 1540] cobre a parede em x=1440.
      ['grid 70, célula 140', { cells: 1500, grid: 70, wallX: 1440, vertexX: 1400, heroX: 1700, heroY: 1500, radius: 400 }],
    ])('SEGURANÇA: célula de explorado não atravessa parede (%s)', (_label, c) => {
      const worldH = c.cells * c.grid
      const map: MapData = {
        ...createEmptyMap('m-parede', 'M', c.cells, c.cells, c.grid),
        walls: [wall('parede', c.wallX, 0, c.wallX, worldH)],
        tokens: [token('heroi', c.heroX, c.heroY)],
        regions: [
          roomRegion('r-cofre', 'COFRE-SECRETO', [
            { x: c.vertexX, y: c.heroY - 100 },
            { x: c.vertexX - 200, y: c.heroY - 100 },
            { x: c.vertexX - 200, y: c.heroY + 100 },
            { x: c.vertexX, y: c.heroY + 100 },
          ]),
        ],
      }
      const s = sessionWithRadius(c.radius)
      joinPlaying(s, 'c1', map)
      const first = snapshotTo(s.broadcast(map), 'c1')
      expect(first.msg.map.regions).toEqual([])
      expect(isPointExplored(first.explored, { x: c.vertexX, y: c.heroY })).toBe(false)
      expect(JSON.stringify(first.msg)).not.toContain('COFRE-SECRETO')
      // O lado do herói continua sendo explorado.
      expect(isPointExplored(first.explored, { x: c.heroX, y: c.heroY })).toBe(true)
      // O segundo recorte já parte do explorado marcado. Nada chega: ele saiu
      // igual ao primeiro — se a célula tivesse vazado o cofre, a tela mudaria e sairia.
      expect(s.broadcast(map).outbound).toEqual([])
    })

    /** Taverna [300,500] e Salão [500,700] dividem a parede x=500; o herói está dentro do Salão. */
    function sharedWallMap(): MapData {
      return {
        ...createEmptyMap('m-vizinhas', 'M', 25, 25, 40),
        walls: [
          wall('topo', 300, 300, 700, 300),
          wall('base', 300, 500, 700, 500),
          wall('oeste', 300, 300, 300, 500),
          wall('leste', 700, 300, 700, 500),
          wall('divisoria', 500, 300, 500, 500),
        ],
        tokens: [token('heroi', 650, 400)],
        regions: [
          roomRegion('r-taverna', 'Taverna', [{ x: 300, y: 300 }, { x: 500, y: 300 }, { x: 500, y: 500 }, { x: 300, y: 500 }]),
          roomRegion('r-salao', 'Salao', [{ x: 500, y: 300 }, { x: 700, y: 300 }, { x: 700, y: 500 }, { x: 500, y: 500 }]),
        ],
        drawings: [
          { id: 'tapete-taverna', kind: 'rect', x: 300, y: 300, w: 200, h: 200, color: '#000', width: 2, filled: true, fillAlpha: 1 },
        ],
      }
    }

    it('SEGURANÇA: sala vizinha com parede compartilhada não é enviada nem explorada; sala com interior visível é', () => {
      const s = sessionWithRadius(RADIUS)
      const map = sharedWallMap()
      joinPlaying(s, 'c1', map)
      const { msg, explored } = snapshotTo(s.broadcast(map), 'c1')
      expect(msg.map.regions.map((r) => r.id)).toEqual(['r-salao'])
      const json = JSON.stringify(msg.map)
      expect(json).not.toContain('Taverna')
      expect(json).not.toContain('tapete-taverna')
      expect(isPointExplored(explored, { x: 495, y: 400 })).toBe(false)
      expect(isPointExplored(explored, { x: 600, y: 400 })).toBe(true)
      // Segundo recorte, já com o explorado marcado: sai igual ao primeiro, então nada chega.
      expect(s.broadcast(map).outbound).toEqual([])
    })

    it('SEGURANÇA: porta explorada fora da visão manda o último estado visto; ao voltar a ver, o real', () => {
      const s = sessionWithRadius(SMALL_RADIUS)
      const closed = { open: false, locked: false, kind: 'normal' as const }
      // Aberta e destrancada: aberta e trancada sai fechada em todo caminho
      // (fogFilter.portaAbertaTrancada.test.ts), e aqui o que se prova é outra
      // coisa, a lembrança contra o estado real.
      const opened = { open: true, locked: false, kind: 'normal' as const }
      const at = (heroY: number, door: Wall['door']): MapData => ({
        ...createEmptyMap('m-porta', 'M', 25, 25, 40),
        walls: [wall('porta', 400, 500, 500, 500, door)],
        tokens: [token('heroi', 450, heroY)],
      })
      joinPlaying(s, 'c1', at(420, closed))
      const doorOf = (msg: HostMessage) => (msg.type === 'snapshot' ? msg.map.walls.find((w) => w.id === 'porta')?.door : undefined)

      expect(doorOf(snapshotTo(s.broadcast(at(420, closed)), 'c1').msg)).toEqual(closed)
      // Herói longe (a 400 px, raio 150): o mestre abre a porta.
      const away = snapshotTo(s.broadcast(at(100, opened)), 'c1').msg
      expect(doorOf(away)).toEqual(closed)
      expect(JSON.stringify(away)).not.toContain('"open":true')
      // De volta perto da porta: o estado real aparece — aberta.
      const back = snapshotTo(s.broadcast(at(420, opened)), 'c1').msg
      expect(doorOf(back)).toEqual(opened)
      // Longe de novo com a porta fechada pelo mestre: fica a lembrança "aberta".
      const awayAgain = snapshotTo(s.broadcast(at(100, closed)), 'c1').msg
      expect(doorOf(awayAgain)).toEqual(opened)
    })
  })

  it('perder o último token manda lobby.waiting; ainda com token, não', () => {
    const s = newSession()
    const map = twoRooms()
    const p1 = welcomeOf(s.handleMessage('c1', { type: 'join', code: CODE, name: 'Ana' }, map).outbound)
    const p2 = welcomeOf(s.handleMessage('c2', { type: 'join', code: CODE, name: 'Bia' }, map).outbound)
    expect(s.assignToken(p1.playerId, 'heroi').outbound).toEqual([])
    expect(s.assignToken(p1.playerId, 'ladino').outbound).toEqual([])
    expect(s.unassignToken(p1.playerId, 'ladino').outbound).toEqual([])
    expect(s.unassignToken(p1.playerId, 'heroi').outbound).toEqual([{ clientId: 'c1', msg: { type: 'lobby.waiting' } }])
    // Sem token nenhum: remover de novo não reenvia.
    expect(s.unassignToken(p1.playerId, 'heroi').outbound).toEqual([])
    expect(s.unassignToken('desconhecido', 'heroi').outbound).toEqual([])

    // Token tomado por outro jogador: o dono anterior volta ao lobby.
    s.assignToken(p1.playerId, 'heroi')
    expect(s.assignToken(p2.playerId, 'heroi').outbound).toEqual([{ clientId: 'c1', msg: { type: 'lobby.waiting' } }])

    // Desconectado não recebe nada (o resume entrega o estado certo).
    s.disconnect('c2')
    expect(s.unassignToken(p2.playerId, 'heroi').outbound).toEqual([])
  })
})

describe('hostSession: sinal do jogador', () => {
  const WORLD = 1000 * 40

  /** Ana (heroi, lado esquerdo) e Bia (ladino, lado direito) jogando; Caio aguardando. Relógio controlado. */
  function signalSetup() {
    let clock = 0
    const s = createHostSession({ code: CODE, visionRadius: RADIUS, now: () => clock, randomId: sequentialIds() })
    const map = twoRooms()
    const ana = welcomeOf(s.handleMessage('c1', { type: 'join', code: CODE, name: 'Ana' }, map).outbound)
    const bia = welcomeOf(s.handleMessage('c2', { type: 'join', code: CODE, name: 'Bia' }, map).outbound)
    s.handleMessage('c3', { type: 'join', code: CODE, name: 'Caio' }, map)
    s.assignToken(ana.playerId, 'heroi')
    s.assignToken(bia.playerId, 'ladino')
    s.broadcast(map)
    return {
      s,
      map,
      ana,
      advance: (ms: number) => {
        clock += ms
      },
    }
  }

  const toClient = (result: HostResult, clientId: string) => result.outbound.filter((o) => o.clientId === clientId)

  it('de quem não entrou devolve not_joined; de quem aguarda ou fora do mapa é descartado sem gastar o limite', () => {
    const t = signalSetup()
    expect(t.s.handleMessage('cx', { type: 'signal', x: 10, y: 10 }, t.map)).toEqual({ outbound: [{ clientId: 'cx', msg: { type: 'error', reason: 'not_joined' } }] })
    expect(t.s.handleMessage('c3', { type: 'signal', x: 10, y: 10 }, t.map)).toEqual({ outbound: [] })
    expect(t.s.handleMessage('c1', { type: 'signal', x: -1, y: 10 }, t.map)).toEqual({ outbound: [] })
    expect(t.s.handleMessage('c1', { type: 'signal', x: 10, y: WORLD + 1 }, t.map)).toEqual({ outbound: [] })
    expect(t.s.handleMessage('c1', { type: 'signal', x: 'a', y: 10 }, t.map).outbound).toEqual([
      { clientId: 'c1', msg: { type: 'error', reason: 'invalid_message' } },
    ])
    expect(t.s.handleMessage('c1', { type: 'signal', x: 300, y: 300 }, t.map).signal).toBeDefined()
  })

  it('segurança: outro jogador só recebe o sinal num ponto que ele vê (JSON do payload)', () => {
    const t = signalSetup()
    const color = signalColor(t.ana.playerId)
    // Ana sinaliza no lado dela; a Bia está atrás da parede e nunca viu esse lado.
    const hidden = t.s.handleMessage('c1', { type: 'signal', x: 300, y: 300 }, t.map)
    expect(hidden.signal).toEqual({ playerId: t.ana.playerId, name: 'Ana', tokenName: 'nome-heroi', color, x: 300, y: 300 })
    // Ficha sem cor: o sinal sai no cinza neutro, o mesmo em que a mesa vê a ficha.
    const fromToken = { from: 'nome-heroi', color: SIGNAL_NEUTRAL_COLOR }
    // Ninguém mais recebeu: o eco de Ana avisa (sai tracejado na tela dela).
    expect(toClient(hidden, 'c1')).toEqual([{ clientId: 'c1', msg: { type: 'signal', x: 300, y: 300, ...fromToken, unheard: true } }])
    expect(JSON.stringify(toClient(hidden, 'c2'))).toBe('[]')
    expect(JSON.stringify(hidden.outbound)).not.toContain('"c2"')
    expect(toClient(hidden, 'c3')).toEqual([])

    // Controle positivo: no lado que a Bia vê, ela recebe (e o Caio, aguardando, não).
    // A ficha da Ana está atrás da parede, fora do recorte da Bia: o sinal chega sem nome.
    t.advance(SIGNAL_MIN_INTERVAL_MS)
    const seen = t.s.handleMessage('c1', { type: 'signal', x: 800, y: 300 }, t.map)
    expect(toClient(seen, 'c2')).toEqual([{ clientId: 'c2', msg: { type: 'signal', x: 800, y: 300, from: '', color: SIGNAL_NEUTRAL_COLOR } }])
    expect(toClient(seen, 'c3')).toEqual([])
  })

  describe('segurança: o sinal só leva o nome da ficha que chega a quem recebe', () => {
    it('ficha da Ana dentro de zona oculta, mais perto do ponto: continua à vista da Bia (0.6.39), e o sinal leva o nome dela', () => {
      const t = signalSetup()
      // 'Corvo' é da Ana e não está oculta: a zona só esconde o que é do mestre.
      const corvo: Token = { id: 'corvo', characterId: null, name: 'Corvo', x: 860, y: 500, size: 1, image: null, color: '#123456' }
      const map: MapData = {
        ...t.map,
        tokens: [...t.map.tokens, corvo],
        concealZones: [{ id: 'z', name: 'cofre', revealed: false, points: [{ x: 820, y: 450 }, { x: 900, y: 450 }, { x: 900, y: 550 }, { x: 820, y: 550 }] }],
      }
      t.s.assignToken(t.ana.playerId, 'corvo')
      t.s.broadcast(map)
      const r = t.s.handleMessage('c1', { type: 'signal', x: 800, y: 400 }, map)
      expect(toClient(r, 'c2')).toEqual([{ clientId: 'c2', msg: { type: 'signal', x: 800, y: 400, from: 'Corvo', color: '#123456' } }])
      expect(JSON.stringify(toClient(r, 'c2'))).not.toContain('cofre')
      // A dona lê a própria ficha; o mestre também.
      expect(toClient(r, 'c1')[0]?.msg).toMatchObject({ type: 'signal', from: 'Corvo', color: '#123456' })
      expect(r.signal?.tokenName).toBe('Corvo')
    })

    it('ficha da Ana que chega à Bia como vulto (longe dela): o sinal sai sem nome e no cinza neutro', () => {
      const t = signalSetup()
      // Sem a parede, a Bia vê a ficha da Ana a 600 px: dentro da visão, longe demais para o nome.
      const map: MapData = { ...t.map, walls: [], tokens: t.map.tokens.map((tk) => (tk.id === 'heroi' ? { ...tk, name: 'Contínua do 9', color: '#aa3322' } : tk)) }
      t.s.broadcast(map)
      const r = t.s.handleMessage('c1', { type: 'signal', x: 800, y: 300 }, map)
      expect(toClient(r, 'c2')).toEqual([{ clientId: 'c2', msg: { type: 'signal', x: 800, y: 300, from: '', color: SIGNAL_NEUTRAL_COLOR } }])
      expect(JSON.stringify(toClient(r, 'c2'))).not.toContain('Contínua')
    })
  })

  describe('disfarce: o sinal sai com o nome e a cor da ficha, nunca com os da jogadora', () => {
    /**
     * O mesmo setup, com as fichas da Ana trocadas por `heroi`, sem a parede e
     * com a Bia perto da ficha da Ana: ela a vê de perto, com nome e cor.
     */
    function disguisedSetup(heroi: Partial<Token>, extra: Token[] = []) {
      const t = signalSetup()
      const withHeroi = t.map.tokens.map((tk) => (tk.id === 'heroi' ? { ...tk, ...heroi } : tk))
      const map: MapData = {
        ...t.map,
        walls: [],
        tokens: [...withHeroi.map((tk) => (tk.id === 'ladino' ? { ...tk, x: 400, y: 200 } : tk)), ...extra],
      }
      t.s.broadcast(map)
      return { ...t, map }
    }

    it('a Bia lê "Contínua do 9" na cor da ficha; nem "Ana" nem a cor fixa da Ana chegam a ela', () => {
      const t = disguisedSetup({ name: 'Contínua do 9', color: '#aa3322' })
      const r = t.s.handleMessage('c1', { type: 'signal', x: 800, y: 300 }, t.map)
      expect(toClient(r, 'c2')).toEqual([{ clientId: 'c2', msg: { type: 'signal', x: 800, y: 300, from: 'Contínua do 9', color: '#aa3322' } }])
      const toBia = JSON.stringify(toClient(r, 'c2'))
      expect(toBia).not.toContain('Ana')
      expect(toBia).not.toContain(signalColor(t.ana.playerId))
      // O mestre continua vendo a jogadora real, e a ficha junto — na cor da
      // FICHA dela (SINAL NA COR DA FICHA: a do laser e da marca; sem cor, a fixa).
      expect(r.signal).toEqual({ playerId: t.ana.playerId, name: 'Ana', tokenName: 'Contínua do 9', color: '#aa3322', x: 800, y: 300 })
    })

    it('com "Nome para os jogadores", a Bia não lê nem a máscara (só jogador sinaliza); a Ana (dona) lê o nome real da ficha', () => {
      const t = disguisedSetup({ name: 'Duda de verdade', publicName: 'Mensageiro' })
      const r = t.s.handleMessage('c1', { type: 'signal', x: 800, y: 300 }, t.map)
      expect(toClient(r, 'c2')[0]?.msg).toMatchObject({ type: 'signal', from: '', color: SIGNAL_NEUTRAL_COLOR })
      expect(JSON.stringify(toClient(r, 'c2'))).not.toContain('Mensageiro')
      expect(JSON.stringify(toClient(r, 'c2'))).not.toContain('verdade')
      expect(toClient(r, 'c1')[0]?.msg).toMatchObject({ type: 'signal', from: 'Duda de verdade' })
      expect(r.signal?.tokenName).toBe('Duda de verdade')
    })

    it('com duas fichas, vale a mais perto do ponto do sinal', () => {
      const cao: Token = { id: 'cao', characterId: null, name: 'Cão de caça', x: 450, y: 300, size: 1, image: null, color: '#22aa33' }
      const t = disguisedSetup({ name: 'Contínua do 9', color: '#aa3322' }, [cao])
      t.s.assignToken(t.ana.playerId, 'cao')
      t.s.broadcast(t.map)
      const r = t.s.handleMessage('c1', { type: 'signal', x: 800, y: 300 }, t.map)
      expect(toClient(r, 'c2')[0]?.msg).toMatchObject({ type: 'signal', from: 'Cão de caça', color: '#22aa33' })
      expect(JSON.stringify(toClient(r, 'c2'))).not.toContain('Contínua')
    })

    it('segurança: ficha dela que o mestre ocultou, mais perto do ponto, não dá nome nem cor ao eco da própria Ana', () => {
      // 'gemeo' é da Ana, mas o mestre a guarda (hidden) para uma revelação: o recorte nunca a manda nem à dona.
      const gemeo: Token = { id: 'gemeo', characterId: null, name: 'Lobisomem', x: 450, y: 300, size: 1, image: null, color: '#7a1f1f', hidden: true }
      const t = disguisedSetup({ name: 'Contínua do 9', color: '#aa3322' }, [gemeo])
      t.s.assignToken(t.ana.playerId, 'gemeo')
      t.s.broadcast(t.map)
      const r = t.s.handleMessage('c1', { type: 'signal', x: 450, y: 300 }, t.map)
      expect(toClient(r, 'c1')).toEqual([{ clientId: 'c1', msg: { type: 'signal', x: 450, y: 300, from: 'Contínua do 9', color: '#aa3322' } }])
      expect(JSON.stringify(r.outbound)).not.toContain('Lobisomem')
      expect(JSON.stringify(r.outbound)).not.toContain('#7a1f1f')
      // O mestre lê a ficha que a mesa conhece, não a que ele mesmo escondeu.
      expect(r.signal?.tokenName).toBe('Contínua do 9')
    })

    it('segurança: com a camada Fichas escondida, o eco da Ana sai sem nome de ficha nenhuma', () => {
      const t = disguisedSetup({ name: 'Contínua do 9', color: '#aa3322' })
      const map: MapData = { ...t.map, hiddenLayers: ['tokens'] }
      const r = t.s.handleMessage('c1', { type: 'signal', x: 300, y: 300 }, map)
      expect(toClient(r, 'c1')).toEqual([{ clientId: 'c1', msg: { type: 'signal', x: 300, y: 300, from: '', color: SIGNAL_NEUTRAL_COLOR } }])
      expect(JSON.stringify(r.outbound)).not.toContain('Contínua')
      expect(r.signal?.tokenName).toBeUndefined()
      expect(r.signal?.name).toBe('Ana')
    })
  })

  it('ponto explorado fora da visão atual também é repassado', () => {
    const t = signalSetup()
    // Bia passa pelo lado esquerdo e volta: (300,300) sai da visão, mas fica explorado.
    t.s.broadcast({ ...t.map, tokens: t.map.tokens.map((tk) => (tk.id === 'ladino' ? { ...tk, x: 200, y: 600 } : tk)) })
    t.s.broadcast(t.map)
    const r = t.s.handleMessage('c1', { type: 'signal', x: 300, y: 300 }, t.map)
    expect(toClient(r, 'c2')).toEqual([{ clientId: 'c2', msg: expect.objectContaining({ type: 'signal', x: 300, y: 300 }) }])
  })

  it('segurança: ponto dentro de zona oculta ativa é repassado a quem vê o lugar, igual à revelada (calar diria que há algo ali)', () => {
    const t = signalSetup()
    const withZone = (revealed: boolean): MapData => ({
      ...t.map,
      concealZones: [{ id: 'z', name: 'cofre', revealed, points: [{ x: 700, y: 200 }, { x: 900, y: 200 }, { x: 900, y: 400 }, { x: 700, y: 400 }] }],
    })
    const hidden = t.s.handleMessage('c1', { type: 'signal', x: 800, y: 300 }, withZone(false))
    expect(toClient(hidden, 'c2')).toHaveLength(1)
    expect(JSON.stringify(hidden.outbound)).not.toContain('cofre')
    expect(toClient(hidden, 'c1')).toHaveLength(1)
    expect(hidden.signal).toBeDefined()

    t.advance(SIGNAL_MIN_INTERVAL_MS)
    expect(toClient(t.s.handleMessage('c1', { type: 'signal', x: 800, y: 300 }, withZone(true)), 'c2')).toHaveLength(1)
  })

  it('segurança: ponto dentro de sala secreta que ninguém descobriu é repassado como em qualquer chão (o sinal que some só ali a denunciaria)', () => {
    const t = signalSetup()
    const square = [{ x: 700, y: 200 }, { x: 900, y: 200 }, { x: 900, y: 400 }, { x: 700, y: 400 }]
    const withRoom = (secret: boolean): MapData => ({ ...t.map, regions: [{ ...roomRegion('cofre', 'Cofre', square), secret }] })
    const hidden = t.s.handleMessage('c1', { type: 'signal', x: 800, y: 300 }, withRoom(true))
    expect(toClient(hidden, 'c2')).toHaveLength(1)
    expect(JSON.stringify(hidden.outbound)).not.toContain('Cofre')
    expect(hidden.signal).toBeDefined()

    t.advance(SIGNAL_MIN_INTERVAL_MS)
    expect(t.s.handleMessage('c1', { type: 'signal', x: 800, y: 300 }, withRoom(false)).outbound).toEqual(hidden.outbound)
  })

  it('segurança: nome repetido de outro jogador ganha sufixo; o sinal não se passa pelo outro; resume mantém o nome', () => {
    const s = newSession()
    const map = twoRooms()
    const ana = welcomeOf(s.handleMessage('c1', { type: 'join', code: CODE, name: 'Ana' }, map).outbound)
    const impostor = welcomeOf(s.handleMessage('c2', { type: 'join', code: CODE, name: ' A NA ' }, map).outbound)
    s.handleMessage('c3', { type: 'join', code: CODE, name: 'ana' }, map)
    expect(s.listPlayers().map((p) => p.name)).toEqual(['Ana', 'A NA (2)', 'ana (3)'])
    s.assignToken(impostor.playerId, 'heroi')
    const signal = s.handleMessage('c2', { type: 'signal', x: 200, y: 200 }, map)
    // A mesa lê a ficha; o mestre lê o nome de entrada, já com o sufixo.
    expect(signal.outbound[0]?.msg).toMatchObject({ type: 'signal', from: 'nome-heroi' })
    expect(signal.signal?.name).toBe('A NA (2)')

    s.disconnect('c1')
    s.handleMessage('c9', { type: 'join', code: CODE, name: 'Ana', resume: ana.resumeToken }, map)
    expect(s.listPlayers().map((p) => p.name)).toEqual(['Ana', 'A NA (2)', 'ana (3)'])
  })

  it('sinal "audience: master" (toque longo) vai ao mestre e ao eco, e nunca aos colegas que veem o ponto', () => {
    const t = signalSetup()
    const color = signalColor(t.ana.playerId)
    // (800,300) é do lado que a Bia vê: sem o campo, ela receberia.
    const quiet = t.s.handleMessage('c1', { type: 'signal', x: 800, y: 300, audience: 'master' }, t.map)
    // O mestre lê a jogadora e a ficha dela mais perto do ponto (DISFARCE: "Ana (nome-heroi)").
    expect(quiet.signal).toEqual({ playerId: t.ana.playerId, name: 'Ana', tokenName: 'nome-heroi', color, x: 800, y: 300 })
    // O eco lê a ficha da própria Ana (DISFARCE), e sai tracejado: nenhum colega à vista dela vê o ponto (ECO DO SINAL).
    expect(toClient(quiet, 'c1')).toEqual([{ clientId: 'c1', msg: { type: 'signal', x: 800, y: 300, from: 'nome-heroi', color: SIGNAL_NEUTRAL_COLOR, unheard: true } }])
    expect(JSON.stringify(toClient(quiet, 'c2'))).toBe('[]')
  })

  it('Sinalizar logo depois do toque longo, no mesmo ponto, estende o sinal aos colegas uma vez, sem novo ping no mestre', () => {
    const t = signalSetup()
    const color = signalColor(t.ana.playerId)
    t.s.handleMessage('c1', { type: 'signal', x: 800, y: 300, audience: 'master' }, t.map)
    t.advance(SIGNAL_MIN_INTERVAL_MS - 1)
    const shared = t.s.handleMessage('c1', { type: 'signal', x: 800, y: 300 }, t.map)
    expect(shared.signal).toBeUndefined()
    expect(toClient(shared, 'c1')).toEqual([])
    // DISFARCE: a Bia lê a ficha da Ana como ela chegou a ela — atrás da parede, não chegou: sem nome, no cinza neutro.
    expect(toClient(shared, 'c2')).toEqual([{ clientId: 'c2', msg: { type: 'signal', x: 800, y: 300, from: '', color: SIGNAL_NEUTRAL_COLOR } }])
    expect(JSON.stringify(toClient(shared, 'c2'))).not.toContain('Ana')
    expect(JSON.stringify(toClient(shared, 'c2'))).not.toContain(color)
    // Uma vez só: repetir dentro do intervalo continua descartado.
    expect(t.s.handleMessage('c1', { type: 'signal', x: 800, y: 300 }, t.map)).toEqual({ outbound: [] })
  })

  it('Sinalizar no tempo de quem lê o menu (1,5 s depois do toque longo) ainda só estende: nenhum segundo ping no mestre nem eco', () => {
    const t = signalSetup()
    const color = signalColor(t.ana.playerId)
    const gesture = t.s.handleMessage('c1', { type: 'signal', x: 800, y: 300, audience: 'master' }, t.map)
    expect(gesture.signal).toEqual({ playerId: t.ana.playerId, name: 'Ana', tokenName: 'nome-heroi', color, x: 800, y: 300 })
    t.advance(1500)
    const shared = t.s.handleMessage('c1', { type: 'signal', x: 800, y: 300 }, t.map)
    expect(shared.signal).toBeUndefined()
    expect(toClient(shared, 'c1')).toEqual([])
    // DISFARCE: a Bia lê a ficha da Ana como ela chegou a ela — atrás da parede, não chegou: sem nome, no cinza neutro.
    expect(toClient(shared, 'c2')).toEqual([{ clientId: 'c2', msg: { type: 'signal', x: 800, y: 300, from: '', color: SIGNAL_NEUTRAL_COLOR } }])
    expect(JSON.stringify(toClient(shared, 'c2'))).not.toContain('Ana')
    // O repasse conta no limite: outro sinal logo depois não chega aos colegas em rajada.
    t.advance(SIGNAL_MIN_INTERVAL_MS - 1)
    expect(t.s.handleMessage('c1', { type: 'signal', x: 820, y: 300 }, t.map)).toEqual({ outbound: [] })
    // Passado o intervalo, um sinal novo volta a ser sinal novo (ping no mestre).
    t.advance(1)
    expect(t.s.handleMessage('c1', { type: 'signal', x: 820, y: 300 }, t.map).signal).toEqual({ playerId: t.ana.playerId, name: 'Ana', tokenName: 'nome-heroi', color, x: 820, y: 300 })
  })

  it('o sinal discreto não abre brecha no limite: outro ponto, ou outro discreto, dentro do intervalo é descartado', () => {
    const t = signalSetup()
    t.s.handleMessage('c1', { type: 'signal', x: 800, y: 300, audience: 'master' }, t.map)
    t.advance(SIGNAL_MIN_INTERVAL_MS - 1)
    expect(t.s.handleMessage('c1', { type: 'signal', x: 820, y: 300 }, t.map)).toEqual({ outbound: [] })
    expect(t.s.handleMessage('c1', { type: 'signal', x: 800, y: 300, audience: 'master' }, t.map)).toEqual({ outbound: [] })
    // Estender também respeita a sala secreta: o repasse segue a mesma regra do sinal comum.
    const t2 = signalSetup()
    const cantos = [{ x: 700, y: 200 }, { x: 900, y: 200 }, { x: 900, y: 400 }, { x: 700, y: 400 }]
    const cofre: MapData = {
      ...t2.map,
      regions: [{ id: 'cofre', points: cantos, tag: '', fillColor: '#654', fillPattern: 'solid', data: {}, room: { shape: 'rect', name: 'Cofre' }, secret: true }],
    }
    t2.s.handleMessage('c1', { type: 'signal', x: 800, y: 300, audience: 'master' }, cofre)
    const comum = signalSetup()
    comum.s.handleMessage('c1', { type: 'signal', x: 800, y: 300, audience: 'master' }, comum.map)
    expect(t2.s.handleMessage('c1', { type: 'signal', x: 800, y: 300 }, cofre)).toEqual(comum.s.handleMessage('c1', { type: 'signal', x: 800, y: 300 }, comum.map))
  })

  it('limita a 1 sinal por segundo por jogador, sem afetar os outros', () => {
    const t = signalSetup()
    const signal = (clientId: string) => t.s.handleMessage(clientId, { type: 'signal', x: 250, y: 250 }, t.map)
    expect(signal('c1').signal).toBeDefined()
    t.advance(SIGNAL_MIN_INTERVAL_MS - 1)
    expect(signal('c1')).toEqual({ outbound: [] })
    expect(signal('c2').signal).toBeDefined()
    t.advance(1)
    expect(signal('c1').signal).toBeDefined()
  })
})

describe('hostSession door.toggle (jogador abre porta)', () => {
  const GRID = 40
  /** Parede vertical em x=500 partida por uma porta (y 180..220), como a ferramenta Porta faz. */
  function doorMap(door: NonNullable<Wall['door']>, tokenX = 460): MapData {
    return {
      ...createEmptyMap('m', 'M', 1000, 1000, GRID),
      walls: [
        wall('acima', 500, 0, 500, 180),
        { ...wall('porta', 500, 180, 500, 220, door), blocksLight: false },
        wall('abaixo', 500, 220, 500, 1000),
      ],
      tokens: [token('heroi', tokenX, 200)],
    }
  }

  const closed = { open: false, locked: false, kind: 'normal' as const }

  /** Sessão com Ana jogando com o 'heroi' e um snapshot já enviado (a memória de visão existe). */
  function doorSetup(map: MapData) {
    let clock = 0
    const s = createHostSession({ code: CODE, visionRadius: RADIUS, now: () => clock, randomId: sequentialIds() })
    const ana = welcomeOf(s.handleMessage('c1', { type: 'join', code: CODE, name: 'Ana' }, map).outbound)
    s.assignToken(ana.playerId, 'heroi')
    s.broadcast(map)
    return { s, ana, advance: (ms: number) => void (clock += ms) }
  }

  it('porta destrancada encostada no token: abre e devolve applyDoor, sem mensagem de recusa', () => {
    const map = doorMap(closed)
    const t = doorSetup(map)
    const r = t.s.handleMessage('c1', { type: 'door.toggle', wallId: 'porta' }, map)
    expect(r.applyDoor).toEqual({ wallId: 'porta', open: true, playerId: t.ana.playerId, playerName: 'Ana' })
    expect(r.outbound).toEqual([])
  })

  it('porta aberta encostada no token: fecha', () => {
    const map = doorMap({ ...closed, open: true })
    const t = doorSetup(map)
    expect(t.s.handleMessage('c1', { type: 'door.toggle', wallId: 'porta' }, map).applyDoor).toEqual({ wallId: 'porta', open: false, playerId: t.ana.playerId, playerName: 'Ana' })
  })

  it('token longe: recusa "far" e não mexe na porta', () => {
    const map = doorMap(closed, 200)
    const t = doorSetup(map)
    const r = t.s.handleMessage('c1', { type: 'door.toggle', wallId: 'porta' }, map)
    expect(r.applyDoor).toBeUndefined()
    expect(r.outbound).toEqual([{ clientId: 'c1', msg: { type: 'door.toggle.rejected', wallId: 'porta', reason: 'far' } }])
  })

  it('porta trancada: recusa "locked" mesmo com o token encostado', () => {
    const map = doorMap({ ...closed, locked: true })
    const t = doorSetup(map)
    const r = t.s.handleMessage('c1', { type: 'door.toggle', wallId: 'porta' }, map)
    expect(r.applyDoor).toBeUndefined()
    expect(r.outbound).toEqual([{ clientId: 'c1', msg: { type: 'door.toggle.rejected', wallId: 'porta', reason: 'locked' } }])
  })

  it('porta que o jogador não vê, parede sem porta e id inexistente: todas "not_visible" (não dizem o que existe no escuro)', () => {
    const map = doorMap(closed)
    // Porta do outro lado do mapa, fora da visão do herói.
    const longe: Wall = { ...wall('longe', 40, 900, 40, 940, closed), blocksLight: false }
    const withFar: MapData = { ...map, walls: [...map.walls, longe] }
    const t = doorSetup(withFar)
    for (const wallId of ['longe', 'acima', 'nao-existe']) {
      t.advance(DOOR_TOGGLE_MIN_INTERVAL_MS)
      const r = t.s.handleMessage('c1', { type: 'door.toggle', wallId }, withFar)
      expect(r.applyDoor).toBeUndefined()
      expect(r.outbound).toEqual([{ clientId: 'c1', msg: { type: 'door.toggle.rejected', wallId, reason: 'not_visible' } }])
    }
  })

  it('de quem não entrou devolve not_joined; de quem só aguarda é descartado', () => {
    const map = doorMap(closed)
    const t = doorSetup(map)
    expect(t.s.handleMessage('cx', { type: 'door.toggle', wallId: 'porta' }, map).outbound).toEqual([
      { clientId: 'cx', msg: { type: 'error', reason: 'not_joined' } },
    ])
    t.s.handleMessage('c2', { type: 'join', code: CODE, name: 'Bia' }, map)
    expect(t.s.handleMessage('c2', { type: 'door.toggle', wallId: 'porta' }, map)).toEqual({ outbound: [] })
  })

  it('limita a 1 pedido de porta por janela por jogador', () => {
    const map = doorMap(closed)
    const t = doorSetup(map)
    expect(t.s.handleMessage('c1', { type: 'door.toggle', wallId: 'porta' }, map).applyDoor).toBeDefined()
    t.advance(DOOR_TOGGLE_MIN_INTERVAL_MS - 1)
    expect(t.s.handleMessage('c1', { type: 'door.toggle', wallId: 'porta' }, map)).toEqual({ outbound: [] })
    t.advance(1)
    expect(t.s.handleMessage('c1', { type: 'door.toggle', wallId: 'porta' }, map).applyDoor).toBeDefined()
  })

  it('wallId malformado é mensagem inválida', () => {
    const map = doorMap(closed)
    const t = doorSetup(map)
    expect(t.s.handleMessage('c1', { type: 'door.toggle', wallId: 7 }, map).outbound).toEqual([
      { clientId: 'c1', msg: { type: 'error', reason: 'invalid_message' } },
    ])
  })
})

/*
 * CADA JOGADOR NO SEU MAPA e o PEDIDO DE PASSAGEM pelo pino de viagem.
 *
 * Duas cenas do mesmo tamanho (2000 x 500 px): o Salão (aberto no editor) e a
 * Cripta (de fundo). A escada do Salão e a da Cripta são um par em mão dupla.
 * Ana joga com o 'heroi' e Bia com o 'ladino', os dois no Salão.
 */
describe('hostSession: cada jogador no seu mapa e o pedido de passagem', () => {
  const CENA_A = 'cena-salao'
  const CENA_B = 'cena-cripta'
  const NOME_A = 'Salão'
  const NOME_B = 'Cripta'
  const ALTAR = 'Altar de ossos'

  function viagem(id: string, x: number, y: number, description: string, destino: Pin['destino']): Pin {
    return { id, x, y, kind: 'viagem', description, image: null, destino }
  }

  interface Mundo {
    heroi: { cena: 'A' | 'B'; x: number; y: number }
  }

  /**
   * O mundo que o host lê: o Salão aberto, a Cripta de fundo, o herói onde `m`
   * diz. Por padrão ele está encostado na escada, na porta emparedada e no
   * alçapão (pino só atravessa de perto): as recusas abaixo são pelo pino, não
   * pela distância.
   */
  function mundo(m: Mundo = { heroi: { cena: 'A', x: 390, y: 200 } }): HostWorld {
    const heroi = token('heroi', m.heroi.x, m.heroi.y)
    const salao: MapData = {
      ...createEmptyMap('mapa-salao', 'Aventura', 40, 10, 50),
      // A ficha da Bia também encosta na escada: ela pede pelo mesmo pino.
      tokens: [...(m.heroi.cena === 'A' ? [heroi] : []), token('ladino', 450, 250)],
      pins: [
        viagem('escada-a', 400, 200, 'Escada que desce', { sceneId: CENA_B, pinId: 'escada-b' }),
        { id: 'estatua', x: 450, y: 200, kind: 'exclamacao', description: 'Estátua', image: null },
        viagem('sem-destino', 420, 250, 'Porta emparedada', null),
        viagem('orfa', 430, 150, 'Alçapão', { sceneId: CENA_B, pinId: 'nao-existe' }),
        // Longe de todo mundo (1510 px do herói, raio 700): no escuro.
        viagem('escada-longe', 1900, 250, 'Poço', { sceneId: CENA_B, pinId: 'poco-b' }),
      ],
    }
    const cripta: MapData = {
      ...createEmptyMap('mapa-cripta', NOME_B, 40, 10, 50),
      tokens: m.heroi.cena === 'B' ? [heroi] : [],
      pins: [
        viagem('escada-b', 1000, 250, 'Escada que sobe', { sceneId: CENA_A, pinId: 'escada-a' }),
        viagem('poco-b', 100, 100, 'Fundo do poço', { sceneId: CENA_A, pinId: 'escada-longe' }),
        { id: 'altar', x: 1100, y: 250, kind: 'exclamacao', description: ALTAR, image: null },
      ],
    }
    return {
      open: { sceneId: CENA_A, name: NOME_A, map: salao },
      background: [{ sceneId: CENA_B, name: NOME_B, map: cripta }],
    }
  }

  function mesa() {
    let clock = 1_000_000
    const s = createHostSession({ code: CODE, visionRadius: RADIUS, now: () => clock, randomId: sequentialIds() })
    const w = mundo()
    const ana = welcomeOf(s.handleMessage('c1', { type: 'join', code: CODE, name: 'Ana' }, w).outbound)
    const bia = welcomeOf(s.handleMessage('c2', { type: 'join', code: CODE, name: 'Bia' }, w).outbound)
    s.assignToken(ana.playerId, 'heroi')
    s.assignToken(bia.playerId, 'ladino')
    s.broadcast(w)
    return {
      s,
      w,
      ana,
      bia,
      advance: (ms: number) => {
        clock += ms
      },
      pedir: (pinId: string, world: HostWorld = w, clientId = 'c1') => s.handleMessage(clientId, { type: 'pin.travel.request', pinId }, world),
    }
  }

  function recusa(r: HostResult): string | null {
    const msg = r.outbound[0]?.msg
    return msg?.type === 'pin.travel.rejected' ? msg.reason : null
  }

  function snapshotDe(r: HostResult, clientId: string) {
    // Quem mudou de cena sem passar pela sessão recebe antes o `scene.changed`.
    const msg = r.outbound.find((o) => o.clientId === clientId && o.msg.type === 'snapshot')?.msg
    if (msg?.type !== 'snapshot') throw new Error(`esperava snapshot para ${clientId}`)
    return msg
  }

  it('pedido válido vai ao mestre com o nome do pino e da cena; o jogador não recebe nada', () => {
    const t = mesa()
    const r = t.pedir('escada-a')
    expect(r.outbound).toEqual([])
    expect(r.travelRequest).toEqual({
      requestId: expect.any(String),
      playerId: t.ana.playerId,
      playerName: 'Ana',
      pinLabel: 'Escada que desce',
      toSceneId: CENA_B,
      toSceneName: NOME_B,
    })
  })

  it('recusa: pino que não existe na cena do jogador', () => {
    const t = mesa()
    const r = t.pedir('nao-existe')
    expect(recusa(r)).toBe('unavailable')
    expect(r.travelRequest).toBeUndefined()
  })

  it('SEGURANÇA — recusa: pino de viagem ligado, mas no escuro para o jogador (névoa)', () => {
    const t = mesa()
    // Mesmo pino, mesmo par: a ÚNICA diferença é o jogador não o ver.
    expect(recusa(t.pedir('escada-longe'))).toBe('unavailable')
    // Controle positivo: com o herói perto do poço, o mesmo pedido vale.
    const perto = mundo({ heroi: { cena: 'A', x: 1850, y: 250 } })
    t.s.broadcast(perto)
    t.advance(TRAVEL_REQUEST_MIN_INTERVAL_MS)
    expect(t.pedir('escada-longe', perto).travelRequest?.pinLabel).toBe('Poço')
  })

  it('recusa: pino que não é de viagem', () => {
    const t = mesa()
    expect(recusa(t.pedir('estatua'))).toBe('unavailable')
  })

  it('recusa: pino de viagem sem destino', () => {
    const t = mesa()
    expect(recusa(t.pedir('sem-destino'))).toBe('unavailable')
  })

  it('recusa: o par do destino não existe', () => {
    const t = mesa()
    expect(recusa(t.pedir('orfa'))).toBe('unavailable')
  })

  it('recusa: jogador sem token na cena do pino (o dele está na Cripta) e jogador sem token nenhum', () => {
    const t = mesa()
    const naCripta = mundo({ heroi: { cena: 'B', x: 1000, y: 250 } })
    t.s.broadcast(naCripta)
    // A escada do Salão não está na cena da Ana: ela está na Cripta.
    expect(recusa(t.pedir('escada-a', naCripta))).toBe('unavailable')
    t.s.unassignToken(t.bia.playerId, 'ladino')
    expect(recusa(t.pedir('escada-a', t.w, 'c2'))).toBe('unavailable')
  })

  it('recusa: segundo pedido enquanto o primeiro espera o mestre', () => {
    const t = mesa()
    expect(t.pedir('escada-a').travelRequest).toBeDefined()
    t.advance(TRAVEL_REQUEST_MIN_INTERVAL_MS)
    expect(recusa(t.pedir('escada-a'))).toBe('pending')
  })

  it('recusa: pedido repetido pelo mesmo pino dentro do intervalo mínimo, e vale de novo depois dele', () => {
    const t = mesa()
    const primeiro = t.pedir('escada-a').travelRequest
    if (primeiro === undefined) throw new Error('o primeiro pedido deveria valer')
    t.s.denyTravel(primeiro.requestId)
    // Passou o limite do jogador, mas não o do pino: ainda cedo para ESTE pino.
    t.advance(TRAVEL_REQUEST_PLAYER_MIN_INTERVAL_MS)
    expect(recusa(t.pedir('escada-a'))).toBe('too_soon')
    // Completa o intervalo do pino (e mais um intervalo do jogador desde a tentativa): vale.
    t.advance(TRAVEL_REQUEST_MIN_INTERVAL_MS - TRAVEL_REQUEST_PLAYER_MIN_INTERVAL_MS)
    expect(t.pedir('escada-a').travelRequest).toBeDefined()
  })

  it('mensagem de forma errada é recusada como inválida, sem derrubar nada', () => {
    const t = mesa()
    for (const msg of [{ type: 'pin.travel.request' }, { type: 'pin.travel.request', pinId: 7 }, { type: 'pin.travel.request', pinId: '' }, { type: 'pin.travel.request', pinId: 'x'.repeat(65) }]) {
      expect(t.s.handleMessage('c1', msg, t.w).outbound).toEqual([{ clientId: 'c1', msg: { type: 'error', reason: 'invalid_message' } }])
    }
    expect(t.pedir('escada-a').travelRequest).toBeDefined()
  })

  it('"Não": pin.travel.denied só para quem pediu; decidir de novo não faz nada', () => {
    const t = mesa()
    const pedido = t.pedir('escada-a').travelRequest
    if (pedido === undefined) throw new Error('pedido deveria valer')
    expect(t.s.denyTravel(pedido.requestId).outbound).toEqual([{ clientId: 'c1', msg: { type: 'pin.travel.denied' } }])
    expect(t.s.isTravelPending(pedido.requestId)).toBe(false)
    expect(t.s.approveTravel(pedido.requestId, t.w)).toEqual({ outbound: [] })
  })

  it('listPlayers marca quem tem pedido esperando, e a marca some ao decidir ou ao cair a conexão', () => {
    const pendentes = (t: ReturnType<typeof mesa>) => t.s.listPlayers(t.w).filter((p) => p.travelPending === true).map((p) => p.clientId)
    const t = mesa()
    expect(pendentes(t)).toEqual([])
    const pedido = t.pedir('escada-a').travelRequest
    if (pedido === undefined) throw new Error('pedido deveria valer')
    expect(pendentes(t)).toEqual(['c1'])
    t.s.denyTravel(pedido.requestId)
    expect(pendentes(t)).toEqual([])

    const outra = mesa()
    if (outra.pedir('escada-a').travelRequest === undefined) throw new Error('pedido deveria valer')
    outra.s.disconnect('c1')
    expect(pendentes(outra)).toEqual([])
  })

  it('quem sai da sala com pedido pendente: o pedido morre e "Deixar ir" fica inofensivo', () => {
    const t = mesa()
    const pedido = t.pedir('escada-a').travelRequest
    if (pedido === undefined) throw new Error('pedido deveria valer')
    t.s.disconnect('c1')
    expect(t.s.isTravelPending(pedido.requestId)).toBe(false)
    expect(t.s.approveTravel(pedido.requestId, t.w)).toEqual({ outbound: [] })
  })

  it('"Deixar ir": o herói sai do Salão e entra no par da Cripta; Bia no Salão não recebe nada da Cripta', () => {
    const t = mesa()
    const pedido = t.pedir('escada-a').travelRequest
    if (pedido === undefined) throw new Error('pedido deveria valer')
    const r = t.s.approveTravel(pedido.requestId, t.w)
    // Ao dono, só o aviso — sem nome de cena. O mapa novo vem no broadcast.
    expect(r.outbound).toEqual([{ clientId: 'c1', msg: { type: 'scene.changed' } }])
    // Chega junto do par (1000, 250), na casa livre mais perto que não cobre a
    // cabeça do pino, assentado no centro da célula como o snap de token.
    expect(r.applyTransfer).toEqual({
      tokenId: 'heroi',
      playerId: t.ana.playerId,
      playerName: 'Ana',
      fromSceneId: CENA_A,
      toSceneId: CENA_B,
      toSceneName: NOME_B,
      x: 975,
      y: 275,
    })

    // O integrador aplicou: o herói agora mora na Cripta.
    const depois = mundo({ heroi: { cena: 'B', x: 975, y: 275 } })
    const b = t.s.broadcast(depois)
    const daAna = snapshotDe(b, 'c1')
    expect(daAna.map.id).toBe('mapa-cripta')
    expect(daAna.map.tokens.map((tk) => tk.id)).toEqual(['heroi'])
    expect(daAna.ownTokens).toEqual(['heroi'])
    const daBia = snapshotDe(b, 'c2')
    expect(daBia.map.id).toBe('mapa-salao')
    expect(daBia.map.tokens.map((tk) => tk.id)).toEqual(['ladino'])
    const textoDaBia = JSON.stringify(b.outbound.filter((o) => o.clientId === 'c2'))
    expect(textoDaBia).not.toContain('mapa-cripta')
    expect(textoDaBia).not.toContain(ALTAR)
    expect(textoDaBia).not.toContain('"destino"')
    // O painel do mestre diz onde cada um está.
    expect(t.s.listPlayers(depois).map((p) => [p.name, p.sceneName])).toEqual([
      ['Ana', NOME_B],
      ['Bia', NOME_A],
    ])
  })

  it('a memória do Salão volta com a Ana: o fundo que ela explorou antes da viagem continua lembrado', () => {
    const t = mesa()
    // Longe da escada do Salão E do ponto de chegada na Cripta (mais que o raio de 700 dos dois).
    const FUNDO = { x: 1850, y: 300 }
    // Ana anda até o fundo do Salão e volta para perto da escada.
    t.s.broadcast(mundo({ heroi: { cena: 'A', x: FUNDO.x, y: FUNDO.y } }))
    const pertoDaEscada = mundo({ heroi: { cena: 'A', x: 380, y: 200 } })
    const antes = decodeExploration(snapshotDe(t.s.broadcast(pertoDaEscada), 'c1').explored)
    expect(antes !== null && isPointExplored(antes, FUNDO)).toBe(true)

    const ida = t.pedir('escada-a', pertoDaEscada).travelRequest
    if (ida === undefined) throw new Error('a ida deveria valer')
    t.s.approveTravel(ida.requestId, pertoDaEscada)
    const naCripta = decodeExploration(snapshotDe(t.s.broadcast(mundo({ heroi: { cena: 'B', x: 1025, y: 275 } })), 'c1').explored)
    // Na Cripta a memória é OUTRA: o fundo do Salão não está lá.
    expect(naCripta !== null && isPointExplored(naCripta, FUNDO)).toBe(false)

    // Volta pelo par: de novo no Salão, junto da escada (longe do fundo: 1100 px > raio 700).
    const volta = t.s.broadcast(mundo({ heroi: { cena: 'A', x: 425, y: 225 } }))
    const deVolta = decodeExploration(snapshotDe(volta, 'c1').explored)
    expect(deVolta !== null && isPointExplored(deVolta, FUNDO)).toBe(true)
    // A ficha voltou sem passar pela sessão (o mestre a levou): a troca vem
    // antes do mapa, só para a Ana — a Bia não saiu do Salão.
    expect(volta.outbound.filter((o) => o.msg.type === 'scene.changed')).toEqual([{ clientId: 'c1', msg: { type: 'scene.changed', by: 'master' } }])
    expect(volta.outbound.findIndex((o) => o.clientId === 'c1')).toBe(volta.outbound.findIndex((o) => o.msg.type === 'scene.changed'))
  })

  it('o mestre trocar a cena do editor não leva o jogador junto', () => {
    const t = mesa()
    // O editor abre a Cripta: agora ela é a aberta e o Salão é de fundo.
    const w = mundo()
    const trocado: HostWorld = { open: w.background[0], background: [w.open] }
    // A tela de nenhum dos dois muda (seguem no Salão), então nada sai: a Cripta seria tela nova.
    expect(t.s.broadcast(trocado).outbound).toEqual([])
    // E quando o Salão muda, é ele que chega — não a Cripta aberta no editor.
    const salaoMudou: HostWorld = {
      open: trocado.open,
      background: [{ ...w.open, map: { ...w.open.map, tokens: w.open.map.tokens.map((tk) => (tk.id === 'ladino' ? { ...tk, x: 320 } : tk)) } }],
    }
    const b = t.s.broadcast(salaoMudou)
    expect(snapshotDe(b, 'c1').map.id).toBe('mapa-salao')
    expect(snapshotDe(b, 'c2').map.id).toBe('mapa-salao')
  })

  it('movimento, porta e sinal de quem está numa cena de fundo valem NELA', () => {
    const t = mesa()
    const naCripta = mundo({ heroi: { cena: 'B', x: 1025, y: 275 } })
    t.s.broadcast(naCripta)
    const move = t.s.handleMessage('c1', { type: 'token.move', reqId: 'r1', tokenId: 'heroi', x: 1075, y: 275 }, naCripta)
    expect(move.applyMove).toEqual({ tokenId: 'heroi', x: 1075, y: 275, sceneId: CENA_B })
    // Sinal da Ana na Cripta não chega à Bia, que está no Salão (mesmo num ponto que ela conhece).
    const sinal = t.s.handleMessage('c1', { type: 'signal', x: 300, y: 200 }, naCripta)
    expect(sinal.outbound.map((o) => o.clientId)).toEqual(['c1'])
    // O laser do mestre (na cena aberta, o Salão) não vai a quem está na Cripta.
    expect(t.s.laser({ type: 'laser', off: true }, naCripta).outbound.map((o) => o.clientId)).toEqual(['c2'])
  })

  it('cada jogador lembra no máximo MAX_SCENE_MEMORIES_PER_PLAYER cenas: a mais antiga é esquecida', () => {
    const t = mesa()
    const FUNDO = { x: 1500, y: 250 }
    t.s.broadcast(mundo({ heroi: { cena: 'A', x: FUNDO.x, y: FUNDO.y } }))
    // A Ana passa por mais MAX cenas (mapas de id novo): o Salão sai da memória.
    for (let i = 0; i < MAX_SCENE_MEMORIES_PER_PLAYER; i += 1) {
      const outra: MapData = { ...createEmptyMap(`mapa-${i}`, `Cena ${i}`, 40, 10, 50), tokens: [token('heroi', 200, 200)] }
      t.s.broadcast({ open: { sceneId: `cena-${i}`, name: `Cena ${i}`, map: outra }, background: [] })
    }
    const deVolta = decodeExploration(snapshotDe(t.s.broadcast(mundo({ heroi: { cena: 'A', x: 200, y: 200 } })), 'c1').explored)
    expect(deVolta !== null && isPointExplored(deVolta, FUNDO)).toBe(false)
  })

  describe('modos de passagem do pino', () => {
    /** O mesmo mundo, com o pino `pinId` do Salão no modo `passagem`. */
    function comPassagem(w: HostWorld, pinId: string, passagem: Pin['passagem']): HostWorld {
      const pins = w.open.map.pins.map((p) => (p.id === pinId ? { ...p, passagem } : p))
      return { ...w, open: { ...w.open, map: { ...w.open.map, pins } } }
    }

    it('livre: passa direto — scene.changed ao dono e applyTransfer, sem pedido ao mestre e sem pendente', () => {
      const t = mesa()
      const livre = comPassagem(t.w, 'escada-a', 'livre')
      const r = t.pedir('escada-a', livre)
      expect(r.travelRequest).toBeUndefined()
      expect(r.outbound).toEqual([{ clientId: 'c1', msg: { type: 'scene.changed' } }])
      expect(r.applyTransfer).toEqual({
        tokenId: 'heroi',
        playerId: t.ana.playerId,
        playerName: 'Ana',
        fromSceneId: CENA_A,
        toSceneId: CENA_B,
        toSceneName: NOME_B,
        x: 975,
        y: 275,
      })
      // Nada ficou esperando: um próximo pedido não é recusado como 'pending'.
      t.advance(TRAVEL_REQUEST_MIN_INTERVAL_MS)
      const naCripta = mundo({ heroi: { cena: 'B', x: 975, y: 275 } })
      t.s.broadcast(naCripta)
      expect(recusa(t.pedir('escada-b', naCripta))).toBeNull()
      // A cena dela já é a Cripta.
      expect(t.s.listPlayers(naCripta).find((p) => p.name === 'Ana')?.sceneName).toBe(NOME_B)
    })

    it('livre: as mesmas recusas do pedido — névoa, e os limites por jogador e por pino', () => {
      const t = mesa()
      const livre = comPassagem(comPassagem(t.w, 'escada-longe', 'livre'), 'escada-a', 'livre')
      // No escuro, livre ou não, é o mesmo "unavailable".
      expect(recusa(t.pedir('escada-longe', livre))).toBe('unavailable')
      // A tentativa acima já conta no limite do jogador.
      expect(recusa(t.pedir('escada-a', livre))).toBe('too_soon')
      t.advance(TRAVEL_REQUEST_PLAYER_MIN_INTERVAL_MS)
      expect(t.pedir('escada-a', livre).applyTransfer).toBeDefined()
      // A Bia (no Salão) insiste pela mesma escada livre: o limite por pino vale para ela também.
      expect(t.pedir('escada-a', livre, 'c2').applyTransfer).toBeDefined()
      t.advance(TRAVEL_REQUEST_PLAYER_MIN_INTERVAL_MS)
      expect(recusa(t.pedir('escada-a', livre, 'c2'))).toBe('too_soon')
    })

    it('livre não passa por cima de um pedido pendente de outro pino', () => {
      const t = mesa()
      const w = comPassagem(t.w, 'escada-a', 'livre')
      // Pedido pelo mesmo pino antes de ele ficar livre: espera o mestre.
      expect(t.pedir('escada-a').travelRequest).toBeDefined()
      t.advance(TRAVEL_REQUEST_MIN_INTERVAL_MS)
      const r = t.pedir('escada-a', w)
      expect(recusa(r)).toBe('pending')
      expect(r.applyTransfer).toBeUndefined()
    })

    it('trancada muda: recusa com o motivo genérico, sem nada ao mestre e sem nome da outra cena', () => {
      const t = mesa()
      // Sem a marca `mudo`, o trancado aceita "Pedir ao mestre" (hostSession.pinoTrancado.test.ts).
      const comPino = comPassagem(t.w, 'escada-a', 'trancada')
      const pins = comPino.open.map.pins.map((p): Pin => (p.id === 'escada-a' ? { ...p, mudo: true } : p))
      const trancada: HostWorld = { ...comPino, open: { ...comPino.open, map: { ...comPino.open.map, pins } } }
      const r = t.pedir('escada-a', trancada)
      expect(r).toEqual({ outbound: [{ clientId: 'c1', msg: { type: 'pin.travel.rejected', reason: 'unavailable' } }] })
      expect(JSON.stringify(r)).not.toContain(NOME_B)
      // Controle: o mesmo pino, no modo de sempre, vai ao mestre.
      t.advance(TRAVEL_REQUEST_MIN_INTERVAL_MS)
      expect(t.pedir('escada-a').travelRequest).toBeDefined()
    })

    it('trancar com pedido pendente: o "Deixar ir" recusa e o herói fica', () => {
      const t = mesa()
      const pedido = t.pedir('escada-a').travelRequest
      if (pedido === undefined) throw new Error('pedido deveria valer')
      const r = t.s.approveTravel(pedido.requestId, comPassagem(t.w, 'escada-a', 'trancada'))
      expect(r.applyTransfer).toBeUndefined()
      expect(r.outbound).toEqual([{ clientId: 'c1', msg: { type: 'pin.travel.rejected', reason: 'unavailable' } }])
      expect(t.s.isTravelPending(pedido.requestId)).toBe(false)
    })

    it('cada pino tem o seu: o par trancado não tranca a ida', () => {
      const t = mesa()
      const w = t.w
      const trancarVolta = (p: Pin): Pin => (p.id === 'escada-b' ? { ...p, passagem: 'trancada' } : p)
      const background = w.background.map((b) => ({ ...b, map: { ...b.map, pins: b.map.pins.map(trancarVolta) } }))
      const r = t.pedir('escada-a', comPassagem({ ...w, background }, 'escada-a', 'livre'))
      expect(r.applyTransfer?.toSceneId).toBe(CENA_B)
    })
  })
})

describe('hostSession: revisão de segurança do pedido de passagem', () => {
  // Reaproveita o mesmo mundo de duas cenas do bloco acima, com os casos da revisão.
  const CENA_A = 'cena-salao'
  const CENA_B = 'cena-cripta'

  function viagem(id: string, x: number, y: number, description: string, destino: Pin['destino']): Pin {
    return { id, x, y, kind: 'viagem', description, image: null, destino }
  }

  function mundo(heroi: 'A' | 'nenhuma', religado = false): HostWorld {
    const salao: MapData = {
      ...createEmptyMap('mapa-salao', 'Aventura', 40, 10, 50),
      // O herói encostado na escada: pino só atravessa de perto.
      tokens: [...(heroi === 'A' ? [token('heroi', 390, 200)] : []), token('ladino', 300, 200)],
      pins: [viagem('escada-a', 400, 200, 'Escada que desce', { sceneId: CENA_B, pinId: religado ? 'torre-b' : 'escada-b' })],
    }
    const cripta: MapData = {
      ...createEmptyMap('mapa-cripta', 'Cripta', 40, 10, 50),
      pins: [
        viagem('escada-b', 1000, 250, 'Escada que sobe', religado ? null : { sceneId: CENA_A, pinId: 'escada-a' }),
        viagem('torre-b', 1800, 100, 'Alto da torre', religado ? { sceneId: CENA_A, pinId: 'escada-a' } : null),
      ],
    }
    return { open: { sceneId: CENA_A, name: 'Salão', map: salao }, background: [{ sceneId: CENA_B, name: 'Cripta', map: cripta }] }
  }

  function mesa() {
    let clock = 1_000_000
    const s = createHostSession({ code: CODE, visionRadius: RADIUS, now: () => clock, randomId: sequentialIds() })
    const w = mundo('A')
    const ana = welcomeOf(s.handleMessage('c1', { type: 'join', code: CODE, name: 'Ana' }, w).outbound)
    const bia = welcomeOf(s.handleMessage('c2', { type: 'join', code: CODE, name: 'Bia' }, w).outbound)
    s.assignToken(ana.playerId, 'heroi')
    s.assignToken(bia.playerId, 'ladino')
    s.broadcast(w)
    return { s, w, ana, advance: (ms: number) => void (clock += ms) }
  }

  function recusa(r: HostResult): string | null {
    const msg = r.outbound[0]?.msg
    return msg?.type === 'pin.travel.rejected' ? msg.reason : null
  }

  it('1. com aventura, quem não tem ficha em cena nenhuma recebe a espera: nem a cena do editor, nem laser, nem sinal', () => {
    const t = mesa()
    const semFicha = mundo('nenhuma')
    const b = t.s.broadcast(semFicha)
    expect(b.outbound.find((o) => o.clientId === 'c1')?.msg).toEqual({ type: 'lobby.waiting' })
    expect(JSON.stringify(b.outbound.filter((o) => o.clientId === 'c1'))).not.toContain('mapa-salao')
    // Bia, que está no Salão, continua recebendo o Salão.
    expect(b.outbound.find((o) => o.clientId === 'c2')?.msg.type).toBe('snapshot')
    expect(t.s.laser({ type: 'laser', off: true }, semFicha).outbound.map((o) => o.clientId)).toEqual(['c2'])
    expect(t.s.handleMessage('c1', { type: 'signal', x: 300, y: 200 }, semFicha).outbound).toEqual([])
    expect(t.s.listPlayers(semFicha).map((p) => [p.name, p.status, p.sceneName])).toEqual([
      ['Ana', 'waiting', undefined],
      ['Bia', 'playing', 'Salão'],
    ])
    // Reconectar não fura: o resume também cai na espera.
    t.s.disconnect('c1')
    const volta = t.s.handleMessage('c3', { type: 'join', code: CODE, name: 'Ana', resume: t.ana.resumeToken }, semFicha)
    expect(volta.outbound.map((o) => o.msg.type)).toEqual(['welcome', 'lobby.waiting'])
  })

  it('1b. mapa solto continua como sempre: sem ficha no mapa, o jogador vê o mapa aberto', () => {
    const s = createHostSession({ code: CODE, visionRadius: RADIUS, now: () => 0, randomId: sequentialIds() })
    const map = twoRooms()
    const ana = welcomeOf(s.handleMessage('c1', { type: 'join', code: CODE, name: 'Ana' }, map).outbound)
    s.assignToken(ana.playerId, 'heroi')
    const semFicha: MapData = { ...map, tokens: map.tokens.filter((tk) => tk.id !== 'heroi') }
    expect(s.broadcast(semFicha).outbound[0]?.msg.type).toBe('snapshot')
  })

  it('2. mil pedidos com ids de pino inventados não fazem os limites crescer além do número de jogadores', () => {
    const t = mesa()
    for (let i = 0; i < 1000; i += 1) {
      t.advance(TRAVEL_REQUEST_PLAYER_MIN_INTERVAL_MS)
      expect(recusa(t.s.handleMessage('c1', { type: 'pin.travel.request', pinId: `inventado-${i}` }, t.w))).toBe('unavailable')
    }
    expect(t.s.travelLimitEntries()).toBeLessThanOrEqual(2)
  })

  it('3. reconectar com o resume não zera o limite: pedir de novo logo depois é too_soon', () => {
    const t = mesa()
    expect(t.s.handleMessage('c1', { type: 'pin.travel.request', pinId: 'escada-a' }, t.w).travelRequest).toBeDefined()
    t.s.disconnect('c1')
    t.s.handleMessage('c3', { type: 'join', code: CODE, name: 'Ana', resume: t.ana.resumeToken }, t.w)
    expect(recusa(t.s.handleMessage('c3', { type: 'pin.travel.request', pinId: 'outro-pino' }, t.w))).toBe('too_soon')
    expect(recusa(t.s.handleMessage('c3', { type: 'pin.travel.request', pinId: 'escada-a' }, t.w))).toBe('too_soon')
    t.advance(TRAVEL_REQUEST_MIN_INTERVAL_MS)
    expect(t.s.handleMessage('c3', { type: 'pin.travel.request', pinId: 'escada-a' }, t.w).travelRequest).toBeDefined()
  })

  it('4. o mestre religa o pino depois de ler o aviso: "Deixar ir" é recusado, e o jogador não vai para o destino novo', () => {
    const t = mesa()
    const pedido = t.s.handleMessage('c1', { type: 'pin.travel.request', pinId: 'escada-a' }, t.w).travelRequest
    if (pedido === undefined) throw new Error('pedido deveria valer')
    const r = t.s.approveTravel(pedido.requestId, mundo('A', true))
    expect(r.applyTransfer).toBeUndefined()
    expect(r.outbound).toEqual([{ clientId: 'c1', msg: { type: 'pin.travel.rejected', reason: 'unavailable' } }])
    expect(t.s.isTravelPending(pedido.requestId)).toBe(false)
    // Controle positivo: sem religar, o mesmo caminho deixa ir.
    t.advance(TRAVEL_REQUEST_MIN_INTERVAL_MS)
    const outro = t.s.handleMessage('c1', { type: 'pin.travel.request', pinId: 'escada-a' }, t.w).travelRequest
    if (outro === undefined) throw new Error('segundo pedido deveria valer')
    expect(t.s.approveTravel(outro.requestId, t.w).applyTransfer?.toSceneId).toBe(CENA_B)
  })
})
