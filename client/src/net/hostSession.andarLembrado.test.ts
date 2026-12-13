/**
 * MAPA POR ANDARES, memória sem spoiler (0.6.39): a aba do andar onde o jogador já esteve mostra o que ELE VIU lá, e
 * não o andar de agora. O mestre prepara o porão enquanto o grupo está no salão: a parede nova, o texto, o pino e o
 * nome trocado da sala não podem chegar pela aba antes de alguém descer de novo.
 */
import { describe, expect, it } from 'vitest'
import { createEmptyMap } from '../lib/mapFactory'
import type { Drawing, MapData, Pin, Region, Token, Wall } from '../types/map'
import { createHostSession, type HostScene, type HostSession, type HostSessionOptions, type HostWorld, type Outbound } from './hostSession'
import type { HostMessage } from './protocol'

const CODE = 'AB12CD'
const PREDIO = 'Mansao'

const ficha = (): Token => ({ id: 'heroi', characterId: null, name: 'Heroi', x: 100, y: 100, size: 1, image: null })
const pino = (id: string, x: number, y: number, description: string): Pin => ({ id, x, y, kind: 'exclamacao', description, image: null })
const parede = (id: string, x1: number, y1: number, x2: number, y2: number): Wall => ({ id, x1, y1, x2, y2, blocksLight: true, blocksMove: true, door: null })
const texto = (id: string, x: number, y: number, text: string): Drawing => ({ id, kind: 'text', x, y, text, color: '#ffffff', fontSize: 16 })
const sala = (name: string): Region => ({
  id: 'sala-do-porao',
  points: [
    { x: 50, y: 50 },
    { x: 400, y: 50 },
    { x: 400, y: 250 },
    { x: 50, y: 250 },
  ],
  tag: '',
  fillColor: '#333333',
  fillPattern: 'solid',
  data: {},
  room: { shape: 'rect', name },
})

function cena(sceneId: string, rotulo: string, extra: Partial<MapData>): HostScene {
  const map: MapData = { ...createEmptyMap(`m-${sceneId}`, `cena ${sceneId}`, 30, 10, 50), andar: { predio: PREDIO, rotulo }, ...extra }
  return { sceneId, name: `cena ${sceneId}`, map }
}

const PORAO_VISTO: Partial<MapData> = {
  walls: [parede('parede-antiga', 60, 300, 300, 300)],
  drawings: [texto('texto-antigo', 200, 150, 'Adega')],
  pins: [pino('pino-antigo', 250, 150, 'Barris')],
  regions: [sala('Adega')],
}
/** O que o mestre fez no porão depois que a Ana subiu: tudo dentro do que ela já explorou. */
const PORAO_DE_AGORA: Partial<MapData> = {
  walls: [parede('parede-nova', 150, 60, 150, 240)],
  drawings: [texto('texto-antigo', 200, 150, 'Covil do vampiro'), texto('texto-novo', 220, 200, 'Emboscada aqui')],
  pins: [pino('pino-antigo', 250, 150, 'Caixao do vampiro'), pino('pino-novo', 180, 120, 'Armadilha')],
  regions: [sala('Covil do vampiro')],
}

function mundo(aberta: HostScene, fundo: HostScene): HostWorld {
  return { open: aberta, background: [fundo] }
}

/** A Ana (ou `quem`) de volta ao salão, com o porão `porao` embaixo. */
const noSalaoCom = (porao: Partial<MapData>, fichas: Token[] = [ficha()]): HostWorld => mundo(cena('salao', '1F', { tokens: fichas }), cena('porao', 'B1', porao))

function sessao(opcoes: Partial<HostSessionOptions> = {}) {
  let n = 0
  const s = createHostSession({ code: CODE, visionRadius: 700, now: () => 0, randomId: () => `id-${(n += 1)}`, ...opcoes })
  const entra = (clientId: string, name: string, world: HostWorld): string => {
    const welcome = s.handleMessage(clientId, { type: 'join', code: CODE, name }, world).outbound[0]?.msg
    if (welcome?.type !== 'welcome') throw new Error('esperava welcome')
    return welcome.playerId
  }
  return { s, entra }
}

