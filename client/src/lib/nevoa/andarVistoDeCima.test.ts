/**
 * O ANDAR VISTO DE CIMA, o custo: a abertura "Ao vivo" pergunta por ele a cada tela de cada jogadora, e o disfarce das
 * paredes passava de 20 ms num andar de 1.000 paredes. Guardado, ele não pode ser refeito porque o guarda andou lá
 * embaixo, nem servir a quem já achou a sala secreta a vista de quem não achou.
 */
import { describe, expect, it } from 'vitest'
import type { MapData, Region, Token, Wall } from '../../types/map'
import type { ParedeDaImagem } from '../importarMapa/paredesDaImagem'
import { createEmptyMap } from '../mapFactory'
import { andarVistoDeCima, lembrancaDoAndarDeCima } from './andarVistoDeCima'
import { emptyPlanMemory } from './memoriaDaPlanta'

const quadro = (x0: number, y0: number, x1: number, y1: number) => [{ x: x0, y: y0 }, { x: x1, y: y0 }, { x: x1, y: y1 }, { x: x0, y: y1 }]
const guarda = (x: number): Token => ({ id: 'guarda', characterId: null, name: 'Guarda', x, y: 200, size: 1, image: null })
const cripta: Region = { id: 'r-cripta', tag: 'sala', fillColor: '#553322', fillPattern: 'solid', data: {}, room: { shape: 'rect', name: 'Cripta' }, secret: true, points: quadro(400, 100, 600, 300) }
const parede = (id: string, x1: number, x2: number, y: number, extra: Partial<Wall> = {}): Wall => ({ id, x1, y1: y, x2, y2: y, blocksLight: true, blocksMove: true, door: null, ...extra })

/** O muro do norte com uma porta secreta no meio (emenda numa parede só) e uma parede da Cripta. */
const andar: MapData = {
  ...createEmptyMap('m-n07', 'N07', 30, 10, 50),
  regions: [cripta],
  walls: [
    parede('muro-a', 100, 200, 50),
    parede('passagem', 200, 250, 50, { door: { open: false, locked: true, kind: 'normal', secret: true } }),
    parede('muro-b', 250, 400, 50),
    parede('p-cripta', 420, 580, 150, { regionId: 'r-cripta' }),
  ],
  tokens: [guarda(150)],
}

describe('o andar visto de cima não refaz o disfarce das paredes a cada tela', () => {
  it('o guarda anda e a parede emendada volta a MESMA; quem achou a sala secreta recebe a dela; parede mexida refaz', () => {
    const antes = andarVistoDeCima(andar)
    expect(antes.walls.map((w) => [w.id, w.x1, w.x2, w.door])).toEqual([['muro-a', 100, 400, null]])

    const andou = andarVistoDeCima({ ...andar, tokens: [guarda(300)] })
    expect(andou.walls[0]).toBe(antes.walls[0])
    expect(andou.tokens.map((t) => t.x)).toEqual([300])

    const paraQuemAchou = andarVistoDeCima(andar, { salasDescobertas: new Set(['r-cripta']) })
    expect(paraQuemAchou.walls.map((w) => w.id)).toEqual(['muro-a', 'p-cripta'])
    expect(andarVistoDeCima(andar).walls.map((w) => w.id)).toEqual(['muro-a'])

    const semMuro = andarVistoDeCima({ ...andar, walls: andar.walls.slice(2) })
    expect(semMuro.walls.map((w) => w.id)).toEqual(['muro-b'])

    // MAPA PRONTO (item 27): a parede que a imagem pinta nasce invisível e não é segredo. Sem ela, a secreta ficava sozinha,
    // um risco no lugar exato da passagem. A invisível do mestre segue de fora.
    const daImagem = (w: Wall): ParedeDaImagem => ({ ...w, naImagem: true, ...(w.door === null ? { hidden: true } : {}) })
    const importado = andarVistoDeCima({ ...andar, walls: [...andar.walls.slice(0, 3).map(daImagem), parede('barreira', 100, 400, 250, { hidden: true })] })
    expect(importado.walls.map((w) => [w.x1, w.x2, w.y1, w.door])).toEqual([[100, 400, 50, null]])
  })

  it('a planta lembrada volta a MESMA enquanto só o guarda anda, e se refaz quando a sala é achada ou o mestre põe uma zona', () => {
    const planta = { ...emptyPlanMemory(), walls: new Map(andar.walls.map((w) => [w.id, w])) }
    const lembra = (mapa: MapData, salasDescobertas = new Set<string>()) => lembrancaDoAndarDeCima(mapa, { salasDescobertas })(planta)
    const antes = lembra(andar)
    expect(antes.walls.map((w) => w.id)).toEqual(['muro-a'])
    expect(lembra({ ...andar, tokens: [guarda(300)] })).toBe(antes)
    expect(lembra(andar, new Set(['r-cripta'])).walls.map((w) => w.id)).toEqual(['muro-a', 'p-cripta'])
    expect(lembra({ ...andar, concealZones: [{ id: 'z', name: 'Zona', points: quadro(50, 20, 450, 80), revealed: false }] }).walls).toEqual([])
  })
})
