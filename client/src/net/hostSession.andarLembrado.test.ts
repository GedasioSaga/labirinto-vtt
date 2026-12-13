/**
 * MAPA POR ANDARES, memória sem spoiler (0.6.39): a aba do andar onde o jogador já esteve mostra o que ELE VIU lá, e
 * não o andar de agora. O mestre prepara o porão enquanto o grupo está no salão: a parede nova, o texto, o pino e o
 * nome trocado da sala não podem chegar pela aba antes de alguém descer de novo.
 */
import { describe, expect, it } from 'vitest'
import { createEmptyMap } from '../lib/mapFactory'
import type { Drawing, MapData, Pin, Region, Token, Wall } from '../types/map'
import { createHostSession, type HostScene, type HostWorld } from './hostSession'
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
})