/** A Ana vê o porão como ele era e sobe ao salão. */
function anaSubiu() {
  const { s, entra } = sessao()
  const noPorao = mundo(cena('porao', 'B1', { ...PORAO_VISTO, tokens: [ficha()] }), cena('salao', '1F', {}))
  const ana = entra('c1', 'Ana', noPorao)
  s.assignToken(ana, 'heroi')
  s.broadcast(noPorao)
  s.broadcast(noSalaoCom(PORAO_VISTO))
  return { s, entra, ana }
}

/** A aba B1 que `clientId` tem na tela depois de `outbound`: a do último recorte inteiro (a que não mudou não sai de novo). */
function ultimaAbaB1(outbound: readonly Outbound[], clientId = 'c1') {
  const mensagens = outbound.filter((o) => o.clientId === clientId).map((o) => o.msg)
  const snap = mensagens.filter((m) => m.type === 'snapshot').at(-1)
  if (snap?.type !== 'snapshot') throw new Error('esperava snapshot do salão')
  return { b1: snap.andares?.outros[0], pacote: JSON.stringify(mensagens) }
}

const abaB1 = (s: HostSession, world: HostWorld, clientId = 'c1') => ultimaAbaB1(s.broadcast(world).outbound, clientId)

const SEGREDOS = ['vampiro', 'Emboscada', 'Armadilha', 'parede-nova', 'pino-novo', 'texto-novo']

function esperaOPoraoDeAntes({ b1, pacote }: ReturnType<typeof abaB1>): void {
  expect(b1?.rotulo).toBe('B1')
  expect(b1?.map.walls.map((w) => w.id)).toContain('parede-antiga')
  expect(b1?.map.regions.map((r) => r.room?.name)).toContain('Adega')
  expect(b1?.map.drawings.map((d) => (d.kind === 'text' ? d.text : d.id))).toContain('Adega')
  expect(b1?.map.pins.map((p) => p.description)).toContain('Barris')
  for (const segredo of SEGREDOS) expect(pacote, segredo).not.toContain(segredo)
}

