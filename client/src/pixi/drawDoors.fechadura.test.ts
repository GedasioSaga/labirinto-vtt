import { describe, expect, it } from 'vitest'
import { Graphics } from 'pixi.js'
import { DOOR_LOCK_BADGE_R_SCREEN_PX, DOOR_LOCKED_COLOR, DOOR_PADLOCK_BODY_W_SCREEN_PX, DOOR_PADLOCK_FILL, drawDoors, drawSelosDasPortas } from './drawDoors'
import { TIPOS_DE_FECHADURA, type TipoDeFechadura } from '../lib/fechaduras/tipos'
import type { DoorState, Wall } from '../types/map'

/**
 * O SELO DA FECHADURA NA PORTA (docs/design/fechaduras/PLANO.md, G2): a porta
 * trancada com fechadura ganha um selo redondo no meio, de tamanho fixo na
 * tela, com o desenho do tipo (buraco de fechadura, engrenagem, teclado,
 * disco, runa, rachadura). Destrancada ou secreta, o desenho é o de sempre.
 */
function porta(door: Partial<DoorState>): Wall {
  return { id: 'p', x1: 100, y1: 200, x2: 200, y2: 200, blocksLight: true, blocksMove: true, door: { open: false, locked: true, kind: 'normal', ...door } }
}

function comFechadura(tipo: TipoDeFechadura, door: Partial<DoorState> = {}): Wall {
  return porta({ ...door, fechadura: { tipo, dificuldade: 'normal' } })
}

function desenhar(walls: Wall[], escala = 1, toCross: ReadonlySet<string> = new Set()): Graphics {
  const g = new Graphics()
  drawDoors(g, walls, null, escala, 1, toCross)
  return g
}

function desenho(g: Graphics): string {
  return JSON.stringify(
    g.context.instructions.map((i) => (i.action === 'texture' ? 'texture' : [i.action, i.data.style.color, i.data.path.instructions.map((p) => [p.action, p.data])])),
  )
}

/** Os círculos preenchidos no creme do selo: [x, y, raio]. */
function selos(g: Graphics): number[][] {
  return g.context.instructions.flatMap((i) => {
    if (i.action !== 'fill' || i.data.style.color !== DOOR_PADLOCK_FILL) return []
    return i.data.path.instructions.flatMap((p) => (p.action === 'circle' ? [p.data.slice(0, 3) as number[]] : []))
  })
}

describe('o selo da fechadura na porta do mapa', () => {
  it('a porta trancada com fechadura leva o selo no meio, do mesmo tamanho na tela em qualquer zoom', () => {
    for (const escala of [0.5, 1, 2]) {
      const [selo] = selos(desenhar([comFechadura('cofre')], escala))
      // O meio da porta se alinha ao pixel físico (`alignToPixel`): até 1 px de tela.
      expect(Math.abs((selo?.[0] ?? Number.NaN) - 150)).toBeLessThanOrEqual(1 / escala)
      expect(Math.abs((selo?.[1] ?? Number.NaN) - 200)).toBeLessThanOrEqual(1 / escala)
      expect(selo?.[2]).toBeCloseTo(DOOR_LOCK_BADGE_R_SCREEN_PX / escala)
    }
  })

  it('cada um dos 7 tipos tem um desenho só dele', () => {
    const desenhos = TIPOS_DE_FECHADURA.map((tipo) => desenho(desenhar([comFechadura(tipo)])))
    expect(new Set(desenhos).size).toBe(TIPOS_DE_FECHADURA.length)
  })

  it('na porta do jogador (que nunca recebe "trancada", só a fechadura enquanto trancada) o selo aparece', () => {
    expect(selos(desenhar([comFechadura('senha', { locked: false, open: false })]))).toHaveLength(1)
  })

  it('aberta, secreta ou sem fechadura: o desenho de sempre, sem selo', () => {
    expect(desenho(desenhar([comFechadura('senha', { locked: false, open: true })]))).toBe(desenho(desenhar([porta({ locked: false, open: true })])))
    expect(desenho(desenhar([comFechadura('senha', { secret: true })]))).toBe(desenho(desenhar([porta({ secret: true })])))
    expect(selos(desenhar([porta({})]))).toEqual([])
  })

  it('com cor própria, o selo fica no lugar do cadeado e o contorno vermelho continua', () => {
    const g = desenhar([comFechadura('lockpick', { cor: '#79a9cc' })])
    expect(selos(g)).toHaveLength(1)
    const cadeado = g.context.instructions.some(
      (i) => i.action === 'fill' && i.data.style.color === DOOR_PADLOCK_FILL && i.data.path.instructions.some((p) => p.action === 'rect' && Math.abs(Number(p.data[2]) - DOOR_PADLOCK_BODY_W_SCREEN_PX) < 1e-9),
    )
    expect(cadeado).toBe(false)
    expect(g.context.instructions.some((i) => i.action === 'stroke' && i.data.style.color === DOOR_LOCKED_COLOR)).toBe(true)
  })

  it('o selo cobre o ponto de "por atravessar" (volta quando a porta destranca)', () => {
    const atravessar = new Set(['p'])
    expect(desenho(desenhar([comFechadura('runas')], 1, atravessar))).toBe(desenho(desenhar([comFechadura('runas')])))
  })
})

/**
 * G3b das fechaduras (docs/design/fechaduras/PLANO.md): na tela da jogadora o selo ganha uma camada própria ACIMA da
 * névoa e das fichas (faixa `selosDasPortas`). A metade do lado de lá não some no escuro e a ficha encostada não o
 * cobre. É o MESMO selo, no MESMO ponto: a cópia de cima cai exatamente sobre o da porta.
 */
describe('a camada do selo acima da névoa (drawSelosDasPortas)', () => {
  it('só as portas com selo, no mesmo ponto e tamanho do selo da porta, em qualquer zoom', () => {
    const aberta = { ...comFechadura('lockpick', { open: true, locked: false }), id: 'aberta' }
    const secreta = { ...comFechadura('senha', { secret: true }), id: 'secreta' }
    const semFechadura = { ...porta({}), id: 'sem' }
    for (const escala of [0.5, 1, 2]) {
      const g = new Graphics()
      drawSelosDasPortas(g, [comFechadura('cofre'), aberta, secreta, semFechadura], escala, 1)
      expect(selos(g)).toEqual(selos(desenhar([comFechadura('cofre')], escala)))
    }
  })

  it('repintar limpa os selos de antes (a porta destrancada perde o selo)', () => {
    const g = new Graphics()
    drawSelosDasPortas(g, [comFechadura('runas')], 1, 1)
    drawSelosDasPortas(g, [porta({ locked: false })], 1, 1)
    expect(selos(g)).toHaveLength(0)
  })
})
