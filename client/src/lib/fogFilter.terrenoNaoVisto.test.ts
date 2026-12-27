import { describe, expect, it } from 'vitest'
import type { FloorPiece, MapData, Region, Wall } from '../types/map'
import { createExploration, markRings } from './exploration'
import { foraDoChaoLivre } from './offFloor'
import { emptyPlanMemory, filterMapForPlayer, type PlanMemory, type PlayerMapView } from './fogFilter'
import { createEmptyMap } from './mapFactory'

/**
 * TERRENO (peça de Chão com material) em lugar que o jogador NÃO CONHECE
 * (F-N02 e F-N14 da 0.5.62). Desde 27/12/2026 ela não vai, lisa nem com material. Vai a
 * que tem algum pedaço no que ele conhece, até a lasca que a visão só raspou.
 *
 * Mapa de 1000 × 1000 px (25 × 25 casas de 40): cômodo Q fechado em
 * 600..900 × 100..400; o herói longe dele, com memória da planta como o host.
 */

const RADIUS = 200
const OWN = { p1: ['heroi'] }
const Q: Region['points'] = [
  { x: 600, y: 100 },
  { x: 900, y: 100 },
  { x: 900, y: 400 },
  { x: 600, y: 400 },
]

function parede(id: string, x1: number, y1: number, x2: number, y2: number): Wall {
  return { id, x1, y1, x2, y2, blocksLight: true, blocksMove: true, door: null }
}

function ret(id: string, cx: number, cy: number, w: number, h: number, extra: Partial<FloorPiece> = {}): FloorPiece {
  return { id, shape: { kind: 'rect', cx, cy, w, h }, op: 'add', modifiers: {}, ...extra }
}

function mapa(heroi: { x: number; y: number }, floor: FloorPiece[]): MapData {
  return {
    ...createEmptyMap('m', 'M', 25, 25, 40),
    regions: [{ id: 'q', points: Q, tag: '', fillColor: '#123', fillPattern: 'solid', data: {}, room: { shape: 'rect', name: 'Q', comodo: true } }],
    walls: [parede('q-n', 600, 100, 900, 100), parede('q-l', 900, 100, 900, 400), parede('q-s', 900, 400, 600, 400), parede('q-o', 600, 400, 600, 100)],
    floor: [ret('chao', 500, 500, 1000, 1000), ...floor],
    tokens: [{ id: 'heroi', characterId: null, name: 'Heroi', x: heroi.x, y: heroi.y, size: 1, image: null }],
  }
}

/** Um jogador com memória, como o host guarda: explorado e planta lembrada. */
function jogador() {
  const exp = createExploration({ width: 1000, height: 1000, grid: 40 })
  let memory: PlanMemory = emptyPlanMemory()
  return (map: MapData): PlayerMapView => {
    const view = filterMapForPlayer(map, 'p1', OWN, RADIUS, exp, new Map(), undefined, undefined, undefined, undefined, undefined, undefined, undefined, memory)
    markRings(exp, view.vision, view.blocked)
    memory = view.plan
    return view
  }
}

const peca = (view: PlayerMapView, id: string) => view.map.floor.find((f) => f.id === id)