describe('mapa por andares: a aba do outro andar mostra o lembrado', () => {
  it('o que o mestre criou, trocou ou apagou no porão depois que ela subiu não sai pela aba', () => {
    let n = 0
    const s = createHostSession({ code: CODE, visionRadius: 700, now: () => 0, randomId: () => `id-${(n += 1)}` })
    const noPorao = mundo(cena('porao', 'B1', { ...PORAO_VISTO, tokens: [ficha()] }), cena('salao', '1F', {}))
    const welcome = s.handleMessage('c1', { type: 'join', code: CODE, name: 'Ana' }, noPorao).outbound[0]?.msg
    if (welcome?.type !== 'welcome') throw new Error('esperava welcome')
    s.assignToken(welcome.playerId, 'heroi')
    const visto = s.broadcast(noPorao).outbound.find((o) => o.msg.type === 'snapshot')?.msg
    if (visto?.type !== 'snapshot') throw new Error('esperava snapshot do porão')
    // Controle: embaixo ela viu tudo isto, então a aba tem o que lembrar.
    expect(visto.map.walls.map((w) => w.id)).toEqual(['parede-antiga'])
    expect(visto.map.pins.map((p) => p.id)).toEqual(['pino-antigo'])

    const noSalao = mundo(cena('salao', '1F', { tokens: [ficha()] }), cena('porao', 'B1', PORAO_DE_AGORA))
    const mensagens: HostMessage[] = s.broadcast(noSalao).outbound.map((o) => o.msg)
    const snap = mensagens.find((m) => m.type === 'snapshot')
    if (snap?.type !== 'snapshot') throw new Error('esperava snapshot do salão')
    const b1 = snap.andares?.outros[0]

    expect(b1?.rotulo).toBe('B1')
    expect(b1?.map.walls.map((w) => w.id)).toEqual(['parede-antiga'])
    expect(b1?.map.drawings.map((d) => (d.kind === 'text' ? d.text : d.id))).toEqual(['Adega'])
    expect(b1?.map.pins.map((p) => p.description)).toEqual(['Barris'])
    expect(b1?.map.regions.map((r) => r.room?.name)).toEqual(['Adega'])
    for (const segredo of ['vampiro', 'Emboscada', 'Armadilha', 'parede-nova', 'pino-novo', 'texto-novo']) {
      expect(JSON.stringify(mensagens), segredo).not.toContain(segredo)
    }
  })

  it('mesa retomada: o que o mestre muda no porão depois que a mesa volta não sai, entre a Ana antes ou depois da mudança', () => {
    const { s: ontem } = anaSubiu()
    const guardada = { restoreSeats: ontem.savedSeats(), restoreExploration: ontem.savedExploration() }

    /** A mesa volta (a ponte pede a lista de jogadores ao abrir a sala) e a Ana entra com o porão `aoEntrar`. */
    const anaVolta = (aoEntrar: Partial<MapData>) => {
      const { s } = sessao(guardada)
      s.listPlayers(noSalaoCom(PORAO_VISTO))
      const entrada = s.handleMessage('c1', { type: 'join', code: CODE, name: 'Ana' }, noSalaoCom(aoEntrar)).outbound
      const mudouOPorao = s.broadcast(noSalaoCom(PORAO_DE_AGORA)).outbound
      const aumentouOPorao = s.broadcast(noSalaoCom({ ...PORAO_DE_AGORA, width: 34 })).outbound
      return ultimaAbaB1([...entrada, ...mudouOPorao, ...aumentouOPorao])
    }
    esperaOPoraoDeAntes(anaVolta(PORAO_VISTO))
    esperaOPoraoDeAntes(anaVolta(PORAO_DE_AGORA))
  })

  it('o mestre aumenta o porão: a lembrança vai junto, e a planta nova não sai', () => {
    const { s } = anaSubiu()
    esperaOPoraoDeAntes(abaB1(s, noSalaoCom({ ...PORAO_DE_AGORA, width: 34 })))
  })

  it('mapa de papel da Cripta: ela soma no porão que a Ana lembra, como era quando o mestre a deu', () => {
    const cripta = (nome: string): Partial<MapData> => ({
      regions: [{ ...sala(nome), id: 'cripta', points: [{ x: 1100, y: 50 }, { x: 1400, y: 50 }, { x: 1400, y: 250 }, { x: 1100, y: 250 }] }],
      walls: [parede('parede-da-cripta', 1100, 50, 1400, 50)],
      drawings: [texto('texto-da-cripta', 1200, 150, `Aqui jaz ${nome}`)],
    })
    const com = (porao: Partial<MapData>, nome: string): HostWorld => {
      const extra = cripta(nome)
      return noSalaoCom({
        ...porao,
        regions: [...(porao.regions ?? []), ...(extra.regions ?? [])],
        walls: [...(porao.walls ?? []), ...(extra.walls ?? [])],
        drawings: [...(porao.drawings ?? []), ...(extra.drawings ?? [])],
      })
    }
    const { s, ana } = anaSubiu()
    expect(s.giveRoomsMap(ana, 'porao', ['cripta'], com(PORAO_DE_AGORA, 'Cripta')).mapGiven?.roomIds).toEqual(['cripta'])
    const aba = abaB1(s, com(PORAO_DE_AGORA, 'Tumba do lich'))
    esperaOPoraoDeAntes(aba)
    expect(aba.b1?.map.regions.map((r) => r.room?.name)).toEqual(['Adega', 'Cripta'])
    expect(aba.b1?.map.walls.map((w) => w.id).sort()).toEqual(['parede-antiga', 'parede-da-cripta'])
    expect(aba.pacote).toContain('Aqui jaz Cripta')
    expect(aba.pacote).not.toContain('lich')
  })

  it('"Passar fichas e mapa a…": quem recebe herda o porão como o outro o lembra', () => {
    const { s, entra, ana } = anaSubiu()
    const doBruno: Token = { ...ficha(), id: 'do-bruno', x: 300 }
    const bruno = entra('c2', 'Bruno', noSalaoCom(PORAO_VISTO, [ficha(), doBruno]))
    s.assignToken(bruno, 'do-bruno')
    s.broadcast(noSalaoCom(PORAO_VISTO, [ficha(), doBruno]))
    s.disconnect('c1')
    expect(s.handOverPlayer(ana, bruno)).not.toBeNull()
    esperaOPoraoDeAntes(abaB1(s, noSalaoCom(PORAO_DE_AGORA, [ficha(), doBruno]), 'c2'))
  })
})
