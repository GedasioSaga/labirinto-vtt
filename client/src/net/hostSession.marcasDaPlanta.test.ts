/**
 * A PLANTA DA CASA NÃO VAI À JOGADORA — pela rede (Cidade viva, parte 5, P0;
 * `docs/planos/cidade-viva/PARTE-5-PLANTA.md` §5). O mestre guarda na sala o que a
 * casa é (`Region.planta`: tipo, estratégia, vez e cômodos, que diriam onde fica o
 * quarto), em cada parede de dentro a marca com a assinatura (`Wall.planta`) e em
 * cada móvel posto a marca da casa (`Prop.planta`). A jogadora recebe a sala, as
 * paredes, a porta e o móvel como sempre, sem nenhuma das marcas: nem no snapshot,
 * nem ao reconectar.
 */
import { describe, expect, it } from 'vitest'
import { createEmptyMap } from '../lib/mapFactory'
import type { MapData, Prop, Region, Token, Wall } from '../types/map'
import { createHostSession, type HostResult } from './hostSession'

const CODE = 'AB12CD'
const ASSINATURA = 'assinatura-0f1e2d3c'
const ESTRATEGIA = 'corredor-reto-da-prova'
const USO = 'quarto-do-casal-da-prova'

function ficha(id: string, x: number, y: number): Token {
  return { id, characterId: null, name: `ficha-${id}`, x, y, size: 1, image: null }
}

const CASA: Region = {
  id: 'casa',
  points: [{ x: 100, y: 100 }, { x: 700, y: 100 }, { x: 700, y: 400 }, { x: 100, y: 400 }],
  tag: '',
  fillColor: '#3a7ad0',
  fillPattern: 'solid',
  data: {},
  room: { shape: 'rect', name: 'Casa' },
  planta: { tipo: 'familia', estrategia: ESTRATEGIA, vez: 3, comodos: [{ ancora: 0, uso: 'salaDeEstar' }, { ancora: 6, uso: USO }] },
}

/** A divisória de dentro em 3 pedaços colineares, a porta (aberta) no meio, como a planta a põe. */
function divisoria(id: string, y1: number, y2: number, porta: boolean): Wall {
  return { id, x1: 400, y1, x2: 400, y2, blocksLight: true, blocksMove: true, door: porta ? { open: true, locked: false, kind: 'normal' } : null, wallKind: 'interior', planta: { casa: 'casa', assinatura: `${ASSINATURA}-${id}` } }
}

const CAMA: Prop = { id: 'cama', src: '', x: 150, y: 150, width: 50, height: 100, linkedMapPath: null, mobilia: 'catre', planta: { casa: 'casa' } }

/** A casa de 12x6 casas com a planta; Carla na sala, de onde vê a divisória, a porta e a cama. */
function mapa(): MapData {
  return {
    ...createEmptyMap('m-vila', 'Vila', 1500, 600, 50),
    tokens: [ficha('carla', 250, 250)],
    regions: [CASA],
    walls: [divisoria('div-a', 100, 225, false), divisoria('div-porta', 225, 275, true), divisoria('div-b', 275, 400, false)],
    props: [CAMA],
  }
}

function entra(s: ReturnType<typeof createHostSession>, clientId: string, name: string, map: MapData): string {
  const welcome = s.handleMessage(clientId, { type: 'join', code: CODE, name }, map).outbound[0]?.msg
  if (welcome?.type !== 'welcome') throw new Error('esperava welcome')
  return welcome.playerId
}

function para(r: HostResult, clientId: string) {
  return r.outbound.filter((o) => o.clientId === clientId).map((o) => o.msg)
}

function semMarcas(pacote: string): void {
  expect(pacote).not.toContain('"planta"')
  expect(pacote).not.toContain(ASSINATURA)
  expect(pacote).not.toContain(ESTRATEGIA)
  expect(pacote).not.toContain(USO)
}

describe('a planta da casa pela rede', () => {
  it('a jogadora recebe a sala, as paredes de dentro, a porta e a cama, sem as marcas da planta, também ao reconectar', () => {
    const map = mapa()
    let n = 0
    const s = createHostSession({ code: CODE, visionRadius: 700, now: () => 0, randomId: () => `id-${(n += 1)}` })
    s.assignToken(entra(s, 'c-carla', 'Carla', map), 'carla')
    const r = s.broadcast(map)
    const snap = para(r, 'c-carla').find((m) => m.type === 'snapshot')
    const recorte = snap?.type === 'snapshot' ? snap.map : null
    // O que ela vê chega: a planta não esconde nada, só não diz o que é.
    expect([recorte?.regions.map((reg) => reg.id), recorte?.walls.map((w) => w.id).sort(), recorte?.props.map((p) => p.id)]).toEqual([['casa'], ['div-a', 'div-b', 'div-porta'], ['cama']])
    semMarcas(JSON.stringify(para(r, 'c-carla')))

    s.disconnect('c-carla')
    // id-2 é o resumeToken da Carla (id-1 é o playerId dela).
    const volta = s.handleMessage('c-carla-2', { type: 'join', code: CODE, name: 'Carla', resume: 'id-2' }, map)
    expect(volta.outbound.some((o) => o.msg.type === 'snapshot')).toBe(true)
    semMarcas(JSON.stringify(volta.outbound))

    // O mestre continua com tudo.
    expect([map.regions[0]?.planta?.estrategia, map.walls.map((w) => w.planta?.casa), map.props[0]?.planta]).toEqual([ESTRATEGIA, ['casa', 'casa', 'casa'], { casa: 'casa' }])
  })
})