describe('recorte: terreno em lugar que o jogador não conhece', () => {
  it('a praça do cômodo nunca visto não vai, e o recorte é o mesmo com ela ou sem ela; vista por dentro, vai com o material', () => {
    const floor = (material: string) => [
      ret('liso-q', 820, 320, 80, 80),
      ret('praca-q', 700, 200, 120, 120, { material, borda: 0.6 }),
      ret('trilha', 150, 850, 200, 60, { material: 'terra', borda: 0.6 }),
    ]
    const longe = { x: 150, y: 850 }
    const comCalcamento = jogador()(mapa(longe, floor('calcamento')))
    const semNada = jogador()(mapa(longe, floor('calcamento').slice(2)))
    // A trilha que ele vê guarda o material dela.
    expect(peca(comCalcamento, 'trilha')).toMatchObject({ material: 'terra', borda: 0.6 })
    // Nada do que ele recebe conta o chão de lá.
    expect(JSON.stringify(comCalcamento.map)).toBe(JSON.stringify(semNada.map))

    // Dentro de Q ele conhece o cômodo: a praça vai com o material.
    const dentro = jogador()(mapa({ x: 750, y: 300 }, floor('calcamento')))
    expect(peca(dentro, 'praca-q')).toMatchObject({ material: 'calcamento', borda: 0.6 })
  })

  it('a estrada vista só por uma ponta guarda o material, também depois, longe dela (pelo explorado)', () => {
    // Estrada de 900 px; o herói vê só a ponta oeste (até x ~ 233): as 9 amostras da caixa da peça ficam todas fora.
    const estrada: FloorPiece = {
      id: 'estrada',
      shape: { kind: 'corridor', suave: true, points: [{ x: 60, y: 600, width: 80 }, { x: 500, y: 590, width: 80 }, { x: 960, y: 600, width: 80 }] },
      op: 'add',
      modifiers: {},
      material: 'calcamento',
      borda: 0.6,
    }
    const ver = jogador()
    const perto = ver(mapa({ x: 60, y: 700 }, [estrada]))
    expect(peca(perto, 'estrada')).toMatchObject({ material: 'calcamento' })
    const longe = ver(mapa({ x: 900, y: 950 }, [estrada]))
    expect(peca(longe, 'estrada')).toMatchObject({ material: 'calcamento', borda: 0.6 })
    // Controle: quem nunca chegou perto não recebe a estrada.
    const nunca = jogador()(mapa({ x: 900, y: 950 }, [estrada]))
    expect(peca(nunca, 'estrada')).toBeUndefined()
  })

  it('vai a lasca que a visão raspou e o buraco da sala em que ele está; o que só encosta na parede, ou está no cômodo nunca visto, não', () => {
    // A parede em y = 300 tem uma fresta de 8 px na frente do herói: do outro lado ele vê só uma tira fina.
    const cena = (heroi: { x: number; y: number }, floor: FloorPiece[]): MapData => {
      const base = mapa(heroi, floor)
      return { ...base, offFloor: 'blocked', walls: [...base.walls, parede('fresta-o', 0, 300, 329, 300), parede('fresta-l', 337, 300, 590, 300)] }
    }
    const buraco = (id: string, cx: number, cy: number, w: number, h: number) => ret(id, cx, cy, w, h, { op: 'subtract' })
    const chao = [
      // A tira passa entre as amostras dela, e só a borda da visão a corta.
      ret('lasca', 500, 420, 1000, 40),
      ret('atras-da-parede', 450, 320, 100, 40),
      buraco('buraco-da-sala', 250, 200, 40, 40),
      buraco('buraco-atras-da-parede', 240, 320, 60, 40),
      buraco('buraco-de-q', 750, 200, 80, 80),
    ]
    const ver = jogador()
    const recebidas = (view: PlayerMapView) => view.map.floor.map((f) => f.id)
    expect(recebidas(ver(cena({ x: 333, y: 250 }, chao)))).toEqual(['chao', 'lasca', 'buraco-da-sala'])
    // Longe dali, pela lembrança.
    expect(recebidas(ver(cena({ x: 850, y: 900 }, chao)))).toEqual(['chao', 'lasca', 'buraco-da-sala'])

    // Sem o campo "Fora do Chão", a tela dele segue a resposta da cena, e não a da lista cortada.
    const soLonge: MapData = { ...mapa({ x: 150, y: 850 }, []), offFloor: undefined, floor: [ret('trilha', 150, 850, 200, 60, { material: 'terra' }), ret('longe', 800, 150, 100, 100)] }
    const semCampo = jogador()(soLonge)
    expect(recebidas(semCampo)).toEqual(['trilha'])
    expect(foraDoChaoLivre(semCampo.map)).toBe(foraDoChaoLivre(soLonge))
  })
})
