import { Graphics } from 'pixi.js'
import { describe, expect, it, vi } from 'vitest'
import { createExploration, markAll } from '../../lib/exploration'
import { createEmptyMap } from '../../lib/mapFactory'
import type { RegionPoint } from '../../types/map'
import type { Scene } from './cena'
import { brilhoDoLembrado, redrawFog } from './nevoaNaCena'

/*
 * A LEMBRANÇA DO PISO DE BAIXO na tela de quem está em cima: as casas lembradas abrem o preto da tela de cima, sem contar como
 * vistas, e quem as escurece é a tela de baixo.
 */

const G = 40
const mapa = createEmptyMap('m', 'Mapa', 10, 10, G)
/** Só a primeira casa de 80 x 80 do piso de baixo é lembrada. */
const lembrado = createExploration({ width: 10 * G, height: 10 * G, grid: G })
markAll(lembrado, [[[2 * G + 1, -1], [401, -1], [401, 401], [-1, 401], [-1, 2 * G + 1], [2 * G + 1, 2 * G + 1]].map(([x, y]) => ({ x, y }))])
const LEMBRADA = { x: 40, y: 40 }
const VISTA = { x: 300, y: 300 }
const visao: RegionPoint[][] = [[[250, 250], [350, 250], [350, 350], [250, 350]].map(([x, y]) => ({ x, y }))]

function cena(penumbra: unknown): Scene {
  const fogUnknown = new Graphics()
  const partes = { penumbra, fogUnknown, fogDim: new Graphics(), knownMask: new Graphics(), visionMask: new Graphics(), lastVision: null, lastExplored: undefined, lastExploradoDeBaixo: undefined, lastFogCorpos: null, porCimaDoTunel: { aberto: false, naNevoa: false }, caverna: { naNevoa: [] }, alturas: { naNevoa: [] }, revisaoDaNevoa: 0, exploredCells: 0 }
  return partes as unknown as Scene // as: `redrawFog` só lê e escreve as partes acima; a cena inteira pede um WebGL
}

describe('a lembrança do piso de baixo na névoa de quem está em cima', () => {
  it('abre o preto, não conta como vista, e uma lembrança nova redesenha', () => {
    const scene = cena(null)
    const corpos: [] = []
    redrawFog(scene, mapa, visao, undefined, 0.45, corpos)
    expect([scene.knownMask.containsPoint(LEMBRADA), scene.knownMask.containsPoint(VISTA)]).toEqual([false, true])

    // A visão e as paredes são as mesmas: só a lembrança chegou.
    redrawFog(scene, mapa, visao, undefined, 0.45, corpos, false, lembrado)
    expect(scene.knownMask.containsPoint(LEMBRADA)).toBe(true)
    expect(scene.knownMask.containsPoint({ x: 200, y: 100 })).toBe(false)
    expect(scene.visionMask.containsPoint(LEMBRADA)).toBe(false)
    expect(scene.visionMask.containsPoint(VISTA)).toBe(true)
    expect(scene.revisaoDaNevoa).toBe(2)
    redrawFog(scene, mapa, visao, undefined, 0.45, corpos, false, lembrado)
    expect(scene.revisaoDaNevoa).toBe(2)

    // Esquecida (o mestre esconde a planta): fecha de novo. Sem visão nenhuma, a lembrança sozinha ainda abre.
    redrawFog(scene, mapa, visao, undefined, 0.45, corpos)
    expect(scene.knownMask.containsPoint(LEMBRADA)).toBe(false)
    redrawFog(scene, mapa, [], undefined, 0.45, corpos, false, lembrado)
    expect([scene.knownMask.visible, scene.knownMask.containsPoint(LEMBRADA)]).toEqual([true, true])
  })

  it('o lembrado escurece uma vez só: com penumbra, na tela de baixo; sem ela, no véu da tela de cima', () => {
    const comPenumbra = cena({ definirBrilho: vi.fn() })
    const semPenumbra = cena(null)
    expect(brilhoDoLembrado(comPenumbra, 0.45, true)).toBe(0.45)
    expect(brilhoDoLembrado(semPenumbra, 0.45, true)).toBe(1)
    // A tela de cima, e a de sempre, seguem o ajuste dela.
    expect([brilhoDoLembrado(comPenumbra, 0.45, false), brilhoDoLembrado(semPenumbra, 0.45, false)]).toEqual([0.45, 0.45])
  })
})
