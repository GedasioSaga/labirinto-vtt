/**
 * O ROBÔ QUE ANDA NAS PLATAFORMAS (30/12/2026): 60 bases sorteadas (redondas, retas, em L e em anel, ligadas por pontes tortas de peça e de
 * objeto). Quem joga nunca sai pela beira nem deixa de passar por uma ponte; a vista e o mestre atravessam; quem caiu volta; o NPC para igual.
 */
import { describe, expect, it } from 'vitest'
import { entradaDaFicha } from '../../lib/caminhamento/daFicha'
import { moveCrossesWall } from '../../lib/collision'
import { hasLineOfSight } from '../../lib/linhaDeVisao'
import { createEmptyMap } from '../../lib/mapFactory'
import { validateTokenMove } from '../../lib/moveValidation'
import { visionSegments } from '../../lib/visibility'
import type { FloorPiece, FloorShape, MapData, Prop, RegionPoint, Token, Wall } from '../../types/map'
import { mapaParaAndarDaFicha, paredesParaAndarDaFicha } from '../movimento/paredes'
import { beiradaDoAndar } from './beirada'

const G = 50
const SORTEIOS = 60
const PASSOS = 60

function sorteador(semente: number): () => number {
  let a = semente >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const em = (x: number, y: number): RegionPoint => ({ x: x * G, y: y * G })
const peca = (id: string, shape: FloorShape, extra: Partial<FloorPiece> = {}): FloorPiece => ({ id, op: 'add', modifiers: {}, shape, flutua: { cara: 'ferro' }, ...extra })
const ficha = (p: RegionPoint, extra: Partial<Token> = {}): Token => ({ id: 'ana', characterId: null, name: 'Ana', x: p.x, y: p.y, size: 1, image: null, playerCharacter: true, ...extra })

/** Quatro plataformas nos cantos de um quadrado, o centro de cada uma sempre com chão embaixo, e uma ponte em cada lado. */
function base(semente: number): { map: MapData; centros: RegionPoint[]; pontes: [RegionPoint, RegionPoint][] } {
  const r = sorteador(semente)
  const entre = (a: number, b: number): number => a + (b - a) * r()
  const cantos = [[10, 10], [32, 10], [32, 32], [10, 32]].map(([x, y]) => em(entre(x - 1.5, x + 1.5), entre(y - 1.5, y + 1.5)))
  const floor = cantos.map((c, i): FloorPiece => {
    const tipo = Math.floor(r() * 4)
    if (tipo === 0) return peca(`p${i}`, { kind: 'ellipse', cx: c.x, cy: c.y, rx: entre(3.5, 5.5) * G, ry: entre(3.5, 5.5) * G })
    if (tipo === 1) return peca(`p${i}`, { kind: 'rect', cx: c.x, cy: c.y, w: entre(7, 11) * G, h: entre(7, 11) * G }, { rotation: entre(0, 90) })
    if (tipo === 2) {
      const [a, b] = [entre(3.5, 5) * G, entre(1.5, 2.5) * G]
      return peca(`p${i}`, { kind: 'poly', points: [{ x: c.x - a, y: c.y - a }, { x: c.x + b, y: c.y - a }, { x: c.x + b, y: c.y - b }, { x: c.x + a, y: c.y - b }, { x: c.x + a, y: c.y + a }, { x: c.x - a, y: c.y + a }] })
    }
    const raio = entre(3.5, 4.5) * G
    const volta = Array.from({ length: 25 }, (_, k) => ({ x: c.x + raio * Math.cos((k / 24) * Math.PI * 2), y: c.y + raio * Math.sin((k / 24) * Math.PI * 2), width: 2.5 * G }))
    return peca(`p${i}`, { kind: 'corridor', points: volta })
  })
  const pontes = cantos.map((c, i): [RegionPoint, RegionPoint] => {
    const d = cantos[(i + 1) % 4] ?? c
    const [dx, dy] = [d.x - c.x, d.y - c.y]
    const n = Math.hypot(dx, dy)
    // Do anel para dentro não há chão: a ponte vai de miolo a miolo da borda.
    return [{ x: c.x + (dx / n) * 3.4 * G, y: c.y + (dy / n) * 3.4 * G }, { x: d.x - (dx / n) * 3.4 * G, y: d.y - (dy / n) * 3.4 * G }]
  })
  const props: Prop[] = []
  pontes.forEach(([a, b], i) => {
    const largura = entre(1.4, 3) * G
    if (i !== 3) {
      floor.push(peca(`ponte${i}`, { kind: 'corridor', points: [{ ...a, width: largura }, { ...b, width: largura }] }, { flutua: { cara: i === 0 ? 'ponte' : 'passarela' } }))
      return
    }
    props.push({ id: 'ponte-de-objeto', src: '', x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, width: Math.hypot(b.x - a.x, b.y - a.y) + G, height: 2 * G, rotation: (Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI, linkedMapPath: null, mobilia: 'ponte' })
  })
  return { map: { ...createEmptyMap('m', 'Base', 44, 44, G), offFloor: 'free', floor, props, ladoDeFora: { paisagem: 'nuvens', altura: 'alta' } }, centros: cantos, pontes }
}

/** O passo pedido por quem joga, com a resposta do mestre. */
const pede = (map: MapData, de: RegionPoint, para: RegionPoint): string => {
  const resposta = validateTokenMove({ ...map, tokens: [ficha(de)] }, { playerId: 'j', tokenId: 'ana', ...para }, { j: ['ana'] })
  return resposta.ok ? 'passou' : resposta.reason
}

describe('a beira da plataforma', () => {
  it(`segura quem joga em ${SORTEIOS} bases sorteadas, e toda ponte dá passagem`, () => {
    let [seguros, barrados] = [0, 0]
    for (let semente = 1; semente <= SORTEIOS; semente += 1) {
      const { map, pontes } = base(semente)
      const r = sorteador(semente * 7919)
      const beirada = beiradaDoAndar(map, 0)
      for (const [i, [a, b]] of pontes.entries()) expect(pede(map, a, b), `semente ${semente}, ponte ${i}`).toBe('passou')
      let aqui = pontes[0]?.[0] ?? em(0, 0)
      for (let passo = 0; passo < PASSOS; passo += 1) {
        const giro = r() * Math.PI * 2
        const alvo = { x: aqui.x + Math.cos(giro) * G * (0.5 + r() * 5), y: aqui.y + Math.sin(giro) * G * (0.5 + r() * 5) }
        const resposta = pede(map, aqui, alvo)
        if (resposta === 'passou') {
          expect(beirada?.noAr.sample(alvo.x, alvo.y), `semente ${semente}, passo ${passo}`).toBeLessThanOrEqual(1)
          aqui = alvo
          seguros += 1
        } else {
          expect(['abismo', 'outside_map']).toContain(resposta)
          if (resposta === 'abismo') barrados += 1
        }
      }
    }
    expect(seguros).toBeGreaterThan(SORTEIOS * 15)
    expect(barrados).toBeGreaterThan(SORTEIOS * 5)
    // O contorno das 60 bases leva uns 5 s num computador ocupado.
  }, 60_000)

  it('a vista e o mestre atravessam, quem voa também, e quem caiu volta para cima', () => {
    const { map } = base(5)
    const [de, vazio] = [pontesDe(map), em(21, 21)]
    expect(pede(map, de, vazio)).toBe('abismo')
    expect(hasLineOfSight(de, vazio, visionSegments(map))).toBe(true)
    expect(validateTokenMove({ ...map, tokens: [ficha(de)] }, { playerId: '', tokenId: 'ana', ...vazio }, {}, { isHost: true })).toMatchObject({ ok: true })
    expect(paredesParaAndarDaFicha(map.walls, map, ficha(de, { movimento: { jeito: 'voar' } })).length).toBe(0)
    expect(pede(map, vazio, de)).toBe('passou')
  })

  it('o clique para andar e o NPC param na mesma linha, e as mesmas entradas dão a mesma lista', () => {
    const { map } = base(9)
    const de = pontesDe(map)
    const cruza = (paredes: readonly Wall[], para: RegionPoint): boolean => paredes.some((w) => moveCrossesWall(de, para, w))
    const doClique = mapaParaAndarDaFicha(map, ficha(de))
    expect(cruza(doClique.walls, em(21, 21))).toBe(true)
    expect(mapaParaAndarDaFicha(map, ficha(de)).walls).toBe(doClique.walls)
    const guarda = ficha(de, { id: 'guarda', playerCharacter: false })
    expect(cruza(entradaDaFicha({ ...map, tokens: [guarda] }, 'guarda')?.mapa.walls ?? [], em(21, 21))).toBe(true)
  })

  it('a peça encostada em outro Chão abre a passagem, o buraco abre a beira, e desligada ela só enfeita', () => {
    const doAr = peca('ar', { kind: 'rect', cx: 10 * G, cy: 10 * G, w: 8 * G, h: 8 * G })
    const morro: FloorPiece = { id: 'morro', op: 'add', modifiers: {}, shape: { kind: 'rect', cx: 18 * G, cy: 10 * G, w: 8 * G, h: 4 * G } }
    const cena = (...floor: FloorPiece[]): MapData => ({ ...createEmptyMap('m', 'M', 30, 20, G), offFloor: 'free', floor })
    expect(pede(cena(doAr, morro), em(10, 10), em(18, 10))).toBe('passou')
    expect(pede(cena(doAr, morro), em(10, 13), em(18, 13))).toBe('abismo')
    const furo: FloorPiece = { id: 'furo', op: 'subtract', modifiers: {}, shape: { kind: 'ellipse', cx: 10 * G, cy: 10 * G, rx: 2 * G, ry: 2 * G } }
    expect(pede(cena(doAr, furo), em(7, 10), em(10, 10))).toBe('abismo')
    expect(pede(cena({ ...doAr, flutua: { cara: 'ferro', semBeirada: true } }), em(10, 10), em(16, 10))).toBe('passou')
  })
})

/** Um lugar com chão: a ponta da primeira ponte. */
function pontesDe(map: MapData): RegionPoint {
  const ponte = map.floor.find((p) => p.id === 'ponte0')?.shape
  if (ponte?.kind !== 'corridor' || ponte.points[0] === undefined) throw new Error('sem ponte')
  return { x: ponte.points[0].x, y: ponte.points[0].y }
}
